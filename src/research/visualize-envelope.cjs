const { createCanvas } = require('canvas');
const fs = require('fs');

// This script visualizes the amplitude envelope as an image
// so we can verify the sigil shape is encoded

function visualizeEnvelope(envelope, width, height, filename) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);

  // Draw envelope as black waveform
  ctx.strokeStyle = 'black';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < width; x++) {
    const envIndex = Math.floor((x / width) * envelope.length);
    const y = height / 2 - (envelope[envIndex] * height / 2);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Save
  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(filename, buffer);
  console.log(`Visualization saved to ${filename}`);
}

// For now, we'll skip this if canvas isn't installed
// We'll add canvas to package.json after we confirm it's needed
