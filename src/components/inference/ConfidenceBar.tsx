"use client";

import { motion } from "framer-motion";

interface ConfidenceBarProps {
    predictions: {
        label: string;
        confidence: number;
    }[];
    highlightTop?: boolean;
    showPercentage?: boolean;
    className?: string;
}

const colors = [
    "bg-[var(--accent-secondary)]",
    "bg-blue-500",
    "bg-green-500",
    "bg-purple-500",
    "bg-amber-500",
    "bg-pink-500",
    "bg-cyan-500",
    "bg-lime-500"
];

export function ConfidenceBar({
    predictions,
    highlightTop = true,
    showPercentage = true,
    className = ""
}: ConfidenceBarProps) {
    const sortedPredictions = [...predictions].sort((a, b) => b.confidence - a.confidence);

    return (
        <div className={`space-y-3 ${className}`}>
            {sortedPredictions.map((p, i) => {
                const isTop = highlightTop && i === 0;
                const colorClass = colors[i % colors.length];

                return (
                    <div key={p.label} className="group">
                        <div className="flex items-center justify-between mb-1.5">
                            <span className={`text-sm font-medium ${isTop ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}>
                                {p.label}
                            </span>
                            {showPercentage && (
                                <span className={`text-sm font-mono ${isTop ? "text-[var(--accent-secondary)]" : "text-[var(--text-muted)]"}`}>
                                    {(p.confidence * 100).toFixed(1)}%
                                </span>
                            )}
                        </div>
                        <div className="h-2 bg-[var(--bg-secondary)] rounded-full overflow-hidden">
                            <motion.div
                                className={`h-full rounded-full ${colorClass}`}
                                initial={{ width: 0 }}
                                animate={{ width: `${p.confidence * 100}%` }}
                                transition={{ duration: 0.3, ease: "easeOut" }}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

export default ConfidenceBar;
