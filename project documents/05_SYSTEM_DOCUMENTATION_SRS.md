# AegisOps Bharat — System Documentation & Developer Guide

**Master SRS:** [`docs/SRS.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/docs/SRS.md) • **ER Diagram:** [`docs/ER_DIAGRAM.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/docs/ER_DIAGRAM.md)

---

## 1. Platform Overview
**AegisOps Bharat** is a disaster response, citizen emergency reporting, AI photo verification, hospital capacity, and multi-agency coordination platform tailored for India (`6.0°N–37.5°N`, `68.0°E–97.5°E`).

### Core Design Principles
1. **Legitimate Data & Zero-Mock Policy**:
   - No synthetic emergency incidents or fake hazard alerts are seeded at startup. All zones begin at `0.00` (`LOW`) and update dynamically from live feeds, citizen intake, or explicit Admin drills.
   - Weather, Flood, and Air Quality endpoints return live upstream data or HTTP `503` if offline.
   - OpenStreetMap hospitals display `Unreported` when capacity/phone tags are missing instead of fabricating defaults.
   - `/api/system/health` executes real parallel HTTP and JDBC `SELECT 1` probes.
2. **Progressive Access Control & Role Separation**:
   - Opens on a dedicated **Login Page** (`LoginPage.tsx`) featuring `Citizen Sign In`, `Admin Login`, `Register Citizen`, and **`Skip Login`**.
   - **Minimal Guest Mode (`Skip Login`)** shows only urgent reporting (`CitizenReportingModal`), 4-stage lifecycle tracking (`ReportTrackerCard`), India helplines (`112`, `108`, `101`, `1078`, `1070`, `1098`), live NDMA SACHET alerts, City Weather/AQI, and India Post PIN lookup.
   - **Logged-In Citizen Portal** unlocks War Room situational awareness (no `Dispatch` action), Hospitals, National HQ, Live Feeds, System Health, and automatic logged-in reporter attribution on submitted incidents.
   - **Logged-In Admin Console (`ADMIN`)** exclusively unlocks `AdminDashboard.tsx` (Verification `GENUINE`/`FAKE`, `Pending`/`Ongoing`/`Completed` status actions, Submitter Identity panel, AI Photo Forensics Lab, Fleet Control, Users & RBAC, Audit Trail) plus Staff Dispatch/Override/Simulation/Broadcast.

---

## 2. Seeded Test & Command Accounts ([`DataInitializer.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/config/DataInitializer.java))

| Role | Username | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `ADMIN` | `admin` | `admin@ndma.gov.in` | `Password@123` | Exclusive Admin Console, Genuine/Fake verify, Lifecycle status transitions, AI Forensics, Dispatch/Override, Users RBAC, CAP Broadcast, Drills |
| `PUBLIC` | `citizen` | `citizen@aegisops.in` | `Password@123` | Full Citizen Portal + registered reporter identity binding on incident reports |
| `DISPATCHER` | `dispatcher_mum` | `ops.mumbai@ndma.gov.in` | `Password@123` | Mumbai EOC War Room Dispatch & Manual Overrides |
| `DISPATCHER` | `dispatcher_del` | `ops.delhi@ndma.gov.in` | `Password@123` | Delhi NCR EOC Dispatch & Manual Overrides |
| `FIELD_RESPONDER` | `responder_ndrf` | `5bn.ndrf@gov.in` | `Password@123` | Field Unit readiness, GPS ping, & assignment updates |

---

## 3. Local Setup & Run Commands

### Local Toolchain Paths
- Java 21 (Temurin): `$HOME/.local/tools/jdk21`
- Maven 3.9.9: `$HOME/.local/tools/apache-maven-3.9.9/bin`
- Node.js v20.18.1: `$HOME/.local/tools/node-v20.18.1-linux-x64/bin`

### Start Backend (`http://localhost:4000`)
```bash
cd backend
export PATH="$HOME/.local/tools/apache-maven-3.9.9/bin:$HOME/.local/tools/jdk21/bin:$PATH"
export JAVA_HOME="$HOME/.local/tools/jdk21"
mvn spring-boot:run -Dspring-boot.run.profiles=local
```

### Start Frontend (`http://localhost:3000`)
```bash
cd frontend
export PATH="$HOME/.local/tools/node-v20.18.1-linux-x64/bin:$PATH"
npx vite --host 0.0.0.0 --port 3000
```

### Production Build (`frontend/dist`)
```bash
cd frontend
export PATH="$HOME/.local/tools/node-v20.18.1-linux-x64/bin:$PATH"
npm run build
```

---

## 4. Configuration Reference ([`application.yml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/application.yml))
- Server port: `${PORT:${SERVER_PORT:4000}}`
- Active profile default: `${SPRING_PROFILES_ACTIVE:local}`
- Actuator exposed web endpoints: `health`, `info`, `metrics`, `prometheus`
- Regional bounding box (`aegisops.region.bounds`): India `6.0°–37.5° N`, `68.0°–97.5° E`
- JWT expiration: `604800000 ms` (`7 days`)
