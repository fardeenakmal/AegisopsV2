package com.aegisops.platform.adapter;

import com.aegisops.platform.enums.FeedSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
public class OverpassOsmAdapter {

    private static final Logger log = LoggerFactory.getLogger(OverpassOsmAdapter.class);
    private final RestClient restClient;

    public OverpassOsmAdapter() {
        this.restClient = RestClient.builder()
                .defaultHeader("User-Agent", "AegisOps-DisasterPlatform/2.0 (Emergency Response Coordinator; India)")
                .build();
    }

    public DataFeedResult<List<EmergencyFacility>> fetchHospitals(double lat, double lon, int radiusMeters) {
        List<EmergencyFacility> facilities = new ArrayList<>();
        try {
            String query = String.format(
                    "[out:json][timeout:12];node[\"amenity\"=\"hospital\"](around:%d,%.4f,%.4f);out body 20;",
                    Math.min(radiusMeters, 35000), lat, lon);

            Map response = restClient.post()
                    .uri("https://overpass-api.de/api/interpreter")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body("data=" + java.net.URLEncoder.encode(query, java.nio.charset.StandardCharsets.UTF_8))
                    .retrieve()
                    .body(Map.class);

            if (response != null && response.containsKey("elements")) {
                List elements = (List) response.get("elements");
                for (Object elObj : elements) {
                    if (elObj instanceof Map el) {
                        String id = "osm-hosp-" + el.get("id");
                        double elLat = ((Number) el.get("lat")).doubleValue();
                        double elLon = ((Number) el.get("lon")).doubleValue();

                        Map tags = el.get("tags") instanceof Map t ? t : Map.of();
                        String name = String.valueOf(tags.getOrDefault("name:en", tags.getOrDefault("name", "Hospital (" + el.get("id") + ")")));
                        String phone = tags.containsKey("phone")
                                ? String.valueOf(tags.get("phone"))
                                : (tags.containsKey("contact:phone") ? String.valueOf(tags.get("contact:phone")) : "");
                        String street = tags.containsKey("addr:full")
                                ? String.valueOf(tags.get("addr:full"))
                                : String.valueOf(tags.getOrDefault("addr:street", tags.getOrDefault("addr:suburb", "")));

                        // Use only real OSM tags when available; 0 indicates unreported until updated by hospital admin
                        int totalBeds = 0;
                        if (tags.containsKey("beds")) {
                            try {
                                totalBeds = Math.max(0, Integer.parseInt(String.valueOf(tags.get("beds")).replaceAll("[^0-9]", "")));
                            } catch (Exception ignored) {}
                        }
                        int totalIcu = 0;
                        if (tags.containsKey("icu:beds")) {
                            try {
                                totalIcu = Math.max(0, Integer.parseInt(String.valueOf(tags.get("icu:beds")).replaceAll("[^0-9]", "")));
                            } catch (Exception ignored) {}
                        }

                        facilities.add(new EmergencyFacility(
                                id, name, "HOSPITAL", elLat, elLon,
                                totalBeds, totalBeds, totalIcu, totalIcu, false, street, phone
                        ));
                    }
                }

                return DataFeedResult.live(facilities, FeedSource.OPEN_STREET_MAP, "Live OpenStreetMap Overpass GIS Facilities");
            }
        } catch (Exception ex) {
            log.warn("Overpass API query exception for (lat={}, lon={}): {}", lat, lon, ex.getMessage());
        }

        return DataFeedResult.fallback(List.of(), FeedSource.OPEN_STREET_MAP, "OpenStreetMap Overpass API unreachable or returned 0 hospitals");
    }
}
