import * as tf from "@tensorflow/tfjs";
import { initTensorFlow } from "./tensorflow";

// MobileNet model instance
let mobilenetModel: tf.LayersModel | null = null;
let featureExtractor: tf.LayersModel | null = null;

// MobileNet input size
const INPUT_SIZE = 224;
const FEATURE_DIM = 1024; // MobileNetV2 feature dimension

/**
 * Load MobileNet model from TensorFlow Hub
 * Creates a feature extractor from the penultimate layer
 */
export async function loadMobileNet(): Promise<tf.LayersModel> {
    if (featureExtractor) {
        return featureExtractor;
    }

    await initTensorFlow();

    console.log("Loading MobileNetV2...");

    // Load MobileNetV2 from TensorFlow.js model
    mobilenetModel = await tf.loadLayersModel(
        "https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v2_1.0_224/model.json"
    );

    // Get feature extractor (up to global average pooling layer)
    // Find the layer before softmax
    const featureLayer = mobilenetModel.getLayer("global_average_pooling2d");
    featureExtractor = tf.model({
        inputs: mobilenetModel.inputs,
        outputs: featureLayer.output as tf.SymbolicTensor,
    });

    console.log("MobileNetV2 loaded successfully");
    return featureExtractor;
}

/**
 * Preprocess image for MobileNet
 * Resizes to 224x224 and normalizes to [-1, 1]
 */
export function preprocessImage(image: tf.Tensor3D): tf.Tensor4D {
    return tf.tidy(() => {
        // Resize to 224x224
        const resized = tf.image.resizeBilinear(image, [INPUT_SIZE, INPUT_SIZE]);

        // Normalize to [-1, 1] (MobileNet expects this)
        const normalized = resized.div(127.5).sub(1);

        // Add batch dimension
        return normalized.expandDims(0) as tf.Tensor4D;
    });
}

/**
 * Extract features from an image using MobileNet
 */
export async function extractFeatures(
    imageData: ImageData | HTMLImageElement | HTMLCanvasElement
): Promise<tf.Tensor1D> {
    const model = await loadMobileNet();

    return tf.tidy(() => {
        // Convert to tensor
        let imageTensor: tf.Tensor3D;

        if (imageData instanceof ImageData) {
            imageTensor = tf.browser.fromPixels(imageData);
        } else {
            imageTensor = tf.browser.fromPixels(imageData);
        }

        // Preprocess
        const preprocessed = preprocessImage(imageTensor);

        // Extract features
        const features = model.predict(preprocessed) as tf.Tensor2D;

        // Remove batch dimension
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
        img.src = `data:image/jpeg;base64,${base64}`;
    });
}

/**
 * Get the feature dimension
 */
export function getFeatureDimension(): number {
    return FEATURE_DIM;
}

/**
 * Get input size required by MobileNet
 */
export function getInputSize(): number {
    return INPUT_SIZE;
}

/**
 * Dispose MobileNet model to free memory
 */
export function disposeMobileNet(): void {
    if (featureExtractor) {
        featureExtractor.dispose();
        featureExtractor = null;
    }
    if (mobilenetModel) {
        mobilenetModel.dispose();
        mobilenetModel = null;
    }
    console.log("MobileNet disposed");
}
