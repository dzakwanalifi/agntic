import { NextRequest, NextResponse } from "next/server";
import { analyzeVideoFromUri } from "@/lib/gemini/agents/videoAnalyzer";
import { updateProject, getProject } from "@/lib/firebase/firestore";
import type { ApiResponse, VideoAnalysisResult } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes for video analysis

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { projectId, videoUrl } = body;

        if (!projectId) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Project ID is required" },
                { status: 400 }
            );
        }

        // Get project
        const project = await getProject(projectId);
        if (!project) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Project not found" },
                { status: 404 }
            );
        }

        // Use project's video URL if not provided
        const targetVideoUrl = videoUrl || project.videoUrl;
        if (!targetVideoUrl) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "No video URL available" },
                { status: 400 }
            );
        }

        // Update project status
        await updateProject(projectId, { status: "analyzing" });

        // Analyze video using Gemini Interactions API
        const result = await analyzeVideoFromUri(targetVideoUrl);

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
    }
}
