"use client";

import { useState, useCallback, useRef, useEffect } from "react";

export interface CameraState {
    stream: MediaStream | null;
    isActive: boolean;
    error: string | null;
    facingMode: "user" | "environment";
    hasMultipleCameras: boolean;
}

export interface UseCameraOptions {
    facingMode?: "user" | "environment";
    width?: number;
    height?: number;
}

export function useCamera(options: UseCameraOptions = {}) {
    const [state, setState] = useState<CameraState>({
        stream: null,
        isActive: false,
        error: null,
        facingMode: options.facingMode || "environment",
        hasMultipleCameras: false,
    });

    const videoRef = useRef<HTMLVideoElement | null>(null);

    // Check for multiple cameras
    useEffect(() => {
        async function checkCameras() {
            try {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const videoDevices = devices.filter((d) => d.kind === "videoinput");
                setState((prev) => ({
                    ...prev,
                    hasMultipleCameras: videoDevices.length > 1,
                }));
            } catch {
                // Ignore errors
            }
        }
        checkCameras();
    }, []);

    const startCamera = useCallback(async () => {
        try {
            setState((prev) => ({ ...prev, error: null }));

            const constraints: MediaStreamConstraints = {
                video: {
                    facingMode: state.facingMode,
                    width: { ideal: options.width || 1280 },
                    height: { ideal: options.height || 720 },
                },
                audio: false,
            };

            const stream = await navigator.mediaDevices.getUserMedia(constraints);

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }

            setState((prev) => ({
                ...prev,
                stream,
                isActive: true,
                error: null,
            }));

            return stream;
        } catch (error) {
            const errorMessage =
                error instanceof Error ? error.message : "Failed to access camera";
            setState((prev) => ({
                ...prev,
                error: errorMessage,
                isActive: false,
            }));
            throw error;
        }
    }, [state.facingMode, options.width, options.height]);

    const stopCamera = useCallback(() => {
        if (state.stream) {
            state.stream.getTracks().forEach((track) => track.stop());
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setState((prev) => ({
            ...prev,
            stream: null,
            isActive: false,
        }));
    }, [state.stream]);

    const switchCamera = useCallback(async () => {
        stopCamera();
        setState((prev) => ({
            ...prev,
            facingMode: prev.facingMode === "user" ? "environment" : "user",
        }));
        // Camera will restart with new facing mode on next startCamera call
    }, [stopCamera]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (state.stream) {
                state.stream.getTracks().forEach((track) => track.stop());
            }
        };
    }, [state.stream]);

    return {
        ...state,
        videoRef,
        startCamera,
        stopCamera,
        switchCamera,
    };
}
