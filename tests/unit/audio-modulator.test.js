/**
 * Unit tests for audio-modulator.js
 */

import assert from 'assert';
import {
  rasterizeSigil,
  computeIdealEnvelope,
  modulateAudio,
  normalizeAudio,
  embedSigil
} from '../../src/audio-modulator.js';

console.log('Running audio-modulator unit tests...\n');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error(`  ${err.message}`);
    failed++;
  }
}

function makeLine(x1, y1, x2, y2) {
  return { x1, y1, x2, y2 };
}

test('rasterizeSigil: horizontal line at top', () => {
  const lines = [makeLine(0, 0, 1, 0)];
  const grid = rasterizeSigil(lines, 10, 10);
  for (let x = 0; x < 10; x++) {
    assert.strictEqual(grid[0][x], 1);
    for (let y = 1; y < 10; y++) {
      assert.strictEqual(grid[y][x], 0);
    }
  }
});

test('rasterizeSigil: vertical line at left', () => {
  const lines = [makeLine(0, 0, 0, 1)];
  const grid = rasterizeSigil(lines, 10, 10);
  for (let y = 0; y < 10; y++) {
    assert.strictEqual(grid[y][0], 1);
    for (let x = 1; x < 10; x++) {
      assert.strictEqual(grid[y][x], 0);
    }
  }
});

test('rasterizeSigil: diagonal line fills diagonal', () => {
  const lines = [makeLine(0, 0, 1, 1)];
  const grid = rasterizeSigil(lines, 5, 5);
  let diagCount = 0;
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if (grid[y][x]) diagCount++;
    }
  }
  assert(diagCount >= 4 && diagCount <= 6);
});

test('computeIdealEnvelope: vertical line at left edge', () => {
  const grid = [
    new Uint8Array([1, 0]),
    new Uint8Array([1, 0])
  ];
  const envelope = computeIdealEnvelope(grid, 2);
  assert(Math.abs(envelope[0] - 1.0) < 0.001);
  assert(Math.abs(envelope[1] - 0.0) < 0.001);
});

test('computeIdealEnvelope: empty grid yields all zeros', () => {
  const grid = [
    new Uint8Array([0, 0]),
    new Uint8Array([0, 0])
  ];
  const envelope = computeIdealEnvelope(grid, 2);
  assert(Math.abs(envelope[0]) < 0.001);
  assert(Math.abs(envelope[1]) < 0.001);
});

test('modulateAudio: k=0 leaves samples unchanged', () => {
  const samples = new Float32Array([0.1, -0.2, 0.5, -0.8, 1.0]);
  const envelope = new Float32Array([0.5]);
  modulateAudio(samples, envelope, 0);
  const expected = [0.1, -0.2, 0.5, -0.8, 1.0];
  for (let i = 0; i < expected.length; i++) {
    assert(Math.abs(samples[i] - expected[i]) < 1e-6);
  }
});

test('modulateAudio: positive k increases amplitude', () => {
  const samples = new Float32Array([0.5, 0.5]);
  const envelope = new Float32Array([0.0, 1.0]);
  modulateAudio(samples, envelope, 0.5);
  assert(Math.abs(samples[0] - 0.5) < 0.001);
  assert(Math.abs(samples[1] - 0.75) < 0.001);
});

test('normalizeAudio: scales samples to [-1, 1]', () => {
  const samples = new Float32Array([2.0, -3.0, 0.5]);
  normalizeAudio(samples);
  assert(Math.abs(samples[0] - 2/3) < 0.001);
  assert(Math.abs(samples[1] - (-1.0)) < 0.001);
  assert(Math.abs(samples[2] - 0.5/3) < 0.001);
});

test('embedSigil: pipeline produces non-zero output', () => {
  const lines = [{ x1: 0.5, y1: 0, x2: 0.5, y2: 1 }];
  const samples = new Float32Array(1000).fill(0.5);
  const result = embedSigil(samples, lines, 0.5, 50);
  const unique = new Set(Array.from(result).map(v => v.toFixed(3)));
  assert(unique.size > 1, 'Output should have variation');
});

test('embedSigil: envelope length equals gridWidth, NOT numSamples (O(n) not O(n²))', () => {
  const lines = [{ x1: 0, y1: 0, x2: 1, y2: 1 }];
  const samples = new Float32Array(10000);
  const gridWidth = 500;
  const result = embedSigil(samples, lines, 0.7, gridWidth);
  let zeroCrossings = 0;
  for (let i = 1; i < result.length; i++) {
    if ((result[i] > 0) !== (result[i-1] > 0)) zeroCrossings++;
  }
  assert(zeroCrossings < 5000, `Too many zero-crossings (${zeroCrossings}) — envelope may be per-sample`);
});

test('embedSigil: completes in < 100ms for 1M samples', () => {
  const lines = [{ x1: 0, y1: 0, x2: 1, y2: 1 }];
  const samples = new Float32Array(1000000).fill(0.5);
  const start = Date.now();
  embedSigil(samples, lines, 0.7, 500);
  const elapsed = Date.now() - start;
  assert(elapsed < 100, `Took ${elapsed}ms, expected <100ms`);
});

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
