// Periodic lattice coordinates keep opposite edges of the noise field compatible.
function random(x, y, seed) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const wrap = (n, period) => ((n % period) + period) % period;
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = v => Math.max(0, Math.min(1, v));
export function field(type, x, y, size, period, seed) {
  const u = ((x + 0.5) * period) / size,
    v = ((y + 0.5) * period) / size;
  const i = Math.floor(u),
    j = Math.floor(v),
    dx = u - i,
    dy = v - j;
  if (type === 'Perlin') {
    function dot(a, b) {
      const angle = random(wrap(i + a, period), wrap(j + b, period), seed) * 2 * Math.PI;
      return Math.cos(angle) * (dx - a) + Math.sin(angle) * (dy - b);
    }
    return clamp(
      0.5 +
        lerp(lerp(dot(0, 0), dot(1, 0), fade(dx)), lerp(dot(0, 1), dot(1, 1), fade(dx)), fade(dy)),
    );
  }
  let nearest = Infinity;
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      const xx = wrap(i + a, period),
        yy = wrap(j + b, period);
      const fx = a + random(xx, yy, seed) - dx,
        fy = b + random(xx, yy, seed + 17) - dy;
      nearest = Math.min(nearest, fx * fx + fy * fy);
    }
  return clamp(Math.sqrt(nearest));
}
export function paletteRamp(palette, base, detail) {
  const rgb = palette.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
  return Array.from({ length: 256 }, (_, i) => {
    const target = rgb[base].map((v, k) => lerp(v, rgb[detail][k], i / 255));
    let best = 0,
      min = Infinity;
    rgb.forEach((c, k) => {
      const dist = c.reduce((sum, v, j) => sum + (v - target[j]) ** 2, 0);
      if (dist < min) {
        min = dist;
        best = k;
      }
    });
    return best;
  });
}
