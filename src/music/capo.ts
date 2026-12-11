import type { Chord, Key } from './notes';
import { transposeChord, transposeKey } from './transpose';

export interface CapoOption {
  capo: number;
  shapeKey: Key;
  cost: number;
}

// Open-position difficulty: 0 easy, 1 medium, 2 barre.
const EASY = new Set([
  '0:maj', '7:maj', '2:maj', '9:maj', '4:maj',
  '9:min', '4:min', '2:min',
  '0:7', '7:7', '2:7', '9:7', '4:7', '11:7',
  '9:m7', '4:m7', '2:m7',
]);
const MEDIUM = new Set(['5:maj', '11:min', '11:m7']);

export function shapeCost(c: Chord): number {
  const id = `${c.root}:${c.quality}`;
  if (EASY.has(id)) return 0;
  if (MEDIUM.has(id)) return 1;
  return 2;
}

export function suggestCapo(chords: (Chord | null)[], key: Key): CapoOption[] {
  const present = chords.filter((c): c is Chord => c !== null);
  const options: CapoOption[] = [];
  for (let capo = 1; capo <= 7; capo++) {
    let sum = 0;
    for (const c of present) sum += shapeCost(transposeChord(c, -capo)!);
    const avg = present.length ? sum / present.length : 0;
    options.push({ capo, shapeKey: transposeKey(key, -capo), cost: avg + 0.01 * capo });
  }
  options.sort((a, b) => a.cost - b.cost || a.capo - b.capo);
  return options.slice(0, 3);
}
