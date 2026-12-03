import { blocks, portNames, accepts, routing } from './audio-graph.js';
import { socket, cablePath, dragNode } from './node-controls.js';
import { synth, stepTime, bounce, pitchNames, waves } from './audio-engine.js';

export function audioDesk(main, doc, notice) {
  const p = doc.patch,
    graph = routing(p);
  function graphChanged() {
    p.graph = graph;
    dirty();
  }
  main.innerHTML =
    '<div class="documentbar"><input id="name" aria-label="Patch name" maxlength="80"><span id="state" class="badge"></span></div><div class="aw-transport"><button class="aw-play primary">Play</button><button class="aw-stop" disabled>Stop</button><label>Tempo <input class="aw-bpm" type="number" min="40" max="240"> BPM</label><span role="status"></span></div><div class="aw-body"><div class="aw-tabs" aria-label="Voices"></div><div class="aw-patch"><div class="graph-scroll aw-scroll"><div class="graph-board freegraph aw-board"><svg class="graph-wires" aria-hidden="true"></svg></div></div><div class="aw-rack"></div></div><section class="aw-sequence"><h3>Eight-step piano roll</h3><div class="aw-roll"></div></section></div>';
  const q = s => main.querySelector(s),
    tabs = q('.aw-tabs'),
    rack = q('.aw-rack'),
    roll = q('.aw-roll');
  const play = q('.aw-play'),
    stop = q('.aw-stop'),
    status = q('[role=status]');
  let voice = 0,
    ctx = null,
    engine = null,
    timer,
    frame,
    active = -1,
    closed = false;
  function dirty() {
    doc.dirty = true;
    q('#state').textContent = 'Unsaved';
  }
  q('#state').textContent = doc.dirty ? 'Unsaved' : 'Saved';
  const name = q('#name');
  name.value = doc.name;
  name.onchange = () => {
    doc.name = name.value.trim() || doc.name;
    name.value = doc.name;
    dirty();
  };
  const bpm = q('.aw-bpm');
  bpm.value = p.bpm;
  bpm.onchange = () => {
    if (bpm.value && bpm.validity.valid) {
      p.bpm = bpm.valueAsNumber;
      dirty();
    }
    bpm.value = p.bpm;
  };
  function change(key, value) {
    p.voices[voice][key] = value;
    dirty();
    if (engine) engine.sync(voice, ctx.currentTime);
  }
  function module(title) {
    const section = document.createElement('section'),
      heading = document.createElement('h3');
    heading.textContent = title;
    section.append(heading);
    rack.append(section);
    return section;
  }
  function control(parent, title, key, options, unit = '') {
    const label = document.createElement('label'),
      caption = document.createElement('span');
    caption.textContent = title;
    label.append(caption);
    const value = p.voices[voice][key] ?? p.voices[voice].depth;
    let el;
    if (Array.isArray(options[0]) || typeof options[0] === 'string') {
      el = document.createElement('select');
      for (const item of options) {
        const [v, name] = Array.isArray(item) ? item : [item, item];
        el.add(new Option(name, v));
      }
      el.value = value;
      el.onchange = () => {
        change(key, typeof value === 'number' ? Number(el.value) : el.value);
        if (['octave', 'mode'].includes(key)) drawRoll();
      };
    } else {
      const out = document.createElement('output');
      out.textContent = value + unit;
      caption.append(out);
      el = document.createElement('input');
      el.type = 'range';
      [el.min, el.max, el.step] = options;
      el.value = value;
      el.oninput = () => {
        change(key, el.valueAsNumber);
        out.textContent = el.value + unit;
      };
    }
    el.setAttribute('aria-label', title);
    label.append(el);
    parent.append(label);
  }
  function highlight(step) {
    active = step;
    for (const el of roll.querySelectorAll('[data-step]'))
      el.classList.toggle('aw-current', Number(el.dataset.step) === step);
  }
  function drawRoll() {
    const v = p.voices[voice];
    roll.replaceChildren();
    const cell = (tag, text) => {
      const el = document.createElement(tag);
      el.textContent = text;
      roll.append(el);
      return el;
    };
    cell('span', '');
    for (let i = 0; i < 8; i++) cell('small', i + 1).dataset.step = i;
    for (let n = 11; n >= 0; n--) {
      const note = pitchNames[n] + v.octave;
      cell('small', note);
      for (let i = 0; i < 8; i++) {
        const b = cell('button', '');
        b.dataset.step = i;
        b.setAttribute('aria-label', 'Step ' + (i + 1) + ', ' + note);
        b.setAttribute('aria-pressed', String(v.steps[i] === n));
        b.onclick = () => {
          v.steps[i] = v.steps[i] === n ? -1 : n;
          dirty();
          drawRoll();
        };
      }
    }
    highlight(active);
    q('.aw-sequence h3').textContent =
      'Eight-step piano roll · ' +
      (v.mode === 'Pattern' ? 'eighth notes' : 'plays in Pattern mode');
  }
  const board = q('.aw-board'),
    cards = new Map(),
    positions = {};
  let selected = 'osc0',
    pending = null;
  function redraw() {
    const paths = [];
    for (const [id, card] of cards) {
      const { x, y } = positions[id];
      card.style.left = x + 'px';
      card.style.top = y + 'px';
      card.classList.toggle('chosen', id === selected || id === pending);
      for (const [i, port] of blocks[id].ports.entries()) {
        const src = positions[graph.inputs[id + '.' + port]];
        if (!src) continue;
        const path = cablePath(
          src.x + 132,
          src.y + 34,
          x,
          y + (68 * (i + 1)) / (blocks[id].ports.length + 1),
        );
        paths.push(
          '<path class="' +
            (['pitch', 'cutoff'].includes(port) ? 'aw-cv' : 'aw-signal') +
            '" d="' +
            path +
            '"/>',
        );
      }
    }
    board.querySelector('svg').innerHTML = paths.join('');
  }
  function choose(id) {
    selected = id;
    pending = null;
    if (id !== 'output') voice = blocks[id].voice;
    inspector();
    redraw();
    drawRoll();
  }
  function connect(src, id, port) {
    if (src && !accepts(src, id, port)) {
      notice('Choose a compatible source for ' + portNames[port] + '.');
      return;
    }
    const dest = id + '.' + port;
    if (src) graph.inputs[dest] = src;
    else delete graph.inputs[dest];
    graphChanged();
    engine?.rewire();
    choose(id);
  }
  function inspector() {
    rack.replaceChildren();
    const spec = blocks[selected],
      s = module(spec.name);
    for (const [i, b] of [...tabs.children].entries())
      b.setAttribute('aria-pressed', String(i === voice));
    for (const port of spec.ports) {
      const label = document.createElement('label'),
        select = document.createElement('select');
      label.textContent = portNames[port];
      select.add(new Option('Disconnected', ''));
      for (const [id, source] of Object.entries(blocks))
        if (accepts(id, selected, port)) select.add(new Option(source.name, id));
      select.value = graph.inputs[selected + '.' + port] || '';
      select.onchange = () => connect(select.value, selected, port);
      label.append(select);
      s.append(label);
    }
    if (spec.type === 'osc') {
      control(s, 'Voice mode', 'mode', ['Drone', 'Pattern', 'Mute']);
      control(s, 'Waveform', 'wave', waves);
      control(
        s,
        'Octave',
        'octave',
        [1, 2, 3, 4, 5].map(n => [n, n]),
      );
      control(
        s,
        'Drone note',
        'note',
        pitchNames.map((n, i) => [i, n]),
      );
      control(s, 'Pitch depth', 'pitchDepth', [0, 100, 1], '%');
    } else if (spec.type === 'filter') {
      control(s, 'Cutoff', 'cutoff', [80, 8000, 1], ' Hz');
      control(s, 'Resonance', 'resonance', [0.1, 12, 0.1]);
      control(s, 'Cutoff depth', 'cutoffDepth', [0, 100, 1], '%');
    } else if (spec.type === 'lfo') {
      control(s, 'LFO wave', 'lfoWave', waves);
      control(s, 'LFO rate', 'rate', [0.05, 18, 0.01], ' Hz');
    } else if (spec.type === 'amp') {
      control(s, 'Attack', 'attack', [3, 600, 1], ' ms');
      control(s, 'Release', 'release', [5, 1000, 1], ' ms');
      control(s, 'Level', 'level', [0, 100, 1], '%');
    }
  }
  for (const [id, spec] of Object.entries(blocks)) {
    const card = document.createElement('div'),
      face = document.createElement('button');
    positions[id] = { ...(graph.positions[id] || { x: spec.x, y: spec.y }) };
    card.className = 'graph-node';
    face.className = 'node-face';
    face.textContent = spec.name;
    face.onclick = () => choose(id);
    card.append(face);
    cards.set(id, card);
    board.append(card);
    dragNode(face, board, positions[id], 132, 68, () => {
      graph.positions[id] = positions[id];
      graphChanged();
      redraw();
    });
    if (id !== 'output')
      socket(card, 'out', 50, spec.name + ' output', () => {
        pending = id;
        redraw();
        notice('Tap an input socket, or choose its source in the inspector.');
      });
    spec.ports.forEach((port, i) => {
      const y = (100 * (i + 1)) / (spec.ports.length + 1);
      const b = socket(card, 'in', y, spec.name + ' ' + portNames[port], () =>
        pending ? connect(pending, id, port) : choose(id),
      );
      b.dataset.label = portNames[port];
    });
  }
  board.onclick = e => {
    if (e.target === board) {
      pending = null;
      redraw();
    }
  };
  for (let i = 0; i < 2; i++) {
    const b = document.createElement('button');
    b.textContent = 'Voice ' + (i ? 'B' : 'A');
    b.onclick = () => choose('osc' + i);
    tabs.append(b);
  }
  choose(selected);
  function halt() {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    const old = ctx;
    ctx = null;
    if (engine && old) {
      engine.end(old.currentTime);
      setTimeout(() => old.close().catch(() => {}), 60);
    } else if (old) old.close().catch(() => {});
    engine = null;
    play.disabled = false;
    stop.disabled = true;
    highlight(-1);
    status.textContent = 'Stopped';
  }
  play.onclick = async () => {
    if (ctx) return;
    let current;
    try {
      current = new AudioContext();
      ctx = current;
      play.disabled = true;
      stop.disabled = false;
      status.textContent = 'Starting…';
      await current.resume();
      if (ctx !== current || closed) return;
      let next = current.currentTime + 0.045,
        index = 0;
      const queue = [];
      engine = synth(current, p, next);
      status.textContent = 'Playing';
      function schedule() {
        if (next < current.currentTime) next = current.currentTime + 0.012;
        while (next < current.currentTime + 0.12) {
          const length = stepTime(p.bpm);
          engine.step(index, next, length);
          queue.push([next, index]);
          index = (index + 1) % 8;
          next += length;
        }
      }
      function cursor() {
        while (queue.length && queue[0][0] <= current.currentTime) highlight(queue.shift()[1]);
        frame = requestAnimationFrame(cursor);
      }
      schedule();
      timer = setInterval(schedule, 25);
      cursor();
    } catch (e) {
      if (!closed && (!current || ctx === current)) {
        halt();
        notice('Could not start audio: ' + e.message);
      }
    }
  };
  stop.onclick = halt;
  const hidden = () => {
    if (document.hidden && ctx) halt();
  };
  document.addEventListener('visibilitychange', hidden);
  return {
    close() {
      closed = true;
      document.removeEventListener('visibilitychange', hidden);
      halt();
    },
    async exportFile() {
      try {
        const bytes = await bounce(JSON.parse(JSON.stringify(p)));
        if (closed) return;
        const a = document.createElement('a');
        a.download = doc.name + '.wav';
        a.href = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } catch (e) {
        notice('Could not render WAV: ' + e.message);
      }
    },
  };
}
