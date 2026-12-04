import { cadDesk, samplePlan, planSVG } from '../cad.js';
import { fitted, svgImage } from '../kit/thumbnail.js';
import { coverContext } from './util.js';

export default {
  kind: 'CAD',
  blurb: '2D drafting',
  icon: 'cad',
  accent: '#4a8fa8',
  exportLabel: 'SVG',
  sample: true,
  create(sample) {
    return {
      name: sample ? 'Mounting plate' : 'Untitled drawing',
      shapes: sample ? samplePlan() : [],
    };
  },
  mount(main, doc, ctx) {
    return cadDesk(main, doc, ctx.notice, ctx.viewport);
  },
  async thumbnail(doc) {
    const paper = await svgImage(planSVG(doc.shapes));
    return fitted(paper, { background: '#fbfbf8', margin: 6 });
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
