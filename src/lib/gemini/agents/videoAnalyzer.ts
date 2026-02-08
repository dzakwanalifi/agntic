import { gemini, MODEL } from "../client";

// ============================================
// Types
// ============================================

export interface DetectedClass {
    label: string;
    timestamps: Array<{
        start: number; // seconds
        end: number;
    }>;
    confidence: number;
}

export interface VideoAnalysisResult {
    classes: DetectedClass[];
    transcript: string;
    duration: number;
    frameCount: number;
}

// System prompt for video analysis
const SYSTEM_PROMPT = `You are an AI assistant specialized in analyzing educational videos for image classification training.

Your task is to:
1. Listen to the audio narration to detect when someone says "This is [label]" or similar phrases
2. Identify the timestamps when each object class is being shown
3. Extract the class labels from the narration
4. Note the visual characteristics of each object

Be precise with timestamps. Only include classes that are clearly identified in the video.

Return your response as JSON with this exact structure:
{
  "classes": [
    {
      "label": "class_name",
      "timestamps": [{"start": 0.0, "end": 5.0}],
      "confidence": 0.95
    }
  ],
  "transcript": "full transcription of audio",
  "duration": 60.0,
  "frameCount": 1800
}`;

/**
 * Analyze a video using Gemini 3 Flash with Agentic Vision & Code Execution
 * The model can zoom, inspect, and manipulate video frames step-by-step
 */
export async function analyzeVideoFromUri(
    videoUri: string,
    mimeType: string = "video/mp4"
): Promise<VideoAnalysisResult> {
    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [
            {
                role: "user",
                parts: [
                    { text: SYSTEM_PROMPT },
                    {
                        fileData: {
                            fileUri: videoUri,
                            mimeType: mimeType,
                        },
                    },
                    { text: "Analyze this video. Use code execution to process frames if needed. Extract class labels, timestamps, and transcript. Return JSON only." },
                ],
            },
        ],
        config: {
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) {
        throw new Error("No text response from video analysis");
    }

    // Parse JSON from response (may include code execution results)
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse JSON from response");
    }

    return JSON.parse(jsonMatch[0]) as VideoAnalysisResult;
}

/**
 * Analyze video from base64 data using Agentic Vision
 * For smaller videos < 20MB
 */
export async function analyzeVideoFromBase64(
    base64Data: string,
    mimeType: string = "video/mp4"
): Promise<VideoAnalysisResult> {
    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [
            {
                role: "user",
                parts: [
                    { text: SYSTEM_PROMPT },
                    {
                        inlineData: {
                            mimeType: mimeType,
                            data: base64Data,
                        },
                    },
                    { text: "Analyze this video. Use code execution to process and analyze frames. Extract class labels, timestamps, and transcript. Return JSON only." },
                ],
            },
        ],
        config: {
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) {
        throw new Error("No text response from video analysis");
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse JSON from response");
    }

    return JSON.parse(jsonMatch[0]) as VideoAnalysisResult;
}

/**
 * Upload a video file to Gemini Files API and wait for processing
 */
export async function uploadVideoFile(
    filePath: string,
    mimeType: string = "video/mp4"
): Promise<{ uri: string; name: string; mimeType: string }> {
    const file = await gemini.files.upload({
        file: filePath,
        config: { mimeType },
    });

    // Poll until file is ready (state becomes ACTIVE)
    let fileInfo = file;
    while (fileInfo.state !== "ACTIVE") {
        console.log("Processing video...", fileInfo.state);
        await new Promise((resolve) => setTimeout(resolve, 2000));
        fileInfo = await gemini.files.get({ name: fileInfo.name! });
    }

    if (!fileInfo.uri || !fileInfo.name || !fileInfo.mimeType) {
        throw new Error("File upload succeeded but missing required properties");
    }

    return {
        uri: fileInfo.uri,
        name: fileInfo.name,
        mimeType: fileInfo.mimeType,
    };
}

/**
 * Analyze a video file by uploading to Gemini Files API first
 * Best for: Files > 20MB, long videos
 */
export async function analyzeVideoFile(
    filePath: string,
    mimeType: string = "video/mp4"
): Promise<VideoAnalysisResult> {
    const uploadedFile = await uploadVideoFile(filePath, mimeType);
    return analyzeVideoFromUri(uploadedFile.uri, uploadedFile.mimeType);
}
