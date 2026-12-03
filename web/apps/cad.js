import { cadDesk, samplePlan } from '../cad.js';
import { coverContext } from './util.js';

export default {
  kind: 'CAD',
  blurb: '2D drafting',
  glyph: '∠',
  exportLabel: 'SVG',
  sample: true,
  create(sample) {
    return {
      name: sample ? 'Mounting plate' : 'Untitled drawing',
      shapes: sample ? samplePlan() : [],
    };
  },
  mount(main, doc, ctx) {
    return { export: cadDesk(main, doc, ctx.notice) };
  },
  cover(canvas) {
    canvas.classList.add('cad-cover');
    const ctx = coverContext(canvas);
    ctx.strokeStyle = '#e0ebef';
    ctx.strokeRect(62, 17, 116, 57);
    for (const x of [69, 171])
      for (const y of [24, 67]) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    ctx.beginPath();
    ctx.moveTo(62, 82);
    ctx.lineTo(178, 82);
    for (const x of [62, 178]) {
      ctx.moveTo(x - 2, 85);
      ctx.lineTo(x + 2, 79);
    }
    ctx.stroke();
  },
};
