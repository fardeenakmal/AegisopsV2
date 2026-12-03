# AegisOps Bharat — National Disaster Response, Citizen Reporting & GIS Triage Platform

> **Mission-critical emergency reporting, disaster coordination, AI media verification, and situational GIS platform** engineered for India (`6.0°N–37.5°N`, `68.0°E–97.5°E`) across **NDMA, SDMA, DDMA, Municipal EOCs, Emergency Responders, and Citizens** — powered by live earth-observation telemetry, Indian open APIs, multilingual Indic NLP triage, and a clean Indian tricolor civic-command UI.

[![Java](https://img.shields.io/badge/Java-21%20LTS-orange.svg)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.4-brightgreen.svg)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-18.3-61dafb.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-purple.svg)](https://vitejs.dev/)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9%20GIS-199900.svg)](https://leafletjs.com/)
[![WebSocket](https://img.shields.io/badge/WebSocket-STOMP%20SockJS-blueviolet.svg)](https://stomp.github.io/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## 📑 Table of Contents
1. [Executive Overview & Architecture](#-executive-overview--architecture)
2. [Progressive Access & Role Separation](#-progressive-access--role-separation)
3. [Legitimate Live Data Policy (Zero-Mock Guarantee)](#-legitimate-live-data-policy-zero-mock-guarantee)
4. [Core System Capabilities](#%EF%B8%8F-core-system-capabilities)
5. [Technology Stack](#-technology-stack)
6. [User Roles & Seeded Credentials](#-user-roles--seeded-credentials)
7. [Database Schema & ER Diagram](#-database-schema--er-diagram)
8. [Quick Start & Deployment (Local, Vercel, Render, Docker, K8s)](#-quick-start--deployment)
9. [REST API & WebSocket Reference](#-rest-api--websocket-reference)
10. [Testing & Verification](#-testing--verification)
11. [Project Documentation Suite](#-project-documentation-suite)
12. [Project Directory Structure](#-project-directory-structure)
13. [Governance & License](#%EF%B8%8F-governance--license)

---

## 🏛️ Executive Overview & Architecture

AegisOps Bharat compresses emergency response time from distress report to responder dispatch while keeping verified live telemetry separate from synthetic civil-defense drills.

```mermaid
flowchart TD
    subgraph FEEDS["Live India & Earth-Observation Feeds"]
        NDMA["NDMA SACHET CAP/RSS Bulletins"]
        AQI["Open-Meteo Weather & Air Quality (AQI)"]
        PIN["India Post PIN & District API"]
        USGS["USGS Seismic M4.5+ Stream"]
        NASA["NASA EONET v3 Natural Events"]
        GDACS["GDACS Multi-Hazard RSS"]
        GLOFAS["GloFAS River Discharge"]
        OSM["OSM Overpass Hospitals & Nominatim"]
        OSRM["OSRM Tactical Road Routing"]
    end

    subgraph CLIENTS["React 18 + Vite 6 + PWA Client (Port 3000)"]
        AUTH["Login Page (Citizen / Admin / Register / Skip Login)"]
        GUEST["Minimal Guest Dashboard (Report, Tracker, Helplines, AQI, PIN)"]
        CIT["Logged-In Citizen Portal (War Room, Hospitals, National HQ, Live Feeds)"]
        ADM["Exclusive Admin Command Console (Verify, Lifecycle, Forensics, Fleet, RBAC)"]
        AUDIO["Web Audio Multi-Tone Alert Synthesizer"]
    end

    subgraph BACKEND["Spring Boot 3.3.4 API & Services (Port 4000)"]
        REST["Spring MVC REST Gateway (/api/**)"]
        WS["STOMP over SockJS Broker (/ws-emergency)"]
        NLP["Indic NLP Triage (12 Indian Languages)"]
        FORENSICS["Deterministic AI & EXIF Media Forensics"]
        SCORE["Composite Severity & SLA Scoring Engine"]
        ADMIN["Admin Verification, Lifecycle & RBAC Controller"]
    end

    subgraph DB["Relational Persistence (Flyway V1-V4)"]
        STORE["H2 File DB (./data/emergency_db) / MySQL 8+"]
    end

    FEEDS -->|Live HTTP Probes| REST
    CLIENTS -->|REST + JWT Bearer| REST
    CLIENTS <-->|STOMP Topics| WS
    REST --> NLP --> SCORE
    REST --> FORENSICS
    REST --> ADMIN
    REST <--> STORE
    WS <--> STORE
```

---

## 🔐 Progressive Access & Role Separation

The platform enforces clean separation across unauthenticated citizens, signed-in citizens, and administrative command staff:

1. **Dedicated Authentication Entry ([`LoginPage.tsx`](frontend/src/components/LoginPage.tsx))**:
   - Opens on a clean portal offering **Citizen Sign In**, **Admin Login**, **Register Citizen**, and **`Skip Login (Quick Access)`**.
2. **Minimal Guest Mode (`Skip Login`, [`MinimalGuestDashboard.tsx`](frontend/src/components/MinimalGuestDashboard.tsx))**:
   - Purpose-built for instant zero-login access: urgent emergency reporting (`CitizenReportingModal`), 4-stage incident status tracker (`ReportTrackerCard`), Official India Emergency Helplines (`112`, `108`, `101`, `1078`, `1070`, `1098`), live NDMA SACHET bulletins, live India City Weather & US AQI, and India Post 6-digit PIN lookup.
3. **Logged-In Citizen Portal**:
   - Unlocks full situational navigation (**War Room**, **Hospitals**, **National HQ**, **Live Feeds**, **System Health**) without dispatcher clutter (dispatch actions are restricted to EOC staff).
   - Automatically binds logged-in citizen identity (`reporterUserId`, `reporterUsername`, `reporterEmail`) to submitted emergency reports so command staff can audit who filed the report.
4. **Exclusive Admin Console (`ADMIN`, [`AdminDashboard.tsx`](frontend/src/components/AdminDashboard.tsx))**:
   - Accessible exclusively to `ADMIN` logins: queue moderation (**Verify Genuine**, **Mark Fake**, **Needs Info**), explicit 4-stage lifecycle controls (**Pending / Reported**, **Ongoing / Assigned**, **Completed / Resolved**, **Cancelled**), Submitter Identity attribution, **AI Photo Forensics Lab**, Fleet unit readiness, User role/activation management, and tamper-evident Audit Trail.

---

## 🔍 Legitimate Live Data Policy (Zero-Mock Guarantee)

| Subsystem | Implementation | Source / Behavior |
| :--- | :--- | :--- |
| **Database Seed State** | [`DataInitializer.java`](backend/src/main/java/com/aegisops/platform/config/DataInitializer.java) | Seeds **7 Indian risk zones** at `0.00` (`LOW`), **5 role accounts**, and **6 standby fleet units** — **0 synthetic incidents or alerts** at startup. |
| **NDMA SACHET India Feeds** | [`NdmaSachetAdapter.java`](backend/src/main/java/com/aegisops/platform/adapter/NdmaSachetAdapter.java) | Streams official Govt. of India disaster bulletins (`https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml`). |
| **India Weather & Air Quality** | [`OpenMeteoWeatherAdapter.java`](backend/src/main/java/com/aegisops/platform/adapter/OpenMeteoWeatherAdapter.java) | Live city Weather + US AQI / PM2.5; returns HTTP `503` if upstream is unreachable rather than fabricating numbers. |
| **India Post PIN Lookup** | [`ExternalTelemetryController.java`](backend/src/main/java/com/aegisops/platform/controller/ExternalTelemetryController.java) | Live 6-digit PIN → district/post office lookup via `https://api.postalpincode.in/pincode/{pin}`. |
| **Global Earth Observation** | `UsgsSeismicAdapter`, `NasaEonetAdapter`, `GdacsAdapter`, `GlofasRiverAdapter` | Real USGS M4.5+, NASA EONET v3, GDACS RSS, and GloFAS river discharge telemetry. |
| **Hospitals & Road Routing** | `OverpassOsmAdapter`, `OsrmRoutingAdapter`, `NominatimGeocodingAdapter` | Live OpenStreetMap trauma facilities (untagged capacities remain `0` / `Unreported`) and OSRM driving geometry. |
| **Photo & Video Evidence** | [`MediaForensicsService.java`](backend/src/main/java/com/aegisops/platform/service/MediaForensicsService.java) | Multi-photo upload + video URL attachments inspected deterministically for EXIF camera/GPS vs AI-generator metadata (`Midjourney`, `DALL-E`, `Stable Diffusion`, `C2PA`, `SDXL`) and byte-entropy heuristics. |
| **System Health Probes** | `/api/system/health` & `/actuator/health` | Executes real parallel upstream HTTP checks and JDBC `SELECT 1` database latency checks. |

---

## 🛠️ Core System Capabilities

- **Indian Civic-Command UI & Mobile-First Optimization**: High-legibility daylight UI styled with Indian tricolor accents (`#FF9933` Saffron, `#000080` Ashoka Navy, `#138808` India Green), custom AegisOps Bharat emblem ([`aegisops-logo.jpg`](frontend/public/aegisops-logo.jpg)), dark-mode toggle, and responsive mobile drawers/cards tested down to `390×844`.
- **Multi-Media Citizen Reporting & 4-Stage Tracking**: Citizens attach multiple scene photos, external video evidence links, GPS coordinates, and optional voice transcripts; every ticket receives a `REQ-IND-...` tracking ID with live `Pending` → `Ongoing` → `Completed` / `Cancelled` progress indicators.
- **Multilingual Indic NLP Triage ([`MultilingualTriageService.java`](backend/src/main/java/com/aegisops/platform/service/MultilingualTriageService.java))**: Normalizes native Indic digits across 12 scripts/languages and extracts casualty counts, trapped victims, and life-threatening keywords.
- **Composite Priority & SLA Engine ([`HeuristicPriorityScoringEngine.java`](backend/src/main/java/com/aegisops/platform/service/HeuristicPriorityScoringEngine.java))**: Scores severity (`0–100`) and sets dispatch SLA targets (`CRITICAL` 10m, `HIGH` 20m, `MEDIUM` 45m, `LOW` 90m).
- **Web Audio Multi-Tone Alert Engine ([`soundAlertService.ts`](frontend/src/services/soundAlertService.ts))**: Synthesizes distinct acoustic profiles for Critical/Siren, High Emergency, Weather/Alert, Success/Resolved, and Dispatch notifications with mute persistence.
- **Offline PWA Sync ([`offlineStorageService.ts`](frontend/src/services/offlineStorageService.ts))**: Queues emergency reports in IndexedDB during network blackouts and auto-replays when connectivity returns.

---

## 🧰 Technology Stack

- **Backend**: Java 21 LTS • Spring Boot 3.3.4 • Spring Security + JJWT 0.12.6 + BCrypt(12) • Spring Data JPA / Hibernate 6 • Flyway (`V1`–`V4`) • Spring WebSocket (STOMP/SockJS) • H2 (local) / MySQL 8+ (production)
- **Frontend**: React 18.3 • TypeScript 5.7 • Vite 6.0 • Leaflet 1.9 GIS • `@stomp/stompjs` + `sockjs-client` • `lucide-react` • Web Audio API • IndexedDB / Service Worker PWA
- **Deployment & Ops**: Vercel (`frontend/vercel.json`) • Render (`render.yaml`) • Docker & Docker Compose (`docker-compose.yml`, `nginx:1.27-alpine`) • Kubernetes (`k8s/`)

---

## 🔑 User Roles & Seeded Credentials

All seeded role accounts in [`DataInitializer.java`](backend/src/main/java/com/aegisops/platform/config/DataInitializer.java) use password **`Password@123`**:

| Role | Username | Email | Password | Portal Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin` | `admin@ndma.gov.in` | `Password@123` | Exclusive Admin Console, Genuine/Fake verification, status lifecycle transitions, AI Forensics, Fleet, Users RBAC, CAP Broadcast, Drills |
| **`PUBLIC`** | `citizen` | `citizen@aegisops.in` | `Password@123` | Full Citizen Portal (War Room, Hospitals, National HQ, Live Feeds, System Health) + logged-in reporter attribution on incidents |
| **`DISPATCHER`** | `dispatcher_mum` | `ops.mumbai@ndma.gov.in` | `Password@123` | Mumbai EOC War Room dispatch & severity/status overrides |
| **`DISPATCHER`** | `dispatcher_del` | `ops.delhi@ndma.gov.in` | `Password@123` | Delhi NCR EOC triage & response coordination |
| **`FIELD_RESPONDER`** | `responder_ndrf` | `5bn.ndrf@gov.in` | `Password@123` | Tactical responder navigation, status & GPS telemetry updates |

---

## 🗄️ Database Schema & ER Diagram

Relational storage spans **7 core tables** (`risk_zones`, `users`, `emergency_requests`, `response_teams`, `assignments`, `alerts`, `audit_logs`) managed via Flyway migrations `V1`–`V4` (`mysql` profile) or Hibernate `update` on H2 (`local` profile).

- **Rendered ER Diagram Image**: [`docs/ER_DIAGRAM.png`](docs/ER_DIAGRAM.png) ([`project documents/ER_DIAGRAM.png`](project%20documents/ER_DIAGRAM.png))
- **Schema Specification & Foreign-Key Matrix**: [`docs/ER_DIAGRAM.md`](docs/ER_DIAGRAM.md) • [`project documents/04_DATABASE_AND_ER_DIAGRAM.md`](project%20documents/04_DATABASE_AND_ER_DIAGRAM.md)

---

## 🚀 Quick Start & Deployment

### Option 1: Local Development (H2 + Vite)
```bash
git clone https://github.com/fardeenakmal/AegisopsV2.git
cd AegisopsV2

# Terminal 1 — Spring Boot Backend (http://localhost:4000)
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=local

# Terminal 2 — React + Vite Frontend (http://localhost:3000)
cd frontend
npm install
npm run dev
```

### Option 2: Split Cloud Deployment (Render Backend + Vercel Frontend)
1. **Backend on Render**: Deploy `backend/` using [`backend/Dockerfile`](backend/Dockerfile) with `SPRING_PROFILES_ACTIVE=mysql` (external MySQL 8+ URL) or `SPRING_PROFILES_ACTIVE=local` (embedded H2), `JWT_SECRET` (32+ chars), and health check `/actuator/health`.
2. **Frontend on Vercel**: Import `frontend/` (configured by [`frontend/vercel.json`](frontend/vercel.json)), set environment variable `VITE_API_URL=https://<your-render-backend>.onrender.com`, and deploy.
3. **Full step-by-step cloud & self-hosted walkthroughs** (Vercel, Render, Docker Compose, Kubernetes, SSL): see **[`project documents/07_DEPLOYMENT_GUIDE.md`](project%20documents/07_DEPLOYMENT_GUIDE.md)**.

### Option 3: Docker Compose Production Stack
```bash
cp .env.example .env
# Edit JWT_SECRET and MySQL passwords in .env
./scripts/deploy.sh
```
Boots MySQL 8.4 LTS, Redis 7, Spring Boot (`:4000`), and Nginx Reverse Proxy (`:80`).

---

## 📡 REST API & WebSocket Reference

| Method | Endpoint | Purpose | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` / `/api/auth/register` | JWT login & citizen account registration | Public |
| `POST` | `/api/reports` | Citizen distress intake (multi-photo URLs, video URLs, NLP triage, reporter binding) | Public / Logged-in |
| `GET` | `/api/incidents` / `/api/incidents/track/{code}` | Incident list & public tracking lookup | Public |
| `PATCH` | `/api/admin/incidents/{id}/verify` | Verify `GENUINE` / `FAKE` / `NEEDS_INFO` with notes | `ADMIN` |
| `POST` | `/api/admin/incidents/{id}/analyze-media` | Run AI & EXIF forensics across submitted photos/videos | `ADMIN` |
| `PATCH` | `/api/admin/incidents/{id}/status` | Update lifecycle (`PENDING` / `ONGOING` / `COMPLETED` / `CANCELLED`) | `ADMIN` |
| `GET` | `/api/admin/overview`, `/users`, `/incidents` | Admin dashboard metrics, user RBAC, & full queue | `ADMIN` |
| `POST` | `/api/incidents/{id}/dispatch` | Dispatch nearest emergency team | `ADMIN`, `DISPATCHER` |
| `GET` | `/api/external/ndma-sachet`, `/weather`, `/aqi`, `/pincode/{pin}` | Live India SACHET alerts, Open-Meteo weather/AQI, India Post PIN lookup | Public |
| `GET` | `/api/external/earthquakes`, `/nasa-eonet`, `/gdacs`, `/flood` | Live USGS, NASA EONET, GDACS, GloFAS telemetry | Public |
| `GET` | `/api/hospitals`, `/api/routes/tactical`, `/api/system/health` | Live OSM hospitals, OSRM routing, 11-probe health diagnostics | Public |
| `WS` | `/ws-emergency` | STOMP/SockJS pub-sub (`/topic/incidents`, `/topic/resources`, `/topic/alerts`, `/topic/hospitals`) | Public |

---

## 🧪 Testing & Verification

```bash
# Backend compilation & JUnit / SpringBootTest suite
cd backend && mvn test

# Frontend TypeScript check & Vite production bundle
cd frontend && npm run build
```

See [`project documents/06_TESTING_AND_VERIFICATION.md`](project%20documents/06_TESTING_AND_VERIFICATION.md) for detailed test reports across backend tests, TypeScript builds, API probes, RBAC security checks, and responsive mobile/desktop UI verification.

---

## 📚 Project Documentation Suite

Comprehensive documentation is maintained in [`project documents/`](project%20documents/README.md) and [`docs/`](docs/):

- [`01_FRONTEND_ARCHITECTURE.md`](project%20documents/01_FRONTEND_ARCHITECTURE.md) — Frontend SPA, tricolor UI tokens, mobile responsiveness, components, Web Audio, STOMP & offline PWA
- [`02_BACKEND_AND_API.md`](project%20documents/02_BACKEND_AND_API.md) — Spring Boot services, JWT/BCrypt RBAC, full REST/WS API catalog, external adapters
- [`03_AI_MODULES.md`](project%20documents/03_AI_MODULES.md) — AI photo forensics, 12-language Indic NLP triage, heuristic SLA scoring
- [`04_DATABASE_AND_ER_DIAGRAM.md`](project%20documents/04_DATABASE_AND_ER_DIAGRAM.md) • [`ER_DIAGRAM.png`](project%20documents/ER_DIAGRAM.png) — 7-table schema (`V1`–`V4`), visual ER diagram, entity matrix
- [`05_SYSTEM_DOCUMENTATION_SRS.md`](project%20documents/05_SYSTEM_DOCUMENTATION_SRS.md) • [`docs/SRS.md`](docs/SRS.md) — System requirements specification & credentials
- [`06_TESTING_AND_VERIFICATION.md`](project%20documents/06_TESTING_AND_VERIFICATION.md) — Unit/integration tests, builds, RBAC & responsive checks
- [`07_DEPLOYMENT_GUIDE.md`](project%20documents/07_DEPLOYMENT_GUIDE.md) — Step-by-step Vercel, Render, Docker Compose, Kubernetes, and TLS deployment manual

---

## 📁 Project Directory Structure

```text
AegisOps-Bharat/
├── backend/                               # Spring Boot 3.3.4 (Java 21) API Server
│   ├── src/main/java/com/aegisops/platform/
│   │   ├── adapter/                       # NDMA SACHET, Open-Meteo, USGS, NASA, GDACS, GloFAS, OSRM, OSM
│   │   ├── config/                        # DataInitializer, RegionConfig, WebSocketConfig
│   │   ├── controller/                    # Admin, Auth, EmergencyRequest, ExternalTelemetry, Coordination, NLP, RiskZone
│   │   ├── entity/                        # 7 JPA entities (RiskZone, User, EmergencyRequest, ResponseTeam, Assignment, Alert, AuditLog)
│   │   ├── repository/                    # Spring Data JPA repositories
│   │   ├── security/                      # SecurityConfig, JwtTokenProvider, JwtAuthenticationFilter
│   │   └── service/                       # MediaForensicsService, MultilingualTriageService, PriorityScoring, Dispatch
│   ├── src/main/resources/
│   │   ├── application*.yml               # base, local (H2), mysql, ssl, test profiles
│   │   └── db/migration/                  # Flyway V1__initial_schema .. V4__add_reporter_identity
│   ├── Dockerfile
│   └── pom.xml
├── frontend/                              # React 18 + TypeScript + Vite 6 + Leaflet SPA
│   ├── public/                            # aegisops-logo.jpg, manifest.json, sw.js
│   ├── src/components/                    # LoginPage, MinimalGuestDashboard, AdminDashboard, LiveMap, Queue, Modals
│   ├── src/services/                      # api.ts, stompClient.ts, soundAlertService.ts, offlineStorageService.ts
│   ├── Dockerfile
│   ├── nginx.conf
│   └── vercel.json                        # Vercel build & SPA routing config
├── docs/                                  # SRS.md, ER_DIAGRAM.md, ER_DIAGRAM.png
├── project documents/                     # Technical documentation suite (01..07 + ER_DIAGRAM.png)
├── k8s/                                   # Kubernetes manifests (00-namespace .. 07-ingress)
├── nginx/                                 # Production Nginx reverse-proxy configuration
├── scripts/                               # deploy.sh, generate-certificates.sh
├── docker-compose.yml                     # MySQL 8.4 + Redis 7 + Spring Boot + Nginx stack
├── render.yaml                            # Render blueprint specification
└── .env.example                           # Environment variables template
```

---

## ⚖️ Governance & License

- **License**: Released under the **MIT License** ([`LICENSE`](LICENSE)).
- **Public Safety Disclaimer**: While live public feeds (NDMA SACHET, Open-Meteo, India Post, USGS, NASA EONET, GDACS, GloFAS, OpenStreetMap) provide real-time external telemetry, operational emergency room usage must follow official NDMA/SDMA standard operating procedures.
