/**
 * RESEARCH PHASE TASK 2: Amplitude Modulation Prototype
 *
 * This script explores how to embed a sigil shape into an audio waveform
 * by modulating amplitude.
 *
 * PROBLEM: A sigil is a 2D shape. Audio amplitude is a 1D time-series signal.
 * How do we map 2D → 1D?
 *
 * HYPOTHESIS: Sweep across time (x-axis). At each time point t, look at the
 * sigil's vertical extent (minY to maxY) at that horizontal position. Use the
 * vertical position to modulate amplitude.
 *
 * Specifically:
 * - Divide audio duration into N time bins (each containing many samples)
 * - For each bin, compute the "sigil intensity" at that x-position:
 *   * Rasterize sigil into a fine grid
 *   * For column x, count pixels that belong to sigil lines
 *   * Normalize: 0.0 (no sigil) to 1.0 (max sigil density)
 * - Then for audio samples in that time bin, multiply amplitude by (1 + k * intensity)
 *   where k is modulation strength (e.g., 0.5 = 50% boost)
 *
 * QUESTIONS TO ANSWER:
 * - What grid resolution? (enough to capture sigil detail)
 * - Does this produce an audible artifact? (we don't want to distort the music)
 * - Is the sigil actually visible in the waveform/spectrogram?
 *
 * This script will:
 * 1. Generate a synthetic test tone (sine wave) as placeholder audio
 * 2. Generate a test sigil (hardcoded shape)
 * 3. Rasterize sigil columns → intensity envelope
 * 4. Apply amplitude modulation to audio
 * 5. Write output as WAV file
 * 6. (Manual) Visual inspection in Audacity or similar to verify sigil shape appears
 */

const fs = require('fs');

// Simple WAV writer (mono, 16-bit PCM)
function writeWAV(filename, samples, sampleRate = 44100) {
  const numSamples = samples.length;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * bitsPerSample / 8;
  const blockAlign = numChannels * bitsPerSample / 8;
  const dataSize = numSamples * 2; // 16-bit = 2 bytes per sample
  const fileSize = 44 + dataSize;

  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(fileSize, 4);
  buffer.write('WAVE', 8);

  // fmt chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // chunk size
  buffer.writeUInt16LE(1, 20); // audio format (PCM)
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);

  // data chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Write samples (signed 16-bit)
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.floor(s * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filename, buffer);
  console.log(`Wrote ${filename} (${numSamples} samples, ${sampleRate} Hz)`);
}

// Generate a test tone (simple sine wave)
function generateSine(durationSeconds, frequency, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate);
  }
  return samples;
}

// Rasterize sigil lines into a 2D grid
function rasterizeSigil(lines, width = 1000, height = 1000) {
  // Create binary grid: 0 = no sigil, 1 = sigil line
  const grid = Array.from({ length: height }, () => new Uint8Array(width).fill(0));

  for (const line of lines) {
    const x1 = Math.floor(line.x1 * width);
    const y1 = Math.floor(line.y1 * height);
    const x2 = Math.floor(line.x2 * width);
    const y2 = Math.floor(line.y2 * height);

    // Bresenham's line algorithm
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

// Compute intensity envelope from rasterized sigil
// Intensity[t] = normalized [0..1] sum of sigil pixels in column t
function computeEnvelope(grid, timeBins = 44100 * 4 /* 4 seconds of 1-second bins? */) {
  const height = grid.length;
  const width = grid[0].length;

  // Map audio time bins to grid columns
  const envelope = new Float32Array(timeBins);
  for (let t = 0; t < timeBins; t++) {
    const col = Math.floor((t / timeBins) * width);
    let sum = 0;
    for (let y = 0; y < height; y++) {
      sum += grid[y][col] || 0;
    }
    envelope[t] = sum / height; // normalized 0..1
  }

  return envelope;
}

// === TEST HARNESS ===

// Use the same sigil generator from previous script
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

// === RUN PROTOTYPE ===

console.log("=== Audio Modulation Research ===\n");

const phrase = "BIHKO"; // Test phrase: B(0), I(500), H(0), K(800), O(500) => vertical lines at 0,500,800
const lines = generateSigilLines(phrase);
console.log(`Phrase: "${phrase}" → ${lines.length} lines`);

// Rasterize at high resolution
const gridWidth = 1000;
const gridHeight = 1000;
console.log(`Rasterizing sigil to ${gridWidth}x${gridHeight} grid...`);
const grid = rasterizeSigil(lines, gridWidth, gridHeight);

// Create envelope for 5-second audio
const sampleRate = 44100;
const durationSec = 5;
const numSamples = sampleRate * durationSec;
console.log(`Computing envelope for ${durationSec}s audio (${numSamples} samples)...`);
const envelope = computeEnvelope(grid, numSamples);

// Generate audio (440 Hz sine)
console.log("Generating test tone (440 Hz sine wave)...");
const audio = generateSine(durationSec, 440, sampleRate);

// Apply modulation: new_audio[t] = audio[t] * (1 + k * envelope[t])
const k = 0.5; // modulation strength
console.log(`Applying amplitude modulation (k=${k})...`);
for (let i = 0; i < numSamples; i++) {
  audio[i] *= (1 + k * envelope[i]);
}

// Normalize to prevent clipping
let maxAbs = 0;
for (let i = 0; i < numSamples; i++) {
  maxAbs = Math.max(maxAbs, Math.abs(audio[i]));
}
if (maxAbs > 0) {
  for (let i = 0; i < numSamples; i++) {
    audio[i] /= maxAbs;
  }
}

// Write output
writeWAV('research-output.wav', audio, sampleRate);

console.log("\n=== RESEARCH FINDINGS ===");
console.log("Open research-output.wav in Audacity or similar:");
console.log("1. Zoom into the waveform view");
console.log("2. Look for a repeating pattern in the amplitude envelope");
console.log("3. Does it resemble the sigil shape (roughly)?");
console.log("\nIf YES: Hypothesis confirmed — rasterization-to-amplitude works.");
console.log("If NO: Need to refine the mapping (maybe use spectrogram instead?)");

console.log("\nNEXT STEPS:");
console.log("1. Visualize the envelope as an image to see the shape");
console.log("2. Try different k values (0.1, 0.3, 0.7)");
console.log("3. Experiment with alternative mappings (frequency modulation, phase)");
console.log("4. Test with actual music, not just sine wave");
