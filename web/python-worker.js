import { loadPyodide } from './vendor/pyodide/pyodide.mjs';

self.onmessage = async ({ data: { source, input } }) => {
  let output = 0;
  const lines = input ? input.split(/\r?\n/) : [];
  function write(text) {
    if (output >= 24000) return;
    const part = (text + '\n').slice(0, 24000 - output);
    output += part.length;
    self.postMessage({ text: part + (output === 24000 ? '\n[Output limit reached]\n' : '') });
  }
  try {
    const py = await loadPyodide({
      stdout: write,
      stderr: write,
      stdin: () => (lines.length ? lines.shift() : undefined),
    });
    self.postMessage({ status: 'Running…' });
    // Compiling with a file name gives beginner-facing traceback line numbers.
    py.globals.set('_classroom_source', source);
    const error = py.runPython(`import traceback, linecache
linecache.cache["demo.py"] = (len(_classroom_source), None, _classroom_source.splitlines(True), "demo.py")
try:
    exec(compile(_classroom_source, "demo.py", "exec"), {"__name__": "__main__"})
except BaseException as exc:
    frames = exc.__traceback__.tb_next
    problem = "".join(traceback.format_list(traceback.extract_tb(frames)) + traceback.format_exception_only(type(exc), exc))
else:
    problem = ""
problem`);
    if (error) write(error.trimEnd());
    self.postMessage({ done: true, status: error ? 'Python error' : 'Finished' });
  } catch (e) {
    write(String(e.message || e));
    self.postMessage({ done: true, status: 'Could not run Python' });
  }
};
