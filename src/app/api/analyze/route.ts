import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
import { analyzeVideoFromUri, analyzeVideoFromBase64 } from "@/lib/gemini/agents/videoAnalyzer";
import { updateProject, getProject } from "@/lib/firebase/firestore";
import { gemini } from "@/lib/gemini/client";
import { checkRateLimit } from "@/lib/ml/limiter";
import type { ApiResponse, VideoAnalysisResult } from "@/types";
import { writeFile, unlink } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { randomUUID } from "crypto";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes for video analysis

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
        const formData = await request.formData();
        const projectId = formData.get("projectId") as string;
        const videoFile = formData.get("video") as File;
        const mimeType = videoFile.type || "video/mp4";

        if (!projectId) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Project ID is required" },
                { status: 400 }
            );
        }

        if (!videoFile) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Video file is required" },
                { status: 400 }
            );
        }

        const arrayBuffer = await videoFile.arrayBuffer();
        const videoBuffer = Buffer.from(arrayBuffer);

        // Get project
        const project = await getProject(projectId);
        if (!project) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Project not found" },
                { status: 404 }
            );
        }

        // Update project status
        await updateProject(projectId, { status: "analyzing" });

        const sizeInMB = videoBuffer.length / (1024 * 1024);

        let result: VideoAnalysisResult;

        if (sizeInMB < 20) {
            // For videos < 20MB, use inline base64
            console.log(`Video size: ${sizeInMB.toFixed(2)}MB - using inline base64`);
            result = await analyzeVideoFromBase64(videoBase64, mimeType);
        } else {
            // For larger videos, use Gemini File API
            console.log(`Video size: ${sizeInMB.toFixed(2)}MB - using File API upload`);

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

        // Update project with classes
        await updateProject(projectId, {
            status: "analyzed",
            classes: result.classes.map((c) => ({
                label: c.label,
                sampleCount: c.timestamps.length,
            })),
        });

        return NextResponse.json<ApiResponse<VideoAnalysisResult>>({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error("Analysis error:", error);

        // Try to update project status to failed
        try {
            const body = await request.clone().json();
            if (body.projectId) {
                await updateProject(body.projectId, { status: "failed" });
            }
        } catch {
            // Ignore errors when trying to update status
        }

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
