"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useRef } from "react";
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
    Minus
} from "lucide-react";
import { GeistSans } from "geist/font/sans";
import styles from "./page.module.css";

interface ClassType {
    id: string;
    name: string;
    count: number;
}

interface Message {
    id: string;
    agent: string;
    text: string;
    type: "info" | "success" | "warning" | "process";
    icon: any;
}

export default function TrainStudio() {
    const [classes, setClasses] = useState<ClassType[]>([
        { id: "1", name: "Class A", count: 0 },
        { id: "2", name: "Class B", count: 0 },
    ]);
    const [messages, setMessages] = useState<Message[]>([
        { id: "0", agent: "SYSTEM", text: "Studio initialized. Awaiting video sequence.", type: "info", icon: Info }
    ]);
    const [isTraining, setIsTraining] = useState(false);
    const [progress, setProgress] = useState(0);
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const addClass = () => {
        const newClass = { id: Date.now().toString(), name: `Class ${String.fromCharCode(65 + classes.length)}`, count: 0 };
        setClasses([...classes, newClass]);
    };

    const removeClass = (id: string) => {
        if (classes.length <= 2) return;
        setClasses(classes.filter(c => c.id !== id));
    };

    const startTraining = async () => {
        if (isTraining) return;
        setIsTraining(true);
        setProgress(0);

        const logs = [
            { agent: "ANALYZER", text: "Analyzing temporal sequences...", type: "process", icon: Video },
            { agent: "CROPPER", text: "Generating localized dataset...", type: "process", icon: Camera },
            { agent: "ENGINEER", text: "Optimizing weights (TF.js)...", type: "success", icon: Brain },
            { agent: "DEPLOYER", text: "Validation complete. Schema ready.", type: "success", icon: Zap },
        ];

        for (let i = 0; i < logs.length; i++) {
            await new Promise(r => setTimeout(r, 1200));
            setMessages(prev => [...prev, { id: Date.now().toString() + i, ...logs[i] as any }]);
            setProgress(((i + 1) / logs.length) * 100);
        }

        setIsTraining(false);
    };

    return (
        <div className={styles.studio}>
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
                        <button className="btn btn-primary" onClick={startTraining} disabled={isTraining}>
                            {isTraining ? `Training ${progress.toFixed(0)}%` : "Start Analysis"}
                        </button>
                    </div>
                </div>
            </header>

            <main className={styles.main}>
                <div className={styles.sidebar}>
                    <div className={styles.sidebarHeader}>
                        <h3>Classes</h3>
                        <button className={styles.iconBtn} onClick={addClass}><Plus size={16} /></button>
                    </div>
                    <div className={styles.classContent}>
                        {classes.map((cls) => (
                            <div key={cls.id} className={styles.classItem}>
                                <div className="flex items-center justify-between mb-2">
                                    <input className={styles.classInput} defaultValue={cls.name} />
                                    <button onClick={() => removeClass(cls.id)} className="opacity-20 hover:opacity-100 transition-opacity"><Minus size={14} /></button>
                                </div>
                                <div className="flex gap-2">
                                    <button className={styles.actionBtn}>Capture</button>
                                    <button className={styles.actionBtn}>Upload</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className={styles.viewport}>
                    <div className={styles.videoArea}>
                        <div className="text-center">
                            <MonitorPlay size={40} className="mx-auto mb-4 opacity-10" />
                            <p className="text-sm font-medium opacity-40">Drop video for analysis</p>
                        </div>
                    </div>
                    <div className={styles.console}>
                        <div className={styles.consoleHeader}>
                            <span>Activity</span>
                        </div>
                        <div className={styles.logs} ref={scrollRef}>
                            <AnimatePresence mode="popLayout">
                                {messages.map((msg) => (
                                    <motion.div
                                        key={msg.id}
                                        initial={{ opacity: 0, y: 5 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className={styles.logLine}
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
