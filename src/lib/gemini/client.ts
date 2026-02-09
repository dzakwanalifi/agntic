import { GoogleGenAI } from "@google/genai";

// Initialize Gemini client - reads GEMINI_API_KEY from env automatically
const apiKey = process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY || "dummy-key-for-build";
export const gemini = new GoogleGenAI({
    apiKey: apiKey,
});

// Gemini 3 Flash Preview - wajib untuk hackathon!
export const MODEL = "gemini-3-flash-preview";
