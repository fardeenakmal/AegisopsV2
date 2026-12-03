package com.aegisops.platform.service;

import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Deterministic binary, metadata/EXIF, container, and pixel-level spatial forensics service
 * to assist command administrators in evaluating whether submitted photos come from real cameras
 * or contain indicators of AI image generation / synthetic editing.
 */
@Service
public class MediaForensicsService {

    private static final int MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB cap

    private static final List<String> AI_GENERATOR_MARKERS = List.of(
            "midjourney", "dall-e", "dall·e", "stable diffusion", "stablediffusion",
            "comfyui", "automatic1111", "invokeai", "novelai", "dreamstudio",
            "adobe firefly", "trainedalgorithmicmedia", "c2pa", "jumbf",
            "openai", "chatgpt", "imagen", "flux", "leonardo.ai",
            "bing image creator", "negative prompt", "cfg scale", "sampler:"
    );

    private static final List<String> EDITOR_SOFTWARE_MARKERS = List.of(
            "photoshop", "gimp", "canva", "snapseed", "lightroom", "picsart", "facetune"
    );

    private static final List<String> CAMERA_EXIF_VENDORS = List.of(
            "apple", "iphone", "samsung", "xiaomi", "redmi", "poco",
            "oneplus", "google", "pixel", "vivo", "oppo", "realme",
            "motorola", "nokia", "canon", "nikon", "sony", "fujifilm"
    );

    private static final Set<String> AI_DIFFUSION_SIZES = Set.of(
            "512x512", "768x768", "1024x1024", "1024x1792", "1792x1024",
            "896x1152", "1152x896", "1344x768", "768x1344", "1280x1280"
    );

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    public List<Map<String, Object>> analyzeMediaList(List<String> mediaSources) {
        if (mediaSources == null || mediaSources.isEmpty()) {
            return List.of();
        }
        List<Map<String, Object>> reports = new ArrayList<>();
        for (int i = 0; i < mediaSources.size(); i++) {
            String src = mediaSources.get(i);
            if (src != null && !src.isBlank()) {
                reports.add(analyzeSingleImage(src, "Photo #" + (i + 1)));
            }
        }
        return reports;
    }

    public Map<String, Object> analyzeSingleImage(String source, String label) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("label", label != null ? label : "Uploaded Image");
        result.put("analyzedAt", Instant.now().toString());
        result.put("sourcePreview", source.length() > 140 ? source.substring(0, 140) + "..." : source);

        try {
            byte[] bytes = loadImageBytes(source);
            if (bytes == null || bytes.length == 0) {
                return buildErrorReport(result, "Empty image payload");
            }
            if (bytes.length > MAX_IMAGE_BYTES) {
                return buildErrorReport(result, "Image exceeds 6 MB inspection limit");
            }

            String format = detectFormat(bytes);
            result.put("format", format);
            result.put("byteSize", bytes.length);

            // Inspect ASCII/UTF-8 metadata segments (EXIF, XMP, PNG tEXt/iTXt, C2PA/JUMBF)
            int scanLen = Math.min(bytes.length, 256 * 1024);
            String headerText = new String(bytes, 0, scanLen, StandardCharsets.ISO_8859_1).toLowerCase(Locale.ROOT);
            // Also scan tail bytes in case XMP/metadata sits at end of file
            String tailText = bytes.length > scanLen
                    ? new String(bytes, Math.max(0, bytes.length - 64 * 1024), Math.min(bytes.length, 64 * 1024), StandardCharsets.ISO_8859_1).toLowerCase(Locale.ROOT)
                    : "";
            String combinedMeta = headerText + " " + tailText;

            List<String> detectedAiMarkers = new ArrayList<>();
            for (String marker : AI_GENERATOR_MARKERS) {
                if (combinedMeta.contains(marker)) {
                    detectedAiMarkers.add(marker);
                }
            }
            // PNG Stable Diffusion 'parameters' chunk tag
            if ("PNG".equals(format) && (headerText.contains("textparameters") || headerText.contains("itxtparameters"))) {
                detectedAiMarkers.add("png:parameters");
            }

            List<String> detectedEditors = new ArrayList<>();
            for (String ed : EDITOR_SOFTWARE_MARKERS) {
                if (combinedMeta.contains(ed)) {
                    detectedEditors.add(ed);
                }
            }

            boolean hasExifHeader = headerText.contains("exif\0\0") || headerText.contains("exif");
            List<String> detectedCameraVendors = new ArrayList<>();
            for (String vendor : CAMERA_EXIF_VENDORS) {
                if (combinedMeta.contains(vendor)) {
                    detectedCameraVendors.add(vendor);
                }
            }
            boolean hasGpsTag = combinedMeta.contains("gpslatitude") || combinedMeta.contains("gpsversion") || combinedMeta.contains("exifgps");

            BufferedImage img = ImageIO.read(new ByteArrayInputStream(bytes));
            if (img == null) {
                return buildMetadataOnlyReport(result, format, detectedAiMarkers, detectedEditors, hasExifHeader, detectedCameraVendors, hasGpsTag,
                        "Pixel raster decode unavailable (e.g. WebP or non-standard encoding); analyzed container metadata only.");
            }

            int w = img.getWidth();
            int h = img.getHeight();
            String dimStr = w + "x" + h;
            result.put("width", w);
            result.put("height", h);
            result.put("dimensions", dimStr);

            // Real pixel-level Laplacian residual variance & 8x8 patch noise uniformity
            PixelMetrics px = computePixelMetrics(img);
            result.put("noiseResidualStdDev", round2(px.laplacianStdDev));
            result.put("patchUniformityRatio", round2(px.patchUniformity));
            result.put("saturationClipRatio", round2(px.saturatedPixelRatio * 100.0));
            result.put("exifCameraPresent", hasExifHeader && !detectedCameraVendors.isEmpty());
            result.put("gpsMetadataPresent", hasGpsTag);
            result.put("aiSignatures", detectedAiMarkers);
            result.put("editorSignatures", detectedEditors);
            result.put("cameraVendors", detectedCameraVendors);

            // Transparent deterministic heuristic scoring (0 = authentic camera, 100 = AI-generated)
            int aiScore = 25; // Neutral starting prior for stripped web/WhatsApp images
            List<String> findings = new ArrayList<>();

            if (!detectedAiMarkers.isEmpty()) {
                aiScore += 65;
                findings.add("Detected explicit AI generation metadata markers: " + String.join(", ", detectedAiMarkers));
            }

            if (hasExifHeader && !detectedCameraVendors.isEmpty()) {
                aiScore -= 22;
                findings.add("Hardware camera EXIF metadata detected (" + String.join(", ", detectedCameraVendors) + ").");
            } else if (!hasExifHeader) {
                aiScore += 12;
                findings.add("No camera EXIF header found (common on AI downloads, screenshots, or re-compressed messaging images).");
            }

            if (hasGpsTag) {
                aiScore -= 8;
                findings.add("EXIF GPS tag tokens present in file header.");
            }

            if (!detectedEditors.isEmpty()) {
                aiScore += 15;
                findings.add("Image editor software signature detected: " + String.join(", ", detectedEditors) + ".");
            }

            boolean exactAiSize = AI_DIFFUSION_SIZES.contains(dimStr);
            if (exactAiSize) {
                aiScore += 22;
                findings.add("Dimensions " + dimStr + " match standard diffusion model output resolution.");
            } else if ("PNG".equals(format) && !hasExifHeader && w >= 512 && w % 64 == 0 && h % 64 == 0) {
                aiScore += 16;
                findings.add("Uncompressed/lossless PNG aligned to 64px diffusion latent grid (" + dimStr + ") without camera EXIF.");
            }

            if (px.laplacianStdDev < 4.5 && px.patchUniformity > 0.72) {
                aiScore += 14;
                findings.add(String.format(Locale.US, "Unusually smooth synthetic noise floor (Laplacian σ=%.2f, uniformity=%.2f).",
                        px.laplacianStdDev, px.patchUniformity));
            } else if (px.laplacianStdDev >= 8.0) {
                aiScore -= 8;
                findings.add(String.format(Locale.US, "Natural high-frequency sensor grain variance measured (Laplacian σ=%.2f).",
                        px.laplacianStdDev));
            }

            if (px.saturatedPixelRatio > 0.14) {
                aiScore += 8;
                findings.add(String.format(Locale.US, "High chroma clipping / hyper-saturated pixels detected (%.1f%%).",
                        px.saturatedPixelRatio * 100.0));
            }

            aiScore = Math.max(0, Math.min(100, aiScore));
            String verdict;
            if (!detectedAiMarkers.isEmpty()) {
                verdict = "CONFIRMED_AI_METADATA";
            } else if (aiScore >= 65) {
                verdict = "HIGH_AI_RISK";
            } else if (aiScore >= 40) {
                verdict = "INCONCLUSIVE_MANUAL_REVIEW";
            } else {
                verdict = "LIKELY_AUTHENTIC_CAMERA";
            }

            result.put("status", "ANALYZED");
            result.put("aiProbabilityScore", aiScore);
            result.put("authenticityScore", 100 - aiScore);
            result.put("verdict", verdict);
            result.put("findings", findings);
            return result;

        } catch (Exception ex) {
            return buildErrorReport(result, "Forensic analysis failed: " + ex.getMessage());
        }
    }

    private byte[] loadImageBytes(String source) throws Exception {
        if (source.startsWith("data:")) {
            int commaIdx = source.indexOf(',');
            if (commaIdx < 0) {
                throw new IllegalArgumentException("Malformed data URI");
            }
            String b64 = source.substring(commaIdx + 1).replaceAll("\\s+", "");
            return Base64.getDecoder().decode(b64);
        }
        if (source.startsWith("http://") || source.startsWith("https://")) {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(source))
                    .timeout(Duration.ofSeconds(5))
                    .header("User-Agent", "AegisOps-Forensics/2.0")
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new IllegalStateException("Remote image HTTP " + resp.statusCode());
            }
            return resp.body();
        }
        throw new IllegalArgumentException("Unsupported image source URI");
    }

    private String detectFormat(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return "JPEG";
        if (b.length >= 4 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "PNG";
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E') return "WEBP";
        if (b.length >= 3 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F') return "GIF";
        return "UNKNOWN";
    }

    private PixelMetrics computePixelMetrics(BufferedImage img) {
        int targetW = Math.min(img.getWidth(), 320);
        int targetH = Math.min(img.getHeight(), 320);
        double stepX = (double) img.getWidth() / targetW;
        double stepY = (double) img.getHeight() / targetH;

        double[][] lum = new double[targetH][targetW];
        long saturated = 0;
        long total = (long) targetW * targetH;

        for (int y = 0; y < targetH; y++) {
            int sy = Math.min(img.getHeight() - 1, (int) (y * stepY));
            for (int x = 0; x < targetW; x++) {
                int sx = Math.min(img.getWidth() - 1, (int) (x * stepX));
                int rgb = img.getRGB(sx, sy);
                int r = (rgb >> 16) & 0xFF;
                int g = (rgb >> 8) & 0xFF;
                int b = rgb & 0xFF;
                lum[y][x] = 0.299 * r + 0.587 * g + 0.114 * b;

                int maxC = Math.max(r, Math.max(g, b));
                int minC = Math.min(r, Math.min(g, b));
                if (maxC - minC > 135 && maxC > 200) {
                    saturated++;
                }
            }
        }

        // Compute 3x3 Laplacian high-frequency residual across interior pixels
        double sum = 0;
        double sumSq = 0;
        long lapCount = 0;
        int gridCells = 8;
        int cellW = Math.max(1, targetW / gridCells);
        int cellH = Math.max(1, targetH / gridCells);
        double[] cellMeans = new double[gridCells * gridCells];
        int[] cellCounts = new int[gridCells * gridCells];

        for (int y = 1; y < targetH - 1; y++) {
            for (int x = 1; x < targetW - 1; x++) {
                double lap = Math.abs(
                        4.0 * lum[y][x] - lum[y - 1][x] - lum[y + 1][x] - lum[y][x - 1] - lum[y][x + 1]
                );
                sum += lap;
                sumSq += lap * lap;
                lapCount++;

                int gx = Math.min(gridCells - 1, x / cellW);
                int gy = Math.min(gridCells - 1, y / cellH);
                int idx = gy * gridCells + gx;
                cellMeans[idx] += lap;
                cellCounts[idx]++;
            }
        }

        double mean = lapCount > 0 ? sum / lapCount : 0;
        double var = lapCount > 0 ? Math.max(0, (sumSq / lapCount) - (mean * mean)) : 0;
        double stdDev = Math.sqrt(var);

        int smoothCells = 0;
        int populatedCells = 0;
        for (int i = 0; i < cellMeans.length; i++) {
            if (cellCounts[i] > 0) {
                populatedCells++;
                double cm = cellMeans[i] / cellCounts[i];
                if (cm < 6.0) {
                    smoothCells++;
                }
            }
        }
        double uniformity = populatedCells > 0 ? (double) smoothCells / populatedCells : 0.0;
        double satRatio = total > 0 ? (double) saturated / total : 0.0;

        return new PixelMetrics(stdDev, uniformity, satRatio);
    }

    private Map<String, Object> buildMetadataOnlyReport(
            Map<String, Object> result,
            String format,
            List<String> aiMarkers,
            List<String> editors,
            boolean hasExif,
            List<String> vendors,
            boolean hasGps,
            String note) {
        int score = !aiMarkers.isEmpty() ? 90 : (!hasExif ? 55 : 25);
        List<String> findings = new ArrayList<>();
        findings.add(note);
        if (!aiMarkers.isEmpty()) findings.add("AI metadata markers: " + String.join(", ", aiMarkers));
        if (!editors.isEmpty()) findings.add("Editor tags: " + String.join(", ", editors));
        if (!vendors.isEmpty()) findings.add("Camera EXIF tags: " + String.join(", ", vendors));

        result.put("status", "METADATA_ONLY");
        result.put("format", format);
        result.put("exifCameraPresent", hasExif && !vendors.isEmpty());
        result.put("gpsMetadataPresent", hasGps);
        result.put("aiSignatures", aiMarkers);
        result.put("editorSignatures", editors);
        result.put("cameraVendors", vendors);
        result.put("aiProbabilityScore", score);
        result.put("authenticityScore", 100 - score);
        result.put("verdict", !aiMarkers.isEmpty() ? "CONFIRMED_AI_METADATA" : "INCONCLUSIVE_MANUAL_REVIEW");
        result.put("findings", findings);
        return result;
    }

    private Map<String, Object> buildErrorReport(Map<String, Object> result, String err) {
        result.put("status", "UNREADABLE");
        result.put("verdict", "INCONCLUSIVE_MANUAL_REVIEW");
        result.put("aiProbabilityScore", 50);
        result.put("authenticityScore", 50);
        result.put("findings", List.of(err));
        return result;
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private record PixelMetrics(double laplacianStdDev, double patchUniformity, double saturatedPixelRatio) {}
}
