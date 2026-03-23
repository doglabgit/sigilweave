// Diagnostic: test single configuration to verify correlation fix
const fs = require('fs');

// Shared code
const LETTER_MAP = {
  A: { x1: 0.0, y1: 0.0, x2: 1.0, y2: 1.0 }, B: { x1: 0.0, y1: 0.2, x2: 0.0, y2: 0.8 },
  C: { x1: 0.2, y1: 0.0, x2: 0.8, y2: 0.0 }, D: { x1: 0.0, y1: 0.0, x2: 0.8, y2: 1.0 },
  E: { x1: 0.2, y1: 0.0, x2: 0.8, y2: 1.0 }, F: { x1: 0.0, y1: 0.5, x2: 0.8, y2: 0.5 },
  G: { x1: 0.2, y1: 0.0, x2: 0.6, y2: 1.0 }, H: { x1: 0.0, y1: 0.0, x2: 0.0, y2: 1.0 },
  I: { x1: 0.5, y1: 0.0, x2: 0.5, y2: 1.0 }, J: { x1: 0.2, y1: 0.0, x2: 0.2, y2: 1.0 },
  K: { x1: 0.8, y1: 0.0, x2: 0.8, y2: 1.0 }, L: { x1: 0.0, y1: 1.0, x2: 1.0, y2: 0.0 },
  M: { x1: 0.0, y1: 1.0, x2: 1.0, y2: 0.5 }, N: { x1: 0.0, y1: 0.0, x2: 1.0, y2: 0.0 },
  O: { x1: 0.5, y1: 0.0, x2: 0.5, y2: 1.0 }, P: { x1: 0.8, y1: 0.0, x2: 1.0, y2: 1.0 },
  Q: { x1: 0.8, y1: 0.0, x2: 0.2, y2: 1.0 }, R: { x1: 0.8, y1: 1.0, x2: 0.2, y2: 0.0 },
  S: { x1: 0.2, y1: 0.2, x2: 0.8, y2: 0.8 }, T: { x1: 0.5, y1: 0.0, x2: 0.5, y2: 1.0 },
  U: { x1: 0.0, y1: 0.0, x2: 0.8, y2: 1.0 }, V: { x1: 0.0, y1: 0.8, x2: 1.0, y2: 0.2 },
  W: { x1: 0.0, y1: 0.5, x2: 1.0, y2: 1.0 }, X: { x1: 0.0, y1: 0.0, x2: 1.0, y2: 1.0 },
  Y: { x1: 0.5, y1: 0.5, x2: 0.0, y2: 1.0 }, Z: { x1: 0.0, y1: 0.0, x2: 1.0, y2: 1.0 }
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
    if (LETTER_MAP[letter]) lines.push(LETTER_MAP[letter]);
  }
  return lines;
}

function rasterizeSigil(lines, width, height) {
  const grid = Array.from({ length: height }, () => new Uint8Array(width).fill(0));
  for (const line of lines) {
    const x1 = Math.floor(line.x1 * width), y1 = Math.floor(line.y1 * height);
    const x2 = Math.floor(line.x2 * width), y2 = Math.floor(line.y2 * height);
    const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1;
    let err = dx - dy, x = x1, y = y1;
    while (true) {
      if (x >= 0 && x < width && y >= 0 && y < height) grid[y][x] = 1;
      if (x === x2 && y === y2) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  return grid;
}

function computeIdealEnvelope(grid, numBins) {
  const height = grid.length, width = grid[0].length;
  const envelope = new Float32Array(numBins);
  for (let t = 0; t < numBins; t++) {
    const col = Math.floor((t / numBins) * width);
    let sum = 0;
    for (let y = 0; y < height; y++) sum += grid[y][col] || 0;
    envelope[t] = sum / height;
  }
  return envelope;
}

function generateSine(durationSeconds, frequency, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate);
  }
  return samples;
}

function writeWAV(filename, samples, sampleRate = 44100) {
  const numSamples = samples.length, numChannels = 1, bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * bitsPerSample / 8;
  const blockAlign = numChannels * bitsPerSample / 8;
  const dataSize = numSamples * 2, fileSize = 44 + dataSize;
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

function readWAV(filename) {
  const buffer = fs.readFileSync(filename);
  const sampleRate = buffer.readUInt32LE(24);
  const bitsPerSample = buffer.readUInt16LE(34);
  const dataOffset = 44;
  const samples = [];
  const bytesPerSample = bitsPerSample / 8;
  for (let i = dataOffset; i < buffer.length; i += bytesPerSample) {
    let value;
    if (bytesPerSample === 2) value = buffer.readInt16LE(i) / 32767;
    else if (bytesPerSample === 4) value = buffer.readInt32LE(i) / 2147483647;
    samples.push(value);
  }
  return { samples, sampleRate, duration: samples.length / sampleRate };
}

function extractEnvelopeByColumn(samples, gridWidth) {
  const cols = new Array(gridWidth).fill(null).map(() => ({ sum: 0, count: 0 }));
  for (let t = 0; t < samples.length; t++) {
    const col = Math.floor(t * gridWidth / samples.length);
    cols[col].sum += Math.abs(samples[t]);
    cols[col].count++;
  }
  return cols.map(c => c.count > 0 ? c.sum / c.count : 0);
}

function computeCorrelation(arr1, arr2) {
  const n = Math.min(arr1.length, arr2.length);
  if (n === 0) return 0;
  const slice1 = arr1.slice(0, n), slice2 = arr2.slice(0, n);
  const sum1 = slice1.reduce((a, b) => a + b, 0), sum2 = slice2.reduce((a, b) => a + b, 0);
  const mean1 = sum1 / n, mean2 = sum2 / n;
  let num = 0, d1 = 0, d2 = 0;
  for (let i = 0; i < n; i++) {
    const diff1 = slice1[i] - mean1, diff2 = slice2[i] - mean2;
    num += diff1 * diff2; d1 += diff1 * diff1; d2 += diff2 * diff2;
  }
  const den = Math.sqrt(d1 * d2);
  return den === 0 ? 0 : num / den;
}

// ===== TEST SINGLE CONFIG =====
const phrase = "BIHKO";
const k = 0.5;
const gridWidth = 1000;
const gridHeight = 1000;
const durationSec = 5;
const sampleRate = 44100;
const numSamples = sampleRate * durationSec;

console.log(`Testing: phrase="${phrase}", k=${k}, grid=${gridWidth}x${gridHeight}`);

// Generate sigil and rasterize
const lines = generateSigilLines(phrase);
const grid = rasterizeSigil(lines, gridWidth, gridHeight);
console.log(`Sigil: ${lines.length} lines`);

// Ideal envelope with gridWidth bins (NOT numSamples)
const idealEnvelope = computeIdealEnvelope(grid, gridWidth);
console.log(`Ideal envelope length: ${idealEnvelope.length}`);

// Generate and modulate audio
let audio = generateSine(durationSec, 440, sampleRate);
for (let i = 0; i < numSamples; i++) {
  const col = Math.floor((i / numSamples) * gridWidth);
  audio[i] *= (1 + k * idealEnvelope[col]);
}

// Normalize
let maxAbs = 0;
for (let i = 0; i < audio.length; i++) maxAbs = Math.max(maxAbs, Math.abs(audio[i]));
if (maxAbs > 1) for (let i = 0; i < audio.length; i++) audio[i] /= maxAbs;
console.log(`Max amplitude after normalize: ${maxAbs.toFixed(4)} → ${(maxAbs > 1 ? 'clipped and fixed' : 'ok')}`);

// Write WAV
const wavFile = 'test-single.wav';
writeWAV(wavFile, audio, sampleRate);
console.log(`Wrote ${wavFile}`);

// Extract actual envelope
const wavData = readWAV(wavFile);
const actualEnvelope = extractEnvelopeByColumn(wavData.samples, gridWidth);
console.log(`Actual envelope length: ${actualEnvelope.length}`);

// Correlation
const corr = computeCorrelation(idealEnvelope, actualEnvelope);
console.log(`\nCorrelation: ${corr.toFixed(4)}`);

if (corr > 0.7) console.log("✓ STRONG correlation!");
else if (corr > 0.4) console.log("~ Moderate correlation");
else console.log("✗ Weak correlation");
