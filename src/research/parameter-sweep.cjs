/**
 * RESEARCH EXPERIMENT: Parameter Sweep
 *
 * Automatically test across multiple parameters to find optimal settings.
 *
 * Parameters to sweep:
 * - k (modulation strength): 0.1, 0.3, 0.5, 0.7, 0.9
 * - grid resolution: 500, 1000, 2000
 * - test phrases: "BIHKO", "MONEY", "LOVE"
 *
 * For each combination:
 * 1. Generate sigil and modulate audio
 * 2. Compute correlation between ideal and actual envelope
 * 3. Record envelope variance
 * 4. Check for clipping
 *
 * Output: Summary table + best parameter recommendations
 */

const fs = require('fs');
const { execSync } = require('child_process');

// Shared code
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

function rasterizeSigil(lines, width, height) {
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
    envelope[t] = sum / height;
  }
  return envelope;
}

// WAV utilities (minimal version)
function readWAV(filename) {
  const buffer = fs.readFileSync(filename);
  const sampleRate = buffer.readUInt32LE(24);
  const bitsPerSample = buffer.readUInt16LE(34);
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
  return { samples, sampleRate, duration: samples.length / sampleRate };
}

function extractEnvelopeByColumn(samples, gridWidth) {
  const cols = new Array(gridWidth).fill(null).map(() => ({ sum: 0, count: 0 }));
  const numSamples = samples.length;
  for (let t = 0; t < numSamples; t++) {
    const col = Math.floor(t * gridWidth / numSamples);
    cols[col].sum += Math.abs(samples[t]);
    cols[col].count++;
  }
  return cols.map(c => c.count > 0 ? c.sum / c.count : 0);
}

function computeCorrelation(arr1, arr2) {
  const n = Math.min(arr1.length, arr2.length);
  if (n === 0) return 0;
  const slice1 = arr1.slice(0, n);
  const slice2 = arr2.slice(0, n);
  const sum1 = slice1.reduce((a, b) => a + b, 0);
  const sum2 = slice2.reduce((a, b) => a + b, 0);
  const mean1 = sum1 / n;
  const mean2 = sum2 / n;
  let numerator = 0, denom1 = 0, denom2 = 0;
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

// WAV writer
function writeWAV(filename, samples, sampleRate = 44100) {
  const numSamples = samples.length;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * bitsPerSample / 8;
  const blockAlign = numChannels * bitsPerSample / 8;
  const dataSize = numSamples * 2;
  const fileSize = 44 + dataSize;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(fileSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.floor(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filename, buffer);
}

function generateSine(durationSeconds, frequency, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate);
  }
  return samples;
}

// ============================================
// PARAMETER SWEEP
// ============================================

const testPhrases = ["BIHKO", "MONEY", "LOVE"];
const kValues = [0.1, 0.3, 0.5, 0.7, 0.9];
const gridResolutions = [500, 1000, 2000];

const durationSec = 5;
const sampleRate = 44100;
const numSamples = sampleRate * durationSec;

console.log("=== PARAMETER SWEEP ===\n");
console.log(`Testing ${testPhrases.length} phrases × ${kValues.length} k-values × ${gridResolutions.length} resolutions`);
console.log(`Total combinations: ${testPhrases.length * kValues.length * gridResolutions.length}\n`);

const results = [];

for (const phrase of testPhrases) {
  console.log(`\n--- Testing phrase: "${phrase}" ---`);

  for (const k of kValues) {
    for (const gridWidth of gridResolutions) {
      const gridHeight = gridWidth; // Keep square

      // Generate sigil and rasterize
      const lines = generateSigilLines(phrase);
      const grid = rasterizeSigil(lines, gridWidth, gridHeight);

      // Compute ideal envelope WITH SAME BINS AS GRID WIDTH
      const idealEnvelope = computeIdealEnvelope(grid, gridWidth); // <-- FIX: use gridWidth, not numSamples

      // Generate audio
      const audio = generateSine(durationSec, 440, sampleRate);

      // Apply modulation: map each sample index to its grid column
      for (let i = 0; i < numSamples; i++) {
        const col = Math.floor((i / numSamples) * gridWidth);
        audio[i] *= (1 + k * idealEnvelope[col]);
      }

      // Check for clipping
      let maxAbs = 0;
      for (let i = 0; i < numSamples; i++) {
        maxAbs = Math.max(maxAbs, Math.abs(audio[i]));
      }
      const clipped = maxAbs > 1.0;

      // Normalize if needed
      if (maxAbs > 0 && maxAbs > 1.0) {
        for (let i = 0; i < numSamples; i++) {
          audio[i] /= maxAbs;
        }
      }

      // Write temp file
      const tempWav = `temp-${phrase.replace(/\s+/g, '')}-k${k}-g${gridWidth}.wav`;
      writeWAV(tempWav, audio, sampleRate);

      // Extract actual envelope
      const wavData = readWAV(tempWav);
      const actualEnvelope = extractEnvelopeByColumn(wavData.samples, gridWidth);

      // Compute correlation
      const correlation = computeCorrelation(idealEnvelope, actualEnvelope);

      // Compute envelope variance (from analyze-waveform logic)
      const envMean = actualEnvelope.reduce((a, b) => a + b, 0) / actualEnvelope.length;
      const envVariance = actualEnvelope.reduce((sum, val) => sum + Math.pow(val - envMean, 2), 0) / actualEnvelope.length;

      // Store result
      results.push({
        phrase,
        k,
        gridWidth,
        correlation: correlation.toFixed(4),
        envelopeVariance: envVariance.toFixed(4),
        clipped: clipped,
        maxAmplitude: maxAbs.toFixed(4)
      });

      // Cleanup temp file
      fs.unlinkSync(tempWav);

      console.log(`  k=${k}, grid=${gridWidth} → corr=${correlation.toFixed(4)}, var=${envVariance.toFixed(4)}${clipped ? ' [CLIPPED]' : ''}`);
    }
  }
}

// ============================================
// SUMMARY TABLE
// ============================================

console.log("\n=== SUMMARY ===");
console.log("\n" + results.map(r => [
  r.phrase.padEnd(8),
  r.k.toString().padEnd(6),
  r.gridWidth.toString().padEnd(8),
  r.correlation.padStart(8),
  r.envelopeVariance.padStart(10),
  r.clipped ? "YES" : "no".padStart(6),
  r.maxAmplitude.padStart(8)
].join(' | ')).join('\n'));

console.log("\nColumns: phrase | k | grid | corr | var | clipped | maxamp");

// Find best combinations
const sortedByCorr = [...results].sort((a, b) => parseFloat(b.correlation) - parseFloat(a.correlation));
console.log("\nTOP 5 BY CORRELATION:");
sortedByCorr.slice(0, 5).forEach((r, i) => {
  console.log(`${i+1}. ${r.phrase} k=${r.k} grid=${r.gridWidth} → corr=${r.correlation} var=${r.envelopeVariance}`);
});

console.log("\nRECOMMENDATIONS:");
const best = sortedByCorr[0];
console.log(`- Use k=${best.k} (modulation strength)`);
console.log(`- Use grid resolution ${best.gridWidth}x${best.gridWidth}`);
console.log(`- Expected correlation: ${best.correlation}`);
console.log(`- Envelope variance: ${best.envelopeVariance}`);

if (parseFloat(best.crelation) < 0.7) {
  console.log("\n⚠️  WARNING: Even best correlation < 0.7 threshold.");
  console.log("Consider: (1) Refining LETTER_MAP, (2) Alternative modulation scheme, (3) Lower expectations.");
}

console.log("\n=== DONE ===");
