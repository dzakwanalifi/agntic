// ============================================
// Project Types
// ============================================

export interface Project {
    id: string;
    userId: string;
    name: string;
    description?: string;
    status: ProjectStatus;
    createdAt: Date;
    updatedAt: Date;
    videoUrl?: string;
    classes: ClassInfo[];
    modelId?: string;
}

export type ProjectStatus =
    | "created"
    | "uploading"
    | "analyzing"
    | "analyzed"
    | "cropping"
    | "cropped"
    | "training"
    | "trained"
    | "deploying"
    | "completed"
    | "failed";

export interface ClassInfo {
    label: string;
    sampleCount: number;
    thumbnailUrl?: string;
}

// ============================================
// Video Analysis Types (from Gemini)
// ============================================

export interface DetectedClass {
    label: string;
    timestamps: Array<{
        start: number;
        end: number;
    }>;
    confidence: number;
}

export interface VideoAnalysisResult {
    classes: DetectedClass[];
    transcript: string;
    duration: number;
    frameCount: number;
}

// ============================================
// Vision Cropper Types (from Gemini)
// ============================================

export interface BoundingBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface DetectedObject {
    label: string;
    boundingBox: BoundingBox;
    confidence: number;
}

export interface CropResult {
    objects: DetectedObject[];
    imageWidth: number;
    imageHeight: number;
}

// ============================================
// Training Data Types
// ============================================

export interface TrainingSample {
    id: string;
    projectId: string;
    classLabel: string;
    imageUrl: string;
    boundingBox?: BoundingBox;
    timestamp?: number; // from video in seconds
    createdAt: Date;
}

export interface TrainingDataset {
    projectId: string;
    classes: string[];
    samples: TrainingSample[];
    totalSamples: number;
    samplesPerClass: Record<string, number>;
}

// ============================================
// Model Types
// ============================================

export interface Model {
    id: string;
    projectId: string;
    userId: string;
    name: string;
    classes: string[];
    accuracy: number;
    createdAt: string;
    updatedAt?: string;
    modelUrl: string;
    weightsUrl: string;
    thumbnailUrl?: string;
    isPublic?: boolean;
    shareSlug?: string;
}

export interface TrainingConfig {
    epochs: number;
    batchSize: number;
    learningRate: number;
    validationSplit: number;
    augmentation: AugmentationConfig;
}

export interface AugmentationConfig {
    rotation: number; // degrees
    zoom: [number, number]; // [min, max]
    horizontalFlip: boolean;
    brightness: [number, number]; // [min, max]
}

export interface TrainingProgress {
    epoch: number;
    totalEpochs: number;
    loss: number;
    accuracy: number;
    valLoss?: number;
    valAccuracy?: number;
}

// ============================================
// Agent Types
// ============================================

export type AgentStatus = "idle" | "working" | "done" | "error";

export interface AgentState {
    videoAnalyzer: AgentStatus;
    visionCropper: AgentStatus;
    mlEngineer: AgentStatus;
    deployer: AgentStatus;
}

export interface PipelineProgress {
    stage: keyof AgentState;
    status: AgentStatus;
    message: string;
    progress: number; // 0-100
    data?: unknown;
}

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
}

export interface PaginatedResponse<T> {
    items: T[];
    total: number;
    page: number;
    pageSize: number;
    hasMore: boolean;
}

// ============================================
// User Types
// ============================================

export interface User {
    uid: string;
    email: string;
    displayName?: string;
    photoURL?: string;
    createdAt: Date;
}
