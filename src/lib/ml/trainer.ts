import * as tf from "@tensorflow/tfjs";
import { extractFeaturesFromBase64, getFeatureDimension, loadMobileNet } from "./mobilenet";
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
}

// Default training config
export const DEFAULT_CONFIG: TrainingConfig = {
    epochs: 50,
    batchSize: 32,
    learningRate: 0.001,
    validationSplit: 0.2,
    patience: 5,
};

// ============================================
// Data Preparation
// ============================================

/**
 * Prepare dataset from training samples
 * Extracts MobileNet features and creates tensors
 */
export async function prepareDataset(
    samples: TrainingSample[],
    onProgress?: (current: number, total: number) => void
): Promise<{
    features: tf.Tensor2D;
    labels: tf.Tensor2D;
    classes: string[];
}> {
    await initTensorFlow();
    await loadMobileNet();

    // Get unique classes
    const classes = [...new Set(samples.map((s) => s.label))].sort();
    const classToIndex = new Map(classes.map((c, i) => [c, i]));

    // Extract features for all samples
    const featureArrays: tf.Tensor1D[] = [];
    const labelIndices: number[] = [];

    for (let i = 0; i < samples.length; i++) {
        onProgress?.(i + 1, samples.length);

        const sample = samples[i];
        const features = await extractFeaturesFromBase64(sample.imageBase64);
        featureArrays.push(features);
        labelIndices.push(classToIndex.get(sample.label)!);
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
    const finalConfig = { ...DEFAULT_CONFIG, ...config };

    console.log("Starting training with config:", finalConfig);
    console.log(`Total samples: ${samples.length}`);

    // Prepare dataset
    console.log("Extracting features...");
    const { features, labels, classes } = await prepareDataset(samples, onFeatureProgress);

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

    // Cleanup
    shuffled.features.dispose();
    shuffled.labels.dispose();

    const finalAccuracy = history.valAccuracy[history.valAccuracy.length - 1] || 0;

    console.log(`Training complete! Final validation accuracy: ${(finalAccuracy * 100).toFixed(2)}%`);

    return {
        model,
        history,
        classes,
        finalAccuracy,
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
