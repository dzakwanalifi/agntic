"use client";

import { motion } from "framer-motion";

interface PredictionDisplayProps {
    prediction: {
        label: string;
        confidence: number;
    } | null;
    allPredictions?: {
        label: string;
        confidence: number;
    }[];
    fps?: number;
    className?: string;
}

export function PredictionDisplay({
    prediction,
    allPredictions = [],
    fps = 0,
    className = ""
}: PredictionDisplayProps) {
    if (!prediction) return null;

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className={`
                bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl border border-[var(--glass-border)]
                p-6 min-w-[280px]
                ${className}
            `}
        >
            {/* Label */}
            <div className="text-xs font-medium text-[var(--text-muted)] mb-2 uppercase tracking-wide">
                Detected
            </div>

            {/* Main Prediction */}
            <div className="text-3xl font-bold text-[var(--text-primary)] mb-2">
                {prediction.label}
            </div>

            {/* Confidence */}
            <div className="text-5xl font-extrabold text-[var(--accent-secondary)]">
                {(prediction.confidence * 100).toFixed(1)}%
            </div>

            {/* FPS */}
            {fps > 0 && (
                <div className="mt-4 pt-4 border-t border-[var(--glass-border)] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-sm font-mono text-[var(--text-muted)]">
                        {fps} FPS
                    </span>
                </div>
            )}

            {/* All predictions */}
            {allPredictions.length > 1 && (
                <div className="mt-4 pt-4 border-t border-[var(--glass-border)]">
                    <div className="text-xs font-medium text-[var(--text-muted)] mb-3 uppercase tracking-wide">
                        All Classes
                    </div>
                    <div className="space-y-2">
                        {allPredictions.slice(0, 4).map((p, i) => (
                            <div key={i} className="flex items-center gap-3">
                                <span className="text-sm font-medium w-20 truncate text-[var(--text-secondary)]">
                                    {p.label}
                                </span>
                                <div className="flex-1 h-1.5 bg-[var(--bg-secondary)] rounded-full overflow-hidden">
                                    <motion.div
                                        className="h-full bg-[var(--accent-secondary)] rounded-full"
                                        initial={{ width: 0 }}
                                        animate={{ width: `${p.confidence * 100}%` }}
                                        transition={{ duration: 0.3 }}
                                    />
                                </div>
                                <span className="text-xs font-mono text-[var(--text-muted)] w-10 text-right">
                                    {(p.confidence * 100).toFixed(0)}%
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </motion.div>
    );
}

export default PredictionDisplay;
