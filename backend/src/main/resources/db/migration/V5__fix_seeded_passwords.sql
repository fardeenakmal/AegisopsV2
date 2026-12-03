-- =============================================================================
-- AegisOps Platform: Replace V2 placeholder password hashes with real BCrypt(12)
-- Plaintext reference password for default test accounts: Password@123
-- =============================================================================

UPDATE users
SET password_hash = '$2a$12$1A7pXiPcFsqVqASxbHG.AedIsSXrk/DzdZSw2qOTfvb3wRJalxy9m'
WHERE password_hash = '$2a$12$vT8WpQ63rP59Z5x9t6u82uT60xV6aYm9oZqBw8X7v9kY2cO5mD6S6';

INSERT IGNORE INTO users (id, username, email, password_hash, full_name, role, zone_id, phone_number, organization, is_active)
VALUES
    ('usr-citizen-01', 'citizen', 'citizen@aegisops.in', '$2a$12$1A7pXiPcFsqVqASxbHG.AedIsSXrk/DzdZSw2qOTfvb3wRJalxy9m', 'Citizen Test Account', 'PUBLIC', 'zone-mh-mum', '+91-98000-12345', 'Public Citizen', true);
