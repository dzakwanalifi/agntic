"use client";

import { motion } from "framer-motion";
import {
    AlertTriangle,
    CheckCircle,
    XCircle,
    TrendingUp,
    Zap,
    Clock,
    Layers,
    Target,
    Search,
    ChevronRight,
    BrainCircuit,
    LucideIcon
} from "lucide-react";
import { GeistSans } from "geist/font/sans";

// ============================================
// Types
// ============================================

export interface TrainingMetrics {
    finalAccuracy: number;
    classAccuracies: { name: string; accuracy: number; sampleCount: number }[];
    confusionMatrix: number[][];
    classes: string[];
    history: {
        loss: number[];
        accuracy: number[];
        valLoss: number[];
        valAccuracy: number[];
    };
    trainingTime: number; // in seconds
}

export interface ClassImbalanceWarning {
    type: "warning" | "critical";
    message: string;
    details: { className: string; count: number }[];
}

// ============================================
// Detectors (Logic only)
// ============================================

export function detectClassImbalance(
    classes: { name: string; samples: { id: string }[] }[]
): ClassImbalanceWarning | null {
    if (classes.length < 2) return null;

    const counts = classes.map(c => ({ className: c.name, count: c.samples.length }));
    const minCount = Math.min(...counts.map(c => c.count));
    const maxCount = Math.max(...counts.map(c => c.count));

    const lowSampleClasses = counts.filter(c => c.count < 5);
    if (lowSampleClasses.length > 0) {
        return {
            type: "critical",
            message: `${lowSampleClasses.length} class(es) insufficient samples (< 5).`,
            details: lowSampleClasses
        };
    }

    if (maxCount > minCount * 3) {
        const imbalancedClasses = counts.filter(c => c.count < maxCount / 3 || c.count === maxCount);
        return {
            type: "warning",
            message: `Significant class imbalance detected.`,
            details: imbalancedClasses
        };
    }

    return null;
}

export interface ReadinessCheck {
    ready: boolean;
    checks: {
        name: string;
        passed: boolean;
        message: string;
        icon: LucideIcon;
    }[];
}

export function checkTrainingReadiness(
    classes: { name: string; samples: { id: string }[] }[]
): ReadinessCheck {
    const checks = [];

    const hasEnoughClasses = classes.length >= 2;
    checks.push({
        name: "Classes",
        passed: hasEnoughClasses,
        message: hasEnoughClasses ? `${classes.length} archetypes identified` : "Need 2+ classes",
        icon: Layers
    });

    const minSamplesPerClass = classes.every(c => c.samples.length >= 5);
    checks.push({
        name: "Saturation",
        passed: minSamplesPerClass,
        message: minSamplesPerClass ? "Density requirements met" : "Samples below minimum",
        icon: Target
    });

    const totalSamples = classes.reduce((sum, c) => sum + c.samples.length, 0);
    const hasEnoughTotal = totalSamples >= 10;
    checks.push({
        name: "Dataset size",
        passed: hasEnoughTotal,
        message: hasEnoughTotal ? `${totalSamples} frames ready` : `Minimum 10 frames req.`,
        icon: Search
    });

    return {
        ready: checks.every(c => c.passed),
        checks
    };
}

// ============================================
// Components
// ============================================

export function TrainingMetricsPanel({
    metrics,
    onClose
}: {
    metrics: TrainingMetrics;
    onClose: () => void;
}) {
    const getAccuracyColor = (acc: number) => {
        if (acc >= 0.9) return "#10B981"; // Emerald
        if (acc >= 0.7) return "var(--accent-secondary)"; // Brand Orange
        return "#EF4444"; // Red
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={GeistSans.className}
            style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0, 0, 0, 0.4)",
                backdropFilter: "blur(12px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999,
                padding: "24px"
            }}
            onClick={onClose}
        >
            <motion.div
                initial={{ opacity: 0, scale: 0.98, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                style={{
                    background: "var(--bg-primary)",
                    borderRadius: "var(--radius-lg)",
                    padding: "48px",
                    maxWidth: "1000px",
                    width: "100%",
                    maxHeight: "90vh",
                    overflow: "auto",
                    boxShadow: "0 40px 100px rgba(0,0,0,0.15)",
                    position: "relative",
                    border: "1px solid var(--glass-border)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "40px"
                }}
                onClick={e => e.stopPropagation()}
            >
                {/* Header Section */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <span style={{
                                fontSize: "10px",
                                fontWeight: "700",
                                textTransform: "uppercase",
                                letterSpacing: "0.1em",
                                color: "var(--text-muted)",
                                padding: "4px 12px",
                                background: "var(--bg-secondary)",
                                borderRadius: "var(--radius-full)"
                            }}>Report #01</span>
                            <span style={{ height: "1px", width: "24px", background: "var(--glass-border)" }}></span>
                            <span style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "var(--accent-secondary)" }}>EVALUATION</span>
                        </div>
                        <h2 style={{
                            fontSize: "3rem",
                            fontWeight: "600",
                            letterSpacing: "-0.04em",
                            margin: 0,
                            color: "var(--text-primary)"
                        }}>Brain Analysis</h2>
                        <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", maxWidth: "400px" }}>
                            Detailed performance signature of the trained neural layers.
                        </p>
                    </div>
                    <div style={{ textAlign: "right", display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{
                            fontSize: "4.5rem",
                            fontWeight: "700",
                            letterSpacing: "-0.05em",
                            lineHeight: 1,
                            color: getAccuracyColor(metrics.finalAccuracy)
                        }}>
                            {(metrics.finalAccuracy * 100).toFixed(0)}<span style={{ fontSize: "2rem", opacity: 0.5 }}>%</span>
                        </div>
                        <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)" }}>PRECISION SCORE</div>
                    </div>
                </div>

                {/* Grid Visualizer */}
                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "24px"
                }}>
                    <StatBox label="Convergence" value={`${metrics.trainingTime.toFixed(1)}s`} icon={Clock} />
                    <StatBox label="Archetypes" value={`${metrics.classes.length} Classes`} icon={Layers} />
                    <StatBox label="Intelligence" value={metrics.finalAccuracy > 0.8 ? "Reliable" : "Learning"} icon={BrainCircuit} />
                </div>

                {/* Training Chart */}
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <TrendingUp size={14} style={{ color: "var(--accent-secondary)" }} />
                        <h3 style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", margin: 0 }}>Loss Minimization Path</h3>
                    </div>
                    <div style={{
                        position: "relative",
                        height: "180px",
                        width: "100%",
                        background: "var(--bg-surface)",
                        borderRadius: "var(--radius-lg)",
                        border: "1px solid var(--glass-border)",
                        padding: "32px",
                        boxSizing: "border-box"
                    }}>
                        <svg width="100%" height="100%" viewBox="0 0 1000 200" preserveAspectRatio="none" style={{ overflow: "visible" }}>
                            {/* Static Grid Lines */}
                            {[0, 50, 100, 150].map(y => (
                                <line key={y} x1="0" y1={y} x2="1000" y2={y} stroke="var(--glass-border)" strokeWidth="0.5" strokeDasharray="4 4" />
                            ))}
                            {/* Moving Path */}
                            <motion.path
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 2, ease: "easeInOut" }}
                                d={`M ${metrics.history.loss.map((l, i) => `${(i / (metrics.history.loss.length - 1)) * 1000},${180 - (l / Math.max(...metrics.history.loss)) * 160}`).join(' L ')}`}
                                fill="none"
                                stroke="var(--accent-secondary)"
                                strokeWidth="3"
                                strokeLinecap="round"
                            />
                        </svg>
                    </div>
                </div>

                {/* Per-Class Report */}
                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, 1fr)",
                    gap: "48px"
                }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            <Target size={14} style={{ color: "var(--accent-secondary)" }} />
                            <h3 style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", margin: 0 }}>Archetype Precision</h3>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            {metrics.classAccuracies.map((cls, i) => (
                                <div key={i} style={{
                                    padding: "20px",
                                    background: "var(--bg-surface)",
                                    border: "1px solid var(--glass-border)",
                                    borderRadius: "var(--radius-md)",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "12px"
                                }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <span style={{ fontWeight: "600", fontSize: "0.9rem", color: "var(--text-primary)" }}>{cls.name}</span>
                                        <span style={{ fontSize: "0.9rem", fontWeight: "700", color: cls.accuracy > 0.8 ? "var(--accent-secondary)" : "var(--text-primary)" }}>{(cls.accuracy * 100).toFixed(0)}%</span>
                                    </div>
                                    <div style={{ height: "4px", width: "100%", background: "var(--bg-secondary)", borderRadius: "var(--radius-full)", overflow: "hidden" }}>
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${cls.accuracy * 100}%` }}
                                            transition={{ duration: 1, delay: 0.5 + i * 0.1 }}
                                            style={{ height: "100%", background: "var(--accent-secondary)" }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            <Target size={14} style={{ color: "var(--accent-secondary)" }} />
                            <h3 style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", margin: 0 }}>Inference Confusion Grid</h3>
                        </div>
                        <div style={{
                            background: "var(--bg-surface)",
                            padding: "24px",
                            borderRadius: "var(--radius-md)",
                            border: "1px solid var(--glass-border)"
                        }}>
                            <div style={{ display: "grid", gap: "4px", gridTemplateColumns: `repeat(${metrics.classes.length + 1}, 1fr)` }}>
                                <div />
                                {metrics.classes.map((cls, i) => (
                                    <div key={i} style={{ fontSize: "10px", fontWeight: "700", color: "var(--text-muted)", textAlign: "center", textTransform: "uppercase", padding: "4px" }}>{cls.slice(0, 3)}</div>
                                ))}
                                {metrics.confusionMatrix.map((row, i) => (
                                    <div key={i} style={{ display: "contents" }}>
                                        <div style={{ fontSize: "10px", fontWeight: "700", color: "var(--text-muted)", display: "flex", alignItems: "center", textTransform: "uppercase" }}>{metrics.classes[i].slice(0, 3)}</div>
                                        {row.map((val, j) => {
                                            const isCorrect = i === j;
                                            return (
                                                <div key={j} style={{
                                                    aspectRatio: "1/1",
                                                    borderRadius: "4px",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    fontSize: "0.75rem",
                                                    fontWeight: "700",
                                                    background: isCorrect ? "var(--accent-primary)" : "var(--bg-secondary)",
                                                    color: isCorrect ? "white" : "var(--text-muted)",
                                                    transition: "all 0.2s"
                                                }}>
                                                    {val > 0 ? val : ""}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Action */}
                <div style={{ marginTop: "8px", paddingTop: "32px", borderTop: "1px solid var(--glass-border)", display: "flex", justifyContent: "flex-end" }}>
                    <button
                        onClick={onClose}
                        className="btn btn-primary"
                        style={{ padding: "16px 40px" }}
                    >
                        Back to Workspace
                    </button>
                </div>
            </motion.div>
        </motion.div>
    );
}

function StatBox({ label, value, icon: Icon }: { label: string; value: string | number; icon: LucideIcon }) {
    return (
        <div style={{
            display: "flex",
            alignItems: "center",
            gap: "20px",
            padding: "24px",
            background: "var(--bg-surface)",
            border: "1px solid var(--glass-border)",
            borderRadius: "var(--radius-md)"
        }}>
            <div style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                background: "var(--bg-secondary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--accent-secondary)"
            }}>
                <Icon size={20} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)" }}>{label}</div>
                <div style={{ fontSize: "1.25rem", fontWeight: "600", letterSpacing: "-0.02em", color: "var(--text-primary)" }}>{value}</div>
            </div>
        </div>
    );
}

export function ReadinessCheckPanel({
    classes,
    onTrain
}: {
    classes: { name: string; samples: { id: string }[] }[];
    onTrain: () => void;
}) {
    const readiness = checkTrainingReadiness(classes);
    const imbalance = detectClassImbalance(classes);

    return (
        <div style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            padding: "20px",
            background: "var(--bg-surface)",
            borderRadius: "var(--radius-lg)",
            border: "1px solid var(--glass-border)",
            marginTop: "12px"
        }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {readiness.checks.map((check, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div style={{
                            width: "28px",
                            height: "28px",
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: check.passed ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)",
                            color: check.passed ? "#10B981" : "#EF4444"
                        }}>
                            {check.passed ? <CheckCircle size={14} /> : <XCircle size={14} />}
                        </div>
                        <div style={{ display: "flex", flexDirection: "column" }}>
                            <span style={{ fontSize: "9px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-muted)" }}>{check.name}</span>
                            <span style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: check.passed ? "var(--text-primary)" : "#EF4444"
                            }}>{check.message}</span>
                        </div>
                    </div>
                ))}
            </div>

            {imbalance && (
                <div style={{
                    padding: "16px",
                    borderRadius: "12px",
                    display: "flex",
                    gap: "12px",
                    border: imbalance.type === 'critical' ? "1px solid rgba(239, 68, 68, 0.2)" : "1px solid rgba(245, 158, 11, 0.2)",
                    background: imbalance.type === 'critical' ? "rgba(239, 68, 68, 0.02)" : "rgba(245, 158, 11, 0.02)"
                }}>
                    <AlertTriangle size={14} style={{ color: imbalance.type === 'critical' ? "#EF4444" : "#F59E0B", marginTop: "2px" }} />
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <p style={{ fontSize: "11px", fontWeight: "700", margin: 0, color: "var(--text-primary)" }}>{imbalance.message}</p>
                        <p style={{ fontSize: "10px", margin: 0, opacity: 0.6, color: "var(--text-secondary)" }}>Highly uneven distribution may bias results.</p>
                    </div>
                </div>
            )}

            <button
                onClick={onTrain}
                disabled={!readiness.ready}
                className="btn btn-primary"
                style={{
                    width: "100%",
                    padding: "16px",
                    opacity: readiness.ready ? 1 : 0.4,
                    cursor: readiness.ready ? "pointer" : "not-allowed",
                    fontSize: "0.85rem",
                    letterSpacing: "0.02em"
                }}
            >
                {readiness.ready ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <Zap size={14} />
                        <span>Initiate Evolution</span>
                        <ChevronRight size={14} style={{ opacity: 0.5 }} />
                    </div>
                ) : (
                    "Dataset Incomplete"
                )}
            </button>
        </div>
    );
}

