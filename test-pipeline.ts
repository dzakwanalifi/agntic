/**
 * 🧪 Full Pipeline Test Script (Run from /agntic)
 * Tests the complete flow from video upload to inference
 * 
 * Usage: cd agntic && bun run test-pipeline.ts
 */

import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import * as tf from '@tensorflow/tfjs';

// Import all our backend functions
import { uploadVideoFile, analyzeVideoFromUri } from './src/lib/gemini/agents/videoAnalyzer';
import { detectMultipleClasses } from './src/lib/gemini/agents/visionCropper';
import { suggestHyperparameters, analyzeTrainingResults } from './src/lib/gemini/agents/mlEngineer';
import { validateModel, generateDeploymentConfig } from './src/lib/gemini/agents/deployer';
import {
    modelToBase64
} from './src/lib/ml';
import { createClassificationHead } from './src/lib/ml/trainer';

// Time tracking utilities
interface TimeLog {
    step: string;
    startTime: number;
    endTime?: number;
    duration?: number;
    status: 'running' | 'success' | 'error';
    details?: any;
}

const timeLogs: TimeLog[] = [];

function startStep(step: string): number {
    const startTime = Date.now();
    timeLogs.push({
        step,
        startTime,
        status: 'running'
    });
    console.log(`\n⏱️  [${new Date().toLocaleTimeString()}] Starting: ${step}`);
    return timeLogs.length - 1;
}

function endStep(index: number, details?: any) {
    const log = timeLogs[index];
    log.endTime = Date.now();
    log.duration = log.endTime - log.startTime;
    log.status = 'success';
    log.details = details;
    console.log(`✅ [${new Date().toLocaleTimeString()}] Completed in ${(log.duration / 1000).toFixed(2)}s`);
}

function printSummary() {
    console.log('\n\n📊 ===== PIPELINE SUMMARY =====\n');

    let totalTime = 0;
    timeLogs.forEach((log, i) => {
        const duration = log.duration || 0;
        totalTime += duration;
        const status = log.status === 'success' ? '✅' : log.status === 'error' ? '❌' : '⏳';
        console.log(`${i + 1}. ${status} ${log.step}: ${(duration / 1000).toFixed(2)}s`);
        if (log.details) {
            console.log(`   Details:`, JSON.stringify(log.details, null, 2).split('\n').slice(0, 3).join('\n'));
        }
    });

    console.log(`\n⏱️  Total Time: ${(totalTime / 1000).toFixed(2)}s (${(totalTime / 60000).toFixed(2)} minutes)`);
    console.log(`✅ Success: ${timeLogs.filter(l => l.status === 'success').length}`);
    console.log(`❌ Failed: ${timeLogs.filter(l => l.status === 'error').length}`);
    console.log('\n================================\n');
}

async function main() {
    const pipelineStart = Date.now();
    console.log('🚀 Starting Full Pipeline Test (Node/Bun Compatible)');
    console.log('📹 Video: WIN_20260208_10_58_25_Pro.mp4\n');

    try {
        // Step 1: Check video file
        let stepIdx = startStep('Check video file');
        const videoPath = join(__dirname, '../WIN_20260208_10_58_25_Pro.mp4');
        const videoBuffer = readFileSync(videoPath);
        endStep(stepIdx, { size: `${(videoBuffer.length / 1024 / 1024).toFixed(2)} MB` });

        // Step 2: Skip FFmpeg (Browser only)
        stepIdx = startStep('Internal Logic Check (Skipping FFmpeg)');
        console.log('   ℹ️  FFmpeg WASM requires browser environment. Skipping actual extraction.');
        endStep(stepIdx);

        // Step 3: Upload and Analyze video with Gemini (Files API)
        stepIdx = startStep('Upload and Analyze video with Gemini 3 Flash (Files API)');
        const uploadedFile = await uploadVideoFile(videoPath, 'video/mp4');
        console.log(`   📤 Uploaded: ${uploadedFile.name}`);
        const analysisResult = await analyzeVideoFromUri(uploadedFile.uri, uploadedFile.mimeType);

        endStep(stepIdx, {
            classes: analysisResult.classes.length,
            detectedClasses: analysisResult.classes.map((c: any) => c.label)
        });

        console.log('\n📋 Analysis Result:');
        console.log(`   Classes: ${analysisResult.classes.map((c: any) => `${c.label} (${c.timestamps.length}x)`).join(', ')}`);
        console.log(`   Transcript: ${analysisResult.transcript?.substring(0, 100)}...`);

        // Step 4: Get a representative frame (Using the JPG in root)
        stepIdx = startStep('Get representative frame');
        const framePath = join(__dirname, '../WIN_20260208_11_44_34_Pro.jpg');
        const frameBuffer = readFileSync(framePath);
        const frameBase64 = frameBuffer.toString('base64');
        endStep(stepIdx, { frameSize: `${(frameBuffer.length / 1024).toFixed(2)} KB` });

        // Step 5: Detect objects in frame
        stepIdx = startStep('Detect objects with Vision Cropper (Agentic Vision)');
        const labels = analysisResult.classes.slice(0, 2).map((c: any) => c.label); // Top 2 classes
        const cropResults = await detectMultipleClasses(frameBase64, labels);
        endStep(stepIdx, {
            detectedObjects: cropResults.objects.length,
            labels: cropResults.objects.map((r: any) => r.label)
        });

        // Step 6: Mock preparation of training samples
        stepIdx = startStep('Prepare training samples (Mocked Features)');
        const numClasses = labels.length;
        const samplesPerClass = 5;
        const totalSamples = numClasses * samplesPerClass;

        // Create random features (1024-dim like MobileNetV2)
        const mockFeatures = tf.randomNormal([totalSamples, 1024]);
        const mockLabels = tf.oneHot(
            tf.tensor1d(
                Array.from({ length: totalSamples }, (_, i) => Math.floor(i / samplesPerClass)),
                'int32'
            ),
            numClasses
        ) as tf.Tensor2D;

        endStep(stepIdx, {
            totalSamples,
            featureShape: mockFeatures.shape,
            labelShape: mockLabels.shape
        });

        // Step 7: Get ML Engineer suggestions
        stepIdx = startStep('Get hyperparameter suggestions from ML Engineer');
        const datasetStats = {
            totalSamples: totalSamples,
            samplesPerClass: labels.reduce((acc: any, label: string) => {
                acc[label] = samplesPerClass;
                return acc;
            }, {} as Record<string, number>),
            classes: labels
        };
        const hyperparamSuggestions = await suggestHyperparameters(datasetStats);
        endStep(stepIdx, {
            epochs: hyperparamSuggestions.epochs,
            batchSize: hyperparamSuggestions.batchSize,
            learningRate: hyperparamSuggestions.learningRate
        });

        // Step 8: Train model
        stepIdx = startStep('Train model with TensorFlow.js (Mocked Features)');
        const model = createClassificationHead(numClasses, 1024);
        model.compile({
            optimizer: tf.train.adam(hyperparamSuggestions.learningRate),
            loss: 'categoricalCrossentropy',
            metrics: ['accuracy']
        });

        console.log('   📊 Epoch fitting starting...');
        const history = await model.fit(mockFeatures, mockLabels, {
            epochs: 5,
            batchSize: hyperparamSuggestions.batchSize,
            validationSplit: 0.2,
            verbose: 0,
            callbacks: {
                onEpochEnd: (epoch, logs) => {
                    console.log(`   Epoch ${epoch + 1}/5 - loss: ${logs?.loss.toFixed(4)}, acc: ${logs?.acc.toFixed(4)}`);
                }
            }
        });

        const finalAccuracy = history.history.acc[history.history.acc.length - 1] as number;
        endStep(stepIdx, {
            finalAccuracy: `${(finalAccuracy * 100).toFixed(2)}%`,
            epochsCompleted: history.epoch.length
        });

        // Step 9: Analyze training results with ML Engineer
        stepIdx = startStep('Analyze training results with ML Engineer');
        const trainingHistory = {
            loss: history.history.loss as number[],
            accuracy: history.history.acc as number[],
            valLoss: (history.history.val_loss as number[]) || history.history.loss as number[],
            valAccuracy: (history.history.val_acc as number[]) || history.history.acc as number[]
        };
        const trainingAnalysis = await analyzeTrainingResults(
            finalAccuracy,
            trainingHistory,
            labels
        );
        endStep(stepIdx, {
            analysis: trainingAnalysis.analysis,
            issuesCount: trainingAnalysis.issues.length
        });

        console.log('\n📈 ML Engineer Analysis:');
        console.log(`   Analysis: ${trainingAnalysis.analysis}`);
        console.log(`   Issues: ${trainingAnalysis.issues.join(', ') || 'None'}`);

        // Step 10: Export model files
        stepIdx = startStep('Export model to JSON + weights');
        const { modelJson, weightsBase64 } = await modelToBase64(model);
        writeFileSync(join(__dirname, '../exported-model.json'), modelJson);
        writeFileSync(join(__dirname, '../exported-weights.txt'), weightsBase64);
        endStep(stepIdx, {
            modelJsonSize: `${(modelJson.length / 1024).toFixed(2)} KB`,
            weightsSize: `${(weightsBase64.length / 1024).toFixed(2)} KB`
        });

        // Step 11: Validate model with Deployer agent
        stepIdx = startStep('Validate model with Deployer agent');
        const modelMetadata = {
            id: `test-model-${Date.now()}`,
            name: 'Video Object Classifier',
            classes: labels,
            accuracy: finalAccuracy,
            sampleCount: totalSamples,
            createdAt: new Date().toISOString()
        };
        const validation = await validateModel(modelMetadata);
        endStep(stepIdx, {
            isValid: validation.isValid,
            score: validation.score
        });

        // Step 12: Generate deployment config
        stepIdx = startStep('Generate deployment configuration');
        const deployConfig = await generateDeploymentConfig(modelMetadata);
        endStep(stepIdx, {
            platform: deployConfig.targetPlatform,
            optimization: deployConfig.optimization
        });

        // Step 13: Inference Test (Closing the loop!)
        stepIdx = startStep('Test Inference with Custom Model');
        const testInput = tf.randomNormal([1, 1024]);
        const prediction = model.predict(testInput) as tf.Tensor2D;
        const predData = await prediction.data();
        const topIndex = predData.indexOf(Math.max(...Array.from(predData)));
        const topLabel = labels[topIndex];
        const confidence = predData[topIndex];

        endStep(stepIdx, {
            prediction: topLabel,
            confidence: `${(confidence * 100).toFixed(2)}%`
        });

        console.log(`\n🔮 INFERENCE TEST RESULT:`);
        console.log(`   Model predicted: ${topLabel} (${(confidence * 100).toFixed(2)}% confidence)`);

        // Final summary
        const pipelineEnd = Date.now();
        const totalPipelineTime = pipelineEnd - pipelineStart;

        console.log('\n\n🎉 ===== PIPELINE COMPLETED SUCCESSFULLY! =====\n');
        console.log(`📹 Video: WIN_20260208_10_58_25_Pro.mp4`);
        console.log(`📊 Accuracy: ${(finalAccuracy * 100).toFixed(2)}%`);
        console.log(`🏷️  Classes: ${labels.join(', ')}`);
        console.log(`⏱️  Total Pipeline Time: ${(totalPipelineTime / 1000).toFixed(2)}s (${(totalPipelineTime / 60000).toFixed(2)} minutes)`);
        console.log('\n==============================================\n');

        printSummary();

    } catch (error: any) {
        console.error('\n❌ Pipeline failed:', error);
        printSummary();
        process.exit(1);
    }
}

// Run the pipeline
main().catch(console.error);
