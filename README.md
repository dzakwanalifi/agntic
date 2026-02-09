# 🎬 Agntic

[![Next.js](https://img.shields.io/badge/Next.js-15+-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Gemini 3 Flash](https://img.shields.io/badge/Gemini_3_Flash-AI-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-ML-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)](https://www.tensorflow.org/js)
[![Cloud Run](https://img.shields.io/badge/Cloud_Run-Deployed-4285F4?style=for-the-badge&logo=google-cloud&logoColor=white)](https://cloud.google.com/run)

> **"Train Your AI with Agentic Vision"**
> A next-generation ML training platform powered by Gemini 3 Flash. Built specifically for the **Google Gemini 3 Hackathon**.

Agntic is an **autonomous AI-driven machine learning platform** that eliminates the "data drudgery" of computer vision. Instead of manually labeling thousands of images, you simply show a video, talk to the camera, and Agntic's autonomous agents build a deployable model for you in minutes.

---

## 🧠 The Agentic Workflow

Agntic isn't a chatbot; it's a team of specialized AI agents working in a coordinated loop:

1.  **🎬 Video Analyzer (Gemini 3 Flash)**: Watches your raw video, identifies unique archetypes, and understands the temporal context.
2.  **🔍 Vision Cropper (Agentic Grounding)**: Uses Gemini's spatial reasoning to zoom into objects, draw high-precision bounding boxes, and extract training samples through automated code execution.
3.  **🧠 ML Engineer (TF.js Core)**: Analyzes the dataset balance, suggests hyperparameters, and executes transfer learning using MobileNetV2 features.
4.  **🚀 Deployer (Edge Orchestrator)**: Validates model performance, generates confusion matrices, and prepares the brain for edge deployment.

---

## 📸 Product Showcase

| Landing Page | Studio Dashboard |
| :---: | :---: |
| ![Landing](/screenshots/Landing.png) | ![Studio](/screenshots/Studio.png) |

| Project Setup | Model Evaluation |
| :---: | :---: |
| ![Project](/screenshots/Project.png) | ![Eval](/screenshots/Eval.png) |

| Inference Mode | Demo Showcase |
| :---: | :---: |
| ![Inference](/screenshots/Inference.png) | ![Demo](/screenshots/Demo.png) |

---

## 🚀 Key Technical Highlights

### 1. Agentic Grounding with Code Execution
Unlike traditional object detectors, Agntic uses Gemini 3 Flash's **spatial grounding** capabilities to locate objects by time and coordinates ($[ymin, xmin, ymax, xmax]$). It then uses **automated code execution** to crop and normalize these images for training, ensuring zero manual labeling.

### 2. Hybrid Sequential Video Handling
To handle large dataset videos (4K/60fps), Agntic implements a **Hybrid Storage Strategy**:
- Small segments are processed inline via Base64.
- Large files are automatically offloaded to **Firebase Storage** with a signed-URL handshake to Google Cloud Run, bypassing 413 payload limits.

### 3. Browser-Native Neural Evolution
Agntic performs **Transfer Learning** directly in the user's browser using WebGL acceleration. This ensures data privacy and instant "Vibe-Check" verification—allowing users to test their model immediately after training.

---

## 🛠️ Tech Stack

- **Framework**: [Next.js 15+](https://nextjs.org/) (App Router, Standalone Output)
- **AI Intelligence**: [Google Gemini 3 Flash](https://ai.google.dev/gemini-api/docs)
- **ML Engine**: [TensorFlow.js](https://www.tensorflow.org/js) (MobileNetV2 Feature Extractor)
- **Cloud Infrastructure**: [Google Cloud Run](https://cloud.google.com/run)
- **CI/CD**: [Google Cloud Build](https://cloud.google.com/build)
- **Backend/DB**: [Firebase Firestore](https://firebase.google.com/docs/firestore) & [Firebase Storage](https://firebase.google.com/docs/storage)

---

## 🚥 Getting Started

### Prerequisites
- Node.js 20+
- A Google Cloud Project with Gemini API (Model Context Protocol enabled)
- A Firebase project with Firestore and Storage enabled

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
3.  Configure Environment Variables:
    Create a `.env.local` file:
    ```env
    GEMINI_API_KEY=your_key_here
    NEXT_PUBLIC_FIREBASE_API_KEY=...
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
    NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
    NEXT_PUBLIC_FIREBASE_APP_ID=...
    ```
4.  Run the development server:
    ```bash
    npm run dev
    ```

---

## 🚢 Deployment

Agntic is optimized for **Google Cloud Run** using a custom Dockerfile for production-grade Node.js stability.

**Deploy using Cloud Build:**
```bash
gcloud builds submit --config cloudbuild.yaml .
```

**Resource Recommendations:**
- CPU: 1 vCPU
- Memory: 2 GiB (Minimum for FFmpeg/Gemini workloads)
- Instance Type: CPU Boost Enabled

---

## 📜 License
Distributable under the MIT License. See `LICENSE` for more information.

---
Built with ❤️ for the **Google Gemini 3 Hackathon** by **Dzakwan Alifi**.
