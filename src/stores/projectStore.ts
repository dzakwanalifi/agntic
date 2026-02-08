import { create } from "zustand";

interface ClassInfo {
    name: string;
    sampleCount: number;
    color: string;
}

interface ProjectState {
    // Project info
    projectId: string | null;
    projectName: string;

    // Classes
    classes: ClassInfo[];

    // Status
    isAnalyzing: boolean;
    isTraining: boolean;
    analysisProgress: number;
    trainingProgress: number;

    // Training results
    accuracy: number | null;
    modelId: string | null;

    // Actions
    setProjectId: (id: string | null) => void;
    setProjectName: (name: string) => void;

    addClass: (name: string) => void;
    removeClass: (name: string) => void;
    updateClassSampleCount: (name: string, count: number) => void;
    clearClasses: () => void;

    setAnalyzing: (status: boolean) => void;
    setTraining: (status: boolean) => void;
    setAnalysisProgress: (progress: number) => void;
    setTrainingProgress: (progress: number) => void;

    setTrainingResult: (accuracy: number, modelId: string) => void;

    resetProject: () => void;
}

const colors = [
    "#EF4444", "#F59E0B", "#10B981", "#3B82F6",
    "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16"
];

const initialState = {
    projectId: null,
    projectName: "Untitled Project",
    classes: [],
    isAnalyzing: false,
    isTraining: false,
    analysisProgress: 0,
    trainingProgress: 0,
    accuracy: null,
    modelId: null
};

export const useProjectStore = create<ProjectState>((set) => ({
    ...initialState,

    setProjectId: (projectId) => set({ projectId }),
    setProjectName: (projectName) => set({ projectName }),

    addClass: (name) => set((state) => {
        if (state.classes.some(c => c.name === name)) return state;
        return {
            classes: [
                ...state.classes,
                {
                    name,
                    sampleCount: 0,
                    color: colors[state.classes.length % colors.length]
                }
            ]
        };
    }),

    removeClass: (name) => set((state) => ({
        classes: state.classes.filter(c => c.name !== name)
    })),

    updateClassSampleCount: (name, count) => set((state) => ({
        classes: state.classes.map(c =>
            c.name === name ? { ...c, sampleCount: count } : c
        )
    })),

    clearClasses: () => set({ classes: [] }),

    setAnalyzing: (isAnalyzing) => set({ isAnalyzing }),
    setTraining: (isTraining) => set({ isTraining }),
    setAnalysisProgress: (analysisProgress) => set({ analysisProgress }),
    setTrainingProgress: (trainingProgress) => set({ trainingProgress }),

    setTrainingResult: (accuracy, modelId) => set({ accuracy, modelId }),

    resetProject: () => set(initialState)
}));

export default useProjectStore;
