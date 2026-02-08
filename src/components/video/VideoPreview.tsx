"use client";

import { useRef, useEffect, useState } from "react";
import { Video, Pause, Play, Volume2, VolumeX, Maximize } from "lucide-react";

interface VideoPreviewProps {
    src: string;
    className?: string;
    onTimeUpdate?: (currentTime: number) => void;
    onDurationChange?: (duration: number) => void;
    showControls?: boolean;
}

export function VideoPreview({
    src,
    className = "",
    onTimeUpdate,
    onDurationChange,
    showControls = true
}: VideoPreviewProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const handleTimeUpdate = () => {
            setCurrentTime(video.currentTime);
            setProgress((video.currentTime / video.duration) * 100);
            onTimeUpdate?.(video.currentTime);
        };

        const handleDurationChange = () => {
            setDuration(video.duration);
            onDurationChange?.(video.duration);
        };

        const handlePlay = () => setIsPlaying(true);
        const handlePause = () => setIsPlaying(false);

        video.addEventListener("timeupdate", handleTimeUpdate);
        video.addEventListener("durationchange", handleDurationChange);
        video.addEventListener("play", handlePlay);
        video.addEventListener("pause", handlePause);

        return () => {
            video.removeEventListener("timeupdate", handleTimeUpdate);
            video.removeEventListener("durationchange", handleDurationChange);
            video.removeEventListener("play", handlePlay);
            video.removeEventListener("pause", handlePause);
        };
    }, [onTimeUpdate, onDurationChange]);

    const togglePlay = () => {
        const video = videoRef.current;
        if (!video) return;

        if (video.paused) {
            video.play();
        } else {
            video.pause();
        }
    };

    const toggleMute = () => {
        const video = videoRef.current;
        if (!video) return;

        video.muted = !video.muted;
        setIsMuted(video.muted);
    };

    const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
        const video = videoRef.current;
        if (!video) return;

        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const percent = x / rect.width;
        video.currentTime = percent * video.duration;
    };

    const requestFullscreen = () => {
        videoRef.current?.requestFullscreen();
    };

    const formatTime = (time: number) => {
        const mins = Math.floor(time / 60);
        const secs = Math.floor(time % 60);
        return `${mins}:${secs.toString().padStart(2, "0")}`;
    };

    return (
        <div className={`relative group rounded-xl overflow-hidden bg-black ${className}`}>
            <video
                ref={videoRef}
                src={src}
                className="w-full h-full object-contain"
                playsInline
            />

            {showControls && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    {/* Progress bar */}
                    <div
                        className="w-full h-1.5 bg-white/30 rounded-full cursor-pointer mb-3"
                        onClick={handleSeek}
                    >
                        <div
                            className="h-full bg-[var(--accent-secondary)] rounded-full"
                            style={{ width: `${progress}%` }}
                        />
                    </div>

                    {/* Controls */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={togglePlay}
                                className="p-2 rounded-lg hover:bg-white/20 transition-colors text-white"
                            >
                                {isPlaying ? <Pause size={20} /> : <Play size={20} />}
                            </button>
                            <button
                                onClick={toggleMute}
                                className="p-2 rounded-lg hover:bg-white/20 transition-colors text-white"
                            >
                                {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                            </button>
                            <span className="text-white text-sm font-mono">
                                {formatTime(currentTime)} / {formatTime(duration)}
                            </span>
                        </div>
                        <button
                            onClick={requestFullscreen}
                            className="p-2 rounded-lg hover:bg-white/20 transition-colors text-white"
                        >
                            <Maximize size={20} />
                        </button>
                    </div>
                </div>
            )}

            {/* Center play button when paused */}
            {!isPlaying && (
                <button
                    onClick={togglePlay}
                    className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/40 transition-colors"
                >
                    <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center">
                        <Play size={28} className="text-[var(--accent-primary)] ml-1" />
                    </div>
                </button>
            )}
        </div>
    );
}

export default VideoPreview;
