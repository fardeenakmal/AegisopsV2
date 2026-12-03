package com.aegisops.platform.config;

import com.aegisops.platform.entity.ResponseTeamEntity;
import com.aegisops.platform.entity.RiskZoneEntity;
import com.aegisops.platform.entity.UserEntity;
import com.aegisops.platform.enums.TeamStatus;
import com.aegisops.platform.enums.TeamType;
import com.aegisops.platform.enums.UserRole;
import com.aegisops.platform.repository.ResponseTeamRepository;
import com.aegisops.platform.repository.RiskZoneRepository;
import com.aegisops.platform.repository.UserRepository;
import com.aegisops.platform.service.RiskZoneService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final RiskZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final ResponseTeamRepository teamRepository;
    private final PasswordEncoder passwordEncoder;
    private final RiskZoneService riskZoneService;

    public DataInitializer(
            RiskZoneRepository zoneRepository,
            UserRepository userRepository,
            ResponseTeamRepository teamRepository,
            PasswordEncoder passwordEncoder,
            RiskZoneService riskZoneService) {
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.passwordEncoder = passwordEncoder;
        this.riskZoneService = riskZoneService;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (zoneRepository.count() == 0) {
            log.info("Initializing Indian administrative sectors, command accounts, and standby fleet units...");

            // 1. Administrative Risk Zones (legitimate jurisdictions; risk scores start at 0 until live feeds/incidents arrive)
            RiskZoneEntity ndma = new RiskZoneEntity("zone-ndma-in", "NDMA-HQ", "National Disaster Management Authority (NDMA)", "NATIONAL", BigDecimal.valueOf(28.6139), BigDecimal.valueOf(77.2090));
            ndma.setPopulation(1428627663L);
            ndma.setRiskScore(BigDecimal.ZERO);
            ndma.setCurrentRiskLevel("LOW");
            ndma.setPrimaryHazard("MULTI_HAZARD");

            RiskZoneEntity mum = new RiskZoneEntity("zone-mh-mum", "BMC-MUM-01", "Brihanmumbai Municipal Corp (BMC) Disaster Cell", "CITY", BigDecimal.valueOf(19.0760), BigDecimal.valueOf(72.8777));
            mum.setParentZoneId("zone-ndma-in");
            mum.setPopulation(21000000L);
            mum.setRiskScore(BigDecimal.ZERO);
            mum.setCurrentRiskLevel("LOW");
            mum.setPrimaryHazard("FLOOD");

            RiskZoneEntity del = new RiskZoneEntity("zone-dl-ncr", "DDMA-DEL-02", "Delhi Disaster Management Authority (DDMA)", "CITY", BigDecimal.valueOf(28.6139), BigDecimal.valueOf(77.2090));
            del.setParentZoneId("zone-ndma-in");
            del.setPopulation(33000000L);
            del.setRiskScore(BigDecimal.ZERO);
            del.setCurrentRiskLevel("LOW");
            del.setPrimaryHazard("MULTI_HAZARD");

            RiskZoneEntity blr = new RiskZoneEntity("zone-ka-blr", "BBMP-BLR-03", "Bruhat Bengaluru Mahanagara Palike (BBMP) War Room", "CITY", BigDecimal.valueOf(12.9716), BigDecimal.valueOf(77.5946));
            blr.setParentZoneId("zone-ndma-in");
            blr.setPopulation(13600000L);
            blr.setRiskScore(BigDecimal.ZERO);
            blr.setCurrentRiskLevel("LOW");
            blr.setPrimaryHazard("FLOOD");

            RiskZoneEntity chn = new RiskZoneEntity("zone-tn-chn", "GCC-CHN-04", "Greater Chennai Corporation (GCC) Disaster Cell", "CITY", BigDecimal.valueOf(13.0827), BigDecimal.valueOf(80.2707));
            chn.setParentZoneId("zone-ndma-in");
            chn.setPopulation(11500000L);
            chn.setRiskScore(BigDecimal.ZERO);
            chn.setCurrentRiskLevel("LOW");
            chn.setPrimaryHazard("CYCLONE");

            RiskZoneEntity bbs = new RiskZoneEntity("zone-od-bbs", "OSDMA-OD-05", "Odisha State Disaster Management Authority (OSDMA)", "STATE", BigDecimal.valueOf(20.2961), BigDecimal.valueOf(85.8245));
            bbs.setParentZoneId("zone-ndma-in");
            bbs.setPopulation(47000000L);
            bbs.setRiskScore(BigDecimal.ZERO);
            bbs.setCurrentRiskLevel("LOW");
            bbs.setPrimaryHazard("CYCLONE");

            RiskZoneEntity kol = new RiskZoneEntity("zone-wb-kol", "KMC-KOL-06", "Kolkata Municipal Corporation (KMC) Emergency Cell", "CITY", BigDecimal.valueOf(22.5726), BigDecimal.valueOf(88.3639));
            kol.setParentZoneId("zone-ndma-in");
            kol.setPopulation(15000000L);
            kol.setRiskScore(BigDecimal.ZERO);
            kol.setCurrentRiskLevel("LOW");
            kol.setPrimaryHazard("FLOOD");

            zoneRepository.saveAll(List.of(ndma, mum, del, blr, chn, bbs, kol));

            // 2. Role-Based Operator Accounts
            String encodedPassword = passwordEncoder.encode("Password@123");

            UserEntity admin = new UserEntity();
            admin.setId("usr-admin-01");
            admin.setUsername("admin");
            admin.setEmail("admin@ndma.gov.in");
            admin.setPasswordHash(encodedPassword);
            admin.setFullName("NDMA Administrator");
            admin.setRole(UserRole.ADMIN);
            admin.setZoneId("zone-ndma-in");
            admin.setOrganization("National Disaster Management Authority");
            admin.setIsActive(true);

            UserEntity dispMum = new UserEntity();
            dispMum.setId("usr-disp-mum");
            dispMum.setUsername("dispatcher_mum");
            dispMum.setEmail("ops.mumbai@ndma.gov.in");
            dispMum.setPasswordHash(encodedPassword);
            dispMum.setFullName("Mumbai EOC Dispatcher");
            dispMum.setRole(UserRole.DISPATCHER);
            dispMum.setZoneId("zone-mh-mum");
            dispMum.setOrganization("BMC Emergency Operations Center");
            dispMum.setIsActive(true);

            UserEntity dispDel = new UserEntity();
            dispDel.setId("usr-disp-del");
            dispDel.setUsername("dispatcher_del");
            dispDel.setEmail("ops.delhi@ndma.gov.in");
            dispDel.setPasswordHash(encodedPassword);
            dispDel.setFullName("Delhi EOC Dispatcher");
            dispDel.setRole(UserRole.DISPATCHER);
            dispDel.setZoneId("zone-dl-ncr");
            dispDel.setOrganization("Delhi Disaster Management Cell");
            dispDel.setIsActive(true);

            UserEntity respNdrf = new UserEntity();
            respNdrf.setId("usr-resp-ndrf");
            respNdrf.setUsername("responder_ndrf");
            respNdrf.setEmail("5bn.ndrf@gov.in");
            respNdrf.setPasswordHash(encodedPassword);
            respNdrf.setFullName("NDRF Field Responder");
            respNdrf.setRole(UserRole.FIELD_RESPONDER);
            respNdrf.setZoneId("zone-mh-mum");
            respNdrf.setOrganization("5th Battalion NDRF");
            respNdrf.setIsActive(true);

            userRepository.saveAll(List.of(admin, dispMum, dispDel, respNdrf));

            // 3. Standby Response Fleet Units
            ResponseTeamEntity team1 = new ResponseTeamEntity();
            team1.setId("team-ndrf-5bn");
            team1.setCallSign("5TH BN NDRF (QRT-ALPHA)");
            team1.setTeamType(TeamType.NDRF_BATTALION);
            team1.setZoneId("zone-mh-mum");
            team1.setStatus(TeamStatus.AVAILABLE);
            team1.setLatitude(BigDecimal.valueOf(19.0720));
            team1.setLongitude(BigDecimal.valueOf(72.8680));
            team1.setBaseStationName("NDRF Regional Response Centre, Andheri East");
            team1.setCrewCapacity(18);
            team1.setContactRadio("VHF 156.8MHz");

            ResponseTeamEntity team2 = new ResponseTeamEntity();
            team2.setId("team-108-als");
            team2.setCallSign("108 ALS AMBULANCE (MUM-09)");
            team2.setTeamType(TeamType.AMBULANCE);
            team2.setZoneId("zone-mh-mum");
            team2.setStatus(TeamStatus.AVAILABLE);
            team2.setLatitude(BigDecimal.valueOf(19.0100));
            team2.setLongitude(BigDecimal.valueOf(72.8450));
            team2.setBaseStationName("Parel Trauma Emergency Station, Mumbai");
            team2.setCrewCapacity(3);
            team2.setContactRadio("EMS-CH-4");

            ResponseTeamEntity team3 = new ResponseTeamEntity();
            team3.setId("team-mfb-tower");
            team3.setCallSign("MUMBAI FIRE BRIGADE (UNIT-70M)");
            team3.setTeamType(TeamType.FIRE_TRUCK);
            team3.setZoneId("zone-mh-mum");
            team3.setStatus(TeamStatus.AVAILABLE);
            team3.setLatitude(BigDecimal.valueOf(19.0150));
            team3.setLongitude(BigDecimal.valueOf(72.8350));
            team3.setBaseStationName("Byculla Fire Command HQ");
            team3.setCrewCapacity(6);
            team3.setContactRadio("MFB-101");

            ResponseTeamEntity team4 = new ResponseTeamEntity();
            team4.setId("team-boat-sdrf");
            team4.setCallSign("SDRF FLOOD RESCUE (MAHA-04)");
            team4.setTeamType(TeamType.RESCUE_BOAT);
            team4.setZoneId("zone-mh-mum");
            team4.setStatus(TeamStatus.AVAILABLE);
            team4.setLatitude(BigDecimal.valueOf(19.0650));
            team4.setLongitude(BigDecimal.valueOf(72.8850));
            team4.setBaseStationName("Mithi River Basin Outpost, Kurla");
            team4.setCrewCapacity(4);
            team4.setContactRadio("SDRF-TAC-03");

            ResponseTeamEntity team5 = new ResponseTeamEntity();
            team5.setId("team-ndrf-8bn");
            team5.setCallSign("8TH BN NDRF (DELHI NCR)");
            team5.setTeamType(TeamType.NDRF_BATTALION);
            team5.setZoneId("zone-dl-ncr");
            team5.setStatus(TeamStatus.AVAILABLE);
            team5.setLatitude(BigDecimal.valueOf(28.6500));
            team5.setLongitude(BigDecimal.valueOf(77.3400));
            team5.setBaseStationName("NDRF Base, Ghaziabad / Delhi Border");
            team5.setCrewCapacity(22);
            team5.setContactRadio("NDRF-NCR-01");

            ResponseTeamEntity team6 = new ResponseTeamEntity();
            team6.setId("team-dfs-foam");
            team6.setCallSign("DELHI FIRE SERVICE (FOAM TENDER)");
            team6.setTeamType(TeamType.FIRE_TRUCK);
            team6.setZoneId("zone-dl-ncr");
            team6.setStatus(TeamStatus.AVAILABLE);
            team6.setLatitude(BigDecimal.valueOf(28.6300));
            team6.setLongitude(BigDecimal.valueOf(77.2200));
            team6.setBaseStationName("Connaught Circus Fire Station, Delhi");
            team6.setCrewCapacity(5);
            team6.setContactRadio("DFS-101");

            teamRepository.saveAll(List.of(team1, team2, team3, team4, team5, team6));
            log.info("Reference zones, accounts, and fleet units initialized (0 mock incidents/alerts).");
        }

        // Ensure default Citizen test account exists
        if (userRepository.findByUsername("citizen").isEmpty()) {
            UserEntity citizen = new UserEntity();
            citizen.setId("usr-citizen-01");
            citizen.setUsername("citizen");
            citizen.setEmail("citizen@aegisops.in");
            citizen.setPasswordHash(passwordEncoder.encode("Password@123"));
            citizen.setFullName("Citizen Test Account");
            citizen.setRole(UserRole.PUBLIC);
            citizen.setZoneId("zone-mh-mum");
            citizen.setPhoneNumber("+91-98000-12345");
            citizen.setOrganization("Public Citizen");
            citizen.setIsActive(true);
            userRepository.save(citizen);
        }

        // Sync live external disaster feeds (USGS, NASA EONET, GDACS, NDMA Sachet)
        try {
            Map<String, Object> syncStats = riskZoneService.syncExternalFeeds();
            log.info("Initial live external feed synchronization complete: {}", syncStats);
        } catch (Exception ex) {
            log.warn("Initial external feed sync deferred (APIs unreachable at startup): {}", ex.getMessage());
        }
    }
}
