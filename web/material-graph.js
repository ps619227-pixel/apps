import { field } from './material-fields.js';
import { palettes, rgb, nearest } from './material-colours.js';
import { palette } from './art.js';

export const catalog = await (await fetch(new URL('./nodes.json', import.meta.url))).json();
export function addNode(graph, type, x, y) {
  const spec = catalog[type],
    id = 1 + Math.max(0, ...graph.nodes.map(n => n.id));
  const node = { id, type, x, y, inputs: (spec.inputs || []).map(() => null), params: {} };
  for (const [key, [value]] of Object.entries(spec.params || {})) node.params[key] = value;
  graph.nodes.push(node);
  return node;
}
export function newGraph(sample = false) {
  const graph = { version: 2, palette: 'Full RGB', size: 32, nodes: [] };
  if (sample) {
    const stripes = addNode(graph, 'Stripes', 24, 24),
      noise = addNode(graph, 'Seeded noise', 24, 175);
    const mix = addNode(graph, 'Combine masks', 185, 90);
    mix.inputs = [stripes.id, noise.id];
    const colour = addNode(graph, 'Colour map', 346, 90);
    colour.inputs = [mix.id];
    for (const [type, y] of [
      ['Texture', 24],
      ['Variations', 175],
    ])
      addNode(graph, type, 507, y).inputs = [colour.id];
  }
  return graph;
}
export function compatible(graph, source, target) {
  if (!source || catalog[source.type].group === 'Outputs') return false;
  const seen = new Set(),
    pending = [source.id],
    byId = new Map(graph.nodes.map(n => [n.id, n]));
  while (pending.length) {
    const id = pending.pop();
    if (id === target.id) return false;
    if (!seen.has(id)) {
      seen.add(id);
      pending.push(...byId.get(id).inputs.filter(Number.isInteger));
    }
  }
  return true;
}
export function upgradeGraph(graph) {
  if (graph.version !== 1) return;
  for (const n of graph.nodes) {
    if (n.type === 'Colour map') {
      n.params.base = palette[n.params.base];
      n.params.detail = palette[n.params.detail];
    }
    if (catalog[n.type].group === 'Outputs') {
      const source = graph.nodes.find(other => other.id === n.inputs[0]);
      if (source && source.type !== 'Colour map') n.legacyTint = true;
    }
    for (const [key, [value]] of Object.entries(catalog[n.type].params || {}))
      n.params[key] ??= value;
  }
  graph.version = 2;
  graph.palette = 'Studio';
}

const mix = (a, b, t) => a + (b - a) * t;
function blend(a, b, mode) {
  switch (mode) {
    case 'Multiply':
      return a * b;
    case 'Screen':
      return 1 - (1 - a) * (1 - b);
    case 'Difference':
      return Math.abs(a - b);
    default:
      return b;
  }
}
// Each yielded node holds four tile-local variants in floating-point RGB.
// Reuse a buffer while its parameters and source buffer identities match.
export function* renderNodes(graph, cache) {
  const size = graph.size,
    width = 2 * size,
    count = width * width;
  const byId = new Map(graph.nodes.map(n => [n.id, n])),
    done = new Set();
  for (const id of cache.keys()) if (!byId.has(id)) cache.delete(id);
  const colours = palettes[graph.palette]?.map(rgb);
  function* run(n) {
    if (done.has(n.id)) return;
    for (const id of n.inputs) if (byId.has(id)) yield* run(byId.get(id));
    done.add(n.id);
    const sources = n.inputs.map(id => cache.get(id)),
      prior = cache.get(n.id);
    const output = catalog[n.type].group === 'Outputs',
      mapped = n.type === 'Colour map';
    const key = JSON.stringify([
      size,
      n.type,
      n.params,
      (output || mapped) && graph.palette,
      n.legacyTint,
    ]);
    if (prior?.key === key && sources.every((s, i) => prior.sources[i] === s)) return;
    const cells = new Float32Array(count * 3),
      [a, b] = sources.map(s => s?.cells),
      p = n.params;
    const start = rgb(p.start || p.base || (n.legacyTint ? palette[0] : '#000000'));
    const end = rgb(p.end || p.detail || (n.legacyTint ? palette[11] : '#ffffff'));
    const solid = p.colour && rgb(p.colour);
    for (let i = 0; i < count; i++) {
      const col = i % width,
        row = Math.floor(i / width),
        x = col % size,
        y = row % size,
        v = Math.floor(col / size) + 2 * Math.floor(row / size);
      const u = x + 2 * v,
        t = y + 2 * Math.floor(v / 2),
        j = i * 3;
      let grey = 0,
        src = j;
      switch (n.type) {
        case 'Stripes':
          grey = x % (p.width + p.gap) < p.width;
          break;
        case 'Brick':
          grey = t % 4 === 0 || (u + 4 * Math.floor(t / 4)) % 8 === 0;
          break;
        case 'Weave':
          grey = u % 4 < 2 !== t % 4 < 2;
          break;
        case 'Checker':
          grey = Math.floor(u / p.check) % 2 !== Math.floor(t / p.check) % 2;
          break;
        case 'Gradient':
          grey = x / (size - 1);
          break;
        case 'Seeded noise': {
          let h = Math.imul(p.seed + v * 7919, 0x45d9f3b) ^ Math.imul(x + size * y + 1, 0x27d4eb2d);
          h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
          grey = ((h ^ (h >>> 13)) >>> 0) % 100 < p.amount;
          break;
        }
        case 'Perlin':
        case 'Voronoi':
          grey = field(n.type, x, y, size, p.frequency, p.seed + v);
          break;
        case 'Rotate': {
          let sx = x,
            sy = y;
          for (let turn = 0; turn < p.turns; turn++) [sx, sy] = [sy, size - 1 - sx];
          src = 3 * ((row - y + sy) * width + col - x + sx);
          break;
        }
      }
      if (mapped && a) grey = 0.2126 * a[j] + 0.7152 * a[j + 1] + 0.0722 * a[j + 2];
      for (let ch = 0; ch < 3; ch++) {
        const av = a?.[src + ch] ?? 0,
          bv = b?.[j + ch] ?? 0;
        let value = grey;
        if (n.type === 'Solid colour') value = solid[ch];
        else if (n.type === 'Gradient' || mapped) value = mix(start[ch], end[ch], grey);
        else if (n.type === 'Blend') value = mix(av, blend(av, bv, p.mode), p.weight / 100);
        else if (n.type === 'Invert') value = 1 - av;
        else if (n.type === 'Combine masks') value = av + bv - 2 * av * bv;
        else if (output || n.type === 'Rotate')
          value = n.legacyTint ? mix(start[ch], end[ch], av) : av;
        cells[j + ch] = value;
      }
      if (colours && (output || mapped))
        cells.set(colours[nearest(cells[j], cells[j + 1], cells[j + 2], colours)], j);
    }
    const result = { key, sources, cells, connected: sources.every(s => s?.connected) };
    cache.set(n.id, result);
    yield n;
  }
  for (const n of graph.nodes) yield* run(n);
}
