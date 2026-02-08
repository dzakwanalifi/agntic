import { adminBucket } from "./admin";
import { v4 as uuidv4 } from "uuid";

// ============================================
// Video Storage
// ============================================

/**
 * Upload a video file to Firebase Storage
 */
export async function uploadVideo(
    buffer: Buffer,
    userId: string,
    projectId: string,
    mimeType: string = "video/mp4"
): Promise<string> {
    const extension = mimeType === "video/webm" ? "webm" : "mp4";
    const filename = `videos/${userId}/${projectId}/${uuidv4()}.${extension}`;
    const file = adminBucket.file(filename);

    await file.save(buffer, {
        metadata: {
            contentType: mimeType,
        },
    });

    // Make file publicly accessible
    await file.makePublic();

    return `https://storage.googleapis.com/${adminBucket.name}/${filename}`;
}

/**
 * Get a signed URL for temporary access
 */
export async function getSignedUrl(
    path: string,
    expiresInMinutes: number = 60
): Promise<string> {
    const file = adminBucket.file(path);
    const [url] = await file.getSignedUrl({
        action: "read",
        expires: Date.now() + expiresInMinutes * 60 * 1000,
    });
    return url;
}

// ============================================
// Image Storage
// ============================================

/**
 * Upload a cropped training image
 */
export async function uploadTrainingImage(
    buffer: Buffer,
    userId: string,
    projectId: string,
    classLabel: string,
    mimeType: string = "image/jpeg"
): Promise<string> {
    const extension = mimeType === "image/png" ? "png" : "jpeg";
    const filename = `training/${userId}/${projectId}/${classLabel}/${uuidv4()}.${extension}`;
    const file = adminBucket.file(filename);

    await file.save(buffer, {
        metadata: {
            contentType: mimeType,
        },
    });

    await file.makePublic();

    return `https://storage.googleapis.com/${adminBucket.name}/${filename}`;
}

/**
 * Upload a base64 encoded image
 */
export async function uploadBase64Image(
    base64Data: string,
    userId: string,
    projectId: string,
    classLabel: string
): Promise<string> {
    // Remove data URL prefix if present
    const base64Clean = base64Data.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Clean, "base64");

    // Detect mime type from data URL or default to JPEG
    const mimeType = base64Data.includes("image/png") ? "image/png" : "image/jpeg";

    return uploadTrainingImage(buffer, userId, projectId, classLabel, mimeType);
}

// ============================================
// Model Storage
// ============================================

/**
 * Upload a trained model (JSON + weights)
 */
export async function uploadModel(
    modelJson: string,
    weightsBuffer: Buffer,
    userId: string,
    modelId: string
): Promise<{ modelUrl: string; weightsUrl: string }> {
    const basePath = `models/${userId}/${modelId}`;

    // Upload model.json
    const jsonFile = adminBucket.file(`${basePath}/model.json`);
    await jsonFile.save(modelJson, {
        metadata: {
            contentType: "application/json",
        },
    });
    await jsonFile.makePublic();

    // Upload weights.bin
    const weightsFile = adminBucket.file(`${basePath}/weights.bin`);
    await weightsFile.save(weightsBuffer, {
        metadata: {
            contentType: "application/octet-stream",
        },
    });
    await weightsFile.makePublic();

    return {
        modelUrl: `https://storage.googleapis.com/${adminBucket.name}/${basePath}/model.json`,
        weightsUrl: `https://storage.googleapis.com/${adminBucket.name}/${basePath}/weights.bin`,
    };
}

/**
 * Upload a single file (for model JSON or weights)
 */
export async function uploadModelFile(
    buffer: Buffer,
    path: string
): Promise<string> {
    const file = adminBucket.file(path);
    const contentType = path.endsWith(".json")
        ? "application/json"
        : "application/octet-stream";

    await file.save(buffer, {
        metadata: { contentType },
    });
    await file.makePublic();

    return `https://storage.googleapis.com/${adminBucket.name}/${path}`;
}

// ============================================
// Cleanup
// ============================================

/**
 * Delete all files for a project
 */
export async function deleteProjectFiles(
    userId: string,
    projectId: string
): Promise<void> {
    const prefixes = [
        `videos/${userId}/${projectId}/`,
        `training/${userId}/${projectId}/`,
    ];

    for (const prefix of prefixes) {
        await adminBucket.deleteFiles({ prefix });
    }
}

/**
 * Delete a model's files
 */
export async function deleteModelFiles(
    userId: string,
    modelId: string
): Promise<void> {
    await adminBucket.deleteFiles({
        prefix: `models/${userId}/${modelId}/`,
    });
}
