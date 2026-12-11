import { expect, test } from 'vitest';
import { suggestCapo, shapeCost } from '../../src/music/capo';
import { keySymbol, type Quality } from '../../src/music/notes';

test('shape costs', () => {
  expect(shapeCost({ root: 7, quality: 'maj' })).toBe(0);
  expect(shapeCost({ root: 11, quality: '7' })).toBe(0);
  expect(shapeCost({ root: 5, quality: 'maj' })).toBe(1);
  expect(shapeCost({ root: 10, quality: 'maj' })).toBe(2);
});

test('capo in flat key', () => {
  const chords = [[10, 'maj'], [3, 'maj'], [5, 'maj'], [7, 'min']].map(([r, q]) => ({ root: r as number, quality: q as Quality }));
  const [best] = suggestCapo(chords, { tonic: 10, mode: 'major' });
  expect(best.capo).toBe(3);
  expect(keySymbol(best.shapeKey)).toBe('G');
});

test('returns three options sorted by cost', () => {
  const opts = suggestCapo([{ root: 10, quality: 'maj' }], { tonic: 10, mode: 'major' });
  expect(opts).toHaveLength(3);
  expect(opts.map((o) => o.cost)).toEqual([...opts.map((o) => o.cost)].sort((a, b) => a - b));
});
