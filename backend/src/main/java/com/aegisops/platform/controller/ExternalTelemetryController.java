package com.aegisops.platform.controller;

import com.aegisops.platform.adapter.*;
import com.aegisops.platform.entity.EmergencyRequestEntity;
import com.aegisops.platform.entity.ResponseTeamEntity;
import com.aegisops.platform.entity.RiskZoneEntity;
import com.aegisops.platform.enums.PriorityLevel;
import com.aegisops.platform.enums.RequestStatus;
import com.aegisops.platform.enums.TeamStatus;
import com.aegisops.platform.repository.AlertRepository;
import com.aegisops.platform.repository.AuditLogRepository;
import com.aegisops.platform.repository.EmergencyRequestRepository;
import com.aegisops.platform.repository.ResponseTeamRepository;
import com.aegisops.platform.repository.RiskZoneRepository;
import com.aegisops.platform.service.CrossJurisdictionService;
import com.aegisops.platform.service.HospitalCapacityService;
import com.aegisops.platform.service.RiskZoneService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.sql.DataSource;
import java.lang.management.ManagementFactory;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.Statement;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

@RestController
public class ExternalTelemetryController {

    private final WeatherAdapter weatherAdapter;
    private final GeocodingAdapter geocodingAdapter;
    private final HydrologicalAdapter hydrologicalAdapter;
    private final SeismicAdapter seismicAdapter;
    private final NasaEonetAdapter nasaEonetAdapter;
    private final GdacsAdapter gdacsAdapter;
    private final GovernmentAlertAdapter governmentAlertAdapter;
    private final RiskZoneService riskZoneService;
    private final EmergencyRequestRepository requestRepository;
    private final ResponseTeamRepository teamRepository;
    private final RiskZoneRepository zoneRepository;
    private final AlertRepository alertRepository;
    private final AuditLogRepository auditLogRepository;
    private final HospitalCapacityService hospitalCapacityService;
    private final CrossJurisdictionService crossJurisdictionService;
    private final DataSource dataSource;
    private final HttpClient probeClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public ExternalTelemetryController(
            WeatherAdapter weatherAdapter,
            GeocodingAdapter geocodingAdapter,
            HydrologicalAdapter hydrologicalAdapter,
            SeismicAdapter seismicAdapter,
            NasaEonetAdapter nasaEonetAdapter,
            GdacsAdapter gdacsAdapter,
            GovernmentAlertAdapter governmentAlertAdapter,
            RiskZoneService riskZoneService,
            EmergencyRequestRepository requestRepository,
            ResponseTeamRepository teamRepository,
            RiskZoneRepository zoneRepository,
            AlertRepository alertRepository,
            AuditLogRepository auditLogRepository,
            HospitalCapacityService hospitalCapacityService,
            CrossJurisdictionService crossJurisdictionService,
            DataSource dataSource) {
        this.weatherAdapter = weatherAdapter;
        this.geocodingAdapter = geocodingAdapter;
        this.hydrologicalAdapter = hydrologicalAdapter;
        this.seismicAdapter = seismicAdapter;
        this.nasaEonetAdapter = nasaEonetAdapter;
        this.gdacsAdapter = gdacsAdapter;
        this.governmentAlertAdapter = governmentAlertAdapter;
        this.riskZoneService = riskZoneService;
        this.requestRepository = requestRepository;
        this.teamRepository = teamRepository;
        this.zoneRepository = zoneRepository;
        this.alertRepository = alertRepository;
        this.auditLogRepository = auditLogRepository;
        this.hospitalCapacityService = hospitalCapacityService;
        this.crossJurisdictionService = crossJurisdictionService;
        this.dataSource = dataSource;
        this.probeClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    @GetMapping("/health")
    public ResponseEntity<?> health() {
        return ResponseEntity.ok(Map.of(
                "status", "HEALTHY",
                "service", "AegisOps Emergency Coordination Platform",
                "version", "2.0.0",
                "timestamp", Instant.now().toString()
        ));
    }

    @GetMapping("/api/external/weather")
    public ResponseEntity<?> getWeather(
            @RequestParam(defaultValue = "19.0760") double lat,
            @RequestParam(defaultValue = "72.8777") double lon
    ) {
        DataFeedResult<LiveWeatherReport> res = weatherAdapter.fetchLiveWeather(lat, lon);
        if (res.data() == null) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", res.disclaimer(), "isLive", false));
        }
        return ResponseEntity.ok(res.data());
    }

    @GetMapping("/api/external/geocode")
    public ResponseEntity<?> reverseGeocode(@RequestParam double lat, @RequestParam double lon) {
        DataFeedResult<GeocodedLocation> res = geocodingAdapter.reverseGeocode(lat, lon);
        return ResponseEntity.ok(res.data());
    }

    @GetMapping("/api/external/search")
    public ResponseEntity<?> searchLocations(@RequestParam String q) {
        DataFeedResult<List<GeocodedLocation>> res = geocodingAdapter.searchLocation(q);
        return ResponseEntity.ok(res.data());
    }

    @GetMapping("/api/external/flood")
    public ResponseEntity<?> getFloodTelemetry(
            @RequestParam(defaultValue = "19.0760") double lat,
            @RequestParam(defaultValue = "72.8777") double lon,
            @RequestParam(required = false) String basin
    ) {
        DataFeedResult<RiverDischargeReport> res = hydrologicalAdapter.fetchRiverDischarge(lat, lon, basin);
        if (res.data() == null) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", res.disclaimer(), "isLive", false));
        }
        return ResponseEntity.ok(res.data());
    }

    @GetMapping("/api/external/earthquakes")
    public ResponseEntity<?> getRecentEarthquakes() {
        DataFeedResult<List<SeismicEvent>> res = seismicAdapter.fetchRecentEarthquakes(null);
        return ResponseEntity.ok(Map.of(
                "events", res.data(),
                "count", res.data().size(),
                "isLive", res.isLive(),
                "disclaimer", res.disclaimer()
        ));
    }

    @GetMapping("/api/external/nasa-eonet")
    public ResponseEntity<?> getNasaEonetEvents() {
        DataFeedResult<List<NaturalEvent>> res = nasaEonetAdapter.fetchOpenEvents();
        return ResponseEntity.ok(Map.of(
                "events", res.data(),
                "count", res.data().size(),
                "isLive", res.isLive(),
                "disclaimer", res.disclaimer()
        ));
    }

    @GetMapping("/api/external/gdacs")
    public ResponseEntity<?> getGdacsAlerts() {
        DataFeedResult<List<GdacsAlert>> res = gdacsAdapter.fetchActiveAlerts();
        return ResponseEntity.ok(Map.of(
                "alerts", res.data(),
                "count", res.data().size(),
                "isLive", res.isLive(),
                "disclaimer", res.disclaimer()
        ));
    }

    @GetMapping("/api/external/india-sachet")
    public ResponseEntity<?> getIndiaSachetAlerts() {
        DataFeedResult<List<GovernmentAlertItem>> res = governmentAlertAdapter.fetchActiveAlerts();
        return ResponseEntity.ok(Map.of(
                "alerts", res.data(),
                "count", res.data().size(),
                "isLive", res.isLive(),
                "source", "NDMA SACHET (Govt. of India)",
                "disclaimer", res.disclaimer()
        ));
    }

    @GetMapping("/api/external/air-quality")
    public ResponseEntity<?> getIndiaAirQuality(
            @RequestParam(defaultValue = "28.6139") double lat,
            @RequestParam(defaultValue = "77.2090") double lon) {
        try {
            String url = String.format(java.util.Locale.US,
                    "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=%.4f&longitude=%.4f&current=pm10,pm2_5,us_aqi,european_aqi",
                    lat, lon);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .header("User-Agent", "AegisOps-Bharat/2.0")
                    .GET()
                    .build();
            HttpResponse<String> resp = probeClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                        .body(Map.of("error", "Open-Meteo Air Quality returned HTTP " + resp.statusCode(), "isLive", false));
            }
            Map<String, Object> parsed = objectMapper.readValue(resp.body(), new TypeReference<>() {});
            @SuppressWarnings("unchecked")
            Map<String, Object> current = parsed.get("current") instanceof Map<?, ?> m
                    ? (Map<String, Object>) m : Map.of();

            double usAqi = current.get("us_aqi") instanceof Number n ? n.doubleValue() : 0.0;
            String aqiCategory = usAqi <= 50 ? "Good" : usAqi <= 100 ? "Moderate" : usAqi <= 150 ? "Sensitive" : usAqi <= 200 ? "Unhealthy" : "Severe";

            return ResponseEntity.ok(Map.of(
                    "latitude", lat,
                    "longitude", lon,
                    "pm25", current.getOrDefault("pm2_5", 0),
                    "pm10", current.getOrDefault("pm10", 0),
                    "usAqi", usAqi,
                    "europeanAqi", current.getOrDefault("european_aqi", 0),
                    "category", aqiCategory,
                    "time", current.getOrDefault("time", Instant.now().toString()),
                    "isLive", true,
                    "source", "Open-Meteo Air Quality"
            ));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "Air quality feed unavailable: " + ex.getMessage(), "isLive", false));
        }
    }

    @GetMapping("/api/external/pincode/{pin}")
    public ResponseEntity<?> lookupIndiaPincode(@PathVariable String pin) {
        if (pin == null || !pin.matches("^\\d{6}$")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Valid 6-digit Indian PIN code is required"));
        }
        try {
            String url = "https://api.postalpincode.in/pincode/" + pin;
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .header("User-Agent", "AegisOps-Bharat/2.0")
                    .GET()
                    .build();
            HttpResponse<String> resp = probeClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                        .body(Map.of("error", "India Post API returned HTTP " + resp.statusCode()));
            }
            List<Map<String, Object>> root = objectMapper.readValue(resp.body(), new TypeReference<>() {});
            if (root.isEmpty() || !"Success".equalsIgnoreCase(String.valueOf(root.get(0).get("Status")))) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "No Indian Post Office records found for PIN " + pin));
            }
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> postOffices = root.get(0).get("PostOffice") instanceof List<?> list
                    ? (List<Map<String, Object>>) list : List.of();
            Map<String, Object> primary = postOffices.isEmpty() ? Map.of() : postOffices.get(0);
            return ResponseEntity.ok(Map.of(
                    "pincode", pin,
                    "district", primary.getOrDefault("District", ""),
                    "state", primary.getOrDefault("State", ""),
                    "circle", primary.getOrDefault("Circle", ""),
                    "division", primary.getOrDefault("Division", ""),
                    "postOffices", postOffices.stream().limit(8).toList(),
                    "isLive", true,
                    "source", "India Post Official Pincode Directory"
            ));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "India Post lookup failed: " + ex.getMessage(), "isLive", false));
        }
    }

    @GetMapping("/api/hospitals")
    public ResponseEntity<?> getHospitals(
            @RequestParam(required = false) String zone,
            @RequestParam(defaultValue = "19.0760") double lat,
            @RequestParam(defaultValue = "72.8777") double lon,
            @RequestParam(defaultValue = "25000") int radius
    ) {
        double targetLat = lat;
        double targetLon = lon;

        if (zone != null && !zone.isBlank()) {
            RiskZoneEntity z = zoneRepository.findById(zone).orElse(null);
            if (z != null) {
                targetLat = z.getLatitude().doubleValue();
                targetLon = z.getLongitude().doubleValue();
            }
        }

        List<EmergencyFacility> list = hospitalCapacityService.getHospitals(targetLat, targetLon, radius);
        return ResponseEntity.ok(list);
    }

    @GetMapping("/api/hospitals/{id}")
    public ResponseEntity<?> getHospitalById(@PathVariable String id) {
        return hospitalCapacityService.getHospitalById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping({"/api/hospitals/{id}/capacity", "/api/hospitals/{id}"})
    public ResponseEntity<?> updateHospitalCapacity(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        try {
            Integer availableBeds = body.get("availableBeds") != null ? ((Number) body.get("availableBeds")).intValue() : null;
            Integer availableIcuBeds = body.get("availableIcuBeds") != null ? ((Number) body.get("availableIcuBeds")).intValue() : null;
            Integer totalBeds = body.get("totalBeds") != null ? ((Number) body.get("totalBeds")).intValue() : null;
            Integer totalIcuBeds = body.get("totalIcuBeds") != null ? ((Number) body.get("totalIcuBeds")).intValue() : null;
            Boolean massCasualtyMode = body.get("massCasualtyMode") != null ? (Boolean) body.get("massCasualtyMode") : null;
            String updatedBy = (String) body.getOrDefault("updatedBy", "EOC_DISPATCHER");
            String reason = (String) body.getOrDefault("reason", "Hospital capacity update");

            EmergencyFacility updated = hospitalCapacityService.updateCapacity(
                    id, availableBeds, availableIcuBeds, totalBeds, totalIcuBeds, massCasualtyMode, updatedBy, reason
            );
            return ResponseEntity.ok(Map.of("success", true, "hospital", updated, "id", id));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/api/hospitals/{id}/capacity")
    public ResponseEntity<?> postHospitalCapacity(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        return updateHospitalCapacity(id, body);
    }

    @PostMapping("/api/hospitals/{id}/mci")
    public ResponseEntity<?> toggleMassCasualtyProtocol(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        try {
            Boolean activate = body != null && body.containsKey("activate") ? (Boolean) body.get("activate") : null;
            String reason = body != null ? (String) body.get("reason") : "Mass casualty triage activation";
            String updatedBy = body != null ? (String) body.get("updatedBy") : "EOC_COMMANDER";

            EmergencyFacility existing = hospitalCapacityService.getHospitalById(id).orElse(null);
            boolean targetMci = activate != null ? activate : (existing != null && !existing.massCasualtyMode());

            EmergencyFacility updated = hospitalCapacityService.updateCapacity(
                    id, null, null, null, null, targetMci, updatedBy, reason
            );
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "massCasualtyMode", updated.massCasualtyMode(),
                    "hospital", updated
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/api/external/infrastructure")
    public ResponseEntity<?> getInfrastructure(
            @RequestParam(defaultValue = "19.0760") double lat,
            @RequestParam(defaultValue = "72.8777") double lon,
            @RequestParam(defaultValue = "20000") int radius,
            @RequestParam(required = false) String zoneId
    ) {
        double targetLat = lat;
        double targetLon = lon;
        if (zoneId != null && !zoneId.isBlank()) {
            RiskZoneEntity z = zoneRepository.findById(zoneId).orElse(null);
            if (z != null) {
                targetLat = z.getLatitude().doubleValue();
                targetLon = z.getLongitude().doubleValue();
            }
        }

        List<EmergencyFacility> list = hospitalCapacityService.getHospitals(targetLat, targetLon, radius);
        return ResponseEntity.ok(Map.of(
                "facilities", list,
                "totalCount", list.size(),
                "isLive", !list.isEmpty(),
                "provenance", "OpenStreetMap Overpass API"
        ));
    }

    @GetMapping("/api/aggregation/national")
    public ResponseEntity<?> getNationalAggregation() {
        List<EmergencyRequestEntity> requests = requestRepository.findAll();
        List<ResponseTeamEntity> teams = teamRepository.findAll();
        List<RiskZoneEntity> zones = zoneRepository.findAll();

        long activeIncidents = requests.stream()
                .filter(r -> r.getStatus() != RequestStatus.RESOLVED && r.getStatus() != RequestStatus.CANCELLED)
                .count();

        long criticalCount = requests.stream()
                .filter(r -> r.getPriorityLevel() == PriorityLevel.CRITICAL && r.getStatus() != RequestStatus.RESOLVED)
                .count();

        long deployedFleet = teams.stream()
                .filter(t -> t.getStatus() == TeamStatus.DISPATCHED || t.getStatus() == TeamStatus.ON_SCENE)
                .count();

        double avgRisk = zones.stream()
                .mapToDouble(z -> z.getRiskScore() != null ? z.getRiskScore().doubleValue() : 0.0)
                .average()
                .orElse(0.0);

        long totalCoveredPopulation = zones.stream()
                .filter(z -> "NATIONAL".equalsIgnoreCase(z.getLevel()))
                .mapToLong(z -> z.getPopulation() != null ? z.getPopulation() : 0L)
                .findFirst()
                .orElseGet(() -> zones.stream().mapToLong(z -> z.getPopulation() != null ? z.getPopulation() : 0L).sum());

        List<Map<String, Object>> stateBreakdown = new ArrayList<>();
        for (RiskZoneEntity z : zones) {
            long zoneActive = requests.stream()
                    .filter(r -> z.getId().equals(r.getZoneId()) && r.getStatus() != RequestStatus.RESOLVED)
                    .count();
            stateBreakdown.add(Map.of(
                    "stateId", z.getId(),
                    "stateName", z.getName(),
                    "activeIncidents", zoneActive,
                    "severity", z.getCurrentRiskLevel() != null ? z.getCurrentRiskLevel() : "LOW",
                    "riskIndex", z.getRiskScore() != null ? z.getRiskScore().doubleValue() : 0.0
            ));
        }

        return ResponseEntity.ok(Map.of(
                "nationalRiskIndex", Math.round(avgRisk * 10.0) / 10.0,
                "totalActiveIncidents", activeIncidents,
                "criticalZonesCount", criticalCount,
                "deployedFleetCount", deployedFleet,
                "totalCoveredPopulation", totalCoveredPopulation,
                "states", stateBreakdown,
                "crossJurisdictionRequests", crossJurisdictionService.getAllRequests()
        ));
    }

    @PostMapping("/api/aggregation/cross-request/{id}/approve")
    public ResponseEntity<?> approveCrossJurisdictionRequest(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, String> body
    ) {
        try {
            String approvedBy = body != null ? body.get("approvedBy") : "NDMA_NATIONAL_COORDINATOR";
            String notes = body != null ? body.get("notes") : "Authorized inter-state asset mobilization.";
            CrossJurisdictionService.CrossJurisdictionRequest req = crossJurisdictionService.approveRequest(id, approvedBy, notes);
            return ResponseEntity.ok(Map.of("success", true, "request", req));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/api/aggregation/cross-request/{id}/reject")
    public ResponseEntity<?> rejectCrossJurisdictionRequest(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, String> body
    ) {
        try {
            String rejectedBy = body != null ? body.get("rejectedBy") : "NDMA_COMMANDER";
            String reason = body != null ? body.get("reason") : "Rejected by command";
            CrossJurisdictionService.CrossJurisdictionRequest req = crossJurisdictionService.rejectRequest(id, rejectedBy, reason);
            return ResponseEntity.ok(Map.of("success", true, "request", req));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/api/aggregation/cross-request")
    public ResponseEntity<?> createCrossJurisdictionRequest(@RequestBody Map<String, String> body) {
        CrossJurisdictionService.CrossJurisdictionRequest req =
                crossJurisdictionService.createRequest(
                        body.get("sourceJurisdiction"),
                        body.get("targetJurisdiction"),
                        body.get("hazardType"),
                        body.get("requestedResource"),
                        body.get("urgency")
                );

        return ResponseEntity.status(201).body(Map.of("success", true, "request", req));
    }

    @PostMapping("/api/external/sync")
    public ResponseEntity<?> syncExternalFeeds() {
        Map<String, Object> stats = riskZoneService.syncExternalFeeds();
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "External feeds synchronized (USGS + NASA EONET + GDACS + NDMA Sachet)",
                "result", stats
        ));
    }

    @GetMapping("/api/system/health")
    public ResponseEntity<?> systemHealthProbe() {
        long startAll = System.currentTimeMillis();

        List<CompletableFuture<Map<String, Object>>> futures = List.of(
                probeHttp("open-meteo", "Open-Meteo Weather API", "Open-Meteo", "METEOROLOGICAL",
                        "https://api.open-meteo.com/v1/forecast?latitude=28.61&longitude=77.21&current=temperature_2m"),
                probeHttp("cwc-glofas", "GloFAS Flood API", "Copernicus GloFAS", "HYDROLOGICAL",
                        "https://flood-api.open-meteo.com/v1/flood?latitude=28.61&longitude=77.21&daily=river_discharge&forecast_days=1"),
                probeHttp("usgs-seismic", "USGS Seismic Feed", "USGS Earthquake Hazards", "SEISMIC",
                        "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson"),
                probeHttp("nasa-eonet", "NASA EONET v3", "NASA Earth Observatory", "SATELLITE",
                        "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=1"),
                probeHttp("gdacs-global", "GDACS RSS Feed", "UN / European Commission", "CIVIL_DEFENSE",
                        "https://www.gdacs.org/xml/rss.xml"),
                probeHttp("ndma-sachet", "NDMA Sachet Govt. Feed", "NDMA India", "CIVIL_DEFENSE",
                        NdmaSachetAdapter.SACHET_ALERTS_URL),
                probeHttp("open-meteo-aqi", "Open-Meteo Air Quality", "Open-Meteo", "METEOROLOGICAL",
                        "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=28.6139&longitude=77.2090&current=us_aqi"),
                probeHttp("india-post", "India Post Pincode API", "Department of Posts, India", "GEOCODING",
                        "https://api.postalpincode.in/pincode/110001"),
                probeHttp("osm-nominatim", "OSM Nominatim Geocoder", "OpenStreetMap", "GEOCODING",
                        "https://nominatim.openstreetmap.org/status.php"),
                probeHttp("osm-overpass", "OSM Overpass API", "OpenStreetMap", "INFRASTRUCTURE",
                        "https://overpass-api.de/api/status"),
                probeHttp("osrm-routing", "OSRM Road Routing", "Project OSRM", "ROUTING",
                        "https://router.project-osrm.org/route/v1/driving/77.2090,28.6139;77.2195,28.6315?overview=false"),
                CompletableFuture.supplyAsync(this::probeDatabase)
        );

        List<Map<String, Object>> results = futures.stream().map(CompletableFuture::join).toList();
        long probeDurationMs = System.currentTimeMillis() - startAll;

        long operationalCount = results.stream()
                .filter(m -> "OPERATIONAL".equals(m.get("status")))
                .count();
        long avgLatency = Math.round(results.stream()
                .mapToLong(m -> ((Number) m.get("latencyMs")).longValue())
                .average()
                .orElse(0.0));

        String overallStatus = operationalCount == results.size()
                ? "HEALTHY"
                : (operationalCount > 0 ? "DEGRADED" : "OFFLINE");

        return ResponseEntity.ok(Map.of(
                "overallStatus", overallStatus,
                "operationalCount", operationalCount,
                "totalApis", results.size(),
                "averageLatencyMs", avgLatency,
                "probeDurationMs", probeDurationMs,
                "apis", results,
                "timestamp", Instant.now().toString()
        ));
    }

    @GetMapping(value = "/api/metrics", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> getLiveMetrics() {
        Runtime rt = Runtime.getRuntime();
        long usedMemBytes = rt.totalMemory() - rt.freeMemory();
        long maxMemBytes = rt.maxMemory();
        long uptimeMs = ManagementFactory.getRuntimeMXBean().getUptime();
        int threads = Thread.activeCount();

        long requestCount = requestRepository.count();
        long teamCount = teamRepository.count();
        long alertCount = alertRepository.count();
        long auditCount = auditLogRepository.count();

        StringBuilder sb = new StringBuilder();
        sb.append("# HELP aegisops_jvm_memory_used_bytes Current JVM heap memory used in bytes\n");
        sb.append("# TYPE aegisops_jvm_memory_used_bytes gauge\n");
        sb.append("aegisops_jvm_memory_used_bytes ").append(usedMemBytes).append("\n\n");

        sb.append("# HELP aegisops_jvm_memory_max_bytes Maximum JVM heap memory in bytes\n");
        sb.append("# TYPE aegisops_jvm_memory_max_bytes gauge\n");
        sb.append("aegisops_jvm_memory_max_bytes ").append(maxMemBytes).append("\n\n");

        sb.append("# HELP aegisops_process_uptime_seconds JVM uptime in seconds\n");
        sb.append("# TYPE aegisops_process_uptime_seconds gauge\n");
        sb.append("aegisops_process_uptime_seconds ").append(String.format("%.2f", uptimeMs / 1000.0)).append("\n\n");

        sb.append("# HELP aegisops_active_threads Active JVM threads\n");
        sb.append("# TYPE aegisops_active_threads gauge\n");
        sb.append("aegisops_active_threads ").append(threads).append("\n\n");

        sb.append("# HELP aegisops_emergency_requests_total Total persisted emergency requests\n");
        sb.append("# TYPE aegisops_emergency_requests_total gauge\n");
        sb.append("aegisops_emergency_requests_total ").append(requestCount).append("\n\n");

        sb.append("# HELP aegisops_response_teams_total Total registered response teams\n");
        sb.append("# TYPE aegisops_response_teams_total gauge\n");
        sb.append("aegisops_response_teams_total ").append(teamCount).append("\n\n");

        sb.append("# HELP aegisops_alerts_total Total persisted hazard alerts\n");
        sb.append("# TYPE aegisops_alerts_total gauge\n");
        sb.append("aegisops_alerts_total ").append(alertCount).append("\n\n");

        sb.append("# HELP aegisops_audit_logs_total Total persisted audit log entries\n");
        sb.append("# TYPE aegisops_audit_logs_total gauge\n");
        sb.append("aegisops_audit_logs_total ").append(auditCount).append("\n");

        return ResponseEntity.ok(sb.toString());
    }

    private CompletableFuture<Map<String, Object>> probeHttp(
            String id, String name, String provider, String type, String url
    ) {
        return CompletableFuture.supplyAsync(() -> {
            long t0 = System.currentTimeMillis();
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(4))
                        .header("User-Agent", "AegisOps-DisasterPlatform/2.0")
                        .GET()
                        .build();
                HttpResponse<Void> resp = probeClient.send(req, HttpResponse.BodyHandlers.discarding());
                long latency = System.currentTimeMillis() - t0;
                int code = resp.statusCode();
                String status = (code >= 200 && code < 400) ? "OPERATIONAL" : "DEGRADED";
                return Map.<String, Object>of(
                        "id", id,
                        "name", name,
                        "provider", provider,
                        "type", type,
                        "endpoint", url.split("\\?")[0],
                        "status", status,
                        "httpStatus", code,
                        "latencyMs", latency,
                        "lastChecked", Instant.now().toString()
                );
            } catch (Exception ex) {
                long latency = System.currentTimeMillis() - t0;
                return Map.<String, Object>of(
                        "id", id,
                        "name", name,
                        "provider", provider,
                        "type", type,
                        "endpoint", url.split("\\?")[0],
                        "status", "DEGRADED",
                        "httpStatus", 0,
                        "latencyMs", latency,
                        "error", ex.getClass().getSimpleName(),
                        "lastChecked", Instant.now().toString()
                );
            }
        });
    }

    private Map<String, Object> probeDatabase() {
        long t0 = System.currentTimeMillis();
        try (Connection conn = dataSource.getConnection();
             Statement stmt = conn.createStatement()) {
            stmt.execute("SELECT 1");
            long latency = System.currentTimeMillis() - t0;
            return Map.of(
                    "id", "aegisops-db",
                    "name", "Relational Database",
                    "provider", "H2 / MySQL",
                    "type", "DATABASE",
                    "endpoint", "jdbc://local",
                    "status", "OPERATIONAL",
                    "httpStatus", 200,
                    "latencyMs", latency,
                    "lastChecked", Instant.now().toString()
            );
        } catch (Exception ex) {
            long latency = System.currentTimeMillis() - t0;
            return Map.of(
                    "id", "aegisops-db",
                    "name", "Relational Database",
                    "provider", "H2 / MySQL",
                    "type", "DATABASE",
                    "endpoint", "jdbc://local",
                    "status", "DEGRADED",
                    "httpStatus", 500,
                    "latencyMs", latency,
                    "lastChecked", Instant.now().toString()
            );
        }
    }
}
