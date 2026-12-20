#!/usr/bin/env node
/*
 * Writes client/src/data/imageDimensions.json: the natural width and height of every raster image
 * in client/public/imgs (and of SVGs that declare them), plus a short content hash `v`.
 *
 * - width/height let <img> reserve space before the file arrives (no layout shift);
 * - `v` versions Vercel Image Optimization URLs: optimized copies stay cached for weeks and are not
 *   cleared by a redeploy, so a replaced file needs a new URL.
 *
 * Runs before every client build (`npm run build`). No dependencies: reads the file headers.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'client', 'public');
const output = path.join(root, 'client', 'src', 'data', 'imageDimensions.json');
const folders = ['imgs', 'icons', 'bgs'];

function pngSize(buffer) {
  if (buffer.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function jpegSize(buffer) {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) { offset += 1; continue; }
    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue; }
    const length = buffer.readUInt16BE(offset + 2);
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
    offset += 2 + length;
  }
  return null;
}

function webpSize(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buffer.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
  if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  if (chunk === 'VP8 ') return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  return null;
}

function svgSize(buffer) {
  const tag = /<svg\b[^>]*>/i.exec(buffer.toString('utf8', 0, 4096));
  if (!tag) return null;
  const width = / width="([0-9.]+)(?:px)?"/.exec(tag[0]);
  const height = / height="([0-9.]+)(?:px)?"/.exec(tag[0]);
  if (width && height) return { width: Math.round(Number(width[1])), height: Math.round(Number(height[1])) };
  const viewBox = / viewBox="[-0-9.]+[ ,]+[-0-9.]+[ ,]+([0-9.]+)[ ,]+([0-9.]+)"/.exec(tag[0]);
  return viewBox ? { width: Math.round(Number(viewBox[1])), height: Math.round(Number(viewBox[2])) } : null;
}

const readers = { '.png': pngSize, '.jpg': jpegSize, '.jpeg': jpegSize, '.webp': webpSize, '.svg': svgSize };

function walk(directory, files = []) {
  if (!fs.existsSync(directory)) return files;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (readers[path.extname(entry.name).toLowerCase()]) files.push(full);
  }
  return files;
}

const dimensions = {};
for (const file of folders.flatMap((folder) => walk(path.join(publicDir, folder)))) {
  const buffer = fs.readFileSync(file);
  const size = readers[path.extname(file).toLowerCase()](buffer);
  if (!size || !size.width || !size.height) continue;
  const key = '/' + path.relative(publicDir, file).split(path.sep).join('/');
  dimensions[key] = { ...size, v: crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 8) };
}

const sorted = Object.fromEntries(Object.keys(dimensions).sort().map((key) => [key, dimensions[key]]));
const text = `${JSON.stringify(sorted, null, 2)}\n`;
if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== text) {
  fs.writeFileSync(output, text);
  console.log(`imageDimensions.json: ${Object.keys(sorted).length} images`);
}
