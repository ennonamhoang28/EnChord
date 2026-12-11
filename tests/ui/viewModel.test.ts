import { describe, expect, test } from 'vitest';
import { buildDisplay, findBarAt, INITIAL_VIEW, setTranspose } from '../../src/ui/viewModel';
import { R } from './fixture';

describe('viewModel', () => {
  test('sounding chords by default', () => {
    const d = buildDisplay(R, INITIAL_VIEW);
    expect(d.headerLine).toBe('Tone Bb');
    expect(d.bars.map(b => b.labels.join(' '))).toEqual(['Bb', 'Eb', 'F', 'Gm', 'Eb', 'F Bb']);
    expect(d.bars[4].index).toBe(4);
    expect(d.bpmText).toBe('92 BPM');
  });
  test('capo shows shapes', () => {
    const d = buildDisplay(R, { transpose: 0, capo: 3, showSounding: false });
    expect(d.headerLine).toBe('Tone Bb · Capo 3 · bấm thế G');
    expect(d.bars.slice(0, 4).map(b => b.labels[0])).toEqual(['G', 'C', 'D', 'Em']);
  });
  test('showSounding with capo keeps real chords', () => {
    const d = buildDisplay(R, { transpose: 0, capo: 3, showSounding: true });
    expect(d.bars[0].labels).toEqual(['Bb']);
    expect(d.headerLine).toBe('Tone Bb · Capo 3 · bấm thế G');
  });
  test('transpose then spell in new key', () => {
    const d = buildDisplay(R, setTranspose(INITIAL_VIEW, 2));
    expect(d.keyName).toBe('Đô trưởng (C)');
    expect(d.originalKeyName).toBe('Si giáng trưởng (Bb)');
    expect(d.bars.slice(0, 4).map(b => b.labels[0])).toEqual(['C', 'F', 'G', 'Am']);
  });
  test('changing transpose clears capo and clamps', () => {
    expect(setTranspose({ transpose: 0, capo: 3, showSounding: false }, 1).capo).toBeNull();
    expect(setTranspose({ transpose: 0, capo: 3, showSounding: true }, 1)).toEqual(
      { transpose: 1, capo: null, showSounding: false });
    expect(setTranspose(INITIAL_VIEW, 20).transpose).toBe(11);
    expect(setTranspose(INITIAL_VIEW, -20).transpose).toBe(-11);
  });
  test('one continuous grid: rows of 4 bars with start times', () => {
    const d = buildDisplay(R, INITIAL_VIEW);
    expect(d.rows.map(r => r.time)).toEqual(['0:00', '0:08']);
    expect(d.rows.map(r => r.bars.map(b => b.index))).toEqual([[0, 1, 2, 3], [4, 5]]);
    expect(d).not.toHaveProperty('sections');
  });
  test('null bpm', () => {
    expect(buildDisplay({ ...R, bpm: null }, INITIAL_VIEW).bpmText).toBe('–');
  });
  test('findBarAt', () => {
    const d = buildDisplay(R, INITIAL_VIEW);
    expect(findBarAt(d, 0)).toBe(0);
    expect(findBarAt(d, 9.9)).toBe(4);
    expect(findBarAt(d, 999)).toBe(-1);
    expect(findBarAt(d, -1)).toBe(-1);
  });
});

import { formatTime, makeBarLocator, findBarStart } from '../../src/ui/viewModel';
describe('player helpers', () => {
  test('formatTime', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65.9)).toBe('1:05');
    expect(formatTime(NaN)).toBe('0:00');
  });
  test('locator matches findBarAt and findBarStart', () => {
    const d = buildDisplay(R, INITIAL_VIEW);
    const loc = makeBarLocator(d);
    const bars = d.bars;
    for (const b of bars) {
      expect(loc(b.start)).toBe(b.index);
      expect(findBarStart(d, b.index)).toBe(b.start);
    }
    expect(loc(-1)).toBe(-1);
    expect(loc(1e6)).toBe(-1);
  });
});
