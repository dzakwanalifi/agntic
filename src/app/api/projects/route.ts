export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
    createProject,
    getProject,
    getUserProjects,
    updateProject,
    deleteProject,
} from "@/lib/firebase/firestore";
import { deleteProjectFiles } from "@/lib/firebase/storage";
import { checkRateLimit } from "@/lib/ml/limiter";
import type { ApiResponse, Project } from "@/types";

export const runtime = "nodejs";

// GET /api/projects?userId=xxx or /api/projects?id=xxx
export async function GET(request: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(request);
    if (!success) {
        return NextResponse.json<ApiResponse<null>>(
            { success: false, error },
            { status: 429 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);
        const userId = searchParams.get("userId");
        const projectId = searchParams.get("id");

        if (projectId) {
            const project = await getProject(projectId);
            if (!project) {
                return NextResponse.json<ApiResponse<null>>(
                    { success: false, error: "Project not found" },
                    { status: 404 }
                );
            }
            return NextResponse.json<ApiResponse<Project>>({
                success: true,
                data: project,
            });
        }

        if (userId) {
            const projects = await getUserProjects(userId);
            return NextResponse.json<ApiResponse<Project[]>>({
                success: true,
                data: projects,
            });
        }

        return NextResponse.json<ApiResponse<null>>(
            { success: false, error: "userId or id parameter required" },
            { status: 400 }
        );
    } catch (error) {
        console.error("Get projects error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to get projects",
            },
            { status: 500 }
        );
    }
}

// POST /api/projects - Create new project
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
        const body = await request.json();
        const { userId, name, description } = body;

        if (!userId || !name) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "userId and name are required" },
                { status: 400 }
            );
        }

        const project = await createProject({
            userId,
            name,
            description,
            status: "created",
            classes: [],
        });

        return NextResponse.json<ApiResponse<Project>>({
            success: true,
            data: project,
        });
    } catch (error) {
        console.error("Create project error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to create project",
            },
            { status: 500 }
        );
    }
}

// PATCH /api/projects - Update project
export async function PATCH(request: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(request);
    if (!success) {
        return NextResponse.json<ApiResponse<null>>(
            { success: false, error },
            { status: 429 }
        );
    }

    try {
        const body = await request.json();
        const { id, ...updates } = body;

        if (!id) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Project id is required" },
                { status: 400 }
            );
        }

        await updateProject(id, updates);

        const updated = await getProject(id);

        return NextResponse.json<ApiResponse<Project>>({
            success: true,
            data: updated!,
        });
    } catch (error) {
        console.error("Update project error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to update project",
            },
            { status: 500 }
        );
    }
}

// DELETE /api/projects?id=xxx&userId=xxx
export async function DELETE(request: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(request);
    if (!success) {
        return NextResponse.json<ApiResponse<null>>(
            { success: false, error },
            { status: 429 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get("id");
        const userId = searchParams.get("userId");

        if (!projectId || !userId) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "id and userId are required" },
                { status: 400 }
            );
        }

        // Verify ownership
        const project = await getProject(projectId);
        if (!project) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Project not found" },
                { status: 404 }
            );
        }

        if (project.userId !== userId) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Unauthorized" },
                { status: 403 }
            );
        }

        // Delete files from storage
        await deleteProjectFiles(userId, projectId);

        // Delete project from Firestore
        await deleteProject(projectId);

        return NextResponse.json<ApiResponse<{ deleted: boolean }>>({
            success: true,
            data: { deleted: true },
        });
    } catch (error) {
        console.error("Delete project error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to delete project",
            },
            { status: 500 }
        );
    }
}
