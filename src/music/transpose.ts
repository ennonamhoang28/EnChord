import type { Chord, Key } from './notes';

const mod12 = (n: number): number => ((n % 12) + 12) % 12;

export function transposeChord(c: Chord | null, semitones: number): Chord | null {
  if (!c) return null;
  return { root: mod12(c.root + semitones), quality: c.quality };
}

export function transposeKey(k: Key, semitones: number): Key {
  return { tonic: mod12(k.tonic + semitones), mode: k.mode };
}
