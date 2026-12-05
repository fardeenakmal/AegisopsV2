package com.aegisops.platform.service;

import com.aegisops.platform.entity.UserEntity;
import com.aegisops.platform.service.EmailOtpService.OtpDispatchResult;
import com.aegisops.platform.service.EmailVerificationService.VerificationResult;
import com.aegisops.platform.service.PhoneVerificationService.PhoneVerificationResult;
import com.aegisops.platform.enums.UserRole;
import com.aegisops.platform.repository.UserRepository;
import com.aegisops.platform.security.JwtTokenProvider;
import com.aegisops.platform.security.UserPrincipal;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^\\+?[0-9]{10,15}$");
    private static final Pattern LETTER_PATTERN = Pattern.compile(".*[A-Za-z].*");
    private static final Pattern DIGIT_PATTERN = Pattern.compile(".*[0-9].*");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final EmailVerificationService emailVerificationService;
    private final PhoneVerificationService phoneVerificationService;
    private final EmailOtpService emailOtpService;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .build();

    @Value("${aegisops.google.client-id:}")
    private String googleClientId;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider tokenProvider,
            EmailVerificationService emailVerificationService,
            PhoneVerificationService phoneVerificationService,
            EmailOtpService emailOtpService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenProvider = tokenProvider;
        this.emailVerificationService = emailVerificationService;
        this.phoneVerificationService = phoneVerificationService;
        this.emailOtpService = emailOtpService;
    }

    public VerificationResult verifyEmailAddress(String email) {
        return emailVerificationService.verify(email);
    }

    public PhoneVerificationResult verifyPhoneNumber(String phone, String region) {
        return phoneVerificationService.verify(phone, region);
    }

    public Map<String, Object> getOtpConfig() {
        return Map.of(
                "enabled", emailOtpService.isConfigured(),
                "provider", emailOtpService.getActiveProvider()
        );
    }

    public OtpDispatchResult sendEmailOtp(String email, String fullName, String purpose) {
        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        String mode = purpose != null ? purpose.trim().toUpperCase() : "REGISTER";

        if ("REGISTER".equals(mode)) {
            if (userRepository.findByEmail(cleanEmail).isPresent()) {
                throw new IllegalArgumentException("An account with this email already exists. Please sign in.");
            }
        } else if ("LOGIN".equals(mode)) {
            UserEntity existing = userRepository.findByEmail(cleanEmail)
                    .orElseThrow(() -> new IllegalArgumentException("No account found for this email. Please register first."));
            if (Boolean.FALSE.equals(existing.getIsActive())) {
                throw new IllegalArgumentException("This account has been deactivated. Contact your administrator.");
            }
            if (fullName == null || fullName.isBlank()) {
                fullName = existing.getFullName();
            }
        }
        return emailOtpService.issueOtp(cleanEmail, fullName);
    }

    public Map<String, Object> loginWithEmailOtp(String email, String otpCode) {
        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        emailOtpService.verifyAndConsume(cleanEmail, otpCode);

        UserEntity user = userRepository.findByEmail(cleanEmail)
                .orElseThrow(() -> new IllegalArgumentException("No account found for this email."));
        if (Boolean.FALSE.equals(user.getIsActive())) {
            throw new IllegalArgumentException("This account has been deactivated. Contact your administrator.");
        }

        UserPrincipal principal = new UserPrincipal(user);
        String token = tokenProvider.generateToken(principal);

        return Map.of(
                "success", true,
                "token", token,
                "user", user,
                "authProvider", "EMAIL_OTP",
                "isAdmin", user.getRole() == UserRole.ADMIN || user.getRole() == UserRole.DISPATCHER
        );
    }

    public UserEntity getProfile(String userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User profile not found."));
    }

    @Transactional
    public UserEntity updateProfile(String userId, String fullName, String phoneNumber, String zoneId, String organization) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User profile not found."));

        if (fullName != null) {
            String cleanName = fullName.trim();
            if (cleanName.length() < 2 || cleanName.length() > 100) {
                throw new IllegalArgumentException("Full name must be between 2 and 100 characters.");
            }
            user.setFullName(cleanName);
        }

        if (phoneNumber != null) {
            String cleanPhone = phoneNumber.trim();
            if (cleanPhone.isEmpty()) {
                user.setPhoneNumber(null);
            } else {
                PhoneVerificationResult phoneCheck = phoneVerificationService.verify(cleanPhone, "IN");
                if (!phoneCheck.valid()) {
                    throw new IllegalArgumentException(phoneCheck.message());
                }
                user.setPhoneNumber(phoneCheck.normalizedE164());
            }
        }

        if (zoneId != null && !zoneId.isBlank()) {
            user.setZoneId(zoneId.trim());
        }

        if (organization != null && !organization.isBlank()) {
            user.setOrganization(organization.trim());
        }

        return userRepository.save(user);
    }

    public Map<String, Object> getGoogleAuthConfig() {
        String cleanId = googleClientId != null ? googleClientId.trim() : "";
        return Map.of(
                "enabled", !cleanId.isEmpty(),
                "clientId", cleanId
        );
    }

    public Map<String, Object> login(String usernameOrEmail, String password) {
        String cleanIdentifier = usernameOrEmail != null ? usernameOrEmail.trim() : "";
        if (cleanIdentifier.length() < 2) {
            throw new IllegalArgumentException("Username or email must be at least 2 characters.");
        }
        if (password == null || password.isBlank()) {
            throw new IllegalArgumentException("Password is required.");
        }

        UserEntity user = userRepository.findByUsernameOrEmail(cleanIdentifier, cleanIdentifier)
                .orElseThrow(() -> new IllegalArgumentException("Invalid username or password."));

        if (Boolean.FALSE.equals(user.getIsActive())) {
            throw new IllegalArgumentException("This account has been deactivated. Contact your administrator.");
        }

        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid username or password.");
        }

        UserPrincipal principal = new UserPrincipal(user);
        String token = tokenProvider.generateToken(principal);

        return Map.of(
                "success", true,
                "token", token,
                "user", user,
                "isAdmin", user.getRole() == UserRole.ADMIN || user.getRole() == UserRole.DISPATCHER
        );
    }

    @Transactional
    public Map<String, Object> registerCitizen(String username, String email, String password, String fullName, String phone, String zoneId, String otpCode) {
        String cleanName = fullName != null ? fullName.trim() : "";
        if (cleanName.length() < 2 || cleanName.length() > 100) {
            throw new IllegalArgumentException("Full name must be between 2 and 100 characters.");
        }

        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        if (cleanEmail.isEmpty() || !EMAIL_PATTERN.matcher(cleanEmail).matches()) {
            throw new IllegalArgumentException("Please enter a valid email address.");
        }

        VerificationResult emailCheck = emailVerificationService.verify(cleanEmail);
        if (!emailCheck.valid()) {
            throw new IllegalArgumentException(emailCheck.message());
        }

        String normalizedPhone = null;
        if (phone != null && !phone.isBlank()) {
            PhoneVerificationResult phoneCheck = phoneVerificationService.verify(phone, "IN");
            if (!phoneCheck.valid()) {
                throw new IllegalArgumentException(phoneCheck.message());
            }
            normalizedPhone = phoneCheck.normalizedE164();
        }

        if (password == null || password.length() < 8 || password.length() > 128
                || !LETTER_PATTERN.matcher(password).matches()
                || !DIGIT_PATTERN.matcher(password).matches()) {
            throw new IllegalArgumentException("Password must be at least 8 characters and include both letters and numbers.");
        }

        if (userRepository.findByEmail(cleanEmail).isPresent()) {
            throw new IllegalArgumentException("An account with this email already exists. Please sign in.");
        }

        if (emailOtpService.isConfigured()) {
            emailOtpService.verifyAndConsume(cleanEmail, otpCode);
        }

        String baseUsername = username != null && !username.isBlank()
                ? username.trim().toLowerCase().replaceAll("[^a-z0-9_]", "")
                : cleanName.toLowerCase().replaceAll("[^a-z0-9]", "_") + "_" + (100 + (int) (Math.random() * 900));
        if (baseUsername.length() < 3) {
            baseUsername = "citizen_" + (1000 + (int) (Math.random() * 9000));
        }

        if (userRepository.findByUsername(baseUsername).isPresent()) {
            baseUsername = baseUsername + "_" + (100 + (int) (Math.random() * 900));
        }

        String encodedPassword = passwordEncoder.encode(password);

        UserEntity user = new UserEntity();
        user.setId("usr-cit-" + UUID.randomUUID().toString().substring(0, 8));
        user.setUsername(baseUsername);
        user.setEmail(cleanEmail);
        user.setPasswordHash(encodedPassword);
        user.setFullName(cleanName);
        user.setRole(UserRole.PUBLIC);
        user.setZoneId(zoneId != null && !zoneId.isBlank() ? zoneId : "zone-mh-mum");
        user.setPhoneNumber(normalizedPhone);
        user.setOrganization("Public Citizen (Verified)");
        user.setIsActive(true);
        user.setCreatedAt(Instant.now());

        UserEntity saved = userRepository.save(user);

        UserPrincipal principal = new UserPrincipal(saved);
        String token = tokenProvider.generateToken(principal);

        return Map.of(
                "success", true,
                "token", token,
                "user", saved,
                "message", "Citizen registered and verified successfully"
        );
    }

    @Transactional
    public Map<String, Object> authenticateWithGoogle(String idToken, String preferredZoneId) {
        if (idToken == null || idToken.isBlank() || idToken.split("\\.").length != 3) {
            throw new IllegalArgumentException("A valid Google ID credential token is required.");
        }

        Map<String, Object> claims = verifyGoogleTokenWithGoogle(idToken.trim());

        String cleanEmail = claims.get("email") != null ? String.valueOf(claims.get("email")).trim().toLowerCase() : "";
        String emailVerified = String.valueOf(claims.getOrDefault("email_verified", "false"));
        if (cleanEmail.isEmpty() || !"true".equalsIgnoreCase(emailVerified)) {
            throw new IllegalArgumentException("Google account email could not be verified.");
        }

        Object expObj = claims.get("exp");
        if (expObj != null) {
            long expEpoch = Long.parseLong(String.valueOf(expObj));
            if (expEpoch <= Instant.now().getEpochSecond()) {
                throw new IllegalArgumentException("Google login session has expired. Please try again.");
            }
        }

        String configuredClientId = googleClientId != null ? googleClientId.trim() : "";
        if (!configuredClientId.isEmpty()) {
            String aud = String.valueOf(claims.getOrDefault("aud", "")).trim();
            if (!configuredClientId.equals(aud)) {
                throw new IllegalArgumentException("Google credential audience does not match this portal.");
            }
        }

        String googleName = claims.get("name") != null && !String.valueOf(claims.get("name")).isBlank()
                ? String.valueOf(claims.get("name")).trim()
                : cleanEmail.substring(0, cleanEmail.indexOf('@'));

        UserEntity user = userRepository.findByEmail(cleanEmail).orElse(null);
        boolean isNewUser = false;

        if (user != null) {
            if (Boolean.FALSE.equals(user.getIsActive())) {
                throw new IllegalArgumentException("This account has been deactivated. Contact your administrator.");
            }
            if ((user.getFullName() == null || user.getFullName().isBlank()) && !googleName.isBlank()) {
                user.setFullName(googleName);
                user = userRepository.save(user);
            }
        } else {
            isNewUser = true;
            String prefix = cleanEmail.substring(0, cleanEmail.indexOf('@')).toLowerCase().replaceAll("[^a-z0-9]", "_");
            if (prefix.length() < 3) prefix = "citizen_" + prefix;
            String candidateUsername = prefix;
            if (userRepository.findByUsername(candidateUsername).isPresent()) {
                candidateUsername = prefix + "_" + (1000 + (int) (Math.random() * 9000));
            }

            UserEntity created = new UserEntity();
            created.setId("usr-ggl-" + UUID.randomUUID().toString().substring(0, 8));
            created.setUsername(candidateUsername);
            created.setEmail(cleanEmail);
            created.setPasswordHash(passwordEncoder.encode("GAuth-" + UUID.randomUUID()));
            created.setFullName(googleName);
            created.setRole(UserRole.PUBLIC);
            created.setZoneId(preferredZoneId != null && !preferredZoneId.isBlank() ? preferredZoneId : "zone-mh-mum");
            created.setOrganization("Public Citizen (Google)");
            created.setIsActive(true);
            created.setCreatedAt(Instant.now());
            user = userRepository.save(created);
        }

        UserPrincipal principal = new UserPrincipal(user);
        String jwt = tokenProvider.generateToken(principal);

        return Map.of(
                "success", true,
                "token", jwt,
                "user", user,
                "isNewUser", isNewUser,
                "authProvider", "GOOGLE",
                "isAdmin", user.getRole() == UserRole.ADMIN || user.getRole() == UserRole.DISPATCHER
        );
    }

    protected Map<String, Object> verifyGoogleTokenWithGoogle(String idToken) {
        try {
            String url = "https://oauth2.googleapis.com/tokeninfo?id_token=" + URLEncoder.encode(idToken, StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new IllegalArgumentException("Invalid or expired Google sign-in token.");
            }
            return objectMapper.readValue(response.body(), new TypeReference<>() {});
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalArgumentException("Unable to verify Google credential at this moment. Check connectivity and try again.");
        }
    }
}
