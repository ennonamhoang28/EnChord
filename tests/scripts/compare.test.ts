import { describe, expect, test } from 'vitest';
import { chordSequence, compareSequences, parseChordSymbol, parseTruth } from '../../scripts/compare';
import type { Chord } from '../../src/music/notes';

const syms = (s: string): Chord[] => s.split(/\s+/).map((x) => parseChordSymbol(x)!);

describe('compareSequences', () => {
  test('identical up to transposition', () => {
    const r = compareSequences(syms('C G Am F'), syms('D A Bm G'));
    expect(r.bestShift).toBe(2); expect(r.jaccard).toBe(1); expect(r.sequenceSimilarity).toBe(1);
  });
  test('collapses repeats', () => expect(compareSequences(syms('C C G'), syms('C G')).sequenceSimilarity).toBe(1));
  test('partial match: one substitution out of four', () => {
    const r = compareSequences(syms('C G Am F'), syms('C G Am Dm'));
    expect(r.bestShift).toBe(0);
    expect(r.sequenceSimilarity).toBeCloseTo(0.75);
    expect(r.jaccard).toBeCloseTo(3 / 5);
  });
  test('quality matters: Em7 is not Em', () => expect(compareSequences(syms('Em7'), syms('Em')).jaccard).toBe(0));
  test('triads option reduces 7 -> maj and m7 -> min on both sides', () =>
    expect(compareSequences(syms('Em7 A7'), syms('Em A'), { triads: true }).jaccard).toBe(1));
  test('empty got gives zeros', () => expect(compareSequences(syms('C G'), [])).toEqual({ bestShift: 0, jaccard: 0, sequenceSimilarity: 0 }));
});

describe('parseChordSymbol', () => {
  test('parses out-of-vocabulary', () => expect(parseChordSymbol('Gsus4')).toEqual({ root: 7, quality: 'maj' }));
  test.each([
    ['Bb', { root: 10, quality: 'maj' }],
    ['A#m7', { root: 10, quality: 'm7' }],
    ['Am', { root: 9, quality: 'min' }],
    ['D7', { root: 2, quality: '7' }],
    ['Cmaj7', { root: 0, quality: 'maj' }],
    ['G/B', { root: 7, quality: 'maj' }],
    ['F#m7b5', { root: 6, quality: 'm7' }],
    ['Csus2', { root: 0, quality: 'maj' }],
    ['Ddim', { root: 2, quality: 'min' }],
    ['Eadd9', { root: 4, quality: 'maj' }],
    ['Abm/Eb', { root: 8, quality: 'min' }],
    ['A9', { root: 9, quality: '7' }],
  ])('%s', (s, c) => expect(parseChordSymbol(s)).toEqual(c));
  test('rejects non-chords', () => {
    expect(parseChordSymbol('H')).toBeNull();
    expect(parseChordSymbol('')).toBeNull();
  });
});

describe('parseTruth', () => {
  test('first line is the key, then "Section: chords" lines; # comments ignored', () => {
    const t = parseTruth('G  # capo 1\n# note\nVerse 1: G Em # then F#m\n\nChorus: Am D7\n');
    expect(t.key).toEqual({ tonic: 7, mode: 'major' });
    expect(t.sections).toEqual([
      { label: 'Verse 1', chords: syms('G Em') },
      { label: 'Chorus', chords: syms('Am D7') },
    ]);
  });
  test('minor key', () => expect(parseTruth('C#m\nA: E').key).toEqual({ tonic: 1, mode: 'minor' }));
});

describe('chordSequence', () => {
  test('flattens bar chords in order and drops N', () => {
    const C = { root: 0, quality: 'maj' as const };
    const G = { root: 7, quality: 'maj' as const };
    const r = {
      duration: 4, bpm: 120, meter: '4/4' as const, key: { tonic: 0, mode: 'major' as const },
      sections: [
        { label: 'A', bars: [{ start: 0, end: 2, chords: [{ chord: null, beat: 0, uncertain: false }, { chord: C, beat: 2, uncertain: false }] }] },
        { label: 'B', bars: [{ start: 2, end: 4, chords: [{ chord: G, beat: 0, uncertain: true }] }] },
      ],
    };
    expect(chordSequence(r)).toEqual([C, G]);
  });
});
