import { barStarts, detectMeter, groupBars } from './bars';
import { beatSync, fallbackBeats } from './beatsync';
import { decodeChords } from './chords';
import { extractChromaFrames, extractKey, extractRhythm } from './essentiaFeatures';
import { PARAMS } from './params';
import { detectSections } from './sections';
import { AnalysisError, type AnalysisResult, type BeatFrame } from './types';

export type Stage = 'rhythm' | 'key' | 'chroma' | 'chords' | 'sections';

// overall progress fraction reported when each stage starts; measured in Node on 240 s of audio:
// rhythm 2.7 s, key 0.5 s, chroma 2.3 s, chords + sections < 0.03 s
const START: Record<Stage, number> = { rhythm: 0, key: 0.5, chroma: 0.6, chords: 0.98, sections: 0.99 };

/**
 * Synchronous, environment-agnostic analysis of mono PCM. `ess` is an existing
 * `new Essentia(EssentiaWASM)` instance (never created here). onProgress(stage, f) is called with
 * the overall fraction f in [0, 1] at the start of each stage, and once more as ('sections', 1).
 */
export function analyze(
  samples: Float32Array,
  sampleRate: number,
  ess: any, // eslint-disable-line @typescript-eslint/no-explicit-any
  onProgress?: (stage: Stage, fraction: number) => void,
): AnalysisResult {
  const duration = samples.length / sampleRate;
  if (duration < PARAMS.minDurationSeconds) throw new AnalysisError('too-short');
  const progress = (s: Stage) => onProgress?.(s, START[s]);

  progress('rhythm');
  const rhythm = extractRhythm(ess, samples, sampleRate);
  const beatless = rhythm.beats.length < PARAMS.minBeats || rhythm.onsetRate < PARAMS.minOnsetRate;
  const beatTimes = beatless ? fallbackBeats(duration) : rhythm.beats;
  const bpm = beatless ? null : Math.round(rhythm.bpm);

  progress('key');
  const key = extractKey(ess, samples, sampleRate);

  progress('chroma');
  const frames = extractChromaFrames(ess, samples, sampleRate);

  progress('chords');
  const beats = beatSync(frames, beatTimes, duration);
  const chords = decodeChords(beats, key);

  progress('sections');
  const { beatsPerBar, phase } = detectMeter(chords);
  const bars = groupBars(beatTimes, chords, beatsPerBar, phase, duration);
  const sections = detectSections(bars, barEnergies(beats, beatsPerBar, phase));
  onProgress?.('sections', 1);

  return { duration, bpm, meter: beatsPerBar === 3 ? '3/4' : '4/4', key, sections };
}

/** Mean beat energy per bar (same bar boundaries as groupBars). */
function barEnergies(beats: BeatFrame[], beatsPerBar: number, phase: number): number[] {
  const starts = barStarts(beats.length, beatsPerBar, phase);
  return starts.map((from, k) => {
    const to = k + 1 < starts.length ? starts[k + 1] : beats.length;
    let e = 0;
    for (let i = from; i < to; i++) e += beats[i].energy;
    return e / (to - from);
  });
}
