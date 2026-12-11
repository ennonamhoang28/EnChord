import { describe, expect, test } from 'vitest';
import { detectSections } from '../../src/analysis/sections';
import type { Bar } from '../../src/analysis/types';
import { chordOrNull } from '../helpers/chordNames';

const barsOf = (names: (string | null)[]): Bar[] =>
  names.map((n, i) => ({ start: i * 2, end: i * 2 + 2, chords: [{ chord: chordOrNull(n), beat: 0, uncertain: false }] }));
const energy = (xs: number[]) => xs;

const A8 = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'F'];
const B8 = ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'];
const I4 = ['Am', 'Am', 'Dm', 'Dm'];
const O4 = ['Dm', 'G', 'C', 'C'];
const LOOP4 = ['Am', 'F', 'C', 'G'];
const lo8: number[] = Array(8).fill(0.2);
const hi8: number[] = Array(8).fill(0.5);
const lo4: number[] = Array(4).fill(0.1); // intro/outro are quieter than the verse

describe('detectSections', () => {
  test('verse/chorus labelling', () => {
    const s = detectSections(barsOf([...A8, ...B8, ...A8, ...B8]), energy([...lo8, ...hi8, ...lo8, ...hi8]));
    expect(s.map((x) => x.label)).toEqual(['Đoạn 1', 'Điệp khúc', 'Đoạn 1', 'Điệp khúc']);
    expect(s.map((x) => x.bars.length)).toEqual([8, 8, 8, 8]);
  });
  test('intro and outro', () => {
    const s = detectSections(
      barsOf([...I4, ...A8, ...B8, ...A8, ...B8, ...O4]),
      energy([...lo4, ...lo8, ...hi8, ...lo8, ...hi8, ...lo4]),
    );
    expect(s[0].label).toBe('Dạo đầu');
    expect(s.at(-1)!.label).toBe('Kết');
    expect(s.map((x) => x.label)).toEqual(['Dạo đầu', 'Đoạn 1', 'Điệp khúc', 'Đoạn 1', 'Điệp khúc', 'Kết']);
    expect(s[0].bars.length).toBe(4);
  });
  test('single loop song', () =>
    expect(detectSections(barsOf(Array(8).fill(LOOP4).flat()), energy(Array(32).fill(0.2))).map((x) => x.label)).toEqual([
      'Vòng hợp âm',
    ]));
  test('adjacent chunks of the same group merge into one section', () => {
    const s = detectSections(barsOf([...A8, ...A8, ...B8, ...A8, ...A8, ...B8]), energy([...lo8, ...lo8, ...hi8, ...lo8, ...lo8, ...hi8]));
    expect(s.map((x) => x.bars.length)).toEqual([16, 8, 16, 8]);
  });
  test('loud first chunk is not an intro', () => {
    const s = detectSections(barsOf([...I4, ...A8, ...B8, ...A8, ...B8]), energy([...hi8.slice(0, 4), ...lo8, ...hi8, ...lo8, ...hi8]));
    expect(s[0].label).not.toBe('Dạo đầu');
  });
  test('null first chords compare equal', () => {
    const s = detectSections(barsOf([...Array(8).fill(null), ...Array(8).fill(null)]), energy(Array(16).fill(0.2)));
    expect(s.map((x) => x.label)).toEqual(['Vòng hợp âm']);
  });
  test('every bar is kept exactly once', () => {
    const names = [...I4, ...A8, ...B8, ...A8, ...B8, ...O4];
    const s = detectSections(barsOf(names), energy(Array(names.length).fill(0.2)));
    expect(s.flatMap((x) => x.bars).map((b) => b.start)).toEqual(names.map((_, i) => i * 2));
  });
  test('quiet intro then a loop: the loop is not the ending', () => {
    const s = detectSections(barsOf([...I4, ...Array(8).fill(LOOP4).flat()]), energy([...lo4, ...Array(32).fill(0.2)]));
    expect(s.map((x) => x.label)).toEqual(['Dạo đầu', 'Vòng hợp âm']);
    expect(s.map((x) => x.bars.length)).toEqual([4, 32]);
  });
  test('leading N bars then a loop', () => {
    const s = detectSections(barsOf([...Array(4).fill(null), ...Array(8).fill(LOOP4).flat()]), energy([...Array(4).fill(0), ...Array(32).fill(0.2)]));
    expect(s[0].label).not.toBe('Vòng hợp âm');
    expect(s[0].bars.length).toBe(4);
    expect(s.at(-1)!.label).toBe('Vòng hợp âm');
    expect(s.map((x) => x.label)).not.toContain('Kết');
  });
  test('A A B B with louder B: last group is the chorus, not the ending', () => {
    const s = detectSections(barsOf([...A8, ...A8, ...B8, ...B8]), energy([...lo8, ...lo8, ...hi8, ...hi8]));
    expect(s.map((x) => x.label)).toEqual(['Đoạn 1', 'Điệp khúc']);
  });
  test('loop then a distinct one-chunk ending', () => {
    const s = detectSections(barsOf([...Array(8).fill(LOOP4).flat(), ...O4]), energy(Array(36).fill(0.2)));
    expect(s.map((x) => x.label)).toEqual(['Vòng hợp âm', 'Kết']);
  });
  test('empty', () => expect(detectSections([], [])).toEqual([]));
});
