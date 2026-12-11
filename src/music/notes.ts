export type PitchClass = number; // 0..11, 0 = C
export type Quality = 'maj' | 'min' | '7' | 'm7';
export interface Chord {
  root: PitchClass;
  quality: Quality;
}
export interface Key {
  tonic: PitchClass;
  mode: 'major' | 'minor';
}

const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NEUTRAL = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const SHARP_MAJORS = new Set([7, 2, 9, 4, 11, 6]);
const FLAT_MAJORS = new Set([5, 10, 3, 8, 1]);

const SUFFIX: Record<Quality, string> = { maj: '', min: 'm', '7': '7', m7: 'm7' };

const VI_LETTER: Record<string, string> = {
  C: 'Đô',
  D: 'Rê',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si',
};

const mod12 = (n: number): number => ((n % 12) + 12) % 12;

function table(key: Key): string[] {
  const major = key.mode === 'minor' ? mod12(key.tonic + 3) : mod12(key.tonic);
  if (SHARP_MAJORS.has(major)) return SHARP;
  if (FLAT_MAJORS.has(major)) return FLAT;
  return NEUTRAL;
}

// Borrowed scale degrees b3, b6, b7 (bIII, bVI, bVII) above a major tonic read as flats
// (G major: Bb, Eb, F — not A#, D#), whatever the key's own table says.
const FLAT_DEGREES = new Set([3, 8, 10]);

export function spellPc(pc: PitchClass, key: Key): string {
  const p = mod12(pc);
  if (key.mode === 'major' && FLAT_DEGREES.has(mod12(p - key.tonic))) return FLAT[p];
  return table(key)[p];
}

export function chordSymbol(chord: Chord | null, key: Key): string {
  if (!chord) return '–';
  return spellPc(chord.root, key) + SUFFIX[chord.quality];
}

export function keySymbol(key: Key): string {
  return spellPc(key.tonic, key) + (key.mode === 'minor' ? 'm' : '');
}

export function keyNameVi(key: Key): string {
  const name = spellPc(key.tonic, key);
  const accidental = name.slice(1) === '#' ? ' thăng' : name.slice(1) === 'b' ? ' giáng' : '';
  const mode = key.mode === 'minor' ? 'thứ' : 'trưởng';
  return `${VI_LETTER[name[0]]}${accidental} ${mode} (${keySymbol(key)})`;
}

export function chordEquals(a: Chord | null, b: Chord | null): boolean {
  if (a === null || b === null) return a === b;
  return a.root === b.root && a.quality === b.quality;
}
