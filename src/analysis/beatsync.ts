import { PARAMS } from './params';
import type { BeatFrame } from './types';

/** Per-frame features; times are frame centres in seconds, chroma index 0 = C. */
export interface ChromaFrames { times: Float64Array; chroma: Float32Array[]; energy: Float32Array }

/** Fixed beat grid (every 0.5 s) used when no reliable beat is found. */
export function fallbackBeats(duration: number): number[] {
  const step = PARAMS.fallbackBeatSeconds;
  const out: number[] = [];
  for (let i = 0; i * step < duration; i++) out.push(i * step);
  return out;
}

/** Beat i spans [beatTimes[i], beatTimes[i+1]) (the last one up to duration); average the frames inside. */
export function beatSync(frames: ChromaFrames, beatTimes: number[], duration: number): BeatFrame[] {
  const nF = frames.times.length;
  let f = 0;
  return beatTimes.map((start, i) => {
    const end = i + 1 < beatTimes.length ? beatTimes[i + 1] : duration;
    while (f < nF && frames.times[f] < start) f++;
    const chroma = new Float32Array(12);
    let energy = 0;
    let count = 0;
    for (let k = f; k < nF && frames.times[k] < end; k++) {
      for (let c = 0; c < 12; c++) chroma[c] += frames.chroma[k][c];
      energy += frames.energy[k];
      count++;
    }
    if (count > 0) {
      for (let c = 0; c < 12; c++) chroma[c] /= count;
      energy /= count;
    } else if (nF > 0) {
      // no frame centre inside this beat: take the frame nearest to its middle
      const mid = (start + end) / 2;
      let best = Math.min(f, nF - 1);
      if (best > 0 && Math.abs(frames.times[best - 1] - mid) < Math.abs(frames.times[best] - mid)) best--;
      chroma.set(frames.chroma[best]);
      energy = frames.energy[best];
    }
    return { time: start, chroma, energy };
  });
}
