const fs = require('fs');
const { createCanvas } = require('canvas');

// Simple WAV reader
function readWAV(filename) {
  const buffer = fs.readFileSync(filename);
  const sampleRate = buffer.readUInt32LE(24);
  const numChannels = buffer.readUInt16LE(22);
  const bitsPerSample = buffer.readUInt16LE(34);
  // Standard PCM WAV data starts at offset 44 after the header
  const dataOffset = 44;

  const samples = [];
  const bytesPerSample = bitsPerSample / 8;

  for (let i = dataOffset; i < buffer.length; i += bytesPerSample) {
    let value;
    if (bytesPerSample === 2) {
      value = buffer.readInt16LE(i) / 32767;
    } else if (bytesPerSample === 4) {
      value = buffer.readInt32LE(i) / 2147483647;
    }
    samples.push(value);
  }

  return {
    samples,
    sampleRate,
    numChannels,
    duration: samples.length / sampleRate
  };
}

// Analyze waveform patterns (iterative to avoid stack overflow)
function analyzeWaveform(samples, windowSize = 1000) {
  const analysis = {
    maxAmplitude: 0,
    minAmplitude: 0,
    meanAmplitude: 0,
    variance: 0,
    peaks: [],
    valleys: [],
    envelope: []
  };

  // Basic stats - iterative
  let sum = 0;
  let maxAbs = 0;
  let minVal = 0;

  for (let i = 0; i < samples.length; i++) {
    const val = samples[i];
    sum += val;
    const absVal = Math.abs(val);
    if (absVal > maxAbs) maxAbs = absVal;
    if (val < minVal) minVal = val;
  }

  analysis.maxAmplitude = maxAbs;
  analysis.minAmplitude = minVal;
  analysis.meanAmplitude = sum / samples.length;

  // Calculate variance (second pass)
  let sumSqDiff = 0;
  for (let i = 0; i < samples.length; i++) {
    const diff = samples[i] - analysis.meanAmplitude;
    sumSqDiff += diff * diff;
  }
  analysis.variance = sumSqDiff / samples.length;

  // Calculate envelope (moving average of absolute values)
  for (let i = 0; i < samples.length; i += windowSize) {
    let windowSum = 0;
    const windowEnd = Math.min(i + windowSize, samples.length);
    let windowCount = 0;

    for (let j = i; j < windowEnd; j++) {
      windowSum += Math.abs(samples[j]);
      windowCount++;
    }

    const avgAbs = windowSum / windowCount;
    analysis.envelope.push(avgAbs);
  }

  // Find peaks and valleys (limit to reasonable number to avoid memory issues)
  const peakLimit = 1000;
  let peakCount = 0;
  let valleyCount = 0;

  for (let i = 1; i < Math.min(samples.length - 1, 100000); i++) { // Limit search for performance
    if (samples[i] > samples[i-1] && samples[i] > samples[i+1] && samples[i] > analysis.meanAmplitude) {
      if (peakCount < peakLimit) {
        analysis.peaks.push({ index: i, value: samples[i] });
        peakCount++;
      }
    }
    if (samples[i] < samples[i-1] && samples[i] < samples[i+1] && samples[i] < analysis.meanAmplitude) {
      if (valleyCount < peakLimit) {
        analysis.valleys.push({ index: i, value: samples[i] });
        valleyCount++;
      }
    }
  }

  return analysis;
}

// Visualize waveform
function visualizeWaveform(samples, filename, title = "Waveform") {
  const width = 1200;
  const height = 400;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);

  // Grid
  ctx.strokeStyle = '#f0f0f0';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 10; i++) {
    const y = (i / 10) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Waveform - downsample if too large
  const displaySamples = samples.length > 50000 ?
    samples.filter((_, i) => i % Math.floor(samples.length / 50000) === 0) :
    samples;

  const scaleX = width / displaySamples.length;
  const scaleY = height / 2;

  ctx.strokeStyle = '#4A90E2';
  ctx.lineWidth = 1;
  ctx.beginPath();

  for (let i = 0; i < displaySamples.length; i++) {
    const x = i * scaleX;
    const y = height/2 - (displaySamples[i] * scaleY);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }

  ctx.stroke();

  // Labels
  ctx.fillStyle = '#333';
  ctx.font = '14px Arial';
  ctx.fillText(title, 10, 20);
  ctx.fillText('0', 10, height/2 + 15);
  ctx.fillText('+1', 10, 15);
  ctx.fillText('-1', 10, height - 5);

  // Save
  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(filename, buffer);
  console.log(`Visualization saved to ${filename}`);
}

// Main analysis
console.log("=== Automated Waveform Analysis ===\n");

// Read our modulated audio
const wavData = readWAV('research-output.wav');
console.log(`Loaded WAV file:`);
console.log(`- Sample rate: ${wavData.sampleRate} Hz`);
console.log(`- Duration: ${wavData.duration.toFixed(2)} seconds`);
console.log(`- Total samples: ${wavData.samples.length}`);
console.log(`- Channels: ${wavData.numChannels}`);

// Analyze
const analysis = analyzeWaveform(wavData.samples);

console.log("\n=== Analysis Results ===");
console.log(`Max amplitude: ${analysis.maxAmplitude.toFixed(4)}`);
console.log(`Min amplitude: ${analysis.minAmplitude.toFixed(4)}`);
console.log(`Mean amplitude: ${analysis.meanAmplitude.toFixed(4)}`);
console.log(`Variance: ${analysis.variance.toFixed(4)}`);
console.log(`Number of peaks detected: ${analysis.peaks.length}`);
console.log(`Number of valleys detected: ${analysis.valleys.length}`);
console.log(`Envelope points (downsampled): ${analysis.envelope.length}`);

// Check for modulation patterns
const envelopeVariance = analysis.envelope.reduce((sum, val) => sum + Math.pow(val - analysis.meanAmplitude, 2), 0) / analysis.envelope.length;
console.log(`\nEnvelope variance: ${envelopeVariance.toFixed(4)}`);
console.log(`High envelope variance (${envelopeVariance > 0.01 ? '✓' : '✗'} > 0.01): ${envelopeVariance > 0.01 ? 'Amplitude modulation likely present' : 'No clear modulation detected'}`);

// Visualize
console.log("\n=== Generating Visualizations ===");
visualizeWaveform(wavData.samples.slice(0, Math.min(10000, wavData.samples.length)), 'waveform-full.png', 'Full Waveform (first 10k samples)');
visualizeWaveform(wavData.samples, 'waveform-envelope.png', 'Complete Modulated Waveform');

// Also save envelope as separate visualization
const envelopeCanvas = createCanvas(1200, 400);
const ctx = envelopeCanvas.getContext('2d');
ctx.fillStyle = 'white';
ctx.fillRect(0, 0, 1200, 400);

// Draw envelope
ctx.strokeStyle = '#FF0000';
ctx.lineWidth = 2;
ctx.beginPath();
for (let i = 0; i < analysis.envelope.length; i++) {
  const x = (i / analysis.envelope.length) * 1200;
  const y = 400 - (analysis.envelope[i] * 400);
  if (i === 0) ctx.moveTo(x, y);
  else ctx.lineTo(x, y);
}
ctx.stroke();

ctx.fillStyle = '#333';
ctx.font = '14px Arial';
ctx.fillText('Sigil Envelope (Amplitude Modulation)', 10, 20);

fs.writeFileSync('envelope-only.png', envelopeCanvas.toBuffer());
console.log('Envelope visualization saved to envelope-only.png');

console.log("\n=== Conclusion ===");
console.log("Check these files:");
console.log("- waveform-full.png: Shows the actual audio samples");
console.log("- waveform-envelope.png: Complete waveform visualization");
console.log("- envelope-only.png: Focuses on the amplitude envelope");
console.log("\nLook for patterns in the envelope that might indicate sigil shape.");
console.log("If envelope.png shows varying amplitude, the modulation is working.");
console.log("If the pattern is random/flat, we need to refine the mapping.");