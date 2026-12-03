-- =============================================================================
-- AegisOps Platform: Citizen Media Evidence & Admin Verification Columns
-- =============================================================================

ALTER TABLE emergency_requests
    ADD COLUMN IF NOT EXISTS media_urls LONGTEXT,
    ADD COLUMN IF NOT EXISTS video_urls LONGTEXT,
    ADD COLUMN IF NOT EXISTS verification_status VARCHAR(32) DEFAULT 'PENDING_REVIEW',
    ADD COLUMN IF NOT EXISTS verified_by VARCHAR(128),
    ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP NULL,
    ADD COLUMN IF NOT EXISTS verification_notes TEXT,
    ADD COLUMN IF NOT EXISTS media_forensics_json LONGTEXT;
