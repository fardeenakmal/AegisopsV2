# Software Requirements Specification (SRS)
## AegisOps Bharat — National Disaster Response & Coordination Platform

**Version:** 2.0  
**System Release:** `com.aegisops:emergency-response-platform:2.0.0`  
**Architecture:** Spring Boot 3.3.4 REST + STOMP/WebSocket Backend & React 18 TypeScript Responsive SPA  

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification defines the functional, data, interface, and operational requirements for **AegisOps Bharat**, a command, citizen-intake, hospital triage, and multi-agency coordination platform calibrated for India (`6.0°N–37.5°N`, `68.0°E–97.5°E`).

### 1.2 Scope & Legitimate Data Policy
AegisOps Bharat enforces strict data provenance across the UI and backend:
- **Zero Synthetic Seeding:** Startup initialization (`DataInitializer` / `V2__seed_authoritative_india_data.sql`) loads only static administrative command metadata (zones, operator/responder accounts, and official response teams). It does **not** inject fake emergencies, fake hazard alerts, or synthetic mutual-aid requests. All initial zone risk scores start at `0.00` (`LOW`) and update dynamically from real citizen reports, official broadcasts, external disaster feeds, or explicit operator drill simulations.
- **Original API Telemetry & Honest Offline Degradation:**
  - Weather (`OpenMeteoWeatherAdapter`) and river discharge (`GlofasRiverAdapter`) return live API telemetry or HTTP `503 Service Unavailable` when upstream feeds cannot be reached (no fabricated baselines).
  - Hospital directory (`OverpassOsmAdapter` / `HospitalCapacityService`) queries live OpenStreetMap Overpass records; untagged `beds`, `icu:beds`, or `phone` attributes remain `0` / unlisted and render as `Unreported` in the UI.
  - System health (`/api/system/health`) and Prometheus telemetry (`/api/metrics`) execute live HTTP HEAD/GET latency probes against external agencies, perform a live JDBC `SELECT 1` probe against the active database, and read real JVM memory/thread counters.
  - Routing (`OsrmRoutingAdapter`) uses live OSRM road geometry; if OSRM is unreachable, it returns exact straight-line Haversine geodesic distance explicitly labeled `"Straight-line Haversine distance (OSRM offline)"`.

---

## 2. System Architecture & Technology Stack

### 2.1 Backend (`backend/`)
- **Runtime:** Java 21, Spring Boot 3.3.4 (`spring-boot-starter-web`, `data-jpa`, `security`, `websocket`, `validation`, `actuator`)
- **Database & Migrations:**
  - Local Profile (`local`): Embedded H2 file DB (`./data/emergency_db` in `MODE=MySQL`)
  - Relational Schema / Production: MySQL 8+ with Flyway (`V1__initial_schema.sql`, `V2__seed_authoritative_india_data.sql`)
- **Authentication:** Stateless JWT (`io.jsonwebtoken:jjwt` 0.12.6) + BCrypt (strength 12)
- **Real-Time Messaging:** STOMP over WebSocket / SockJS at `/ws` and `/ws-emergency` (`/topic`, `/queue`, `/app`)

### 2.2 Frontend (`frontend/`)
- **Framework:** React 18.3.1, TypeScript 5.7.2, Vite 6.0.3
- **Geospatial & Real-Time:** Leaflet 1.9.4, `@stomp/stompjs` 7.3.0, `sockjs-client` 1.6.1, `lucide-react` 0.468.0
- **Design System & Responsiveness:**
  - Minimal flat operational layout with light/dark theme tokens (`index.css`), collapsible navigation sidebar (`Sidebar.tsx`), responsive multi-column grids that stack cleanly across desktop (`1440px`), tablet (`820px`), and mobile (`375px`) viewports without horizontal overflow.
  - **Authentication & Progressive Disclosure Flow**:
    - **Separate Login Page (`LoginPage.tsx`)**: Unauthenticated sessions open directly on the dedicated Login portal featuring the Indian tricolor **AegisOps Bharat** emblem, `Citizen Sign In | Admin Login` selector, citizen registration, and a **`Skip Login — Emergency Report & Vital India Info`** button.
    - **Minimal Guest Mode (`MinimalGuestDashboard.tsx`)**: Skipping login opens a streamlined emergency page limited to urgent incident reporting, report status tracking, national helplines (`112`, `108`, `101`, `1078`, `1070`, `1098`), live India NDMA SACHET advisories, city Weather & Air Quality (AQI), and India Post PIN lookup.
    - **Logged-In Citizen Portal**: Unlocks full War Room situational view (read-only incident details without `Dispatch` actions), Hospitals, National HQ, Live Feeds, Sync Feeds, and System Health, automatically attaching logged-in reporter profile metadata (`reporterUserId`, `reporterUsername`, `reporterEmail`, `reporterContact`) to submitted incidents.
    - **Logged-In Admin Command Center (`admin` — `ADMIN` role only)**: Exclusively unlocks [AdminDashboard.tsx](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/AdminDashboard.tsx), incident Genuine/Fake verification, Submitter Identity inspection, deterministic AI Photo Forensics Lab (`MediaForensicsService`), Dispatch/Override, Fleet Control, Users & RBAC Governance, Simulation, CAP Broadcast, and Audit Trail.

---

## 3. Database Design & Entity-Relationship Model

The relational persistence layer comprises **7 core tables** defined in `V1__initial_schema.sql`. For the full column/index matrix, see [`ER_DIAGRAM.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/docs/ER_DIAGRAM.md).

```mermaid
erDiagram
    risk_zones ||--o{ risk_zones : "parent_zone_id"
    risk_zones ||--o{ users : "zone_id"
    risk_zones ||--o{ emergency_requests : "zone_id"
    risk_zones ||--o{ response_teams : "zone_id"
    risk_zones ||--o{ alerts : "zone_id"
    emergency_requests ||--o{ assignments : "request_id"
    response_teams ||--o{ assignments : "team_id"
    users ||--o{ assignments : "assigned_by_user_id"
    emergency_requests o..o{ audit_logs : "entity_id"
    alerts o..o{ audit_logs : "entity_id"

    risk_zones {
        varchar id PK
        varchar code UK
        varchar name
        varchar level
        varchar parent_zone_id FK
        decimal latitude
        decimal longitude
        bigint population
        decimal risk_score
        varchar current_risk_level
        varchar primary_hazard
    }

    users {
        varchar id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        varchar full_name
        varchar role
        varchar zone_id FK
        boolean is_active
    }

    emergency_requests {
        varchar id PK
        varchar tracking_code UK
        varchar title
        varchar incident_type
        decimal priority_score
        varchar priority_level
        varchar status
        varchar zone_id FK
        decimal latitude
        decimal longitude
        boolean manual_override
        json needs_summary
        longtext media_urls
        longtext video_urls
        varchar verification_status
        varchar verified_by
        longtext media_forensics_json
    }

    response_teams {
        varchar id PK
        varchar call_sign UK
        varchar team_type
        varchar zone_id FK
        varchar status
        decimal latitude
        decimal longitude
        int crew_capacity
    }

    assignments {
        varchar id PK
        varchar request_id FK
        varchar team_id FK
        varchar assigned_by_user_id FK
        varchar status
        text task_brief
        int estimated_arrival_minutes
        decimal route_distance_meters
    }

    alerts {
        varchar id PK
        varchar zone_id FK
        varchar risk_type
        varchar severity
        decimal risk_score
        varchar source_feed
        boolean is_live
        boolean is_active
    }

    audit_logs {
        varchar id PK
        varchar entity_type
        varchar entity_id
        varchar action
        varchar actor_id
        json previous_value
        json new_value
        text override_reason
    }
```

---

## 4. Functional Requirements

### FR-1: Citizen Emergency Intake, Multi-Media Evidence & Multilingual Triage
- **Intake (`POST /api/requests`, `/api/reports`):** Citizens and operators submit emergencies with blank default inputs, browser GPS / Nominatim geocoding, voice input, **multiple uploaded/URL photos (`mediaUrls`, up to 6 in UI)**, and **multiple video evidence links (`videoUrls`)**.
- **Voice/Text NLP (`POST /api/nlp/transcribe`):** Requires non-blank text (returns HTTP `400 Bad Request` if missing); detects language (`en`, `hi`, `mr`, `ta`, `te`, `bn`, etc.) and classifies category, severity score (`HeuristicPriorityScoringEngine`), life-threatening flag, and SLA target minutes.
- **Deduplication, Forensics & Tracking:** Generates unique `trackingCode`, sets initial `verificationStatus = PENDING_REVIEW`, runs deterministic image forensics on uploaded photos, and supports status lookup via `GET /api/reports/{trackingCode}/status`.

### FR-7: Admin Verification, AI Photo Forensics & Multi-Profile Emergency Audio
- **Admin Role Access (`/api/admin/**`, JWT `ROLE_ADMIN` required):**
  - `GET /api/admin/overview`, `GET /api/admin/requests`: Summary metrics (`pendingReviewCount`, `genuineCount`, `fakeCount`, `suspectedAiMediaCount`) and filtered incident verification queue.
  - `POST /api/admin/incidents/{id}/analyze-media` & `POST /api/admin/forensics/analyze-image`: Inspects real image bytes for PNG/EXIF/XMP/C2PA AI signatures (`Midjourney`, `DALL-E`, `Stable Diffusion`, `ComfyUI`, `trainedAlgorithmicMedia`, etc.), hardware camera EXIF tags, diffusion grid dimensions, and 3x3 Laplacian pixel noise residual variance, returning `aiProbabilityScore` (0–100) and verdict (`CONFIRMED_AI_METADATA`, `HIGH_AI_RISK`, `INCONCLUSIVE_MANUAL_REVIEW`, `LIKELY_AUTHENTIC_CAMERA`).
  - `POST /api/admin/incidents/{id}/verify`: Admin classifies reports as `GENUINE`, `FAKE` (sets status `CANCELLED`, zeros score, recalculates zone risk), or `NEEDS_INFO`, writing an `AuditLogEntity` record and broadcasting `REQUEST_VERIFIED`.
  - `POST /api/admin/incidents/{id}/status`: Admin transitions operational ticket status across `REPORTED` (Pending), `TRIAGED`, `ASSIGNED` / `ON_SCENE` (Ongoing), `RESOLVED` (Completed with `resolvedAt` timestamp), and `CANCELLED`.
  - Detailed Public Status Tracker (`GET /api/reports/{trackingCode}/status` & `ReportTrackerCard`): Returns stage progression (`PENDING`, `REVIEWED`, `ONGOING`, `COMPLETED`, `CANCELLED`), completion percentage, assigned response unit details/ETA, timestamps, and control-room verification notes.
  - `GET /api/admin/users`, `PATCH /api/admin/users/{id}`: User role & active-status governance.
- **Multi-Profile Web Audio Alert Engine (`soundAlertService.ts`):** Synthesizes 7 distinct emergency audio profiles (`SIREN_NDMA`, `EAS_DUAL_TONE`, `CYCLONE_SWEEP`, `SEISMIC_PULSE`, `FLOOD_CHIME`, `DISPATCH_PING`, `ALL_CLEAR`) selectable and testable in the Alert Center drawer and Admin Console.

### FR-2: Command Dispatch, Routing & Field Operations
- **Suggested Fleet Matching (`GET /api/teams/suggested/{id}`):** Ranks response teams by zone, equipment fit, and operational availability.
- **Unit Dispatch (`POST /api/incidents/{id}/dispatch`):** Creates an `AssignmentEntity`, computes road ETA/distance/geometry via `OsrmRoutingAdapter` (or geodesic Haversine fallback), transitions incident/team status, and broadcasts STOMP updates.
- **Operator Override (`PATCH /api/incidents/{id}`):** Updates priority score/severity/status using the authenticated user's identity (`actorId`, `actorName`) and writes an immutable record to `audit_logs`.
- **Field Status (`PATCH /api/teams/{id}/status`):** Field responders transition team status (`AVAILABLE`, `DISPATCHED`, `EN_ROUTE`, `ON_SCENE`, etc.).

### FR-3: Early Warning, Live External Synchronization & Drill Simulation
- **External Feeds:**
  - `GET /api/external/earthquakes` — USGS Earthquake GeoJSON
  - `GET /api/external/nasa-eonet` — NASA EONET v3 natural events
  - `GET /api/external/gdacs` — GDACS RSS multi-hazard global alerts
  - `GET /api/external/weather` — Open-Meteo current & hourly precipitation/wind/pressure (HTTP `503` if unavailable)
  - `GET /api/external/flood` — Open-Meteo GloFAS river discharge (HTTP `503` if unavailable)
  - `GET /api/external/geocode`, `GET /api/external/search` — OSM Nominatim reverse/forward geocoding
  - `POST /api/external/sync` — Synchronizes NDMA SACHET CAP, USGS, NASA EONET, and GDACS alerts/earthquakes into `alerts` and `emergency_requests`, then recalculates risk zone scores.
- **Manual CAP Public Broadcast (`POST /api/alerts/broadcast`, `/api/cap/broadcast`):** Operators explicitly author headline, target zone, affected area, description, and citizen protective instructions (no pre-filled mock flood scenarios).
- **Controlled Drill Simulation (`POST /api/predictions/simulate`, `POST /api/predictions/simulate/clear`):** Explicitly flagged drill sandbox that creates synthetic drill alerts only during active exercises and restores real computed zone risk scores (`0.00`/`LOW` when quiet) upon clearing.

### FR-4: Hospital Capacity & Triage Management
- `GET /api/hospitals`: Fetches hospital facilities from OpenStreetMap Overpass around regional sector coordinates without injecting fake fallback facilities.
- `PATCH` / `POST /api/hospitals/{id}/capacity` & `POST /api/hospitals/{id}/mci`: Updates reported bed/ICU availability and mass-casualty surge mode; rejects unknown hospital IDs rather than fabricating placeholder facilities.

### FR-5: State/National Aggregation & Cross-Jurisdiction Mutual Aid
- `GET /api/aggregation/national`: Aggregates covered population, active incident counts, regional risk scores (`0.0` default when empty), and mutual-aid queues across `risk_zones`.
- `POST /api/aggregation/cross-request`, `POST /api/aggregation/cross-request/{id}/approve`, `POST /api/aggregation/cross-request/{id}/reject`: Starts empty (zero seeded mock requests) and records user-initiated mutual-aid requests and approvals/rejections.

### FR-6: System Observability & Live Diagnostics
- `GET /api/system/health`: Executes live parallel HTTP probes (`Open-Meteo Weather API`, `GloFAS Flood API`, `USGS Seismic Feed`, `NASA EONET v3`, `GDACS RSS Feed`, `NDMA Sachet CAP Feed`, `OSM Nominatim Geocoder`, `OSM Overpass API`, `OSRM Road Routing`) and a live JDBC `SELECT 1` `Relational Database` check, returning `overallStatus`, `operationalCount`, `totalApis`, `averageLatencyMs`, `probeDurationMs`, and per-service `status`, `httpStatus`, `latencyMs`, and `error`.
- `GET /api/metrics`: Exposes Prometheus text exposition metrics (`aegisops_jvm_memory_used_bytes`, `aegisops_jvm_memory_max_bytes`, `aegisops_process_uptime_seconds`, `aegisops_active_threads`, `aegisops_emergency_requests_total`, `aegisops_response_teams_total`, `aegisops_alerts_total`, `aegisops_audit_logs_total`).

---

## 5. External Interface Requirements

### 5.1 REST API Endpoint Groups

| Domain | Endpoints |
| :--- | :--- |
| Auth | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me` |
| Admin Governance & Forensics | `GET /api/admin/overview`, `GET /api/admin/requests`, `POST /api/admin/incidents/{id}/verify`, `POST /api/admin/incidents/{id}/status`, `POST /api/admin/incidents/{id}/analyze-media`, `POST /api/admin/forensics/analyze-image`, `GET /api/admin/users`, `PATCH /api/admin/users/{id}` |
| Incidents & Citizen Intake | `POST /api/requests`, `POST /api/reports`, `GET /api/incidents`, `GET /api/incidents/{id}`, `PATCH /api/incidents/{id}`, `GET /api/reports/{trackingCode}/status` |
| Fleet & Dispatch | `GET /api/teams`, `GET /api/resources`, `GET /api/teams/suggested/{id}`, `POST /api/incidents/{id}/dispatch`, `PATCH /api/teams/{id}/status`, `GET /api/routes/tactical` |
| Zones, Alerts & Drills | `GET /api/zones`, `GET /api/predictions`, `POST /api/predictions/simulate`, `POST /api/predictions/simulate/clear`, `GET /api/alerts`, `POST /api/alerts/broadcast`, `GET /api/audit-logs` |
| External Telemetry | `GET /api/external/india-sachet`, `GET /api/external/air-quality`, `GET /api/external/pincode/{pin}`, `GET /api/external/weather`, `GET /api/external/flood`, `GET /api/external/earthquakes`, `GET /api/external/nasa-eonet`, `GET /api/external/gdacs`, `GET /api/external/geocode`, `GET /api/external/search`, `GET /api/external/infrastructure`, `POST /api/external/sync` |
| Hospitals & Aggregation | `GET /api/hospitals`, `GET /api/hospitals/{id}`, `PATCH /api/hospitals/{id}/capacity`, `POST /api/hospitals/{id}/mci`, `GET /api/aggregation/national`, `POST /api/aggregation/cross-request`, `POST /api/aggregation/cross-request/{id}/approve`, `POST /api/aggregation/cross-request/{id}/reject` |
| NLP & Diagnostics | `POST /api/nlp/transcribe`, `GET /health`, `GET /api/system/health`, `GET /api/metrics` |

---

## 6. Non-Functional Requirements

### 6.1 Security & RBAC
- Passwords are hashed using `BCryptPasswordEncoder(12)`.
- JWT Bearer tokens authorize privileged role-guarded routes (`/api/admin/**` -> `ADMIN`; `/api/dispatch/**` -> `ADMIN`, `DISPATCHER`; `/api/responder/**` -> `ADMIN`, `DISPATCHER`, `FIELD_RESPONDER`).
- Citizen incident submission, public tracking lookup, and read-only public telemetry awareness feeds remain accessible without prior login.

### 6.2 Accessibility, UI Minimalism & Responsiveness
- Responsive flex/grid architecture supporting desktop, tablet, and narrow mobile screens with mobile drawer navigation and touch-safe header/toolbar layouts.
- Clean typography (`Inter`, monospace tabular numerals for telemetry/coordinates), high-contrast light/dark CSS variable themes, and explicit provenance labels (`LIVE`, `DRILL`, `Unreported`).
