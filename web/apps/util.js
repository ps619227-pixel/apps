// Small helpers shared by app manifests.

/** Download text or bytes as a file. */
export function download(filename, data, type = 'application/octet-stream') {
  const a = document.createElement('a');
  a.download = filename;
  a.href =
    typeof data === 'string' && data.startsWith('data:')
      ? data
      : URL.createObjectURL(new Blob([data], { type }));
  a.click();
  if (a.href.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Size a home-card canvas and return its 2D context. */
export function coverContext(canvas) {
  canvas.width = 240;
  canvas.height = 94;
  return canvas.getContext('2d');
}
