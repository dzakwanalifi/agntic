import { gemini, MODEL } from "../client";

// ============================================
// Types
// ============================================

export interface ModelMetadata {
    id: string;
    name: string;
    classes: string[];
    accuracy: number;
    sampleCount: number;
    createdAt: string;
}

export interface ValidationResult {
    isValid: boolean;
    score: number; // 0-100
    issues: string[];
    recommendations: string[];
}

export interface DeploymentConfig {
    format: "tfjs" | "tflite" | "onnx";
    optimization: "none" | "quantize" | "prune";
    targetPlatform: "web" | "mobile" | "edge";
    estimatedSizeMB: number;
    estimatedLatencyMs: number;
}

export interface ShareableLink {
    url: string;
    embedCode: string;
    qrCodeData: string;
}

/**
 * Validate model quality before deployment using Gemini 3 Flash
 */
export async function validateModel(metadata: ModelMetadata): Promise<ValidationResult> {
    const prompt = `You are an ML deployment engineer. Validate this image classification model for production use:

Model name: ${metadata.name}
Classes: ${metadata.classes.join(", ")}
Number of classes: ${metadata.classes.length}
Accuracy: ${(metadata.accuracy * 100).toFixed(2)}%
Training samples: ${metadata.sampleCount}
Created: ${metadata.createdAt}

Evaluate:
1. Is accuracy sufficient for practical use? (>80% good, >90% excellent)
2. Is sample count adequate? (>20 per class minimum, >50 recommended)
3. Are class names appropriate?
4. Any potential issues?

Return JSON:
{
  "isValid": boolean,
  "score": number (0-100 quality score),
  "issues": ["list of validation issues"],
  "recommendations": ["list of recommendations"]
}`;

    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) {
        // Return basic validation based on accuracy
        return {
            isValid: metadata.accuracy >= 0.7,
            score: Math.round(metadata.accuracy * 100),
            issues: metadata.accuracy < 0.7 ? ["Low accuracy"] : [],
            recommendations: [],
        };
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse validation result");
    }

    return JSON.parse(jsonMatch[0]) as ValidationResult;
}

/**
 * Generate deployment configuration using Gemini 3 Flash
 */
export async function generateDeploymentConfig(
    metadata: ModelMetadata,
    targetPlatform: "web" | "mobile" | "edge" = "web"
): Promise<DeploymentConfig> {
    const prompt = `You are an ML deployment engineer. Generate optimal deployment configuration:

Model: ${metadata.name}
Classes: ${metadata.classes.length}
Accuracy: ${(metadata.accuracy * 100).toFixed(2)}%
Target platform: ${targetPlatform}

Consider:
- TensorFlow.js for web (default, no conversion needed)
- TFLite for mobile (requires conversion)
- Quantization for smaller size (may reduce accuracy)

Return JSON:
{
  "format": "tfjs" | "tflite" | "onnx",
  "optimization": "none" | "quantize" | "prune",
  "targetPlatform": "${targetPlatform}",
  "estimatedSizeMB": number,
  "estimatedLatencyMs": number
}`;

    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) {
        // Return default web config
        return {
            format: "tfjs",
            optimization: "none",
            targetPlatform: "web",
            estimatedSizeMB: 2.5,
            estimatedLatencyMs: 50,
        };
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse deployment config");
    }

    return JSON.parse(jsonMatch[0]) as DeploymentConfig;
}

/**
 * Generate shareable inference link
 */
export function generateShareableLink(
    modelId: string,
    baseUrl: string = typeof window !== "undefined" ? window.location.origin : ""
): ShareableLink {
    const inferenceUrl = `${baseUrl}/inference/${modelId}`;

    const embedCode = `<iframe src="${inferenceUrl}?embed=true" width="400" height="500" frameborder="0"></iframe>`;

    // Simple QR code data (can be used with any QR library)
    const qrCodeData = inferenceUrl;

    return {
        url: inferenceUrl,
        embedCode,
        qrCodeData,
    };
}

/**
 * Generate model documentation using Gemini 3 Flash
 */
export async function generateModelDocumentation(
    metadata: ModelMetadata
): Promise<string> {
    const prompt = `Generate brief documentation for this ML model:

Model: ${metadata.name}
Purpose: Image classification
Classes: ${metadata.classes.join(", ")}
Accuracy: ${(metadata.accuracy * 100).toFixed(2)}%
Training samples: ${metadata.sampleCount}

Include:
1. Model overview (2-3 sentences)
2. Supported classes
3. Usage instructions (brief)
4. Performance notes

Format as clean Markdown. Keep it concise (~150 words).`;

    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    return response.text || `# ${metadata.name}\n\nImage classification model with ${metadata.classes.length} classes.`;
}

/**
 * Check if model meets minimum deployment requirements
 */
export function checkDeploymentRequirements(metadata: ModelMetadata): {
    canDeploy: boolean;
    missingRequirements: string[];
} {
    const requirements: string[] = [];

    if (metadata.accuracy < 0.5) {
        requirements.push("Accuracy too low (minimum 50%)");
    }

    if (metadata.classes.length < 2) {
        requirements.push("Need at least 2 classes");
    }

    if (metadata.sampleCount < metadata.classes.length * 10) {
        requirements.push("Insufficient training samples (need 10+ per class)");
    }

    return {
        canDeploy: requirements.length === 0,
        missingRequirements: requirements,
    };
}
