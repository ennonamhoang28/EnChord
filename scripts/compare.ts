// Compare a detected chord sequence with a ground-truth chord sheet (Task 7 evaluation).
import type { AnalysisResult } from '../src/analysis/types';
import type { Chord, Key, Quality } from '../src/music/notes';

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const mod12 = (n: number): number => ((n % 12) + 12) % 12;

/**
 * "Bb", "A#m7", "Am", "D7" -> Chord. Symbols outside the app's vocabulary fall back to the closest
 * one: slash bass dropped (G/B -> G), maj7/6/add9/sus -> major triad, dim -> minor,
 * m7b5 -> m7, 9/11/13 (dominant extensions) -> 7, m9/m11 -> m7. Returns null if not a chord.
 */
export function parseChordSymbol(s: string): Chord | null {
  const m = /^([A-G])([#b]?)([^/]*)(\/.*)?$/.exec(s.trim());
  if (!m) return null;
  const root = mod12(LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0));
  const ext = m[3];
  let quality: Quality;
  if (/^maj|^M/.test(ext)) quality = 'maj';
  else if (/^(m|min|dim)/.test(ext)) quality = /^(m|min)(7|9|11|13)/.test(ext) ? 'm7' : 'min';
  else if (/^(7|9|11|13)/.test(ext)) quality = '7';
  else quality = 'maj'; // '', sus2/sus4, add9, 6, 5, aug ...
  return { root, quality };
}

export interface CompareResult { bestShift: number; jaccard: number; sequenceSimilarity: number }

const triad = (c: Chord): Chord => ({ root: c.root, quality: c.quality === 'm7' ? 'min' : c.quality === '7' ? 'maj' : c.quality });
const id = (c: Chord): string => `${c.root}:${c.quality}`;

function collapse(xs: string[]): string[] {
  return xs.filter((x, i) => i === 0 || x !== xs[i - 1]);
}

function levenshtein(a: string[], b: string[]): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Tries all 12 transpositions of `truth` (a hopamchuan sheet may be in another key than the
 * recording, e.g. written for capo); bestShift = semitones added to truth to match `got`, chosen by
 * highest jaccard, then highest sequenceSimilarity, then smallest shift. Consecutive repeats are
 * collapsed. jaccard is over the sets of distinct chords; sequenceSimilarity = 1 - levenshtein /
 * max(len). `triads` compares at triad level (7 -> maj, m7 -> min) on both sides.
 */
export function compareSequences(truth: Chord[], got: Chord[], opts: { triads?: boolean } = {}): CompareResult {
  const norm = (c: Chord) => (opts.triads ? triad(c) : c);
  const g = collapse(got.map((c) => id(norm(c))));
  let best: CompareResult = { bestShift: 0, jaccard: 0, sequenceSimilarity: 0 };
  if (g.length === 0 || truth.length === 0) return best;
  const gSet = new Set(g);
  for (let shift = 0; shift < 12; shift++) {
    const t = collapse(truth.map((c) => id(norm({ root: mod12(c.root + shift), quality: c.quality }))));
    const tSet = new Set(t);
    const inter = [...tSet].filter((x) => gSet.has(x)).length;
    const jaccard = inter / new Set([...tSet, ...gSet]).size;
    const sequenceSimilarity = 1 - levenshtein(t, g) / Math.max(t.length, g.length);
    if (jaccard > best.jaccard || (jaccard === best.jaccard && sequenceSimilarity > best.sequenceSimilarity)) {
      best = { bestShift: shift, jaccard, sequenceSimilarity };
    }
  }
  return best;
}

export interface Truth { key: Key; sections: { label: string; chords: Chord[] }[] }

/**
 * Ground-truth file: first non-comment line is the key ("G", "C#m"), then one line per section:
 * "Label: chord chord ...". A '#' at line start or after a space starts a comment.
 */
export function parseTruth(text: string): Truth {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/(^|\s)#.*$/, '').trim()).filter((l) => l !== '');
  if (lines.length === 0) throw new Error('empty truth file');
  const k = parseChordSymbol(lines[0].split(/\s+/)[0]);
  if (!k) throw new Error(`bad key line: ${lines[0]}`);
  const key: Key = { tonic: k.root, mode: k.quality === 'min' || k.quality === 'm7' ? 'minor' : 'major' };
  const sections = lines.slice(1).map((l) => {
    const i = l.indexOf(':');
    if (i < 0) throw new Error(`bad section line: ${l}`);
    const chords = l.slice(i + 1).trim().split(/\s+/).filter(Boolean).map((s) => {
      const c = parseChordSymbol(s);
      if (!c) throw new Error(`bad chord ${s}`);
      return c;
    });
    return { label: l.slice(0, i).trim(), chords };
  });
  return { key, sections };
}

/** Chords of an analysis result in time order, N (no chord) removed. */
export function chordSequence(r: AnalysisResult): Chord[] {
  return r.sections.flatMap((s) => s.bars.flatMap((b) => b.chords.map((c) => c.chord))).filter((c): c is Chord => c !== null);
}
