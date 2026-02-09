import { analyzeVideoFromBase64 } from "./agents/videoAnalyzer";
import { detectMultipleClasses } from "./agents/visionCropper";
import type { AgentState, PipelineProgress, VideoAnalysisResult, CropResult } from "@/types";

// Event emitter for pipeline progress
type ProgressCallback = (progress: PipelineProgress) => void;

export interface PipelineResult {
    videoAnalysis: VideoAnalysisResult;
    croppedSamples: Array<{
        label: string;
        imageBase64: string;
        boundingBox: { x: number; y: number; width: number; height: number };
        timestamp: number;
    }>;
    classes: string[];
    totalSamples: number;
}

/**
 * Orchestrate the full Agntic pipeline using Gemini 3 Flash:
 * 1. Video Analyzer Agent → Extract classes & timestamps
 * 2. Vision Cropper Agent → Detect objects & get bounding boxes
 * 3. (Training happens client-side with TensorFlow.js)
 * 4. Deployer Agent → Validate & deploy model
 */
export async function runPipeline(
    videoBase64: string,
    frames: Array<{ imageBase64: string; timestamp: number }>,
    onProgress?: ProgressCallback
): Promise<PipelineResult> {
    const emit = (
        stage: keyof AgentState,
        status: AgentState[keyof AgentState],
        message: string,
        progress: number,
        data?: unknown
    ) => {
        onProgress?.({ stage, status, message, progress, data });
    };

    // ============================================
    // Stage 1: Video Analysis with Gemini 3 Flash
    // ============================================
    emit("videoAnalyzer", "working", "Analyzing video content with Gemini 3 Flash...", 0);

    let videoAnalysis: VideoAnalysisResult;
    try {
        videoAnalysis = await analyzeVideoFromBase64(videoBase64, "video/mp4");
        emit("videoAnalyzer", "done", `Found ${videoAnalysis.classes.length} classes`, 25, videoAnalysis);
    } catch (error) {
        emit("videoAnalyzer", "error", `Analysis failed: ${error}`, 0);
        throw error;
    }

    // ============================================
    // Stage 2: Vision Cropping with Gemini 3 Flash
    // ============================================
    emit("visionCropper", "working", "Detecting objects in frames with Gemini 3 Flash...", 25);

    const classes = videoAnalysis.classes.map((c) => c.label);
    const croppedSamples: PipelineResult["croppedSamples"] = [];

    try {
        for (let i = 0; i < frames.length; i++) {
            const frame = frames[i];
            const progress = 25 + (i / frames.length) * 25;
            emit("visionCropper", "working", `Processing frame ${i + 1}/${frames.length}`, progress);

            const result: CropResult = await detectMultipleClasses(frame.imageBase64, classes);

            for (const obj of result.objects) {
                croppedSamples.push({
                    label: obj.label,
                    imageBase64: frame.imageBase64,
                    boundingBox: obj.boundingBox,
                    timestamp: frame.timestamp,
                });
            }
        }

        emit("visionCropper", "done", `Cropped ${croppedSamples.length} samples`, 50, {
            count: croppedSamples.length,
        });
    } catch (error) {
        emit("visionCropper", "error", `Cropping failed: ${error}`, 25);
        throw error;
    }

    // ============================================
    // Stage 3: ML Engineer (client-side, signal ready)
    // ============================================
    emit("mlEngineer", "idle", "Ready for client-side training with TensorFlow.js", 50);

    // ============================================
    // Stage 4: Deployer (after training completes)
    // ============================================
    emit("deployer", "idle", "Waiting for model training", 50);

    return {
        videoAnalysis,
        croppedSamples,
        classes,
        totalSamples: croppedSamples.length,
    };
}

/**
 * Get initial agent state
 */
export function getInitialAgentState(): AgentState {
    return {
        videoAnalyzer: "idle",
        visionCropper: "idle",
        mlEngineer: "idle",
        deployer: "idle",
    };
}

/**
 * Calculate overall pipeline progress from agent states
 */
export function calculateOverallProgress(state: AgentState): number {
    const weights = {
        videoAnalyzer: 25,
        visionCropper: 25,
        mlEngineer: 35,
        deployer: 15,
    };

    let progress = 0;

    for (const [agent, status] of Object.entries(state) as Array<
        [keyof AgentState, AgentState[keyof AgentState]]
    >) {
        if (status === "done") {
            progress += weights[agent];
        } else if (status === "working") {
            progress += weights[agent] * 0.5;
        }
    }

    return Math.min(100, progress);
}
