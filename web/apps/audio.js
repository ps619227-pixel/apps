import { audioDesk } from '../audio.js';
import { newPatch } from '../audio-engine.js';
import { coverContext } from './util.js';

export default {
  kind: 'Audio',
  blurb: 'Synth and step sequencer',
  icon: 'audio',
  accent: '#c25b9a',
  history: 'snapshots',
  exportLabel: 'WAV',
  sample: true,
  create(sample) {
    return { name: sample ? 'Dusk signal' : 'Untitled patch', patch: newPatch(sample) };
  },
  mount(main, doc, ctx) {
    const desk = audioDesk(main, doc, ctx.notice);
    return { close: desk.close, export: desk.exportFile };
  },
  cover(canvas) {
    const ctx = coverContext(canvas);
    ctx.fillStyle = '#302d39';
    ctx.fillRect(0, 0, 240, 94);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 3 ? '#494151' : '#866b90';
      ctx.fillRect(26 + i * 24, 65, 18, 7);
    }
    ctx.strokeStyle = '#a5d6c4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < 190; x++) {
      const y = 38 + 15 * Math.sin(x * 0.11 + 2 * Math.sin(x * 0.038));
      if (x) ctx.lineTo(25 + x, y);
      else ctx.moveTo(25, y);
    }
    ctx.stroke();
  },
};
