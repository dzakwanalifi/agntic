import * as tf from "@tensorflow/tfjs";

// ============================================
// Model Export/Import
// ============================================

export interface ModelArtifacts {
    modelJson: object;
    weights: ArrayBuffer;
}

/**
 * Export model to JSON and weights buffer
 */
export async function exportModel(model: tf.LayersModel): Promise<ModelArtifacts> {
    // Use a simpler approach with model.save
    let capturedArtifacts: tf.io.ModelArtifacts | null = null;

    await model.save(
        tf.io.withSaveHandler(async (artifacts) => {
            capturedArtifacts = artifacts;
            return {
                modelArtifactsInfo: {
                    dateSaved: new Date(),
                    modelTopologyType: "JSON" as const,
                },
            };
        })
    );

    if (!capturedArtifacts) {
        throw new Error("Failed to export model");
    }

    const artifacts = capturedArtifacts as tf.io.ModelArtifacts;

    const modelJson = {
        modelTopology: artifacts.modelTopology,
        weightsManifest: [
            {
                paths: ["weights.bin"],
                weights: artifacts.weightSpecs,
            },
        ],
        format: "layers-model",
        generatedBy: "agntic",
        convertedBy: null,
    };

    return {
        modelJson,
        weights: artifacts.weightData as ArrayBuffer,
    };
}

/**
 * Import model from JSON and weights
 */
export async function importModel(
    modelJson: object,
    weights: ArrayBuffer
): Promise<tf.LayersModel> {
    const modelArtifacts: tf.io.ModelArtifacts = {
        modelTopology: (modelJson as { modelTopology: object }).modelTopology,
        weightSpecs: ((modelJson as { weightsManifest: Array<{ weights: tf.io.WeightsManifestEntry[] }> }).weightsManifest[0]).weights,
        weightData: weights,
    };

    return tf.loadLayersModel(
        tf.io.fromMemory(modelArtifacts)
    );
}

// ============================================
// IndexedDB Storage
// ============================================

const DB_NAME = "agntic-models";
const STORE_NAME = "models";
const DB_VERSION = 1;

/**
 * Open IndexedDB
 */
function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);

        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: "id" });
            }
        };
    });
}

export interface StoredModel {
    id: string;
    name: string;
    classes: string[];
    accuracy: number;
    createdAt: string;
    modelJson: object;
    weights: ArrayBuffer;
}

/**
 * Save model to IndexedDB
 */
export async function saveToIndexedDB(
    id: string,
    name: string,
    model: tf.LayersModel,
    classes: string[],
    accuracy: number
): Promise<void> {
    const db = await openDB();
    const { modelJson, weights } = await exportModel(model);

    const storedModel: StoredModel = {
        id,
        name,
        classes,
        accuracy,
        createdAt: new Date().toISOString(),
        modelJson,
        weights,
    };

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const request = store.put(storedModel);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            console.log(`Model saved to IndexedDB: ${id}`);
            resolve();
        };
    });
}

/**
 * Load model from IndexedDB
 */
export async function loadFromIndexedDB(id: string): Promise<{
    model: tf.LayersModel;
    classes: string[];
    accuracy: number;
    name: string;
} | null> {
    const db = await openDB();

    const storedModel = await new Promise<StoredModel | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const request = store.get(id);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    });

    if (!storedModel) {
        return null;
    }

    const model = await importModel(storedModel.modelJson, storedModel.weights);

    return {
        model,
        classes: storedModel.classes,
        accuracy: storedModel.accuracy,
        name: storedModel.name,
    };
}

/**
 * Delete model from IndexedDB
 */
export async function deleteFromIndexedDB(id: string): Promise<void> {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const request = store.delete(id);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            console.log(`Model deleted from IndexedDB: ${id}`);
            resolve();
        };
    });
}

/**
 * List all models in IndexedDB
 */
export async function listModelsInIndexedDB(): Promise<
    Array<{
        id: string;
        name: string;
        classes: string[];
        accuracy: number;
        createdAt: string;
    }>
> {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const models = request.result.map((m: StoredModel) => ({
                id: m.id,
                name: m.name,
                classes: m.classes,
                accuracy: m.accuracy,
                createdAt: m.createdAt,
            }));
            resolve(models);
        };
    });
}

// ============================================
// File Export
// ============================================

/**
 * Export model as downloadable files
 */
export async function exportModelAsFiles(
    model: tf.LayersModel,
    name: string,
    classes: string[]
): Promise<void> {
    const { modelJson, weights } = await exportModel(model);

    // Add metadata
    const fullModelJson = {
        ...modelJson,
        agnticMetadata: {
            name,
            classes,
            exportedAt: new Date().toISOString(),
        },
    };

    // Create JSON blob
    const jsonBlob = new Blob([JSON.stringify(fullModelJson, null, 2)], {
        type: "application/json",
    });

    // Create weights blob
    const weightsBlob = new Blob([weights], {
        type: "application/octet-stream",
    });

    // Download JSON
    const jsonUrl = URL.createObjectURL(jsonBlob);
    const jsonLink = document.createElement("a");
    jsonLink.href = jsonUrl;
    jsonLink.download = `${name}-model.json`;
    jsonLink.click();
    URL.revokeObjectURL(jsonUrl);

    // Download weights
    const weightsUrl = URL.createObjectURL(weightsBlob);
    const weightsLink = document.createElement("a");
    weightsLink.href = weightsUrl;
    weightsLink.download = `${name}-weights.bin`;
    weightsLink.click();
    URL.revokeObjectURL(weightsUrl);
}

/**
 * Convert model artifacts to base64 for upload
 */
export async function modelToBase64(model: tf.LayersModel): Promise<{
    modelJson: string;
    weightsBase64: string;
}> {
    const { modelJson, weights } = await exportModel(model);

    // Convert weights ArrayBuffer to base64 efficiently
    const uint8 = new Uint8Array(weights);
    let binary = "";
    const len = uint8.byteLength;
    const CHUNK_SIZE = 0x8000; // 32KB chunks to avoid stack limits

    for (let i = 0; i < len; i += CHUNK_SIZE) {
        binary += String.fromCharCode.apply(null, Array.from(uint8.subarray(i, i + CHUNK_SIZE)));
    }
    const weightsBase64 = btoa(binary);

    return {
        modelJson: JSON.stringify(modelJson),
        weightsBase64,
    };
}

/**
 * Serialize model for cloud storage
 */
export async function serializeModelForCloud(
    model: tf.LayersModel,
    classes: string[]
) {
    const { modelJson, weightsBase64 } = await modelToBase64(model);
    return {
        modelJson,
        weightsBase64,
        classes,
        timestamp: Date.now()
    };
}

interface CloudModelBundle {
    modelJson?: string | object;
    weightsBase64?: string;
    class_name?: string;
    modelTopology?: object;
    classes?: string[];
    timestamp?: number;
}

/**
 * Deserialize model from cloud storage data
 */
export async function deserializeModelFromCloud(data: CloudModelBundle) {
    if (!data) throw new Error("No model data provided");

    // Detect if we received a raw Keras JSON instead of our bundle
    const isRawKeras = data.class_name === "Sequential" || !!data.modelTopology;

    if (isRawKeras || !data.modelJson || !data.weightsBase64) {
        console.error("Incompatible model format detected:", {
            isRawKeras,
            hasModelJson: !!data.modelJson,
            hasWeights: !!data.weightsBase64
        });
        throw new Error("Invalid model format. This project contains an older or partial brain that is incompatible. Please retrain and redeploy.");
    }

    const modelJson = typeof data.modelJson === 'string'
        ? JSON.parse(data.modelJson)
        : data.modelJson;

    // Memory efficient base64 decoding for large weights
    const binary = atob(data.weightsBase64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    const weightsBuffer = bytes.buffer;

    return await importModel(modelJson, weightsBuffer);
}
