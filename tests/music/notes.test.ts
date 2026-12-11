import { expect, test } from 'vitest';
import { chordSymbol, keyNameVi, spellPc } from '../../src/music/notes';

const C = { tonic: 0, mode: 'major' } as const,
  F = { tonic: 5, mode: 'major' } as const,
  G = { tonic: 7, mode: 'major' } as const,
  Am = { tonic: 9, mode: 'minor' } as const;

test('flat keys spell flats', () => expect(spellPc(10, F)).toBe('Bb'));
test('sharp keys spell sharps', () => expect(spellPc(6, G)).toBe('F#'));
test('C major uses guitarist mix', () =>
  expect([1, 3, 6, 8, 10].map((p) => spellPc(p, C))).toEqual(['C#', 'Eb', 'F#', 'Ab', 'Bb']));
test('minor key follows relative major', () =>
  expect(spellPc(10, { tonic: 2, mode: 'minor' })).toBe('Bb'));
test('chord symbols', () => {
  expect(chordSymbol({ root: 9, quality: 'min' }, C)).toBe('Am');
  expect(chordSymbol({ root: 7, quality: '7' }, C)).toBe('G7');
  expect(chordSymbol({ root: 4, quality: 'm7' }, C)).toBe('Em7');
  expect(chordSymbol(null, C)).toBe('–');
});
test('vietnamese key names', () => {
  expect(keyNameVi(Am)).toBe('La thứ (Am)');
  expect(keyNameVi({ tonic: 10, mode: 'major' })).toBe('Si giáng trưởng (Bb)');
  expect(keyNameVi({ tonic: 6, mode: 'major' })).toBe('Fa thăng trưởng (F#)');
});
