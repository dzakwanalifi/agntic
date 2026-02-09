export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { uploadVideo } from "@/lib/firebase/storage";
import { createProject, updateProject } from "@/lib/firebase/firestore";
import { checkRateLimit } from "@/lib/ml/limiter";
import type { ApiResponse, Project } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 60; // 60 seconds timeout

export async function POST(request: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(request);
    if (!success) {
        return NextResponse.json<ApiResponse<null>>(
            { success: false, error },
            { status: 429 }
        );
    }

    try {
        const formData = await request.formData();
        const file = formData.get("video") as File | null;
        const userId = formData.get("userId") as string | null;
        const projectName = formData.get("name") as string | null;

        if (!file) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "No video file provided" },
                { status: 400 }
            );
        }

        if (!userId) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "User ID is required" },
                { status: 400 }
            );
        }

        // Validate file type
        const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];
        if (!allowedTypes.includes(file.type)) {
            return NextResponse.json<ApiResponse<null>>(
                {
                    success: false,
                    error: "Invalid file type. Allowed: MP4, WebM, MOV",
                },
                { status: 400 }
            );
        }

        // Validate file size (max 100MB)
        const maxSize = 100 * 1024 * 1024;
        if (file.size > maxSize) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "File too large. Max 100MB allowed" },
                { status: 400 }
            );
        }

        // Create project first
        const project = await createProject({
            userId,
            name: projectName || `Project ${new Date().toLocaleDateString()}`,
            status: "uploading",
            classes: [],
        });

        // Upload video
        const buffer = Buffer.from(await file.arrayBuffer());
        const videoUrl = await uploadVideo(buffer, userId, project.id, file.type);

        // Update project with video URL
        await updateProject(project.id, {
            videoUrl,
            status: "created",
        });

        return NextResponse.json<ApiResponse<Project>>({
            success: true,
            data: {
                ...project,
                videoUrl,
                status: "created",
            },
        });
    } catch (error) {
        console.error("Upload error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Upload failed",
            },
            { status: 500 }
        );
    }
}
