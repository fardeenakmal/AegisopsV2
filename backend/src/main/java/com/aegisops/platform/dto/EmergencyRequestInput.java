package com.aegisops.platform.dto;

import com.aegisops.platform.enums.RequestCategory;
import java.math.BigDecimal;
import java.util.List;

public record EmergencyRequestInput(
        String title,
        String description,
        String rawText,
        BigDecimal latitude,
        BigDecimal longitude,
        String reportedAddress,
        String reporterName,
        String reporterContact,
        String zoneId,
        String incidentType,
        RequestCategory category,
        Integer estimatedCasualties,
        Integer estimatedTrapped,
        Boolean isLifeThreatening,
        List<String> mediaUrls,
        List<String> videoUrls,
        String reporterUserId,
        String reporterUsername,
        String reporterEmail
) {
    public EmergencyRequestInput(
            String title,
            String description,
            String rawText,
            BigDecimal latitude,
            BigDecimal longitude,
            String reportedAddress,
            String reporterName,
            String reporterContact,
            String zoneId,
            String incidentType,
            RequestCategory category,
            Integer estimatedCasualties,
            Integer estimatedTrapped,
            Boolean isLifeThreatening,
            List<String> mediaUrls,
            List<String> videoUrls) {
        this(title, description, rawText, latitude, longitude, reportedAddress, reporterName, reporterContact,
                zoneId, incidentType, category, estimatedCasualties, estimatedTrapped, isLifeThreatening,
                mediaUrls, videoUrls, null, null, null);
    }

    public EmergencyRequestInput(
            String title,
            String description,
            String rawText,
            BigDecimal latitude,
            BigDecimal longitude,
            String reportedAddress,
            String reporterName,
            String reporterContact,
            String zoneId,
            String incidentType,
            RequestCategory category,
            Integer estimatedCasualties,
            Integer estimatedTrapped,
            Boolean isLifeThreatening) {
        this(title, description, rawText, latitude, longitude, reportedAddress, reporterName, reporterContact,
                zoneId, incidentType, category, estimatedCasualties, estimatedTrapped, isLifeThreatening,
                List.of(), List.of(), null, null, null);
    }
}
