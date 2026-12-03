import { routing } from './audio-graph.js';
// Both live playback and WAV rendering use the same patch and eight-step clock.
export const waves = ['sine', 'triangle', 'sawtooth', 'square'];
export const pitchNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const hz = midi => 440 * 2 ** ((midi - 69) / 12);
export const stepTime = bpm => 30 / bpm; // eighth notes
export function newPatch(sample = false) {
  const voice = () => ({
    mode: 'Pattern',
    wave: 'triangle',
    octave: 3,
    note: 0,
    level: 45,
    cutoff: 1600,
    resonance: 1,
    attack: 12,
    release: 90,
    lfoWave: 'sine',
    rate: 0.4,
    depth: 0,
    route: 'Off',
    steps: Array(8).fill(-1),
  });
  const a = voice(),
    b = voice();
  b.octave = 4;
  if (sample) {
    Object.assign(a, {
      mode: 'Drone',
      wave: 'sawtooth',
      octave: 2,
      cutoff: 580,
      resonance: 2,
      route: 'LFO → cutoff',
      rate: 0.19,
      depth: 70,
    });
    Object.assign(b, {
      steps: [0, -1, 7, 3, -1, 10, 7, -1],
      route: 'LFO → pitch',
      rate: 4.5,
      depth: 8,
    });
  }
  return { bpm: 92, voices: [a, b] };
}
export function synth(ctx, patch, start) {
  const master = ctx.createGain();
  master.gain.value = 0.28;
  master.connect(ctx.destination);
  const nodes = patch.voices.map(() => {
    const osc = ctx.createOscillator(),
      filter = ctx.createBiquadFilter(),
      gate = ctx.createGain(),
      volume = ctx.createGain();
    const lfo = ctx.createOscillator(),
      pitch = ctx.createGain(),
      cutoff = ctx.createGain();
    filter.type = 'lowpass';
    gate.gain.value = 0;
    gate.connect(volume);
    pitch.connect(osc.detune);
    cutoff.connect(filter.detune);
    return { osc, filter, gate, volume, lfo, pitch, cutoff, mode: null };
  });
  const sources = {},
    targets = {},
    wired = new Map();
  nodes.forEach((n, i) => {
    for (const [kind, out] of Object.entries({
      osc: n.osc,
      filter: n.filter,
      amp: n.volume,
      lfo: n.lfo,
    }))
      sources[kind + i] = out;
    targets['osc' + i + '.pitch'] = n.pitch;
    targets['filter' + i + '.cutoff'] = n.cutoff;
    targets['filter' + i + '.signal'] = n.filter;
    targets['amp' + i + '.signal'] = n.gate;
    const mix = ctx.createGain();
    mix.connect(master);
    targets['output.mix' + (i ? 'B' : 'A')] = mix;
  });
  function rewire() {
    const { inputs } = routing(patch);
    for (const [id, dest] of Object.entries(targets)) {
      const src = sources[inputs[id]],
        old = wired.get(id);
      if (src === old) continue;
      if (old) old.disconnect(dest);
      if (src) src.connect(dest);
      wired.set(id, src);
    }
  }
  rewire();
  function sync(i, time) {
    const p = patch.voices[i],
      n = nodes[i];
    n.osc.type = p.wave;
    n.lfo.type = p.lfoWave;
    n.lfo.frequency.setTargetAtTime(p.rate, time, 0.015);
    n.volume.gain.setTargetAtTime(p.level / 100, time, 0.015);
    n.filter.frequency.setTargetAtTime(p.cutoff, time, 0.015);
    n.filter.Q.setTargetAtTime(p.resonance, time, 0.015);
    n.pitch.gain.setTargetAtTime(p.pitchDepth ?? p.depth, time, 0.015);
    n.cutoff.gain.setTargetAtTime((p.cutoffDepth ?? p.depth) * 24, time, 0.015);
    if (n.mode !== p.mode) {
      n.mode = p.mode;
      n.gate.gain.cancelScheduledValues(time);
      n.gate.gain.setTargetAtTime(
        p.mode === 'Drone' ? 1 : 0,
        time,
        (p.mode === 'Drone' ? p.attack : p.release) / 3000,
      );
    }
    if (p.mode !== 'Pattern') {
      n.osc.frequency.cancelScheduledValues(time);
      n.osc.frequency.setTargetAtTime(hz((p.octave + 1) * 12 + p.note), time, 0.012);
    }
  }
  nodes.forEach((n, i) => {
    sync(i, start);
    n.osc.start(start);
    n.lfo.start(start);
  });
  function step(index, time, length) {
    nodes.forEach((n, i) => {
      const p = patch.voices[i],
        pitch = p.steps[index];
      if (p.mode !== 'Pattern' || pitch < 0) return;
      n.osc.frequency.setValueAtTime(hz((p.octave + 1) * 12 + pitch), time);
      const gain = n.gate.gain,
        attack = Math.min(length * 0.45, p.attack / 1000),
        release = Math.min(length * 0.5, p.release / 1000);
      gain.setValueAtTime(0, time);
      gain.linearRampToValueAtTime(1, time + attack);
      gain.setValueAtTime(1, time + length * 0.97 - release);
      gain.linearRampToValueAtTime(0, time + length * 0.97);
    });
  }
  function end(time) {
    master.gain.setValueAtTime(0.28, time);
    master.gain.linearRampToValueAtTime(0, time + 0.035);
    nodes.forEach(n => {
      n.osc.stop(time + 0.04);
      n.lfo.stop(time + 0.04);
    });
  }
  return { sync, rewire, step, end };
}
export function wav(samples, rate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2),
    v = new DataView(buffer);
  function tag(s, start) {
    for (let i = 0; i < s.length; i++) v.setUint8(start + i, s.charCodeAt(i));
  }
  tag('RIFF', 0);
  v.setUint32(4, buffer.byteLength - 8, true);
  tag('WAVEfmt ', 8);
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag('data', 36);
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) =>
    v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, s)) * 32767), true),
  );
  return buffer;
}
export async function bounce(patch) {
  const length = stepTime(patch.bpm),
    end = 16 * length,
    rate = 44100;
  const ctx = new OfflineAudioContext(1, Math.ceil((end + 0.04) * rate), rate),
    engine = synth(ctx, patch, 0);
  for (let i = 0; i < 16; i++) engine.step(i % 8, i * length, length);
  engine.end(end);
  const rendered = await ctx.startRendering();
  return wav(rendered.getChannelData(0), rate);
}
