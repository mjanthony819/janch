// Runs the model in a worker so the page stays responsive.
import { MODEL, toMessages, settings } from './config.js';

let generator;

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      const { pipeline } = await import(`https://cdn.jsdelivr.net/npm/@huggingface/transformers@${MODEL.transformers}`);
      const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
      const device = adapter?.features.has('shader-f16') ? 'webgpu' : 'wasm';
      const files = new Map();
      generator = await pipeline('text-generation', MODEL.id, {
        device,
        dtype: MODEL.dtype[device],
        progress_callback: (p) => {
          if (p.status !== 'progress' || !p.total) return;
          files.set(p.file, [p.loaded, p.total]);
          const sum = [...files.values()].reduce((a, [l, t]) => [a[0] + l, a[1] + t], [0, 0]);
          self.postMessage({ type: 'progress', loaded: sum[0], total: sum[1] });
        },
      });
      self.postMessage({ type: 'ready', device });
    } else if (data.type === 'generate') {
      const out = await generator(toMessages(data.prompt), settings(data.prompt));
      self.postMessage({ type: 'done', id: data.id, text: out[0].generated_text.at(-1).content });
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: data.id, message: err.message });
  }
};
