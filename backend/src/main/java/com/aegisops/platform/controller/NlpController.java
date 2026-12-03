package com.aegisops.platform.controller;

import com.aegisops.platform.adapter.GeocodedLocation;
import com.aegisops.platform.adapter.GeocodingAdapter;
import com.aegisops.platform.service.MultilingualTriageService;
import com.aegisops.platform.service.PriorityScoringEngine;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/nlp")
public class NlpController {

    private final MultilingualTriageService triageService;
    private final PriorityScoringEngine priorityScoringEngine;
    private final GeocodingAdapter geocodingAdapter;

    public record NlpTranscribeRequest(
            String audioBase64,
            String languageCode,
            String text,
            Double latitude,
            Double longitude
    ) {}

    public NlpController(
            MultilingualTriageService triageService,
            PriorityScoringEngine priorityScoringEngine,
            GeocodingAdapter geocodingAdapter) {
        this.triageService = triageService;
        this.priorityScoringEngine = priorityScoringEngine;
        this.geocodingAdapter = geocodingAdapter;
    }

    @PostMapping("/transcribe")
    public ResponseEntity<?> transcribeAndTriage(@RequestBody NlpTranscribeRequest req) {
        String effectiveText = req.text();
        if (effectiveText == null || effectiveText.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Speech transcript text is required. Ensure browser speech recognition captured audio."
            ));
        }

        MultilingualTriageService.TriageResult triage = triageService.processText(effectiveText);

        PriorityScoringEngine.ScoringResult scoring = priorityScoringEngine.evaluatePriority(
                triage.incidentType(),
                triage.category(),
                1,
                triage.estimatedCasualties(),
                triage.estimatedTrapped(),
                triage.isLifeThreatening()
        );

        String englishTranslation = triageService.translateToEnglish(effectiveText, triage.detectedLanguage(), triage);

        String geocodedArea = null;
        if (req.latitude() != null && req.longitude() != null) {
            try {
                GeocodedLocation loc = geocodingAdapter.reverseGeocode(req.latitude(), req.longitude()).data();
                if (loc != null) geocodedArea = loc.displayName();
            } catch (Exception ignored) {}
        }

        Map<String, Object> nlpTriageMap = Map.of(
                "category", triage.category().name(),
                "incidentType", triage.incidentType(),
                "estimatedCasualties", triage.estimatedCasualties(),
                "estimatedTrapped", triage.estimatedTrapped(),
                "isLifeThreatening", triage.isLifeThreatening(),
                "priorityLevel", scoring.priorityLevel().name(),
                "priorityScore", scoring.priorityScore().doubleValue(),
                "slaTargetMinutes", scoring.slaTargetMinutes(),
                "scoringRationale", scoring.scoringRationale()
        );

        return ResponseEntity.ok(Map.of(
                "transcript", triage.normalizedText(),
                "rawInput", effectiveText,
                "englishTranslation", englishTranslation,
                "detectedLanguage", triage.detectedLanguage(),
                "reportedArea", geocodedArea != null ? geocodedArea : "",
                "nlpTriage", nlpTriageMap
        ));
    }
}
