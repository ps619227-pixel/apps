import { palette } from './art.js';

const swatches = s => s.split(' ').map(hex => '#' + hex);
export const palettes = {
  'Full RGB': null,
  Studio: palette,
  // https://lospec.com/palette-list/endesga-32 and /pico-8
  'ENDESGA 32': swatches(
    'be4a2f d77643 ead4aa e4a672 b86f50 733e39 3e2731 a22633 e43b44 f77622 feae34 fee761 63c74d 3e8948 265c42 193c3e 124e89 0099db 2ce8f5 ffffff c0cbdc 8b9bb4 5a6988 3a4466 262b44 181425 ff0044 68386c b55088 f6757a e8b796 c28569',
  ),
  'PICO-8': swatches(
    '000000 1d2b53 7e2553 008751 ab5236 5f574f c2c3c7 fff1e8 ff004d ffa300 ffec27 00e436 29adff 83769c ff77a8 ffccaa',
  ),
};
export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
export const hexColour = (r, g, b) =>
  '#' +
  [r, g, b]
    .map(v =>
      Math.round(255 * v)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
export function nearest(r, g, b, colours) {
  let best = 0,
    min = Infinity;
  for (let i = 0; i < colours.length; i++) {
    const c = colours[i],
      d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
    if (d < min) {
      min = d;
      best = i;
    }
  }
  return best;
}
