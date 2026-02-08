"use client";

import { Loader2 } from "lucide-react";

interface SpinnerProps {
    size?: "sm" | "md" | "lg" | "xl";
    color?: "primary" | "secondary" | "muted" | "white";
    className?: string;
}

const sizeStyles = {
    sm: 16,
    md: 24,
    lg: 32,
    xl: 48
};

const colorStyles = {
    primary: "text-[var(--accent-primary)]",
    secondary: "text-[var(--accent-secondary)]",
    muted: "text-[var(--text-muted)]",
    white: "text-white"
};

export function Spinner({
    size = "md",
    color = "secondary",
    className = ""
}: SpinnerProps) {
    return (
        <Loader2
            size={sizeStyles[size]}
            className={`animate-spin ${colorStyles[color]} ${className}`}
        />
    );
}

export default Spinner;
