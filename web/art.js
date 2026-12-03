export const palette = [
  '#253f36',
  '#3b6247',
  '#588356',
  '#83a665',
  '#b8c985',
  '#e8deaa',
  '#bc9767',
  '#946945',
  '#694b41',
  '#d98b63',
  '#edb578',
  '#f7ecd0',
  '#749fa0',
  '#507c83',
  '#38596b',
  '#93839a',
];
export function artwork(canvas, map) {
  const g = canvas.getContext('2d'),
    w = 240,
    h = 94;
  canvas.width = w;
  canvas.height = h;
  function rect(x, y, a, b, c) {
    g.fillStyle = c;
    g.fillRect(Math.floor(x), Math.floor(y), a, b);
  }
  function pine(x, y, s, c) {
    for (let i = 0; i < 4; i++) rect(x - i * s, y + i * s, (2 * i + 1) * s, s, c);
    rect(x, y + 4 * s, s, s, c);
  }
  const noise = (x, y) => Math.abs(Math.sin(x * 78.23 + y * 17.3) * 4271) % 1;
  if (map) {
    for (let y = 0; y < h; y += 3)
      for (let x = 0; x < w; x += 3) {
        const river = 105 + Math.sin(y / 15) * 19 + y * 0.27,
          coast = Math.abs(x - river);
        const patch = Math.sin(x / 16) + Math.cos(y / 12 + x / 25) + noise(x, y) * 0.23;
        rect(
          x,
          y,
          3,
          3,
          coast < 9
            ? '#779e9d'
            : coast < 13
              ? '#c2c49a'
              : patch > 0.6
                ? '#9ba973'
                : patch < -0.8
                  ? '#c6c595'
                  : '#b5b987',
        );
      }
    for (let x = 0; x < w; x += 2) {
      let y = 45 + Math.round(Math.sin(x / 27) * 7);
      rect(x, y, 3, 4, '#dbcaa0');
    }
    for (let i = 0; i < 125; i++) {
      const x = noise(i, 2) * w,
        y = noise(i, 3) * h;
      if (
        Math.abs(x - (105 + Math.sin(y / 15) * 19 + y * 0.27)) > 18 &&
        Math.abs(y - 45 - Math.sin(x / 27) * 7) > 6 &&
        Math.sin(x / 16) + Math.cos(y / 12 + x / 25) > 0.5
      )
        pine(x, y, 1, '#587551');
    }
    for (const [x, y] of [
      [46, 44],
      [56, 48],
      [176, 39],
      [187, 41],
    ]) {
      rect(x, y, 7, 6, '#eee0b5');
      rect(x - 1, y - 2, 9, 3, '#975f47');
      rect(x + 1, y - 4, 5, 2, '#ad7150');
      rect(x + 3, y + 3, 2, 3, '#665f48');
    }
    const bridge = 105 + Math.sin(39 / 15) * 19 + 39 * 0.27;
    for (let x = bridge - 15; x < bridge + 15; x += 3) rect(x, 39, 2, 8, '#8d704e');
  } else {
    rect(0, 0, w, h, '#eac396');
    for (let y = -10; y <= 10; y++) {
      const a = Math.floor(Math.sqrt(100 - y * y));
      rect(165 - a, 19 + y, 2 * a + 1, 1, '#ffebbc');
    }
    for (let x = 0; x < w; x++) {
      let y = 34 + Math.sin(x / 18) * 7 + Math.cos(x / 9) * 3;
      rect(x, y, 1, h, '#b4ac89');
      y = 48 + Math.cos(x / 24) * 9 + Math.sin(x / 13) * 3;
      rect(x, y, 1, h, '#7f977e');
      y = 58 + Math.sin(x / 32) * 6;
      rect(x, y, 1, h, '#adc1ac');
    }
    for (let i = 0; i < 95; i++)
      rect(noise(i, 4) * w, 61 + noise(i, 5) * 30, 2 + Math.floor(noise(i, 6) * 8), 1, '#c8d1af');
    for (let x = 0; x < w; x++) {
      const y = 69 + Math.sin(x / 27) * 8 + x * 0.07;
      rect(x, y, 1, h, '#5c7960');
      if (x % 6 === 0) pine(x, y - 9 - noise(x, 2) * 5, 3, '#5c7960');
    }
    for (let x = 0; x < w; x++) {
      const y = 83 + Math.sin(x / 31) * 6;
      rect(x, y, 1, h, '#304f40');
      if (x % 10 === 0 && Math.cos(x / 34) > 0.35) pine(x, y - 17 - noise(x, 8) * 8, 5, '#304f40');
    }
  }
}
export function starter() {
  const cells = Array(64 * 32).fill(-1);
  for (let t = 0; t < 8; t++)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const n = (x * 13 + y * 17 + x * y) % 29;
        let c;
        if (t === 0) c = n < 3 ? 3 : 2;
        if (t === 1) c = n < 4 ? 6 : 5;
        if (t === 2) c = y % 6 === 2 && x % 9 < 4 ? 12 : 13;
        if (t === 3) c = y % 6 === 0 || (x + (y < 6 ? 3 : y < 12 ? 0 : 5)) % 9 === 0 ? 8 : 6;
        if (t === 4)
          c =
            y > 11 && x > 6 && x < 10
              ? 7
              : y >= 2 && y < 13 && Math.abs(x - 8) < (y - 1) * 0.55
                ? 1
                : 2;
        if (t === 5)
          c =
            y > 6 && y < 13 && x > 2 && x < 13 ? 8 : y > 2 && y <= 6 && Math.abs(x - 8) < y ? 9 : 2;
        if (t === 6) c = n < 4 ? 10 : 6;
        if (t === 7) c = n < 2 ? 11 : 3;
        cells[(Math.floor(t / 4) * 16 + y) * 64 + (t % 4) * 16 + x] = c;
      }
  return cells;
}
