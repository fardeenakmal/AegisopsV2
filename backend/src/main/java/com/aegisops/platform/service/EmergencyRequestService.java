package com.aegisops.platform.service;

import com.aegisops.platform.adapter.GeocodingAdapter;
import com.aegisops.platform.dto.EmergencyRequestInput;
import com.aegisops.platform.dto.OverrideInput;
import com.aegisops.platform.entity.AssignmentEntity;
import com.aegisops.platform.entity.AuditLogEntity;
import com.aegisops.platform.entity.EmergencyRequestEntity;
import com.aegisops.platform.entity.ResponseTeamEntity;
import com.aegisops.platform.enums.PriorityLevel;
import com.aegisops.platform.enums.RequestCategory;
import com.aegisops.platform.enums.RequestStatus;
import com.aegisops.platform.enums.TeamStatus;
import com.aegisops.platform.enums.VerificationStatus;
import com.aegisops.platform.repository.AssignmentRepository;
import com.aegisops.platform.repository.AuditLogRepository;
import com.aegisops.platform.repository.EmergencyRequestRepository;
import com.aegisops.platform.repository.ResponseTeamRepository;
import com.aegisops.platform.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class EmergencyRequestService {

    private final EmergencyRequestRepository requestRepository;
    private final AssignmentRepository assignmentRepository;
    private final ResponseTeamRepository teamRepository;
    private final PriorityScoringEngine priorityScoringEngine;
    private final MultilingualTriageService triageService;
    private final GeocodingAdapter geocodingAdapter;
    private final AlertBroadcastService broadcastService;
    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;
    private final MediaForensicsService mediaForensicsService;
    private final RiskZoneService riskZoneService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public EmergencyRequestService(
            EmergencyRequestRepository requestRepository,
            AssignmentRepository assignmentRepository,
            ResponseTeamRepository teamRepository,
            PriorityScoringEngine priorityScoringEngine,
            MultilingualTriageService triageService,
            GeocodingAdapter geocodingAdapter,
            AlertBroadcastService broadcastService,
            AuditLogRepository auditLogRepository,
            UserRepository userRepository,
            MediaForensicsService mediaForensicsService,
            RiskZoneService riskZoneService) {
        this.requestRepository = requestRepository;
        this.assignmentRepository = assignmentRepository;
        this.teamRepository = teamRepository;
        this.priorityScoringEngine = priorityScoringEngine;
        this.triageService = triageService;
        this.geocodingAdapter = geocodingAdapter;
        this.broadcastService = broadcastService;
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
        this.mediaForensicsService = mediaForensicsService;
        this.riskZoneService = riskZoneService;
    }

    @Transactional
    public EmergencyRequestEntity submitRequest(EmergencyRequestInput input) {
        String id = "req-" + UUID.randomUUID().toString().substring(0, 8);
        String trackingCode = "REQ-IND-" + (1000 + (int)(Math.random() * 9000));

        String rawText = input.rawText() != null ? input.rawText() : input.description();
        if (rawText == null) rawText = "";

        // 1. Multilingual Triage (Indic normalization & entity extraction)
        MultilingualTriageService.TriageResult triage = triageService.processText(rawText);

        String effectiveType = input.incidentType() != null && !input.incidentType().isBlank()
                ? input.incidentType() : triage.incidentType();

        int casualties = input.estimatedCasualties() != null ? input.estimatedCasualties() : triage.estimatedCasualties();
        int trapped = input.estimatedTrapped() != null ? input.estimatedTrapped() : triage.estimatedTrapped();
        boolean isLifeThreatening = (input.isLifeThreatening() != null && input.isLifeThreatening()) || triage.isLifeThreatening();

        RequestCategory category = input.category() != null ? input.category() : triage.category();

        // 2. Auto-Priority Scoring Engine
        PriorityScoringEngine.ScoringResult scoring = priorityScoringEngine.evaluatePriority(
                effectiveType, category, 1, casualties, trapped, isLifeThreatening
        );

        // 3. Address resolution
        String address = input.reportedAddress();
        if ((address == null || address.isBlank() || address.contains("Coordinates:")) && input.latitude() != null && input.longitude() != null) {
            address = geocodingAdapter.reverseGeocode(input.latitude().doubleValue(), input.longitude().doubleValue()).data().displayName();
        }
        if (address == null || address.isBlank()) {
            address = String.format("%.4f°N, %.4f°E", input.latitude(), input.longitude());
        }

        String title = input.title();
        if (title == null || title.isBlank()) {
            title = effectiveType + " Emergency reported at " + (address.length() > 50 ? address.substring(0, 50) + "..." : address);
        }

        List<String> cleanPhotos = input.mediaUrls() == null ? List.of()
                : input.mediaUrls().stream().filter(s -> s != null && !s.isBlank()).limit(8).toList();
        List<String> cleanVideos = input.videoUrls() == null ? List.of()
                : input.videoUrls().stream().filter(s -> s != null && !s.isBlank()).limit(6).toList();

        EmergencyRequestEntity entity = new EmergencyRequestEntity();
        entity.setId(id);
        entity.setTrackingCode(trackingCode);
        entity.setTitle(title);
        entity.setDescription(rawText);
        entity.setIncidentType(effectiveType);
        entity.setPriorityScore(scoring.priorityScore());
        entity.setPriorityLevel(scoring.priorityLevel());
        entity.setCategory(scoring.category());
        entity.setStatus(RequestStatus.REPORTED);
        entity.setVerificationStatus(VerificationStatus.PENDING_REVIEW);
        entity.setZoneId(input.zoneId() != null ? input.zoneId() : "zone-mh-mum");
        entity.setLatitude(input.latitude() != null ? input.latitude() : BigDecimal.valueOf(19.0760));
        entity.setLongitude(input.longitude() != null ? input.longitude() : BigDecimal.valueOf(72.8777));
        entity.setAddress(address);
        entity.setReporterName(input.reporterName() != null && !input.reporterName().isBlank() ? input.reporterName() : "Citizen Reporter");
        String contact = input.reporterContact();
        if ((contact == null || contact.isBlank()) && input.reporterUserId() != null) {
            contact = userRepository.findById(input.reporterUserId())
                    .map(u -> u.getPhoneNumber())
                    .orElse(null);
        }
        entity.setReporterContact(contact);
        entity.setReporterUserId(input.reporterUserId());
        entity.setReporterUsername(input.reporterUsername());
        entity.setReporterEmail(input.reporterEmail());
        entity.setEstimatedCasualties(casualties);
        entity.setEstimatedTrapped(trapped);
        entity.setIsLifeThreatening(isLifeThreatening);
        entity.setDetectedLanguage(triage.detectedLanguage());
        entity.setSlaTargetMinutes(scoring.slaTargetMinutes());
        entity.setSlaDeadline(Instant.now().plus(scoring.slaTargetMinutes(), ChronoUnit.MINUTES));
        entity.setReportedAt(Instant.now());
        entity.setNeedsSummary(String.format("{\"rationale\": \"%s\"}", scoring.scoringRationale()));

        try {
            entity.setMediaUrlsJson(objectMapper.writeValueAsString(cleanPhotos));
            entity.setVideoUrlsJson(objectMapper.writeValueAsString(cleanVideos));
            if (!cleanPhotos.isEmpty()) {
                List<Map<String, Object>> forensics = mediaForensicsService.analyzeMediaList(cleanPhotos);
                entity.setMediaForensicsJson(objectMapper.writeValueAsString(forensics));
            }
        } catch (Exception ignored) {}

        EmergencyRequestEntity saved = requestRepository.save(entity);
        riskZoneService.recalculateAllZones();

        // 4. Real-time STOMP Broadcast
        broadcastService.broadcastRequestEvent("REQUEST_CREATED", saved);

        return saved;
    }

    public List<EmergencyRequestEntity> getRequests(String zoneId, RequestStatus status, PriorityLevel priorityLevel, String incidentType) {
        return getRequests(zoneId, status, priorityLevel, incidentType, false);
    }

    public List<EmergencyRequestEntity> getRequests(String zoneId, RequestStatus status, PriorityLevel priorityLevel, String incidentType, boolean includeCompleted) {
        List<EmergencyRequestEntity> results = requestRepository.findFiltered(zoneId, status, priorityLevel, incidentType);
        if (status == null && !includeCompleted) {
            return results.stream()
                    .filter(r -> r.getStatus() != RequestStatus.RESOLVED && r.getStatus() != RequestStatus.CANCELLED)
                    .toList();
        }
        return results;
    }

    public Optional<EmergencyRequestEntity> getRequestById(String id) {
        return requestRepository.findById(id);
    }

    public Optional<EmergencyRequestEntity> getRequestByTrackingCode(String trackingCode) {
        return requestRepository.findByTrackingCode(trackingCode);
    }

    public Optional<Map<String, Object>> getDetailedTrackingReport(String trackingCode) {
        if (trackingCode == null || trackingCode.isBlank()) return Optional.empty();
        return requestRepository.findByTrackingCode(trackingCode.trim().toUpperCase())
                .map(req -> {
                    List<AssignmentEntity> rawAssignments = assignmentRepository.findByRequestId(req.getId());
                    List<Map<String, Object>> assignedUnits = new ArrayList<>();
                    for (AssignmentEntity a : rawAssignments) {
                        ResponseTeamEntity team = teamRepository.findById(a.getTeamId()).orElse(null);
                        Map<String, Object> unitMap = new LinkedHashMap<>();
                        unitMap.put("assignmentId", a.getId());
                        unitMap.put("status", a.getStatus().name());
                        unitMap.put("taskBrief", a.getTaskBrief());
                        unitMap.put("estimatedArrivalMinutes", a.getEstimatedArrivalMinutes());
                        unitMap.put("routeDistanceMeters", a.getRouteDistanceMeters());
                        unitMap.put("assignedAt", a.getAssignedAt());
                        unitMap.put("enRouteAt", a.getEnRouteAt());
                        unitMap.put("onSceneAt", a.getOnSceneAt());
                        unitMap.put("resolvedAt", a.getResolvedAt());
                        unitMap.put("responderNotes", a.getResponderNotes());
                        if (team != null) {
                            unitMap.put("teamCallSign", team.getCallSign());
                            unitMap.put("teamType", team.getTeamType().name());
                            unitMap.put("baseStationName", team.getBaseStationName());
                            unitMap.put("contactRadio", team.getContactRadio());
                        }
                        assignedUnits.add(unitMap);
                    }

                    RequestStatus st = req.getStatus() != null ? req.getStatus() : RequestStatus.REPORTED;
                    String stageKey;
                    String stageLabel;
                    int progressPercent;
                    switch (st) {
                        case RESOLVED -> {
                            stageKey = "COMPLETED";
                            stageLabel = "Completed / Emergency Resolved";
                            progressPercent = 100;
                        }
                        case ON_SCENE -> {
                            stageKey = "ONGOING";
                            stageLabel = "Ongoing — Rescue Teams On Scene";
                            progressPercent = 85;
                        }
                        case ASSIGNED -> {
                            stageKey = "ONGOING";
                            stageLabel = "Ongoing — Response Unit Dispatched";
                            progressPercent = 70;
                        }
                        case TRIAGED -> {
                            stageKey = "REVIEWED";
                            stageLabel = "Verified & Triaged — Preparing Response";
                            progressPercent = 45;
                        }
                        case CANCELLED -> {
                            stageKey = "CANCELLED";
                            stageLabel = req.getVerificationStatus() == VerificationStatus.FAKE
                                    ? "Cancelled — Flagged as Invalid/Fake"
                                    : "Cancelled / Closed";
                            progressPercent = 0;
                        }
                        default -> {
                            stageKey = "PENDING";
                            stageLabel = "Pending Control Room Review";
                            progressPercent = 20;
                        }
                    }

                    Integer etaMins = assignedUnits.stream()
                            .map(u -> u.get("estimatedArrivalMinutes"))
                            .filter(v -> v instanceof Number)
                            .map(v -> ((Number) v).intValue())
                            .findFirst()
                            .orElse(req.getSlaTargetMinutes());

                    Map<String, Object> publicSummary = new LinkedHashMap<>();
                    publicSummary.put("id", req.getId());
                    publicSummary.put("trackingCode", req.getTrackingCode());
                    publicSummary.put("title", req.getTitle());
                    publicSummary.put("address", req.getAddress());
                    publicSummary.put("incidentType", req.getIncidentType());
                    publicSummary.put("status", st.name());
                    publicSummary.put("priorityLevel", req.getPriorityLevel().name());
                    publicSummary.put("slaTargetMinutes", req.getSlaTargetMinutes());

                    Map<String, Object> payload = new LinkedHashMap<>();
                    payload.put("report", Map.of(
                            "trackingId", req.getTrackingCode(),
                            "incidentId", req.getId(),
                            "status", req.getVerificationStatus().name()
                    ));
                    payload.put("incident", publicSummary);
                    payload.put("incidentStatus", st.name());
                    payload.put("stageKey", stageKey);
                    payload.put("stageLabel", stageLabel);
                    payload.put("progressPercent", progressPercent);
                    payload.put("priorityLevel", req.getPriorityLevel().name());
                    payload.put("verificationStatus", req.getVerificationStatus().name());
                    payload.put("verifiedBy", req.getVerifiedBy());
                    payload.put("verifiedAt", req.getVerifiedAt());
                    payload.put("verificationNotes", req.getVerificationNotes());
                    payload.put("etaMinutes", etaMins);
                    payload.put("reportedAt", req.getReportedAt());
                    payload.put("resolvedAt", req.getResolvedAt());
                    payload.put("updatedAt", req.getUpdatedAt());
                    payload.put("assignedUnits", assignedUnits);
                    return payload;
                });
    }

    @Transactional
    public EmergencyRequestEntity updateIncidentStatus(
            String id,
            RequestStatus nextStatus,
            VerificationStatus optionalVerification,
            String notes,
            PriorityLevel priorityLevel,
            String actorId,
            String actorName) {
        EmergencyRequestEntity entity = requestRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));

        String prevVal = String.format("{\"verification\": \"%s\", \"status\": \"%s\", \"priority\": \"%s\"}",
                entity.getVerificationStatus(), entity.getStatus(), entity.getPriorityLevel());

        entity.setStatus(nextStatus);
        if (nextStatus == RequestStatus.RESOLVED) {
            if (entity.getResolvedAt() == null) entity.setResolvedAt(Instant.now());
            if (entity.getVerificationStatus() == VerificationStatus.PENDING_REVIEW) {
                entity.setVerificationStatus(VerificationStatus.GENUINE);
            }
        } else if (nextStatus != RequestStatus.CANCELLED) {
            entity.setResolvedAt(null);
        }

        if (optionalVerification != null) {
            entity.setVerificationStatus(optionalVerification);
        }
        if (priorityLevel != null) {
            entity.setPriorityLevel(priorityLevel);
            if (priorityLevel == PriorityLevel.CRITICAL) entity.setPriorityScore(BigDecimal.valueOf(92.0));
            else if (priorityLevel == PriorityLevel.HIGH) entity.setPriorityScore(BigDecimal.valueOf(78.0));
            else if (priorityLevel == PriorityLevel.MEDIUM) entity.setPriorityScore(BigDecimal.valueOf(55.0));
            else entity.setPriorityScore(BigDecimal.valueOf(30.0));
        }

        entity.setVerifiedBy(actorName != null ? actorName : actorId);
        entity.setVerifiedAt(Instant.now());
        if (notes != null && !notes.isBlank()) {
            entity.setVerificationNotes(notes);
        }

        EmergencyRequestEntity updated = requestRepository.save(entity);
        riskZoneService.recalculateAllZones();

        AuditLogEntity audit = new AuditLogEntity(
                "audit-" + UUID.randomUUID().toString().substring(0, 8),
                "EMERGENCY_REQUEST",
                id,
                "ADMIN_STATUS_" + nextStatus.name(),
                actorId != null ? actorId : "admin",
                actorName != null ? actorName : "NDMA Administrator",
                notes != null && !notes.isBlank() ? notes : ("Admin updated lifecycle status to " + nextStatus.name())
        );
        audit.setPreviousValue(prevVal);
        audit.setNewValue(String.format("{\"verification\": \"%s\", \"status\": \"%s\", \"priority\": \"%s\"}",
                updated.getVerificationStatus(), updated.getStatus(), updated.getPriorityLevel()));
        auditLogRepository.save(audit);

        broadcastService.broadcastRequestEvent("REQUEST_STATUS_UPDATED", updated);
        return updated;
    }

    @Transactional
    public EmergencyRequestEntity analyzeIncidentMedia(String id, String actorId, String actorName) {
        EmergencyRequestEntity entity = requestRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));

        List<String> photos = entity.getMediaUrls();
        List<Map<String, Object>> reports = mediaForensicsService.analyzeMediaList(photos);
        try {
            entity.setMediaForensicsJson(objectMapper.writeValueAsString(reports));
        } catch (Exception e) {
            throw new IllegalStateException("Unable to serialize forensic analysis", e);
        }

        EmergencyRequestEntity saved = requestRepository.save(entity);
        AuditLogEntity audit = new AuditLogEntity(
                "audit-" + UUID.randomUUID().toString().substring(0, 8),
                "EMERGENCY_REQUEST",
                id,
                "MEDIA_FORENSICS_SCAN",
                actorId != null ? actorId : "admin",
                actorName != null ? actorName : "NDMA Administrator",
                "Executed metadata/EXIF & Laplacian noise analysis on " + photos.size() + " attached photo(s)"
        );
        auditLogRepository.save(audit);
        return saved;
    }

    @Transactional
    public EmergencyRequestEntity verifyIncident(
            String id,
            VerificationStatus verificationStatus,
            String notes,
            PriorityLevel priorityLevel,
            RequestStatus nextStatus,
            String actorId,
            String actorName) {
        EmergencyRequestEntity entity = requestRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));

        String prevVal = String.format("{\"verification\": \"%s\", \"status\": \"%s\", \"priority\": \"%s\"}",
                entity.getVerificationStatus(), entity.getStatus(), entity.getPriorityLevel());

        entity.setVerificationStatus(verificationStatus);
        entity.setVerifiedBy(actorName != null ? actorName : actorId);
        entity.setVerifiedAt(Instant.now());
        entity.setVerificationNotes(notes);

        if (verificationStatus == VerificationStatus.FAKE) {
            entity.setStatus(RequestStatus.CANCELLED);
            entity.setPriorityScore(BigDecimal.ZERO);
            entity.setPriorityLevel(PriorityLevel.LOW);
        } else {
            if (nextStatus != null) {
                entity.setStatus(nextStatus);
            } else if (verificationStatus == VerificationStatus.GENUINE && entity.getStatus() == RequestStatus.REPORTED) {
                entity.setStatus(RequestStatus.TRIAGED);
            }
            if (priorityLevel != null) {
                entity.setPriorityLevel(priorityLevel);
                if (priorityLevel == PriorityLevel.CRITICAL) entity.setPriorityScore(BigDecimal.valueOf(92.0));
                else if (priorityLevel == PriorityLevel.HIGH) entity.setPriorityScore(BigDecimal.valueOf(78.0));
                else if (priorityLevel == PriorityLevel.MEDIUM) entity.setPriorityScore(BigDecimal.valueOf(55.0));
                else entity.setPriorityScore(BigDecimal.valueOf(30.0));
            }
        }

        EmergencyRequestEntity updated = requestRepository.save(entity);
        riskZoneService.recalculateAllZones();

        AuditLogEntity audit = new AuditLogEntity(
                "audit-" + UUID.randomUUID().toString().substring(0, 8),
                "EMERGENCY_REQUEST",
                id,
                "ADMIN_VERIFICATION_" + verificationStatus.name(),
                actorId != null ? actorId : "admin",
                actorName != null ? actorName : "NDMA Administrator",
                notes != null && !notes.isBlank() ? notes : ("Marked report as " + verificationStatus.name())
        );
        audit.setPreviousValue(prevVal);
        audit.setNewValue(String.format("{\"verification\": \"%s\", \"status\": \"%s\", \"priority\": \"%s\"}",
                updated.getVerificationStatus(), updated.getStatus(), updated.getPriorityLevel()));
        auditLogRepository.save(audit);

        broadcastService.broadcastRequestEvent("REQUEST_VERIFIED", updated);
        return updated;
    }

    @Transactional
    public void deleteIncident(String id, String actorId, String actorName) {
        EmergencyRequestEntity entity = requestRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));

        // Release any teams exclusively assigned to this request and clear FK-restricted assignment rows
        List<AssignmentEntity> assignments = assignmentRepository.findByRequestId(id);
        for (AssignmentEntity assignment : assignments) {
            if (assignment.getTeamId() != null) {
                boolean hasOtherActiveAssignments = assignmentRepository.findByTeamId(assignment.getTeamId()).stream()
                        .anyMatch(other -> !id.equals(other.getRequestId())
                                && other.getStatus() != com.aegisops.platform.enums.AssignmentStatus.RESOLVED);
                if (!hasOtherActiveAssignments) {
                    teamRepository.findById(assignment.getTeamId()).ifPresent(team -> {
                        if (team.getStatus() != TeamStatus.AVAILABLE) {
                            team.setStatus(TeamStatus.AVAILABLE);
                            ResponseTeamEntity savedTeam = teamRepository.save(team);
                            broadcastService.broadcastTeamStatus(savedTeam, null);
                        }
                    });
                }
            }
        }
        if (!assignments.isEmpty()) {
            assignmentRepository.deleteAll(assignments);
            assignmentRepository.flush();
        }

        String trackingCode = entity.getTrackingCode();
        String title = entity.getTitle();
        requestRepository.delete(entity);
        requestRepository.flush();
        riskZoneService.recalculateAllZones();

        AuditLogEntity audit = new AuditLogEntity(
                "audit-" + UUID.randomUUID().toString().substring(0, 8),
                "EMERGENCY_REQUEST",
                id,
                "ADMIN_REPORT_DELETED",
                actorId != null ? actorId : "admin",
                actorName != null ? actorName : "NDMA Administrator",
                "Permanently deleted report " + trackingCode + " (" + title + ")"
        );
        audit.setPreviousValue(String.format("{\"trackingCode\": \"%s\", \"status\": \"%s\"}", trackingCode, entity.getStatus()));
        audit.setNewValue("{\"deleted\": true}");
        auditLogRepository.save(audit);

        broadcastService.broadcastRequestEvent("REQUEST_DELETED", entity);
    }

    @Transactional
    public EmergencyRequestEntity manualOverride(String id, OverrideInput override) {
        EmergencyRequestEntity entity = requestRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Request not found: " + id));

        String prevVal = String.format("{\"score\": %s, \"level\": \"%s\", \"status\": \"%s\"}",
                entity.getPriorityScore(), entity.getPriorityLevel(), entity.getStatus());

        if (override.priorityScore() != null) entity.setPriorityScore(override.priorityScore());
        if (override.priorityLevel() != null) entity.setPriorityLevel(override.priorityLevel());
        if (override.category() != null) entity.setCategory(override.category());
        if (override.status() != null) entity.setStatus(override.status());

        entity.setManualOverride(true);
        entity.setOverrideReason(override.overrideReason() != null ? override.overrideReason() : "Dispatcher Manual Triage Override");
        entity.setOverriddenBy(override.actorName() != null ? override.actorName() : "Operator");

        EmergencyRequestEntity updated = requestRepository.save(entity);
        riskZoneService.recalculateAllZones();

        // Audit Trail
        AuditLogEntity audit = new AuditLogEntity(
                "audit-" + UUID.randomUUID().toString().substring(0, 8),
                "EMERGENCY_REQUEST",
                id,
                "MANUAL_OVERRIDE",
                override.actorId() != null ? override.actorId() : "dispatcher",
                override.actorName() != null ? override.actorName() : "Dispatcher",
                override.overrideReason()
        );
        audit.setPreviousValue(prevVal);
        audit.setNewValue(String.format("{\"score\": %s, \"level\": \"%s\", \"status\": \"%s\"}",
                updated.getPriorityScore(), updated.getPriorityLevel(), updated.getStatus()));
        auditLogRepository.save(audit);

        broadcastService.broadcastRequestEvent("REQUEST_OVERRIDDEN", updated);

        return updated;
    }
}
