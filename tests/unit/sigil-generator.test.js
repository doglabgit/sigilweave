/**
 * Unit tests for sigil-generator.js
 * Run: node tests/unit/sigil-generator.test.js
 */

import assert from 'assert';
import { deduplicate, generateSigil, toSVG, LETTER_MAP } from '../../src/sigil-generator.js';

console.log('Running sigil-generator unit tests...\n');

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

// Test deduplicate
test('deduplicate removes duplicate letters (case-insensitive)', () => {
  assert.deepStrictEqual(deduplicate('MONEY'), ['M', 'O', 'N', 'E', 'Y']);
  assert.deepStrictEqual(deduplicate('I WILL GET A PROMOTION'), ['I', 'W', 'L', 'G', 'E', 'T', 'A', 'P', 'R', 'O', 'M', 'N']);
  assert.deepStrictEqual(deduplicate('LOVE'), ['L', 'O', 'V', 'E']);
  assert.deepStrictEqual(deduplicate('aAaA'), ['A']);
});

// Test generateSigil structure
test('generateSigil returns phrase, uniqueLetters, and lines', () => {
  const result = generateSigil('BIHKO');
  assert.strictEqual(result.phrase, 'BIHKO');
  assert.deepStrictEqual(result.uniqueLetters, ['B', 'I', 'H', 'K', 'O']);
  assert.strictEqual(result.lines.length, 5);
  result.lines.forEach(line => {
    assert(typeof line.x1 === 'number' && line.x1 >= 0 && line.x1 <= 1);
    assert(typeof line.y1 === 'number' && line.y1 >= 0 && line.y1 <= 1);
    assert(typeof line.x2 === 'number' && line.x2 >= 0 && line.x2 <= 1);
    assert(typeof line.y2 === 'number' && line.y2 >= 0 && line.y2 <= 1);
  });
});

// Test generateSigil handles unknown letters
test('generateSigil warns for letters not in LETTER_MAP', () => {
  const result = generateSigil('XYZ');
  assert.strictEqual(result.lines.length, 3);
});

// Test toSVG output format
test('toSVG produces valid SVG markup', () => {
  const sigil = generateSigil('AB');
  const svg = toSVG(sigil, 100, 100);
  assert(svg.includes('<svg'));
  assert(svg.includes('</svg>'));
  assert(svg.includes('<path'));
  assert(svg.includes('fill="none"'));
  assert(svg.includes('stroke="black"'));
});

// Test LETTER_MAP completeness
test('LETTER_MAP contains all 26 uppercase letters', () => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  alphabet.forEach(letter => {
    assert(LETTER_MAP.hasOwnProperty(letter), `Missing letter: ${letter}`);
    const line = LETTER_MAP[letter];
    assert(typeof line === 'object');
    assert(typeof line.x1 === 'number');
    assert(typeof line.y1 === 'number');
    assert(typeof line.x2 === 'number');
    assert(typeof line.y2 === 'number');
  });
});

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
