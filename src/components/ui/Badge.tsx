"use client";

interface BadgeProps {
    children: React.ReactNode;
    variant?: "default" | "success" | "warning" | "error" | "info";
    size?: "sm" | "md" | "lg";
    className?: string;
}

const variantStyles = {
    default: "bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--glass-border)]",
    success: "bg-green-50 text-green-700 border-green-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    error: "bg-red-50 text-red-700 border-red-200",
    info: "bg-blue-50 text-blue-700 border-blue-200"
};

const sizeStyles = {
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-3 py-1",
    lg: "text-sm px-4 py-1.5"
};

export function Badge({
    children,
    variant = "default",
    size = "md",
    className = ""
}: BadgeProps) {
    return (
        <span
            className={`
                inline-flex items-center gap-1.5 font-medium rounded-full border
                ${variantStyles[variant]}
                ${sizeStyles[size]}
                ${className}
            `}
        >
            {children}
        </span>
    );
}

export default Badge;
