import { gemini, MODEL } from "../client";

// ============================================
// Types
// ============================================

export interface BoundingBox {
    x: number;      // top-left x (0-1 normalized)
    y: number;      // top-left y (0-1 normalized)
    width: number;  // width (0-1 normalized)
    height: number; // height (0-1 normalized)
}

export interface DetectedObject {
    label: string;
    boundingBox: BoundingBox;
    confidence: number;
}

export interface CropResult {
    objects: DetectedObject[];
    imageWidth: number;
    imageHeight: number;
}

export interface ImageQualityResult {
    isUsable: boolean;
    quality: "low" | "medium" | "high";
    issues: string[];
    suggestions: string[];
}

/**
 * Detect objects in an image using Gemini 3 Flash Agentic Vision
 * Uses Code Execution to zoom, crop, and annotate images!
 */
export async function detectObjects(
    imageBase64: string,
    targetLabel: string,
    mimeType: string = "image/jpeg"
): Promise<CropResult> {
    const prompt = `Detect all instances of "${targetLabel}" in this image.

Use code execution to:
1. Analyze the image dimensions
2. Draw bounding boxes around detected objects
3. Calculate normalized coordinates (0-1)

Return JSON with this exact structure:
{
  "objects": [
    {
      "label": "${targetLabel}",
      "boundingBox": {"x": 0.1, "y": 0.2, "width": 0.3, "height": 0.4},
      "confidence": 0.95
    }
  ],
  "imageWidth": 1920,
  "imageHeight": 1080
}`;

    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [
            {
                role: "user",
                parts: [
                    {
                        inlineData: {
                            mimeType: mimeType,
                            data: imageBase64,
                        },
                    },
                    { text: prompt },
                ],
            },
        ],
        config: {
            // Enable Agentic Vision with Code Execution!
            tools: [{ codeExecution: {} }],
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) {
        throw new Error("No text output from object detection");
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse JSON from response");
    }

    return JSON.parse(jsonMatch[0]) as CropResult;
}

/**
 * Detect multiple object classes in an image using Agentic Vision
 * The model will zoom, inspect, and annotate to find all objects
 */
export async function detectMultipleClasses(
    imageBase64: string,
    labels: string[],
    mimeType: string = "image/jpeg"
): Promise<CropResult> {
    const labelList = labels.join(", ");

    const prompt = `Detect all instances of these classes in this image: ${labelList}

Use Agentic Vision with code execution to:
1. Zoom into different regions to find small objects
2. Draw bounding boxes around each detected object
3. Calculate normalized coordinates (0-1) for each box

Be precise with bounding boxes - they should tightly wrap the objects.

Return JSON with this exact structure:
{
  "objects": [
    {
      "label": "class_name",
      "boundingBox": {"x": 0.1, "y": 0.2, "width": 0.3, "height": 0.4},
      "confidence": 0.95
    }
  ],
  "imageWidth": 1920,
  "imageHeight": 1080
}`;

    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [
            {
                role: "user",
                parts: [
                    {
                        inlineData: {
                            mimeType: mimeType,
                            data: imageBase64,
                        },
                    },
                    { text: prompt },
                ],
            },
        ],
        config: {
            // Enable Agentic Vision with Code Execution!
            tools: [{ codeExecution: {} }],
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) {
        throw new Error("No text output from object detection");
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error("Could not parse JSON from response");
    }

    return JSON.parse(jsonMatch[0]) as CropResult;
}

/**
 * Assess image quality for ML training using Agentic Vision
 * The model uses code execution to analyze image properties
 */
export async function assessImageQuality(
    imageBase64: string,
    mimeType: string = "image/jpeg"
): Promise<ImageQualityResult> {
    const prompt = `Assess this image for ML training data quality.

Use code execution to analyze:
- Image sharpness and blur detection
- Lighting and exposure levels
- Color distribution
- Noise levels

Check these criteria:
- Blur/sharpness
- Lighting conditions
- Object visibility
- Background clutter
- Object occlusion

Return JSON:
{
  "isUsable": true,
  "quality": "high",
  "issues": ["list of issues"],
  "suggestions": ["list of improvements"]
}`;

    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [
            {
                role: "user",
                parts: [
                    {
                        inlineData: {
                            mimeType: mimeType,
                            data: imageBase64,
                        },
                    },
                    { text: prompt },
                ],
            },
        ],
        config: {
            // Enable Agentic Vision with Code Execution!
            tools: [{ codeExecution: {} }],
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) {
        return {
            isUsable: true,
            quality: "medium",
            issues: ["Could not assess quality"],
            suggestions: [],
        };
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        return {
            isUsable: true,
            quality: "medium",
            issues: ["Could not parse quality assessment"],
            suggestions: [],
        };
    }

    return JSON.parse(jsonMatch[0]) as ImageQualityResult;
}

/**
 * General purpose image prediction/description using Agentic Vision
 */
export async function predictImage(
    imageBase64: string,
    mimeType: string = "image/jpeg"
): Promise<{
    prediction: string;
    objects: string[];
    confidence: number;
    description: string;
}> {
    const prompt = `Analyze this image and predict what it contains.
    
Use Agentic Vision with code execution to:
1. Identify the primary object or scene
2. List all significant objects detected
3. Provide a detailed description of the scene

Return JSON:
{
  "prediction": "short label (e.g., 'A person holding a phone')",
  "objects": ["object1", "object2"],
  "confidence": 0.95,
  "description": "Longer detailed description of what's happening"
}`;

    const response = await gemini.models.generateContent({
        model: MODEL,
        contents: [
            {
                role: "user",
                parts: [
                    {
                        inlineData: {
                            mimeType: mimeType,
                            data: imageBase64,
                        },
                    },
                    { text: prompt },
                ],
            },
        ],
        config: {
            tools: [{ codeExecution: {} }],
            responseMimeType: "application/json",
        },
    });

    const text = response.text;
    if (!text) throw new Error("No prediction output");

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("Could not parse prediction JSON");

    return JSON.parse(jsonMatch[0]);
}

/**
 * Calculate pixel coordinates from normalized bounding box
 */
export function denormalizeBoundingBox(
    box: BoundingBox,
    imageWidth: number,
    imageHeight: number
): { x: number; y: number; width: number; height: number } {
    return {
        x: Math.round(box.x * imageWidth),
        y: Math.round(box.y * imageHeight),
        width: Math.round(box.width * imageWidth),
        height: Math.round(box.height * imageHeight),
    };
}
