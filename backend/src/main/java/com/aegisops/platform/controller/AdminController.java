package com.aegisops.platform.controller;

import com.aegisops.platform.entity.AuditLogEntity;
import com.aegisops.platform.entity.EmergencyRequestEntity;
import com.aegisops.platform.entity.UserEntity;
import com.aegisops.platform.enums.PriorityLevel;
import com.aegisops.platform.enums.RequestStatus;
import com.aegisops.platform.enums.UserRole;
import com.aegisops.platform.enums.VerificationStatus;
import com.aegisops.platform.repository.AuditLogRepository;
import com.aegisops.platform.repository.EmergencyRequestRepository;
import com.aegisops.platform.repository.ResponseTeamRepository;
import com.aegisops.platform.repository.RiskZoneRepository;
import com.aegisops.platform.repository.UserRepository;
import com.aegisops.platform.security.UserPrincipal;
import com.aegisops.platform.service.EmergencyRequestService;
import com.aegisops.platform.service.MediaForensicsService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final EmergencyRequestRepository requestRepository;
    private final EmergencyRequestService requestService;
    private final MediaForensicsService mediaForensicsService;
    private final UserRepository userRepository;
    private final ResponseTeamRepository teamRepository;
    private final RiskZoneRepository zoneRepository;
    private final AuditLogRepository auditLogRepository;

    public AdminController(
            EmergencyRequestRepository requestRepository,
            EmergencyRequestService requestService,
            MediaForensicsService mediaForensicsService,
            UserRepository userRepository,
            ResponseTeamRepository teamRepository,
            RiskZoneRepository zoneRepository,
            AuditLogRepository auditLogRepository) {
        this.requestRepository = requestRepository;
        this.requestService = requestService;
        this.mediaForensicsService = mediaForensicsService;
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.zoneRepository = zoneRepository;
        this.auditLogRepository = auditLogRepository;
    }

    @GetMapping("/overview")
    public ResponseEntity<Map<String, Object>> getAdminOverview() {
        List<EmergencyRequestEntity> allRequests = requestRepository.findAll();

        long pendingReviewCount = allRequests.stream()
                .filter(r -> r.getVerificationStatus() == VerificationStatus.PENDING_REVIEW)
                .count();
        long genuineCount = allRequests.stream()
                .filter(r -> r.getVerificationStatus() == VerificationStatus.GENUINE)
                .count();
        long fakeCount = allRequests.stream()
                .filter(r -> r.getVerificationStatus() == VerificationStatus.FAKE)
                .count();
        long suspectedAiMediaCount = allRequests.stream()
                .filter(r -> r.getMediaForensics().stream().anyMatch(m -> {
                    Object scoreObj = m.get("aiProbabilityScore");
                    return scoreObj instanceof Number n && n.intValue() >= 60;
                }))
                .count();
        long ongoingCount = allRequests.stream()
                .filter(r -> r.getStatus() == RequestStatus.ASSIGNED || r.getStatus() == RequestStatus.ON_SCENE || r.getStatus() == RequestStatus.TRIAGED)
                .count();
        long completedCount = allRequests.stream()
                .filter(r -> r.getStatus() == RequestStatus.RESOLVED)
                .count();
        long activeCount = allRequests.stream()
                .filter(r -> r.getStatus() != RequestStatus.RESOLVED && r.getStatus() != RequestStatus.CANCELLED)
                .count();

        Map<String, Object> overview = new LinkedHashMap<>();
        overview.put("totalRequests", allRequests.size());
        overview.put("activeCount", activeCount);
        overview.put("pendingReviewCount", pendingReviewCount);
        overview.put("genuineCount", genuineCount);
        overview.put("fakeCount", fakeCount);
        overview.put("ongoingCount", ongoingCount);
        overview.put("completedCount", completedCount);
        overview.put("suspectedAiMediaCount", suspectedAiMediaCount);
        overview.put("totalUsers", userRepository.count());
        overview.put("totalTeams", teamRepository.count());
        overview.put("totalZones", zoneRepository.count());
        overview.put("recentAuditLogs", auditLogRepository.findTop100ByOrderByCreatedAtDesc());
        return ResponseEntity.ok(overview);
    }

    @GetMapping("/requests")
    public ResponseEntity<List<EmergencyRequestEntity>> getAdminRequests(
            @RequestParam(required = false) String verificationStatus,
            @RequestParam(required = false) String zoneId) {
        List<EmergencyRequestEntity> all = requestRepository.findFiltered(zoneId, null, null, null);
        if (verificationStatus != null && !verificationStatus.isBlank() && !"ALL".equalsIgnoreCase(verificationStatus)) {
            VerificationStatus target = VerificationStatus.valueOf(verificationStatus.toUpperCase());
            all = all.stream().filter(r -> r.getVerificationStatus() == target).toList();
        }
        return ResponseEntity.ok(all);
    }

    @PostMapping("/incidents/{id}/verify")
    public ResponseEntity<?> verifyIncident(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        try {
            String verdictRaw = String.valueOf(body.getOrDefault("verificationStatus", "")).trim().toUpperCase();
            if (verdictRaw.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "verificationStatus (GENUINE, FAKE, or NEEDS_INFO) is required"));
            }
            VerificationStatus verdict = VerificationStatus.valueOf(verdictRaw);
            String notes = body.get("notes") != null ? String.valueOf(body.get("notes")) : "";
            PriorityLevel priority = body.get("priorityLevel") != null && !String.valueOf(body.get("priorityLevel")).isBlank()
                    ? PriorityLevel.valueOf(String.valueOf(body.get("priorityLevel")).toUpperCase())
                    : null;
            RequestStatus nextStatus = body.get("status") != null && !String.valueOf(body.get("status")).isBlank()
                    ? RequestStatus.valueOf(String.valueOf(body.get("status")).toUpperCase())
                    : null;

            String actorId = principal != null ? principal.getId() : "admin";
            String actorName = principal != null ? principal.getFullName() : "NDMA Administrator";

            EmergencyRequestEntity updated = requestService.verifyIncident(id, verdict, notes, priority, nextStatus, actorId, actorName);
            return ResponseEntity.ok(Map.of("success", true, "incident", updated));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/incidents/{id}/status")
    public ResponseEntity<?> updateIncidentStatus(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        try {
            String statusRaw = String.valueOf(body.getOrDefault("status", "")).trim().toUpperCase();
            if (statusRaw.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "status (REPORTED, TRIAGED, ASSIGNED, ON_SCENE, RESOLVED, or CANCELLED) is required"));
            }
            RequestStatus nextStatus = RequestStatus.valueOf(statusRaw);
            VerificationStatus verif = body.get("verificationStatus") != null && !String.valueOf(body.get("verificationStatus")).isBlank()
                    ? VerificationStatus.valueOf(String.valueOf(body.get("verificationStatus")).toUpperCase())
                    : null;
            PriorityLevel priority = body.get("priorityLevel") != null && !String.valueOf(body.get("priorityLevel")).isBlank()
                    ? PriorityLevel.valueOf(String.valueOf(body.get("priorityLevel")).toUpperCase())
                    : null;
            String notes = body.get("notes") != null ? String.valueOf(body.get("notes")) : "";

            String actorId = principal != null ? principal.getId() : "admin";
            String actorName = principal != null ? principal.getFullName() : "NDMA Administrator";

            EmergencyRequestEntity updated = requestService.updateIncidentStatus(id, nextStatus, verif, notes, priority, actorId, actorName);
            return ResponseEntity.ok(Map.of("success", true, "incident", updated));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/incidents/{id}/analyze-media")
    public ResponseEntity<?> analyzeIncidentMedia(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        try {
            String actorId = principal != null ? principal.getId() : "admin";
            String actorName = principal != null ? principal.getFullName() : "NDMA Administrator";
            EmergencyRequestEntity updated = requestService.analyzeIncidentMedia(id, actorId, actorName);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "incident", updated,
                    "mediaForensics", updated.getMediaForensics(),
                    "videoUrls", updated.getVideoUrls()
            ));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @DeleteMapping("/incidents/{id}")
    public ResponseEntity<?> deleteIncident(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        try {
            String actorId = principal != null ? principal.getId() : "admin";
            String actorName = principal != null ? principal.getFullName() : "NDMA Administrator";
            requestService.deleteIncident(id, actorId, actorName);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "deletedId", id,
                    "message", "Emergency report permanently deleted."
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(404).body(Map.of("error", ex.getMessage()));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/forensics/analyze-image")
    public ResponseEntity<?> analyzeStandaloneImage(@RequestBody Map<String, String> body) {
        String imageSource = body.get("image");
        if (imageSource == null || imageSource.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Image data URI or URL is required"));
        }
        String label = body.getOrDefault("label", "Standalone Forensic Sample");
        return ResponseEntity.ok(mediaForensicsService.analyzeSingleImage(imageSource, label));
    }

    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> getUsers() {
        List<Map<String, Object>> result = new ArrayList<>();
        for (UserEntity u : userRepository.findAll()) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", u.getId());
            row.put("username", u.getUsername());
            row.put("email", u.getEmail());
            row.put("fullName", u.getFullName());
            row.put("role", u.getRole().name());
            row.put("zoneId", u.getZoneId());
            row.put("phoneNumber", u.getPhoneNumber());
            row.put("organization", u.getOrganization());
            row.put("isActive", u.getIsActive());
            row.put("createdAt", u.getCreatedAt());
            result.add(row);
        }
        return ResponseEntity.ok(result);
    }

    @PatchMapping("/users/{id}")
    public ResponseEntity<?> updateUser(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        Optional<UserEntity> opt = userRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        UserEntity user = opt.get();
        String prev = String.format("{\"role\": \"%s\", \"isActive\": %s, \"zoneId\": \"%s\"}",
                user.getRole(), user.getIsActive(), user.getZoneId());

        if (body.get("role") != null) {
            user.setRole(UserRole.valueOf(String.valueOf(body.get("role")).toUpperCase()));
        }
        if (body.get("isActive") instanceof Boolean activeFlag) {
            user.setIsActive(activeFlag);
        }
        if (body.get("zoneId") != null) {
            user.setZoneId(String.valueOf(body.get("zoneId")));
        }

        UserEntity saved = userRepository.save(user);
        AuditLogEntity audit = new AuditLogEntity(
                "audit-" + UUID.randomUUID().toString().substring(0, 8),
                "USER_ACCOUNT",
                id,
                "ADMIN_USER_UPDATE",
                principal != null ? principal.getId() : "admin",
                principal != null ? principal.getFullName() : "NDMA Administrator",
                "Updated user access control settings"
        );
        audit.setPreviousValue(prev);
        audit.setNewValue(String.format("{\"role\": \"%s\", \"isActive\": %s, \"zoneId\": \"%s\"}",
                saved.getRole(), saved.getIsActive(), saved.getZoneId()));
        auditLogRepository.save(audit);

        return ResponseEntity.ok(Map.of(
                "id", saved.getId(),
                "username", saved.getUsername(),
                "email", saved.getEmail(),
                "fullName", saved.getFullName(),
                "role", saved.getRole().name(),
                "zoneId", saved.getZoneId(),
                "isActive", saved.getIsActive()
        ));
    }
}
