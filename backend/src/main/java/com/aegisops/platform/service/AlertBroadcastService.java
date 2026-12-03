package com.aegisops.platform.service;

import com.aegisops.platform.entity.AlertEntity;
import com.aegisops.platform.entity.AssignmentEntity;
import com.aegisops.platform.entity.EmergencyRequestEntity;
import com.aegisops.platform.entity.ResponseTeamEntity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;

@Service
public class AlertBroadcastService {

    private static final Logger log = LoggerFactory.getLogger(AlertBroadcastService.class);
    private final SimpMessagingTemplate messagingTemplate;

    public AlertBroadcastService(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void broadcastAlert(AlertEntity alert) {
        try {
            Map<String, Object> payload = Map.of(
                    "type", "ALERT_ISSUED",
                    "timestamp", Instant.now().toString(),
                    "data", alert
            );
            messagingTemplate.convertAndSend("/topic/alerts", payload);
            if (alert.getZoneId() != null) {
                messagingTemplate.convertAndSend("/topic/zones/" + alert.getZoneId(), payload);
            }
        } catch (Exception ex) {
            log.warn("STOMP broadcast alert error: {}", ex.getMessage());
        }
    }

    public void broadcastRequestEvent(String eventType, EmergencyRequestEntity request) {
        try {
            Map<String, Object> payload = Map.of(
                    "type", eventType,
                    "timestamp", Instant.now().toString(),
                    "data", Map.of(
                            "id", request.getId(),
                            "trackingCode", request.getTrackingCode() != null ? request.getTrackingCode() : "",
                            "status", request.getStatus() != null ? request.getStatus().name() : "REPORTED",
                            "priorityLevel", request.getPriorityLevel() != null ? request.getPriorityLevel().name() : "MEDIUM",
                            "incidentType", request.getIncidentType() != null ? request.getIncidentType() : "OTHER",
                            "isLifeThreatening", Boolean.TRUE.equals(request.getIsLifeThreatening())
                    )
            );
            // Only Admin workstations subscribe to /topic/admin/requests so citizen screens never receive report streams
            messagingTemplate.convertAndSend("/topic/admin/requests", payload);
        } catch (Exception ex) {
            log.warn("STOMP broadcast request error: {}", ex.getMessage());
        }
    }

    public void broadcastTeamStatus(ResponseTeamEntity team, AssignmentEntity assignment) {
        try {
            Map<String, Object> payload = Map.of(
                    "type", "TEAM_STATUS_CHANGED",
                    "timestamp", Instant.now().toString(),
                    "data", Map.of(
                            "team", team,
                            "assignment", assignment != null ? assignment : Map.of()
                    )
            );
            messagingTemplate.convertAndSend("/topic/teams", payload);
        } catch (Exception ex) {
            log.warn("STOMP broadcast team error: {}", ex.getMessage());
        }
    }

    public void broadcastHospitalCapacity(com.aegisops.platform.adapter.EmergencyFacility facility) {
        try {
            Map<String, Object> payload = Map.of(
                    "type", "HOSPITAL_CAPACITY_UPDATED",
                    "timestamp", Instant.now().toString(),
                    "data", facility
            );
            messagingTemplate.convertAndSend("/topic/hospitals", payload);
        } catch (Exception ex) {
            log.warn("STOMP broadcast hospital capacity error: {}", ex.getMessage());
        }
    }

    public void broadcastCrossJurisdictionRequest(Object request) {
        try {
            Map<String, Object> payload = Map.of(
                    "type", "MUTUAL_AID_REQUEST_UPDATED",
                    "timestamp", Instant.now().toString(),
                    "data", request
            );
            messagingTemplate.convertAndSend("/topic/national", payload);
        } catch (Exception ex) {
            log.warn("STOMP broadcast mutual aid request error: {}", ex.getMessage());
        }
    }
}

