"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import styles from "../page.module.css";
import { GeistSans } from "geist/font/sans";
import {
    ChevronRight,
    Trash2,
    Eye,
    Download,
    Clock,
    Target,
    Layers,
    Loader2,
    Plus,
    FolderOpen
} from "lucide-react";

interface ModelInfo {
    id: string;
    name: string;
    classes: string[];
    accuracy: number;
    createdAt: string;
}

export default function ModelsPage() {
    const [scrolled, setScrolled] = useState(false);
    const [models, setModels] = useState<ModelInfo[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Handle scroll
    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 20);
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    // Load models from IndexedDB
    useEffect(() => {
        loadModels();
    }, []);

    const loadModels = async () => {
        setIsLoading(true);
        try {
            const { listModelsInIndexedDB } = await import("@/lib/ml/modelIO");
            const modelList = await listModelsInIndexedDB();
            setModels(modelList);
        } catch (error) {
            console.error("Failed to load models:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const deleteModel = async (id: string) => {
        if (!confirm("Are you sure you want to delete this model?")) return;

        setDeletingId(id);
        try {
            const { deleteFromIndexedDB } = await import("@/lib/ml/modelIO");
            await deleteFromIndexedDB(id);
            setModels(models.filter(m => m.id !== id));
        } catch (error) {
            console.error("Failed to delete model:", error);
        } finally {
            setDeletingId(null);
        }
    };

    const exportModel = async (id: string) => {
        try {
            const { loadFromIndexedDB, exportModelAsFiles } = await import("@/lib/ml/modelIO");
            const result = await loadFromIndexedDB(id);
            if (result) {
                await exportModelAsFiles(result.model, result.name, result.classes);
            }
        } catch (error) {
            console.error("Failed to export model:", error);
        }
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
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
            <section className={styles.hero} style={{ minHeight: "auto", paddingTop: "160px", paddingBottom: "60px" }}>
                <motion.div
                    className={styles.heroContent}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8 }}
                    style={{ flex: "none", width: "100%", textAlign: "center" }}
                >
                    <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-orange-50 border border-orange-100 mb-8">
                        <Layers size={16} className="text-[#FF5722]" />
                        <span className="text-sm font-semibold text-[#FF5722]">Model Gallery</span>
                    </div>
                    <h1 className={styles.heroTitle}>
                        Your <span className="gradient-text">Models</span>
                    </h1>
                    <p className={styles.heroSub} style={{ margin: "0 auto 48px auto" }}>
                        All models trained in your browser are stored locally in IndexedDB.
                        Run inference, export, or delete your trained classifiers.
                    </p>
                    <Link href="/train" className="btn btn-primary">
                        <Plus size={18} /> Train New Model
                    </Link>
                </motion.div>
            </section>

            {/* Models Grid Section */}
            <section className={styles.section} style={{ paddingTop: 0 }}>
                {isLoading ? (
                    <div style={{ textAlign: "center", padding: "80px 0" }}>
                        <Loader2 size={48} className="animate-spin" style={{ color: "var(--accent-secondary)", margin: "0 auto 24px auto" }} />
                        <p style={{ color: "var(--text-muted)" }}>Loading models...</p>
                    </div>
                ) : models.length === 0 ? (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="glass-card"
                        style={{ textAlign: "center", padding: "80px 40px" }}
                    >
                        <div style={{
                            width: "100px",
                            height: "100px",
                            borderRadius: "24px",
                            background: "var(--bg-secondary)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            margin: "0 auto 24px auto"
                        }}>
                            <FolderOpen size={40} style={{ opacity: 0.2 }} />
                        </div>
                        <h2 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "12px" }}>No models yet</h2>
                        <p style={{ color: "var(--text-muted)", marginBottom: "32px" }}>
                            Train your first model in the Training Studio
                        </p>
                        <Link href="/train" className="btn btn-primary">
                            <Plus size={18} /> Create Model
                        </Link>
                    </motion.div>
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))", gap: "32px" }}>
                        {models.map((model, index) => (
                            <motion.div
                                key={model.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.05 }}
                                className="glass-card"
                                style={{ padding: "32px", position: "relative", overflow: "hidden" }}
                            >
                                {/* Decorative gradient */}
                                <div style={{
                                    position: "absolute",
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    height: "4px",
                                    background: `linear-gradient(90deg, var(--accent-secondary), var(--accent-primary))`
                                }} />

                                {/* Model Header */}
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
                                    <div>
                                        <h3 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "8px" }}>{model.name}</h3>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-muted)", fontSize: "14px" }}>
                                            <Clock size={14} />
                                            {formatDate(model.createdAt)}
                                        </div>
                                    </div>
                                    <div style={{ display: "flex", gap: "8px" }}>
                                        <button
                                            onClick={() => exportModel(model.id)}
                                            style={{
                                                width: "40px",
                                                height: "40px",
                                                borderRadius: "10px",
                                                border: "1px solid var(--glass-border)",
                                                background: "var(--bg-surface)",
                                                cursor: "pointer",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                transition: "all 0.2s"
                                            }}
                                            title="Export"
                                        >
                                            <Download size={16} style={{ color: "var(--text-muted)" }} />
                                        </button>
                                        <button
                                            onClick={() => deleteModel(model.id)}
                                            disabled={deletingId === model.id}
                                            style={{
                                                width: "40px",
                                                height: "40px",
                                                borderRadius: "10px",
                                                border: "1px solid rgba(239,68,68,0.2)",
                                                background: "rgba(239,68,68,0.05)",
                                                cursor: "pointer",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                transition: "all 0.2s"
                                            }}
                                            title="Delete"
                                        >
                                            {deletingId === model.id ? (
                                                <Loader2 size={16} className="animate-spin" style={{ color: "#EF4444" }} />
                                            ) : (
                                                <Trash2 size={16} style={{ color: "#EF4444" }} />
                                            )}
                                        </button>
                                    </div>
                                </div>

                                {/* Stats */}
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
                                    <div style={{ background: "var(--bg-secondary)", borderRadius: "12px", padding: "16px" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-muted)", fontSize: "13px", marginBottom: "8px" }}>
                                            <Target size={14} /> Accuracy
                                        </div>
                                        <div style={{ fontSize: "1.75rem", fontWeight: 700, color: "var(--accent-secondary)" }}>
                                            {(model.accuracy * 100).toFixed(1)}%
                                        </div>
                                    </div>
                                    <div style={{ background: "var(--bg-secondary)", borderRadius: "12px", padding: "16px" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-muted)", fontSize: "13px", marginBottom: "8px" }}>
                                            <Layers size={14} /> Classes
                                        </div>
                                        <div style={{ fontSize: "1.75rem", fontWeight: 700 }}>
                                            {model.classes.length}
                                        </div>
                                    </div>
                                </div>

                                {/* Classes */}
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "24px" }}>
                                    {model.classes.slice(0, 4).map((cls, i) => (
                                        <span
                                            key={i}
                                            style={{
                                                padding: "6px 12px",
                                                background: "var(--bg-secondary)",
                                                borderRadius: "6px",
                                                fontSize: "13px",
                                                fontWeight: 500,
                                                color: "var(--text-secondary)"
                                            }}
                                        >
                                            {cls}
                                        </span>
                                    ))}
                                    {model.classes.length > 4 && (
                                        <span style={{ padding: "6px 12px", fontSize: "13px", color: "var(--text-muted)" }}>
                                            +{model.classes.length - 4} more
                                        </span>
                                    )}
                                </div>

                                {/* Action */}
                                <Link
                                    href={`/inference/${model.id}`}
                                    className="btn btn-primary"
                                    style={{ width: "100%", justifyContent: "center", padding: "16px" }}
                                >
                                    <Eye size={18} /> Run Inference
                                </Link>
                            </motion.div>
                        ))}
                    </div>
                )}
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
