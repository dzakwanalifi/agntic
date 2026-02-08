"use client";

import { forwardRef, InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ label, error, helperText, className = "", ...props }, ref) => {
        return (
            <div className="w-full">
                {label && (
                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                        {label}
                    </label>
                )}
                <input
                    ref={ref}
                    className={`
                        w-full px-4 py-3 rounded-xl
                        bg-[var(--bg-surface)] border border-[var(--glass-border)]
                        text-[var(--text-primary)] placeholder:text-[var(--text-muted)]
                        transition-all duration-200
                        focus:outline-none focus:ring-2 focus:ring-[var(--accent-secondary)]/20 focus:border-[var(--accent-secondary)]
                        disabled:opacity-50 disabled:cursor-not-allowed
                        ${error ? "border-red-500 focus:ring-red-500/20 focus:border-red-500" : ""}
                        ${className}
                    `}
                    {...props}
                />
                {error && (
                    <p className="mt-2 text-sm text-red-500">{error}</p>
                )}
                {helperText && !error && (
                    <p className="mt-2 text-sm text-[var(--text-muted)]">{helperText}</p>
                )}
            </div>
        );
    }
);

Input.displayName = "Input";

export default Input;
