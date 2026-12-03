export const blocks = {};
for (const [i, lane] of ['A', 'B'].entries()) {
  for (const [type, name, x, y, ports] of [
    ['osc', 'Oscillator', 24, 20, ['pitch']],
    ['lfo', 'LFO', 24, 108, []],
    ['filter', 'Low-pass filter', 224, 44, ['signal', 'cutoff']],
    ['amp', 'Amplifier', 422, 44, ['signal']],
  ])
    blocks[type + i] = { type, name: name + ' ' + lane, voice: i, x, y: y + 202 * i, ports };
}
blocks.output = { type: 'output', name: 'Output', x: 612, y: 151, ports: ['mixA', 'mixB'] };
export const portNames = {
  signal: 'Audio in',
  cutoff: 'Cutoff CV',
  pitch: 'Pitch CV',
  mixA: 'Input 1',
  mixB: 'Input 2',
};
export function accepts(source, target, port) {
  const from = blocks[source],
    to = blocks[target];
  if (!from || !to || !to.ports.includes(port)) return false;
  if (port === 'pitch') return from.type === 'lfo';
  if (port === 'cutoff') return ['osc', 'lfo'].includes(from.type);
  if (to.type === 'output') return from.type === 'amp';
  return from.type === 'osc' || (to.type === 'amp' && from.type === 'filter');
}
export function routing(patch) {
  if (patch.graph) return patch.graph;
  const graph = { inputs: {}, positions: {} };
  for (const [i, p] of patch.voices.entries()) {
    graph.inputs['filter' + i + '.signal'] = 'osc' + i;
    graph.inputs['amp' + i + '.signal'] = 'filter' + i;
    graph.inputs['output.mix' + (i ? 'B' : 'A')] = 'amp' + i;
    if (p.route === 'LFO → pitch') graph.inputs['osc' + i + '.pitch'] = 'lfo' + i;
    if (p.route === 'LFO → cutoff') graph.inputs['filter' + i + '.cutoff'] = 'lfo' + i;
    if (p.route === 'Other oscillator → cutoff')
      graph.inputs['filter' + i + '.cutoff'] = 'osc' + (1 - i);
  }
  return graph;
}
