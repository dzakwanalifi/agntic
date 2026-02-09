// TensorFlow.js initialization
export {
    initTensorFlow,
    getBackend,
    cleanupMemory,
    getMemoryInfo,
    tf,
} from "./tensorflow";

// MobileNet feature extraction
export {
    loadMobileNet,
    loadCocoSSD,
    classifyWithMobileNet,
    detectObjects,
    extractFeatures,
    extractFeaturesFromBase64,
    getFeatureDimension,
    getInputSize,
    preprocessImage,
    disposeMobileNet,
} from "./mobilenet";

// Training pipeline
export {
    prepareDataset,
    shuffleDataset,
    createClassificationHead,
    trainModel,
    evaluateModel,
    DEFAULT_CONFIG,
    type TrainingConfig,
    type TrainingSample,
    type TrainingProgress,
    type TrainingResult,
} from "./trainer";

// Model I/O
export {
    exportModel,
    importModel,
    saveToIndexedDB,
    loadFromIndexedDB,
    deleteFromIndexedDB,
    listModelsInIndexedDB,
    exportModelAsFiles,
    modelToBase64,
    serializeModelForCloud,
    deserializeModelFromCloud,
    type ModelArtifacts,
    type StoredModel,
} from "./modelIO";

// Inference
export {
    loadModelForInference,
    isModelLoaded,
    getClasses,
    runInference,
    runInferenceOnBase64,
    runInferenceOnVideo,
    captureFrame,
    disposeInferenceModel,
    startInferenceLoop,
    stopInferenceLoop,
    isInferenceLoopRunning,
    type Prediction,
    type InferenceResult,
    type InferenceLoopCallbacks,
} from "./inference";
