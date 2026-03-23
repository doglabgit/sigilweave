/**
 * RESEARCH EXPERIMENT: Test Modulation with Real Music
 *
 * QUESTION: Does amplitude modulation work with real, complex audio
 * (not just synthetic sine waves)?
 *
 * METHOD:
 * 1. Load a sample music file (WAV or MP3)
 * 2. Apply same amplitude modulation
 * 3. Analyze envelope variance and pattern visibility
 * 4. Compare audio quality (subjective listening)
 *
 * REQUIREMENTS:
 * - Need a sample music file. Use royalty-free audio or generate test tones.
 * - We'll also test with speech to check different audio types.
 */

const fs = require('fs');
const path = require('path');

// Reuse code for sigil generation and rasterization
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

function computeEnvelope(grid, numBins) {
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

// WAV reader (same as verify-pattern)
function readWAV(filename) {
  const buffer = fs.readFileSync(filename);
  const sampleRate = buffer.readUInt32LE(24);
  const numChannels = buffer.readUInt16LE(22);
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
  return { samples, sampleRate, numChannels, duration: samples.length / sampleRate };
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

// Simple audio generator for testing (if no music file available)
function generateComplexTone(durationSeconds, frequencies, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    let sum = 0;
    for (const freq of frequencies) {
      sum += Math.sin(2 * Math.PI * freq * i / sampleRate);
    }
    samples[i] = sum / frequencies.length;
  }
  return samples;
}

// Generate a more "music-like" tone
function generateMusicLikeTone(durationSeconds, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const samples = new Float32Array(numSamples);
  // Base frequencies for a chord
  const baseFreqs = [261.63, 329.63, 392.00, 523.25]; // C major chord
  // Add some vibrato
  for (let i = 0; i < numSamples; i++) {
    let sum = 0;
    for (const freq of baseFreqs) {
      // Add slight pitch modulation
      const vibrato = 5 * Math.sin(2 * Math.PI * 5 * i / sampleRate);
      sum += Math.sin(2 * Math.PI * (freq + vibrato) * i / sampleRate);
    }
    samples[i] = sum / baseFreqs.length * 0.5;
  }
  return samples;
}

// ============================================
// MAIN
// ============================================

console.log("=== Real Music Modulation Test ===\n");

// Config
const testPhrase = "LOVE";
const k = 0.5; // Use recommended k from sweep or test multiple
const gridWidth = 1000;
const gridHeight = 1000;
const sampleRate = 44100;
const durationSec = 10;

console.log(`Configuration:`);
console.log(`- Phrase: "${testPhrase}"`);
console.log(`- Modulation strength (k): ${k}`);
console.log(`- Grid resolution: ${gridWidth}x${gridHeight}`);
console.log(`- Duration: ${durationSec} seconds`);
console.log();

// Generate sigil
const lines = generateSigilLines(testPhrase);
const grid = rasterizeSigil(lines, gridWidth, gridHeight);
// Use gridWidth bins to match extractEnvelopeByColumn output
const idealEnvelope = computeEnvelope(grid, gridWidth);

console.log(`Sigil: ${testPhrase} → ${lines.length} line segments`);

// Test 1: Sine wave baseline
console.log("\n--- Test 1: Sine Wave Baseline ---");
{
  const audio = generateSine(durationSec, 440, sampleRate);
  for (let i = 0; i < audio.length; i++) {
    const col = Math.floor((i / audio.length) * gridWidth);
    audio[i] *= (1 + k * idealEnvelope[col]);
  }
  writeWAV('test-music-sine.wav', audio, sampleRate);
  console.log("✓ Created test-music-sine.wav");

  // Quick analysis
  const wavData = readWAV('test-music-sine.wav');
  const actualEnvelope = extractEnvelopeByColumn(wavData.samples, gridWidth);
  const correlation = computeCorrelation(idealEnvelope, actualEnvelope);
  console.log(`  Correlation: ${correlation.toFixed(4)}`);
}

// Test 2: Complex tone (chord)
console.log("\n--- Test 2: Complex Tone (Chord) ---");
{
  const audio = generateComplexTone(durationSec, [261.63, 329.63, 392.00, 523.25], sampleRate);
  for (let i = 0; i < audio.length; i++) {
    const col = Math.floor((i / audio.length) * gridWidth);
    audio[i] *= (1 + k * idealEnvelope[col]);
  }
  writeWAV('test-music-chord.wav', audio, sampleRate);
  console.log("✓ Created test-music-chord.wav");

  const wavData = readWAV('test-music-chord.wav');
  const actualEnvelope = extractEnvelopeByColumn(wavData.samples, gridWidth);
  const correlation = computeCorrelation(idealEnvelope, actualEnvelope);
  console.log(`  Correlation: ${correlation.toFixed(4)}`);
}

// Test 3: Music-like tone (with vibrato)
console.log("\n--- Test 3: Music-like Tone (with vibrato) ---");
{
  const audio = generateMusicLikeTone(durationSec, sampleRate);
  for (let i = 0; i < audio.length; i++) {
    const col = Math.floor((i / audio.length) * gridWidth);
    audio[i] *= (1 + k * idealEnvelope[col]);
  }
  writeWAV('test-music-vibrato.wav', audio, sampleRate);
  console.log("✓ Created test-music-vibrato.wav");

  const wavData = readWAV('test-music-vibrato.wav');
  const actualEnvelope = extractEnvelopeByColumn(wavData.samples, gridWidth);
  const correlation = computeCorrelation(idealEnvelope, actualEnvelope);
  console.log(`  Correlation: ${correlation.toFixed(4)}`);
}

// Test 4: If a real music file exists, use it
const possibleMusicFiles = [
  'src/research/audio/test-music.wav',
  'test-music.wav',
  'music.wav',
  'sample.wav'
];

let foundMusic = null;
for (const file of possibleMusicFiles) {
  if (fs.existsSync(file)) {
    foundMusic = file;
    break;
  }
}

if (foundMusic) {
  console.log(`\n--- Test 4: Real Music File (${foundMusic}) ---`);
  const originalMusic = readWAV(foundMusic);
  console.log(`Loaded: ${originalMusic.duration.toFixed(2)}s, ${originalMusic.sampleRate}Hz`);

  // Use only the first N seconds to match our envelope length
  const samplesNeeded = sampleRate * durationSec;
  const musicSamples = originalMusic.samples.slice(0, samplesNeeded);

  // Apply modulation
  for (let i = 0; i < musicSamples.length; i++) {
    musicSamples[i] *= (1 + k * idealEnvelope[i]);
  }

  writeWAV('test-music-real.wav', musicSamples, sampleRate);
  console.log("✓ Created test-music-real.wav");

  const wavData = readWAV('test-music-real.wav');
  const actualEnvelope = extractEnvelopeByColumn(wavData.samples, gridWidth);
  const correlation = computeCorrelation(idealEnvelope, actualEnvelope);
  console.log(`  Correlation: ${correlation.toFixed(4)}`);
} else {
  console.log("\n--- Test 4: Real Music File ---");
  console.log("No real music file found. Skipping.");
  console.log("To test with real music, add a WAV file as test-music.wav in the project root.");
}

console.log("\n=== CONCLUSION ===");
console.log("Listen to the generated files in Audacity or similar:");
console.log("- test-music-sine.wav: Baseline (sine wave)");
console.log("- test-music-chord.wav: Multiple frequencies");
console.log("- test-music-vibrato.wav: Vibrato simulating music");
console.log("- test-music-real.wav: Real audio (if available)");
console.log("\nCheck:");
console.log("1. Is the modulation audible? (pumping/wavering effect)");
console.log("2. Does the audio remain pleasant?");
console.log("3. Does the envelope still show the sigil pattern?");
console.log("\nNEXT: Run verify-pattern.js on each to get correlation scores.");

// Helper functions for this script (duplicated for simplicity)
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

function generateSine(durationSeconds, frequency, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate);
  }
  return samples;
}
