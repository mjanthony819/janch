// Page-side handle for the model worker.
import { MODEL } from './config.js';

let loading;

export function loadBrowserModel(onProgress = () => {}) {
  loading ??= start(onProgress).catch((err) => { loading = null; throw err; });
  return loading;
}

function start(onProgress) {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const waiting = new Map();
  let next = 1;
  return new Promise((resolve, reject) => {
    worker.onerror = (e) => { reject(new Error(e.message || 'The model could not start.')); };
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') onProgress(data);
      else if (data.type === 'ready') {
        resolve({
          name: `${MODEL.name} (${MODEL.dtype[data.device]}, ${data.device})`,
          device: data.device,
          generate: (prompt) => new Promise((ok, no) => {
            const id = next++;
            waiting.set(id, { ok, no });
            worker.postMessage({ type: 'generate', id, prompt });
          }),
        });
      } else if (data.id) {
        const w = waiting.get(data.id);
        waiting.delete(data.id);
        if (data.type === 'done') w?.ok(data.text); else w?.no(new Error(data.message));
      } else if (data.type === 'error') { worker.terminate(); reject(new Error(data.message)); }
    };
    worker.postMessage({ type: 'load' });
  });
}
