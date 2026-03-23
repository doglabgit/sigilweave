/**
 * PERFORMANCE BENCHMARKING
 *
 * Measure processing time and memory usage for:
 * - Different audio durations (1min, 5min, 10min)
 * - Different grid resolutions (500, 1000, 2000)
 * - Modulation and envelope extraction
 *
 * Metrics:
 * - Processing time (ms)
 * - Memory delta (MB)
 * - Samples per second (throughput)
 */

const fs = require('fs');
const { performance } = require('perf_hooks');

// Minimal set for testing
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

function generateSine(durationSeconds, frequency, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate);
  }
  return samples;
}

function modulateAudio(samples, idealEnvelope, gridWidth, k) {
  const numSamples = samples.length;
  for (let i = 0; i < numSamples; i++) {
    const col = Math.floor((i / numSamples) * gridWidth);
    samples[i] *= (1 + k * idealEnvelope[col]);
  }
  return samples;
}

// ============================================
// BENCHMARK CONFIGURATIONS
// ============================================

const testConfigs = [
  { duration: 60, gridWidth: 500, gridHeight: 500, label: "1min @ 500" },
  { duration: 60, gridWidth: 1000, gridHeight: 1000, label: "1min @ 1000" },
  { duration: 60, gridWidth: 2000, gridHeight: 2000, label: "1min @ 2000" },
  { duration: 300, gridWidth: 500, gridHeight: 500, label: "5min @ 500" },
  { duration: 300, gridWidth: 1000, gridHeight: 1000, label: "5min @ 1000" },
  { duration: 600, gridWidth: 500, gridHeight: 500, label: "10min @ 500" },
  { duration: 600, gridWidth: 1000, gridHeight: 1000, label: "10min @ 1000" },
];

const k = 0.7; // Use recommended k
const sampleRate = 44100;
const phrase = "BIHKO";

console.log("=== PERFORMANCE BENCHMARK ===\n");
console.log(`Test phrase: "${phrase}"`);
console.log(`Modulation strength: k=${k}`);
console.log(`Carrier: 440 Hz sine wave`);
console.log(`Base sample rate: ${sampleRate} Hz`);
console.log("\nTests to run:");
testConfigs.forEach((c, i) => {
  console.log(`${i+1}. ${c.label}: ${c.duration}s → ${c.duration * sampleRate} samples`);
});

console.log("\n" + "=".repeat(60));
console.log("RUNNING BENCHMARKS...");
console.log("=".repeat(60) + "\n");

const results = [];

for (const config of testConfigs) {
  const { duration, gridWidth, gridHeight, label } = config;
  const numSamples = duration * sampleRate;

  // Force garbage collection before each test (if available)
  if (global.gc) global.gc();

  // Measure memory before
  const memBefore = process.memoryUsage().heapUsed / 1024 / 1024; // MB

  // Generate sigil (reuse same phrase)
  const lines = [];
  for (const letter of deduplicate(phrase)) {
    if (LETTER_MAP[letter]) lines.push(LETTER_MAP[letter]);
  }
  const grid = rasterizeSigil(lines, gridWidth, gridHeight);
  const idealEnvelope = computeIdealEnvelope(grid, gridWidth);

  // Generate audio
  const audio = generateSine(duration, 440, sampleRate);

  // Time the modulation
  const startTime = performance.now();
  modulateAudio(audio, idealEnvelope, gridWidth, k);
  const endTime = performance.now();
  const processingTime = endTime - startTime;

  // Measure memory after
  const memAfter = process.memoryUsage().heapUsed / 1024 / 1024;
  const memDelta = memAfter - memBefore;

  // Compute throughput
  const samplesPerSecond = numSamples / (processingTime / 1000);
  const realtimeFactor = (numSamples / sampleRate) / (processingTime / 1000); // <1 means slower than real-time

  results.push({
    label,
    duration,
    gridWidth,
    numSamples,
    processingTime: processingTime.toFixed(2),
    memDelta: memDelta.toFixed(2),
    samplesPerSecond: Math.round(samplesPerSecond).toLocaleString(),
    realtimeFactor: realtimeFactor.toFixed(3)
  });

  console.log(`${label.padEnd(20)} | Time: ${processingTime.toFixed(2)}ms | Mem: +${memDelta.toFixed(2)}MB | Throughput: ${Math.round(samplesPerSecond).toLocaleString()} sps | Realtime factor: ${realtimeFactor}`);
}

// ============================================
// SUMMARY
// ============================================

console.log("\n" + "=".repeat(60));
console.log("BENCHMARK SUMMARY");
console.log("=".repeat(60));

console.log("\n" + results.map(r =>
  `${r.label.padEnd(20)} | ${r.processingTime.padStart(10)}ms | ${r.memDelta.padStart(8)}MB | ${r.samplesPerSecond.padStart(12)} sps | RT: ${r.realtimeFactor}`
).join('\n'));

console.log("\nInterpretation:");
console.log("- Realtime factor > 1: can process faster than real-time (good for offline)");
console.log("- Realtime factor ~1: can process in real-time (good for live)");
console.log("- Realtime factor < 1: slower than real-time (not suitable for live)");
console.log("- Memory delta: Approximate peak memory usage for this operation");
console.log("\nCONCLUSION:");
const realtimeCapable = results.find(r => parseFloat(r.realtimeFactor) >= 1);
if (realtimeCapable) {
  console.log(`✓ Can process ${realtimeCapable.duration}s audio in real-time with grid ${realtimeCapable.gridWidth}`);
} else {
  console.log("✗ None of the configurations can process in real-time.");
  console.log("Recommendation: Reduce grid resolution or process offline.");
}

console.log("\n=== DONE ===");

// Helper function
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
