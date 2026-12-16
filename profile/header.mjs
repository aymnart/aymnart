import sharp from 'sharp';
import { cell, group, repeat } from './svg.mjs';

// Five-bit rows, most significant pixel first.
const letters = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
};

export async function pixels({ file, crop, background }) {
  const image = sharp(new URL(file, import.meta.url).pathname).autoOrient();
  if (crop) {
    const [left, top, width] = crop;
    image.extract({ left, top, width, height: width });
  }
  const rgb = await image.resize(40, 40).flatten({ background }).toColourspace('srgb').raw().toBuffer();
  const bg = background.match(/\w\w/g).map((hex) => parseInt(hex, 16));
  return Array.from({ length: 1600 }, (_, i) => {
    const [r, g, b] = rgb.subarray(i * 3, i * 3 + 3);
    if (Math.hypot(r - bg[0], g - bg[1], b - bg[2]) < 35) return -1;
    const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return Math.round(6 * (bg.reduce((a, b) => a + b) < 384 ? light : 1 - light));
  });
}

export function header({ q, text, muted }, config, portrait, dark) {
  const shades = dark
    ? ['#480e10', q[1], '#781015', q[2], q[3], '#f2373b', q[4]]
    : ['#f9d4ce', q[1], '#f5aaa2', q[2], q[3], '#bc1015', q[4]];
  const face = repeat(1600, (i) => {
    const x = i % 40,
      y = Math.floor(i / 40);
    return cell(32 + x * 9, 31 + y * 9, 8, shades[portrait[i]] ?? q[0], (x + y) * 15);
  });
  const name = config.name.toUpperCase();
  if (!/^[A-Z ]{1,8}$/.test(name)) throw Error('Use 1–8 letters A–Z for the pixel name');
  const cols = Math.max(35, name.length * 6 + 1);
  const step = Math.floor(806 / cols);
  const offset = Math.floor((cols - name.length * 6 + 1) / 2);
  const grid = repeat(cols * 9, (i) => {
    const x = i % cols,
      y = Math.floor(i / cols),
      col = x - offset;
    const row = letters[name[Math.floor(col / 6)]]?.[y - 1] ?? 0;
    const seed = q[[0, 0, 0, 0, 1, 1, 2][Math.floor(Math.abs(Math.sin(i * 73)) * 997) % 7]];
    const px = 438 + x * step,
      py = 153 + (y - 4) * step - step / 2;
    if (!(row & (16 >> col % 6))) return cell(px, py, step - 3, seed, 12 * x + y * 18);
    return `<rect x="${px}" y="${py}" width="${step - 3}" height="${step - 3}" rx="3" fill="${q[4]}" class="lit" style="--seed:${seed};--d:${450 + Math.round((x * 1100) / cols)}ms"/>`;
  });
  return (
    face +
    grid +
    group(text(438, 316, config.role, 27, undefined, 'start', 798), 950) +
    group(
      cell(438, 350, 16, q[3]) + text(468, 367, `@${config.username}  /  ${config.location}`, 23, muted),
      1150,
    )
  );
}
