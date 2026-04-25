/**
 * YAMNet Web Worker — runs audio classification in background thread.
 * Uses TensorFlow.js + @tensorflow-models/yamnet
 *
 * Messages IN:  { type: 'init' } | { type: 'audioData', buffer: Float32Array }
 * Messages OUT: { type: 'ready' } | { type: 'scream', confidence: number, label: string }
 *               | { type: 'error', message: string }
 */

importScripts('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.17.0/dist/tf.min.js');

const SCREAM_LABELS = [
  'Screaming', 'Shout', 'Crying, sobbing', 'Whimper, moan',
  'Wail, moan', 'Yell', 'Female scream', 'Male scream',
  'Child screaming', 'Shriek',
];

const YAMNET_CLASSES_URL =
  'https://raw.githubusercontent.com/tensorflow/models/master/research/audioset/yamnet/yamnet_class_map.csv';

let model = null;
let classNames = [];

async function loadYamnet() {
  // Load model from TF Hub via TF.js
  model = await tf.loadGraphModel(
    'https://tfhub.dev/google/tfjs-model/yamnet/tfjs/1',
    { fromTFHub: true }
  );

  // Load class names
  const resp = await fetch(YAMNET_CLASSES_URL);
  const csv = await resp.text();
  classNames = csv
    .split('\n')
    .slice(1)
    .map((line) => line.split(',')[2]?.replace(/"/g, '').trim())
    .filter(Boolean);

  self.postMessage({ type: 'ready' });
}

function classify(audioBuffer) {
  if (!model) return;
  tf.tidy(() => {
    // YAMNet expects Float32Array at 16kHz
    const waveform = tf.tensor1d(audioBuffer);
    const result = model.predict(waveform);

    // result shape: [frames, 521]
    const scoresPerFrame = Array.isArray(result) ? result[0] : result;
    const meanScores = scoresPerFrame.mean(0);
    const scores = meanScores.dataSync();

    // Find top score
    let topIndex = 0;
    let topScore = 0;
    for (let i = 0; i < scores.length; i++) {
      if (scores[i] > topScore) {
        topScore = scores[i];
        topIndex = i;
      }
    }

    const topLabel = classNames[topIndex] || `Class ${topIndex}`;

    // Check if it matches scream labels
    const isScream = SCREAM_LABELS.some(
      (s) => topLabel.toLowerCase().includes(s.toLowerCase())
    );

    if (isScream && topScore > 0.4) {
      self.postMessage({ type: 'scream', confidence: topScore, label: topLabel });
    }
  });
}

self.onmessage = async (e) => {
  const { type, buffer } = e.data;
  if (type === 'init') {
    try {
      await loadYamnet();
    } catch (err) {
      self.postMessage({ type: 'error', message: err.message });
    }
  } else if (type === 'audioData') {
    try {
      classify(new Float32Array(buffer));
    } catch (err) {
      // Silently ignore inference errors during streaming
    }
  }
};
