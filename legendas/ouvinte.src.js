/* Escuta a fala no próprio aparelho (Whisper, em processo separado). Recebe som em 16 kHz mono e devolve o texto. */
import { pipeline, env } from '@huggingface/transformers';
const base = new URL('ouvir/', self.location.href).href;
env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = new URL(base).pathname; env.useBrowserCache = false; env.useWasmCache = false;
env.backends.onnx.wasm.numThreads = 1; env.backends.onnx.wasm.proxy = false;
env.backends.onnx.wasm.wasmPaths = { mjs: base + 'ort.js', wasm: base + 'ort.wasm' };
let ouvido;
self.onmessage = async ({ data: { id, som } }) => {
  try {
    ouvido ??= pipeline('automatic-speech-recognition', 'modelo', { device: 'wasm', dtype: 'q8', progress_callback: p => p.status === 'progress' && self.postMessage({ baixou: p.loaded, arquivo: p.file }) });
    const o = await ouvido, partes = [];
    for (let i = 0; i < som.length; i += 16000 * 29) {
      const s = som.subarray(i, i + 16000 * 29); if (s.length < 8000) break;
      partes.push((await o(s, { language: 'portuguese', task: 'transcribe', max_new_tokens: 200, no_repeat_ngram_size: 4 })).text.trim());
    }
    self.postMessage({ id, texto: partes.join(' ').trim() });
  } catch (e) { self.postMessage({ id, erro: String(e && e.message || e) }); }
};
