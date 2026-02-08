import * as tf from "@tensorflow/tfjs";

// Track initialization
let isInitialized = false;

/**
 * Initialize TensorFlow.js with WebGL backend
 */
export async function initTensorFlow(): Promise<void> {
    if (isInitialized) return;

    // Try WebGL first (fastest), fallback to WASM, then CPU
    try {
        await tf.setBackend("webgl");
        await tf.ready();
        console.log("TensorFlow.js initialized with WebGL backend");
    } catch {
        try {
            await tf.setBackend("wasm");
            await tf.ready();
            console.log("TensorFlow.js initialized with WASM backend");
        } catch {
            await tf.setBackend("cpu");
            await tf.ready();
            console.log("TensorFlow.js initialized with CPU backend");
        }
    }

    isInitialized = true;
}

/**
 * Get current backend name
 */
export function getBackend(): string {
    return tf.getBackend() || "unknown";
}

/**
 * Dispose all tensors and reset memory
 */
export function cleanupMemory(): void {
    tf.disposeVariables();
    console.log("TensorFlow memory cleaned");
}

/**
 * Get memory info
 */
export function getMemoryInfo(): { numTensors: number; numBytes: number } {
    const info = tf.memory();
    return {
        numTensors: info.numTensors,
        numBytes: info.numBytes,
    };
}

// Re-export tf for convenience
export { tf };
