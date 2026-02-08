/**
 * 🔮 Ad-hoc Image Prediction Script
 * Usage: bun run predict-image.ts
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { predictImage } from './src/lib/gemini/agents/visionCropper';

async function main() {
    const filePath = join(__dirname, '../WIN_20260208_11_44_34_Pro.jpg');
    console.log(`\n🔍 Analyzing image: WIN_20260208_11_44_34_Pro.jpg...`);

    try {
        const imageBuffer = readFileSync(filePath);
        const base64 = imageBuffer.toString('base64');

        const startTime = Date.now();
        const result = await predictImage(base64);
        const duration = (Date.now() - startTime) / 1000;

        console.log(`\n✅ Prediction completed in ${duration.toFixed(2)}s`);
        console.log(`\n🤖 PREDICTION: ${result.prediction}`);
        console.log(`🎯 CONFIDENCE: ${(result.confidence * 100).toFixed(2)}%`);
        console.log(`🏷️  OBJECTS DETECTED: ${result.objects.join(', ')}`);
        console.log(`\n📝 DESCRIPTION:`);
        console.log(result.description);
        console.log('\n' + '='.repeat(50) + '\n');

    } catch (error) {
        console.error('❌ Prediction failed:', error);
    }
}

main();
