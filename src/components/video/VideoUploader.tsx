"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useCallback } from "react";
import { Upload, X, Video, AlertCircle, Loader2 } from "lucide-react";

interface VideoUploaderProps {
    onUpload: (file: File) => void | Promise<void>;
    maxSizeMB?: number;
    accept?: string[];
    disabled?: boolean;
    isUploading?: boolean;
    progress?: number;
    className?: string;
}

export function VideoUploader({
    onUpload,
    maxSizeMB = 100,
    accept = ["video/mp4", "video/webm", "video/quicktime"],
    disabled = false,
    isUploading = false,
    progress = 0,
    className = ""
}: VideoUploaderProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [preview, setPreview] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const validateFile = useCallback((file: File): string | null => {
        // Check type
        if (!accept.includes(file.type)) {
            return `Invalid file type. Accepted: ${accept.map(t => t.split('/')[1].toUpperCase()).join(', ')}`;
        }

        // Check size
        const sizeMB = file.size / (1024 * 1024);
        if (sizeMB > maxSizeMB) {
            return `File too large. Max size: ${maxSizeMB}MB`;
        }

        return null;
    }, [accept, maxSizeMB]);

    const handleFile = useCallback((file: File) => {
        const validationError = validateFile(file);
        if (validationError) {
            setError(validationError);
            return;
        }

        setError(null);
        setSelectedFile(file);

        // Create preview URL
        const url = URL.createObjectURL(file);
        setPreview(url);
    }, [validateFile]);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        if (!disabled && !isUploading) {
            setIsDragging(true);
        }
    }, [disabled, isUploading]);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        if (disabled || isUploading) return;

        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
    }, [disabled, isUploading, handleFile]);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) handleFile(file);
    }, [handleFile]);

    const handleUpload = async () => {
        if (!selectedFile) return;
        await onUpload(selectedFile);
    };

    const clearSelection = useCallback(() => {
        setSelectedFile(null);
        setPreview(null);
        setError(null);
    }, []);

    return (
        <div className={`w-full ${className}`}>
            <AnimatePresence mode="wait">
                {!preview ? (
                    <motion.label
                        key="dropzone"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className={`
                            relative flex flex-col items-center justify-center w-full h-64 
                            border-2 border-dashed rounded-2xl cursor-pointer
                            transition-all duration-200
                            ${isDragging
                                ? "border-[var(--accent-secondary)] bg-orange-50"
                                : "border-[var(--glass-border)] bg-[var(--bg-secondary)] hover:border-[var(--text-muted)]"
                            }
                            ${disabled || isUploading ? "opacity-50 cursor-not-allowed" : ""}
                        `}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                    >
                        <input
                            type="file"
                            accept={accept.join(",")}
                            onChange={handleInputChange}
                            disabled={disabled || isUploading}
                            className="hidden"
                        />

                        <motion.div
                            className="flex flex-col items-center gap-4"
                            animate={{ scale: isDragging ? 1.05 : 1 }}
                        >
                            <div className={`
                                w-16 h-16 rounded-2xl flex items-center justify-center
                                ${isDragging ? "bg-white" : "bg-[var(--bg-surface)]"}
                                border border-[var(--glass-border)]
                            `}>
                                <Upload size={28} className={isDragging ? "text-[var(--accent-secondary)]" : "text-[var(--text-muted)]"} />
                            </div>
                            <div className="text-center">
                                <p className="text-[var(--text-primary)] font-medium mb-1">
                                    {isDragging ? "Drop your video here" : "Drag & drop video"}
                                </p>
                                <p className="text-sm text-[var(--text-muted)]">
                                    or click to browse • Max {maxSizeMB}MB
                                </p>
                            </div>
                            <div className="flex gap-2">
                                {accept.map((type, i) => (
                                    <span key={i} className="px-2 py-0.5 bg-[var(--bg-surface)] border border-[var(--glass-border)] rounded text-xs text-[var(--text-muted)]">
                                        {type.split('/')[1].toUpperCase()}
                                    </span>
                                ))}
                            </div>
                        </motion.div>
                    </motion.label>
                ) : (
                    <motion.div
                        key="preview"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="glass-card overflow-hidden"
                    >
                        <div className="relative aspect-video bg-black">
                            <video
                                src={preview}
                                className="w-full h-full object-contain"
                                controls
                            />

                            {/* Remove button */}
                            {!isUploading && (
                                <button
                                    onClick={clearSelection}
                                    className="absolute top-4 right-4 p-2 bg-white/90 rounded-lg hover:bg-white transition-colors"
                                >
                                    <X size={18} />
                                </button>
                            )}

                            {/* Upload overlay */}
                            {isUploading && (
                                <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center">
                                    <Loader2 size={40} className="animate-spin text-white mb-4" />
                                    <div className="w-48 h-2 bg-white/30 rounded-full overflow-hidden">
                                        <motion.div
                                            className="h-full bg-[var(--accent-secondary)]"
                                            initial={{ width: 0 }}
                                            animate={{ width: `${progress}%` }}
                                        />
                                    </div>
                                    <p className="text-white text-sm mt-2">{progress}% uploaded</p>
                                </div>
                            )}
                        </div>

                        {/* File info & upload button */}
                        <div className="p-4 border-t border-[var(--glass-border)] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Video size={20} className="text-[var(--accent-secondary)]" />
                                <div>
                                    <p className="font-medium text-sm truncate max-w-[200px]">{selectedFile?.name}</p>
                                    <p className="text-xs text-[var(--text-muted)]">
                                        {((selectedFile?.size || 0) / (1024 * 1024)).toFixed(2)} MB
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={handleUpload}
                                disabled={isUploading || disabled}
                                className="btn btn-primary"
                                style={{ padding: "12px 24px" }}
                            >
                                {isUploading ? "Uploading..." : "Upload Video"}
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Error message */}
            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700"
                >
                    <AlertCircle size={18} />
                    <p className="text-sm">{error}</p>
                </motion.div>
            )}
        </div>
    );
}

export default VideoUploader;
