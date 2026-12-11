import { expect, test } from 'vitest';
import { transposeChord, transposeKey } from '../../src/music/transpose';

test('transpose wraps', () => {
  expect(transposeChord({ root: 9, quality: 'min' }, 11)).toEqual({ root: 8, quality: 'min' });
  expect(transposeChord({ root: 0, quality: '7' }, -11)).toEqual({ root: 1, quality: '7' });
  expect(transposeChord(null, 3)).toBeNull();
  expect(transposeKey({ tonic: 5, mode: 'major' }, -7)).toEqual({ tonic: 10, mode: 'major' });
});
