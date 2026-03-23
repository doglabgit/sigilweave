/**
 * Integration test: Full modulation pipeline
 */

import assert from 'assert';
import { generateSigil } from '../../src/sigil-generator.js';
import { rasterizeSigil, computeIdealEnvelope, modulateAudio, normalizeAudio } from '../../src/audio-modulator.js';

console.log('Running modulation pipeline integration test...\n');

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

function generateSine(durationSeconds, frequency, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate);
  }
  return samples;
}

test('Pipeline: BIHKO phrase produces measurable envelope variance', () => {
  const phrase = 'BIHKO';
  const k = 0.7;
  const gridWidth = 500;
  const gridHeight = 500;
  const durationSec = 5;
  const sampleRate = 44100;

  const sigil = generateSigil(phrase);
  assert.strictEqual(sigil.uniqueLetters.length, 5);

  const grid = rasterizeSigil(sigil.lines, gridWidth, gridHeight);
  const envelope = computeIdealEnvelope(grid, gridWidth);
  assert(envelope.length === gridWidth);

  const audio = generateSine(durationSec, 440, sampleRate);
  modulateAudio(audio, envelope, k);
  normalizeAudio(audio);

  const bins = new Array(gridWidth).fill(null).map(() => ({ sum: 0, count: 0 }));
  for (let i = 0; i < audio.length; i++) {
    const col = Math.floor(i * gridWidth / audio.length);
    bins[col].sum += Math.abs(audio[i]);
    bins[col].count++;
  }
  const actualEnvelope = bins.map(b => b.count > 0 ? b.sum / b.count : 0);

  const mean = actualEnvelope.reduce((a, b) => a + b, 0) / actualEnvelope.length;
  const variance = actualEnvelope.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / actualEnvelope.length;

  console.log(`   Envelope variance: ${variance.toFixed(4)}`);
  assert(variance > 0.0001);
});

test('Pipeline: correlation between ideal and actual envelope exceeds 0.9 with optimal params', () => {
  const phrase = 'BIHKO';
  const k = 0.7;
  const gridWidth = 500;
  const gridHeight = 500;
  const durationSec = 5;
  const sampleRate = 44100;

  const sigil = generateSigil(phrase);
  const grid = rasterizeSigil(sigil.lines, gridWidth, gridHeight);
  const idealEnvelope = computeIdealEnvelope(grid, gridWidth);
  const audio = generateSine(durationSec, 440, sampleRate);

  modulateAudio(audio, idealEnvelope, k);
  normalizeAudio(audio);

  const bins = new Array(gridWidth).fill(null).map(() => ({ sum: 0, count: 0 }));
  for (let i = 0; i < audio.length; i++) {
    const col = Math.floor(i * gridWidth / audio.length);
    bins[col].sum += Math.abs(audio[i]);
    bins[col].count++;
  }
  const actualEnvelope = bins.map(b => b.count > 0 ? b.sum / b.count : 0);

  const n = Math.min(idealEnvelope.length, actualEnvelope.length);
  const sum1 = idealEnvelope.reduce((a, b) => a + b, 0);
  const sum2 = actualEnvelope.reduce((a, b) => a + b, 0);
  const mean1 = sum1 / n;
  const mean2 = sum2 / n;

  let num = 0, den1 = 0, den2 = 0;
  for (let i = 0; i < n; i++) {
    const d1 = idealEnvelope[i] - mean1;
    const d2 = actualEnvelope[i] - mean2;
    num += d1 * d2;
    den1 += d1 * d1;
    den2 += d2 * d2;
  }
  const correlation = num / Math.sqrt(den1 * den2);

  console.log(`   Correlation: ${correlation.toFixed(4)}`);
  assert(correlation > 0.9);
});

test('Pipeline: processes 1-minute audio in < 100ms', () => {
  const phrase = 'LOVE';
  const k = 0.7;
  const gridWidth = 500;
  const durationSec = 60;
  const sampleRate = 44100;

  const sigil = generateSigil(phrase);
  const grid = rasterizeSigil(sigil.lines, gridWidth, gridWidth);
  const envelope = computeIdealEnvelope(grid, gridWidth);
  const audio = generateSine(durationSec, 440, sampleRate);

  const start = Date.now();
  modulateAudio(audio, envelope, k);
  normalizeAudio(audio);
  const elapsed = Date.now() - start;

  console.log(`   Processed ${durationSec}s audio in ${elapsed}ms`);
  assert(elapsed < 100);
});

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
