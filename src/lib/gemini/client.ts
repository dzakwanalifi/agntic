import { GoogleGenAI } from "@google/genai";

// Initialize Gemini client - reads GEMINI_API_KEY from env automatically
export const gemini = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

// Gemini 3 Flash Preview - wajib untuk hackathon!
export const MODEL = "gemini-3-flash-preview";
