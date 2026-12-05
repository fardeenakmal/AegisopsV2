package com.aegisops.platform.controller;

import com.aegisops.platform.security.UserPrincipal;
import com.aegisops.platform.service.AuthService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        String username = body.get("username");
        String password = body.get("password");
        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Username and password are required"));
        }

        try {
            Map<String, Object> result = authService.login(username, password);
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(401).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> body) {
        try {
            String otpCode = body.get("otpCode");
            if (otpCode == null || otpCode.isBlank()) {
                otpCode = body.get("otp");
            }
            Map<String, Object> result = authService.registerCitizen(
                    body.get("username"),
                    body.get("email"),
                    body.get("password"),
                    body.get("fullName"),
                    body.get("phoneNumber"),
                    body.get("zoneId"),
                    otpCode
            );
            return ResponseEntity.status(201).body(result);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/otp-config")
    public ResponseEntity<Map<String, Object>> getOtpConfig() {
        return ResponseEntity.ok(authService.getOtpConfig());
    }

    @PostMapping("/send-otp")
    public ResponseEntity<?> sendOtp(@RequestBody Map<String, String> body) {
        try {
            var result = authService.sendEmailOtp(body.get("email"), body.get("fullName"), body.get("purpose"));
            java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
            payload.put("sent", result.sent());
            payload.put("email", result.email());
            payload.put("maskedEmail", result.maskedEmail());
            payload.put("deliveryMode", result.deliveryMode());
            payload.put("expiresInSeconds", result.expiresInSeconds());
            payload.put("notice", result.notice());
            return ResponseEntity.ok(payload);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(503).body(Map.of("error", ex.getMessage(), "otpConfigured", false));
        }
    }

    @PostMapping("/login-otp")
    public ResponseEntity<?> loginWithOtp(@RequestBody Map<String, String> body) {
        try {
            String otpCode = body.get("otpCode");
            if (otpCode == null || otpCode.isBlank()) {
                otpCode = body.get("otp");
            }
            Map<String, Object> result = authService.loginWithEmailOtp(body.get("email"), otpCode);
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(401).body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/verify-phone")
    public ResponseEntity<Map<String, Object>> verifyPhone(
            @RequestParam("phone") String phone,
            @RequestParam(value = "region", defaultValue = "IN") String region
    ) {
        var result = authService.verifyPhoneNumber(phone, region);
        return ResponseEntity.ok(Map.of(
                "valid", result.valid(),
                "normalizedE164", result.normalizedE164(),
                "regionCode", result.regionCode(),
                "lineType", result.lineType(),
                "formattedInternational", result.formattedInternational(),
                "message", result.message()
        ));
    }

    @GetMapping("/verify-email")
    public ResponseEntity<Map<String, Object>> verifyEmail(@RequestParam("email") String email) {
        var result = authService.verifyEmailAddress(email);
        return ResponseEntity.ok(Map.of(
                "valid", result.valid(),
                "email", result.email(),
                "domain", result.domain(),
                "formatValid", result.formatValid(),
                "disposable", result.disposable(),
                "mxValid", result.mxValid(),
                "provider", result.provider(),
                "didYouMean", result.didYouMean() != null ? result.didYouMean() : "",
                "message", result.message()
        ));
    }

    @GetMapping("/google-config")
    public ResponseEntity<Map<String, Object>> getGoogleConfig() {
        return ResponseEntity.ok(authService.getGoogleAuthConfig());
    }

    @PostMapping("/google")
    public ResponseEntity<?> googleLogin(@RequestBody Map<String, String> body) {
        String credential = body.get("credential");
        if (credential == null || credential.isBlank()) {
            credential = body.get("idToken");
        }
        try {
            Map<String, Object> result = authService.authenticateWithGoogle(credential, body.get("zoneId"));
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(401).body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Not authenticated"));
        }
        try {
            return ResponseEntity.ok(authService.getProfile(principal.getId()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(404).body(Map.of("error", ex.getMessage()));
        }
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, String> body
    ) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Authentication required"));
        }
        try {
            var updated = authService.updateProfile(
                    principal.getId(),
                    body.get("fullName"),
                    body.get("phoneNumber"),
                    body.get("zoneId"),
                    body.get("organization")
            );
            return ResponseEntity.ok(Map.of("success", true, "user", updated));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }
}
