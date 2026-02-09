# 🎬 Agntic - Agentic AI ML Training Platform

> **"Train Your AI with Agentic Vision"**
> A next-generation ML training platform powered by Gemini 3 Flash. Built for the Google Gemini 3 Hackathon.

## 🚀 Overview

Agntic is an **agentic AI-powered machine learning training platform** that allows users to train custom object classifiers from video input. Using **Gemini 3 Flash's Agentic Vision**, Agntic automates the most tedious parts of ML: labeling and preprocessing.

### Why is it "Agentic"?
Instead of manual labeling, Agntic employs a team of **AI Agents**:

- 🎬 **Video Analyzer**: Watches your video, identifies objects, and transcribes speech.
- 🔍 **Vision Cropper**: Zooms, inspects, and draws bounding boxes on detected objects.
- 🧠 **ML Engineer**: Suggests hyperparameters based on your unique dataset.
- 🚀 **Deployer**: Validates model quality and generates deployment-ready configurations.

## ✨ Key Features
- **Agentic Vision with Code Execution**: High-precision object location and frame extraction.
- **Hybrid Uploads**: Direct-to-storage large file handling for 4K video datasets.
- **Multimodal Understanding**: Dynamic class generation from audio/video context.
- **TF.js Integration**: Train and export models directly in the browser or on the edge.

## 🛠️ Tech Stack
- **Frontend**: Next.js 15, Tailwind CSS, Framer Motion, Lucide Icons
- **Backend**: Node.js, Google Cloud Run, Cloud Build
- **AI**: Google Gemini 3 Flash (Agentic Vision, Tool Use, JSON Output)
- **Database/Storage**: Firebase Firestore & Firebase Storage
- **ML Framework**: TensorFlow.js

## 🚦 Getting Started

### Prerequisites
- Node.js 20+
- Google Cloud Project with Gemini API access
- Firebase Project

### Local Setup
1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env.local` and fill in your credentials.
4. Run the development server:
   ```bash
   npm run dev
   ```

## 🚢 Deployment
Agntic is configured for Google Cloud Run. Deployment is automated via Cloud Build:
```bash
gcloud builds submit --config cloudbuild.yaml
```

---
Built with ❤️ for the Google Gemini 3 Hackathon.
