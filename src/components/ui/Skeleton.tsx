"use client";

import { motion } from "framer-motion";

interface SkeletonProps {
    width?: string | number;
    height?: string | number;
    rounded?: "sm" | "md" | "lg" | "full";
    className?: string;
}

const roundedStyles = {
    sm: "rounded",
    md: "rounded-lg",
    lg: "rounded-xl",
    full: "rounded-full"
};

export function Skeleton({
    width = "100%",
    height = "20px",
    rounded = "md",
    className = ""
}: SkeletonProps) {
    return (
        <motion.div
            className={`bg-[var(--bg-secondary)] ${roundedStyles[rounded]} ${className}`}
            style={{ width, height }}
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        />
    );
}

// Preset skeleton layouts
export function SkeletonCard() {
    return (
        <div className="glass-card p-6 space-y-4">
            <Skeleton height={200} rounded="lg" />
            <Skeleton height={24} width="60%" />
            <Skeleton height={16} width="80%" />
            <Skeleton height={16} width="40%" />
        </div>
    );
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
    return (
        <div className="space-y-3">
            {Array.from({ length: lines }).map((_, i) => (
                <Skeleton
                    key={i}
                    height={16}
                    width={i === lines - 1 ? "60%" : "100%"}
                />
            ))}
        </div>
    );
}

export function SkeletonAvatar({ size = 40 }: { size?: number }) {
    return <Skeleton width={size} height={size} rounded="full" />;
}

export default Skeleton;
