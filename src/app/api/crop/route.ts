export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { detectMultipleClasses } from "@/lib/gemini/agents/visionCropper";
import { uploadBase64Image } from "@/lib/firebase/storage";
import { addTrainingSamples, updateProject } from "@/lib/firebase/firestore";
import { checkRateLimit } from "@/lib/ml/limiter";
import type { ApiResponse, TrainingSample, CropResult } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 60;

interface CropRequest {
    projectId: string;
    userId: string;
    frames: Array<{
        imageBase64: string;
        timestamp: number;
        labels: string[];
    }>;
}

interface CropResponse {
    samplesCreated: number;
    samples: TrainingSample[];
    cropResults: CropResult[];
}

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
        const body: CropRequest = await request.json();
        const { projectId, userId, frames } = body;

        if (!projectId || !userId || !frames?.length) {
            return NextResponse.json<ApiResponse<null>>(
                { success: false, error: "Missing required fields" },
                { status: 400 }
            );
        }

        // Update project status
        await updateProject(projectId, { status: "cropping" });

        const allSamples: Omit<TrainingSample, "id" | "createdAt">[] = [];
        const allCropResults: CropResult[] = [];

        // Process each frame
        for (const frame of frames) {
            const { imageBase64, timestamp, labels } = frame;

            // Detect objects in frame using Gemini
            const result = await detectMultipleClasses(imageBase64, labels);
            allCropResults.push(result);

            // For each detected object, crop and save
            for (const obj of result.objects) {
                // Upload the image (for now, we upload the full frame)
                // In production, we'd crop the image using the bounding box
                const imageUrl = await uploadBase64Image(
                    imageBase64,
                    userId,
                    projectId,
                    obj.label
                );

                allSamples.push({
                    projectId,
                    classLabel: obj.label,
                    imageUrl,
                    boundingBox: obj.boundingBox,
                    timestamp,
                });
            }
        }

        // Save all samples to Firestore
        const savedSamples = await addTrainingSamples(allSamples);

        // Update project with sample counts
        const sampleCounts: Record<string, number> = {};
        for (const sample of savedSamples) {
            sampleCounts[sample.classLabel] = (sampleCounts[sample.classLabel] || 0) + 1;
        }

        await updateProject(projectId, {
            status: "cropped",
            classes: Object.entries(sampleCounts).map(([label, count]) => ({
                label,
                sampleCount: count,
            })),
        });

        return NextResponse.json<ApiResponse<CropResponse>>({
            success: true,
            data: {
                samplesCreated: savedSamples.length,
                samples: savedSamples,
                cropResults: allCropResults,
            },
        });
    } catch (error) {
        console.error("Crop error:", error);
        return NextResponse.json<ApiResponse<null>>(
            {
                success: false,
                error: error instanceof Error ? error.message : "Cropping failed",
            },
            { status: 500 }
        );
    }
}
