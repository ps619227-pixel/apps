// Touch contacts include both fingertips and palms. Ignore them before capture.
export function bindDrawingInput(canvas, fingerEnabled, begin, move, end = () => {}) {
  let active = null;
  canvas.onpointerdown = event => {
    const allowed =
      event.pointerType === 'pen' ||
      event.pointerType === 'mouse' ||
      (event.pointerType === 'touch' && fingerEnabled());
    if (!allowed || active !== null || event.button !== 0) return;
    active = event.pointerId;
    canvas.setPointerCapture(active);
    begin(event);
  };
  canvas.onpointermove = event => {
    if (event.pointerId === active) move(event);
  };
  function finish(event) {
    if (event.pointerId !== active) return;
    active = null;
    end(event);
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finish;
}
