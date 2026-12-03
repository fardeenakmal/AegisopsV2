# AegisOps Bharat — Database Entity-Relationship (ER) Diagram

**Schema Source of Truth:**
- Flyway DDL Migrations: [`V1__initial_schema.sql`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/db/migration/V1__initial_schema.sql), [`V3__add_media_and_verification.sql`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/db/migration/V3__add_media_and_verification.sql), [`V4__add_reporter_identity.sql`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/db/migration/V4__add_reporter_identity.sql)
- Seed Reference Data: [`V2__seed_authoritative_india_data.sql`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/db/migration/V2__seed_authoritative_india_data.sql)
- JPA Entities (`com.aegisops.platform.entity`):
  `RiskZoneEntity`, `UserEntity`, `EmergencyRequestEntity`, `ResponseTeamEntity`, `AssignmentEntity`, `AlertEntity`, `AuditLogEntity`

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    risk_zones {
        varchar id PK "VARCHAR(64)"
        varchar code UK "VARCHAR(32)"
        varchar name "VARCHAR(255)"
        varchar level "NATIONAL | STATE | METRO | DISTRICT"
        varchar parent_zone_id FK "Self-ref -> risk_zones.id (SET NULL)"
        decimal latitude "DECIMAL(10,7)"
        decimal longitude "DECIMAL(10,7)"
        bigint population
        decimal risk_score "DECIMAL(5,2)"
        varchar current_risk_level "LOW | MEDIUM | HIGH | CRITICAL"
        varchar primary_hazard "VARCHAR(64)"
        longtext boundary_geojson
        timestamp created_at
        timestamp updated_at
    }

    users {
        varchar id PK "VARCHAR(64)"
        varchar username UK "VARCHAR(128)"
        varchar email UK "VARCHAR(255)"
        varchar password_hash "BCrypt(12)"
        varchar full_name "VARCHAR(255)"
        varchar role "ADMIN | DISPATCHER | FIELD_RESPONDER | PUBLIC"
        varchar zone_id FK "-> risk_zones.id (SET NULL)"
        varchar phone_number "VARCHAR(32)"
        varchar organization "VARCHAR(255)"
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    emergency_requests {
        varchar id PK "VARCHAR(64)"
        varchar tracking_code UK "VARCHAR(32)"
        varchar title "VARCHAR(255)"
        text description
        varchar incident_type "VARCHAR(64)"
        decimal priority_score "DECIMAL(5,2)"
        varchar priority_level "LOW | MEDIUM | HIGH | CRITICAL"
        varchar category "VARCHAR(32)"
        varchar status "REPORTED | DISPATCHED | RESOLVED | ..."
        varchar zone_id FK "-> risk_zones.id (RESTRICT)"
        decimal latitude "DECIMAL(10,7)"
        decimal longitude "DECIMAL(10,7)"
        text address
        varchar reporter_name "VARCHAR(128)"
        varchar reporter_contact "VARCHAR(64)"
        varchar reporter_user_id "Logical FK -> users.id (when logged in)"
        varchar reporter_username "VARCHAR(128)"
        varchar reporter_email "VARCHAR(255)"
        int estimated_casualties
        int estimated_trapped
        boolean is_life_threatening
        varchar detected_language "VARCHAR(16)"
        int sla_target_minutes
        timestamp sla_deadline
        timestamp reported_at
        timestamp resolved_at
        boolean manual_override
        text override_reason
        varchar overridden_by "VARCHAR(128)"
        int report_count
        json needs_summary
        longtext media_urls "JSON array of uploaded photos/URLs"
        longtext video_urls "JSON array of submitted video URLs"
        varchar verification_status "PENDING_REVIEW | GENUINE | FAKE | NEEDS_INFO"
        varchar verified_by "VARCHAR(128)"
        timestamp verified_at
        text verification_notes
        longtext media_forensics_json "AI & EXIF forensics analysis results"
        timestamp created_at
        timestamp updated_at
    }

    response_teams {
        varchar id PK "VARCHAR(64)"
        varchar call_sign UK "VARCHAR(128)"
        varchar team_type "NDRF_BATTALION | AMBULANCE | FIRE_TRUCK | RESCUE_BOAT"
        varchar zone_id FK "-> risk_zones.id (RESTRICT)"
        varchar status "AVAILABLE | DISPATCHED | EN_ROUTE | ON_SCENE"
        decimal latitude "DECIMAL(10,7)"
        decimal longitude "DECIMAL(10,7)"
        varchar base_station_name "VARCHAR(255)"
        int crew_capacity
        json equipment_specs
        varchar contact_radio "VARCHAR(64)"
        timestamp last_ping_at
        timestamp created_at
        timestamp updated_at
    }

    assignments {
        varchar id PK "VARCHAR(64)"
        varchar request_id FK "-> emergency_requests.id (RESTRICT)"
        varchar team_id FK "-> response_teams.id (RESTRICT)"
        varchar assigned_by_user_id FK "-> users.id (SET NULL)"
        varchar status "ASSIGNED | EN_ROUTE | ON_SCENE | RESOLVED"
        text task_brief
        int estimated_arrival_minutes
        decimal route_distance_meters "DECIMAL(10,2)"
        longtext route_geometry_geojson
        timestamp assigned_at
        timestamp en_route_at
        timestamp on_scene_at
        timestamp resolved_at
        text responder_notes
        timestamp created_at
        timestamp updated_at
    }

    alerts {
        varchar id PK "VARCHAR(64)"
        varchar zone_id FK "-> risk_zones.id (CASCADE)"
        varchar risk_type "VARCHAR(64)"
        varchar severity "LOW | MODERATE | HIGH | SEVERE | CRITICAL | EXTREME"
        decimal risk_score "DECIMAL(5,2)"
        varchar title "VARCHAR(255)"
        text summary
        varchar source_feed "USGS | NASA_EONET | GDACS | NDMA_CAP | ..."
        boolean is_live
        varchar data_disclaimer "VARCHAR(255)"
        json recommended_actions
        json recommended_prepositioning
        timestamp valid_from
        timestamp valid_to
        boolean is_active
        timestamp created_at
    }

    audit_logs {
        varchar id PK "VARCHAR(64)"
        varchar entity_type "EMERGENCY_REQUEST | ALERT | RESPONSE_TEAM | ..."
        varchar entity_id "Logical FK to audited entity.id"
        varchar action "VARCHAR(64)"
        varchar actor_id "Logical FK to users.id or system actor"
        varchar actor_name "VARCHAR(128)"
        json previous_value
        json new_value
        text override_reason
        timestamp created_at
    }

    risk_zones ||--o{ risk_zones : "parent_zone_id (hierarchical zone tree)"
    risk_zones ||--o{ users : "zone_id (jurisdiction scope)"
    risk_zones ||--o{ emergency_requests : "zone_id (incident location zone)"
    risk_zones ||--o{ response_teams : "zone_id (home command zone)"
    risk_zones ||--o{ alerts : "zone_id (hazard target zone)"
    emergency_requests ||--o{ assignments : "request_id (dispatched units)"
    response_teams ||--o{ assignments : "team_id (unit mission history)"
    users ||--o{ assignments : "assigned_by_user_id (dispatching operator)"
    emergency_requests |o..o{ audit_logs : "entity_id (polymorphic audit trail)"
    alerts |o..o{ audit_logs : "entity_id (polymorphic audit trail)"
```

---

## 2. Relational Table Summary & Foreign Key Matrix

| Table | Entity Class | Primary Key | Foreign Keys & Delete Rules | Key Indexes |
| :--- | :--- | :--- | :--- | :--- |
| `risk_zones` | `RiskZoneEntity` | `id` (`VARCHAR(64)`) | `parent_zone_id` -> `risk_zones.id` (`ON DELETE SET NULL`) | `code` (UK), `idx_risk_zones_level`, `idx_risk_zones_parent`, `idx_risk_zones_coords` |
| `users` | `UserEntity` | `id` (`VARCHAR(64)`) | `zone_id` -> `risk_zones.id` (`ON DELETE SET NULL`) | `username` (UK), `email` (UK), `idx_users_role`, `idx_users_zone` |
| `emergency_requests` | `EmergencyRequestEntity` | `id` (`VARCHAR(64)`) | `zone_id` -> `risk_zones.id` (`ON DELETE RESTRICT`) | `tracking_code` (UK), `idx_emergency_requests_status`, `idx_emergency_requests_priority`, `idx_emergency_requests_zone`, `idx_emergency_requests_coords` |
| `response_teams` | `ResponseTeamEntity` | `id` (`VARCHAR(64)`) | `zone_id` -> `risk_zones.id` (`ON DELETE RESTRICT`) | `call_sign` (UK), `idx_response_teams_status`, `idx_response_teams_type`, `idx_response_teams_zone` |
| `assignments` | `AssignmentEntity` | `id` (`VARCHAR(64)`) | `request_id` -> `emergency_requests.id` (`RESTRICT`), `team_id` -> `response_teams.id` (`RESTRICT`), `assigned_by_user_id` -> `users.id` (`SET NULL`) | `idx_assignments_request`, `idx_assignments_team`, `idx_assignments_status` |
| `alerts` | `AlertEntity` | `id` (`VARCHAR(64)`) | `zone_id` -> `risk_zones.id` (`ON DELETE CASCADE`) | `idx_alerts_zone`, `idx_alerts_active_severity` |
| `audit_logs` | `AuditLogEntity` | `id` (`VARCHAR(64)`) | Polymorphic reference (`entity_type`, `entity_id`) without DB FK constraint | `idx_audit_logs_entity`, `idx_audit_logs_created` |

---

## 3. Storage Engines & Ephemeral Runtime Data

- **Persistent Relational Layer**:
  - **Local profile (`application-local.yml`)**: H2 file-backed database (`jdbc:h2:file:./data/emergency_db;MODE=MySQL;DATABASE_TO_LOWER=TRUE`) managed by Hibernate (`ddl-auto: update`).
  - **Production / MySQL mode**: MySQL 8+ (`InnoDB`, `utf8mb4_unicode_ci`) versioned by Flyway (`V1__initial_schema.sql`, `V2__seed_authoritative_india_data.sql`).
- **Live External Telemetry Cache (Non-DB)**:
  - OpenStreetMap medical facilities (`EmergencyFacility` via `OverpassOsmAdapter` / `HospitalCapacityService`) are fetched live per sector with real tagged capacity (`0` if untagged in OSM) and maintained in an in-memory map for capacity intake/discharge and MCI surge updates.
  - Cross-jurisdiction mutual-aid requests (`CrossJurisdictionService`) are maintained in an in-memory store for state/central request creation, approval, and rejection during the active runtime.
