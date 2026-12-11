import { describe, expect, test } from 'vitest';
import { STATES, scoreChroma, decodeChords } from '../../src/analysis/chords';
import { chordEquals } from '../../src/music/notes';
import type { BeatFrame } from '../../src/analysis/types';

function chroma(...pcs: number[]): Float32Array {
  const c = new Float32Array(12).fill(0.05);
  for (const p of pcs) c[p] = 1;
  return c;
}
function beat(ch: Float32Array, energy = 0.2): BeatFrame {
  return { time: 0, chroma: ch, energy };
}
function argmax(a: Float32Array): number {
  let b = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[b]) b = i;
  return b;
}

describe('chords', () => {
  test('states layout', () => {
    expect(STATES.length).toBe(49);
    expect(STATES[48]).toBeNull();
    expect(STATES[2 * 12 + 7]).toEqual({ root: 7, quality: '7' });
  });
  test('major triad', () => expect(STATES[argmax(scoreChroma(chroma(0, 4, 7)))]).toEqual({ root: 0, quality: 'maj' }));
  test('minor triad', () => expect(STATES[argmax(scoreChroma(chroma(9, 0, 4)))]).toEqual({ root: 9, quality: 'min' }));
  test('strong seventh wins', () => {
    const c = chroma(7, 11, 2, 5);
    expect(STATES[argmax(scoreChroma(c))]).toEqual({ root: 7, quality: '7' });
  });
  test('weak seventh stays triad', () => {
    const c = chroma(7, 11, 2);
    c[5] = 0.3;
    expect(STATES[argmax(scoreChroma(c))]).toEqual({ root: 7, quality: 'maj' });
  });
  test('zero chroma scores zero', () => {
    expect(Array.from(scoreChroma(new Float32Array(12))).every((s) => s === 0)).toBe(true);
  });
  test('viterbi smooths one-beat blip', () => {
    const seq = [...Array(4)]
      .map(() => beat(chroma(0, 4, 7)))
      .concat([beat(chroma(2, 5, 9))], [...Array(4)].map(() => beat(chroma(0, 4, 7))));
    expect(decodeChords(seq, null).every((b) => chordEquals(b.chord, { root: 0, quality: 'maj' }))).toBe(true);
  });
  test('silent beats are N', () => {
    const out = decodeChords([beat(chroma(0, 4, 7), 0.001), beat(chroma(0, 4, 7))], null);
    expect(out[0].chord).toBeNull();
    expect(out[0].uncertain).toBe(false);
  });
  test('ambiguous beat flagged uncertain', () => {
    const flat = new Float32Array(12).fill(0.5);
    expect(decodeChords([beat(flat)], null)[0].uncertain).toBe(true);
  });
  test('empty input', () => expect(decodeChords([], null)).toEqual([]));
});
