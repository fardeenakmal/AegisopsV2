-- =============================================================================
-- AegisOps Platform: Align alerts.title and alerts.data_disclaimer with AlertEntity (VARCHAR(1000))
-- =============================================================================

ALTER TABLE alerts MODIFY COLUMN title VARCHAR(1000) NOT NULL;
ALTER TABLE alerts MODIFY COLUMN data_disclaimer VARCHAR(1000);
