import { describe, expect, test } from 'vitest';
import { detectMeter, groupBars } from '../../src/analysis/bars';
import type { ChordBeat } from '../../src/analysis/types';
import { chordOrNull, parseChord } from '../helpers/chordNames';

const CYCLE = ['C', 'G', 'Am', 'F'];
const times = (n: number) => Array.from({ length: n }, (_, i) => i * 0.5);
const beatsOf = (names: (string | null)[], uncertain: boolean[] = []): ChordBeat[] =>
  names.map((n, i) => ({ chord: chordOrNull(n), uncertain: uncertain[i] ?? false }));

/** Chords changing every `n` beats over `bars` cycles, preceded by `offset` pickup beats (chord F). */
function seqChangingEvery(n: number, opts: { offset?: number; bars?: number } = {}): ChordBeat[] {
  const names: string[] = Array(opts.offset ?? 0).fill('F');
  for (let b = 0; b < (opts.bars ?? 12); b++) for (let i = 0; i < n; i++) names.push(CYCLE[b % 4]);
  return beatsOf(names);
}

describe('detectMeter', () => {
  test('detects 4/4 with pickup phase', () => {
    expect(detectMeter(seqChangingEvery(4, { offset: 1 }))).toEqual({ beatsPerBar: 4, phase: 1 });
  });
  test('detects 3/4', () => expect(detectMeter(seqChangingEvery(3)).beatsPerBar).toBe(3));
  test('plain 4/4', () => expect(detectMeter(seqChangingEvery(4))).toEqual({ beatsPerBar: 4, phase: 0 }));
  test('half-bar changes stay 4/4', () => expect(detectMeter(seqChangingEvery(2)).beatsPerBar).toBe(4));
  test('no changes defaults to 4/4 phase 0', () =>
    expect(detectMeter(beatsOf(Array(16).fill('C')))).toEqual({ beatsPerBar: 4, phase: 0 }));
  test('empty input', () => expect(detectMeter([])).toEqual({ beatsPerBar: 4, phase: 0 }));
});

describe('groupBars', () => {
  test('bar with half-half chords keeps two', () => {
    const bars = groupBars(times(8), beatsOf(['C', 'C', 'G', 'G', 'Am', 'Am', 'Am', 'Am']), 4, 0, 4);
    expect(bars.map((b) => b.chords.length)).toEqual([2, 1]);
    expect(bars[0].chords).toEqual([
      { chord: parseChord('C'), beat: 0, uncertain: false },
      { chord: parseChord('G'), beat: 2, uncertain: false },
    ]);
    expect(bars[1].chords[0]).toEqual({ chord: parseChord('Am'), beat: 0, uncertain: false });
  });
  test('leading silence yields N bars', () => {
    const bars = groupBars(times(8), beatsOf([null, null, null, null, 'C', 'C', 'C', 'C']), 4, 0, 4);
    expect(bars[0].chords[0].chord).toBeNull();
    expect(bars[1].chords[0].chord).toEqual(parseChord('C'));
  });
  test('bar boundaries and pickup bar', () => {
    const bars = groupBars(times(9), beatsOf(Array(9).fill('C')), 4, 1, 5);
    expect(bars.map((b) => [b.start, b.end])).toEqual([
      [0, 0.5],
      [0.5, 2.5],
      [2.5, 5],
    ]);
  });
  test('trailing partial bar ends at duration', () => {
    const bars = groupBars(times(6), beatsOf(Array(6).fill('C')), 4, 0, 3.2);
    expect(bars.map((b) => [b.start, b.end])).toEqual([
      [0, 2],
      [2, 3.2],
    ]);
  });
  test('majority per half', () => {
    const bars = groupBars(times(4), beatsOf(['C', 'G', 'G', 'G']), 4, 0, 2);
    // first half C,G tie -> earliest (C); second half G
    expect(bars[0].chords.map((c) => c.chord)).toEqual([parseChord('C'), parseChord('G')]);
  });
  test('3/4 halves: first half is ceil(n/2) beats', () => {
    const bars = groupBars(times(3), beatsOf(['C', 'C', 'G']), 3, 0, 1.5);
    expect(bars[0].chords.map((c) => c.beat)).toEqual([0, 2]);
  });
  test('uncertain when most beats of the half are uncertain', () => {
    const bars = groupBars(times(4), beatsOf(['C', 'C', 'G', 'G'], [true, true, false, true]), 4, 0, 2);
    expect(bars[0].chords.map((c) => c.uncertain)).toEqual([true, false]);
  });
  test('empty input', () => expect(groupBars([], [], 4, 0, 10)).toEqual([]));
});
