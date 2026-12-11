import type { Chord } from '../../src/music/notes';

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'C', 'F#', 'Bb', 'Am', 'G7', 'Em7' -> Chord. */
export function parseChord(name: string): Chord {
  const m = /^([A-G])([#b]?)(m7|m|7)?$/.exec(name);
  if (!m) throw new Error(`bad chord ${name}`);
  const root = (LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
  const quality = m[3] === 'm' ? 'min' : m[3] === 'm7' ? 'm7' : m[3] === '7' ? '7' : 'maj';
  return { root, quality };
}

export const chordOrNull = (name: string | null): Chord | null => (name === null ? null : parseChord(name));
