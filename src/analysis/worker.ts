/// <reference lib="webworker" />
import { EssentiaWASM } from 'essentia.js/dist/essentia-wasm.es.js';
import Essentia from 'essentia.js/dist/essentia.js-core.es.js';
import { analyze } from './pipeline';
import { AnalysisError } from './types';

export type WorkerIn = { type: 'analyze'; samples: Float32Array };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let ess: unknown = null;

ctx.onmessage = (e: MessageEvent<WorkerIn>) => {
  if (e.data.type !== 'analyze') return;
  try {
    ess ??= new Essentia(EssentiaWASM); // lazy: created on first message
    const result = analyze(e.data.samples, 44100, ess, (stage, fraction) =>
      ctx.postMessage({ type: 'progress', stage, fraction }));
    ctx.postMessage({ type: 'done', result });
  } catch (err) {
    ctx.postMessage({ type: 'error', code: err instanceof AnalysisError ? err.code : 'failed' });
  }
};
