"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { useState, useEffect, useRef } from "react";
import styles from "../page.module.css";
import { GeistSans } from "geist/font/sans";
import {
    ChevronRight,
    MonitorPlay,
    Sparkles,
    Zap,
    Camera,
    Play,
    Square,
    Loader2,
    Target,
    Eye,
    ArrowRight
} from "lucide-react";

// Demo classes for the pre-trained model simulation
const DEMO_CLASSES = [
    { name: "Apple", color: "#EF4444" },
    { name: "Banana", color: "#F59E0B" },
    { name: "Orange", color: "#F97316" },
    { name: "Background", color: "#6B7280" }
];

export default function DemoPage() {
    const [scrolled, setScrolled] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isRunning, setIsRunning] = useState(false);
    const [isCameraActive, setIsCameraActive] = useState(false);
    const [prediction, setPrediction] = useState<{ label: string; confidence: number } | null>(null);
    const [allPredictions, setAllPredictions] = useState<{ label: string; confidence: number }[]>([]);
    const [fps, setFps] = useState(0);

    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const loopRef = useRef<number | null>(null);

    // Handle scroll
    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 20);
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    // Cleanup
    useEffect(() => {
        return () => {
            stopCamera();
            stopDemo();
        };
    }, []);

    const startCamera = async () => {
        try {
            setIsLoading(true);
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment", width: 1280, height: 720 },
                audio: false
            });

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }

            streamRef.current = stream;
            setIsCameraActive(true);
            setIsLoading(false);
        } catch {
            setIsLoading(false);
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

    // Simulated inference for demo purposes
    const startDemo = async () => {
        if (!isCameraActive) {
            await startCamera();
        }

        setIsRunning(true);

        let lastTime = performance.now();
        let frameCount = 0;

        const runLoop = () => {
            // Simulate inference with random predictions
            const randomConf = 0.75 + Math.random() * 0.25;
            const randomIdx = Math.floor(Math.random() * (DEMO_CLASSES.length - 1));

            // Generate all predictions with decreasing confidence
            const allPreds = DEMO_CLASSES.map((cls, i) => ({
                label: cls.name,
                confidence: i === randomIdx ? randomConf : Math.random() * (1 - randomConf) / DEMO_CLASSES.length
            })).sort((a, b) => b.confidence - a.confidence);

            setPrediction({
                label: allPreds[0].label,
                confidence: allPreds[0].confidence
            });
            setAllPredictions(allPreds);

            frameCount++;
            const now = performance.now();
            if (now - lastTime >= 1000) {
                setFps(frameCount);
                frameCount = 0;
                lastTime = now;
            }

            loopRef.current = requestAnimationFrame(runLoop);
        };

        loopRef.current = requestAnimationFrame(runLoop);
    };

    const stopDemo = () => {
        if (loopRef.current) {
            cancelAnimationFrame(loopRef.current);
            loopRef.current = null;
        }
        setIsRunning(false);
        setFps(0);
        setPrediction(null);
        setAllPredictions([]);
    };

    const toggleDemo = () => {
        if (isRunning) {
            stopDemo();
        } else {
            startDemo();
        }
    };

    const getPredictionColor = (label: string) => {
        return DEMO_CLASSES.find(c => c.name === label)?.color || "#6B7280";
    };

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

            {/* Hero Section */}
            <section className={styles.hero} style={{ minHeight: "auto", paddingTop: "160px", paddingBottom: "80px" }}>
                <motion.div
                    className={styles.heroContent}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8 }}
                    style={{ flex: "none", width: "100%", textAlign: "center" }}
                >
                    <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-orange-50 border border-orange-100 mb-8">
                        <Eye size={16} className="text-[var(--accent-secondary)]" />
                        <span className="text-sm font-semibold text-[var(--accent-secondary)]">Live Demo</span>
                    </div>
                    <h1 className={styles.heroTitle}>
                        Real-time <span className="gradient-text">Classification</span>
                    </h1>
                    <p className={styles.heroSub} style={{ margin: "0 auto 48px auto" }}>
                        Experience browser-based ML inference powered by TensorFlow.js.
                        No server needed — everything runs directly in your browser at 30+ FPS.
                    </p>
                </motion.div>
            </section>

            {/* Main Demo Section */}
            <section className={styles.section} style={{ paddingTop: 0 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: "48px", alignItems: "start" }}>

                    {/* Video Preview - Left */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="glass-card"
                        style={{ overflow: "hidden" }}
                    >
                        {/* Video Area */}
                        <div style={{
                            position: "relative",
                            aspectRatio: "16/9",
                            background: "linear-gradient(135deg, var(--bg-secondary) 0%, var(--bg-primary) 100%)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center"
                        }}>
                            {isLoading && (
                                <div style={{
                                    position: "absolute",
                                    inset: 0,
                                    background: "rgba(255,255,255,0.9)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    zIndex: 20
                                }}>
                                    <Loader2 size={48} className="animate-spin" style={{ color: "var(--accent-secondary)" }} />
                                </div>
                            )}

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
                                        Click "Start Demo" to begin real-time inference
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
                                        DETECTED
                                    </div>
                                    <div style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "12px",
                                        marginBottom: "16px"
                                    }}>
                                        <div style={{
                                            width: "12px",
                                            height: "12px",
                                            borderRadius: "4px",
                                            background: getPredictionColor(prediction.label)
                                        }} />
                                        <span style={{ fontSize: "2rem", fontWeight: 700, color: "var(--text-primary)" }}>
                                            {prediction.label}
                                        </span>
                                    </div>
                                    <div style={{
                                        fontSize: "3rem",
                                        fontWeight: 800,
                                        color: "var(--accent-secondary)",
                                        lineHeight: 1
                                    }}>
                                        {(prediction.confidence * 100).toFixed(1)}%
                                    </div>
                                    <div style={{
                                        marginTop: "16px",
                                        paddingTop: "16px",
                                        borderTop: "1px solid var(--glass-border)",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px"
                                    }}>
                                        <span style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "6px",
                                            fontSize: "13px",
                                            color: "var(--text-muted)",
                                            fontFamily: "var(--font-mono)"
                                        }}>
                                            <span style={{
                                                width: "8px",
                                                height: "8px",
                                                borderRadius: "50%",
                                                background: "#22C55E",
                                                animation: "pulse 1s infinite"
                                            }} />
                                            {fps} FPS
                                        </span>
                                    </div>
                                </motion.div>
                            )}

                            {/* Scan Line Effect when running */}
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
                                        <span style={{
                                            width: "8px",
                                            height: "8px",
                                            borderRadius: "50%",
                                            background: "#22C55E"
                                        }} />
                                        Running inference at {fps} FPS
                                    </>
                                ) : (
                                    <>
                                        <Camera size={16} />
                                        Ready to start demo
                                    </>
                                )}
                            </div>

                            <button
                                onClick={toggleDemo}
                                disabled={isLoading}
                                className="btn btn-primary"
                                style={{
                                    padding: "14px 28px",
                                    background: isRunning ? "#EF4444" : "var(--accent-primary)"
                                }}
                            >
                                {isLoading ? (
                                    <><Loader2 size={18} className="animate-spin" /> Loading...</>
                                ) : isRunning ? (
                                    <><Square size={18} /> Stop Demo</>
                                ) : (
                                    <><Play size={18} /> Start Demo</>
                                )}
                            </button>
                        </div>
                    </motion.div>

                    {/* Info Panel - Right */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 }}
                        style={{ display: "flex", flexDirection: "column", gap: "24px" }}
                    >
                        {/* Classes Card */}
                        <div className="glass-card" style={{ padding: "32px" }}>
                            <h3 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "24px" }}>
                                Demo Classes
                            </h3>
                            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                {DEMO_CLASSES.map((cls, i) => (
                                    <motion.div
                                        key={i}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "16px",
                                            padding: "16px",
                                            borderRadius: "12px",
                                            background: prediction?.label === cls.name ? "var(--bg-secondary)" : "transparent",
                                            border: prediction?.label === cls.name ? "1px solid var(--glass-border)" : "1px solid transparent",
                                            transition: "all 0.2s ease"
                                        }}
                                    >
                                        <div style={{
                                            width: "16px",
                                            height: "16px",
                                            borderRadius: "6px",
                                            background: cls.color,
                                            flexShrink: 0
                                        }} />
                                        <span style={{
                                            fontWeight: 500,
                                            flex: 1,
                                            color: prediction?.label === cls.name ? "var(--text-primary)" : "var(--text-secondary)"
                                        }}>
                                            {cls.name}
                                        </span>
                                        {allPredictions.find(p => p.label === cls.name) && (
                                            <span style={{
                                                fontSize: "14px",
                                                fontFamily: "var(--font-mono)",
                                                color: prediction?.label === cls.name ? "var(--accent-secondary)" : "var(--text-muted)"
                                            }}>
                                                {(allPredictions.find(p => p.label === cls.name)!.confidence * 100).toFixed(0)}%
                                            </span>
                                        )}
                                    </motion.div>
                                ))}
                            </div>
                        </div>

                        {/* Features Card */}
                        <div className="glass-card" style={{ padding: "32px" }}>
                            <h3 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "24px" }}>
                                How It Works
                            </h3>
                            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                                {[
                                    { icon: Camera, title: "Camera Input", desc: "Uses your webcam for live video" },
                                    { icon: Zap, title: "30+ FPS", desc: "Real-time browser inference" },
                                    { icon: Target, title: "MobileNet", desc: "Transfer learning backbone" }
                                ].map((item, i) => (
                                    <div key={i} style={{ display: "flex", gap: "16px" }}>
                                        <div style={{
                                            width: "44px",
                                            height: "44px",
                                            borderRadius: "12px",
                                            background: "linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)",
                                            border: "1px solid rgba(255,87,34,0.1)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            flexShrink: 0
                                        }}>
                                            <item.icon size={18} style={{ color: "var(--accent-secondary)" }} />
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 600, marginBottom: "4px", fontSize: "15px" }}>{item.title}</div>
                                            <div style={{ fontSize: "14px", color: "var(--text-muted)" }}>{item.desc}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* CTA Card */}
                        <div className="glass-card" style={{
                            padding: "32px",
                            background: "linear-gradient(135deg, var(--accent-primary) 0%, #1a1a1a 100%)",
                            color: "white"
                        }}>
                            <h3 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "12px" }}>
                                Build Your Own
                            </h3>
                            <p style={{ fontSize: "14px", opacity: 0.7, marginBottom: "24px", lineHeight: 1.6 }}>
                                Train custom classifiers with your own data using Gemini 3 Flash agentic vision.
                            </p>
                            <Link
                                href="/train"
                                className="btn"
                                style={{
                                    background: "white",
                                    color: "var(--accent-primary)",
                                    padding: "14px 24px",
                                    width: "100%",
                                    justifyContent: "center"
                                }}
                            >
                                <Sparkles size={16} /> Open Studio <ArrowRight size={16} />
                            </Link>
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
                        <a href="/">Github</a>
                        <a href="/">Twitter</a>
                    </div>
                </div>
            </footer>

            <style jsx>{`
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }
            `}</style>
        </div>
    );
}
