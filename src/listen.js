// Turns speech into words with Whisper, off to the side so the game never waits for it. The model is in vendor/whisper; the library that runs it comes from a public mirror, always this exact version. What you say never leaves the device.
const LIB = '@huggingface/transformers@4.4.0/dist/transformers.min.js'; let lib = null, why = null; const early = []; onmessage = e => early.push(e);          // said while the library was still on its way
for (const from of ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/']) { try { lib = await import(from + LIB); break; } catch (e) { why = e; } }
if (!lib) { postMessage({ fail: 'the library did not load: ' + (why?.message || why) }); throw why; }
const { pipeline, env } = lib;
const home = new URL('../vendor/whisper/', import.meta.url).href;
env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = new URL(home).pathname; env.backends.onnx.wasm.wasmPaths = { mjs: home + 'ort-wasm-simd-threaded.asyncify.mjs', wasm: home + 'ort-wasm-simd-threaded.asyncify.wasm' }; env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency >> 1 || 1) : 1;
const got = new Map(), SIZE = 77e6, SHORT = 400; let hear = null, last = -1;
const up = pipeline('automatic-speech-recognition', 'model', { dtype: 'q8', device: 'wasm', progress_callback: p => { if (p.loaded) { got.set(p.file, p.loaded); const n = Math.min(99, Math.round([...got.values()].reduce((a, b) => a + b, 0) / SIZE * 100)); if (n !== last) postMessage({ part: last = n }); } } })
  .then(async p => { hear = p; await words(new Float32Array(16000)); postMessage({ part: 100, ready: true }); }).catch(e => postMessage({ fail: String(e?.message || e) }));
// Only as much sound as was said goes in, not the 30 seconds Whisper is used to (tools/shorten_ears.py)
async function words(sound) { const { input_features: f } = await hear.processor(sound), n = Math.min(3000, Math.max(SHORT, Math.ceil(sound.length / 160) + 60) >> 1 << 1), out = await hear.model.generate({ input_features: f.slice(null, null, [0, n]), max_new_tokens: Math.min(48, 7 + Math.ceil(sound.length / 16000 * 4.5)) }); return hear.tokenizer.batch_decode(out, { skip_special_tokens: true })[0].trim(); }
let line = Promise.resolve();
const take = ({ data: { n, sound } }) => { line = line.then(async () => { await up; if (!hear) return postMessage({ n, text: '' }); try { postMessage({ n, text: await words(sound) }); } catch (e) { postMessage({ n, text: '' }); } }); };
onmessage = take; early.forEach(take);
