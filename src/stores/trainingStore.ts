import { create } from "zustand";

interface TrainingSample {
    id: string;
    label: string;
    imageData: string; // base64
}

type TrainingPhase = "idle" | "preparing" | "training" | "evaluating" | "complete" | "error";

interface TrainingHistory {
    epoch: number;
    loss: number;
    accuracy: number;
    valLoss?: number;
    valAccuracy?: number;
}

interface TrainingState {
    // Samples
    samples: TrainingSample[];

    // Training config
    epochs: number;
    learningRate: number;
    batchSize: number;

    // Training status
    phase: TrainingPhase;
    currentEpoch: number;
    progress: number; // 0-100

    // Results
    history: TrainingHistory[];
    finalAccuracy: number | null;

    // Error
    error: string | null;

    // Actions
    addSample: (sample: TrainingSample) => void;
    removeSample: (id: string) => void;
    clearSamples: () => void;
    getSamplesByClass: () => Record<string, TrainingSample[]>;

    setConfig: (config: { epochs?: number; learningRate?: number; batchSize?: number }) => void;

    setPhase: (phase: TrainingPhase) => void;
    setProgress: (progress: number, epoch?: number) => void;
    addHistoryEntry: (entry: TrainingHistory) => void;

    setResult: (accuracy: number) => void;
    setError: (error: string | null) => void;

    resetTraining: () => void;
}

const initialState = {
    samples: [] as TrainingSample[],
    epochs: 10,
    learningRate: 0.001,
    batchSize: 16,
    phase: "idle" as TrainingPhase,
    currentEpoch: 0,
    progress: 0,
    history: [] as TrainingHistory[],
    finalAccuracy: null,
    error: null
};

export const useTrainingStore = create<TrainingState>((set, get) => ({
    ...initialState,

    addSample: (sample) => set((state) => ({
        samples: [...state.samples, sample]
    })),

    removeSample: (id) => set((state) => ({
        samples: state.samples.filter(s => s.id !== id)
    })),

    clearSamples: () => set({ samples: [] }),

    getSamplesByClass: () => {
        const samples = get().samples;
        return samples.reduce((acc, sample) => {
            if (!acc[sample.label]) acc[sample.label] = [];
            acc[sample.label].push(sample);
            return acc;
        }, {} as Record<string, TrainingSample[]>);
    },

    setConfig: (config) => set((state) => ({
        epochs: config.epochs ?? state.epochs,
        learningRate: config.learningRate ?? state.learningRate,
        batchSize: config.batchSize ?? state.batchSize
    })),

    setPhase: (phase) => set({ phase }),

    setProgress: (progress, epoch) => set((state) => ({
        progress,
        currentEpoch: epoch ?? state.currentEpoch
    })),

    addHistoryEntry: (entry) => set((state) => ({
        history: [...state.history, entry]
    })),

    setResult: (finalAccuracy) => set({
        finalAccuracy,
        phase: "complete"
    }),

    setError: (error) => set({
        error,
        phase: error ? "error" : "idle"
    }),

    resetTraining: () => set({
        phase: "idle",
        currentEpoch: 0,
        progress: 0,
        history: [],
        finalAccuracy: null,
        error: null
    })
}));

export default useTrainingStore;
