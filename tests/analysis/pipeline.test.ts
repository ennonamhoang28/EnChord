import { createRequire } from 'node:module';
import { describe, expect, test } from 'vitest';
import { analyze, type Stage } from '../../src/analysis/pipeline';
import { beatSync, fallbackBeats } from '../../src/analysis/beatsync';
import { AnalysisError } from '../../src/analysis/types';
import { chordSymbol, keySymbol } from '../../src/music/notes';
import { synthDrone, synthProgression } from '../helpers/synth';

const { Essentia, EssentiaWASM } = createRequire(import.meta.url)('essentia.js');
const ess = new Essentia(EssentiaWASM);

describe('beatsync', () => {
  test('fallback grid every 0.5 s', () => expect(fallbackBeats(2.2)).toEqual([0, 0.5, 1, 1.5, 2]));
  test('averages chroma and energy of frames inside each beat', () => {
    const c = (v: number) => new Float32Array(12).fill(v);
    const frames = { times: Float64Array.from([0, 0.25, 0.5, 0.75]), chroma: [c(1), c(3), c(5), c(7)], energy: Float32Array.from([1, 3, 5, 7]) };
    const out = beatSync(frames, [0, 0.5], 1);
    expect(out.map((b) => [b.time, b.chroma[0], b.energy])).toEqual([
      [0, 2, 2],
      [0.5, 6, 6],
    ]);
  });
  test('beat with no frame inside takes the nearest frame', () => {
    const frames = { times: Float64Array.from([0, 1]), chroma: [new Float32Array(12).fill(1), new Float32Array(12).fill(9)], energy: Float32Array.from([1, 9]) };
    expect(beatSync(frames, [0.9, 0.95], 2)[0].energy).toBe(9);
  });
});

describe('analyze (real Essentia)', () => {
  test('synthetic C-G-Am-F at 120 BPM', () => {
    const audio = synthProgression(['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'], { bpm: 120, beatsPerChord: 4 });
    const stages: Stage[] = [];
    const r = analyze(audio, 44100, ess, (s) => stages.push(s));
    expect(Math.abs(r.bpm! - 120)).toBeLessThan(4);
    expect(Number.isInteger(r.bpm)).toBe(true);
    expect(keySymbol(r.key)).toBe('C');
    expect(r.meter).toBe('4/4');
    const bars = r.sections.flatMap((s) => s.bars).map((b) => chordSymbol(b.chords[0].chord, r.key));
    expect(bars.filter((x) => x !== '–').slice(0, 4)).toEqual(['C', 'G', 'Am', 'F']);
    expect(stages).toEqual(expect.arrayContaining(['rhythm', 'key', 'chroma', 'chords', 'sections']));
  }, 60_000);
  test('too short throws', () => expect(() => analyze(new Float32Array(44100 * 3), 44100, ess)).toThrow(AnalysisError));
  test('beatless fallback grid', () => {
    const r = analyze(synthDrone('C', 20), 44100, ess); // sustained note, no clicks
    expect(r.bpm).toBeNull();
    expect(r.sections.length).toBeGreaterThan(0);
    const bars = r.sections.flatMap((s) => s.bars);
    expect(bars[1].end - bars[1].start).toBeCloseTo(2, 5); // 4 beats of the 0.5 s grid
  }, 60_000);
});
