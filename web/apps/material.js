import { showMaterial, materialCover } from '../material.js';
import { newGraph } from '../material-graph.js';
import { download } from './util.js';

export default {
  kind: 'Material',
  blurb: 'Tile texture generator',
  icon: 'material',
  accent: '#9b6fc4',
  history: 'snapshots',
  exportLabel: 'graph',
  sample: true,
  create(sample) {
    return { name: 'Untitled material', graph: newGraph(sample) };
  },
  mount(main, doc, ctx) {
    showMaterial(
      main,
      doc,
      (name, cells, tileSize, width, colours) => {
        const sheet = ctx.create('Pixel');
        Object.assign(sheet, {
          name: name + ' tiles',
          palette: colours,
          cells,
          tileSize,
          w: width,
          h: cells.length / width,
        });
        ctx.open('Pixel', sheet);
      },
      ctx.notice,
    );
    const json = () =>
      JSON.stringify({ kind: 'Material', name: doc.name, graph: doc.graph }, null, 2);
    return { export: () => download(doc.name + '.material.json', json(), 'application/json') };
  },
  imports: [
    {
      label: 'material graph',
      accept: '.json,application/json',
      test: /\.json$/i,
      async read(file) {
        const response = await fetch('/api/material/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: await file.text(),
        });
        if (!response.ok)
          throw Error('Could not open this material graph. Use a Fieldwork .material.json file.');
        const data = await response.json();
        return { name: data.name, graph: data.graph };
      },
    },
  ],
  cover: materialCover,
};
