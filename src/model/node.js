// Local model for the command line and the evaluation. Needs `npm install`.
import { MODEL, toMessages, settings } from './config.js';

export async function loadNodeModel({ id = MODEL.id, dtype = MODEL.dtype.cpu } = {}) {
  let lib;
  try {
    lib = await import('@huggingface/transformers');
  } catch {
    throw new Error('The local model needs one package. Run "npm install" first, or leave out --model.');
  }
  if (process.env.READBACK_MODEL_CACHE) lib.env.cacheDir = process.env.READBACK_MODEL_CACHE;
  const generator = await lib.pipeline('text-generation', id, {
    dtype,
    device: 'cpu',
    session_options: { intraOpNumThreads: 4 }, // more threads were no faster when timed
  });
  return {
    name: `${id} (${dtype}, cpu)`,
    async generate(prompt) {
      const out = await generator(toMessages(prompt), settings(prompt));
      return out[0].generated_text.at(-1).content;
    },
  };
}
