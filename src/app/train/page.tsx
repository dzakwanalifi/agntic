"use client";

import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useRef, useCallback } from "react";
import type { LayersModel } from "@tensorflow/tfjs";
import {
    ChevronLeft,
    Plus,
    Camera,
    Upload,
    Brain,
    Zap,
    MonitorPlay,
    Minus,
    Square,
    Download,
    Eye,
    CheckCircle,
    AlertCircle,
    Loader2,
    X,
    Sparkles,
    Edit2,
    Trash2,
    BarChart2,
    ChevronRight,
    Search,
    Home
} from "lucide-react";
import { GeistSans } from "geist/font/sans";
import Link from "next/link";
import styles from "./page.module.css";
import { TrainingMetricsPanel, ReadinessCheckPanel, type TrainingMetrics } from "@/components/TrainingMetrics";

// ============================================
// Types
// ============================================

interface ClassType {
    id: string;
    name: string;
    samples: { imageBase64: string; id: string }[];
}

interface Project {
    id: string;
    userId: string;
    name: string;
    classes: ClassType[];
    hasModel: boolean;
    modelUrl?: string;
    weightsUrl?: string;
    accuracy?: number;
    createdAt: string;
    updatedAt: string;
}

interface DetectedClass {
    label: string;
}

interface ExtractedSample {
    label: string;
    imageBase64: string;
    mimeType?: string;
}

interface Message {
    id: string;
    agent: string;
    text: string;
    type: "info" | "success" | "warning" | "process" | "error";
}

type Stage = "dashboard" | "setup" | "idle" | "uploading" | "analyzing" | "collecting" | "training" | "inference";

// ============================================
// Main Component
// ============================================

export default function TrainStudio() {
    // State
    const [stage, setStage] = useState<Stage>("dashboard");
    const [projects, setProjects] = useState<Project[]>([]);
    const [projectName, setProjectName] = useState("");
    const [classes, setClasses] = useState<ClassType[]>([]);
    const [messages, setMessages] = useState<Message[]>([
        { id: "0", agent: "SYSTEM", text: "Studio initialized. Project Dashboard ready.", type: "info" }
    ]);
    const [activeClassId, setActiveClassId] = useState<string | null>(null);
    const [isTraining, setIsTraining] = useState(false);
    const [trainingProgress, setTrainingProgress] = useState(0);
    const [trainedModel, setTrainedModel] = useState<unknown>(null);
    const [modelClasses, setModelClasses] = useState<string[]>([]);
    const [prediction, setPrediction] = useState<{ label: string; confidence: number } | null>(null);
    const [fps, setFps] = useState(0);
    const [isCameraActive, setIsCameraActive] = useState(false);
    const [videoFile, setVideoFile] = useState<File | null>(null);
    const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

    const [sessionId, setSessionId] = useState<string | null>(null);
    const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);

    // Modal State
    const [modal, setModal] = useState<"rename" | "delete" | null>(null);
    const [modalProjectId, setModalProjectId] = useState<string | null>(null);
    const [modalInputValue, setModalInputValue] = useState("");

    // Training Metrics State
    const [showMetrics, setShowMetrics] = useState(false);
    const [trainingMetrics, setTrainingMetrics] = useState<TrainingMetrics | null>(null);

    // Training Settings
    const [trainingConfig, setTrainingConfig] = useState({
        epochs: 30,
        learningRate: 0.001,
        batchSize: 16,
        dataAugmentation: true
    });

    const [isDeploying, setIsDeploying] = useState(false);

    const [sidebarTab, setSidebarTab] = useState<"dataset" | "config">("dataset");

    const isInferenceActiveRef = useRef<boolean>(false);

    const fetchProjects = async (sId: string) => {
        const { listProjectsForUser } = await import("@/lib/firebase");
        const projs = await listProjectsForUser(sId);
        setProjects(projs as unknown as Project[]);
    };

    // Initialize Session
    useEffect(() => {
        const initSession = async () => {
            const { getSessionId } = await import("@/lib/firebase");
            const sId = getSessionId();
            if (sId) {
                setSessionId(sId);
                await fetchProjects(sId);
            }
        };
        initSession();
    }, []);

    const startNewProject = () => {
        setProjectName(""); // Reset for new project
        setStage("setup");
    };

    const confirmSetup = async () => {
        if (!projectName.trim() || !sessionId) return;

        const { createProject } = await import("@/lib/firebase");
        const newProj = await createProject(sessionId, projectName);

        setCurrentProjectId(newProj.id);
        setClasses(newProj.classes);
        setProjects([newProj, ...projects]);
        setStage("idle");
        addLog("SYSTEM", `Project "${projectName}" initialized. Ready to build the brain.`, "success");
    };

    const loadProject = async (proj: Project) => {
        // Guard against re-loading the same project
        if (currentProjectId === proj.id) {
            addLog("SYSTEM", "Project already loaded", "info");
            return;
        }

        setCurrentProjectId(proj.id);
        setProjectName(proj.name || "Untitled Brain");

        // Load classes - ensure we always have a valid array
        const projectClasses = proj.classes || [];

        if (projectClasses.length > 0) {
            try {
                const { loadSamplesFromLocal } = await import("@/lib/sampleStorage");
                const localSamples = await loadSamplesFromLocal(proj.id);

                // Merge local samples with class metadata
                const classesWithSamples = projectClasses.map((cls: ClassType) => ({
                    ...cls,
                    samples: localSamples.get(cls.id) || cls.samples || []
                }));

                setClasses(classesWithSamples);

                const totalSamples = classesWithSamples.reduce((sum: number, c: ClassType) => sum + (c.samples?.length || 0), 0);
                addLog("SYSTEM", `Loaded ${classesWithSamples.length} classes with ${totalSamples} samples`, "info");
            } catch (err) {
                console.error("Failed to load samples from IndexedDB:", err);
                // Fall back to project classes with empty samples
                setClasses(projectClasses.map((c: ClassType) => ({ ...c, samples: c.samples || [] })));
            }
        } else {
            // No classes - set empty array
            setClasses([]);
        }

        addLog("SYSTEM", `Loaded project: ${proj.name}`, "info");

        // If project has a model, load it too
        if (proj.hasModel && proj.modelUrl) {
            try {
                const { loadModelFromCloud } = await import("@/lib/firebase");
                const { deserializeModelFromCloud } = await import("@/lib/ml/serialization");
                const { loadMobileNet } = await import("@/lib/ml/mobilenet");

                addLog("SYSTEM", "Loading pre-trained brain from cloud...", "process");
                const modelArtifacts = await loadModelFromCloud(proj.modelUrl);

                // Trust deserializeModelFromCloud to validate the artifacts
                const model = await deserializeModelFromCloud(modelArtifacts);

                // Prep for inference
                modelRef.current = model;
                const mClasses = modelArtifacts.classes || projectClasses.map((c: ClassType) => c.name);
                setModelClasses(mClasses);

                // Initialize the inference engine globals
                const { loadModelForInference } = await import("@/lib/ml/inference");
                await loadModelForInference(model, mClasses);

                // Initialize MobileNet too
                mobileNetRef.current = await loadMobileNet();

                setStage("inference");
                addLog("SYSTEM", "Brain connected! Ready for instant inference.", "success");
            } catch (err) {
                console.error("Failed to load cloud model:", err);
                const isInvalidData = err instanceof Error && err.message.includes("Invalid model data");

                if (isInvalidData) {
                    addLog("SYSTEM", "The pre-trained brain in the cloud is incompatible with this version of Agntic.", "warning");
                    addLog("SYSTEM", "Please retrain and redeploy to fix this.", "info");
                } else {
                    addLog("SYSTEM", "Could not connect to cloud brain. You may need to retrain.", "warning");
                }

                setStage("collecting");
            }
        } else {
            setStage("collecting");
        }
    };

    const deleteProject = async (e: React.MouseEvent, pId: string) => {
        e.stopPropagation();
        setModalProjectId(pId);
        setModal("delete");
    };

    const confirmDelete = async () => {
        if (!modalProjectId) return;

        try {
            // Delete associated model from IndexedDB
            const { deleteFromIndexedDB } = await import("@/lib/ml/modelIO");
            await deleteFromIndexedDB(`model-${modalProjectId}`).catch(() => { }); // Catch to prevent failure if model doesn't exist
        } catch (err) {
            console.error("Failed to delete model from IndexedDB:", err);
        }

        // Delete samples from IndexedDB first
        try {
            const { deleteSamplesFromLocal } = await import("@/lib/sampleStorage");
            await deleteSamplesFromLocal(modalProjectId);
        } catch (err) {
            console.error("Failed to delete samples from IndexedDB:", err);
        }

        // Delete project from Firebase
        const { deleteProjectFromCloud } = await import("@/lib/firebase");
        await deleteProjectFromCloud(modalProjectId);
        setProjects(projects.filter(p => p.id !== modalProjectId));
        setModal(null);
        setModalProjectId(null);
    };

    const renameProject = async (e: React.MouseEvent, pId: string) => {
        e.stopPropagation();
        const proj = projects.find(p => p.id === pId);
        setModalProjectId(pId);
        setModalInputValue(proj?.name || "");
        setModal("rename");
    };

    const confirmRename = async () => {
        if (!modalProjectId || !modalInputValue.trim()) return;
        const { renameProjectInCloud } = await import("@/lib/firebase");
        await renameProjectInCloud(modalProjectId, modalInputValue);
        setProjects(projects.map(p => p.id === modalProjectId ? { ...p, name: modalInputValue } : p));
        if (currentProjectId === modalProjectId) setProjectName(modalInputValue);
        setModal(null);
        setModalProjectId(null);
        setModalInputValue("");
    };

    const exitStudio = () => {
        stopCamera();
        stopInference();
        setStage("dashboard");
        setClasses([]);
        setCurrentProjectId(null);
        setProjectName("");
    };

    // Save to Cloud and IndexedDB whenever classes change
    useEffect(() => {
        if (currentProjectId && classes.length > 0) {
            const timer = setTimeout(async () => {
                try {
                    // Save samples to IndexedDB (local, handles large base64 data)
                    const { saveSamplesToLocal } = await import("@/lib/sampleStorage");
                    await saveSamplesToLocal(currentProjectId, classes);

                    // Save metadata to Firebase (strips base64 to avoid size limit)
                    const { saveProjectToCloud } = await import("@/lib/firebase");
                    await saveProjectToCloud(currentProjectId, { classes });
                } catch (err) {
                    console.error("Failed to save project:", err);
                }
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [classes, currentProjectId]);

    // Refs
    const scrollRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const cameraRef = useRef<HTMLVideoElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const inferenceLoopRef = useRef<number | null>(null);
    const modelRef = useRef<LayersModel | null>(null);
    const mobileNetRef = useRef<unknown>(null);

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

    const removeClass = async (id: string) => {
        if (classes.length <= 2) {
            addLog("SYSTEM", "Cannot remove. Minimum 2 classes required.", "warning");
            return;
        }
        const cls = classes.find(c => c.id === id);
        setClasses(classes.filter(c => c.id !== id));

        // Also delete samples from IndexedDB
        if (currentProjectId) {
            try {
                const { deleteClassSamplesFromLocal } = await import("@/lib/sampleStorage");
                await deleteClassSamplesFromLocal(currentProjectId, id);
            } catch (err) {
                console.error("Failed to delete class samples:", err);
            }
        }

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
            const sizeInMB = videoFile.size / (1024 * 1024);
            addLog("ANALYZER", `Video size: ${sizeInMB.toFixed(2)} MB`, "process");

            let videoUrl: string | null = null;
            if (sizeInMB >= 50) {
                addLog("ANALYZER", "Stabilizing large video - uploading to Firebase Storage...", "process");
                const { uploadVideoToFirebase, getSessionId } = await import("@/lib/firebase");
                const userId = getSessionId() || "anonymous";
                const pid = currentProjectId || "temp";
                
                videoUrl = await uploadVideoToFirebase(videoFile, userId, pid);
                addLog("ANALYZER", "Upload complete. Analyzing via cloud URL...", "success");
            }

            addLog("ANALYZER", "Phase 1: Agentic classification...", "process");

            // Use JSON if we have a URL, otherwise FormData (more efficient)
            let analyzeRes;
            if (videoUrl) {
                analyzeRes = await fetch("/api/analyze-direct", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        videoUrl,
                        extractSamples: false
                    })
                });
            } else {
                const formData = new FormData();
                formData.append("video", videoFile);
                formData.append("extractSamples", "false");
                analyzeRes = await fetch("/api/analyze-direct", {
                    method: "POST",
                    body: formData
                });
            }

            if (!analyzeRes.ok) {
                const errorText = await analyzeRes.text();
                console.error("Analysis API failed:", errorText);
                throw new Error(`Analysis failed (${analyzeRes.status}): Please try a smaller video or check connection.`);
            }

            const analyzeData = await analyzeRes.json();
            if (!analyzeData.success) throw new Error(analyzeData.error || "Analysis failed");

            const detectedClasses: DetectedClass[] = analyzeData.data.classes || [];
            if (detectedClasses.length === 0) {
                throw new Error("No classes detected in video");
            }

            addLog("ANALYZER", `Detected ${detectedClasses.length} classes: ${detectedClasses.map((c: DetectedClass) => c.label).join(", ")}`, "success");

            // Phase 2: Agentic Extraction
            setStage("analyzing"); // Keep in analyzing stage but with new message
            addLog("ANALYZER", "Phase 2: Agentic Vision extracting training samples...", "process");
            addLog("ANALYZER", "Gemini is zooming, cropping, and grounding samples...", "process");

            // Pass detected class labels to Phase 2 for consistent extraction
            const classLabels = detectedClasses.map((c: DetectedClass) => c.label);

            let extractionRes;
            if (videoUrl) {
                extractionRes = await fetch("/api/analyze-direct", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        videoUrl,
                        extractSamples: true,
                        classes: classLabels
                    })
                });
            } else {
                const extractionFormData = new FormData();
                extractionFormData.append("video", videoFile);
                extractionFormData.append("extractSamples", "true");
                extractionFormData.append("classes", JSON.stringify(classLabels));
                extractionRes = await fetch("/api/analyze-direct", {
                    method: "POST",
                    body: extractionFormData
                });
            }

            if (!extractionRes.ok) {
                const errorText = await extractionRes.text();
                console.error("Extraction API failed:", errorText);
                throw new Error(`Extraction failed (${extractionRes.status}): Server was unable to process samples.`);
            }

            const extractionData = await extractionRes.json();
            if (!extractionData.success) throw new Error(extractionData.error || "Extraction failed");

            // Populate classes with actual samples from Gemini
            const samples: ExtractedSample[] = extractionData.data.samples || [];

            // Debug: log what we received
            console.log("Extracted samples:", samples.length);
            console.log("Sample labels:", [...new Set(samples.map(s => s.label))]);
            console.log("Detected class labels:", detectedClasses.map((c: DetectedClass) => c.label));

            const newClasses = detectedClasses.map((c: DetectedClass, i: number) => {
                // Ensure we have a valid label even if Gemini failed
                const aiResult = c as { label?: string; name?: string; class?: string };
                const rawLabel = aiResult.label || aiResult.name || aiResult.class || `Class ${i + 1}`;
                const classLabel = String(rawLabel).toLowerCase().trim();

                // Case-insensitive matching for robustness
                const classSamples = samples
                    .filter(s => {
                        const sampleResult = s as { label?: string; name?: string; object?: string };
                        const sampleLabel = String(sampleResult.label || sampleResult.name || sampleResult.object || "").toLowerCase().trim();
                        return sampleLabel === classLabel;
                    })
                    .map((s, idx) => ({
                        id: `extracted-${Date.now()}-${i}-${idx}`,
                        imageBase64: s.imageBase64?.startsWith('data:')
                            ? s.imageBase64
                            : `data:${s.mimeType || 'image/jpeg'};base64,${s.imageBase64}`
                    }))
                    .filter(s => s.imageBase64 && s.imageBase64.length > 50); // Filter out empty/invalid samples

                console.log(`Class "${rawLabel}": found ${classSamples.length} samples`);

                return {
                    id: `class-${Date.now()}-${i}`,
                    name: String(rawLabel),
                    samples: classSamples
                };
            });

            // Count total actual samples
            const actualSampleCount = newClasses.reduce((sum: number, cl: ClassType) => sum + cl.samples.length, 0);

            setClasses(newClasses);
            addLog("ANALYZER", `Successfully extracted ${actualSampleCount} samples across ${newClasses.length} classes!`, "success");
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
            const { initTensorFlow } = await import("@/lib/ml/tensorflow");
            const { loadMobileNet } = await import("@/lib/ml/mobilenet");
            const { trainModel } = await import("@/lib/ml/training");
            const { saveToIndexedDB } = await import("@/lib/ml/modelIO");

            await initTensorFlow();
            addLog("ENGINEER", "TensorFlow.js initialized with WebGL backend", "success");

            addLog("ENGINEER", "Loading MobileNetV2 feature extractor...", "process");
            mobileNetRef.current = await loadMobileNet();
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
                    epochs: trainingConfig.epochs,
                    batchSize: trainingConfig.batchSize,
                    learningRate: trainingConfig.learningRate,
                    useAugmentation: trainingConfig.dataAugmentation,
                    validationSplit: 0.2,
                    patience: 5
                },
                (progress: { epoch: number; totalEpochs: number; accuracy: number; loss: number }) => {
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

            // Set training metrics for performance report
            setTrainingMetrics({
                finalAccuracy: result.finalAccuracy,
                classAccuracies: result.perClassAccuracy,
                confusionMatrix: result.confusionMatrix,
                classes: result.classes,
                history: result.history,
                trainingTime: result.trainingTimeMs / 1000
            });

            addLog("ENGINEER", `Training complete! Final accuracy: ${(result.finalAccuracy * 100).toFixed(1)}%`, "success");

            // Save result to IndexedDB for inference using project ID for 1-to-1 mapping
            const modelId = `model-${currentProjectId}`;
            await saveToIndexedDB(
                modelId,
                projectName, // Use projectName for the model name
                result.model,
                result.classes,
                result.finalAccuracy
            );
            addLog("DEPLOYER", "Model saved to browser storage", "success");

            setStage("inference");
            addLog("SYSTEM", "Switching to inference mode...", "success");

            // Auto-start inference after a short delay
            setIsTraining(false);
            setTimeout(() => {
                startInference();
            }, 500);
            return; // Early return since we handled setIsTraining

        } catch (error) {
            addLog("ENGINEER", `Training failed: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
            setStage("collecting");
        } finally {
            setIsTraining(false);
        }

    };

    const handleDeploy = async () => {
        if (!currentProjectId || !modelRef.current) {
            addLog("DEPLOYER", "No active project or model to deploy", "warning");
            return;
        }

        setIsDeploying(true);
        addLog("DEPLOYER", "Orchestrating model deployment to Agntic Edge...", "process");

        try {
            const { serializeModelForCloud } = await import("@/lib/ml/serialization");
            const serializedModel = await serializeModelForCloud(modelRef.current, modelClasses);

            const { saveModelToCloud } = await import("@/lib/firebase");
            const modelUrl = await saveModelToCloud(currentProjectId, serializedModel);

            addLog("DEPLOYER", "Brain successfully deployed to Agntic Edge!", "success");
            addLog("DEPLOYER", `Live Edge URL: ${modelUrl}`, "info");
        } catch (err) {
            console.error("Deployment error:", err);
            addLog("DEPLOYER", "Deployment failed. Check connection.", "error");
        } finally {
            setIsDeploying(false);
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
                // Wait a bit for camera to initialize
                await new Promise(r => setTimeout(r, 500));
            }

            addLog("INFERENCE", "Starting real-time inference...", "process");

            const { loadModelForInference, runInferenceOnVideo } = await import("@/lib/ml/inference");
            await loadModelForInference(modelRef.current as LayersModel, modelClasses);

            isInferenceActiveRef.current = true;
            let lastTime = performance.now();
            let frameCount = 0;

            const runLoop = async () => {
                // Use ref instead of state to properly track in closure
                if (!cameraRef.current || !isInferenceActiveRef.current) {
                    console.log("Inference loop stopped - camera or ref inactive");
                    return;
                }

                try {
                    const result = await runInferenceOnVideo(cameraRef.current);

                    // Check if result has valid prediction
                    if (result && result.topPrediction) {
                        setPrediction({
                            label: result.topPrediction.label || "Unknown",
                            confidence: result.topPrediction.confidence || 0
                        });
                    }

                    // Calculate FPS
                    frameCount++;
                    const now = performance.now();
                    if (now - lastTime >= 1000) {
                        setFps(frameCount);
                        frameCount = 0;
                        lastTime = now;
                    }
                } catch {
                    // Silently skip frame errors to not spam console
                }

                if (isInferenceActiveRef.current) {
                    inferenceLoopRef.current = requestAnimationFrame(runLoop);
                }
            };

            inferenceLoopRef.current = requestAnimationFrame(runLoop);
            addLog("INFERENCE", "Real-time inference running!", "success");

        } catch (error) {
            addLog("INFERENCE", `Inference error: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
        }
    };

    const stopInference = () => {
        isInferenceActiveRef.current = false;
        if (inferenceLoopRef.current) {
            cancelAnimationFrame(inferenceLoopRef.current);
            inferenceLoopRef.current = null;
        }
        setPrediction(null);
        setFps(0);
        addLog("INFERENCE", "Inference stopped", "info");
    };

    // ============================================
    // Render
    // ============================================

    const totalSamples = classes.reduce((sum, c) => sum + c.samples.length, 0);
    const canTrain = totalSamples >= 10 && classes.every(c => c.samples.length >= 5);

    if (stage === "dashboard") {
        return (
            <div className={styles.dashboard}>
                <div className={styles.dashboardHero}>
                    <div className={styles.heroContent}>
                        <div className={styles.logoBadge}>
                            <Image src="/logo-black.svg" alt="Agntic" width={24} height={24} />
                            <span>Agntic Vision Studio</span>
                        </div>
                        <h1 className={GeistSans.className}>Train Your Own AI</h1>
                        <p>Turn image and data into edge-ready intelligence in minutes.</p>
                        <div className="flex gap-4 justify-center mt-6">
                            <button className={styles.createBtn} onClick={startNewProject}>
                                <Plus size={18} /> Create New Brain
                            </button>
                            <Link href="/">
                                <button className={styles.cancelBtn} style={{ padding: '0 24px', height: '48px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Home size={18} /> Back to Landing
                                </button>
                            </Link>
                        </div>
                    </div>
                </div>

                <div className={styles.projectSection}>
                    <div className={styles.sectionHeader}>
                        <h2>My Brains</h2>
                        <div className={styles.searchBar}>
                            <Search size={14} />
                            <input type="text" placeholder="Search projects..." />
                        </div>
                    </div>

                    <div className={styles.projectGrid}>
                        {projects.map((proj) => (
                            <div key={proj.id} className={styles.projectCard} onClick={() => loadProject(proj)}>
                                <div className={styles.projIcon}>
                                    <Brain size={24} />
                                </div>
                                <div className={styles.projInfo}>
                                    <h3>{proj.name}</h3>
                                    <p>{proj.classes?.length || 0} classes • {new Date(proj.updatedAt).toLocaleDateString()}</p>
                                </div>
                                <div className={styles.projActions}>
                                    {proj.hasModel && <div className={styles.badge}><Zap size={10} /> Edge Ready</div>}
                                    <button onClick={(e) => renameProject(e, proj.id)} title="Rename">
                                        <Edit2 size={14} />
                                    </button>
                                    <button onClick={(e) => deleteProject(e, proj.id)} title="Delete">
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Modals */}
                <AnimatePresence>
                    {modal && (
                        <div className={styles.modalOverlay} onClick={() => setModal(null)}>
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className={styles.modal}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className={styles.modalHeader}>
                                    <h3>{modal === "rename" ? "Rename Brain" : "Delete Brain"}</h3>
                                    <button onClick={() => setModal(null)}><X size={16} /></button>
                                </div>
                                <div className={styles.modalBody}>
                                    {modal === "rename" ? (
                                        <>
                                            <p>Enter a new name for your brain.</p>
                                            <input
                                                className={styles.modalInput}
                                                value={modalInputValue}
                                                onChange={(e) => setModalInputValue(e.target.value)}
                                                placeholder="Brain name..."
                                                autoFocus
                                            />
                                        </>
                                    ) : (
                                        <p>Are you sure you want to delete this brain? This action cannot be undone.</p>
                                    )}
                                </div>
                                <div className={styles.modalFooter}>
                                    <button className={styles.cancelBtn} onClick={() => setModal(null)}>Cancel</button>
                                    <button
                                        className={modal === "delete" ? styles.deleteBtn : styles.confirmBtn}
                                        onClick={modal === "rename" ? confirmRename : confirmDelete}
                                    >
                                        {modal === "rename" ? "Rename" : "Delete"}
                                    </button>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>
            </div>
        );
    }

    if (stage === "setup") {
        return (
            <div className={styles.setupContainer}>
                <div className={styles.setupCard}>
                    <div className={styles.setupHeader}>
                        <div className={styles.setupLogo}>
                            <Brain size={32} />
                        </div>
                        <h1>Naming your Brain</h1>
                        <p>Give your AI project a distinct identity.</p>
                    </div>

                    <div className={styles.setupBody}>
                        <div className={styles.inputGroup}>
                            <label>Brain Name</label>
                            <input
                                type="text"
                                placeholder="e.g. Traffic Monitor, Quality Scan..."
                                value={projectName}
                                onChange={(e) => setProjectName(e.target.value)}
                                autoFocus
                            />
                        </div>
                    </div>

                    <div className={styles.setupFooter}>
                        <button className={styles.cancelBtn} onClick={() => setStage("dashboard")}>Cancel</button>
                        <button
                            className={styles.startBtn}
                            onClick={confirmSetup}
                            disabled={!projectName.trim()}
                        >
                            <Sparkles size={16} /> Initialize Brain
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.studio}>
            {/* Header */}
            <header className={styles.header}>
                <div className={styles.headerInner}>
                    <div className={styles.headerLeft}>
                        <button onClick={exitStudio} className={styles.backBtn}>
                            <ChevronLeft size={14} />
                        </button>
                        <div className={styles.logo}>
                            <Image src="/logo-black.svg" alt="Agntic Icon" width={20} height={20} />
                            <span className={`${styles.logoText} ${GeistSans.className}`}>Agntic</span>
                        </div>
                        <div className={styles.breadcrumb}>
                            <ChevronRight size={14} className={styles.breadSep} />
                            <span className={styles.projName}>{projectName}</span>
                        </div>
                    </div>
                    <div className={styles.headerRight}>
                        <div className={styles.stageBadges}>
                            <button
                                className={`${styles.stageBadge} ${(stage === "collecting" || stage === "idle" || stage === "analyzing") ? styles.active : ""}`}
                                onClick={() => {
                                    stopInference();
                                    setStage("collecting");
                                }}
                                title="Collect training samples"
                            >
                                <Camera size={12} /> COLLECT
                            </button>
                            <div className={styles.stageSep} />
                            <button
                                className={`${styles.stageBadge} ${stage === "training" ? styles.active : ""}`}
                                onClick={() => {
                                    if (canTrain && !isTraining) {
                                        startTraining();
                                    }
                                }}
                                disabled={!canTrain || isTraining}
                                title={canTrain ? "Start training" : "Need at least 5 samples per class"}
                            >
                                <Zap size={12} /> TRAIN
                            </button>
                            <div className={styles.stageSep} />
                            <button
                                className={`${styles.stageBadge} ${stage === "inference" ? styles.active : ""}`}
                                onClick={() => {
                                    if (trainedModel) {
                                        setStage("inference");
                                        startInference();
                                    }
                                }}
                                disabled={!trainedModel}
                                title={trainedModel ? "Start monitoring" : "Train model first"}
                            >
                                <Eye size={12} /> MONITOR
                            </button>
                        </div>

                        {stage === "inference" && !!trainedModel && (
                            <button className={styles.actionBtn} onClick={handleDeploy} disabled={isDeploying}>
                                {isDeploying ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                                {isDeploying ? "Deploying..." : "Deploy to Edge"}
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
                    <div className={styles.sidebarTabs}>
                        <button
                            className={`${styles.tabBtn} ${sidebarTab === "dataset" ? styles.tabActive : ""}`}
                            onClick={() => setSidebarTab("dataset")}
                        >
                            Dataset
                        </button>
                        <button
                            className={`${styles.tabBtn} ${sidebarTab === "config" ? styles.tabActive : ""}`}
                            onClick={() => setSidebarTab("config")}
                        >
                            Configuration
                        </button>
                    </div>

                    <div className={styles.classContent}>
                        {sidebarTab === "dataset" ? (
                            <>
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
                                                    <Image 
                                                        src={sample.imageBase64} 
                                                        alt="sample" 
                                                        width={40} 
                                                        height={40} 
                                                        unoptimized 
                                                    />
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
                                <button className={styles.addClassBtn} onClick={addClass}>
                                    <Plus size={16} /> Add Archetype
                                </button>
                            </>
                        ) : (
                            <div className={styles.configArea}>
                                <div className={styles.configGroup}>
                                    <label>Training Intensity (Epochs)</label>
                                    <input
                                        type="range" min="10" max="100"
                                        value={trainingConfig.epochs}
                                        onChange={(e) => setTrainingConfig({ ...trainingConfig, epochs: parseInt(e.target.value) })}
                                    />
                                    <span>{trainingConfig.epochs} iterations</span>
                                </div>

                                <div className={styles.configGroup}>
                                    <label>Learning Rate</label>
                                    <select
                                        value={trainingConfig.learningRate}
                                        onChange={(e) => setTrainingConfig({ ...trainingConfig, learningRate: parseFloat(e.target.value) })}
                                    >
                                        <option value="0.01">Fast (0.01)</option>
                                        <option value="0.001">Balanced (0.001)</option>
                                        <option value="0.0001">Precise (0.0001)</option>
                                    </select>
                                </div>

                                {stage === "inference" ? (
                                    <div style={{
                                        padding: "24px",
                                        background: "rgba(16, 185, 129, 0.05)",
                                        borderRadius: "var(--radius-lg)",
                                        border: "1px solid rgba(16, 185, 129, 0.2)",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "16px",
                                        marginTop: "12px"
                                    }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                            <div style={{
                                                width: "32px",
                                                height: "32px",
                                                borderRadius: "50%",
                                                background: "rgba(16, 185, 129, 0.1)",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                color: "#10B981"
                                            }}>
                                                <Eye size={16} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: "0.65rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.1em", color: "#10B981" }}>
                                                    Live Mode Active
                                                </div>
                                                <div style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--text-primary)" }}>
                                                    Brain is monitoring
                                                </div>
                                            </div>
                                        </div>
                                        {prediction && (
                                            <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                                                Current: <strong>{prediction.label}</strong> ({(prediction.confidence * 100).toFixed(0)}%)
                                            </div>
                                        )}
                                        <button
                                            className={styles.metricsBtn}
                                            onClick={() => {
                                                stopInference();
                                                setStage("collecting");
                                            }}
                                            style={{ marginTop: "8px" }}
                                        >
                                            <Square size={14} /> Stop Monitoring
                                        </button>
                                    </div>
                                ) : (
                                    <ReadinessCheckPanel
                                        classes={classes}
                                        onTrain={startTraining}
                                    />
                                )}

                                {!!trainedModel && (
                                    <>
                                        <button
                                            className={styles.metricsBtn}
                                            onClick={() => setShowMetrics(true)}
                                        >
                                            <BarChart2 size={16} /> View Performance Report
                                        </button>

                                        {stage !== "inference" && (
                                            <button
                                                className={`${styles.actionBtn} ${styles.captureBtn}`}
                                                onClick={() => {
                                                    setStage("inference");
                                                    startInference();
                                                }}
                                                style={{ marginTop: '8px' }}
                                            >
                                                <Eye size={16} /> Start Inference
                                            </button>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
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
                        {/* Camera view - always rendered but hidden when not active */}
                        <video
                            ref={cameraRef}
                            className={styles.cameraFeed}
                            autoPlay
                            playsInline
                            muted
                            style={{ display: isCameraActive ? 'block' : 'none' }}
                        />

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
                            <div style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                minHeight: '300px',
                                padding: '40px'
                            }}>
                                <div style={{
                                    width: '64px',
                                    height: '64px',
                                    borderRadius: '16px',
                                    background: 'rgba(0,0,0,0.03)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: '20px'
                                }}>
                                    <MonitorPlay size={28} style={{ opacity: 0.25 }} />
                                </div>
                                <p style={{
                                    fontSize: '0.9rem',
                                    fontWeight: 500,
                                    color: 'var(--text-secondary)',
                                    opacity: 0.7,
                                    marginBottom: '24px',
                                    textAlign: 'center'
                                }}>
                                    Upload a video or start camera to collect samples
                                </p>
                                <div style={{ display: 'flex', gap: '12px' }}>
                                    <button
                                        className={styles.actionBtn}
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <Upload size={16} /> Upload Video
                                    </button>
                                    <button
                                        className={`${styles.actionBtn} ${styles.captureBtn}`}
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
                                    className={styles.hidden}
                                />
                            </div>
                        )}

                        {/* Loading/Analyzing overlay */}
                        {(stage === "analyzing" || stage === "training") && (
                            <div style={{
                                position: 'absolute',
                                inset: 0,
                                background: 'rgba(255,255,255,0.95)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '16px',
                                zIndex: 10
                            }}>
                                <div style={{
                                    width: '48px',
                                    height: '48px',
                                    border: '3px solid rgba(0,0,0,0.1)',
                                    borderTopColor: 'var(--primary)',
                                    borderRadius: '50%',
                                    animation: 'spin 1s linear infinite'
                                }} />
                                <div style={{
                                    fontSize: '0.9rem',
                                    fontWeight: 600,
                                    color: 'var(--text-primary)'
                                }}>
                                    {stage === "analyzing" ? "Analyzing video..." : "Training model..."}
                                </div>
                                <div style={{
                                    fontSize: '0.75rem',
                                    color: 'var(--text-secondary)',
                                    maxWidth: '280px',
                                    textAlign: 'center'
                                }}>
                                    {stage === "analyzing"
                                        ? "Gemini is detecting objects and extracting samples"
                                        : "Building your neural network"}
                                </div>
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

                {/* Modals & Overlays */}
                <AnimatePresence>
                    {showMetrics && trainingMetrics && (
                        <TrainingMetricsPanel
                            metrics={trainingMetrics}
                            onClose={() => setShowMetrics(false)}
                        />
                    )}
                </AnimatePresence>
            </main>
        </div>
    );
}
