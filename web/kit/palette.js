// The shared palette picker: the built-in palettes plus every Palette file in
// the workspace. Choosing one maps existing colours to their nearest match,
// so a drawing keeps its look as closely as the new palette allows.
import { palettes } from '../material-colours.js';
import { colourMap } from '../palette.js';
import * as workspace from '../workspace.js';

export const DEFAULT = palettes['ENDESGA 32'];

/** [name, colours] pairs. Palettes with more than `max` colours are left out. */
export function paletteChoices(max = 256) {
  const choices = Object.entries(palettes).filter(([, list]) => list && list.length <= max);
  for (const item of workspace.docs.values())
    if (item.kind === 'Palette') {
      const list = item.slots.filter(Boolean);
      if (list.length && list.length <= max) choices.push([item.name, list]);
    }
  return choices;
}

/**
 * A labelled <select> of palettes. `onPick(next, indices)` receives the new
 * colours and, for each old colour index, the index of its nearest new colour.
 */
export function paletteMenu(current, onPick, { label = 'Palette', max = 256 } = {}) {
  const wrap = document.createElement('label'),
    menu = document.createElement('select');
  wrap.className = 'sheetlabel';
  wrap.textContent = label;
  wrap.append(menu);
  const choices = paletteChoices(max);
  choices.forEach(([name], i) => menu.add(new Option(name, i)));
  const match = choices.findIndex(([, list]) => list.join() === current.join());
  if (match < 0) menu.add(new Option('Current colours', 'current'));
  menu.value = match < 0 ? 'current' : String(match);
  menu.onchange = () => {
    const next = choices[Number(menu.value)]?.[1];
    if (next) onPick([...next], colourMap(current, next));
  };
  return wrap;
}
