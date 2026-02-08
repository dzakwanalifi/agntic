"use client";

import { motion, AnimatePresence } from "framer-motion";

interface InferenceOverlayProps {
    prediction: {
        label: string;
        confidence: number;
    } | null;
    fps?: number;
    isRunning?: boolean;
    showScanLine?: boolean;
    className?: string;
}

export function InferenceOverlay({
    prediction,
    fps = 0,
    isRunning = false,
    showScanLine = true,
    className = ""
}: InferenceOverlayProps) {
    return (
        <div className={`absolute inset-0 pointer-events-none ${className}`}>
            {/* Scan Line Effect */}
            {isRunning && showScanLine && (
                <motion.div
                    className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[var(--accent-secondary)] to-transparent"
                    style={{ boxShadow: "0 0 20px var(--accent-secondary)" }}
                    animate={{ top: ["0%", "100%", "0%"] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                />
            )}

            {/* Corner indicators when running */}
            {isRunning && (
                <>
                    {/* Top Left */}
                    <div className="absolute top-4 left-4">
                        <div className="w-8 h-0.5 bg-[var(--accent-secondary)]" />
                        <div className="w-0.5 h-8 bg-[var(--accent-secondary)]" />
                    </div>
                    {/* Top Right */}
                    <div className="absolute top-4 right-4 flex flex-col items-end">
                        <div className="w-8 h-0.5 bg-[var(--accent-secondary)]" />
                        <div className="w-0.5 h-8 bg-[var(--accent-secondary)] ml-auto" />
                    </div>
                    {/* Bottom Left */}
                    <div className="absolute bottom-4 left-4 flex flex-col-reverse">
                        <div className="w-8 h-0.5 bg-[var(--accent-secondary)]" />
                        <div className="w-0.5 h-8 bg-[var(--accent-secondary)]" />
                    </div>
                    {/* Bottom Right */}
                    <div className="absolute bottom-4 right-4 flex flex-col-reverse items-end">
                        <div className="w-8 h-0.5 bg-[var(--accent-secondary)]" />
                        <div className="w-0.5 h-8 bg-[var(--accent-secondary)] ml-auto" />
                    </div>
                </>
            )}

            {/* FPS Counter */}
            {isRunning && fps > 0 && (
                <div className="absolute top-4 right-16 bg-black/70 px-3 py-1.5 rounded-lg">
                    <span className="text-white text-sm font-mono">{fps} FPS</span>
                </div>
            )}

            {/* Prediction Label */}
            <AnimatePresence>
                {prediction && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        className="absolute bottom-6 left-6 right-6"
                    >
                        <div className="bg-black/80 backdrop-blur-md rounded-xl px-6 py-4 flex items-center justify-between">
                            <div>
                                <div className="text-white/60 text-xs uppercase tracking-wide mb-1">
                                    Detected
                                </div>
                                <div className="text-white text-2xl font-bold">
                                    {prediction.label}
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-white/60 text-xs uppercase tracking-wide mb-1">
                                    Confidence
                                </div>
                                <div className="text-[var(--accent-secondary)] text-2xl font-bold font-mono">
                                    {(prediction.confidence * 100).toFixed(1)}%
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Recording Indicator */}
            {isRunning && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute top-4 left-4 flex items-center gap-2 bg-black/70 px-3 py-1.5 rounded-lg pointer-events-auto"
                >
                    <motion.div
                        className="w-2 h-2 rounded-full bg-red-500"
                        animate={{ opacity: [1, 0.3, 1] }}
                        transition={{ duration: 1, repeat: Infinity }}
                    />
                    <span className="text-white text-sm">LIVE</span>
                </motion.div>
            )}
        </div>
    );
}

export default InferenceOverlay;
