// Thin wrappers over an essentia.js instance (`new Essentia(EssentiaWASM)`), usable in a Worker
// (ES build) or in Node (UMD build). Every WASM vector is .delete()d after use.
import type { Key } from '../music/notes';
import type { ChromaFrames } from './beatsync';
import { PARAMS } from './params';

// essentia.js ships no usable module typings for its instance; keep it opaque.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ess = any;

const ESSENTIA_RATE = 44100; // RhythmExtractor2013 / OnsetRate have no sampleRate parameter

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function free(...vs: any[]): void {
  for (const v of vs) if (v && typeof v.delete === 'function') v.delete();
}

/**
 * Beat ticks (s) and BPM via RhythmExtractor2013, plus the onset rate (onsets/s, Essentia
 * OnsetRate) used to detect beatless audio. Rhythm algorithms assume 44.1 kHz, so results are
 * rescaled when `sampleRate` differs (the brief's 2-arg call keeps working: default 44.1 kHz).
 */
export function extractRhythm(
  ess: Ess,
  samples: Float32Array,
  sampleRate = ESSENTIA_RATE,
): { bpm: number; beats: number[]; onsetRate: number } {
  const v = ess.arrayToVector(samples);
  try {
    const r = ess.RhythmExtractor2013(v, PARAMS.rhythmMaxTempo, PARAMS.rhythmMethod, PARAMS.rhythmMinTempo);
    const scale = ESSENTIA_RATE / sampleRate;
    const beats = Array.from(ess.vectorToArray(r.ticks) as Float32Array, (t) => t * scale);
    const bpm = r.bpm / scale;
    free(r.ticks, r.estimates, r.bpmIntervals);
    const o = ess.OnsetRate(v);
    const onsetRate = o.onsetRate / scale;
    free(o.onsets);
    return { bpm, beats, onsetRate };
  } finally {
    free(v);
  }
}

const PC: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

/** Global key via KeyExtractor (Essentia defaults except profileType = PARAMS.keyProfile). */
export function extractKey(ess: Ess, samples: Float32Array, sampleRate = ESSENTIA_RATE): Key {
  const v = ess.arrayToVector(samples);
  try {
    const k = ess.KeyExtractor(v, true, 4096, 4096, 12, 3500, 60, 25, 0.2, PARAMS.keyProfile, sampleRate);
    return { tonic: PC[k.key] ?? 0, mode: k.scale === 'minor' ? 'minor' : 'major' };
  } finally {
    free(v);
  }
}

/**
 * Per-frame chroma (HPCP rotated so index 0 = C) and frame RMS.
 * Frames follow FrameGenerator's layout (frame k centred on k*hop, zero-padded at the edges) but
 * are cut in JS one at a time: FrameGenerator would materialise every frame in the WASM heap at
 * once (~2x the signal, ~320 MB for a 15-min song), too much for an iPhone.
 */
export function extractChromaFrames(ess: Ess, samples: Float32Array, sampleRate: number): ChromaFrames {
  const N = PARAMS.frameSize;
  const hop = PARAMS.hopSize;
  const count = Math.max(1, Math.ceil(samples.length / hop));
  const times = new Float64Array(count);
  const energy = new Float32Array(count);
  const chroma: Float32Array[] = [];
  const buf = new Float32Array(N);

  for (let k = 0; k < count; k++) {
    const centre = k * hop;
    const from = centre - N / 2;
    buf.fill(0);
    const s0 = Math.max(0, from);
    const s1 = Math.min(samples.length, from + N);
    if (s1 > s0) buf.set(samples.subarray(s0, s1), s0 - from);
    let sq = 0;
    for (let i = 0; i < N; i++) sq += buf[i] * buf[i];
    times[k] = centre / sampleRate;
    energy[k] = Math.sqrt(sq / N);

    const frame = ess.arrayToVector(buf);
    const w = ess.Windowing(frame, true, N, PARAMS.windowType);
    const sp = ess.Spectrum(w.frame, N);
    const pk = ess.SpectralPeaks(sp.spectrum, 0, PARAMS.peaksMaxHz, PARAMS.peaksMax, PARAMS.peaksMinHz, 'magnitude', sampleRate);
    const h = ess.HPCP(
      pk.frequencies, pk.magnitudes, true, 500, 0, PARAMS.peaksMaxHz, false, PARAMS.peaksMinHz, false,
      PARAMS.hpcpNormalized, PARAMS.hpcpReferenceHz, sampleRate, PARAMS.hpcpSize,
    );
    const hpcp = ess.vectorToArray(h.hpcp) as Float32Array;
    free(frame, w.frame, sp.spectrum, pk.frequencies, pk.magnitudes, h.hpcp);

    const c = new Float32Array(12);
    for (let i = 0; i < 12; i++) c[i] = hpcp[(i + 3) % 12] ?? 0; // HPCP bin 0 = A -> rotate to C
    chroma.push(c);
  }
  return { times, chroma, energy };
}
