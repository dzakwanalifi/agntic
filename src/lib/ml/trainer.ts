import * as tf from "@tensorflow/tfjs";
import { getFeatureDimension } from "./mobilenet";
import { initTensorFlow } from "./tensorflow";

// ============================================
// Types
// ============================================

export interface TrainingConfig {
    epochs: number;
    batchSize: number;
    learningRate: number;
    validationSplit: number;
    patience: number; // Early stopping patience
    useAugmentation: boolean;
}

export interface TrainingSample {
    imageBase64: string;
    label: string;
}

export interface TrainingProgress {
    epoch: number;
    totalEpochs: number;
    loss: number;
    accuracy: number;
    valLoss?: number;
    valAccuracy?: number;
}

export interface TrainingResult {
    model: tf.LayersModel;
    history: {
        loss: number[];
        accuracy: number[];
        valLoss: number[];
        valAccuracy: number[];
    };
    classes: string[];
    finalAccuracy: number;
    perClassAccuracy: { name: string; accuracy: number; sampleCount: number }[];
    confusionMatrix: number[][];
    trainingTimeMs: number;
}

// Default training config
export const DEFAULT_CONFIG: TrainingConfig = {
    epochs: 50,
    batchSize: 32,
    learningRate: 0.001,
    validationSplit: 0.2,
    patience: 5,
    useAugmentation: false,
};

// ============================================
// Data Preparation
// ============================================

/**
 * Augment an image tensor with random transformations
 */
function augmentImage(image: tf.Tensor3D): tf.Tensor3D {
    return tf.tidy(() => {
        let augmented = image.cast("float32");

        // Random horizontal flip (50% chance)
        if (Math.random() > 0.5) {
            const batched = augmented.expandDims(0) as tf.Tensor4D;
            augmented = tf.image.flipLeftRight(batched).squeeze([0]) as tf.Tensor3D;
        }

        // Random brightness variation (+/- 20%)
        const brightnessFactor = 0.8 + Math.random() * 0.4;
        augmented = augmented.mul(brightnessFactor);

        // Clip values
        augmented = augmented.clipByValue(0, 255);

        return augmented as tf.Tensor3D;
    });
}

/**
 * Extract features with optional augmentation
 */
async function extractFeaturesWithAugmentation(
    base64: string,
    useAugmentation: boolean
): Promise<tf.Tensor1D[]> {
    const { preprocessImage, loadMobileNet } = await import("./mobilenet");
    const model = await loadMobileNet();

    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = async () => {
            try {
                const results: tf.Tensor1D[] = [];
                const imageTensor = tf.browser.fromPixels(img);

                // Original features
                const origPreprocessed = preprocessImage(imageTensor);
                const origFeatures = model.predict(origPreprocessed) as tf.Tensor2D;
                results.push(origFeatures.squeeze() as tf.Tensor1D);

                origFeatures.dispose();
                origPreprocessed.dispose();

                // Augmented versions (2 extra per sample)
                if (useAugmentation) {
                    for (let j = 0; j < 2; j++) {
                        const augmentedTensor = augmentImage(imageTensor);
                        const augmentedPreprocessed = preprocessImage(augmentedTensor);
                        const augFeatures = model.predict(augmentedPreprocessed) as tf.Tensor2D;
                        results.push(augFeatures.squeeze() as tf.Tensor1D);

                        augFeatures.dispose();
                        augmentedPreprocessed.dispose();
                        augmentedTensor.dispose();
                    }
                }

                imageTensor.dispose();
                resolve(results);
            } catch (err) {
                reject(err);
            }
        };
        img.onerror = () => reject(new Error("Failed to load image"));
        img.src = base64.startsWith("data:") ? base64 : `data:image/jpeg;base64,${base64}`;
    });
}

/**
 * Prepare dataset from training samples
 * Extracts MobileNet features and creates tensors
 */
export async function prepareDataset(
    samples: TrainingSample[],
    useAugmentation: boolean = false,
    onProgress?: (current: number, total: number) => void
): Promise<{
    features: tf.Tensor2D;
    labels: tf.Tensor2D;
    classes: string[];
}> {
    await initTensorFlow();

    // Get unique classes
    const classes = [...new Set(samples.map((s) => s.label))].sort();
    const classToIndex = new Map(classes.map((c, i) => [c, i]));

    // Extract features for all samples
    const featureArrays: tf.Tensor1D[] = [];
    const labelIndices: number[] = [];

    for (let i = 0; i < samples.length; i++) {
        onProgress?.(i + 1, samples.length);

        const sample = samples[i];
        const extracted = await extractFeaturesWithAugmentation(sample.imageBase64, useAugmentation);

        featureArrays.push(...extracted);

        // Add label index for each extracted feature (original + augmented)
        const labelIdx = classToIndex.get(sample.label)!;
        for (let j = 0; j < extracted.length; j++) {
            labelIndices.push(labelIdx);
        }
    }

    // Stack features into 2D tensor
    const features = tf.stack(featureArrays) as tf.Tensor2D;

    // One-hot encode labels
    const labels = tf.oneHot(tf.tensor1d(labelIndices, "int32"), classes.length) as tf.Tensor2D;

    // Dispose individual tensors
    featureArrays.forEach((t) => t.dispose());

    return { features, labels, classes };
}

/**
 * Calculate dataset quality metrics
 * - Checks for class variety (cosine similarity within classes)
 * - Identifies redundant samples
 */
export async function calculateDatasetQuality(
    samples: TrainingSample[]
): Promise<{
    overallScore: number;
    classVarieties: { name: string; variety: number; redundantCount: number }[];
}> {
    await initTensorFlow();

    const classes = [...new Set(samples.map(s => s.label))];
    const classResults = [];

    for (const className of classes) {
        const classSamples = samples.filter(s => s.label === className);
        if (classSamples.length < 2) {
            classResults.push({ name: className, variety: 1, redundantCount: 0 });
            continue;
        }

        const { extractFeaturesFromBase64: extract } = await import("./mobilenet");
        const featuresByClass: tf.Tensor1D[] = [];
        for (const s of classSamples) {
            featuresByClass.push(await extract(s.imageBase64));
        }

        const classFeatures = tf.stack(featuresByClass) as tf.Tensor2D;

        // Calculate similarity matrix
        // (N, D) x (D, N) -> (N, N)
        const norm = tf.norm(classFeatures, 2, 1, true);
        const normalized = classFeatures.div(norm);
        const similarityMatrix = tf.matMul(normalized, normalized, false, true);
        const similarityData = await similarityMatrix.data();

        let redundantCount = 0;
        const n = classSamples.length;

        // Check for similarities > 0.98 (near duplicates)
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                if (similarityData[i * n + j] > 0.98) {
                    redundantCount++;
                }
            }
        }

        // Variety = 1 - average similarity (excluding self)
        let totalSim = 0;
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                if (i !== j) totalSim += similarityData[i * n + j];
            }
        }
        const avgSim = n > 1 ? totalSim / (n * (n - 1)) : 1;
        const variety = 1 - avgSim;

        classResults.push({
            name: className,
            variety,
            redundantCount
        });

        // Cleanup
        classFeatures.dispose();
        normalized.dispose();
        norm.dispose();
        similarityMatrix.dispose();
        featuresByClass.forEach(f => f.dispose());
    }

    const overallScore = classResults.reduce((acc, c) => acc + c.variety, 0) / classResults.length;

    return {
        overallScore,
        classVarieties: classResults
    };
}

/**
 * Shuffle dataset
 */
export function shuffleDataset(
    features: tf.Tensor2D,
    labels: tf.Tensor2D
): { features: tf.Tensor2D; labels: tf.Tensor2D } {
    return tf.tidy(() => {
        const numSamples = features.shape[0];
        const indices = tf.util.createShuffledIndices(numSamples);

        const shuffledFeatures = tf.gather(features, Array.from(indices)) as tf.Tensor2D;
        const shuffledLabels = tf.gather(labels, Array.from(indices)) as tf.Tensor2D;

        return { features: shuffledFeatures, labels: shuffledLabels };
    });
}

// ============================================
// Model Creation
// ============================================

/**
 * Create classification head for transfer learning
 */
export function createClassificationHead(
    numClasses: number,
    featureDim: number = getFeatureDimension()
): tf.Sequential {
    const model = tf.sequential();

    // Dense layer 1
    model.add(
        tf.layers.dense({
            inputShape: [featureDim],
            units: 256,
            activation: "relu",
            kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }),
        })
    );

    // Dropout for regularization
    model.add(tf.layers.dropout({ rate: 0.3 }));

    // Dense layer 2
    model.add(
        tf.layers.dense({
            units: 128,
            activation: "relu",
            kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }),
        })
    );

    // Dropout
    model.add(tf.layers.dropout({ rate: 0.2 }));

    // Output layer
    model.add(
        tf.layers.dense({
            units: numClasses,
            activation: "softmax",
        })
    );

    return model;
}

// ============================================
// Training
// ============================================

/**
 * Train classification model
 */
export async function trainModel(
    samples: TrainingSample[],
    config: Partial<TrainingConfig> = {},
    onProgress?: (progress: TrainingProgress) => void,
    onFeatureProgress?: (current: number, total: number) => void
): Promise<TrainingResult> {
    const trainingStartTime = Date.now();
    const finalConfig = { ...DEFAULT_CONFIG, ...config };

    console.log("Starting training with config:", finalConfig);
    console.log(`Total samples: ${samples.length}`);

    // Prepare dataset
    console.log("Extracting features...");
    const { features, labels, classes } = await prepareDataset(samples, finalConfig.useAugmentation, onFeatureProgress);

    console.log(`Feature shape: ${features.shape}`);
    console.log(`Labels shape: ${labels.shape}`);
    console.log(`Classes: ${classes.join(", ")}`);

    // Shuffle dataset
    const shuffled = shuffleDataset(features, labels);
    features.dispose();
    labels.dispose();

    // Create model
    const model = createClassificationHead(classes.length);

    // Compile model
    model.compile({
        optimizer: tf.train.adam(finalConfig.learningRate),
        loss: "categoricalCrossentropy",
        metrics: ["accuracy"],
    });

    model.summary();

    // Training history
    const history = {
        loss: [] as number[],
        accuracy: [] as number[],
        valLoss: [] as number[],
        valAccuracy: [] as number[],
    };

    // Early stopping tracking
    let bestValLoss = Infinity;
    let patienceCounter = 0;

    // Train
    await model.fit(shuffled.features, shuffled.labels, {
        epochs: finalConfig.epochs,
        batchSize: finalConfig.batchSize,
        validationSplit: finalConfig.validationSplit,
        shuffle: true,
        callbacks: {
            onEpochEnd: (epoch, logs) => {
                if (!logs) return;

                history.loss.push(logs.loss);
                history.accuracy.push(logs.acc);
                history.valLoss.push(logs.val_loss);
                history.valAccuracy.push(logs.val_acc);

                onProgress?.({
                    epoch: epoch + 1,
                    totalEpochs: finalConfig.epochs,
                    loss: logs.loss,
                    accuracy: logs.acc,
                    valLoss: logs.val_loss,
                    valAccuracy: logs.val_acc,
                });

                console.log(
                    `Epoch ${epoch + 1}/${finalConfig.epochs} - ` +
                    `loss: ${logs.loss.toFixed(4)}, acc: ${logs.acc.toFixed(4)}, ` +
                    `val_loss: ${logs.val_loss.toFixed(4)}, val_acc: ${logs.val_acc.toFixed(4)}`
                );

                // Early stopping
                if (logs.val_loss < bestValLoss) {
                    bestValLoss = logs.val_loss;
                    patienceCounter = 0;
                } else {
                    patienceCounter++;
                    if (patienceCounter >= finalConfig.patience) {
                        console.log(`Early stopping at epoch ${epoch + 1}`);
                        model.stopTraining = true;
                    }
                }
            },
        },
    });

    const trainingEndTime = Date.now();
    const trainingTimeMs = trainingEndTime - trainingStartTime;

    // Cleanup shuffled tensors, we'll re-prepare for evaluation
    shuffled.features.dispose();
    shuffled.labels.dispose();

    const finalAccuracy = history.valAccuracy[history.valAccuracy.length - 1] || 0;

    // Calculate per-class accuracy and confusion matrix
    console.log("Calculating per-class metrics...");

    // Re-prepare dataset for evaluation (without augmentation)
    const evalDataset = await prepareDataset(samples, false);
    const predictions = model.predict(evalDataset.features) as tf.Tensor2D;
    const predictedClasses = predictions.argMax(-1);
    const actualClasses = evalDataset.labels.argMax(-1);

    const predArray = await predictedClasses.data();
    const actualArray = await actualClasses.data();

    // Build confusion matrix
    const numClasses = classes.length;
    const confusionMatrix = Array.from({ length: numClasses }, () => Array(numClasses).fill(0));

    for (let i = 0; i < samples.length; i++) {
        confusionMatrix[actualArray[i]][predArray[i]]++;
    }

    // Calculate per-class accuracy
    const classCounts = classes.map(() => ({ correct: 0, total: 0 }));
    for (let i = 0; i < samples.length; i++) {
        const actual = actualArray[i];
        classCounts[actual].total++;
        if (predArray[i] === actual) {
            classCounts[actual].correct++;
        }
    }

    const perClassAccuracy = classes.map((name, i) => ({
        name,
        accuracy: classCounts[i].total > 0 ? classCounts[i].correct / classCounts[i].total : 0,
        sampleCount: classCounts[i].total
    }));

    // Cleanup evaluation tensors
    evalDataset.features.dispose();
    evalDataset.labels.dispose();
    predictions.dispose();
    predictedClasses.dispose();
    actualClasses.dispose();

    console.log(`Training complete! Final validation accuracy: ${(finalAccuracy * 100).toFixed(2)}%`);
    console.log(`Training time: ${(trainingTimeMs / 1000).toFixed(1)}s`);

    return {
        model,
        history,
        classes,
        finalAccuracy,
        perClassAccuracy,
        confusionMatrix,
        trainingTimeMs,
    };
}

// ============================================
// Evaluation
// ============================================

/**
 * Evaluate model on test data
 */
export async function evaluateModel(
    model: tf.LayersModel,
    samples: TrainingSample[],
    classes: string[]
): Promise<{ accuracy: number; confusionMatrix: number[][] }> {
    const { features, labels } = await prepareDataset(samples);

    // Get predictions
    const predictions = model.predict(features) as tf.Tensor2D;
    const predictedClasses = predictions.argMax(-1);
    const actualClasses = labels.argMax(-1);

    // Calculate accuracy
    const correct = predictedClasses.equal(actualClasses).sum();
    const accuracy = (await correct.data())[0] / samples.length;

    // Confusion matrix
    const predArray = await predictedClasses.data();
    const actualArray = await actualClasses.data();

    const numClasses = classes.length;
    const confusionMatrix = Array.from({ length: numClasses }, () => Array(numClasses).fill(0));

    for (let i = 0; i < samples.length; i++) {
        confusionMatrix[actualArray[i]][predArray[i]]++;
    }

    // Cleanup
    features.dispose();
    labels.dispose();
    predictions.dispose();
    predictedClasses.dispose();
    actualClasses.dispose();
    correct.dispose();

    return { accuracy, confusionMatrix };
}
