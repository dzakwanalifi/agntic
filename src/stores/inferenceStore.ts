import { create } from "zustand";

interface Prediction {
    label: string;
    confidence: number;
}

interface InferenceState {
    // Model info
    modelId: string | null;
    modelName: string | null;
    classes: string[];
    isModelLoaded: boolean;

    // Inference status
    isRunning: boolean;
    fps: number;
    latency: number; // ms

    // Predictions
    currentPrediction: Prediction | null;
    allPredictions: Prediction[];
    predictionHistory: Prediction[];

    // Camera
    isCameraActive: boolean;

    // Error
    error: string | null;

    // Actions
    setModelInfo: (id: string, name: string, classes: string[]) => void;
    setModelLoaded: (loaded: boolean) => void;

    setRunning: (running: boolean) => void;
    setFps: (fps: number) => void;
    setLatency: (latency: number) => void;

    setPrediction: (prediction: Prediction, all: Prediction[]) => void;
    clearPrediction: () => void;

    setCameraActive: (active: boolean) => void;
    setError: (error: string | null) => void;

    resetInference: () => void;
}

const initialState = {
    modelId: null,
    modelName: null,
    classes: [] as string[],
    isModelLoaded: false,
    isRunning: false,
    fps: 0,
    latency: 0,
    currentPrediction: null,
    allPredictions: [] as Prediction[],
    predictionHistory: [] as Prediction[],
    isCameraActive: false,
    error: null
};

export const useInferenceStore = create<InferenceState>((set) => ({
    ...initialState,

    setModelInfo: (modelId, modelName, classes) => set({
        modelId, modelName, classes
    }),

    setModelLoaded: (isModelLoaded) => set({ isModelLoaded }),

    setRunning: (isRunning) => set({ isRunning }),

    setFps: (fps) => set({ fps }),

    setLatency: (latency) => set({ latency }),

    setPrediction: (prediction, all) => set((state) => ({
        currentPrediction: prediction,
        allPredictions: all,
        predictionHistory: [
            prediction,
            ...state.predictionHistory
        ].slice(0, 30) // Keep last 30 predictions
    })),

    clearPrediction: () => set({
        currentPrediction: null,
        allPredictions: []
    }),

    setCameraActive: (isCameraActive) => set({ isCameraActive }),

    setError: (error) => set({ error }),

    resetInference: () => set(initialState)
}));

export default useInferenceStore;
