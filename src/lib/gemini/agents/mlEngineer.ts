import { gemini, MODEL } from "../client";

// ============================================
// Types
// ============================================

export interface DatasetStats {
    totalSamples: number;
    samplesPerClass: Record<string, number>;
    classes: string[];
}

export interface HyperparameterSuggestion {
    epochs: number;
    batchSize: number;
    learningRate: number;
    dropoutRate: number;
    hiddenUnits: number[];
    augmentation: boolean;
    reasoning: string;
}

export interface TrainingAdvice {
    recommendation: string;
    warnings: string[];
    tips: string[];
}

/**
 * Suggest hyperparameters based on dataset stats using Gemini 3 Flash
 */
export async function suggestHyperparameters(
    stats: DatasetStats
): Promise<HyperparameterSuggestion> {
    const prompt = `You are an ML engineer expert. Given this dataset statistics for image classification training:

Total samples: ${stats.totalSamples}
Number of classes: ${stats.classes.length}
Classes: ${stats.classes.join(", ")}
Samples per class: ${JSON.stringify(stats.samplesPerClass)}

Suggest optimal hyperparameters for transfer learning with MobileNetV2 backbone.
Consider:
- Dataset size vs overfitting risk
- Class imbalance
- Training time constraints (browser-based training)

Return JSON only:
{
  "epochs": number (10-100),
  "batchSize": number (8, 16, 32, or 64),
  "learningRate": number (0.0001-0.01),
  "dropoutRate": number (0.1-0.5),
  "hiddenUnits": [number, number] (e.g., [256, 128]),
  "augmentation": boolean,
  "reasoning": "Brief explanation of choices"
}`;

    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
            tools: [{ codeExecution: {} }],
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) {
        // Return defaults if no response
        return {
            epochs: 30,
            batchSize: 32,
            learningRate: 0.001,
            dropoutRate: 0.3,
            hiddenUnits: [256, 128],
            augmentation: true,
            reasoning: "Using default hyperparameters",
        };
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse hyperparameter suggestions");
    }

    return JSON.parse(jsonMatch[0]) as HyperparameterSuggestion;
}

/**
 * Get training advice based on dataset
 */
export async function getTrainingAdvice(stats: DatasetStats): Promise<TrainingAdvice> {
    const prompt = `You are an ML engineer. Analyze this dataset for image classification:

Total samples: ${stats.totalSamples}
Classes: ${stats.classes.join(", ")}
Samples per class: ${JSON.stringify(stats.samplesPerClass)}

Provide training advice. Return JSON:
{
  "recommendation": "Overall recommendation for training success",
  "warnings": ["List of potential issues"],
  "tips": ["List of tips to improve results"]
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
        return {
            recommendation: "Proceed with training using default settings",
            warnings: [],
            tips: ["Ensure good lighting in training samples", "Include diverse angles"],
        };
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse training advice");
    }

    return JSON.parse(jsonMatch[0]) as TrainingAdvice;
}

/**
 * Analyze training results and suggest improvements
 */
export async function analyzeTrainingResults(
    accuracy: number,
    history: { loss: number[]; valLoss: number[]; accuracy: number[]; valAccuracy: number[] },
    classes: string[]
): Promise<{
    analysis: string;
    issues: string[];
    suggestions: string[];
}> {
    const prompt = `Analyze these ML training results:

Final accuracy: ${(accuracy * 100).toFixed(2)}%
Classes: ${classes.join(", ")}
Training loss progression: ${history.loss.map((l) => l.toFixed(4)).join(" → ")}
Validation loss progression: ${history.valLoss.map((l) => l.toFixed(4)).join(" → ")}
Training accuracy: ${history.accuracy.map((a) => (a * 100).toFixed(1)).join("% → ")}%
Validation accuracy: ${history.valAccuracy.map((a) => (a * 100).toFixed(1)).join("% → ")}%

Analyze for:
1. Overfitting/underfitting
2. Learning rate issues
3. Convergence problems

Return JSON:
{
  "analysis": "Overall assessment of training",
  "issues": ["List of identified issues"],
  "suggestions": ["List of suggestions to improve"]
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
        return {
            analysis: "Training completed",
            issues: [],
            suggestions: [],
        };
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse analysis");
    }

    return JSON.parse(jsonMatch[0]);
}
