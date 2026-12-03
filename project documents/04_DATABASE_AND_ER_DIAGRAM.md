# AegisOps Bharat — Database Architecture & ER Diagram

**Migrations:** [`V1__initial_schema.sql`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/db/migration/V1__initial_schema.sql) • [`V2__seed_authoritative_india_data.sql`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/db/migration/V2__seed_authoritative_india_data.sql) • [`V3__add_media_and_verification.sql`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/db/migration/V3__add_media_and_verification.sql) • [`V4__add_reporter_identity.sql`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/db/migration/V4__add_reporter_identity.sql)

---

## 1. Persistence Engines & Profiles
- **Local Development (`local` in [`application-local.yml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/application-local.yml))**:
  - Embedded file-backed H2 (`jdbc:h2:file:./data/emergency_db;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1`) with Hibernate `ddl-auto: update` and `flyway.enabled: false`.
  - Seeded by [`DataInitializer.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/config/DataInitializer.java) on startup (7 Indian risk zones initialized at `0.00`/`LOW`, 5 role accounts, 6 standby response teams, 0 synthetic incidents/alerts, plus live external feed sync).
- **Test Profile**: H2 in-memory database (`jdbc:h2:mem:emergency_test`).
- **Production MySQL Profile**: MySQL 8+ (`InnoDB`, `utf8mb4_unicode_ci`) versioned via Flyway (`V1`–`V4`).

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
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
        longtext boundary_geojson
        timestamp created_at
        timestamp updated_at
    }

    users {
        varchar id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        varchar full_name
        varchar role
        varchar zone_id FK
        varchar phone_number
        varchar organization
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    emergency_requests {
        varchar id PK
        varchar tracking_code UK
        varchar title
        text description
        varchar incident_type
        decimal priority_score
        varchar priority_level
        varchar category
        varchar status
        varchar zone_id FK
        decimal latitude
        decimal longitude
        text address
        varchar reporter_name
        varchar reporter_contact
        varchar reporter_user_id
        varchar reporter_username
        varchar reporter_email
        int estimated_casualties
        int estimated_trapped
        boolean is_life_threatening
        varchar detected_language
        int sla_target_minutes
        timestamp sla_deadline
        timestamp reported_at
        timestamp resolved_at
        boolean manual_override
        text override_reason
        varchar overridden_by
        int report_count
        json needs_summary
        longtext media_urls
        longtext video_urls
        varchar verification_status
        varchar verified_by
        timestamp verified_at
        text verification_notes
        longtext media_forensics_json
        timestamp created_at
        timestamp updated_at
    }

    response_teams {
        varchar id PK
        varchar call_sign UK
        varchar team_type
        varchar zone_id FK
        varchar status
        decimal latitude
        decimal longitude
        varchar base_station_name
        int crew_capacity
        json equipment_specs
        varchar contact_radio
        timestamp last_ping_at
        timestamp created_at
        timestamp updated_at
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
        varchar id PK
        varchar zone_id FK
        varchar risk_type
        varchar severity
        decimal risk_score
        varchar title
        text summary
        varchar source_feed
        boolean is_live
        varchar data_disclaimer
        json recommended_actions
        json recommended_prepositioning
        timestamp valid_from
        timestamp valid_to
        boolean is_active
        timestamp created_at
    }

    audit_logs {
        varchar id PK
        varchar entity_type
        varchar entity_id
        varchar action
        varchar actor_id
        varchar actor_name
        json previous_value
        json new_value
        text override_reason
        timestamp created_at
    }

    risk_zones ||--o{ risk_zones : "parent_zone_id"
    risk_zones ||--o{ users : "zone_id"
    risk_zones ||--o{ emergency_requests : "zone_id"
    risk_zones ||--o{ response_teams : "zone_id"
    risk_zones ||--o{ alerts : "zone_id"
    emergency_requests ||--o{ assignments : "request_id"
    response_teams ||--o{ assignments : "team_id"
    users ||--o{ assignments : "assigned_by_user_id"
    emergency_requests |o..o{ audit_logs : "entity_id"
    alerts |o..o{ audit_logs : "entity_id"
```

---

## 3. Schema & Foreign Key Reference

| Table | JPA Entity | Repository | Foreign Keys & Delete Behavior | Key Indexes |
| :--- | :--- | :--- | :--- | :--- |
| `risk_zones` | `RiskZoneEntity` | `RiskZoneRepository` | `parent_zone_id` → `risk_zones.id` (`SET NULL`) | `code` (UK), `idx_risk_zones_level`, `idx_risk_zones_parent`, `idx_risk_zones_coords` |
| `users` | `UserEntity` | `UserRepository` | `zone_id` → `risk_zones.id` (`SET NULL`) | `username` (UK), `email` (UK), `idx_users_role`, `idx_users_zone` |
| `emergency_requests` | `EmergencyRequestEntity` | `EmergencyRequestRepository` | `zone_id` → `risk_zones.id` (`RESTRICT`) | `tracking_code` (UK), `idx_emergency_requests_status`, `idx_emergency_requests_priority`, `idx_emergency_requests_zone`, `idx_emergency_requests_coords` |
| `response_teams` | `ResponseTeamEntity` | `ResponseTeamRepository` | `zone_id` → `risk_zones.id` (`RESTRICT`) | `call_sign` (UK), `idx_response_teams_status`, `idx_response_teams_type`, `idx_response_teams_zone` |
| `assignments` | `AssignmentEntity` | `AssignmentRepository` | `request_id` → `emergency_requests.id` (`RESTRICT`), `team_id` → `response_teams.id` (`RESTRICT`), `assigned_by_user_id` → `users.id` (`SET NULL`) | `idx_assignments_request`, `idx_assignments_team`, `idx_assignments_status` |
| `alerts` | `AlertEntity` | `AlertRepository` | `zone_id` → `risk_zones.id` (`CASCADE`) | `idx_alerts_zone`, `idx_alerts_active_severity` |
| `audit_logs` | `AuditLogEntity` | `AuditLogRepository` | Logical polymorphic reference (`entity_type`, `entity_id`) | `idx_audit_logs_entity`, `idx_audit_logs_created` |

---

## 4. Enumerations & Runtime Caches
- **Enums (`com.aegisops.platform.enums`)**:
  `UserRole`, `RequestStatus` (`REPORTED`, `TRIAGED`, `ASSIGNED`, `ON_SCENE`, `RESOLVED`, `CANCELLED`), `VerificationStatus` (`PENDING_REVIEW`, `GENUINE`, `FAKE`, `NEEDS_INFO`), `PriorityLevel`, `RequestCategory`, `TeamType`, `TeamStatus`, `AssignmentStatus`, `RiskType`, `SeverityLevel`, `FeedSource`.
- **In-Memory Runtime Stores (Non-SQL)**:
  - OSM hospitals cached dynamically by sector in [`HospitalCapacityService.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/service/HospitalCapacityService.java) (untagged OSM capacity remains `0`).
  - Cross-jurisdiction mutual-aid state queue stored in-memory in [`CrossJurisdictionService.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/service/CrossJurisdictionService.java).
