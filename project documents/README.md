# AegisOps Bharat — Project Documents Index

Central technical documentation suite covering frontend architecture, backend services & REST/WebSocket APIs, AI/NLP & photo forensics modules, database schema & ER diagram, system documentation, and testing verification.

## Documents in This Folder

| Document | Coverage |
| :--- | :--- |
| [`01_FRONTEND_ARCHITECTURE.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/project%20documents/01_FRONTEND_ARCHITECTURE.md) | React/TypeScript SPA architecture, Indian tricolor design tokens, responsive breakpoints, Login/Skip-Login/Citizen/Admin views, 21 UI components, Web Audio alert engine, STOMP client, and IndexedDB offline sync. |
| [`02_BACKEND_AND_API.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/project%20documents/02_BACKEND_AND_API.md) | Spring Boot 3.3.4 layered architecture, JWT + BCrypt security RBAC (`ADMIN`, `DISPATCHER`, `FIELD_RESPONDER`, `PUBLIC`), full REST API catalog, STOMP WebSocket topics, and external open-data adapters. |
| [`03_AI_MODULES.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/project%20documents/03_AI_MODULES.md) | Deterministic AI photo forensics (`MediaForensicsService`), multilingual Indic NLP triage (`MultilingualTriageService`), and heuristic SLA/priority scoring engine (`HeuristicPriorityScoringEngine`). |
| [`04_DATABASE_AND_ER_DIAGRAM.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/project%20documents/04_DATABASE_AND_ER_DIAGRAM.md) | 7-table SQL schema (`V1`–`V4` Flyway migrations), Mermaid ER diagram, JPA entity/foreign-key/index matrix, H2 local vs MySQL profiles, and runtime caches. |
| [`05_SYSTEM_DOCUMENTATION_SRS.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/project%20documents/05_SYSTEM_DOCUMENTATION_SRS.md) | Platform principles (zero-mock policy, progressive access), seeded test & command credentials, local toolchain setup, and runtime configuration. |
| [`06_TESTING_AND_VERIFICATION.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/project%20documents/06_TESTING_AND_VERIFICATION.md) | JUnit/SpringBootTest test suite (`mvn test`), frontend TypeScript/Vite build checks, RBAC/India API probes, and Playwright E2E responsive verification results. |

## Related Reference Docs
- [`docs/SRS.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/docs/SRS.md)
- [`docs/ER_DIAGRAM.md`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/docs/ER_DIAGRAM.md)
