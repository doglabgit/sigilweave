/**
 * Audio Modulation Module
 *
 * Embeds sigil shapes into audio using amplitude modulation.
 */

/**
 * Rasterize line segments into a binary grid using Bresenham's algorithm.
 * @param {{x1: number, y1: number, x2: number, y2: number}[]} lines
 * @param {number} width Grid width (default 500)
 * @param {number} height Grid height (default 500)
 * @returns {Uint8Array[]} 2D grid: grid[y][x] ∈ {0,1}
 */
export function rasterizeSigil(lines, width = 500, height = 500) {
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

/**
 * Compute the ideal envelope from a rasterized sigil grid.
 * Envelope[t] = normalized [0..1] sum of sigil pixels in column t
 *
 * IMPORTANT: Envelope length = gridWidth, NOT number of audio samples.
 */
export function computeIdealEnvelope(grid, numBins) {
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

/**
 * Apply amplitude modulation to audio samples.
 */
export function modulateAudio(samples, envelope, k) {
  const numSamples = samples.length;
  const gridWidth = envelope.length;

  for (let i = 0; i < numSamples; i++) {
    const col = Math.floor((i / numSamples) * gridWidth);
    samples[i] *= (1 + k * envelope[col]);
  }

  return samples;
}

/**
 * Normalize audio samples to prevent clipping.
 */
export function normalizeAudio(samples) {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    maxAbs = Math.max(maxAbs, Math.abs(samples[i]));
  }
  if (maxAbs > 0) {
    for (let i = 0; i < samples.length; i++) {
      samples[i] /= maxAbs;
    }
  }
  return samples;
}

/**
 * Complete pipeline: from lines to modulated audio.
 * @param {Float32Array} samples Input audio (mono)
 * @param {{x1: number, y1: number, x2: number, y2: number}[]} lines Sigil lines
 * @param {number} k Modulation strength
 * @param {number} [gridWidth=500] Grid resolution
 * @returns {Float32Array} Modulated and normalized audio
 */
export function embedSigil(samples, lines, k, gridWidth = 500) {
  const gridHeight = gridWidth;
  const grid = rasterizeSigil(lines, gridWidth, gridHeight);
  const envelope = computeIdealEnvelope(grid, gridWidth);
  modulateAudio(samples, envelope, k);
  normalizeAudio(samples);
  return samples;
}
