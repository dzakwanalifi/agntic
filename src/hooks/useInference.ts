"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import * as tf from "@tensorflow/tfjs";
import {
    loadModelForInference,
    runInferenceOnVideo,
    startInferenceLoop,
    stopInferenceLoop,
    isInferenceLoopRunning,
    type InferenceResult,
    type Prediction,
} from "@/lib/ml/inference";
import { loadMobileNet } from "@/lib/ml/mobilenet";
import { initTensorFlow } from "@/lib/ml/tensorflow";

export interface UseInferenceState {
    isLoading: boolean;
    isRunning: boolean;
    error: string | null;
    fps: number;
    latestPrediction: Prediction | null;
    allPredictions: Prediction[];
    inferenceTimeMs: number;
    classes: string[];
}

export interface UseInferenceOptions {
    targetFPS?: number;
    autoStart?: boolean;
}

export function useInference(options: UseInferenceOptions = {}) {
    const [state, setState] = useState<UseInferenceState>({
        isLoading: false,
        isRunning: false,
        error: null,
        fps: 0,
        latestPrediction: null,
        allPredictions: [],
        inferenceTimeMs: 0,
        classes: [],
    });

    const videoRef = useRef<HTMLVideoElement | null>(null);
    const modelRef = useRef<tf.LayersModel | null>(null);
    const classesRef = useRef<string[]>([]);

    // Load model from URL
    const loadModel = useCallback(
        async (modelUrl: string, weightsUrl: string, classes: string[]) => {
            try {
                setState((prev) => ({ ...prev, isLoading: true, error: null }));

                // Initialize TensorFlow and MobileNet
                await initTensorFlow();
                await loadMobileNet();

                // Load the classification head
                const model = await tf.loadLayersModel(modelUrl);
                modelRef.current = model;
                classesRef.current = classes;

                // Setup for inference
                await loadModelForInference(model, classes);

                setState((prev) => ({
                    ...prev,
                    isLoading: false,
                    classes,
                }));

                return model;
            } catch (error) {
                const errorMessage =
                    error instanceof Error ? error.message : "Failed to load model";
                setState((prev) => ({
                    ...prev,
                    isLoading: false,
                    error: errorMessage,
                }));
                throw error;
            }
        },
        []
    );

    // Load model from IndexedDB
    const loadModelFromStorage = useCallback(
        async (modelId: string) => {
            try {
                setState((prev) => ({ ...prev, isLoading: true, error: null }));

                // Dynamically import to avoid SSR issues
                const { loadFromIndexedDB } = await import("@/lib/ml/modelIO");
                const result = await loadFromIndexedDB(modelId);

                if (!result) {
                    throw new Error("Model not found in storage");
                }

                modelRef.current = result.model;
                classesRef.current = result.classes;

                await initTensorFlow();
                await loadMobileNet();
                await loadModelForInference(result.model, result.classes);

                setState((prev) => ({
                    ...prev,
                    isLoading: false,
                    classes: result.classes,
                }));

                return result;
            } catch (error) {
                const errorMessage =
                    error instanceof Error ? error.message : "Failed to load model";
                setState((prev) => ({
                    ...prev,
                    isLoading: false,
                    error: errorMessage,
                }));
                throw error;
            }
        },
        []
    );

    // Run single inference
    const runSingleInference = useCallback(async () => {
        if (!videoRef.current || !modelRef.current) {
            throw new Error("Video or model not ready");
        }

        const result = await runInferenceOnVideo(videoRef.current);

        setState((prev) => ({
            ...prev,
            latestPrediction: result.topPrediction,
            allPredictions: result.allPredictions,
            inferenceTimeMs: result.inferenceTimeMs,
        }));

        return result;
    }, []);

    // Start continuous inference
    const startInference = useCallback(() => {
        if (!videoRef.current) {
            setState((prev) => ({ ...prev, error: "Video element not ready" }));
            return;
        }

        startInferenceLoop(
            videoRef.current,
            {
                onPrediction: (result: InferenceResult) => {
                    setState((prev) => ({
                        ...prev,
                        latestPrediction: result.topPrediction,
                        allPredictions: result.allPredictions,
                        inferenceTimeMs: result.inferenceTimeMs,
                    }));
                },
                onFPS: (fps: number) => {
                    setState((prev) => ({ ...prev, fps }));
                },
                onError: (error: Error) => {
                    setState((prev) => ({ ...prev, error: error.message }));
                },
            },
            options.targetFPS || 30
        );

        setState((prev) => ({ ...prev, isRunning: true }));
    }, [options.targetFPS]);

    // Stop inference
    const stopInference = useCallback(() => {
        stopInferenceLoop();
        setState((prev) => ({ ...prev, isRunning: false, fps: 0 }));
    }, []);

    // Toggle inference
    const toggleInference = useCallback(() => {
        if (isInferenceLoopRunning()) {
            stopInference();
        } else {
            startInference();
        }
    }, [startInference, stopInference]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopInferenceLoop();
            if (modelRef.current) {
                modelRef.current.dispose();
            }
        };
    }, []);

    return {
        ...state,
        videoRef,
        loadModel,
        loadModelFromStorage,
        runSingleInference,
        startInference,
        stopInference,
        toggleInference,
    };
}
