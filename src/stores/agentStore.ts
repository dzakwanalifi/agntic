import { create } from "zustand";

type AgentStatus = "idle" | "running" | "complete" | "error";

interface AgentProgress {
    status: AgentStatus;
    progress: number; // 0-100
    message: string;
    error?: string;
}

interface AgentState {
    // Agent statuses
    videoAnalyzer: AgentProgress;
    visionCropper: AgentProgress;
    mlEngineer: AgentProgress;
    deployer: AgentProgress;

    // Overall status
    currentAgent: string | null;
    overallProgress: number;
    logs: { timestamp: Date; agent: string; message: string }[];

    // Actions
    updateAgent: (
        agent: "videoAnalyzer" | "visionCropper" | "mlEngineer" | "deployer",
        progress: Partial<AgentProgress>
    ) => void;
    setCurrentAgent: (agent: string | null) => void;
    addLog: (agent: string, message: string) => void;
    resetAgents: () => void;
}

const initialAgentProgress: AgentProgress = {
    status: "idle",
    progress: 0,
    message: "Waiting..."
};

const initialState = {
    videoAnalyzer: { ...initialAgentProgress },
    visionCropper: { ...initialAgentProgress },
    mlEngineer: { ...initialAgentProgress },
    deployer: { ...initialAgentProgress },
    currentAgent: null,
    overallProgress: 0,
    logs: [] as AgentState["logs"]
};

export const useAgentStore = create<AgentState>((set, get) => ({
    ...initialState,

    updateAgent: (agent, progress) => set((state) => {
        const updated = { ...state[agent], ...progress };
        const newState = { ...state, [agent]: updated };

        // Calculate overall progress
        const agents = [
            newState.videoAnalyzer,
            newState.visionCropper,
            newState.mlEngineer,
            newState.deployer
        ];
        const totalProgress = agents.reduce((sum, a) => sum + a.progress, 0) / 4;

        return { ...newState, overallProgress: totalProgress };
    }),

    setCurrentAgent: (currentAgent) => set({ currentAgent }),

    addLog: (agent, message) => set((state) => ({
        logs: [
            ...state.logs,
            { timestamp: new Date(), agent, message }
        ].slice(-100) // Keep last 100 logs
    })),

    resetAgents: () => set(initialState)
}));

export default useAgentStore;
