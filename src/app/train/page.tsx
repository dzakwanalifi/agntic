"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useRef, useCallback } from "react";
import {
    ChevronLeft,
    Plus,
    Video,
    Camera,
    Upload,
    Brain,
    Zap,
    Info,
    MonitorPlay,
    Minus,
    Play,
    Square,
    Download,
    Eye,
    CheckCircle,
    AlertCircle,
    Loader2,
    X,
    RotateCcw,
    Sparkles
} from "lucide-react";
import { GeistSans } from "geist/font/sans";
import styles from "./page.module.css";

// ============================================
// Types
// ============================================

interface ClassType {
    id: string;
    name: string;
    samples: { imageBase64: string; id: string }[];
}

interface Message {
    id: string;
    agent: string;
    text: string;
    type: "info" | "success" | "warning" | "process" | "error";
}

type Stage = "idle" | "uploading" | "analyzing" | "collecting" | "training" | "inference";

// ============================================
// Main Component
// ============================================

export default function TrainStudio() {
    // State
    const [stage, setStage] = useState<Stage>("idle");
    const [classes, setClasses] = useState<ClassType[]>([]);
    const [messages, setMessages] = useState<Message[]>([
        { id: "0", agent: "SYSTEM", text: "Studio initialized. Upload a video or start capturing samples.", type: "info" }
    ]);
    const [activeClassId, setActiveClassId] = useState<string | null>(null);
    const [isTraining, setIsTraining] = useState(false);
    const [trainingProgress, setTrainingProgress] = useState(0);
    const [trainedModel, setTrainedModel] = useState<any>(null);
    const [modelClasses, setModelClasses] = useState<string[]>([]);
    const [prediction, setPrediction] = useState<{ label: string; confidence: number } | null>(null);
    const [fps, setFps] = useState(0);
    const [isCameraActive, setIsCameraActive] = useState(false);
    const [videoFile, setVideoFile] = useState<File | null>(null);
    const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

    // Refs
    const scrollRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const cameraRef = useRef<HTMLVideoElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const inferenceLoopRef = useRef<number | null>(null);
    const modelRef = useRef<any>(null);
    const mobileNetRef = useRef<any>(null);

    // Auto-scroll logs
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopCamera();
            if (inferenceLoopRef.current) {
                cancelAnimationFrame(inferenceLoopRef.current);
            }
        };
    }, []);

    // ============================================
    // Logging Helper
    // ============================================

    const addLog = useCallback((agent: string, text: string, type: Message["type"] = "info") => {
        setMessages(prev => [...prev, {
            id: Date.now().toString() + Math.random(),
            agent,
            text,
            type
        }]);
    }, []);

    // ============================================
    // Class Management
    // ============================================

    const addClass = () => {
        const newClass: ClassType = {
            id: Date.now().toString(),
            name: `Class ${String.fromCharCode(65 + classes.length)}`,
            samples: []
        };
        setClasses([...classes, newClass]);
        addLog("SYSTEM", `Added new class: ${newClass.name}`, "info");
    };

    const removeClass = (id: string) => {
        if (classes.length <= 2) {
            addLog("SYSTEM", "Cannot remove. Minimum 2 classes required.", "warning");
            return;
        }
        const cls = classes.find(c => c.id === id);
        setClasses(classes.filter(c => c.id !== id));
        addLog("SYSTEM", `Removed class: ${cls?.name}`, "info");
    };

    const updateClassName = (id: string, name: string) => {
        setClasses(classes.map(c => c.id === id ? { ...c, name } : c));
    };

    // ============================================
    // Camera Functions
    // ============================================

    const startCamera = async () => {
        try {
            addLog("CAMERA", "Requesting camera access...", "process");
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment", width: 640, height: 480 },
                audio: false
            });

            if (cameraRef.current) {
                cameraRef.current.srcObject = stream;
                await cameraRef.current.play();
            }

            streamRef.current = stream;
            setIsCameraActive(true);
            setStage("collecting");
            addLog("CAMERA", "Camera ready. Select a class and click 'Capture'.", "success");
        } catch (error) {
            addLog("CAMERA", `Failed to access camera: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
        }
    };

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if (cameraRef.current) {
            cameraRef.current.srcObject = null;
        }
        setIsCameraActive(false);
    };

    const captureFrame = (classId: string) => {
        if (!cameraRef.current || !isCameraActive) {
            addLog("SYSTEM", "Camera not active", "warning");
            return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = cameraRef.current.videoWidth;
        canvas.height = cameraRef.current.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.drawImage(cameraRef.current, 0, 0);
        const imageBase64 = canvas.toDataURL("image/jpeg", 0.8);

        setClasses(prev => prev.map(c => {
            if (c.id === classId) {
                return {
                    ...c,
                    samples: [...c.samples, { imageBase64, id: Date.now().toString() }]
                };
            }
            return c;
        }));

        const cls = classes.find(c => c.id === classId);
        addLog("CAPTURE", `Captured sample for ${cls?.name} (${(classes.find(c => c.id === classId)?.samples.length || 0) + 1} total)`, "success");
    };

    const removeSample = (classId: string, sampleId: string) => {
        setClasses(prev => prev.map(c => {
            if (c.id === classId) {
                return {
                    ...c,
                    samples: c.samples.filter(s => s.id !== sampleId)
                };
            }
            return c;
        }));
    };

    // ============================================
    // Video Upload & Analysis
    // ============================================

    const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setVideoFile(file);
        const url = URL.createObjectURL(file);
        setVideoPreviewUrl(url);
        setStage("uploading");
        addLog("UPLOAD", `Video loaded: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`, "success");
    };

    const analyzeVideo = async () => {
        if (!videoFile) {
            addLog("SYSTEM", "No video to analyze", "warning");
            return;
        }

        setStage("analyzing");
        addLog("ANALYZER", "Starting Gemini 3 Flash video analysis...", "process");

        try {
            // Convert video to base64 for direct Gemini analysis
            addLog("ANALYZER", "Preparing video for Gemini 3 Flash...", "process");

            const arrayBuffer = await videoFile.arrayBuffer();
            const base64 = btoa(
                new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
            );

            const sizeInMB = videoFile.size / (1024 * 1024);
            addLog("ANALYZER", `Video size: ${sizeInMB.toFixed(2)} MB`, "process");

            if (sizeInMB >= 20) {
                addLog("ANALYZER", "Large video detected - using Gemini File API...", "process");
            }

            addLog("ANALYZER", "Phase 1: Detecting classes and timestamps...", "process");

            // Analyze video directly
            const analyzeRes = await fetch("/api/analyze-direct", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    videoBase64: base64,
                    mimeType: videoFile.type || "video/mp4",
                    extractSamples: false // Get classes first
                })
            });

            const analyzeData = await analyzeRes.json();
            if (!analyzeData.success) throw new Error(analyzeData.error || "Analysis failed");

            const detectedClasses = analyzeData.data.classes || [];
            if (detectedClasses.length === 0) {
                throw new Error("No classes detected in video");
            }

            addLog("ANALYZER", `Detected ${detectedClasses.length} classes: ${detectedClasses.map((c: any) => c.label).join(", ")}`, "success");

            // Phase 2: Agentic Extraction
            setStage("analyzing"); // Keep in analyzing stage but with new message
            addLog("ANALYZER", "Phase 2: Agentic Vision extracting training samples...", "process");
            addLog("ANALYZER", "Gemini is zooming, cropping, and grounding samples...", "process");

            const extractionRes = await fetch("/api/analyze-direct", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    videoBase64: base64,
                    mimeType: videoFile.type || "video/mp4",
                    extractSamples: true // Full Agentic Vision extraction
                })
            });

            const extractionData = await extractionRes.json();
            if (!extractionData.success) throw new Error(extractionData.error || "Extraction failed");

            // Populate classes with actual samples from Gemini
            const samples: any[] = extractionData.data.samples || [];

            const newClasses = detectedClasses.map((c: any, i: number) => {
                const classSamples = samples
                    .filter(s => s.label === c.label)
                    .map((s, idx) => ({
                        id: `extracted-${Date.now()}-${i}-${idx}`,
                        imageBase64: s.imageBase64.startsWith('data:') ? s.imageBase64 : `data:${s.mimeType};base64,${s.imageBase64}`
                    }));

                return {
                    id: `class-${Date.now()}-${i}`,
                    name: c.label,
                    samples: classSamples
                };
            });

            setClasses(newClasses);
            addLog("ANALYZER", `Successfully extracted ${samples.length} samples across ${newClasses.length} classes!`, "success");
            addLog("ANALYZER", "Agentic Vision grounding complete. Model is ready for training.", "success");

            setStage("collecting");

        } catch (error) {
            addLog("ANALYZER", `Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
            setStage("idle");
        }
    };

    // ============================================
    // Training
    // ============================================

    const startTraining = async () => {
        // Check if we have enough samples
        const totalSamples = classes.reduce((sum, c) => sum + c.samples.length, 0);
        const minSamplesPerClass = classes.every(c => c.samples.length >= 5);

        if (totalSamples < 10) {
            addLog("ENGINEER", "Need at least 10 total samples to train", "warning");
            return;
        }

        if (!minSamplesPerClass) {
            addLog("ENGINEER", "Each class needs at least 5 samples", "warning");
            return;
        }

        setIsTraining(true);
        setStage("training");
        setTrainingProgress(0);

        try {
            addLog("ENGINEER", "Initializing TensorFlow.js...", "process");

            // Dynamically import ML modules (client-side only)
            const { initTensorFlow, loadMobileNet, trainModel, saveToIndexedDB } = await import("@/lib/ml") as any;

            await initTensorFlow();
            addLog("ENGINEER", "TensorFlow.js initialized with WebGL backend", "success");

            addLog("ENGINEER", "Loading MobileNetV2 feature extractor...", "process");
            await loadMobileNet();
            mobileNetRef.current = true;
            addLog("ENGINEER", "MobileNetV2 loaded (1280-dim features)", "success");

            // Prepare training samples
            const samples = classes.flatMap(c =>
                c.samples.map(s => ({
                    imageBase64: s.imageBase64,
                    label: c.name
                }))
            );

            addLog("ENGINEER", `Preparing dataset: ${samples.length} samples, ${classes.length} classes`, "process");

            // Train model
            addLog("ENGINEER", "Starting training (transfer learning)...", "process");

            const result = await trainModel(
                samples,
                {
                    epochs: 30,
                    batchSize: 16,
                    learningRate: 0.001,
                    validationSplit: 0.2,
                    patience: 5
                },
                (progress: any) => {
                    const pct = (progress.epoch / progress.totalEpochs) * 100;
                    setTrainingProgress(pct);
                    addLog("ENGINEER", `Epoch ${progress.epoch}/${progress.totalEpochs} - Accuracy: ${(progress.accuracy * 100).toFixed(1)}%`, "process");
                },
                (current: number, total: number) => {
                    if (current === 1) {
                        addLog("ENGINEER", `Extracting features: 0/${total}...`, "process");
                    } else if (current === total) {
                        addLog("ENGINEER", `Feature extraction complete: ${total} samples`, "success");
                    }
                }
            );

            modelRef.current = result.model;
            setModelClasses(result.classes);
            setTrainedModel(result);

            addLog("ENGINEER", `Training complete! Final accuracy: ${(result.finalAccuracy * 100).toFixed(1)}%`, "success");

            // Save to IndexedDB
            const modelId = `model-${Date.now()}`;
            await saveToIndexedDB(modelId, "Trained Model", result.model, result.classes, result.finalAccuracy);
            addLog("DEPLOYER", "Model saved to browser storage", "success");

            setStage("inference");
            addLog("SYSTEM", "Ready for inference! Click 'Start Inference' to test.", "success");

        } catch (error) {
            addLog("ENGINEER", `Training failed: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
            setStage("collecting");
        } finally {
            setIsTraining(false);
        }
    };

    // ============================================
    // Inference
    // ============================================

    const startInference = async () => {
        if (!modelRef.current || !mobileNetRef.current) {
            addLog("SYSTEM", "Model not ready", "warning");
            return;
        }

        try {
            // Make sure camera is running
            if (!isCameraActive) {
                await startCamera();
            }

            addLog("INFERENCE", "Starting real-time inference...", "process");

            const { loadModelForInference, runInferenceOnVideo } = await import("@/lib/ml") as any;
            await loadModelForInference(modelRef.current, modelClasses);

            let lastTime = performance.now();
            let frameCount = 0;

            const runLoop = async () => {
                if (!cameraRef.current || !isCameraActive) return;

                try {
                    const result = await runInferenceOnVideo(cameraRef.current, modelRef.current, modelClasses);
                    setPrediction({
                        label: result.topPrediction.label,
                        confidence: result.topPrediction.confidence
                    });

                    // Calculate FPS
                    frameCount++;
                    const now = performance.now();
                    if (now - lastTime >= 1000) {
                        setFps(frameCount);
                        frameCount = 0;
                        lastTime = now;
                    }
                } catch (e) {
                    // Skip frame on error
                }

                inferenceLoopRef.current = requestAnimationFrame(runLoop);
            };

            inferenceLoopRef.current = requestAnimationFrame(runLoop);
            addLog("INFERENCE", "Real-time inference running!", "success");

        } catch (error) {
            addLog("INFERENCE", `Inference error: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
        }
    };

    const stopInference = () => {
        if (inferenceLoopRef.current) {
            cancelAnimationFrame(inferenceLoopRef.current);
            inferenceLoopRef.current = null;
        }
        setPrediction(null);
        setFps(0);
        addLog("INFERENCE", "Inference stopped", "info");
    };

    // ============================================
    // Export Model
    // ============================================

    const exportModel = async () => {
        if (!modelRef.current) {
            addLog("SYSTEM", "No model to export", "warning");
            return;
        }

        try {
            const { exportModelAsFiles } = await import("@/lib/ml");
            await exportModelAsFiles(modelRef.current, "agntic-model", modelClasses);
            addLog("DEPLOYER", "Model exported as files!", "success");
        } catch (error) {
            addLog("DEPLOYER", `Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
        }
    };

    // ============================================
    // Reset
    // ============================================

    const resetStudio = () => {
        stopCamera();
        stopInference();
        setStage("idle");
        setClasses([
            { id: "1", name: "Class A", samples: [] },
            { id: "2", name: "Class B", samples: [] },
        ]);
        setMessages([
            { id: "0", agent: "SYSTEM", text: "Studio reset. Ready to start fresh.", type: "info" }
        ]);
        setTrainedModel(null);
        setModelClasses([]);
        setPrediction(null);
        setVideoFile(null);
        setVideoPreviewUrl(null);
        modelRef.current = null;
    };

    // ============================================
    // Render
    // ============================================

    const totalSamples = classes.reduce((sum, c) => sum + c.samples.length, 0);
    const canTrain = totalSamples >= 10 && classes.every(c => c.samples.length >= 5);

    return (
        <div className={styles.studio}>
            {/* Header */}
            <header className={styles.header}>
                <div className={styles.headerInner}>
                    <div className={styles.headerLeft}>
                        <Link href="/" className={styles.backBtn}>
                            <ChevronLeft size={14} />
                        </Link>
                        <div className={styles.logo}>
                            <Image src="/logo-black.svg" alt="Agntic Icon" width={20} height={20} />
                            <span className={`${styles.logoText} ${GeistSans.className}`}>Agntic</span>
                        </div>
                        <span className={styles.studioLabel}>Studio</span>
                    </div>
                    <div className={styles.headerRight}>
                        {stage === "inference" && trainedModel && (
                            <button className={styles.actionBtn} onClick={exportModel}>
                                <Download size={16} /> Export
                            </button>
                        )}
                        <button className={styles.iconBtn} onClick={resetStudio} title="Reset">
                            <RotateCcw size={16} />
                        </button>
                        {stage === "collecting" && canTrain && (
                            <button
                                className="btn btn-primary"
                                onClick={startTraining}
                                disabled={isTraining}
                            >
                                {isTraining ? (
                                    <><Loader2 size={16} className="animate-spin" /> Training {trainingProgress.toFixed(0)}%</>
                                ) : (
                                    <><Brain size={16} /> Train Model</>
                                )}
                            </button>
                        )}
                        {stage === "inference" && (
                            <button
                                className="btn btn-primary"
                                onClick={inferenceLoopRef.current ? stopInference : startInference}
                            >
                                {inferenceLoopRef.current ? (
                                    <><Square size={16} /> Stop</>
                                ) : (
                                    <><Eye size={16} /> Start Inference</>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className={styles.main}>
                {/* Sidebar - Classes */}
                <div className={styles.sidebar}>
                    <div className={styles.sidebarHeader}>
                        <h3>Classes ({classes.length})</h3>
                        <button className={styles.iconBtn} onClick={addClass}>
                            <Plus size={16} />
                        </button>
                    </div>
                    <div className={styles.classContent}>
                        {classes.map((cls) => (
                            <div
                                key={cls.id}
                                className={`${styles.classItem} ${activeClassId === cls.id ? styles.classItemActive : ''}`}
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <input
                                        className={styles.classInput}
                                        value={cls.name}
                                        onChange={(e) => updateClassName(cls.id, e.target.value)}
                                    />
                                    <button
                                        onClick={() => removeClass(cls.id)}
                                        className="opacity-20 hover:opacity-100 transition-opacity"
                                    >
                                        <Minus size={14} />
                                    </button>
                                </div>

                                {/* Sample thumbnails */}
                                <div className={styles.sampleGrid}>
                                    {cls.samples.slice(0, 8).map((sample) => (
                                        <div key={sample.id} className={styles.sampleThumb}>
                                            <img src={sample.imageBase64} alt="sample" />
                                            <button
                                                className={styles.sampleRemove}
                                                onClick={() => removeSample(cls.id, sample.id)}
                                            >
                                                <X size={10} />
                                            </button>
                                        </div>
                                    ))}
                                    {cls.samples.length > 8 && (
                                        <div className={styles.sampleMore}>+{cls.samples.length - 8}</div>
                                    )}
                                </div>

                                <div className="flex gap-2 mt-3">
                                    <button
                                        className={styles.actionBtn}
                                        onClick={() => {
                                            setActiveClassId(cls.id);
                                            if (!isCameraActive) startCamera();
                                        }}
                                    >
                                        <Camera size={14} /> {activeClassId === cls.id ? 'Active' : 'Select'}
                                    </button>
                                    {activeClassId === cls.id && isCameraActive && (
                                        <button
                                            className={`${styles.actionBtn} ${styles.captureBtn}`}
                                            onClick={() => captureFrame(cls.id)}
                                        >
                                            <Sparkles size={14} /> Capture
                                        </button>
                                    )}
                                </div>

                                <div className={styles.sampleCount}>
                                    {cls.samples.length} samples {cls.samples.length < 5 && <span className="text-orange-500">(min 5)</span>}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Training status */}
                    {totalSamples > 0 && (
                        <div className={styles.trainingStatus}>
                            <div className={styles.statusRow}>
                                <span>Total samples:</span>
                                <span className="font-semibold">{totalSamples}</span>
                            </div>
                            {canTrain ? (
                                <div className={styles.statusReady}>
                                    <CheckCircle size={14} /> Ready to train
                                </div>
                            ) : (
                                <div className={styles.statusPending}>
                                    <AlertCircle size={14} /> Need more samples
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Viewport */}
                <div className={styles.viewport}>
                    <div className={styles.videoArea}>
                        {/* Camera view */}
                        {isCameraActive && (
                            <video
                                ref={cameraRef}
                                className={styles.cameraFeed}
                                autoPlay
                                playsInline
                                muted
                            />
                        )}

                        {/* Video preview */}
                        {videoPreviewUrl && !isCameraActive && (
                            <video
                                ref={videoRef}
                                src={videoPreviewUrl}
                                className={styles.videoPreview}
                                controls
                            />
                        )}

                        {/* Idle state */}
                        {!isCameraActive && !videoPreviewUrl && (
                            <div className="text-center">
                                <MonitorPlay size={40} className="mx-auto mb-4 opacity-10" />
                                <p className="text-sm font-medium opacity-40 mb-4">Upload video or capture samples</p>
                                <div className="flex gap-3 justify-center">
                                    <button
                                        className={styles.actionBtn}
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <Upload size={16} /> Upload Video
                                    </button>
                                    <button
                                        className={styles.actionBtn}
                                        onClick={startCamera}
                                    >
                                        <Camera size={16} /> Start Camera
                                    </button>
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="video/mp4,video/webm,video/quicktime"
                                    onChange={handleVideoUpload}
                                    className="hidden"
                                />
                            </div>
                        )}

                        {/* Prediction overlay */}
                        {prediction && (
                            <div className={styles.predictionOverlay}>
                                <div className={styles.predictionLabel}>{prediction.label}</div>
                                <div className={styles.predictionConfidence}>
                                    {(prediction.confidence * 100).toFixed(1)}%
                                </div>
                                <div className={styles.predictionFps}>{fps} FPS</div>
                            </div>
                        )}

                        {/* Analyze button */}
                        {videoPreviewUrl && stage === "uploading" && (
                            <button
                                className={`${styles.analyzeBtn} btn btn-primary`}
                                onClick={analyzeVideo}
                            >
                                <Zap size={16} /> Analyze with Gemini
                            </button>
                        )}

                        {/* Camera controls */}
                        {isCameraActive && (
                            <div className={styles.cameraControls}>
                                <button className={styles.controlBtn} onClick={stopCamera}>
                                    <Square size={16} /> Stop Camera
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Console */}
                    <div className={styles.console}>
                        <div className={styles.consoleHeader}>
                            <span>Activity Log</span>
                            {isTraining && (
                                <div className={styles.progressBar}>
                                    <div
                                        className={styles.progressFill}
                                        style={{ width: `${trainingProgress}%` }}
                                    />
                                </div>
                            )}
                        </div>
                        <div className={styles.logs} ref={scrollRef}>
                            <AnimatePresence mode="popLayout">
                                {messages.map((msg) => (
                                    <motion.div
                                        key={msg.id}
                                        initial={{ opacity: 0, y: 5 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className={`${styles.logLine} ${styles[`log_${msg.type}`]}`}
                                    >
                                        <span className={styles.agentTag}>{msg.agent}</span>
                                        <span className={styles.logText}>{msg.text}</span>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
