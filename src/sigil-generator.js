/**
 * Sigil Generator Module
 *
 * Generates sigil shapes from phrases using letter-to-line mapping.
 * Based on chaos magick Sigilscribe methodology.
 */

// Each letter maps to a line segment: (x1,y1) → (x2,y2)
export const LETTER_MAP = {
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

/**
 * Remove duplicate letters while preserving order
 * @param {string} str
 * @returns {string[]} Array of unique uppercase letters
 */
export function deduplicate(str) {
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

/**
 * Generate sigil lines from a phrase
 * @param {string} phrase
 * @returns {{ phrase: string, uniqueLetters: string[], lines: {x1: number, y1: number, x2: number, y2: number}[] }}
 */
export function generateSigil(phrase) {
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

/**
 * Convert sigil to SVG path string
 * @param {{ lines: {x1: number, y1: number, x2: number, y2: number}[] }} sigil
 * @param {number} width SVG width
 * @param {number} height SVG height
 * @returns {string} SVG markup
 */
export function toSVG(sigil, width = 200, height = 200) {
  const pathCommands = sigil.lines.map(line => {
    return `M ${line.x1 * width} ${line.y1 * height} L ${line.x2 * width} ${line.y2 * height}`;
  }).join(' ');

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <path d="${pathCommands}" fill="none" stroke="black" stroke-width="2"/>
</svg>`;
}
