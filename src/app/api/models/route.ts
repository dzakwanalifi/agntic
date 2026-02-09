export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
    createModel,
    getModel,
    getModelByShareSlug,
    getUserModels,
    deleteModel,
} from "@/lib/firebase/firestore";
import { uploadModel, deleteModelFiles } from "@/lib/firebase/storage";
import type { ApiResponse, Model } from "@/types";
import { v4 as uuidv4 } from "uuid";

export const runtime = "nodejs";

// GET /api/models?userId=xxx or /api/models?id=xxx or /api/models?slug=xxx
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const userId = searchParams.get("userId");
        const modelId = searchParams.get("id");
        const shareSlug = searchParams.get("slug");

        if (shareSlug) {
            const model = await getModelByShareSlug(shareSlug);
            if (!model) {
                return NextResponse.json<ApiResponse<null>>(
                    { success: false, error: "Model not found" },
                    { status: 404 }
                );
            }
            return NextResponse.json<ApiResponse<Model>>({
                success: true,
                data: model,
            });
        }

        if (modelId) {
            const model = await getModel(modelId);
            if (!model) {
                return NextResponse.json<ApiResponse<null>>(
                    { success: false, error: "Model not found" },
                    { status: 404 }
                );
            }
            return NextResponse.json<ApiResponse<Model>>({
                success: true,
                data: model,
            });
        }

        if (userId) {
            const models = await getUserModels(userId);
            return NextResponse.json<ApiResponse<Model[]>>({
                success: true,
                data: models,
            });
        }

        return NextResponse.json<ApiResponse<null>>(
            { success: false, error: "userId, id, or slug parameter required" },
            { status: 400 }
        );
    } catch (error) {
        console.error("Get models error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to get models",
            },
            { status: 500 }
        );
    }
}

// POST /api/models - Create and upload a new model
export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const modelJson = formData.get("modelJson") as string | null;
        const weightsBlob = formData.get("weights") as Blob | null;
        const userId = formData.get("userId") as string | null;
        const projectId = formData.get("projectId") as string | null;
        const name = formData.get("name") as string | null;
        const classes = formData.get("classes") as string | null;
        const accuracy = formData.get("accuracy") as string | null;
        const isPublic = formData.get("isPublic") === "true";

        if (!modelJson || !weightsBlob || !userId || !projectId || !name) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Missing required fields" },
                { status: 400 }
            );
        }

        const modelId = uuidv4();
        const weightsBuffer = Buffer.from(await weightsBlob.arrayBuffer());

        // Upload model files to storage
        const { modelUrl, weightsUrl } = await uploadModel(
            modelJson,
            weightsBuffer,
            userId,
            modelId
        );

        // Generate share slug if public
        const shareSlug = isPublic ? uuidv4().slice(0, 8) : undefined;

        // Create model record in Firestore
        const model = await createModel({
            id: modelId,
            projectId,
            userId,
            name,
            classes: classes ? JSON.parse(classes) : [],
            accuracy: accuracy ? parseFloat(accuracy) : 0,
            modelUrl,
            weightsUrl,
            isPublic,
            shareSlug,
        });

        return NextResponse.json<ApiResponse<Model>>({
            success: true,
            data: model,
        });
    } catch (error) {
        console.error("Create model error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to create model",
            },
            { status: 500 }
        );
    }
}

// DELETE /api/models?id=xxx&userId=xxx
export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const modelId = searchParams.get("id");
        const userId = searchParams.get("userId");

        if (!modelId || !userId) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "id and userId are required" },
                { status: 400 }
            );
        }

        // Verify ownership
        const model = await getModel(modelId);
        if (!model) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Model not found" },
                { status: 404 }
            );
        }

        if (model.userId !== userId) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Unauthorized" },
                { status: 403 }
            );
        }

        // Delete files from storage
        await deleteModelFiles(userId, modelId);

        // Delete model from Firestore
        await deleteModel(modelId);

        return NextResponse.json<ApiResponse<{ deleted: boolean }>>({
            success: true,
            data: { deleted: true },
        });
    } catch (error) {
        console.error("Delete model error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to delete model",
            },
            { status: 500 }
        );
    }
}
