import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

// Singleton FFmpeg instance
let ffmpeg: FFmpeg | null = null;
let isLoaded = false;

/**
 * Load FFmpeg WASM (call once on app init)
 */
export async function loadFFmpeg(): Promise<FFmpeg> {
    if (ffmpeg && isLoaded) {
        return ffmpeg;
    }

    ffmpeg = new FFmpeg();

    // Load FFmpeg core from CDN
    const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm";
    await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
    });

    isLoaded = true;
    console.log("FFmpeg loaded successfully");
    return ffmpeg;
}

/**
 * Get video duration in seconds
 */
export async function getVideoDuration(videoBlob: Blob): Promise<number> {
    return new Promise((resolve, reject) => {
        const video = document.createElement("video");
        video.preload = "metadata";
        video.src = URL.createObjectURL(videoBlob);

        video.onloadedmetadata = () => {
            URL.revokeObjectURL(video.src);
            resolve(video.duration);
        };

        video.onerror = () => {
            URL.revokeObjectURL(video.src);
            reject(new Error("Failed to load video metadata"));
        };
    });
}

/**
 * Extract a single frame from video at specific timestamp
 */
export async function extractFrame(
    videoBlob: Blob,
    timestamp: number, // in seconds
    format: "jpeg" | "png" = "jpeg"
): Promise<Blob> {
    const ff = await loadFFmpeg();

    // Write video to FFmpeg filesystem
    const videoData = await fetchFile(videoBlob);
    await ff.writeFile("input.mp4", videoData);

    // Extract frame at timestamp
    const outputName = `frame.${format}`;
    await ff.exec([
        "-ss",
        timestamp.toFixed(3),
        "-i",
        "input.mp4",
        "-frames:v",
        "1",
        "-q:v",
        "2",
        outputName,
    ]);

    // Read output file
    const data = await ff.readFile(outputName);
    const mimeType = format === "png" ? "image/png" : "image/jpeg";

    // Cleanup
    await ff.deleteFile("input.mp4");
    await ff.deleteFile(outputName);

    // Convert FileData to proper Uint8Array for Blob
    const uint8Data = data instanceof Uint8Array ? data : new TextEncoder().encode(data as string);
    return new Blob([uint8Data.slice().buffer], { type: mimeType });
}

/**
 * Extract multiple frames at given timestamps
 */
export async function extractFrames(
    videoBlob: Blob,
    timestamps: number[], // in seconds
    format: "jpeg" | "png" = "jpeg",
    onProgress?: (current: number, total: number) => void
): Promise<Array<{ timestamp: number; blob: Blob }>> {
    const frames: Array<{ timestamp: number; blob: Blob }> = [];

    for (let i = 0; i < timestamps.length; i++) {
        const timestamp = timestamps[i];
        onProgress?.(i + 1, timestamps.length);

        try {
            const frameBlob = await extractFrame(videoBlob, timestamp, format);
            frames.push({ timestamp, blob: frameBlob });
        } catch (error) {
            console.warn(`Failed to extract frame at ${timestamp}s:`, error);
        }
    }

    return frames;
}

/**
 * Extract frames at regular intervals
 */
export async function extractFramesAtInterval(
    videoBlob: Blob,
    intervalSeconds: number = 1,
    maxFrames: number = 30,
    onProgress?: (current: number, total: number) => void
): Promise<Array<{ timestamp: number; blob: Blob }>> {
    const duration = await getVideoDuration(videoBlob);
    const timestamps: number[] = [];

    for (let t = 0; t < duration && timestamps.length < maxFrames; t += intervalSeconds) {
        timestamps.push(t);
    }

    return extractFrames(videoBlob, timestamps, "jpeg", onProgress);
}

/**
 * Compress video to reduce file size
 */
export async function compressVideo(
    videoBlob: Blob,
    quality: "low" | "medium" | "high" = "medium"
): Promise<Blob> {
    const ff = await loadFFmpeg();

    // Quality presets (CRF: lower = better quality, higher = smaller size)
    const crfMap = {
        low: "32",
        medium: "28",
        high: "23",
    };

    const videoData = await fetchFile(videoBlob);
    await ff.writeFile("input.mp4", videoData);

    // Compress with H.264
    await ff.exec([
        "-i",
        "input.mp4",
        "-c:v",
        "libx264",
        "-crf",
        crfMap[quality],
        "-preset",
        "fast",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "output.mp4",
    ]);

    const data = await ff.readFile("output.mp4");

    // Cleanup
    await ff.deleteFile("input.mp4");
    await ff.deleteFile("output.mp4");

    // Convert FileData to proper Uint8Array for Blob
    const uint8Data = data instanceof Uint8Array ? data : new TextEncoder().encode(data as string);
    return new Blob([uint8Data.slice().buffer], { type: "video/mp4" });
}

/**
 * Convert Blob to base64 string
 */
export function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result as string;
            // Remove data URL prefix
            const base64 = result.split(",")[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

/**
 * Convert base64 to Blob
 */
export function base64ToBlob(base64: string, mimeType: string): Blob {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);

    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }

    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
}
