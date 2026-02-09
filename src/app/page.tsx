"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import styles from "./page.module.css";
import { GeistSans } from "geist/font/sans";
import {
  Plus,
  ArrowUpRight,
  MonitorPlay,
  Code,
  Activity,
  Package
} from "lucide-react";

/* ============================================
   REFINED ILLUSTRATIONS (LIGHT & MINIMAL)
   ============================================ */

export default function Home() {
  const [scrolled, setScrolled] = useState(false);

  /* ============================================
     REFINED ILLUSTRATIONS (LIGHT & MINIMAL)
     ============================================ */

  const HeroIllustration = () => (
    <div className={styles.heroVisual}>
      <motion.div
        className={styles.dashboardMockup}
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Abstract Dashboard Elements */}
        <div className={styles.mockupHeader}>
          <div className={styles.mockupControls}>
            <div className={styles.dot} />
            <div className={styles.dot} />
            <div className={styles.dot} />
          </div>
          <div className={styles.mockupSearch}>Processing sequence_01.mp4</div>
        </div>

        <div className={styles.mockupBody}>
          <div className={styles.mockupSidebar}>
            {[70, 45, 60, 80].map((width, i) => (
              <div key={i} className={styles.sidebarItem} style={{ width: `${width}%` }} />
            ))}
          </div>
          <div className={styles.mockupContent}>
            <div className={styles.videoPlaceholder}>
              <MonitorPlay size={48} className="opacity-10" />
              <motion.div
                className={styles.scanLine}
                animate={{ top: ['0%', '100%', '0%'] }}
                transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
              />
              {/* Detected Objects Pings */}
              <motion.div
                className={styles.ping}
                style={{ top: '30%', left: '40%' }}
                animate={{ opacity: [0, 1, 0], scale: [0.5, 1.2, 0.5] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              <motion.div
                className={styles.ping}
                style={{ top: '60%', left: '70%' }}
                animate={{ opacity: [0, 1, 0], scale: [0.5, 1.2, 0.5] }}
                transition={{ duration: 2, delay: 0.5, repeat: Infinity }}
              />
            </div>
            <div className={styles.statsRow}>
              <div className={styles.statBox}>
                <span className="opacity-40 text-[10px] block mb-1">Confidence</span>
                <span className="font-mono text-xs">98.4%</span>
              </div>
              <div className={styles.statBox}>
                <span className="opacity-40 text-[10px] block mb-1">Class</span>
                <span className="font-mono text-xs">Active</span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Decorative blur orbs */}
      <div className={styles.orb1} />
      <div className={styles.orb2} />
    </div>
  );

  const AnalyzerIllustration = () => (
    <div className={styles.illustration}>
      <div className="absolute inset-x-4 top-10 bottom-10 flex flex-col gap-2">
        <div className="h-24 bg-black/[0.03] rounded-md relative overflow-hidden border border-black/5">
          <motion.div
            className="absolute inset-y-0 w-1 bg-orange-500/40"
            animate={{ left: ["0%", "100%", "0%"] }}
            transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
          />
          <div className="absolute inset-0 flex items-center justify-around px-4">
            {[1, 2, 3].map(i => (
              <motion.div
                key={i}
                className="w-10 h-10 bg-white border border-black/5 rounded shadow-sm flex items-center justify-center"
                animate={{ borderColor: i === 2 ? "rgba(255,87,34,0.3)" : "rgba(0,0,0,0.05)" }}
                transition={{ delay: i * 0.5, duration: 1, repeat: Infinity }}
              >
                <MonitorPlay size={14} className="opacity-20" />
              </motion.div>
            ))}
          </div>
        </div>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5, 2, 4].map((h, i) => (
            <div key={i} className="flex-1 h-3 bg-black/[0.05] rounded-full relative overflow-hidden">
              {i === 3 && <motion.div className="absolute inset-0 bg-orange-500/20" animate={{ opacity: [0, 1, 0] }} transition={{ repeat: Infinity }} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const CropperIllustration = () => (
    <div className={styles.illustration}>
      <div className="absolute inset-8 border border-black/5 rounded-lg bg-white/40 flex items-center justify-center">
        <div className="relative w-24 h-24 border-2 border-dashed border-orange-500/30 rounded-sm">
          <motion.div
            className="absolute -top-1 -left-1 w-2 h-2 bg-orange-500"
            animate={{ left: ["-2px", "96%", "96%", "-2px", "-2px"], top: ["-2px", "-2px", "96%", "96%", "-2px"] }}
            transition={{ duration: 4, repeat: Infinity }}
          />
          <div className="absolute top-1 left-2 flex flex-col gap-1">
            <div className="w-8 h-1 bg-orange-500/20 rounded-full" />
            <div className="w-12 h-1 bg-orange-500/10 rounded-full" />
          </div>
          <div className="absolute inset-4 bg-black/5 rounded-sm flex items-center justify-center">
            <Code size={16} className="opacity-20" />
          </div>
        </div>
      </div>
      <motion.div
        className="absolute bottom-4 right-4 bg-white shadow-lg border border-black/5 rounded px-2 py-1 flex items-center gap-2"
        initial={{ opacity: 0, x: 10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.5 }}
      >
        <div className="w-1 h-1 rounded-full bg-green-500 animate-pulse" />
        <span className="font-mono text-[8px] opacity-40">crop.exec()</span>
      </motion.div>
    </div>
  );

  const EngineerIllustration = () => (
    <div className={styles.illustration}>
      <div className="absolute inset-x-8 top-12 bottom-12 flex flex-col items-center justify-center gap-4">
        <div className="flex gap-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="relative w-8 h-8 rounded-full border border-black/5 flex items-center justify-center">
              <motion.div
                className="absolute inset-0 rounded-full border border-orange-500/20"
                animate={{ scale: [1, 1.4], opacity: [0.5, 0] }}
                transition={{ duration: 2, repeat: Infinity, delay: i * 0.4 }}
              />
              <Activity size={12} className="opacity-20" />
            </div>
          ))}
        </div>
        <div className="w-full h-1 bg-black/5 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-orange-500/40"
            animate={{ width: ["0%", "85%", "100%", "92%", "100%"] }}
            transition={{ duration: 5, repeat: Infinity }}
          />
        </div>
        <span className="font-mono text-[9px] opacity-30 mt-1">Accuracy: 99.2%</span>
      </div>
    </div>
  );

  const DeployerIllustration = () => (
    <div className={styles.illustration}>
      <div className="absolute inset-0 flex items-center justify-center p-8">
        <div className="w-full aspect-square border border-black/5 bg-white/50 rounded-xl relative flex items-center justify-center">
          <motion.div
            className="absolute -top-3 left-1/2 -translate-x-1/2 bg-black text-white text-[8px] px-2 py-0.5 rounded-full font-medium"
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            READY
          </motion.div>
          <div className="flex flex-col items-center gap-2">
            <Package className="w-8 h-8 text-orange-500/40" />
            <div className="flex gap-1">
              <div className="w-1 h-1 rounded-full bg-black/10" />
              <div className="w-1 h-1 rounded-full bg-black/10" />
              <div className="w-1 h-1 rounded-full bg-black/10" />
            </div>
          </div>
          <motion.div
            className="absolute inset-0 border-2 border-orange-500 rounded-xl"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: [0, 0.4, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 3, repeat: Infinity }}
          />
        </div>
      </div>
    </div>
  );

  const AGENTS = [
    {
      name: "Analyzer",
      desc: "Explores video temporal sequences to find key frames with Gemini 3 Flash.",
      Illustration: AnalyzerIllustration,
    },
    {
      name: "Cropper",
      desc: "Generates high-precision crops using autonomous code execution.",
      Illustration: CropperIllustration,
    },
    {
      name: "Engineer",
      desc: "Optimizes training benchmarks for browser-based neural networks.",
      Illustration: EngineerIllustration,
    },
    {
      name: "Deployer",
      desc: "Validates and exports production-ready TF.js schemas instantly.",
      Illustration: DeployerIllustration,
    },
  ];

  const BackgroundMesh = () => (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-orange-500/5 blur-[120px] rounded-full animate-pulse" />
      <div className="absolute bottom-[10%] right-[-5%] w-[35%] h-[35%] bg-indigo-500/5 blur-[120px] rounded-full" />
      <div className="absolute top-[20%] right-[10%] w-[25%] h-[25%] bg-yellow-500/5 blur-[120px] rounded-full animate-bounce [animation-duration:10s]" />
    </div>
  );

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className={styles.container}>
      <BackgroundMesh />
      <div className="grid-overlay" />
      <nav className={`${styles.nav} ${scrolled ? styles.navScrolled : ""}`}>
        <div className={styles.navInner}>
          <Link href="/" className={styles.logo}>
            <Image
              src="/logo-black.svg"
              alt="Agntic Icon"
              width={24}
              height={24}
              priority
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
            Start Building
          </Link>
        </div>
      </nav>

      <main>
        <section className={styles.hero}>
          <div className={styles.heroContent}>
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <h1 className={`${styles.heroTitle} ${GeistSans.className}`}>
                Turn Video into <br /> Intelligence.
              </h1>

              <p className={styles.heroSub}>
                Autonomous AI agents that detect, label, and train custom vision classifiers
                directly from your video files. No manual work required.
              </p>

              <div className={styles.heroActions}>
                <Link href="/train" className="btn btn-primary">
                  Open Studio
                </Link>
                <Link href="https://github.com/dzakwanalifi/agntic" target="_blank" className="btn btn-secondary">
                  View Source
                </Link>
              </div>
            </motion.div>
          </div>

          <HeroIllustration />
        </section>

        <section className={styles.section}>
          <div className={styles.featuredHeader}>
            <h2 className={styles.sectionTitle}>Agentic Workflow</h2>
            <p className={styles.sectionSub}>Four specialized units collaborating on your vision dataset.</p>
          </div>

          <div className={styles.agentGrid}>
            {AGENTS.map((agent, i) => (
              <motion.div
                key={agent.name}
                className={`${styles.agentCard} glass-card`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.8 }}
              >
                <agent.Illustration />
                <div className={styles.agentInfo}>
                  <div className="flex justify-between items-start mb-4">
                    <h3>{agent.name}</h3>
                    <Plus className="w-4 h-4 text-black/20" />
                  </div>
                  <p>{agent.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        <section className={styles.ctaSection}>
          <div className={styles.ctaBox}>
            <h2 className={styles.ctaTitle}>Start training in seconds.</h2>
            <Link href="/train" className="btn btn-primary">
              Launch Agntic Studio <ArrowUpRight className="ml-2 w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerLogo}>
            <Image src="/logo-black.svg" alt="Agntic Icon" width={18} height={18} className="opacity-40" />
            <span className={`${styles.footerLogoText} ${GeistSans.className}`}>Agntic</span>
            <span className="opacity-40 ml-4">© 2026</span>
          </div>
          <div className="flex gap-8 opacity-40 hover:opacity-100 transition-opacity">
            <a href="#">Github</a>
            <a href="#">Twitter</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
