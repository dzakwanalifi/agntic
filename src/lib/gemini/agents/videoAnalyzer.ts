import { gemini, MODEL } from "../client";
import { execSync } from "child_process";
import { existsSync, readFileSync, unlinkSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

// ============================================
// Types
// ============================================

export interface BoundingBox {
    ymin: number;
    xmin: number;
    ymax: number;
    xmax: number;
}

export interface ExtractedSample {
    label: string;
    timestamp: number;
    imageBase64: string;
    mimeType: string;
    boundingBox?: BoundingBox;
}

export interface VideoAnalysisResult {
    classes: Array<{
        label: string;
        timestamps: Array<{ start: number; end: number }>;
        confidence: number;
    }>;
    transcript: string;
    duration: number;
    frameCount: number;
}

export interface AgenticExtractionResult {
    classes: string[];
    samples: ExtractedSample[];
    totalFramesProcessed: number;
}

// ============================================
// Schemas for Gemini 3 Flash
// ============================================

const analysisSchema = {
    type: "object",
    properties: {
        classes: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    label: { type: "string", description: "Name of the object" },
                    confidence: { type: "number", description: "Detection confidence 0-1" }
                },
                required: ["label"]
            }
        }
    },
    required: ["classes"]
};

const extractionSchema = {
    type: "object",
    properties: {
        samples: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    label: { type: "string" },
                    timestamp_ms: { type: "number", description: "Timestamp in milliseconds" },
                    box_2d: { 
                        type: "array", 
                        items: { type: "number" },
                        minItems: 4,
                        maxItems: 4,
                        description: "[ymin, xmin, ymax, xmax] 0-1000"
                    }
                },
                required: ["label", "timestamp_ms", "box_2d"]
            }
        }
    },
    required: ["samples"]
};

// ============================================
// Path to FFmpeg - Detect Environment
// ============================================
const IS_WINDOWS = process.platform === 'win32';
const FFMPEG_PATH = IS_WINDOWS 
    ? `C:\\Users\\dzakw\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.0.1-full_build\\bin\\ffmpeg.exe`
    : 'ffmpeg';

const FFPROBE_PATH = IS_WINDOWS
    ? FFMPEG_PATH.replace("ffmpeg.exe", "ffprobe.exe")
    : 'ffprobe';

// ============================================
// Utilities
// ============================================

function extractJson(text: string | undefined): string {
    if (!text) return "{}";
    
    // Clean up potential markdown formatting
    const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();
    
    const startObj = cleanText.indexOf('{');
    const startArr = cleanText.indexOf('[');
    const start = (startObj !== -1 && (startArr === -1 || startObj < startArr)) ? startObj : startArr;
    
    const endObj = cleanText.lastIndexOf('}');
    const endArr = cleanText.lastIndexOf(']');
    const end = (endObj !== -1 && endObj > endArr) ? endObj : endArr;
    
    if (start !== -1 && end !== -1 && end > start) {
        const json = cleanText.substring(start, end + 1);
        // If it's a naked array, wrap it in the expected object structure
        if (json.startsWith('[') && !json.includes('"classes":') && !json.includes('"samples":')) {
            // Context matters here, but we'll try to guess or let the parser handle it
            return json; 
        }
        return json;
    }
    return cleanText;
}

/**
 * Get video dimensions using FFprobe
 */
function getVideoDimensions(videoPath: string): { width: number; height: number } {
    try {
        const cmd = `"${FFPROBE_PATH}" -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "${videoPath}"`;
        const output = execSync(cmd).toString().trim();
        const [width, height] = output.split('x').map(Number);
        return { width, height };
    } catch (e) {
        console.error("Failed to get video dimensions:", e);
        return { width: 1280, height: 720 }; // Fallback
    }
}

// ============================================
// Core Functions
// ============================================

export async function analyzeVideoFromUri(
    videoUri: string,
    mimeType: string = "video/mp4"
): Promise<VideoAnalysisResult> {
    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts: [{ fileData: { fileUri: videoUri, mimeType: mimeType.split(';')[0].trim() } }, { text: "Analyze the video and list ONLY the primary unique objects being demonstrated or showcased as training classes. Ignore common background elements like 'wall', 'door', 'floor', 'ceiling', or the 'person' holding the objects. Focus on the items that are the main subject of the video narration or visuals. Return timestamps for each primary object as JSON." }] }],
        config: { 
            responseMimeType: "application/json", 
            responseJsonSchema: analysisSchema 
        },
    });

    const data = JSON.parse(extractJson(response.text));
    if (Array.isArray(data.classes)) {
        return {
            classes: data.classes.map((i: { label?: string; object?: string; timestamp?: (string | number)[] }) => ({
                label: (i.label || i.object || "").trim(),
                timestamps: (i.timestamp || []).map((t) => ({ 
                    start: typeof t === 'string' ? 0 : t, 
                    end: 0 
                })),
                confidence: 1
            })),
            transcript: response.text || "",
            duration: 0,
            frameCount: 0
        };
    }

    // Trim labels in object response
    if (data.classes) {
        data.classes = (data.classes as { label: string }[]).map((c) => ({
            ...c,
            label: (c.label || "").trim()
        }));
    }
    return data;
}

/**
 * Enhanced Extraction: Optional Local Image Extraction via FFmpeg
 */
export async function extractTrainingSamples(
    videoUri: string,
    mimeType: string,
    classes: string[],
    localVideoPath?: string // If provided, we will extract real images
): Promise<AgenticExtractionResult> {
    const allSamples: ExtractedSample[] = [];

    // Dimensions can be used for box normalization if needed in the future
    // For now we just check if the path is valid
    if (localVideoPath) {
        getVideoDimensions(localVideoPath);
    }

    for (const label of classes) {
        // ... (Gemini call) ...
        const response = await gemini.models.generateContent({
            model: MODEL,
            contents: [{
                role: "user", parts: [{ fileData: { fileUri: videoUri, mimeType: mimeType.split(';')[0].trim() } }, {
                    text: `You are a precise object detection agent recognizing "${label}".

TASK: Find ONLY frames where "${label}" is CLEARLY and FULLY visible in the video frame.

RULES:
1. SKIP frames where the object is NOT visible or only partially visible
2. SKIP frames where the object is blurry or out of focus  
3. Only include frames where at least 80% of the object is in frame
4. Provide accurate bounding box coordinates [ymin, xmin, ymax, xmax] as percentages (0-1000 scale)
5. Sample approximately every 0.3-0.5 seconds where the object is visible (we want variety)
6. Maximum 40 samples per class

OUTPUT: JSON array of samples. Return empty array if object not found.
{"samples": [{"label": "${label}", "timestamp_ms": number, "box_2d": [ymin, xmin, ymax, xmax]}]}`
                }]
            }],
            config: {
                responseMimeType: "application/json",
                responseJsonSchema: extractionSchema,
            },
        });

        try {
            console.log(`[${label}] Raw Gemini response:`, response.text?.substring(0, 500));

            const data = JSON.parse(extractJson(response.text));
            const samplesArray = Array.isArray(data) ? data : (data.samples || []);

            console.log(`[${label}] Gemini returned ${samplesArray.length} sample locations`);
            if (samplesArray.length > 0) {
                console.log(`[${label}] First sample:`, JSON.stringify(samplesArray[0]));
            }

            for (const s of samplesArray) {
                const ts = (s.timestamp_ms || 0) / 1000;
                let imageBase64 = "";

                // Check if we have FFmpeg available
                const ffmpegExists = IS_WINDOWS ? existsSync(FFMPEG_PATH) : true; // Assume true on linux if installed via apt

                // If we have a local path and ffmpeg, extract the real frame
                if (localVideoPath && ffmpegExists) {
                    const outPath = join(tmpdir(), `frame_${Date.now()}_${Math.random()}.jpg`);
                    try {
                        // NO CROPPING - extract full frame for better training data
                        const cmd = `"${FFMPEG_PATH}" -y -ss ${ts} -i "${localVideoPath}" -vframes 1 -q:v 2 "${outPath}"`;
                        console.log(`[${label}] Extracting full frame at ${ts}s`);

                        execSync(cmd, { stdio: 'pipe' });

                        if (existsSync(outPath)) {
                            imageBase64 = readFileSync(outPath, 'base64');
                            console.log(`[${label}] Frame extracted: ${imageBase64.length} bytes`);

                            // Cleanup
                            try { unlinkSync(outPath); } catch { }
                        } else {
                            console.error(`[${label}] Output file not created: ${outPath}`);
                        }
                    } catch (e) {
                        console.error(`[${label}] FFmpeg extraction failed at ${ts}s:`, e instanceof Error ? e.message : e);
                    }
                } else {
                    console.warn(`[${label}] Cannot extract: FFmpeg=${ffmpegExists}, videoPath=${!!localVideoPath}`);
                }

                if (imageBase64) {
                    allSamples.push({
                        label: label,
                        timestamp: ts,
                        imageBase64: imageBase64,
                        mimeType: "image/jpeg",
                        boundingBox: s.box_2d ? { ymin: s.box_2d[0], xmin: s.box_2d[1], ymax: s.box_2d[2], xmax: s.box_2d[3] } : undefined
                    });
                }
            }
        } catch (e) {
            console.error(`[${label}] Failed to process Gemini response:`, e);
        }
    }

    console.log(`Total samples extracted: ${allSamples.length}`);
    return { classes, samples: allSamples, totalFramesProcessed: allSamples.length };
}

export async function uploadVideoFile(filePath: string, mimeType: string = "video/mp4") {
    const file = await gemini.files.upload({ file: filePath, config: { mimeType: mimeType.split(';')[0].trim() } });
    let info = file;
    while (info.state !== "ACTIVE") { await new Promise(r => setTimeout(r, 2000)); info = await gemini.files.get({ name: info.name! }); }
    return { uri: info.uri!, name: info.name!, mimeType: info.mimeType! };
}

/**
 * Main Interface for UI - Inline Version (Avoids File API if under 100MB)
 */
export async function processVideoForTrainingInline(videoBase64: string, mimeType: string, localVideoPath?: string, manualClasses?: string[]) {
    // 1. Analyze video to detect classes
    const analysis = manualClasses
        ? {
            classes: manualClasses.map(l => ({ label: l, timestamps: [], confidence: 1 })),
            transcript: "",
            duration: 0,
            frameCount: 0
        }
        : await analyzeVideoFromBase64(videoBase64, mimeType);

    const classesToExtract = (manualClasses || (analysis.classes as Array<{label?: string, name?: string}>).map(c => (c.label || c.name || "").trim())).filter(l => l && l.length > 0);
    
    // 2. Extract samples (Grounding + Cropping)
    const allSamples: ExtractedSample[] = [];
    for (const label of classesToExtract) {
        console.log(`[Agentic Vision] Extracting samples for: ${label}`);
        
        const response = await gemini.models.generateContent({
            model: MODEL,
            contents: [{
                role: "user", parts: [{ inlineData: { mimeType: mimeType.split(';')[0].trim(), data: videoBase64 } }, {
                    text: `TASK: Find spatial grounding for "${label}". 
Output a JSON object with a 'samples' array. 

STRATEGY:
1. MAXIMIZE DENSITY: We need as many samples as possible (aim for 30+).
2. HIGH FREQUENCY: Sample every 200ms to 500ms when the object is shown.
3. VARIED CONTEXT: Extract frames from the beginning, middle, and end of the object's appearance.
4. TIGHT BOUNDS: Ensure the bounding box [ymin, xmin, ymax, xmax] (0-1000) fits the object perfectly.

Each sample needs 'label', 'timestamp_ms', and 'box_2d' [ymin, xmin, ymax, xmax].`
                }]
            }],
            config: {
                responseMimeType: "application/json",
                responseJsonSchema: extractionSchema as Record<string, unknown>,
            },
        });

        try {
            const parsed = JSON.parse(extractJson(response.text));
            const samplesArray = Array.isArray(parsed) ? parsed : (parsed.samples || []);

            for (const s of samplesArray) {
                // Map variation in field names if Gemini makes a mistake
                const labelName = s.label || s.name || label;
                const ms = s.timestamp_ms || s.timestamp || 0;
                const ts = ms / 1000;
                const box = s.box_2d || s.bbox || s.box;
                
                let imageBase64 = "";

                // FFmpeg extraction
                const ffmpegExists = IS_WINDOWS ? existsSync(FFMPEG_PATH) : true;
                if (localVideoPath && ffmpegExists) {
                    const outPath = join(tmpdir(), `frame_${Date.now()}_${Math.random()}.jpg`);
                    try {
                        const cmd = `"${FFMPEG_PATH}" -y -ss ${ts} -i "${localVideoPath}" -vframes 1 -q:v 2 "${outPath}"`;
                        execSync(cmd, { stdio: 'pipe' });

                        if (existsSync(outPath)) {
                            imageBase64 = readFileSync(outPath, "base64");
                            try { unlinkSync(outPath); } catch { }
                        }
                    } catch (e) {
                        console.error(`FFmpeg failed at ${ts}s:`, e);
                    }
                }

                if (imageBase64) {
                    allSamples.push({
                        label: labelName,
                        timestamp: ts,
                        imageBase64,
                        mimeType: "image/jpeg",
                        boundingBox: box ? {
                            ymin: box[0],
                            xmin: box[1],
                            ymax: box[2],
                            xmax: box[3]
                        } : undefined
                    });
                }
            }
        } catch (e) {
            console.error(`Failed to process extraction for ${label}:`, e);
        }
    }

    console.log(`Extraction complete. Total samples: ${allSamples.length}`);
    return { analysis, samples: allSamples };
}

// Keep base64 variant for small files
export async function analyzeVideoFromBase64(base64: string, mimeType: string) {
    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [{ 
            role: "user", 
            parts: [
                { inlineData: { mimeType, data: base64 } }, 
                { text: "Analyze this video. Identify the main objects being shown. Return a JSON object with a 'classes' array. Each item should have a 'label' (string)." }
            ] 
        }],
        config: { 
            responseMimeType: "application/json", 
            responseJsonSchema: analysisSchema as Record<string, unknown> 
        }
    });

    try {
        const text = response.text;
        const parsed = JSON.parse(extractJson(text));
        
        // Robustness: handle both {classes: []} and []
        const classes = Array.isArray(parsed) ? parsed : (parsed.classes || []);
        
        // Ensure every item has a label
        const sanitizedClasses = classes.map((c: {label?: string, name?: string, class?: string, confidence?: number}) => ({
            label: c.label || c.name || c.class || "Unknown Object",
            confidence: c.confidence || 1
        }));

        return { classes: sanitizedClasses };
    } catch (e) {
        console.error("Failed to parse Gemini analysis:", e);
        return { classes: [] };
    }
}
