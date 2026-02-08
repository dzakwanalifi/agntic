import { gemini, MODEL } from "../client";
import { execSync } from "child_process";
import { existsSync, mkdirSync, readFileSync } from "fs";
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
// Schemas
// ============================================

const analysisSchema = {
    type: "object",
    properties: {
        classes: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    label: { type: "string" },
                    timestamps: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                start: { type: "number" },
                                end: { type: "number" }
                            }
                        }
                    }
                }
            }
        }
    }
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
                    timestamp_ms: { type: "number" },
                    box_2d: { type: "array", items: { type: "number" }, minItems: 4, maxItems: 4 }
                }
            }
        }
    }
};

// ============================================
// Path to FFmpeg - Hardcoded from previous success
// ============================================
const FFMPEG_PATH = `C:\\Users\\dzakw\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.0.1-full_build\\bin\\ffmpeg.exe`;

// ============================================
// Utilities
// ============================================

function extractJson(text: string | undefined): string {
    if (!text) return "{}";
    const startObj = text.indexOf('{');
    const startArr = text.indexOf('[');
    const start = (startObj !== -1 && (startArr === -1 || startObj < startArr)) ? startObj : startArr;
    const endObj = text.lastIndexOf('}');
    const endArr = text.lastIndexOf(']');
    const end = (endObj !== -1 && endObj > endArr) ? endObj : endArr;
    if (start !== -1 && end !== -1 && end > start) {
        let json = text.substring(start, end + 1);
        if (json.startsWith('[') && !json.includes('"classes":')) json = `{"classes": ${json}}`;
        return json;
    }
    return text.trim();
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
        contents: [{ role: "user", parts: [{ fileData: { fileUri: videoUri, mimeType: mimeType.split(';')[0].trim() } }, { text: "List detected object classes and their timestamps as JSON." }] }],
        config: { responseMimeType: "application/json", responseJsonSchema: analysisSchema as any },
    });

    const data = JSON.parse(extractJson(response.text));
    if (Array.isArray(data)) {
        return {
            classes: data.map(i => ({ label: i.label || i.object, timestamps: (i.timestamp || []).map((t: any) => ({ start: typeof t === 'string' ? 0 : t, end: 0 })), confidence: 1 })),
            transcript: "", duration: 0, frameCount: 0
        };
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

    for (const label of classes) {
        const response = await gemini.models.generateContent({
            model: MODEL,
            contents: [{ role: "user", parts: [{ fileData: { fileUri: videoUri, mimeType: mimeType.split(';')[0].trim() } }, { text: `Ground "${label}" every 0.5s. JSON only.` }] }],
            config: {
                responseMimeType: "application/json",
                responseJsonSchema: extractionSchema as any,
                // @ts-ignore - Some SDK versions use this for higher vision quality
                mediaResolution: "HIGH",
            },
        });

        try {
            const data = JSON.parse(extractJson(response.text));
            const samplesArray = Array.isArray(data) ? data : (data.samples || []);

            for (const s of samplesArray) {
                const ts = (s.timestamp_ms || 0) / 1000;
                let imageBase64 = `COORD_${(s.box_2d || []).join('_')}`;

                // If we have a local path and ffmpeg, extract the real frame
                if (localVideoPath && existsSync(FFMPEG_PATH)) {
                    const outPath = join(tmpdir(), `frame_${Date.now()}_${Math.random()}.jpg`);
                    try {
                        // Extract FULL frame for context as requested
                        execSync(`"${FFMPEG_PATH}" -y -ss ${ts} -i "${localVideoPath}" -vframes 1 -q:v 4 "${outPath}"`, { stdio: 'ignore' });
                        if (existsSync(outPath)) {
                            imageBase64 = readFileSync(outPath, 'base64');
                            // we delete temp after reading elsewhere or here
                        }
                    } catch (e) { /* ignore extraction error */ }
                }

                allSamples.push({
                    label: label,
                    timestamp: ts,
                    imageBase64: imageBase64,
                    mimeType: "image/jpeg",
                    boundingBox: s.box_2d ? { ymin: s.box_2d[0], xmin: s.box_2d[1], ymax: s.box_2d[2], xmax: s.box_2d[3] } : undefined
                });
            }
        } catch (e) { /* ignore class fail */ }
    }

    return { classes, samples: allSamples, totalFramesProcessed: allSamples.length };
}

export async function uploadVideoFile(filePath: string, mimeType: string = "video/mp4") {
    const file = await gemini.files.upload({ file: filePath, config: { mimeType: mimeType.split(';')[0].trim() } });
    let info = file;
    while (info.state !== "ACTIVE") { await new Promise(r => setTimeout(r, 2000)); info = await gemini.files.get({ name: info.name! }); }
    return { uri: info.uri!, name: info.name!, mimeType: info.mimeType! };
}

/**
 * Main Interface for UI
 */
export async function processVideoForTraining(videoUri: string, mimeType: string, localVideoPath?: string) {
    const analysis = await analyzeVideoFromUri(videoUri, mimeType);
    const classes = analysis.classes.map(c => c.label).filter(l => l && l.length > 0);
    const extraction = await extractTrainingSamples(videoUri, mimeType, classes, localVideoPath);
    return { analysis, samples: extraction.samples };
}

// Keep base64 variant for small files
export async function analyzeVideoFromBase64(base64: string, mimeType: string) {
    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts: [{ inlineData: { mimeType, data: base64 } }, { text: "Analyze JSON." }] }],
        config: { responseMimeType: "application/json", responseJsonSchema: analysisSchema as any }
    });
    return JSON.parse(extractJson(response.text));
}
