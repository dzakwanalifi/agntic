import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
import {
    analyzeVideoFromBase64,
    processVideoForTrainingInline
} from "@/lib/gemini/agents/videoAnalyzer";
import { checkRateLimit } from "@/lib/ml/limiter";
import type { ApiResponse } from "@/types";
import { writeFile, unlink } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { randomUUID } from "crypto";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes for video analysis

/**
 * Direct video analysis endpoint with Agentic Vision
 * 
 * Flow:
 * 1. Upload video to Gemini File API (for large videos)
 * 2. Analyze video to detect classes and timestamps
 * 3. Extract training samples using Agentic Vision + Code Execution
 * 4. Return classes and cropped training images
 */
export async function POST(request: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(request);
    if (!success) {
        return NextResponse.json<ApiResponse<null>>(
            { success: false, error },
            { status: 429 }
        );
    }

    let tempFilePath: string | null = null;

    try {
        const contentType = request.headers.get("content-type") || "";
        let videoFile: File | null = null;
        let videoUrl: string | null = null;
        let extractSamples = false;
        let classes: string[] = [];

        if (contentType.includes("application/json")) {
            const body = await request.json();
            videoUrl = body.videoUrl;
            extractSamples = body.extractSamples === true;
            classes = body.classes || [];
        } else {
            const formData = await request.formData();
            videoFile = formData.get("video") as File | null;
            videoUrl = formData.get("videoUrl") as string | null;
            extractSamples = formData.get("extractSamples") === "true";
            const classesJson = formData.get("classes") as string;
            
            if (classesJson) {
                try {
                    classes = JSON.parse(classesJson);
                } catch {
                    classes = [];
                }
            }
        }
        
        let videoBuffer: Buffer;
        let mimeType = "video/mp4";

        if (videoUrl) {
            console.log(`Fetching video from URL: ${videoUrl}`);
            const res = await fetch(videoUrl);
            if (!res.ok) throw new Error(`Failed to fetch video: ${res.statusText}`);
            videoBuffer = Buffer.from(await res.arrayBuffer());
            mimeType = res.headers.get("content-type") || "video/mp4";
        } else if (videoFile) {
            videoBuffer = Buffer.from(await videoFile.arrayBuffer());
            mimeType = videoFile.type || "video/mp4";
        } else {
            return NextResponse.json({ success: false, error: "Video required" }, { status: 400 });
        }

        const sizeInMB = videoBuffer.length / (1024 * 1024);
        console.log(`Processing ${sizeInMB.toFixed(2)}MB video. Inline mode: ON`);

        // We use temp file ONLY for FFmpeg to extract frames locally (much better quality)
        const ext = mimeType === "video/webm" ? ".webm" : ".mp4";
        tempFilePath = join(tmpdir(), `gemini-video-${randomUUID()}${ext}`);
        await writeFile(tempFilePath, videoBuffer);
        
        const videoBase64 = videoBuffer.toString("base64");

        if (!extractSamples) {
            console.log("Phase 1: Detecting classes (Inline)");
            const result = await analyzeVideoFromBase64(videoBase64, mimeType);
            return NextResponse.json({ success: true, data: result });
        } else {
            console.log("Phase 2: Extracting samples (Inline)");
            const result = await processVideoForTrainingInline(videoBase64, mimeType, tempFilePath, classes);
            return NextResponse.json({
                success: true,
                data: {
                    analysis: result.analysis,
                    samples: result.samples
                }
            });
        }

    } catch (error) {
        console.error("Analysis error:", error);

        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Analysis failed",
            },
            { status: 500 }
        );
    } finally {
        // Cleanup temp file if created
        if (tempFilePath) {
            try {
                await unlink(tempFilePath);
            } catch {
                // Ignore cleanup errors
            }
        }
    }
}
