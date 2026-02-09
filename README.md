# 🎬 Agntic: Agentic Video-to-Classifier Studio

[![Next.js](https://img.shields.io/badge/Next.js-15+-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Gemini 3 Flash](https://img.shields.io/badge/Gemini_3_Flash-AI-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-ML-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)](https://www.tensorflow.org/js)
[![Cloud Run](https://img.shields.io/badge/Cloud_Run-Deployed-4285F4?style=for-the-badge&logo=google-cloud&logoColor=white)](https://agntic-719405447233.us-central1.run.app/)

![Agntic Hero](./public/OG.png)

> **"Train Your AI with Agentic Vision"**
> A next-generation ML training platform powered by Gemini 3 Flash. Built specifically for the **Google Gemini 3 Hackathon**.

### 🔗 Quick Links
- 🌐 **[Live Demo Site](https://agntic-719405447233.us-central1.run.app/)**
- 🎥 **[Video Submission](https://youtu.be/8uTSJtic5VQ)**
- 📦 **[GitHub Repository](https://github.com/dzakwanalifi/agntic)**

---

## 💡 The Inspiration
Machine Learning development is often bottlenecked by the "Data Drudgery"—hours of manual labeling and expensive GPU compute. **Agntic** eliminates these barriers. By leveraging the multimodal reasoning of **Gemini 3 Flash**, we’ve created an autonomous pipeline that turns a simple video into a production-ready vision classifier in minutes, directly in the browser.

## 🧠 The Agentic Workflow
Agntic orchestrates a team of specialized AI agents working in a coordinated reasoning loop:

1.  **🎬 Video Analyzer (Gemini 3 Flash)**: Scans raw video sequences using Gemini's **1M token context window** to discover unique archetypes and temporal context.
2.  **🔍 Vision Cropper (Agentic Grounding)**: Employs **Agentic Vision with Code Execution** to zoom into frames, draw high-precision bounding boxes, and extract training samples autonomously.
3.  **🧠 ML Engineer (TF.js & Logic)**: Audits dataset variety using **Cosine Similarity matrices**, suggests optimal hyperparameters, and monitors training health.
4.  **🚀 Deployer (Validation)**: Validates model performance, generates confusion matrices, and prepares the model for instant edge deployment.

---

## 📸 Product Showcase

| Landing Page | Studio Dashboard |
| :---: | :---: |
| ![Landing](./public/screenshots/Landing.png) | ![Studio](./public/screenshots/Studio.png) |

| Project Setup | Model Evaluation |
| :---: | :---: |
| ![Project](./public/screenshots/Project.png) | ![Eval](./public/screenshots/Eval.png) |

| Inference Mode | Model Gallery |
| :---: | :---: |
| ![Inference](./public/screenshots/Inference.png) | ![Models](./public/screenshots/Models.png) |

---

## 🚀 Key Technical Highlights

### 1. Agentic Grounding with Code Execution
Unlike traditional object detectors, Agntic uses Gemini 3 Flash's **spatial grounding** to locate objects by time and coordinates ($[ymin, xmin, ymax, xmax]$). It then uses **automated code execution** to refine bounding boxes and extract normalized images, ensuring zero manual labeling.

### 2. Browser-Native Transfer Learning
Agntic performs **Transfer Learning** directly in the user's browser using **TensorFlow.js** with WebGL acceleration. This ensures total data privacy (no training data leaves the device) and allows for instant "Vibe-Check" verification.

### 3. SOTA Data Auditing
The system implements **Cosine Similarity analysis** (via `tf.matMul`) to detect and remove redundant or near-duplicate frames. This automated curation ensures high dataset variety and prevents overfitting, making small datasets remarkably effective.

---

## 🛠️ Tech Stack

- **Framework**: [Next.js 15+](https://nextjs.org/) (App Router, Standalone Output)
- **AI Core**: [Google Gemini 3 Flash](https://ai.google.dev/gemini-api/docs)
- **Neural Engine**: [TensorFlow.js](https://www.tensorflow.org/js) (MobileNetV3 Feature Extractor)
- **Cloud Infrastructure**: [Google Cloud Run](https://cloud.google.com/run)
- **Backend/DB**: [Firebase Firestore](https://firebase.google.com/docs/firestore) & [Firebase Storage](https://firebase.google.com/docs/storage)
- **Media**: [FFmpeg (WASM)](https://ffmpeg.org/) & [Sharp](https://sharp.pixelplumbing.com/)

---

## 🚥 Getting Started

### Local Installation
1.  Clone the repository:
    ```bash
    git clone https://github.com/dzakwanalifi/agntic.git
    cd agntic
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Configure Environment Variables (`.env.local`):
    ```env
    GEMINI_API_KEY=your_key_here
    NEXT_PUBLIC_FIREBASE_API_KEY=...
    NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
    # ... other firebase vars
    ```
4.  Run development server:
    ```bash
    npm run dev
    ```

---

## 🚢 Deployment
**Deploy to Cloud Run:**
```bash
gcloud builds submit --config cloudbuild.yaml .
```

---

Built with ❤️ for the **Google Gemini 3 Hackathon** by **Dzakwan Alifi**.
