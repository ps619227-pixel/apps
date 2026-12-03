export function dab(doc, x, y, size, round, value, mirror = 'Off') {
  const start = -Math.floor(size / 2),
    center = (size - 1) / 2;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const px = x + start + i,
        py = y + start + j;
      if (px < 0 || py < 0 || px >= doc.w || py >= doc.h) continue;
      if (round && (i - center) ** 2 + (j - center) ** 2 > (size / 2) ** 2) continue;
      doc.cells[py * doc.w + px] = value;
      const across = doc.w - 1 - px,
        down = doc.h - 1 - py;
      if (mirror === 'Horizontal' || mirror === 'Both') doc.cells[py * doc.w + across] = value;
      if (mirror === 'Vertical' || mirror === 'Both') doc.cells[down * doc.w + px] = value;
      if (mirror === 'Both') doc.cells[down * doc.w + across] = value;
    }
}
export function flood(doc, x, y, value) {
  const first = y * doc.w + x,
    from = doc.cells[first];
  if (from === value) return;
  const pending = [first];
  doc.cells[first] = value;
  function visit(i) {
    if (doc.cells[i] === from) {
      doc.cells[i] = value;
      pending.push(i);
    }
  }
  while (pending.length) {
    const i = pending.pop();
    if (i % doc.w) visit(i - 1);
    if (i % doc.w < doc.w - 1) visit(i + 1);
    if (i >= doc.w) visit(i - doc.w);
    if (i + doc.w < doc.cells.length) visit(i + doc.w);
  }
}
