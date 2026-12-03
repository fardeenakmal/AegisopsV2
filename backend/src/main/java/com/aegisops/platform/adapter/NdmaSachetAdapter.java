package com.aegisops.platform.adapter;

import com.aegisops.platform.enums.FeedSource;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
public class NdmaSachetAdapter implements GovernmentAlertAdapter {

    private static final Logger log = LoggerFactory.getLogger(NdmaSachetAdapter.class);
    public static final String SACHET_ALERTS_URL = "https://sachet.ndma.gov.in/cap_public_website/FetchAllAlertDetails";

    private final RestClient restClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public NdmaSachetAdapter() {
        this.restClient = RestClient.builder()
                .defaultHeader("User-Agent", "AegisOps-Bharat/2.0")
                .build();
    }

    @Override
    public DataFeedResult<List<GovernmentAlertItem>> fetchActiveAlerts() {
        try {
            String rawJson = restClient.get()
                    .uri(SACHET_ALERTS_URL)
                    .retrieve()
                    .body(String.class);

            if (rawJson != null && rawJson.trim().startsWith("[")) {
                List<Map<String, Object>> rows = objectMapper.readValue(rawJson, new TypeReference<>() {});
                List<GovernmentAlertItem> items = new ArrayList<>();
                for (Map<String, Object> row : rows) {
                    String id = String.valueOf(row.getOrDefault("identifier", System.nanoTime()));
                    String disasterType = str(row.get("disaster_type"), "Weather / Disaster Advisory");
                    String severityRaw = str(row.get("severity"), "WATCH");
                    String area = str(row.get("area_description"), "India");
                    String warningMsg = str(row.get("warning_message"), str(row.get("description"), disasterType + " alert issued for " + area));
                    String start = str(row.get("effective_start_time"), Instant.now().toString());
                    String end = str(row.get("effective_end_time"), "");
                    String source = str(row.get("alert_source"), "NDMA SACHET (Govt. of India)");

                    String normalizedSev = mapSachetSeverity(severityRaw);
                    items.add(new GovernmentAlertItem(
                            "sachet-" + id,
                            source,
                            disasterType + " (" + severityRaw + ") — " + area,
                            warningMsg,
                            end.isBlank() ? "Follow NDMA / SDMA local advisories." : ("Valid until " + end + ". Follow local SDMA guidance."),
                            normalizedSev,
                            severityRaw,
                            area,
                            start
                    ));
                }
                if (!items.isEmpty()) {
                    return DataFeedResult.live(items, FeedSource.NDMA_SACHET, "Live NDMA SACHET Govt. of India CAP Feed");
                }
            }
        } catch (Exception ex) {
            log.warn("NDMA SACHET government portal notice: {}", ex.getMessage());
        }

        return DataFeedResult.fallback(List.of(), FeedSource.NDMA_SACHET, "NDMA SACHET Portal: No active bulletins or portal offline");
    }

    private String mapSachetSeverity(String raw) {
        String u = raw.toUpperCase();
        if (u.contains("RED") || u.contains("WARNING") || u.contains("EXTREME") || u.contains("SEVERE")) {
            return "CRITICAL";
        }
        if (u.contains("ORANGE") || u.contains("ALERT") || u.contains("MODERATE")) {
            return "HIGH";
        }
        return "MEDIUM";
    }

    private String str(Object val, String fallback) {
        if (val == null) return fallback;
        String s = String.valueOf(val).trim();
        return s.isEmpty() || "null".equalsIgnoreCase(s) ? fallback : s;
    }
}
