"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { useState, useEffect, useRef, useCallback, use } from "react";
import styles from "../../page.module.css";
import { GeistSans } from "geist/font/sans";
import {
    ChevronLeft,
    ChevronRight,
    MonitorPlay,
    Maximize2,
    Minimize2,
    Loader2,
    Play,
    Square,
    Target,
    Layers,
    Zap,
    ArrowLeft
} from "lucide-react";

import type { LayersModel } from "@tensorflow/tfjs";

export default function InferencePage({ params }: { params: Promise<{ id: string }> }) {
    const unwrappedParams = use(params);
    const modelId = unwrappedParams.id;
    
    const [scrolled, setScrolled] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isRunning, setIsRunning] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isCameraActive, setIsCameraActive] = useState(false);
    const [prediction, setPrediction] = useState<{ label: string; confidence: number } | null>(null);
    const [allPredictions, setAllPredictions] = useState<{ label: string; confidence: number }[]>([]);
    const [fps, setFps] = useState(0);
    const [modelInfo, setModelInfo] = useState<{ name: string; classes: string[]; accuracy: number } | null>(null);
    const [error, setError] = useState<string | null>(null);

    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const inferenceLoopRef = useRef<number | null>(null);
    const modelRef = useRef<LayersModel | null>(null);
    const runningRef = useRef(false);

    // Handle scroll
    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 20);
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    // Load model when modelId changes
    useEffect(() => {
        if (!modelId) return;
        loadModel();
    }, [modelId]);

    // Cleanup
    useEffect(() => {
        return () => {
            stopCamera();
            stopInference();
        };
    }, []);

    const loadModel = useCallback(async () => {
        if (!modelId) return;
        setIsLoading(true);
        setError(null);

        try {
            const { initTensorFlow } = await import("@/lib/ml/tensorflow");
            const { loadMobileNet } = await import("@/lib/ml/mobilenet");
            const { loadFromIndexedDB } = await import("@/lib/ml/modelIO");
            const { loadModelForInference } = await import("@/lib/ml/inference");

            await initTensorFlow();
            await loadMobileNet();

            const result = await loadFromIndexedDB(modelId);
            if (!result) {
                throw new Error("Model not found in storage");
            }

            modelRef.current = result.model;
            await loadModelForInference(result.model, result.classes);

            setModelInfo({
                name: result.name,
                classes: result.classes,
                accuracy: result.accuracy
            });

            setIsLoading(false);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load model");
            setIsLoading(false);
        }
    }, [modelId]);

    const startCamera = async () => {
        try {
            setIsCameraActive(true);
            
            // Wait a tick for React to render the video element
            await new Promise(resolve => setTimeout(resolve, 100));

            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment", width: 1280, height: 720 },
                audio: false
            });

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                try {
                    await videoRef.current.play();
                } catch (playError) {
                    console.error("Video play failed:", playError);
                }
            }

            streamRef.current = stream;
        } catch (err) {
            console.error("Camera access error:", err);
            setError("Failed to access camera. Please ensure permissions are granted.");
            setIsCameraActive(false);
        }
    };

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setIsCameraActive(false);
    };

    const startInference = async () => {
        if (!modelRef.current || !videoRef.current) {
            console.error("Model or Video not ready", { model: !!modelRef.current, video: !!videoRef.current });
            return;
        }

        // Ensure video is playing and has data
        if (videoRef.current.readyState < 2) {
            await new Promise(resolve => {
                const handler = () => {
                    videoRef.current?.removeEventListener("canplay", handler);
                    resolve(null);
                };
                videoRef.current?.addEventListener("canplay", handler);
            });
        }

        setIsRunning(true);
        runningRef.current = true;

        const { runInferenceOnVideo } = await import("@/lib/ml/inference");

        let lastTime = performance.now();
        let frameCount = 0;

        const runLoop = async () => {
            if (!videoRef.current || !runningRef.current) return;

            try {
                const result = await runInferenceOnVideo(videoRef.current);
                setPrediction({
                    label: result.topPrediction.label,
                    confidence: result.topPrediction.confidence
                });
                setAllPredictions(result.allPredictions);

                frameCount++;
                const now = performance.now();
                if (now - lastTime >= 1000) {
                    setFps(frameCount);
                    frameCount = 0;
                    lastTime = now;
                }
            } catch {
                // Skip frame on error
            }

            if (runningRef.current) {
                inferenceLoopRef.current = requestAnimationFrame(runLoop);
            }
        };

        inferenceLoopRef.current = requestAnimationFrame(runLoop);
    };

    const stopInference = () => {
        runningRef.current = false;
        if (inferenceLoopRef.current) {
            cancelAnimationFrame(inferenceLoopRef.current);
            inferenceLoopRef.current = null;
        }
        setIsRunning(false);
        setFps(0);
    };

    const toggleInference = async () => {
        if (isRunning) {
            stopInference();
        } else {
            if (!isCameraActive) {
                await startCamera();
            }
            startInference();
        }
    };

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
            setIsFullscreen(true);
        } else {
            document.exitFullscreen();
            setIsFullscreen(false);
        }
    };

    // Loading State
    if (isLoading) {
        return (
            <div className={styles.container} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ textAlign: "center" }}>
                    <Loader2 size={48} className="animate-spin" style={{ color: "var(--accent-secondary)", marginBottom: "24px" }} />
                    <p style={{ fontSize: "1.1rem", color: "var(--text-secondary)" }}>Loading model...</p>
                    <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", marginTop: "8px" }}>Initializing TensorFlow.js</p>
                </div>
            </div>
        );
    }

    // Error State
    if (error) {
        return (
            <div className={styles.container} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div className="glass-card" style={{ textAlign: "center", padding: "60px", maxWidth: "400px" }}>
                    <div style={{
                        width: "80px",
                        height: "80px",
                        borderRadius: "20px",
                        background: "rgba(239,68,68,0.1)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        margin: "0 auto 24px auto"
                    }}>
                        <Target size={32} style={{ color: "#EF4444" }} />
                    </div>
                    <h2 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "12px" }}>Model Not Found</h2>
                    <p style={{ color: "var(--text-muted)", marginBottom: "32px" }}>{error}</p>
                    <Link href="/models" className="btn btn-primary">
                        <ArrowLeft size={18} /> Back to Models
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.container}>
            {/* Grid Background */}
            <div className="grid-overlay" />

            {/* Navigation */}
            <nav className={`${styles.nav} ${scrolled ? styles.navScrolled : ""}`}>
                <div className={styles.navInner}>
                    <Link href="/" className={styles.logo}>
                        <Image
                            src="/logo-black.svg"
                            alt=""
                            width={28}
                            height={28}
                            className={styles.logoIconImg}
                        />
                        <span className={`${styles.logoText} ${GeistSans.className}`}>Agntic</span>
                    </Link>

                    <div className={styles.navLinks}>
                        <Link href="/train">Studio</Link>
                        <Link href="/demo">Demo</Link>
                        <Link href="/models">Models</Link>
                    </div>

                    <Link href="/train" className="btn btn-primary">
                        Start Building <ChevronRight size={16} />
                    </Link>
                </div>
            </nav>

            {/* Main Content */}
            <section style={{ maxWidth: "1400px", margin: "0 auto", padding: "140px 48px 80px 48px" }}>
                {/* Back Link */}
                <Link
                    href="/models"
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        color: "var(--text-muted)",
                        marginBottom: "32px",
                        fontSize: "14px",
                        textDecoration: "none"
                    }}
                >
                    <ChevronLeft size={16} /> Back to Models
                </Link>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "48px", alignItems: "start" }}>

                    {/* Video Area - Left */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="glass-card"
                        style={{ overflow: "hidden" }}
                    >
                        {/* Video */}
                        <div style={{
                            position: "relative",
                            aspectRatio: "16/9",
                            background: "linear-gradient(135deg, var(--bg-secondary) 0%, var(--bg-primary) 100%)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center"
                        }}>
                            {isCameraActive ? (
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                />
                            ) : (
                                <div style={{ textAlign: "center", padding: "60px" }}>
                                    <div style={{
                                        width: "120px",
                                        height: "120px",
                                        borderRadius: "24px",
                                        background: "var(--bg-surface)",
                                        border: "1px solid var(--glass-border)",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        margin: "0 auto 24px auto"
                                    }}>
                                        <MonitorPlay size={48} style={{ opacity: 0.2 }} />
                                    </div>
                                    <p style={{ color: "var(--text-secondary)", fontSize: "1.1rem", marginBottom: "8px" }}>
                                        Camera not active
                                    </p>
                                    <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
                                        Click &quot;Start Inference&quot; to begin
                                    </p>
                                </div>
                            )}

                            {/* Prediction Overlay */}
                            {prediction && (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    style={{
                                        position: "absolute",
                                        bottom: "24px",
                                        left: "24px",
                                        background: "rgba(255,255,255,0.95)",
                                        backdropFilter: "blur(16px)",
                                        padding: "24px",
                                        borderRadius: "16px",
                                        boxShadow: "0 20px 60px rgba(0,0,0,0.1)",
                                        border: "1px solid var(--glass-border)",
                                        minWidth: "280px"
                                    }}
                                >
                                    <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "8px", fontWeight: 500 }}>
                                        PREDICTED
                                    </div>
                                    <div style={{ fontSize: "2rem", fontWeight: 700, color: "var(--text-primary)", marginBottom: "8px" }}>
                                        {prediction.label}
                                    </div>
                                    <div style={{ fontSize: "3rem", fontWeight: 800, color: "var(--accent-secondary)", lineHeight: 1 }}>
                                        {(prediction.confidence * 100).toFixed(1)}%
                                    </div>

                                    {/* Confidence Bars */}
                                    {allPredictions.length > 0 && (
                                        <div style={{ marginTop: "20px", paddingTop: "20px", borderTop: "1px solid var(--glass-border)" }}>
                                            {allPredictions.slice(0, 3).map((p, i) => (
                                                <div key={i} style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
                                                    <span style={{ fontSize: "13px", fontWeight: 500, width: "80px", color: "var(--text-muted)" }}>{p.label}</span>
                                                    <div style={{ flex: 1, height: "6px", background: "var(--bg-secondary)", borderRadius: "3px", overflow: "hidden" }}>
                                                        <motion.div
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${p.confidence * 100}%` }}
                                                            style={{ height: "100%", background: "var(--accent-secondary)", borderRadius: "3px" }}
                                                            transition={{ duration: 0.2 }}
                                                        />
                                                    </div>
                                                    <span style={{ fontSize: "12px", color: "var(--text-muted)", width: "40px", textAlign: "right", fontFamily: "var(--font-mono)" }}>
                                                        {(p.confidence * 100).toFixed(0)}%
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </motion.div>
                            )}

                            {/* Scan Line */}
                            {isRunning && (
                                <motion.div
                                    style={{
                                        position: "absolute",
                                        left: 0,
                                        right: 0,
                                        height: "2px",
                                        background: "linear-gradient(90deg, transparent, var(--accent-secondary), transparent)",
                                        boxShadow: "0 0 20px var(--accent-secondary)"
                                    }}
                                    animate={{ top: ["0%", "100%", "0%"] }}
                                    transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                                />
                            )}

                            {/* Fullscreen Button */}
                            <button
                                onClick={toggleFullscreen}
                                style={{
                                    position: "absolute",
                                    top: "16px",
                                    right: "16px",
                                    width: "44px",
                                    height: "44px",
                                    borderRadius: "12px",
                                    background: "rgba(255,255,255,0.9)",
                                    border: "1px solid var(--glass-border)",
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center"
                                }}
                            >
                                {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                            </button>
                        </div>

                        {/* Controls */}
                        <div style={{
                            padding: "24px",
                            borderTop: "1px solid var(--glass-border)",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            background: "#FFF"
                        }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "12px", color: "var(--text-muted)", fontSize: "14px" }}>
                                {isRunning ? (
                                    <>
                                        <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#22C55E" }} />
                                        Running at {fps} FPS
                                    </>
                                ) : (
                                    "Ready to start inference"
                                )}
                            </div>

                            <button
                                onClick={toggleInference}
                                disabled={!modelRef.current}
                                className="btn btn-primary"
                                style={{
                                    padding: "14px 28px",
                                    background: isRunning ? "#EF4444" : "var(--accent-primary)"
                                }}
                            >
                                {isRunning ? (
                                    <><Square size={18} /> Stop Inference</>
                                ) : (
                                    <><Play size={18} /> Start Inference</>
                                )}
                            </button>
                        </div>
                    </motion.div>

                    {/* Model Info Panel - Right */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 }}
                        style={{ display: "flex", flexDirection: "column", gap: "24px" }}
                    >
                        {/* Model Info Card */}
                        {modelInfo && (
                            <div className="glass-card" style={{ padding: "32px" }}>
                                <h2 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "8px" }}>
                                    {modelInfo.name}
                                </h2>
                                <p style={{ color: "var(--text-muted)", fontSize: "14px", marginBottom: "24px" }}>
                                    Real-time inference
                                </p>

                                {/* Stats */}
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "24px" }}>
                                    <div style={{ background: "var(--bg-secondary)", borderRadius: "12px", padding: "16px" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-muted)", fontSize: "12px", marginBottom: "8px" }}>
                                            <Target size={12} /> Accuracy
                                        </div>
                                        <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--accent-secondary)" }}>
                                            {(modelInfo.accuracy * 100).toFixed(1)}%
                                        </div>
                                    </div>
                                    <div style={{ background: "var(--bg-secondary)", borderRadius: "12px", padding: "16px" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-muted)", fontSize: "12px", marginBottom: "8px" }}>
                                            <Layers size={12} /> Classes
                                        </div>
                                        <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>
                                            {modelInfo.classes.length}
                                        </div>
                                    </div>
                                </div>

                                {/* FPS */}
                                {isRunning && (
                                    <div style={{
                                        textAlign: "center",
                                        padding: "20px",
                                        background: "linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)",
                                        borderRadius: "12px",
                                        border: "1px solid rgba(255,87,34,0.1)"
                                    }}>
                                        <div style={{ fontSize: "2.5rem", fontWeight: 800, color: "var(--accent-secondary)", fontFamily: "var(--font-mono)" }}>
                                            {fps}
                                        </div>
                                        <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>FPS</div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Classes Card */}
                        {modelInfo && (
                            <div className="glass-card" style={{ padding: "32px" }}>
                                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "20px" }}>Classes</h3>
                                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                    {modelInfo.classes.map((cls, i) => (
                                        <div
                                            key={i}
                                            style={{
                                                padding: "14px 16px",
                                                borderRadius: "10px",
                                                background: prediction?.label === cls ? "var(--accent-secondary)" : "var(--bg-secondary)",
                                                color: prediction?.label === cls ? "white" : "var(--text-secondary)",
                                                fontWeight: prediction?.label === cls ? 600 : 500,
                                                fontSize: "14px",
                                                transition: "all 0.2s ease"
                                            }}
                                        >
                                            {cls}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Performance Card */}
                        <div className="glass-card" style={{ padding: "24px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                <div style={{
                                    width: "44px",
                                    height: "44px",
                                    borderRadius: "12px",
                                    background: "linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center"
                                }}>
                                    <Zap size={20} style={{ color: "var(--accent-secondary)" }} />
                                </div>
                                <div>
                                    <div style={{ fontWeight: 600, fontSize: "14px" }}>Browser-based ML</div>
                                    <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>Runs entirely in your browser</div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Footer */}
            <footer className={styles.footer}>
                <div className={styles.footerInner}>
                    <div className={styles.footerLogo}>
                        <Image src="/logo-black.svg" alt="" width={20} height={20} style={{ opacity: 0.4 }} />
                        <span className={styles.footerLogoText}>Agntic</span>
                    </div>
                    <div style={{ display: "flex", gap: "32px" }}>
                        <Link href="/">Github</Link>
                        <Link href="/">Twitter</Link>
                    </div>
                </div>
            </footer>
        </div>
    );
}
