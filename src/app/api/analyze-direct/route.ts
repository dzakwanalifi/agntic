import { NextRequest, NextResponse } from "next/server";
import {
    analyzeVideoFromUri,
    analyzeVideoFromBase64,
    processVideoForTraining,
    type VideoAnalysisResult,
    type ExtractedSample
} from "@/lib/gemini/agents/videoAnalyzer";
import { gemini } from "@/lib/gemini/client";
import type { ApiResponse } from "@/types";
import { writeFile, unlink } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { randomUUID } from "crypto";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes for video analysis

interface AnalysisResponse {
    analysis: VideoAnalysisResult;
    samples: ExtractedSample[];
}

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
    let tempFilePath: string | null = null;

    try {
        const body = await request.json();
        const { videoBase64, mimeType = "video/mp4", extractSamples = false } = body;

        if (!videoBase64) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Video base64 data is required" },
                { status: 400 }
            );
        }

        // Calculate size to determine upload method
        const videoBuffer = Buffer.from(videoBase64, "base64");
        const sizeInMB = videoBuffer.length / (1024 * 1024);

        console.log(`Video size: ${sizeInMB.toFixed(2)}MB`);

        // For Phase 1 (analysis only), use inline or File API based on size
        if (!extractSamples) {
            let result: VideoAnalysisResult;

            if (sizeInMB < 20) {
                console.log("Using inline base64 for analysis");
                result = await analyzeVideoFromBase64(videoBase64, mimeType);
            } else {
                console.log("Using File API for analysis");

                // Write to temp file
                const ext = mimeType === "video/webm" ? ".webm" : ".mp4";
                tempFilePath = join(tmpdir(), `gemini-upload-${randomUUID()}${ext}`);
                await writeFile(tempFilePath, videoBuffer);

                // Upload to Gemini File API
                const uploadedFile = await gemini.files.upload({
                    file: tempFilePath,
                    config: { mimeType }
                });

                // Wait for processing
                let fileInfo = uploadedFile;
                while (fileInfo.state !== "ACTIVE") {
                    console.log("Processing video...", fileInfo.state);
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    fileInfo = await gemini.files.get({ name: fileInfo.name! });
                }

                console.log("File ready:", fileInfo.uri);
                result = await analyzeVideoFromUri(fileInfo.uri!, fileInfo.mimeType!);
            }

            return NextResponse.json<ApiResponse<VideoAnalysisResult>>({
                success: true,
                data: result,
            });
        }

        // For Phase 2 (full extraction), always use File API
        console.log("Full extraction mode - using File API");

        const ext = mimeType === "video/webm" ? ".webm" : ".mp4";
        tempFilePath = join(tmpdir(), `gemini-upload-${randomUUID()}${ext}`);
        await writeFile(tempFilePath, videoBuffer);

        // Upload to Gemini File API
        const uploadedFile = await gemini.files.upload({
            file: tempFilePath,
            config: { mimeType }
        });

        // Wait for processing
        let fileInfo = uploadedFile;
        while (fileInfo.state !== "ACTIVE") {
            console.log("Processing video...", fileInfo.state);
            await new Promise(resolve => setTimeout(resolve, 2000));
            fileInfo = await gemini.files.get({ name: fileInfo.name! });
        }

        console.log("File ready:", fileInfo.uri);

        // Run full pipeline with sample extraction
        const result = await processVideoForTraining(fileInfo.uri!, fileInfo.mimeType!, tempFilePath || undefined);

        return NextResponse.json<ApiResponse<AnalysisResponse>>({
            success: true,
            data: result,
        });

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
