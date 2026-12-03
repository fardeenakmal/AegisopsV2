# AegisOps Bharat — Intelligence, NLP Triage, & Photo Forensics Modules

All automated triage, prioritization, and AI-media inspection in AegisOps Bharat is deterministic, inspectable, and runs locally inside the Spring Boot JVM with **zero mock responses**.

---

## 1. Deterministic AI-Generated Photo Forensics ([`MediaForensicsService.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/service/MediaForensicsService.java))

Designed for Admins inside the **Report Verification** inspector and **AI Photo Forensics Lab** to distinguish genuine citizen camera photos from AI-generated or synthetically edited images.

### 1.1 Inspection Pipeline (`analyzeSingleImage(source, label)`)
Accepts Base64 data URIs (`data:image/...;base64,...`) or remote `http://` / `https://` image URLs up to **6 MB**:

1. **Container & Header Classification**:
   - Inspects leading magic bytes to classify format: `JPEG` (`FF D8 FF`), `PNG` (`89 50 4E 47`), `WEBP` (`RIFF....WEBP`), `GIF`, or `UNKNOWN`.
2. **Binary Chunk, XMP, C2PA & EXIF Metadata Scan**:
   - Scans up to the first 256 KB and trailing 64 KB (ISO-8859-1) for:
     - **AI Generator Signatures (`AI_GENERATOR_MARKERS`)**: `"midjourney"`, `"dall-e"`, `"dall·e"`, `"stable diffusion"`, `"stablediffusion"`, `"comfyui"`, `"automatic1111"`, `"invokeai"`, `"novelai"`, `"dreamstudio"`, `"adobe firefly"`, `"trainedalgorithmicmedia"`, `"c2pa"`, `"jumbf"`, `"openai"`, `"chatgpt"`, `"imagen"`, `"flux"`, `"leonardo.ai"`, `"bing image creator"`, `"negative prompt"`, `"cfg scale"`, `"sampler:"`, plus PNG Stable Diffusion chunk markers (`tEXtparameters` / `iTXtparameters`).
     - **Editor Software Signatures (`EDITOR_SOFTWARE_MARKERS`)**: `"photoshop"`, `"gimp"`, `"canva"`, `"snapseed"`, `"lightroom"`, `"picsart"`, `"facetune"`.
     - **Authentic Camera EXIF Markers (`CAMERA_EXIF_VENDORS` & GPS)**: EXIF header (`exif\0\0`) plus vendor tokens (`apple`, `iphone`, `samsung`, `xiaomi`, `redmi`, `poco`, `oneplus`, `google`, `pixel`, `vivo`, `oppo`, `realme`, `motorola`, `nokia`, `canon`, `nikon`, `sony`, `fujifilm`) and GPS tags (`gpslatitude`, `gpsversion`, `exifgps`).
3. **Pixel-Level Spatial & Frequency Heuristics (`computePixelMetrics(BufferedImage)`)**:
   - Decodes raster via `ImageIO.read(...)` and records exact pixel dimensions (`width x height`).
   - Checks diffusion latent grid resolutions (`512x512`, `768x768`, `1024x1024`, `1024x1792`, `1792x1024`, `896x1152`, `1152x896`, `1344x768`, `768x1344`, `1280x1280`, or lossless un-EXIFed PNG multiples of 64px >= 512px).
   - Samples up to a `320x320` luminance matrix ($Y = 0.299R + 0.587G + 0.114B$) and applies a **3x3 discrete Laplacian filter**:
     $$L(x,y) = |4Y(x,y) - Y(x,y-1) - Y(x,y+1) - Y(x-1,y) - Y(x+1,y)|$$
   - Computes global **Laplacian noise residual standard deviation (`noiseResidualStdDev`)**, **8x8 patch uniformity ratio (`patchUniformityRatio`)** (fraction of grid tiles with mean residual `< 6.0`), and **chroma saturation clipping ratio (`saturationClipRatio`)**.

### 1.2 Scoring Weights & Verdicts
Starting prior: `aiScore = 25` (neutral baseline for messaging-compressed uploads), clamped to `[0, 100]`:
- `+65` if explicit AI metadata signatures are found
- `-22` if EXIF header AND hardware camera vendor markers exist (`+12` if no EXIF header found)
- `-8` if GPS EXIF metadata tokens exist
- `+15` if image editing software tags are present
- `+22` if exact diffusion resolution (`+16` for 64px-aligned un-EXIFed PNG)
- `+14` if `laplacianStdDev < 4.5` and `patchUniformity > 0.72` (excessively smooth synthetic noise floor); `-8` if `laplacianStdDev >= 8.0` (natural camera shot noise)
- `+8` if `saturatedPixelRatio > 0.14`

Verdicts returned cleanly with itemized `findings[]`:
- `CONFIRMED_AI_METADATA`: Explicit AI generator metadata detected
- `HIGH_AI_RISK`: `aiProbabilityScore >= 65`
- `INCONCLUSIVE_MANUAL_REVIEW`: `40 <= aiProbabilityScore < 65` (or unreadable/metadata-only images)
- `LIKELY_AUTHENTIC_CAMERA`: `aiProbabilityScore < 40`

---

## 2. Multilingual Emergency Triage & Indic Normalization ([`MultilingualTriageService.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/service/MultilingualTriageService.java))

Processes citizen distress text & speech transcripts from both `/api/requests` (`/api/reports`) and `/api/nlp/transcribe` ([`NlpController.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/controller/NlpController.java)):

1. **Indic Numeral Normalization**: Maps Unicode Devanagari (`०–९`), Bengali (`০–৯`), Telugu (`౦–౯`), and Tamil (`௦–௯`) digits to ASCII `0–9`.
2. **Script & Language Detection**: Inspects Unicode blocks (`DEVANAGARI` → `hi`, `TAMIL` → `ta`, `TELUGU` → `te`, `BENGALI` → `bn`, `KANNADA` → `kn`) plus Romanized Hindi keyword detection (`bachao`, `paani`, `aag`, `fase`, `jaldi`, `bhejo`, `madad`), defaulting to `en`.
3. **Multilingual Disaster Entity Extraction**:
   - **Incident Types**: `FLOOD`, `FIRE`, `EARTHQUAKE`, `STRUCTURAL_COLLAPSE`, `CYCLONE`, `ROAD_ACCIDENT`, `LANDSLIDE`, or `OTHER`.
   - **Victim Counters**: Regex extraction (`Pattern.UNICODE_CHARACTER_CLASS`) for `estimatedTrapped` and `estimatedCasualties` in both English and transliterated/native Indic terms (`लोग`, `व्यक्ति`, `बच्चे`, `फंसे`, `घायल`, `मृत`).
   - **Life-Threatening Detection**: Evaluates distress markers (`bachao`, `बचाओ`, `save us`, `help`, `मदद`, `urgent`, `trapped`, `dying`) or non-zero casualties/trapped counts.

---

## 3. Heuristic Priority Scoring Engine ([`HeuristicPriorityScoringEngine.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/service/HeuristicPriorityScoringEngine.java))

Implements [`PriorityScoringEngine.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/service/PriorityScoringEngine.java) to compute incident priority (`10.00` to `100.00`) and SLA deadlines cleanly:

- **Base Score by Category**:
  - `LIFE_THREATENING`: `85` (`STRUCTURAL_COLLAPSE`, `FIRE`), `82` (`EARTHQUAKE`, `FLOOD`), else `80`
  - `PROPERTY_DAMAGE`: `60` (`FLOOD`, `CYCLONE`), else `50`
  - `INFORMATIONAL`: `20` (default fallback `40`)
- **Modifiers**:
  - Casualty Boost: $\min(15.0,\ \text{estimatedCasualties} \times 4.0)$
  - Trapped Victims Boost: $\min(15.0,\ \text{estimatedTrapped} \times 4.5)$
  - Corroboration Boost: $\min(10.0,\ \log_2(\max(1,\ \text{reportCount})) \times 3.5)$
- **SLA Mapping**:
  - `>= 80` → `CRITICAL` (**10 min** SLA)
  - `>= 60` → `HIGH` (**20 min** SLA)
  - `>= 40` → `MEDIUM` (**45 min** SLA)
  - `< 40` → `LOW` (**90 min** SLA)
