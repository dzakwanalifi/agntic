export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getTrainingSamples, updateProject, createModel } from "@/lib/firebase/firestore";
import { uploadModelFile } from "@/lib/firebase/storage";
import { checkRateLimit } from "@/lib/ml/limiter";
import { v4 as uuidv4 } from "uuid";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes for training

// Training is done client-side with TensorFlow.js
// This endpoint saves the trained model to Firebase

export async function POST(request: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(request);
    if (!success) {
        return NextResponse.json({ error }, { status: 429 });
    }

    try {
        const body = await request.json();
        const { projectId, userId, modelJson, weightsBase64, classes, accuracy, name } = body;

        if (!projectId || !userId || !modelJson || !weightsBase64 || !classes || !name) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const modelId = uuidv4();

        // Convert base64 weights to buffer
        const weightsBuffer = Buffer.from(weightsBase64, "base64");

        // Upload model JSON
        const modelJsonBuffer = Buffer.from(JSON.stringify(modelJson));
        const modelJsonPath = `models/${userId}/${projectId}/${modelId}/model.json`;
        const modelJsonUrl = await uploadModelFile(modelJsonBuffer, modelJsonPath);

        // Upload weights
        const weightsPath = `models/${userId}/${projectId}/${modelId}/weights.bin`;
        const weightsUrl = await uploadModelFile(weightsBuffer, weightsPath);

        // Create model record in Firestore
        await createModel({
            id: modelId,
            projectId,
            userId,
            name,
            classes,
            accuracy,
            modelUrl: modelJsonUrl,
            weightsUrl,
        });

        // Update project status
        await updateProject(projectId, {
            status: "trained",
            modelId,
        });

        return NextResponse.json({
            success: true,
            modelId,
            modelUrl: modelJsonUrl,
            weightsUrl,
        });
    } catch (error) {
        console.error("Training save error:", error);
        return NextResponse.json(
            { error: `Failed to save model: ${error}` },
            { status: 500 }
        );
    }
}

// Get training samples for a project
export async function GET(request: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(request);
    if (!success) {
        return NextResponse.json({ error }, { status: 429 });
    }

    try {
        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get("projectId");

        if (!projectId) {
            return NextResponse.json({ error: "Project ID required" }, { status: 400 });
        }

        const samples = await getTrainingSamples(projectId);

        return NextResponse.json({
            success: true,
            samples,
            count: samples.length,
        });
    } catch (error) {
        console.error("Get samples error:", error);
        return NextResponse.json(
            { error: `Failed to get samples: ${error}` },
            { status: 500 }
        );
    }
}
