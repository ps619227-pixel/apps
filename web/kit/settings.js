// Suite-wide settings, kept on this device. Apps read them here instead of
// keeping their own checkboxes, so one switch applies everywhere.

const defaults = { theme: 'dark', fingerDraws: false, textSize: 'normal' };
const listeners = new Set();

function read() {
  if (typeof localStorage === 'undefined') return { ...defaults }; // tests run outside a browser
  const theme = ['light', 'dark', 'cozy'].includes(localStorage.theme)
    ? localStorage.theme
    : defaults.theme;
  return {
    theme,
    fingerDraws: localStorage.fingerDraws === 'on',
    textSize: localStorage.textSize === 'large' ? 'large' : 'normal',
  };
}

export let settings = read();

export function set(changes) {
  if ('theme' in changes) localStorage.theme = changes.theme;
  if ('fingerDraws' in changes) localStorage.fingerDraws = changes.fingerDraws ? 'on' : 'off';
  if ('textSize' in changes) localStorage.textSize = changes.textSize;
  settings = read();
  apply();
  for (const listener of listeners) listener(settings);
}

/** Call when a setting changes; returns a function that stops listening. */
export function watch(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether a finger (not only a Pencil or mouse) draws on canvases. */
export const fingerDraws = () => settings.fingerDraws;

export function apply() {
  const body = document.body;
  body.classList.toggle('dark', settings.theme === 'dark');
  body.classList.toggle('cozy', settings.theme === 'cozy');
  body.classList.toggle('large-text', settings.textSize === 'large');
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = getComputedStyle(body).getPropertyValue('--header').trim() || '#272727';
}
