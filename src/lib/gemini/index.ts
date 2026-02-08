// Gemini client
export { gemini, MODEL } from "./client";

// Orchestrator
export {
    runPipeline,
    getInitialAgentState,
    calculateOverallProgress,
    type PipelineResult,
} from "./orchestrator";

// Video Analyzer Agent
export {
    analyzeVideoFromUri,
    analyzeVideoFromBase64,
    uploadVideoFile,
    processVideoForTraining,
    extractTrainingSamples,
    type ExtractedSample,
    type VideoAnalysisResult,
    type AgenticExtractionResult,
} from "./agents/videoAnalyzer";

// Vision Cropper Agent
export {
    detectObjects,
    detectMultipleClasses,
    assessImageQuality,
    denormalizeBoundingBox,
    type BoundingBox,
    type DetectedObject,
    type CropResult,
    type ImageQualityResult,
} from "./agents/visionCropper";

// ML Engineer Agent
export {
    suggestHyperparameters,
    getTrainingAdvice,
    analyzeTrainingResults,
    type DatasetStats,
    type HyperparameterSuggestion,
    type TrainingAdvice,
} from "./agents/mlEngineer";

// Deployer Agent
export {
    validateModel,
    generateDeploymentConfig,
    generateShareableLink,
    generateModelDocumentation,
    checkDeploymentRequirements,
    type ModelMetadata,
    type ValidationResult,
    type DeploymentConfig,
    type ShareableLink,
} from "./agents/deployer";
