// File thumbnails: small previews drawn by each app's manifest (`thumbnail(doc)`),
// shown on Home and in the file organiser and uploaded with each save.

export const THUMB_W = 240,
  THUMB_H = 160;

/** A blank thumbnail canvas and its context, filled with `background` if given. */
export function thumbCanvas(background) {
  const canvas = document.createElement('canvas');
  canvas.width = THUMB_W;
  canvas.height = THUMB_H;
  const g = canvas.getContext('2d');
  if (background) {
    g.fillStyle = background;
    g.fillRect(0, 0, THUMB_W, THUMB_H);
  }
  return { canvas, g };
}

/** Draw `source` (a canvas or image) centred and scaled to fit, with a margin. */
export function fitted(
  source,
  { pixelated = false, background, margin = 12, checker = false } = {},
) {
  const { canvas, g } = thumbCanvas(background);
  const w = source.width || source.naturalWidth,
    h = source.height || source.naturalHeight;
  if (!w || !h) return canvas;
  const scale = Math.min((THUMB_W - 2 * margin) / w, (THUMB_H - 2 * margin) / h);
  const dw = w * scale,
    dh = h * scale,
    x = (THUMB_W - dw) / 2,
    y = (THUMB_H - dh) / 2;
  if (checker) {
    const size = 8;
    for (let cy = 0; cy < dh; cy += size)
      for (let cx = 0; cx < dw; cx += size) {
        g.fillStyle = ((cx + cy) / size) % 2 ? '#9a9a9a' : '#b4b4b4';
        g.fillRect(x + cx, y + cy, Math.min(size, dw - cx), Math.min(size, dh - cy));
      }
  }
  g.imageSmoothingEnabled = !pixelated;
  g.drawImage(source, x, y, dw, dh);
  return canvas;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not draw this preview.'));
    image.src = src;
  });
}

/** An SVG document string drawn as an image. */
export async function svgImage(svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Lines of text on paper, for documents such as notes and code. */
export function textThumb(text, { mono = false, background = '#fbfaf7', ink = '#30302e' } = {}) {
  const { canvas, g } = thumbCanvas(background);
  const lines = String(text).split('\n').slice(0, 12);
  g.fillStyle = ink;
  g.textBaseline = 'top';
  lines.forEach((line, i) => {
    const heading = !mono && /^#{1,3}\s/.test(line);
    g.font = `${heading ? '600 ' : ''}${heading ? 14 : 11}px ${mono ? 'ui-monospace, monospace' : '-apple-system, sans-serif'}`;
    g.fillText(heading ? line.replace(/^#+\s*/, '') : line, 14, 12 + i * 13, THUMB_W - 28);
  });
  return canvas;
}

/** Draw a document's thumbnail, or resolve to null if its app has none. */
export async function render(manifest, doc) {
  if (!manifest?.thumbnail) return null;
  try {
    return (await manifest.thumbnail(doc)) || null;
  } catch {
    return null;
  }
}

/** Upload a document's thumbnail after it was saved. Resolves to its stamp or null. */
export async function upload(manifest, doc) {
  const canvas = await render(manifest, doc);
  if (!canvas) return null;
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return null;
  const response = await fetch('/api/files/' + doc.id + '/thumb', {
    method: 'POST',
    headers: { 'Content-Type': 'image/png' },
    body: blob,
  });
  if (!response.ok) return null;
  return (await response.json()).thumb;
}
