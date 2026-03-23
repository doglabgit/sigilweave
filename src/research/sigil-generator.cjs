/**
 * RESEARCH PHASE TASK 1: Sigilscribe Algorithm Reverse-Engineering
 *
 * This script explores and documents the mapping from letters to strokes.
 *
 * Sigilscribe methodology (based on known occult practice):
 * 1. Write intention phrase (e.g., "I WILL GET A PROMOTION")
 * 2. Remove duplicate letters → "IWLPROMTEA" (simplified)
 * 3. Convert each letter to a line segment on a grid
 * 4. Connect the line segments into a continuous sigil shape
 *
 * QUESTION: What's the exact grid mapping?
 * - Common approach: 5x5 grid where each letter corresponds to a specific line
 * - Letters are mapped based on their position in the alphabet or a fixed lookup
 *
 * Let's try hypothesis: Each letter maps to a specific (x1,y1) → (x2,y2) line
 * on a normalized coordinate system [0,0] to [1,1].
 *
 * We need to collect reference images from Sigilscribe to reverse-engineer.
 *
 * FOR NOW: We'll implement a placeholder that generates a recognizable sigil shape
 * and can be refined once we have reference data.
 */

// Letter-to-coordinate mapping (PLACEHOLDER — needs real data)
// This is a guess. Each letter maps to a line segment in normalized coordinates.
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

// Deduplicate while preserving order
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

// Generate sigil path from phrase
function generateSigil(phrase) {
  const uniqueLetters = deduplicate(phrase);
  const lines = [];

  for (const letter of uniqueLetters) {
    if (LETTER_MAP[letter]) {
      lines.push(LETTER_MAP[letter]);
    } else {
      console.warn(`No mapping for letter: ${letter}`);
    }
  }

  return {
    phrase,
    uniqueLetters,
    lines
  };
}

// Convert to SVG path string
function toSVG(sigil, width = 200, height = 200) {
  const pathCommands = sigil.lines.map(line => {
    return `M ${line.x1 * width} ${line.y1 * height} L ${line.x2 * width} ${line.y2 * height}`;
  }).join(' ');

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <path d="${pathCommands}" fill="none" stroke="black" stroke-width="2"/>
</svg>`;
}

// Sample test phrases
const testPhrases = [
  "I WILL GET A PROMOTION",
  "MONEY FLOWS TO ME",
  "I AM CONFIDENT",
  "LOVE SURROUNDS ME",
  "SUCCESS IS MINE"
];

// Run tests
console.log("=== Sigil Generation Research ===\n");

for (const phrase of testPhrases) {
  const sigil = generateSigil(phrase);
  console.log(`Phrase: "${phrase}"`);
  console.log(`Unique letters: ${sigil.uniqueLetters.join(' ')}`);
  console.log(`Lines: ${sigil.lines.length}`);
  console.log(toSVG(sigil, 100, 100));
  console.log('---\n');
}

console.log("NEXT STEPS:");
console.log("1. Compare these outputs to actual Sigilscribe images");
console.log("2. Adjust LETTER_MAP coordinates until they match");
console.log("3. Document the final mapping in this file");
