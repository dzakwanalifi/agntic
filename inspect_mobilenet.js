const tf = require('@tensorflow/tfjs');
const mobilenet = require('@tensorflow-models/mobilenet');

async function inspect() {
    const model = await mobilenet.load({ version: 2, alpha: 1.0 });
    const internalModel = model.model;
    const nodeName = 'module_apply_default/MobilenetV2/Logits/AvgPool';

    console.log(`Node: ${nodeName}`);
    const zeros = tf.zeros([1, 224, 224, 3]);
    const result = internalModel.execute(zeros, nodeName);
    console.log('Shape:', result.shape);

    process.exit(0);
}

inspect();
