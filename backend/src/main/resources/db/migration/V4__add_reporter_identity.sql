-- =============================================================================
-- AegisOps Platform: Authenticated Reporter Identity Metadata
-- =============================================================================

ALTER TABLE emergency_requests
    ADD COLUMN IF NOT EXISTS reporter_user_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS reporter_username VARCHAR(128),
    ADD COLUMN IF NOT EXISTS reporter_email VARCHAR(255);
