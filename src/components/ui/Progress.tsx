"use client";

import { motion } from "framer-motion";

interface ProgressProps {
    value: number;
    max?: number;
    size?: "sm" | "md" | "lg";
    showLabel?: boolean;
    color?: "primary" | "secondary" | "success" | "warning";
    animated?: boolean;
    className?: string;
}

const sizeStyles = {
    sm: "h-1",
    md: "h-2",
    lg: "h-3"
};

const colorStyles = {
    primary: "bg-[var(--accent-primary)]",
    secondary: "bg-[var(--accent-secondary)]",
    success: "bg-green-500",
    warning: "bg-amber-500"
};

export function Progress({
    value,
    max = 100,
    size = "md",
    showLabel = false,
    color = "secondary",
    animated = true,
    className = ""
}: ProgressProps) {
    const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

    return (
        <div className={className}>
            {showLabel && (
                <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-[var(--text-muted)]">Progress</span>
                    <span className="text-sm font-medium">{percentage.toFixed(0)}%</span>
                </div>
            )}
            <div className={`w-full bg-[var(--bg-secondary)] rounded-full overflow-hidden ${sizeStyles[size]}`}>
                <motion.div
                    className={`h-full rounded-full ${colorStyles[color]}`}
                    initial={animated ? { width: 0 } : false}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                />
            </div>
        </div>
    );
}

export default Progress;
