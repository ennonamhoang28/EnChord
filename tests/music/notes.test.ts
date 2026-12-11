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

test('major keys spell borrowed b3, b6, b7 flat', () => {
  expect(spellPc(3, G)).toBe('Eb');
  expect(spellPc(10, G)).toBe('Bb');
  expect(spellPc(6, G)).toBe('F#');
  expect(spellPc(5, G)).toBe('F');
  const D = { tonic: 2, mode: 'major' } as const;
  expect(spellPc(5, D)).toBe('F');
  expect(spellPc(0, D)).toBe('C');
  expect(spellPc(10, D)).toBe('Bb');
  const E = { tonic: 4, mode: 'major' } as const;
  expect(spellPc(7, E)).toBe('G');
  expect(spellPc(2, E)).toBe('D');
  expect(spellPc(0, E)).toBe('C');
  const A = { tonic: 9, mode: 'major' } as const;
  expect([0, 5, 7].map((p) => spellPc(p, A))).toEqual(['C', 'F', 'G']);
  expect(spellPc(1, A)).toBe('C#');
});

test('minor keys keep relative-major table; own tonics unaffected', () => {
  expect(spellPc(10, { tonic: 4, mode: 'minor' })).toBe('A#'); // E minor -> G major table
  for (let t = 0; t < 12; t++) {
    const k = { tonic: t, mode: 'major' } as const;
    expect(keyNameVi(k)).toMatch(/\(([A-G][#b]?)\)$/);
  }
  expect(keyNameVi({ tonic: 7, mode: 'major' })).toBe('Sol trưởng (G)');
  expect(keyNameVi({ tonic: 4, mode: 'major' })).toBe('Mi trưởng (E)');
  expect(keyNameVi({ tonic: 11, mode: 'major' })).toBe('Si trưởng (B)');
  expect(keyNameVi({ tonic: 3, mode: 'major' })).toBe('Mi giáng trưởng (Eb)');
  expect(keyNameVi({ tonic: 1, mode: 'minor' })).toBe('Đô thăng thứ (C#m)');
});
