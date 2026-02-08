import * as tf from "@tensorflow/tfjs";
import { loadMobileNet, extractFeatures, getInputSize } from "./mobilenet";
import { initTensorFlow } from "./tensorflow";

// ============================================
// Types
// ============================================

export interface Prediction {
    label: string;
    confidence: number;
}

export interface InferenceResult {
    topPrediction: Prediction;
    allPredictions: Prediction[];
    inferenceTimeMs: number;
}

// ============================================
// Inference Engine
// ============================================

let currentModel: tf.LayersModel | null = null;
let currentClasses: string[] = [];

/**
 * Load a trained model for inference
 */
export async function loadModelForInference(
    model: tf.LayersModel,
    classes: string[]
): Promise<void> {
    await initTensorFlow();
    await loadMobileNet(); // Pre-load MobileNet for feature extraction

    currentModel = model;
    currentClasses = classes;

    console.log(`Model loaded for inference with ${classes.length} classes`);
}

/**
 * Check if model is loaded
 */
export function isModelLoaded(): boolean {
    return currentModel !== null && currentClasses.length > 0;
}

/**
 * Get current classes
 */
export function getClasses(): string[] {
    return [...currentClasses];
}

/**
 * Run inference on ImageData
 */
export async function runInference(
    imageData: ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement
): Promise<InferenceResult> {
    if (!currentModel) {
        throw new Error("No model loaded for inference");
    }

    const startTime = performance.now();

    // Convert video to canvas if needed
    let inputData: ImageData | HTMLImageElement | HTMLCanvasElement;
    if (imageData instanceof HTMLVideoElement) {
        inputData = captureFrame(imageData);
    } else {
        inputData = imageData;
    }

    // Extract features using MobileNet
    const features = await extractFeatures(inputData);

    // Run classification
    const predictions = tf.tidy(() => {
        const input = features.expandDims(0) as tf.Tensor2D;
        return currentModel!.predict(input) as tf.Tensor2D;
    });

    // Get prediction values
    const predictionValues = await predictions.data();

    // Cleanup
    features.dispose();
    predictions.dispose();

    // Map to labels
    const allPredictions: Prediction[] = currentClasses.map((label, i) => ({
        label,
        confidence: predictionValues[i],
    }));

    // Sort by confidence
    allPredictions.sort((a, b) => b.confidence - a.confidence);

    const inferenceTimeMs = performance.now() - startTime;

    return {
        topPrediction: allPredictions[0],
        allPredictions,
        inferenceTimeMs,
    };
}

/**
 * Run inference on base64 image
 */
export async function runInferenceOnBase64(base64: string): Promise<InferenceResult> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";

        img.onload = async () => {
            try {
                const result = await runInference(img);
                resolve(result);
            } catch (error) {
                reject(error);
            }
        };

        img.onerror = () => reject(new Error("Failed to load image"));
        img.src = base64.startsWith("data:") ? base64 : `data:image/jpeg;base64,${base64}`;
    });
}

/**
 * Run inference on video frame
 */
export async function runInferenceOnVideo(video: HTMLVideoElement): Promise<InferenceResult> {
    return runInference(video);
}

/**
 * Preprocess frame from video element to canvas
 */
export function captureFrame(
    video: HTMLVideoElement,
    targetSize: number = getInputSize()
): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext("2d")!;

    // Calculate crop to maintain aspect ratio (center crop)
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    const size = Math.min(videoWidth, videoHeight);
    const x = (videoWidth - size) / 2;
    const y = (videoHeight - size) / 2;

    ctx.drawImage(video, x, y, size, size, 0, 0, targetSize, targetSize);

    return canvas;
}

/**
 * Dispose current model
 */
export function disposeInferenceModel(): void {
    if (currentModel) {
        currentModel.dispose();
        currentModel = null;
        currentClasses = [];
        console.log("Inference model disposed");
    }
}

// ============================================
// Real-time Inference Loop
// ============================================

let isRunning = false;
let animationFrameId: number | null = null;

export interface InferenceLoopCallbacks {
    onPrediction: (result: InferenceResult) => void;
    onError?: (error: Error) => void;
    onFPS?: (fps: number) => void;
}

/**
 * Start real-time inference loop on video element
 */
export function startInferenceLoop(
    video: HTMLVideoElement,
    callbacks: InferenceLoopCallbacks,
    targetFPS: number = 30
): void {
    if (isRunning) {
        console.warn("Inference loop already running");
        return;
    }

    if (!currentModel) {
        callbacks.onError?.(new Error("No model loaded"));
        return;
    }

    isRunning = true;
    const frameInterval = 1000 / targetFPS;
    let lastFrameTime = 0;
    let frameCount = 0;
    let lastFPSTime = performance.now();

    const loop = async (timestamp: number) => {
        if (!isRunning) return;

        // Throttle to target FPS
        if (timestamp - lastFrameTime < frameInterval) {
            animationFrameId = requestAnimationFrame(loop);
            return;
        }

        lastFrameTime = timestamp;

        try {
            const result = await runInferenceOnVideo(video);
            callbacks.onPrediction(result);

            // Calculate FPS
            frameCount++;
            if (timestamp - lastFPSTime >= 1000) {
                callbacks.onFPS?.(frameCount);
                frameCount = 0;
                lastFPSTime = timestamp;
            }
        } catch (error) {
            callbacks.onError?.(error as Error);
        }

        animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);
    console.log(`Inference loop started at ${targetFPS} FPS`);
}

/**
 * Stop inference loop
 */
export function stopInferenceLoop(): void {
    isRunning = false;
    if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
    console.log("Inference loop stopped");
}

/**
 * Check if inference loop is running
 */
export function isInferenceLoopRunning(): boolean {
    return isRunning;
}
