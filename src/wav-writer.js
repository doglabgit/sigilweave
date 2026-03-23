/**
 * WAV File Writer
 *
 * Generates WAV file bytes from Float32Array samples.
 */

/**
 * Write WAV file bytes
 * @param {Float32Array} samples Audio samples (-1 to 1)
 * @param {number} sampleRate Sample rate (default 44100)
 * @returns {Uint8Array} WAV file data
 */
export function writeWAV(samples, sampleRate = 44100) {
  const numSamples = samples.length;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * bitsPerSample / 8;
  const blockAlign = numChannels * bitsPerSample / 8;
  const dataSize = numSamples * 2;
  const fileSize = 44 + dataSize;

  const buffer = new Uint8Array(44 + dataSize);
  const view = new DataView(buffer.buffer);

  // RIFF header
  writeString(buffer, 0, 'RIFF');
  view.setUint32(4, fileSize, true);
  writeString(buffer, 8, 'WAVE');

  // fmt chunk
  writeString(buffer, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data chunk
  writeString(buffer, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Write samples
  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, Math.floor(s * 32767), true);
    offset += 2;
  }

  return buffer;
}

/**
 * Trigger download of WAV file in browser
 * @param {Float32Array} samples
 * @param {number} sampleRate
 * @returns {Uint8Array} WAV data ready for download or transfer
 */
export function downloadWAV(samples, sampleRate) {
  return writeWAV(samples, sampleRate);
}

function writeString(buffer, offset, str) {
  for (let i = 0; i < str.length; i++) {
    buffer[offset + i] = str.charCodeAt(i);
  }
}
