package com.aegisops.platform.service;

import com.aegisops.platform.service.EmailVerificationService.VerificationResult;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class EmailOtpService {

    private static final Logger log = LoggerFactory.getLogger(EmailOtpService.class);
    private static final Duration OTP_TTL = Duration.ofMinutes(10);
    private static final Duration RESEND_COOLDOWN = Duration.ofSeconds(20);
    private static final int MAX_ATTEMPTS = 5;

    public record OtpDispatchResult(
            boolean sent,
            String email,
            String maskedEmail,
            String deliveryMode,
            long expiresInSeconds,
            String notice
    ) {}

    private static final class OtpChallenge {
        final String code;
        final Instant issuedAt;
        final Instant expiresAt;
        int attempts;

        OtpChallenge(String code, Instant issuedAt, Instant expiresAt) {
            this.code = code;
            this.issuedAt = issuedAt;
            this.expiresAt = expiresAt;
        }
    }

    private final EmailVerificationService emailVerificationService;
    private final SecureRandom secureRandom = new SecureRandom();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .build();
    private final Map<String, OtpChallenge> otpStore = new ConcurrentHashMap<>();

    @Value("${aegisops.otp.brevo-api-key:}")
    private String brevoApiKey;

    @Value("${aegisops.otp.resend-api-key:}")
    private String resendApiKey;

    @Value("${aegisops.otp.smtp-host:}")
    private String smtpHost;

    @Value("${aegisops.otp.smtp-port:587}")
    private int smtpPort;

    @Value("${aegisops.otp.smtp-username:}")
    private String smtpUsername;

    @Value("${aegisops.otp.smtp-password:}")
    private String smtpPassword;

    @Value("${aegisops.otp.sender-email:noreply@aegisops-bharat.in}")
    private String senderEmail;

    @Value("${aegisops.otp.sender-name:AegisOps Bharat}")
    private String senderName;

    public EmailOtpService(EmailVerificationService emailVerificationService) {
        this.emailVerificationService = emailVerificationService;
    }

    public boolean isConfigured() {
        return hasSmtpConfig()
                || (brevoApiKey != null && !brevoApiKey.isBlank())
                || (resendApiKey != null && !resendApiKey.isBlank());
    }

    public String getActiveProvider() {
        if (hasSmtpConfig()) return "SMTP";
        if (brevoApiKey != null && !brevoApiKey.isBlank()) return "BREVO";
        if (resendApiKey != null && !resendApiKey.isBlank()) return "RESEND";
        return "NONE";
    }

    public OtpDispatchResult issueOtp(String rawEmail, String recipientName) {
        VerificationResult domainCheck = emailVerificationService.verify(rawEmail);
        if (!domainCheck.valid()) {
            throw new IllegalArgumentException(domainCheck.message());
        }

        if (!isConfigured()) {
            throw new IllegalStateException(
                    "Real Email OTP delivery is not configured on this server. Set SMTP_HOST/SMTP_USERNAME/SMTP_PASSWORD, BREVO_API_KEY, or RESEND_API_KEY."
            );
        }

        String cleanEmail = domainCheck.email();
        Instant now = Instant.now();

        OtpChallenge existing = otpStore.get(cleanEmail);
        if (existing != null && existing.issuedAt.plus(RESEND_COOLDOWN).isAfter(now)) {
            long waitSec = Duration.between(now, existing.issuedAt.plus(RESEND_COOLDOWN)).toSeconds() + 1;
            throw new IllegalArgumentException("Please wait " + waitSec + " seconds before requesting another OTP.");
        }

        String code = String.format("%06d", secureRandom.nextInt(1_000_000));
        String cleanName = (recipientName != null && !recipientName.isBlank()) ? recipientName.trim() : "Citizen";

        String deliveryMode = dispatchRealEmail(cleanEmail, cleanName, code);
        if (deliveryMode == null) {
            throw new IllegalStateException("Unable to deliver verification email right now. Please verify mail server settings and try again.");
        }

        otpStore.put(cleanEmail, new OtpChallenge(code, now, now.plus(OTP_TTL)));

        return new OtpDispatchResult(
                true,
                cleanEmail,
                maskEmail(cleanEmail),
                deliveryMode,
                OTP_TTL.toSeconds(),
                "A 6-digit verification code has been sent to " + maskEmail(cleanEmail) + " via " + deliveryMode + "."
        );
    }

    public void verifyAndConsume(String rawEmail, String rawOtp) {
        String cleanEmail = rawEmail != null ? rawEmail.trim().toLowerCase() : "";
        String cleanOtp = rawOtp != null ? rawOtp.trim() : "";

        if (cleanEmail.isEmpty()) {
            throw new IllegalArgumentException("Email address is required for OTP verification.");
        }
        if (!cleanOtp.matches("^[0-9]{6}$")) {
            throw new IllegalArgumentException("Enter the 6-digit verification code.");
        }

        OtpChallenge challenge = otpStore.get(cleanEmail);
        if (challenge == null) {
            throw new IllegalArgumentException("No active verification code found. Please click Send OTP first.");
        }
        if (challenge.expiresAt.isBefore(Instant.now())) {
            otpStore.remove(cleanEmail);
            throw new IllegalArgumentException("Verification code expired. Please request a new OTP.");
        }

        challenge.attempts++;
        if (challenge.attempts > MAX_ATTEMPTS) {
            otpStore.remove(cleanEmail);
            throw new IllegalArgumentException("Too many incorrect OTP attempts. Please request a new code.");
        }

        if (!challenge.code.equals(cleanOtp)) {
            throw new IllegalArgumentException("Invalid verification code. Please check your 6-digit OTP.");
        }

        otpStore.remove(cleanEmail);
    }

    protected String dispatchRealEmail(String toEmail, String toName, String otpCode) {
        String subject = "AegisOps Bharat — Email Verification Code: " + otpCode;
        String htmlContent = "<div style=\"font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:8px;\">"
                + "<h2 style=\"margin:0 0 8px;color:#0f172a;font-size:18px;\">AegisOps Bharat Verification</h2>"
                + "<p style=\"color:#475569;font-size:14px;\">Hello " + escapeHtml(toName) + ", use the verification code below to confirm your email address:</p>"
                + "<div style=\"font-size:28px;font-weight:700;letter-spacing:6px;color:#1e3a8a;background:#f8fafc;padding:14px 18px;border-radius:6px;text-align:center;margin:16px 0;\">" + otpCode + "</div>"
                + "<p style=\"color:#64748b;font-size:12px;margin:0;\">This code expires in 10 minutes. If you did not request this, ignore this email.</p>"
                + "</div>";

        if (hasSmtpConfig()) {
            try {
                JavaMailSenderImpl sender = new JavaMailSenderImpl();
                sender.setHost(smtpHost.trim());
                sender.setPort(smtpPort);
                sender.setUsername(smtpUsername.trim());
                sender.setPassword(smtpPassword);

                Properties props = sender.getJavaMailProperties();
                props.put("mail.transport.protocol", "smtp");
                props.put("mail.smtp.auth", "true");
                props.put("mail.smtp.starttls.enable", "true");
                props.put("mail.smtp.connectiontimeout", "6000");
                props.put("mail.smtp.timeout", "6000");

                MimeMessage mime = sender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(mime, false, StandardCharsets.UTF_8.name());
                String fromAddr = (senderEmail != null && !senderEmail.isBlank() && !senderEmail.equals("noreply@aegisops-bharat.in"))
                        ? senderEmail.trim()
                        : smtpUsername.trim();
                helper.setFrom(fromAddr, senderName);
                helper.setTo(toEmail);
                helper.setSubject(subject);
                helper.setText(htmlContent, true);
                sender.send(mime);
                return "SMTP";
            } catch (Exception ex) {
                log.warn("SMTP OTP send failed: {}", ex.getMessage());
            }
        }

        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            try {
                String resolvedSender = resolveBrevoSenderEmail(brevoApiKey.trim());
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("sender", Map.of("name", senderName, "email", resolvedSender));
                payload.put("to", List.of(Map.of("email", toEmail, "name", toName)));
                payload.put("subject", subject);
                payload.put("htmlContent", htmlContent);

                HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.brevo.com/v3/smtp/email"))
                        .timeout(Duration.ofSeconds(6))
                        .header("Content-Type", "application/json")
                        .header("api-key", brevoApiKey.trim())
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                        .build();
                HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (res.statusCode() >= 200 && res.statusCode() < 300) {
                    return "BREVO";
                }
                log.warn("Brevo OTP send returned status {}: {}", res.statusCode(), res.body());
            } catch (Exception ex) {
                log.warn("Brevo OTP send failed: {}", ex.getMessage());
            }
        }

        if (resendApiKey != null && !resendApiKey.isBlank()) {
            try {
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("from", senderName + " <" + senderEmail + ">");
                payload.put("to", List.of(toEmail));
                payload.put("subject", subject);
                payload.put("html", htmlContent);

                HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                        .timeout(Duration.ofSeconds(6))
                        .header("Content-Type", "application/json")
                        .header("Authorization", "Bearer " + resendApiKey.trim())
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                        .build();
                HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (res.statusCode() >= 200 && res.statusCode() < 300) {
                    return "RESEND";
                }
                log.warn("Resend OTP send returned status {}", res.statusCode());
            } catch (Exception ex) {
                log.warn("Resend OTP send failed: {}", ex.getMessage());
            }
        }

        return null;
    }

    private volatile String cachedBrevoSender;

    private String resolveBrevoSenderEmail(String apiKey) {
        if (senderEmail != null && !senderEmail.isBlank() && !"noreply@aegisops-bharat.in".equalsIgnoreCase(senderEmail.trim())) {
            return senderEmail.trim();
        }
        if (cachedBrevoSender != null && !cachedBrevoSender.isBlank()) {
            return cachedBrevoSender;
        }
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.brevo.com/v3/senders"))
                    .timeout(Duration.ofSeconds(4))
                    .header("api-key", apiKey)
                    .GET()
                    .build();
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() == 200) {
                Map<?, ?> body = objectMapper.readValue(res.body(), Map.class);
                Object sendersObj = body.get("senders");
                if (sendersObj instanceof List<?> list) {
                    for (Object item : list) {
                        if (item instanceof Map<?, ?> m && Boolean.TRUE.equals(m.get("active")) && m.get("email") != null) {
                            cachedBrevoSender = String.valueOf(m.get("email")).trim();
                            return cachedBrevoSender;
                        }
                    }
                }
            }
        } catch (Exception ex) {
            log.warn("Unable to resolve verified Brevo sender automatically: {}", ex.getMessage());
        }
        return senderEmail;
    }

    private boolean hasSmtpConfig() {
        return smtpHost != null && !smtpHost.isBlank()
                && smtpUsername != null && !smtpUsername.isBlank()
                && smtpPassword != null && !smtpPassword.isBlank();
    }

    private static String maskEmail(String email) {
        int at = email.indexOf('@');
        if (at <= 2) return "***" + email.substring(Math.max(0, at));
        return email.substring(0, 2) + "***" + email.substring(at);
    }

    private static String escapeHtml(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
