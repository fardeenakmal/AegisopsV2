# AegisOps Bharat — Frontend Architecture Documentation

**Stack:** React `18.3.1` • TypeScript `5.7.2` • Vite `6.0.3` • Leaflet `1.9.4` • `@stomp/stompjs` `7.3.0` • `sockjs-client` `1.6.1` • `lucide-react` `0.468.0`  
**Root Path:** [`frontend/`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend)

---

## 1. Visual Design System & Indian Tricolor Identity
The UI adopts a flat, minimal, high-contrast layout tuned for both dark and light operational themes inside [`index.css`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/index.css) and [`index.html`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/index.html):
- **Brand Emblem**: [`aegisops-logo.jpg`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/public/aegisops-logo.jpg) (Indian Tricolor geometric shield emblem in Saffron `#FF9933`, White `#FFFFFF`, Ashoka Navy `#000080`, and India Green `#138808`).
- **Tricolor Accent Header (`.india-tricolor-strip`)**: 3px horizontal top bar across the Login page, Minimal Guest dashboard, and authenticated workspace.
- **CSS Custom Properties**:
  - Brand Accents: `--tiranga-saffron: #ff9933`, `--tiranga-saffron-dark: #ea580c`, `--tiranga-green: #138808`, `--ashoka-navy: #000080`, `--ashoka-navy-bright: #2563eb`.
  - Theme Modes: `:root` dark palette (`--bg-app: #09090b`, `--bg-surface: #141418`, `--text-primary: #f4f4f5`) and `[data-theme="light"]` palette (`--bg-app: #f4f5f7`, `--bg-surface: #ffffff`, `--text-primary: #0f172a`), persisted in `localStorage` under `aegisops_theme`.
- **Responsive Breakpoints (`index.css`)**:
  - `> 900px`: Multi-column split grids (`.grid-responsive-2`, `.grid-responsive-3`, `.helplines-grid` `3x2`, desktop sidebar expanded `228px` / collapsed `56px`).
  - `<= 900px`: Responsive grid panels stack cleanly into single-column cards.
  - `<= 768px`: Desktop sidebar hides cleanly; renders mobile top bar (`.mobile-top-bar`), slide-out mobile drawer, bottom navigation tabs (`.mobile-bottom-nav`), `.helplines-grid` (`2x3`), `.mobile-full-btn` full-width CTAs, and bottom-sheet modals.
  - `<= 520px`: Compact form sub-grids (`.grid-responsive-sm`) stack vertically.

---

## 2. Authentication & Role-Based Entry Flow

```mermaid
flowchart TD
    A["App Open (App.tsx)"] -->|"Has JWT & user in localStorage?"| B{"Authenticated Role"}
    A -->|"No JWT"| C{"sessionStorage aegisops_skip_login?"}
    C -->|"No"| D["LoginPage.tsx (Citizen Sign In | Admin Login | Register | Skip Login)"]
    C -->|"Yes (Skip Login)"| E["MinimalGuestDashboard.tsx (Report Incident + Track Status + India Helplines/AQI/PIN/NDMA SACHET)"]
    D -->|"Skip Login Clicked"| E
    D -->|"Sign In (PUBLIC / CITIZEN)"| B
    D -->|"Admin Login (ADMIN)"| B
    B -->|"PUBLIC / CITIZEN"| F["Citizen Portal: War Room (Read-only Details, No Dispatch), Hospitals, National HQ, Live Feeds, System Health, Track & Report"]
    B -->|"DISPATCHER / FIELD_RESPONDER"| G["Staff Portal: War Room with Dispatch + Fleet Units + Override + Simulation + Broadcast"]
    B -->|"ADMIN"| H["Exclusive Admin Console (AdminDashboard.tsx) + Full Portal"]
```

---

## 3. Component Inventory (`frontend/src/components/`)

| Component | Role Access | Responsibility |
| :--- | :--- | :--- |
| [`LoginPage.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/LoginPage.tsx) | Public | Dedicated landing authentication screen (`Citizen Sign In`, `Admin Login`, `Register Citizen`, `Skip Login` quick access, helpline footer). |
| [`MinimalGuestDashboard.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/MinimalGuestDashboard.tsx) | Skip Login | Streamlined zero-sidebar dashboard for urgent incident reporting, `ReportTrackerCard`, India helplines, city Weather & AQI, India Post PIN lookup, and live NDMA SACHET alerts. |
| [`Sidebar.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/Sidebar.tsx) | Logged-In | Responsive collapsible desktop sidebar, mobile header, drawer, and bottom nav enforcing role-based menu visibility (`ADMIN`, staff, `PUBLIC`). |
| [`AdminDashboard.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/AdminDashboard.tsx) | `ADMIN` Only | Admin Control Center with 5 tabs (`queue`, `forensics`, `fleet`, `users`, `audit`), reporter identity verification, Genuine/Fake buttons, `Pending`/`Ongoing`/`Completed` status console, lightbox photo viewer, and alarm triggers. |
| [`LiveMap.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/LiveMap.tsx) | Logged-In | Interactive Leaflet GIS map displaying risk zones, incidents, tactical OSRM routes, USGS earthquakes, NASA EONET, GDACS alerts, OSM hospitals, and local sector weather/flood telemetry. |
| [`IncidentQueue.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/IncidentQueue.tsx) | Logged-In | Searchable/filterable live queue (`ALL`, `CRITICAL`, `LIFE_THREATENING`, `FLOOD`, `FIRE`); hides `Dispatch` (`canDispatch=false`) for citizens and displays `Details` instead. |
| [`IncidentDetailModal.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/IncidentDetailModal.tsx) | Logged-In | Incident inspector showing overview metrics, site weather, attached citizen photos & video links, multilingual citizen reports, plus OSRM Dispatch & Manual Override tabs for Staff/Admin. |
| [`CitizenReportingModal.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/CitizenReportingModal.tsx) | All | Citizen emergency form supporting GPS/Nominatim search, voice input, up to 6 photo uploads/URLs (raw bytes preserved for forensics), and up to 4 video links; pre-fills logged-in user metadata. |
| [`ReportTrackerCard.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/ReportTrackerCard.tsx) | All | Exports `ReportTrackerCard` and `TrackReportModal`; visualizes 4-stage lifecycle progress (`Reported` -> `Triaged` -> `Ongoing` -> `Completed`), dispatched unit ETAs, timestamps, and Admin notes. |
| [`VoiceRecorderWidget.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/VoiceRecorderWidget.tsx) | All | Browser MediaRecorder + Web Speech API audio capture feeding `/api/nlp/transcribe` across 12 supported Indian/English language selections. |
| [`HospitalTriagePanel.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/HospitalTriagePanel.tsx) | Logged-In | District hospital selector, general/ICU bed capacity controls (`Unreported` when OSM lacks capacity tags), intake/discharge steppers, and MCI surge toggle. |
| [`ResponderView.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/ResponderView.tsx) | Staff / Admin | Field unit status management (`AVAILABLE`, `DISPATCHED`, `ON_SCENE`, `MAINTENANCE`) and mission resolution actions. |
| [`StateNationalRollup.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/StateNationalRollup.tsx) | Logged-In | National risk composite score, covered population total, regional risk breakdown, and cross-jurisdiction mutual-aid coordination. |
| [`LiveDisasterFeedsModal.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/LiveDisasterFeedsModal.tsx) | Logged-In | Unified external feed inspector (`All`, `India NDMA`, `NASA`, `USGS`, `GDACS`, `Weather & AQI`). |
| [`MetricsHealthModal.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/MetricsHealthModal.tsx) | Logged-In | Displays real-time HTTP/DB probe health (`/api/system/health`) and Prometheus JVM/DB metrics (`/api/metrics`). |
| [`AlertCenterDrawer.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/AlertCenterDrawer.tsx) | Logged-In | Slide-over alert drawer with unread tracking, severity filtering, volume slider, mute toggle, and selector/preview for all 7 Web Audio alarm profiles. |
| [`PredictionSimulationModal.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/PredictionSimulationModal.tsx) | Staff / Admin | Controlled disaster drill injector and clear-sandbox control. |
| [`BroadcastModal.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/BroadcastModal.tsx) | Staff / Admin | CAP v1.2 bilingual alert broadcaster with GSM 03.38 (`93 chars`) and 4G/5G (`<360 chars`) live previews. |
| [`AuditLogModal.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/AuditLogModal.tsx) | Staff / Admin | Modal inspection view for recent audit log entries. |
| [`AuthModal.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/AuthModal.tsx) | Logged-In | Account switcher / sign-out dialog enforcing Admin role selection when switching to the Admin Login mode. |
| [`OfflineIndicator.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/OfflineIndicator.tsx) & [`DataProvenanceBadge.tsx`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/components/DataProvenanceBadge.tsx) | All | Connectivity + IndexedDB outbox queue indicator and live vs drill provenance badge. |

---

## 4. Client Services (`frontend/src/services/`)
- [`api.ts`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/services/api.ts): Typed `fetch` wrapper reading JWT Bearer token (`localStorage.getItem('aegisops_token')`) targeting `/api` (proxied to `http://localhost:4000` in Vite dev or `VITE_API_URL` in production).
- [`stompClient.ts`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/services/stompClient.ts): Real-time WebSocket/SockJS client connecting to `/ws-emergency`, subscribing to `/topic/alerts`, `/topic/requests`, `/topic/teams`, and `/topic/zones/{zoneId}`.
- [`soundAlertService.ts`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/services/soundAlertService.ts): Zero-asset Web Audio API synthesizer providing 7 profiles (`SIREN_NDMA`, `EAS_DUAL_TONE`, `CYCLONE_SWEEP`, `SEISMIC_PULSE`, `FLOOD_CHIME`, `DISPATCH_PING`, `ALL_CLEAR`) persisted in `localStorage` (`aegisops_audio_preferences`).
- [`offlineStorageService.ts`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/services/offlineStorageService.ts): IndexedDB (`aegisops_offline_db`) queue buffering `SUBMIT_REPORT`, `UPDATE_RESPONDER_STATUS`, and `LOG_FIELD_NOTE` when offline and auto-syncing upon `online` recovery.
