// The one optional model. Same weights in Node and in the browser.
export const MODEL = {
  id: 'onnx-community/Qwen2.5-0.5B-Instruct',
  name: 'Qwen2.5-0.5B-Instruct',
  license: 'Apache-2.0',
  transformers: '4.3.2',
  // Weights by device. Download sizes are the file sizes listed on Hugging Face.
  dtype: { webgpu: 'q4f16', wasm: 'q8', cpu: 'q8' },
  megabytes: { webgpu: 483, wasm: 512, cpu: 512 },
};

export const toMessages = ({ system, examples = [], user }) => [
  { role: 'system', content: system },
  ...examples.flatMap(([q, a]) => [{ role: 'user', content: q }, { role: 'assistant', content: a }]),
  { role: 'user', content: user },
];

// Greedy decoding: the same report gives the same draft every time.
export const settings = (p) => ({ max_new_tokens: p.maxTokens ?? 90, do_sample: false, repetition_penalty: 1.05 });
