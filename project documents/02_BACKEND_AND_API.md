# AegisOps Bharat — Backend Architecture & REST/WebSocket API Reference

**Runtime:** Java 21 • Spring Boot `3.3.4` (`com.aegisops:emergency-response-platform:2.0.0`) • Default Port: `4000`  
**Root Path:** [`backend/`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend)

---

## 1. Layered Package Structure (`com.aegisops.platform`)
- `config/`: [`DataInitializer.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/config/DataInitializer.java), [`RegionConfig.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/config/RegionConfig.java), [`WebSocketConfig.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/config/WebSocketConfig.java)
- `security/`: [`SecurityConfig.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/security/SecurityConfig.java), [`JwtTokenProvider.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/security/JwtTokenProvider.java), [`JwtAuthenticationFilter.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/security/JwtAuthenticationFilter.java), [`CustomUserDetailsService.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/security/CustomUserDetailsService.java), [`UserPrincipal.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/security/UserPrincipal.java)
- `controller/`: 7 `@RestController` endpoints covering Auth, Citizen Intake/Requests, Admin Command & Forensics, Dispatch/Coordination, Zones/Drills, Alerts/Audit, NLP Triage, External India/Global Telemetry, and Diagnostics.
- `service/`: Business logic, transaction boundaries, STOMP broadcasts, heuristics, and media forensics.
- `adapter/`: External HTTP integrations (Open-Meteo Weather, Open-Meteo GloFAS Flood, USGS Earthquakes, NASA EONET v3, GDACS RSS, NDMA SACHET India JSON, OSM Overpass Hospitals, OSM Nominatim Geocoder, Project OSRM Routing).
- `entity/`, `repository/`, `dto/`, `enums/`: JPA domain model, Spring Data JPA repositories, Java records, and domain enumerations.

---

## 2. Security & Role-Based Access Control ([`SecurityConfig.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/security/SecurityConfig.java))
- **Stateless Sessions**: `SessionCreationPolicy.STATELESS` with `JwtAuthenticationFilter` placed before `UsernamePasswordAuthenticationFilter` and BCrypt strength `12` (`BCryptPasswordEncoder(12)`).
- **Roles (`UserRole`)**: `ADMIN`, `DISPATCHER`, `FIELD_RESPONDER`, `PUBLIC` (mapped to Spring Security `ROLE_<ROLE>`).
- **Access Rules**:
  - `/api/admin/**` → `hasRole("ADMIN")` (401/403 when unauthenticated or non-admin)
  - `/api/dispatch/**` → `hasAnyRole("ADMIN", "DISPATCHER")`
  - `/api/responder/**` → `hasAnyRole("ADMIN", "DISPATCHER", "FIELD_RESPONDER")`
  - Public citizen reporting (`POST /api/requests`, `/api/reports`, `/api/nlp/**`), status tracking (`GET /api/reports/**`), auth (`/api/auth/**`), public telemetry (`/api/zones/**`, `/api/external/**`, `/api/alerts/**`, `/api/hospitals/**`, `/api/aggregation/**`, `/api/system/health`), WebSocket handshakes (`/ws/**`, `/ws-emergency/**`), and dashboard `GET /api/**` feeds are permitted for citizen accessibility.

---

## 3. Complete REST API Specification

### 3.1 Authentication ([`AuthController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/AuthController.java))
| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Authenticates username or email + password; returns JWT `token`, `user` (with `passwordHash` omitted via `@JsonIgnore`), and `isAdmin`. |
| `POST` | `/api/auth/register` | Creates a `PUBLIC` citizen account and returns a signed JWT token (`201`). |
| `GET` | `/api/auth/me` | Returns authenticated `UserPrincipal` claims (`401` if unauthenticated). |

### 3.2 Citizen Intake, Incident Queue & Tracking ([`EmergencyRequestController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/EmergencyRequestController.java))
| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/requests`, `/api/reports` | Submits emergency report (`rawText`/`description`, `latitude`, `longitude`, optional `mediaUrls[]`, `videoUrls[]`). Automatically attaches logged-in `@AuthenticationPrincipal UserPrincipal` identity (`reporterUserId`, `reporterUsername`, `reporterEmail`) and executes initial photo forensics. |
| `GET` | `/api/incidents`, `/api/requests` | Lists filtered requests (`?zone=`, `status=`, `severity=`, `type=`). |
| `GET` | `/api/incidents/{id}`, `/api/requests/{id}` | Retrieves single incident details including attached `mediaUrls`, `videoUrls`, and `mediaForensics`. |
| `GET` | `/api/reports/{trackingCode}/status` | Detailed citizen tracking lookup returning `stageKey` (`PENDING`, `REVIEWED`, `ONGOING`, `COMPLETED`, `CANCELLED`), `stageLabel`, `progressPercent`, `assignedUnits` + ETAs, timestamps, and verification notes. |
| `PATCH` | `/api/incidents/{id}`, `/api/requests/{id}` | Manual operator priority/status override requiring non-blank `overrideReason` (persists to `audit_logs`). |

### 3.3 Admin Governance & Forensics ([`AdminController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/AdminController.java)) *(Requires `ROLE_ADMIN`)*
| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | Returns KPI counts (`totalRequests`, `pendingReviewCount`, `genuineCount`, `fakeCount`, `ongoingCount`, `completedCount`, `suspectedAiMediaCount`, `totalUsers`, `totalTeams`, `totalZones`) + `recentAuditLogs`. |
| `GET` | `/api/admin/requests` | Admin queue filterable by `verificationStatus` and `zoneId`. |
| `POST` | `/api/admin/incidents/{id}/verify` | Marks report `GENUINE`, `FAKE` (cancels request, zeros score, recalculates zone risk), or `NEEDS_INFO`; writes `ADMIN_VERIFICATION_*` audit log and broadcasts `REQUEST_VERIFIED`. |
| `POST` | `/api/admin/incidents/{id}/status` | Updates operational status (`REPORTED`, `TRIAGED`, `ASSIGNED`, `ON_SCENE`, `RESOLVED`, `CANCELLED`), stamping/clearing `resolvedAt` and recalculating zone risk. |
| `POST` | `/api/admin/incidents/{id}/analyze-media` | Re-runs `MediaForensicsService` on all attached photos and saves updated `mediaForensicsJson` + `MEDIA_FORENSICS_SCAN` audit log. |
| `POST` | `/api/admin/forensics/analyze-image` | Standalone forensic scanner accepting `{ image, label }` (Base64 data URI or URL). |
| `GET` | `/api/admin/users` | Lists all accounts (without `passwordHash`). |
| `PATCH` | `/api/admin/users/{id}` | Updates user `role`, `isActive`, or `zoneId` with `ADMIN_USER_UPDATE` audit entry. |

### 3.4 Tactical Fleet Dispatch & Routing ([`CoordinationController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/CoordinationController.java))
| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/teams`, `/api/resources` | Lists registered response teams (`?zone=`, `type=`, `status=`). |
| `GET` | `/api/teams/suggested/{id}`, `/api/resources/suggested/{id}` | Ranks nearest available response teams with OSRM/Haversine ETA estimates. |
| `POST` | `/api/requests/{id}/dispatch`, `/api/incidents/{id}/dispatch` | Dispatches a team (`teamId`/`resourceId`), creates an `AssignmentEntity`, computes road geometry/ETA, and broadcasts update. |
| `PATCH` | `/api/teams/{id}/status`, `/api/resources/{id}/status` | Updates assignment status or team readiness/GPS/notes. |
| `GET` | `/api/routes/tactical` | Calculates route between `originLat, originLon` and `destLat, destLon` via OSRM (with explicit geodesic Haversine fallback). |

### 3.5 Risk Zones, Alerts, Audits & Simulations ([`RiskZoneController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/RiskZoneController.java), [`AlertController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/AlertController.java))
| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/zones` | Lists registered administrative zones (`riskScore`, `currentRiskLevel`, population, coordinates). |
| `GET` | `/api/predictions` | Lists active prediction/hazard alerts (`?zone=`). |
| `POST` | `/api/predictions/simulate` | Triggers a controlled civil-defense drill scenario (`SIMULATION`). |
| `POST` | `/api/predictions/simulate/clear` | Deletes synthetic drill alerts/requests and recalculates real zone risk scores. |
| `GET` | `/api/alerts` | Returns active hazard/broadcast alerts ordered by risk score & creation time. |
| `POST` | `/api/alerts/broadcast`, `/api/cap/broadcast` | Issues an operator-authored CAP alert broadcast over STOMP. |
| `GET` | `/api/audit-logs` | Returns the top 100 latest audit trail records. |

### 3.6 NLP, External India/Global Telemetry & System Observability ([`NlpController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/NlpController.java), [`ExternalTelemetryController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/ExternalTelemetryController.java))
| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/nlp/transcribe` | Triage & Indic language normalization on non-blank transcript (`400` if blank). |
| `GET` | `/api/external/india-sachet` | Live Govt. of India NDMA SACHET alerts (`https://sachet.ndma.gov.in/cap_public_website/FetchAllAlertDetails`). |
| `GET` | `/api/external/air-quality` | Live city air quality (`PM2.5`, `PM10`, `US AQI`, `European AQI`) via Open-Meteo Air Quality (`503` if offline). |
| `GET` | `/api/external/pincode/{pin}` | 6-digit Indian PIN lookup via `https://api.postalpincode.in/pincode/{pin}`. |
| `GET` | `/api/external/weather` | Live weather telemetry via Open-Meteo (`503` if unavailable). |
| `GET` | `/api/external/flood` | Live hydrological discharge via Open-Meteo GloFAS (`503` if unavailable). |
| `GET` | `/api/external/earthquakes` | Recent earthquakes via USGS GeoJSON (`M >= 4.5` week summary). |
| `GET` | `/api/external/nasa-eonet` | Open satellite natural events via NASA EONET v3. |
| `GET` | `/api/external/gdacs` | Global hazard alerts via GDACS RSS XML. |
| `GET` | `/api/external/geocode`, `/api/external/search` | Reverse & forward geocoding via OSM Nominatim. |
| `GET` | `/api/hospitals`, `GET /api/hospitals/{id}`, `PATCH/POST /api/hospitals/{id}/capacity`, `POST /api/hospitals/{id}/mci`, `GET /api/external/infrastructure` | Live OSM Overpass hospital directory & capacity/MCI management (untagged capacity remains `0`). |
| `POST` | `/api/external/sync` | Synchronizes NDMA SACHET, USGS, NASA EONET, and GDACS alerts into persistent alerts/requests. |
| `GET` | `/api/aggregation/national`, `POST /api/aggregation/cross-request/{id}/approve|reject`, `POST /api/aggregation/cross-request` | State/national aggregation (`totalCoveredPopulation`, `nationalRiskIndex`) & mutual-aid workflow. |
| `GET` | `/health`, `GET /api/system/health`, `GET /api/metrics` | Service health check, 12 parallel HTTP/JDBC live probes (including NDMA SACHET, Open-Meteo AQI, India Post), and Prometheus exposition metrics. |

---

## 4. Real-Time STOMP WebSocket Messaging ([`WebSocketConfig.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/config/WebSocketConfig.java))
- **Endpoints:** `/ws`, `/ws-emergency` (native WebSocket + SockJS fallback, CORS wildcard patterns).
- **Broker Prefixes:** Simple broker `/topic`, `/queue`; application prefix `/app`.
- **Broadcast Topics:** `/topic/alerts`, `/topic/requests`, `/topic/teams`, `/topic/zones/{zoneId}`.
