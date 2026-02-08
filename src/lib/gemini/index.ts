// Gemini client
export { gemini, MODEL } from "./client";

// Orchestrator
export {
    runPipeline,
    getInitialAgentState,
    calculateOverallProgress,
    type PipelineResult,
} from "./orchestrator";

// Agents
export {
    analyzeVideoFromUri,
    analyzeVideoFromBase64,
    analyzeVideoFile,
    uploadVideoFile,
    type DetectedClass,
    type VideoAnalysisResult,
} from "./agents/videoAnalyzer";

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

export {
    suggestHyperparameters,
    getTrainingAdvice,
    analyzeTrainingResults,
    type DatasetStats,
    type HyperparameterSuggestion,
    type TrainingAdvice,
} from "./agents/mlEngineer";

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
