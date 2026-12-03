# AegisOps Bharat — Testing & Verification Guide

This document describes the verified automated backend tests, frontend type-check/build checks, REST security checks, and headless Chromium Playwright E2E test suites executed against the platform.

---

## 1. Backend Unit & Integration Tests ([`AegisOpsApplicationTests.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/test/java/com/aegisops/platform/AegisOpsApplicationTests.java))

### Run Command
```bash
cd backend
export PATH="$HOME/.local/tools/apache-maven-3.9.9/bin:$HOME/.local/tools/jdk21/bin:$PATH"
export JAVA_HOME="$HOME/.local/tools/jdk21"
mvn test
```

### Test Cases (`5` total — Profile: `test` / H2 in-memory)
1. `contextLoads()`: Verifies Spring context initializes `HeuristicPriorityScoringEngine`, `MultilingualTriageService`, `EmergencyRequestService`, 7 JPA repositories, STOMP broker, and `DataInitializer`.
2. `testPriorityScoring_LifeThreatening_StructuralCollapse()`: Confirms structural collapse with trapped/casualty counts scores `>= 80.0`, `CRITICAL`, `LIFE_THREATENING`, and targets a `10`-minute SLA.
3. `testMultilingualTriage_HindiDevanagariWithTrappedVictims()`: Confirms Indic numeral conversion (`५` -> `5`), language detection (`hi`), incident type (`FLOOD`), trapped extraction (`>= 5`), and `LIFE_THREATENING` classification.
4. `testEmergencyRequestIntakeWorkflow()`: Submits `FIRE` request and validates generated ID, tracking code, priority level `CRITICAL`, and SLA `10`.
5. `testMediaForensicsAndAdminVerificationWorkflow()`:
   - Synthesizes a 1024x1024 PNG embedding a `tEXtparameters: ... Steps: 30, Sampler: Euler a, CFG scale: 7` chunk and validates `MediaForensicsService.analyzeSingleImage(...)` detects `CONFIRMED_AI_METADATA` with `aiProbabilityScore >= 80`.
   - Submits citizen report with attached `mediaUrls` and `videoUrls`, verifies `PENDING_REVIEW` state, marks `FAKE` (`verifyIncident`), then transitions to `RESOLVED` (`updateIncidentStatus`) and verifies `getDetailedTrackingReport` returns `stageKey: "COMPLETED"` and `progressPercent: 100`.

### Observed Latest Run
- **Result**: `Tests run: 5, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)
- **Live Startup Sync during test**: `seismicIngested=1`, `eonetIngested=60`, `gdacsIngested=146`, `governmentAlertsIngested=5`.

---

## 2. Frontend Compilation & Production Bundle Verification
### Run Command
```bash
cd frontend
export PATH="$HOME/.local/tools/node-v20.18.1-linux-x64/bin:$PATH"
npm run build
```
- **Observed Result**: `tsc && vite build` exited cleanly with code `0` (`1676 modules transformed`), generating `dist/index.html`, `dist/assets/*.css`, and `dist/assets/*.js`.

---

## 3. Security, Live India APIs, & Observability Verification
Verified against running backend on `http://localhost:4000`:
- **RBAC Enforcement**:
  - Unauthenticated `GET /api/admin/overview` → `HTTP 403`
  - `POST /api/auth/login` (`admin` / `Password@123`) → `role: "ADMIN"`, no `passwordHash` in JSON payload
  - Authenticated `GET /api/admin/overview` → `HTTP 200`
- **Live India Free APIs & Health Probes**:
  - `GET /api/external/india-sachet` → live NDMA SACHET alerts (`isLive: true`)
  - `GET /api/external/air-quality?lat=28.6139&lon=77.2090` → live `usAqi`, `pm25`, `category`
  - `GET /api/external/pincode/110001` → live India Post District (`Central Delhi`) and State (`Delhi`)
  - `GET /api/system/health` → live probes returning `ndma-sachet` (`OPERATIONAL 200`), `open-meteo-aqi` (`OPERATIONAL 200`), `india-post` (`OPERATIONAL 200`), and `aegisops-db` (`OPERATIONAL 200`)
  - `GET /health` & `GET /api/incidents` → `status: "HEALTHY"`, `[]` (clean empty incident queue on fresh start)

---

## 4. End-to-End Headless Browser Suites (Brave via Playwright)
Executed against `http://localhost:3000` (proxying `/api` to `http://localhost:4000`):

| Verification Area | Desktop (`1440px`) | Tablet (`820px`) | Mobile (`375px`) | Verified Assertions |
| :--- | :--- | :--- | :--- | :--- |
| Separate Login Page & Tricolor Logo | Pass | Pass | Pass | Opens on `LoginPage.tsx`, `/aegisops-logo.jpg` loads cleanly, `Citizen Sign In` / `Admin Login` / `Skip Login` present. |
| Role Guard on Admin Login | Pass | — | — | Non-admin (`citizen`) attempting `Admin Login` tab receives `"does not have Administrator privileges"`. |
| Minimal Quick Access (`Skip Login`) | Pass | Pass | Pass | Renders helplines (`112`–`1098`), live SACHET alerts, City Weather & AQI, PIN lookup (`110001`), Report & Tracker; hides Dispatch/Sidebar. |
| Citizen Multi-Media Intake & Tracker | Pass | — | — | Up to 6 photos & 4 videos supported; logged-in citizen report pre-fills account info and binds `@citizen` + `citizen@aegisops.in`. |
| Citizen Queue vs Admin Queue | Pass | — | Pass | Citizens see **`Details`** button (no `Dispatch`); Admins see **`Dispatch`** in War Room and full Reporter Identity + AI Forensics in Admin Console. |
| 7 Emergency Audio Profiles | Pass | — | — | `AlertCenterDrawer` renders and plays all 7 profiles without errors. |
| Tracking Stepper & Admin Lifecycle Actions | Pass | Pass | Pass | Guest report tracks `PENDING` → Admin clicks **`Mark Ongoing`** (`ASSIGNED`) and **`Mark Completed`** (`RESOLVED`) → Citizen `Track Report` modal displays `COMPLETED` + Admin note. |
| Page Errors & Failed HTTP Requests | `0` | `0` | `0` | `pageErrors: []`, `failedRequests: []`, `scrollWidth <= innerWidth` across all viewports. |
