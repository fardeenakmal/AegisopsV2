package com.aegisops.platform;

import com.aegisops.platform.dto.EmergencyRequestInput;
import com.aegisops.platform.entity.EmergencyRequestEntity;
import com.aegisops.platform.enums.PriorityLevel;
import com.aegisops.platform.enums.RequestCategory;
import com.aegisops.platform.enums.RequestStatus;
import com.aegisops.platform.enums.VerificationStatus;
import com.aegisops.platform.service.EmergencyRequestService;
import com.aegisops.platform.service.HeuristicPriorityScoringEngine;
import com.aegisops.platform.service.MediaForensicsService;
import com.aegisops.platform.service.MultilingualTriageService;
import com.aegisops.platform.service.PriorityScoringEngine;
import com.aegisops.platform.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AegisOpsApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AuthService authService;

    @Autowired
    private HeuristicPriorityScoringEngine scoringEngine;

    @Autowired
    private MultilingualTriageService triageService;

    @Autowired
    private EmergencyRequestService requestService;

    @Autowired
    private MediaForensicsService mediaForensicsService;

    @Test
    void contextLoads() {
        assertNotNull(scoringEngine);
        assertNotNull(triageService);
        assertNotNull(requestService);
    }

    @Test
    void testPriorityScoring_LifeThreatening_StructuralCollapse() {
        PriorityScoringEngine.ScoringResult result = scoringEngine.evaluatePriority(
                "STRUCTURAL_COLLAPSE", RequestCategory.LIFE_THREATENING, 4, 3, 5, true
        );

        assertNotNull(result);
        assertEquals(PriorityLevel.CRITICAL, result.priorityLevel());
        assertEquals(RequestCategory.LIFE_THREATENING, result.category());
        assertTrue(result.priorityScore().doubleValue() >= 80.0, "Score should be >= 80 for trapped victims in collapse");
        assertEquals(10, result.slaTargetMinutes(), "Critical incidents must target 10-minute SLA");
    }

    @Test
    void testMultilingualTriage_HindiDevanagariWithTrappedVictims() {
        String hindiReport = "कुर्ला में भारी बारिश से ५ लोग पानी में फंसे हैं, जल्दी मदद भेजो!";
        MultilingualTriageService.TriageResult result = triageService.processText(hindiReport);

        assertEquals("hi", result.detectedLanguage());
        assertEquals("FLOOD", result.incidentType());
        assertTrue(result.estimatedTrapped() >= 5 || result.isLifeThreatening());
        assertEquals(RequestCategory.LIFE_THREATENING, result.category());
    }

    @Test
    void testEmergencyRequestIntakeWorkflow() {
        EmergencyRequestInput input = new EmergencyRequestInput(
                "Test High Rise Fire",
                "Fire on 4th floor with 2 people trapped",
                "Fire on 4th floor with 2 people trapped",
                BigDecimal.valueOf(28.6315),
                BigDecimal.valueOf(77.2195),
                "Connaught Place, New Delhi",
                "Rajesh Kumar",
                "+91-98111-22334",
                "zone-dl-ncr",
                "FIRE",
                RequestCategory.LIFE_THREATENING,
                0,
                2,
                true
        );

        EmergencyRequestEntity created = requestService.submitRequest(input);

        assertNotNull(created.getId());
        assertNotNull(created.getTrackingCode());
        assertEquals("FIRE", created.getIncidentType());
        assertTrue(created.getPriorityScore().doubleValue() >= 80.0);
        assertEquals(PriorityLevel.CRITICAL, created.getPriorityLevel());
        assertEquals(10, created.getSlaTargetMinutes());
    }

    @Test
    void testMediaForensicsAndAdminVerificationWorkflow() throws Exception {
        BufferedImage img = new BufferedImage(1024, 1024, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(img, "png", baos);
        // Append genuine Stable Diffusion tEXt signature bytes to test real metadata detection
        baos.write("tEXtparameters: flood disaster dramatic lighting Steps: 30, Sampler: Euler a, CFG scale: 7".getBytes(StandardCharsets.ISO_8859_1));
        String dataUri = "data:image/png;base64," + Base64.getEncoder().encodeToString(baos.toByteArray());

        Map<String, Object> report = mediaForensicsService.analyzeSingleImage(dataUri, "Test Suspect Photo");
        assertEquals("CONFIRMED_AI_METADATA", report.get("verdict"));
        assertTrue(((Number) report.get("aiProbabilityScore")).intValue() >= 80);

        EmergencyRequestInput input = new EmergencyRequestInput(
                "Suspect AI Flood Claim",
                "Water overflow near station",
                "Water overflow near station",
                BigDecimal.valueOf(19.076),
                BigDecimal.valueOf(72.8777),
                "Kurla Station",
                "Test Citizen",
                "+91-98000-11111",
                "zone-mh-mum",
                "FLOOD",
                RequestCategory.PROPERTY_DAMAGE,
                0,
                0,
                false,
                List.of(dataUri),
                List.of("https://example.com/incident-clip.mp4")
        );

        EmergencyRequestEntity created = requestService.submitRequest(input);
        assertEquals(1, created.getMediaUrls().size());
        assertEquals(1, created.getVideoUrls().size());
        assertEquals(VerificationStatus.PENDING_REVIEW, created.getVerificationStatus());
        assertFalse(created.getMediaForensics().isEmpty());

        EmergencyRequestEntity flagged = requestService.verifyIncident(
                created.getId(),
                VerificationStatus.FAKE,
                "Confirmed AI-generated Stable Diffusion image parameters.",
                null,
                null,
                "usr-admin-01",
                "NDMA Administrator"
        );
        assertEquals(VerificationStatus.FAKE, flagged.getVerificationStatus());
        assertEquals(RequestStatus.CANCELLED, flagged.getStatus());

        EmergencyRequestEntity completed = requestService.updateIncidentStatus(
                created.getId(),
                RequestStatus.RESOLVED,
                VerificationStatus.GENUINE,
                "Cleared debris and verified road reopened",
                PriorityLevel.MEDIUM,
                "usr-admin-01",
                "NDMA Administrator"
        );
        assertEquals(RequestStatus.RESOLVED, completed.getStatus());
        assertNotNull(completed.getResolvedAt());

        Map<String, Object> tracking = requestService.getDetailedTrackingReport(created.getTrackingCode()).orElseThrow();
        assertEquals("COMPLETED", tracking.get("stageKey"));
        assertEquals(100, tracking.get("progressPercent"));

        // Completed report must NOT appear in default active queue, while includeCompleted=true returns it
        assertTrue(requestService.getRequests(null, null, null, null).stream()
                .noneMatch(r -> r.getId().equals(created.getId())));
        assertTrue(requestService.getRequests(null, null, null, null, true).stream()
                .anyMatch(r -> r.getId().equals(created.getId())));

        // Verify RBAC: Citizen/Anonymous cannot view reports or delete; Admin can view & delete
        String citizenToken = String.valueOf(authService.login("citizen", "Password@123").get("token"));
        String adminToken = String.valueOf(authService.login("admin", "Password@123").get("token"));

        mockMvc.perform(get("/api/incidents")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/incidents").header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/incidents").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/admin/incidents/" + created.getId())
                        .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/admin/incidents/" + created.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        assertTrue(requestService.getRequestById(created.getId()).isEmpty());
    }
}

