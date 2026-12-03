package com.aegisops.platform.service;

import com.aegisops.platform.entity.AuditLogEntity;
import com.aegisops.platform.repository.AuditLogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class CrossJurisdictionService {

    private static final Logger log = LoggerFactory.getLogger(CrossJurisdictionService.class);

    private final AlertBroadcastService broadcastService;
    private final AuditLogRepository auditLogRepository;

    public record CrossJurisdictionRequest(
            String id,
            String sourceJurisdiction,
            String targetJurisdiction,
            String hazardType,
            String requestedResource,
            String urgency,
            String status,
            String requestedAt,
            String dispatchedAt,
            String approvalNotes,
            String approvedBy
    ) {}

    private final Map<String, CrossJurisdictionRequest> requests = new ConcurrentHashMap<>();

    public CrossJurisdictionService(AlertBroadcastService broadcastService, AuditLogRepository auditLogRepository) {
        this.broadcastService = broadcastService;
        this.auditLogRepository = auditLogRepository;
    }

    public List<CrossJurisdictionRequest> getAllRequests() {
        return new ArrayList<>(requests.values());
    }

    public Optional<CrossJurisdictionRequest> getRequestById(String id) {
        return Optional.ofNullable(requests.get(id));
    }

    public CrossJurisdictionRequest approveRequest(String id, String approvedBy, String notes) {
        CrossJurisdictionRequest req = requests.get(id);
        if (req == null) {
            throw new IllegalArgumentException("Mutual aid request not found: " + id);
        }

        String effectiveApprover = approvedBy != null && !approvedBy.isBlank() ? approvedBy : "NDMA_NATIONAL_COORDINATOR";
        String effectiveNotes = notes != null && !notes.isBlank() ? notes : "Approved by National EOC Commander.";

        CrossJurisdictionRequest approved = new CrossJurisdictionRequest(
                req.id(),
                req.sourceJurisdiction(),
                req.targetJurisdiction(),
                req.hazardType(),
                req.requestedResource(),
                req.urgency(),
                "APPROVED",
                req.requestedAt(),
                Instant.now().toString(),
                effectiveNotes,
                effectiveApprover
        );

        requests.put(id, approved);

        try {
            String auditId = "aud-mut-" + UUID.randomUUID().toString().substring(0, 8);
            AuditLogEntity logEntry = new AuditLogEntity(
                    auditId,
                    "MUTUAL_AID_REQUEST",
                    id,
                    "CROSS_JURISDICTION_APPROVED",
                    effectiveApprover,
                    req.sourceJurisdiction() + " -> " + req.targetJurisdiction(),
                    effectiveNotes
            );
            logEntry.setNewValue("{\"status\":\"APPROVED\",\"resource\":\"" + req.requestedResource() + "\"}");
            auditLogRepository.save(logEntry);
        } catch (Exception ex) {
            log.warn("Failed to write audit log for mutual aid approval: {}", ex.getMessage());
        }

        broadcastService.broadcastCrossJurisdictionRequest(approved);
        return approved;
    }

    public CrossJurisdictionRequest rejectRequest(String id, String rejectedBy, String reason) {
        CrossJurisdictionRequest req = requests.get(id);
        if (req == null) {
            throw new IllegalArgumentException("Mutual aid request not found: " + id);
        }

        CrossJurisdictionRequest rejected = new CrossJurisdictionRequest(
                req.id(),
                req.sourceJurisdiction(),
                req.targetJurisdiction(),
                req.hazardType(),
                req.requestedResource(),
                req.urgency(),
                "REJECTED",
                req.requestedAt(),
                null,
                reason != null ? reason : "Rejected by command",
                rejectedBy != null ? rejectedBy : "NDMA_COMMANDER"
        );

        requests.put(id, rejected);
        broadcastService.broadcastCrossJurisdictionRequest(rejected);
        return rejected;
    }

    public CrossJurisdictionRequest createRequest(
            String sourceJurisdiction,
            String targetJurisdiction,
            String hazardType,
            String requestedResource,
            String urgency
    ) {
        String id = "MUT-AID-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        CrossJurisdictionRequest req = new CrossJurisdictionRequest(
                id,
                sourceJurisdiction,
                targetJurisdiction,
                hazardType,
                requestedResource,
                urgency != null ? urgency : "HIGH",
                "PENDING_APPROVAL",
                Instant.now().toString(),
                null,
                null,
                null
        );

        requests.put(id, req);
        broadcastService.broadcastCrossJurisdictionRequest(req);
        return req;
    }
}
