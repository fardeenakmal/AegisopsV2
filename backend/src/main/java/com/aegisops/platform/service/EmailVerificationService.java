package com.aegisops.platform.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

@Service
public class EmailVerificationService {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final Duration CACHE_TTL = Duration.ofMinutes(10);

    private static final Set<String> LOCAL_DISPOSABLE_BLOCKLIST = Set.of(
            "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com",
            "temp-mail.org", "yopmail.com", "throwawaymail.com", "trashmail.com",
            "sharklasers.com", "getnada.com", "dispostable.com", "fakeinbox.com"
    );

    private static final Map<String, String> TYPO_SUGGESTIONS = Map.of(
            "gmial.com", "gmail.com",
            "gamil.com", "gmail.com",
            "gnail.com", "gmail.com",
            "gmail.con", "gmail.com",
            "yaho.com", "yahoo.com",
            "yahooo.com", "yahoo.com",
            "hotmal.com", "hotmail.com",
            "outlok.com", "outlook.com"
    );

    public record VerificationResult(
            boolean valid,
            String email,
            String domain,
            boolean formatValid,
            boolean disposable,
            boolean mxValid,
            String provider,
            String didYouMean,
            String message
    ) {}

    private record CachedEntry(VerificationResult result, Instant expiresAt) {}

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();
    private final Map<String, CachedEntry> cache = new ConcurrentHashMap<>();

    public VerificationResult verify(String rawEmail) {
        String cleanEmail = rawEmail != null ? rawEmail.trim().toLowerCase() : "";
        if (cleanEmail.isEmpty() || !EMAIL_PATTERN.matcher(cleanEmail).matches()) {
            return new VerificationResult(
                    false, cleanEmail, "", false, false, false, "syntax", null,
                    "Please enter a valid email address."
            );
        }

        String domain = cleanEmail.substring(cleanEmail.indexOf('@') + 1);
        String typoSuggestion = TYPO_SUGGESTIONS.get(domain);
        if (typoSuggestion != null) {
            return new VerificationResult(
                    false, cleanEmail, domain, true, false, false, "syntax",
                    cleanEmail.substring(0, cleanEmail.indexOf('@') + 1) + typoSuggestion,
                    "Possible typo in domain. Did you mean " + typoSuggestion + "?"
            );
        }

        if (LOCAL_DISPOSABLE_BLOCKLIST.contains(domain)) {
            return new VerificationResult(
                    false, cleanEmail, domain, true, true, false, "blocklist", null,
                    "Disposable or temporary email addresses are not permitted."
            );
        }

        CachedEntry cached = cache.get(cleanEmail);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.result();
        }

        VerificationResult computed = queryFreeApis(cleanEmail, domain);
        cache.put(cleanEmail, new CachedEntry(computed, Instant.now().plus(CACHE_TTL)));
        return computed;
    }

    private VerificationResult queryFreeApis(String cleanEmail, String domain) {
        VerificationResult disify = checkWithDisify(cleanEmail, domain);
        if (disify != null) {
            return disify;
        }

        VerificationResult mailcheck = checkWithMailcheck(cleanEmail, domain);
        if (mailcheck != null) {
            return mailcheck;
        }

        VerificationResult googleDns = checkWithGoogleDns(cleanEmail, domain);
        if (googleDns != null) {
            return googleDns;
        }

        // Fail open gracefully if all external verification endpoints are unreachable (e.g. offline environment)
        return new VerificationResult(
                true, cleanEmail, domain, true, false, true, "syntax-fallback", null,
                "Email format accepted (live domain check unavailable)."
        );
    }

    private VerificationResult checkWithDisify(String cleanEmail, String domain) {
        try {
            String url = "https://disify.com/api/email/" + URLEncoder.encode(cleanEmail, StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(4))
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                return null;
            }
            Map<String, Object> body = objectMapper.readValue(response.body(), new TypeReference<>() {});
            boolean format = Boolean.TRUE.equals(body.get("format"));
            boolean disposable = Boolean.TRUE.equals(body.get("disposable"));
            boolean dns = Boolean.TRUE.equals(body.get("dns"));
            boolean mxListPresent = body.get("mx_info") instanceof List<?> list && !list.isEmpty();
            boolean mxValid = dns || mxListPresent;

            if (!format) {
                return new VerificationResult(false, cleanEmail, domain, false, disposable, mxValid, "disify", null,
                        "Email address format is invalid.");
            }
            if (disposable) {
                return new VerificationResult(false, cleanEmail, domain, true, true, mxValid, "disify", null,
                        "Disposable or temporary email addresses are not permitted.");
            }
            if (!mxValid) {
                return new VerificationResult(false, cleanEmail, domain, true, false, false, "disify", null,
                        "This email domain does not have active MX mail servers.");
            }
            return new VerificationResult(true, cleanEmail, domain, true, false, true, "disify", null,
                    "Verified deliverable mail domain.");
        } catch (Exception ignored) {
            return null;
        }
    }

    private VerificationResult checkWithMailcheck(String cleanEmail, String domain) {
        try {
            String url = "https://api.mailcheck.ai/domain/" + URLEncoder.encode(domain, StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(4))
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                return null;
            }
            Map<String, Object> body = objectMapper.readValue(response.body(), new TypeReference<>() {});
            boolean disposable = Boolean.TRUE.equals(body.get("disposable"));
            boolean mxValid = Boolean.TRUE.equals(body.get("mx"));
            Object suggestionObj = body.get("did_you_mean");
            String didYouMean = suggestionObj != null && !String.valueOf(suggestionObj).isBlank()
                    && !"null".equals(String.valueOf(suggestionObj))
                    ? cleanEmail.substring(0, cleanEmail.indexOf('@') + 1) + String.valueOf(suggestionObj)
                    : null;

            if (disposable) {
                return new VerificationResult(false, cleanEmail, domain, true, true, mxValid, "mailcheck", didYouMean,
                        "Disposable or temporary email addresses are not permitted.");
            }
            if (!mxValid) {
                return new VerificationResult(false, cleanEmail, domain, true, false, false, "mailcheck", didYouMean,
                        didYouMean != null
                                ? "Domain cannot receive emails. Did you mean " + suggestionObj + "?"
                                : "This email domain does not have active MX mail servers.");
            }
            return new VerificationResult(true, cleanEmail, domain, true, false, true, "mailcheck", didYouMean,
                    "Verified deliverable mail domain.");
        } catch (Exception ignored) {
            return null;
        }
    }

    private VerificationResult checkWithGoogleDns(String cleanEmail, String domain) {
        try {
            String url = "https://dns.google/resolve?name=" + URLEncoder.encode(domain, StandardCharsets.UTF_8) + "&type=MX";
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(4))
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                return null;
            }
            Map<String, Object> body = objectMapper.readValue(response.body(), new TypeReference<>() {});
            int dnsStatus = body.get("Status") instanceof Number n ? n.intValue() : -1;
            boolean hasMxAnswer = body.get("Answer") instanceof List<?> answers && !answers.isEmpty();

            if (dnsStatus == 0 && hasMxAnswer) {
                return new VerificationResult(true, cleanEmail, domain, true, false, true, "google-dns", null,
                        "Verified active DNS MX records.");
            }
            if (dnsStatus == 3 || (dnsStatus == 0 && !hasMxAnswer)) {
                return new VerificationResult(false, cleanEmail, domain, true, false, false, "google-dns", null,
                        "This email domain does not have active MX mail servers.");
            }
            return null;
        } catch (Exception ignored) {
            return null;
        }
    }
}
