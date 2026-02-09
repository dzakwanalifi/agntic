import * as tf from "@tensorflow/tfjs";
import { initTensorFlow } from "./tensorflow";
import type { ObjectDetection, DetectedObject } from "@tensorflow-models/coco-ssd";

// Model instances
interface MobileNetWrapper {
    model: tf.GraphModel;
    infer: (input: tf.Tensor | ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement, embedding?: boolean) => tf.Tensor;
    classify: (input: tf.Tensor | ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement, topk?: number) => Promise<{ className: string; probability: number }[]>;
}

let mobilenetWrapper: MobileNetWrapper | null = null;
let cocoSSDInstance: ObjectDetection | null = null;

// Settings
const INPUT_SIZE = 224;
const FEATURE_DIM = 1280; // MobileNetV2 (alpha 1.0) feature dimension

// Internal node for MobileNetV2 embeddings in GraphModel format
const V2_EMBEDDING_NODE = 'module_apply_default/MobilenetV2/Logits/AvgPool';

/**
 * MobileNetFeatureExtractor
 * A wrapper that mimics a tf.LayersModel for feature extraction
 * Handles both raw images and preprocessed tensors correctly
 */
class MobileNetFeatureExtractor {
    constructor(private wrapper: MobileNetWrapper) { }

    /**
     * Mimics the predict() method of a tf.LayersModel
     * Returns the 1280-dimensional feature vector
     */
    predict(input: tf.Tensor | ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement): tf.Tensor {
        return tf.tidy(() => {
            // Case 1: Input is already a tensor (likely preprocessed by trainer.ts)
            if (input instanceof tf.Tensor) {
                // We use execute() on the internal GraphModel to skip the wrapper's 
                // own preprocessing and target the correct node.
                const result = this.wrapper.model.execute(input, V2_EMBEDDING_NODE) as tf.Tensor;
                return result;
            }

            // Case 2: Input is raw pixels (ImageData, Image, Video, etc.)
            // We use the wrapper's optimized infer() method which handles conversion and normalization
            return this.wrapper.infer(input, true);
        });
    }

    dispose() {
        if (this.wrapper && this.wrapper.model) {
            this.wrapper.model.dispose();
        }
    }
}

/**
 * Internal helper to get the mobileNet wrapper from official package
 */
async function getWrapper(): Promise<MobileNetWrapper> {
    if (mobilenetWrapper) return mobilenetWrapper;
    await initTensorFlow();

    // Official package is the best practice for stable and CORS-friendly model loading
    const mobilenet = await import("@tensorflow-models/mobilenet");

    // Load MobileNetV2 with alpha 1.0
    mobilenetWrapper = await mobilenet.load({
        version: 2,
        alpha: 1.0
    }) as unknown as MobileNetWrapper;

    return mobilenetWrapper;
}

/**
 * Load MobileNetV2 feature extractor
 */
export async function loadMobileNet(): Promise<MobileNetFeatureExtractor> {
    const wrapper = await getWrapper();
    return new MobileNetFeatureExtractor(wrapper);
}

/**
 * Load COCO-SSD for object detection
 */
export async function loadCocoSSD() {
    if (cocoSSDInstance) return cocoSSDInstance;
    await initTensorFlow();
    const coco = await import("@tensorflow-models/coco-ssd");
    cocoSSDInstance = await coco.load();
    if (!cocoSSDInstance) throw new Error("Failed to load COCO-SSD");
    return cocoSSDInstance;
}

/**
 * Detect objects using COCO-SSD
 */
export async function detectObjects(
    imageData: ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement
): Promise<{ class: string, score: number, bbox: number[] }[]> {
    const model = await loadCocoSSD();
    if (!model) throw new Error("Detection model not loaded");
    const results = await model.detect(imageData);
    return results.map((r: DetectedObject) => ({
        class: r.class,
        score: r.score,
        bbox: r.bbox as number[]
    }));
}

/**
 * Extract features from an image
 */
export async function extractFeatures(
    imageData: ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement | tf.Tensor3D
): Promise<tf.Tensor1D> {
    const extractor = await loadMobileNet();
    return tf.tidy(() => {
        const features = extractor.predict(imageData) as tf.Tensor;
        return features.squeeze() as tf.Tensor1D;
    });
}

/**
 * Extract features from base64 image
 */
export async function extractFeaturesFromBase64(base64: string): Promise<tf.Tensor1D> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = async () => {
            try {
                const features = await extractFeatures(img);
                resolve(features);
            } catch (error) {
                reject(error);
            }
        };
        img.onerror = () => reject(new Error("Failed to load image"));
        img.src = base64.startsWith("data:") ? base64 : `data:image/jpeg;base64,${base64}`;
    });
}

/**
 * General image classification using the base model (1001 classes)
 */
export async function classifyWithMobileNet(
    imageData: ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement,
    topK: number = 5
) {
    const wrapper = await getWrapper();
    return await wrapper.classify(imageData, topK);
}

/**
 * Preprocess image for MobileNet (normalization to [-1, 1])
 */
export function preprocessImage(image: tf.Tensor3D): tf.Tensor4D {
    return tf.tidy(() => {
        const resized = tf.image.resizeBilinear(image, [INPUT_SIZE, INPUT_SIZE]);
        const normalized = resized.div(127.5).sub(1);
        return normalized.expandDims(0) as tf.Tensor4D;
    });
}

/**
 * Dispose models
 */
export function disposeMobileNet(): void {
    if (mobilenetWrapper) {
        if (mobilenetWrapper.model) mobilenetWrapper.model.dispose();
        mobilenetWrapper = null;
    }
}

export function disposeCocoSSD() {
    if (cocoSSDInstance) {
        cocoSSDInstance = null;
    }
}

export function getFeatureDimension(): number {
    return FEATURE_DIM;
}

export function getInputSize(): number {
    return INPUT_SIZE;
}
