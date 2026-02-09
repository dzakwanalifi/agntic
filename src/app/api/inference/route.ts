export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getModel, getProject } from "@/lib/firebase/firestore";
import { checkRateLimit } from "@/lib/ml/limiter";

export const runtime = "nodejs";

// Get model info for inference
export async function GET(request: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(request);
    if (!success) {
        return NextResponse.json(
            { error },
            { status: 429 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);
        const modelId = searchParams.get("modelId");
        const projectId = searchParams.get("projectId");

        if (!modelId && !projectId) {
            return NextResponse.json(
                { error: "Model ID or Project ID required" },
                { status: 400 }
            );
        }

        let model;

        if (modelId) {
            model = await getModel(modelId);
        } else if (projectId) {
            const project = await getProject(projectId);
            if (project?.modelId) {
                model = await getModel(project.modelId);
            }
        }

        if (!model) {
            return NextResponse.json({ error: "Model not found" }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            model: {
                id: model.id,
                name: model.name,
                classes: model.classes,
                accuracy: model.accuracy,
                modelUrl: model.modelUrl,
                weightsUrl: model.weightsUrl,
                createdAt: model.createdAt,
            },
        });
    } catch (error) {
        console.error("Get model error:", error);
        return NextResponse.json(
            { error: `Failed to get model: ${error}` },
            { status: 500 }
        );
    }
}

// Inference is done client-side with TensorFlow.js
// This endpoint just provides model metadata
// The client will load the model directly from modelUrl/weightsUrl
