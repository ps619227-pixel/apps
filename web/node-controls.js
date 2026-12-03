// Shared geometry and pointer controls for the Material and Audio patch boards.
export function cablePath(x, y, endX, endY) {
  const bend = Math.max(25, Math.abs(endX - x) / 2);
  return (
    'M ' +
    x +
    ' ' +
    y +
    ' C ' +
    (x + bend) +
    ' ' +
    y +
    ' ' +
    (endX - bend) +
    ' ' +
    endY +
    ' ' +
    endX +
    ' ' +
    endY
  );
}
export function socket(card, side, top, title, action) {
  const button = document.createElement('button');
  button.className = 'socket ' + side;
  button.style.top = top + '%';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.onclick = action;
  card.append(button);
  return button;
}
export function dragNode(face, board, position, w, h, moved) {
  let start;
  face.onpointerdown = e => {
    if (e.button !== 0 || start) return;
    start = [e.pointerId, e.clientX, e.clientY, position.x, position.y];
    face.setPointerCapture(e.pointerId);
  };
  face.onpointermove = e => {
    if (!start || start[0] !== e.pointerId) return;
    const dx = e.clientX - start[1],
      dy = e.clientY - start[2];
    if (Math.abs(dx) + Math.abs(dy) < 4) return;
    position.x = Math.round(Math.max(0, Math.min(board.clientWidth - w, start[3] + dx)));
    position.y = Math.round(Math.max(0, Math.min(board.clientHeight - h, start[4] + dy)));
    moved();
  };
  face.onlostpointercapture = () => {
    start = null;
  };
}
