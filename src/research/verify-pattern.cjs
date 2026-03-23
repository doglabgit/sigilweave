/**
 * RESEARCH EXPERIMENT: Pattern Correlation Verification
 *
 * QUESTION: Does the amplitude envelope in the modulated audio actually
 * match the sigil shape we intended to encode?
 *
 * METHOD:
 * 1. Generate sigil grid (same as audio-modulation.js)
 * 2. Project grid onto X-axis to get "ideal" intensity profile
 * 3. Extract actual envelope from WAV file (using same binning)
 * 4. Compute correlation coefficient between ideal and actual
 * 5. Visualize both overlayed for visual inspection
 *
 * SUCCESS CRITERIA:
 * - Correlation coefficient > 0.7
 * - Visual patterns match (peaks/valleys align)
 * - No phase shifts or distortions
 */

const fs = require('fs');
const { createCanvas } = require('canvas');

// ============================================
// REUSE CODE FROM audio-modulation.js
// ============================================

const LETTER_MAP = {
  A: { x1: 0.0, y1: 0.0, x2: 1.0, y2: 1.0 },
  B: { x1: 0.0, y1: 0.2, x2: 0.0, y2: 0.8 },
  C: { x1: 0.2, y1: 0.0, x2: 0.8, y2: 0.0 },
  D: { x1: 0.0, y1: 0.0, x2: 0.8, y2: 1.0 },
  E: { x1: 0.2, y1: 0.0, x2: 0.8, y2: 1.0 },
  F: { x1: 0.0, y1: 0.5, x2: 0.8, y2: 0.5 },
  G: { x1: 0.2, y1: 0.0, x2: 0.6, y2: 1.0 },
  H: { x1: 0.0, y1: 0.0, x2: 0.0, y2: 1.0 },
  I: { x1: 0.5, y1: 0.0, x2: 0.5, y2: 1.0 },
  J: { x1: 0.2, y1: 0.0, x2: 0.2, y2: 1.0 },
  K: { x1: 0.8, y1: 0.0, x2: 0.8, y2: 1.0 },
  L: { x1: 0.0, y1: 1.0, x2: 1.0, y2: 0.0 },
  M: { x1: 0.0, y1: 1.0, x2: 1.0, y2: 0.5 },
  N: { x1: 0.0, y1: 0.0, x2: 1.0, y2: 0.0 },
  O: { x1: 0.5, y1: 0.0, x2: 0.5, y2: 1.0 },
  P: { x1: 0.8, y1: 0.0, x2: 1.0, y2: 1.0 },
  Q: { x1: 0.8, y1: 0.0, x2: 0.2, y2: 1.0 },
  R: { x1: 0.8, y1: 1.0, x2: 0.2, y2: 0.0 },
  S: { x1: 0.2, y1: 0.2, x2: 0.8, y2: 0.8 },
  T: { x1: 0.5, y1: 0.0, x2: 0.5, y2: 1.0 },
  U: { x1: 0.0, y1: 0.0, x2: 0.8, y2: 1.0 },
  V: { x1: 0.0, y1: 0.8, x2: 1.0, y2: 0.2 },
  W: { x1: 0.0, y1: 0.5, x2: 1.0, y2: 1.0 },
  X: { x1: 0.0, y1: 0.0, x2: 1.0, y2: 1.0 },
  Y: { x1: 0.5, y1: 0.5, x2: 0.0, y2: 1.0 },
  Z: { x1: 0.0, y1: 0.0, x2: 1.0, y2: 1.0 }
};

function deduplicate(str) {
  const seen = new Set();
  const result = [];
  for (const char of str.toUpperCase()) {
    if (char >= 'A' && char <= 'Z' && !seen.has(char)) {
      seen.add(char);
      result.push(char);
    }
  }
  return result;
}

function generateSigilLines(phrase) {
  const uniqueLetters = deduplicate(phrase);
  const lines = [];
  for (const letter of uniqueLetters) {
    if (LETTER_MAP[letter]) {
      lines.push(LETTER_MAP[letter]);
    }
  }
  return lines;
}

function rasterizeSigil(lines, width = 1000, height = 1000) {
  const grid = Array.from({ length: height }, () => new Uint8Array(width).fill(0));

  for (const line of lines) {
    const x1 = Math.floor(line.x1 * width);
    const y1 = Math.floor(line.y1 * height);
    const x2 = Math.floor(line.x2 * width);
    const y2 = Math.floor(line.y2 * height);

    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1;
    const sy = y1 < y2 ? 1 : -1;
    let err = dx - dy;

    let x = x1, y = y1;
    while (true) {
      if (x >= 0 && x < width && y >= 0 && y < height) {
        grid[y][x] = 1;
      }
      if (x === x2 && y === y2) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }

  return grid;
}

// ============================================
// IDEAL ENVELOPE FROM SIGIL GRID
// ============================================

function computeIdealEnvelope(grid, numBins) {
  const height = grid.length;
  const width = grid[0].length;
  const envelope = new Float32Array(numBins);

  for (let t = 0; t < numBins; t++) {
    const col = Math.floor((t / numBins) * width);
    let sum = 0;
    for (let y = 0; y < height; y++) {
      sum += grid[y][col] || 0;
    }
    envelope[t] = sum / height; // normalized 0..1
  }

  return envelope;
}

// ============================================
// WAV READING (iterative to avoid stack overflow)
// ============================================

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

function extractEnvelopeByColumn(samples, gridWidth) {
  // Map each sample to its corresponding grid column based on the same mapping used during modulation
  const cols = new Array(gridWidth).fill(null).map(() => ({ sum: 0, count: 0 }));
  const numSamples = samples.length;

  for (let t = 0; t < numSamples; t++) {
    const col = Math.floor(t * gridWidth / numSamples);
    cols[col].sum += Math.abs(samples[t]);
    cols[col].count++;
  }

  return cols.map(c => c.count > 0 ? c.sum / c.count : 0);
}

// ============================================
// STATISTICS
// ============================================

function normalizeArray(arr) {
  const min = Math.min(...arr);
  const max = Math.max(...arr);
  const range = max - min;
  if (range === 0) return arr.map(() => 0);
  return arr.map(v => (v - min) / range);
}

function computeCorrelation(arr1, arr2) {
  const n = Math.min(arr1.length, arr2.length);
  if (n === 0) return 0;

  // Use subsets if arrays are too large for spread operator
  const slice1 = arr1.slice(0, n);
  const slice2 = arr2.slice(0, n);

  const sum1 = slice1.reduce((a, b) => a + b, 0);
  const sum2 = slice2.reduce((a, b) => a + b, 0);
  const mean1 = sum1 / n;
  const mean2 = sum2 / n;

  let numerator = 0;
  let denom1 = 0;
  let denom2 = 0;

  for (let i = 0; i < n; i++) {
    const diff1 = slice1[i] - mean1;
    const diff2 = slice2[i] - mean2;
    numerator += diff1 * diff2;
    denom1 += diff1 * diff1;
    denom2 += diff2 * diff2;
  }

  const denominator = Math.sqrt(denom1 * denom2);
  return denominator === 0 ? 0 : numerator / denominator;
}

// ============================================
// VISUALIZATION
// ============================================

function visualizeComparison(ideal, actual, correlation, filename) {
  const width = 1200;
  const height = 600;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);

  const plotHeight = 200;
  const plotWidth = width - 100;
  const plot1Y = 50;
  const plot2Y = 300;

  // Normalize for plotting
  const idealNorm = normalizeArray(ideal);
  const actualNorm = normalizeArray(actual);

  // Plot 1: Ideal envelope (from sigil)
  drawPlot(ctx, idealNorm, 50, plot1Y, plotWidth, plotHeight, '#4A90E2', 'Ideal Envelope (from Sigil)');

  // Plot 2: Actual envelope (from audio)
  drawPlot(ctx, actualNorm, 50, plot2Y, plotWidth, plotHeight, '#E24A4A', 'Actual Envelope (from WAV)');

  // Correlation text
  ctx.fillStyle = '#333';
  ctx.font = 'bold 16px Arial';
  ctx.fillText(`Correlation Coefficient: ${correlation.toFixed(4)}`, 50, height - 30);

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(filename, buffer);
  console.log(`Comparison saved to ${filename}`);
}

function drawPlot(ctx, data, x, y, w, h, color, title) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();

  for (let i = 0; i < data.length; i++) {
    const px = x + (i / data.length) * w;
    const py = y + h - (data[i] * h);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Axes
  ctx.strokeStyle = '#ccc';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();

  // Title
  ctx.fillStyle = '#333';
  ctx.font = '14px Arial';
  ctx.fillText(title, x, y - 10);
}

// ============================================
// MAIN
// ============================================

console.log("=== Pattern Correlation Verification ===\n");

// Config
const testPhrase = "BIHKO"; // Should match what was modulated
const wavFile = 'research-output.wav';
const gridWidth = 1000;
const gridHeight = 1000;
const envelopeBins = gridWidth; // Align bins with grid columns for direct comparison

// Step 1: Generate ideal envelope from sigil
console.log(`1. Generating ideal envelope for phrase: "${testPhrase}"`);
const lines = generateSigilLines(testPhrase);
console.log(`   → ${lines.length} line segments`);
const grid = rasterizeSigil(lines, gridWidth, gridHeight);
const idealEnvelope = computeIdealEnvelope(grid, envelopeBins);
console.log(`   → Ideal envelope computed (${envelopeBins} bins)`);

// Step 2: Extract actual envelope from WAV
console.log(`\n2. Reading WAV file: ${wavFile}`);
const wavData = readWAV(wavFile);
console.log(`   → ${wavData.samples.length} samples, ${wavData.duration.toFixed(2)}s`);
const actualEnvelope = extractEnvelopeByColumn(wavData.samples, gridWidth);
console.log(`   → Actual envelope computed (${actualEnvelope.length} columns)`);

// Step 3: Compute correlation
console.log(`\n3. Computing correlation...`);
const correlation = computeCorrelation(idealEnvelope, actualEnvelope);
console.log(`   → Correlation: ${correlation.toFixed(4)}`);

// Find peak positions to check alignment
const idealMaxIdx = idealEnvelope.indexOf(Math.max(...idealEnvelope));
const actualMaxIdx = actualEnvelope.indexOf(Math.max(...actualEnvelope));
console.log(`   → Ideal peak at column: ${idealMaxIdx} (value ${idealEnvelope[idealMaxIdx].toFixed(4)})`);
console.log(`   → Actual peak at column: ${actualMaxIdx} (value ${actualEnvelope[actualMaxIdx].toFixed(4)})`);
const offset = actualMaxIdx - idealMaxIdx;
console.log(`   → Peak offset: ${offset} columns`);

if (correlation > 0.7) {
  console.log(`   ✓ STRONG correlation detected! Sigil pattern is visible.`);
} else if (correlation > 0.4) {
  console.log(`   ~ MODERATE correlation. Pattern present but weak.`);
} else {
  console.log(`   ✗ WEAK correlation. Pattern may not be visible.`);
}

// Step 4: Visualize comparison
console.log(`\n4. Generating visualization...`);
visualizeComparison(idealEnvelope, actualEnvelope, correlation, 'pattern-comparison.png');

// Additional: also generate side-by-side with sigil grid
console.log(`\n=== CONCLUSION ===`);
console.log(`Open pattern-comparison.png to visually compare:`);
console.log(`- Top: Ideal envelope (what we tried to encode)`);
console.log(`- Bottom: Actual envelope (what's in the audio)`);
console.log(`- Correlation coefficient in bottom left`);
console.log(`\nIf curves align, the sigil is successfully embedded.`);
