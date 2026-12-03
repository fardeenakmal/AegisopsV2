-- =============================================================================
-- AegisOps Platform: Reference Administrative Zones, Accounts & Fleet Seed
-- Note: Zero mock incidents or synthetic alerts are seeded.
--       All incident requests and hazard alerts come from live APIs or user intake.
-- =============================================================================

INSERT INTO risk_zones (id, code, name, level, parent_zone_id, latitude, longitude, population, risk_score, current_risk_level, primary_hazard)
VALUES
    ('zone-ndma-in', 'NDMA-HQ', 'National Disaster Management Authority (NDMA)', 'NATIONAL', NULL, 28.6139000, 77.2090000, 1428627663, 0.00, 'LOW', 'MULTI_HAZARD'),
    ('zone-mh-mum', 'BMC-MUM-01', 'Brihanmumbai Municipal Corp (BMC) Disaster Cell', 'CITY', 'zone-ndma-in', 19.0760000, 72.8777000, 21000000, 0.00, 'LOW', 'FLOOD'),
    ('zone-dl-ncr', 'DDMA-DEL-02', 'Delhi Disaster Management Authority (DDMA)', 'CITY', 'zone-ndma-in', 28.6139000, 77.2090000, 33000000, 0.00, 'LOW', 'MULTI_HAZARD'),
    ('zone-ka-blr', 'BBMP-BLR-03', 'Bruhat Bengaluru Mahanagara Palike (BBMP) War Room', 'CITY', 'zone-ndma-in', 12.9716000, 77.5946000, 13600000, 0.00, 'LOW', 'FLOOD'),
    ('zone-tn-chn', 'GCC-CHN-04', 'Greater Chennai Corporation (GCC) Disaster Cell', 'CITY', 'zone-ndma-in', 13.0827000, 80.2707000, 11500000, 0.00, 'LOW', 'CYCLONE'),
    ('zone-od-bbs', 'OSDMA-OD-05', 'Odisha State Disaster Management Authority (OSDMA)', 'STATE', 'zone-ndma-in', 20.2961000, 85.8245000, 47000000, 0.00, 'LOW', 'CYCLONE'),
    ('zone-wb-kol', 'KMC-KOL-06', 'Kolkata Municipal Corporation (KMC) Emergency Cell', 'CITY', 'zone-ndma-in', 22.5726000, 88.3639000, 15000000, 0.00, 'LOW', 'FLOOD');

INSERT INTO users (id, username, email, password_hash, full_name, role, zone_id, organization, is_active)
VALUES
    ('usr-admin-01', 'admin', 'admin@ndma.gov.in', '$2a$12$vT8WpQ63rP59Z5x9t6u82uT60xV6aYm9oZqBw8X7v9kY2cO5mD6S6', 'NDMA Administrator', 'ADMIN', 'zone-ndma-in', 'National Disaster Management Authority', true),
    ('usr-disp-mum', 'dispatcher_mum', 'ops.mumbai@ndma.gov.in', '$2a$12$vT8WpQ63rP59Z5x9t6u82uT60xV6aYm9oZqBw8X7v9kY2cO5mD6S6', 'Mumbai EOC Dispatcher', 'DISPATCHER', 'zone-mh-mum', 'BMC Emergency Operations Center', true),
    ('usr-disp-del', 'dispatcher_del', 'ops.delhi@ndma.gov.in', '$2a$12$vT8WpQ63rP59Z5x9t6u82uT60xV6aYm9oZqBw8X7v9kY2cO5mD6S6', 'Delhi EOC Dispatcher', 'DISPATCHER', 'zone-dl-ncr', 'Delhi Disaster Management Cell', true),
    ('usr-resp-ndrf', 'responder_ndrf', '5bn.ndrf@gov.in', '$2a$12$vT8WpQ63rP59Z5x9t6u82uT60xV6aYm9oZqBw8X7v9kY2cO5mD6S6', 'NDRF Field Responder', 'FIELD_RESPONDER', 'zone-mh-mum', '5th Battalion NDRF', true);

INSERT INTO response_teams (id, call_sign, team_type, zone_id, status, latitude, longitude, base_station_name, crew_capacity, contact_radio)
VALUES
    ('team-ndrf-5bn', '5TH BN NDRF (QRT-ALPHA)', 'NDRF_BATTALION', 'zone-mh-mum', 'AVAILABLE', 19.0720000, 72.8680000, 'NDRF Regional Response Centre, Andheri East', 18, 'VHF 156.8MHz'),
    ('team-108-als', '108 ALS AMBULANCE (MUM-09)', 'AMBULANCE', 'zone-mh-mum', 'AVAILABLE', 19.0100000, 72.8450000, 'Parel Trauma Emergency Station, Mumbai', 3, 'EMS-CH-4'),
    ('team-mfb-tower', 'MUMBAI FIRE BRIGADE (UNIT-70M)', 'FIRE_TRUCK', 'zone-mh-mum', 'AVAILABLE', 19.0150000, 72.8350000, 'Byculla Fire Command HQ', 6, 'MFB-101'),
    ('team-boat-sdrf', 'SDRF FLOOD RESCUE (MAHA-04)', 'RESCUE_BOAT', 'zone-mh-mum', 'AVAILABLE', 19.0650000, 72.8850000, 'Mithi River Basin Outpost, Kurla', 4, 'SDRF-TAC-03'),
    ('team-ndrf-8bn', '8TH BN NDRF (DELHI NCR)', 'NDRF_BATTALION', 'zone-dl-ncr', 'AVAILABLE', 28.6500000, 77.3400000, 'NDRF Base, Ghaziabad / Delhi Border', 22, 'NDRF-NCR-01'),
    ('team-dfs-foam', 'DELHI FIRE SERVICE (FOAM TENDER)', 'FIRE_TRUCK', 'zone-dl-ncr', 'AVAILABLE', 28.6300000, 77.2200000, 'Connaught Circus Fire Station, Delhi', 5, 'DFS-101');
