import { chordEquals } from '../music/notes';
import type { Bar, Section } from './types';

const SIMILAR = 0.75; // fraction of bars whose first chord must match
const INTRO_ENERGY = 0.8; // intro must be quieter than this x median bar energy

interface Chunk { from: number; to: number } // bar indices [from, to)

const firstChord = (b: Bar) => b.chords[0]?.chord ?? null;

/** Fraction of positions (over the longer chunk) whose bars share the first chord. */
function overlap(bars: Bar[], a: Chunk, b: Chunk): number {
  const la = a.to - a.from;
  const lb = b.to - b.from;
  const len = Math.max(la, lb);
  if (len === 0) return 0;
  let same = 0;
  for (let i = 0; i < Math.min(la, lb); i++) if (chordEquals(firstChord(bars[a.from + i]), firstChord(bars[b.from + i]))) same++;
  return same / len;
}
const similar = (bars: Bar[], a: Chunk, b: Chunk) => overlap(bars, a, b) >= SIMILAR;

function chunksAt(n: number, P: number, o: number): Chunk[] {
  const out: Chunk[] = [];
  if (o > 0) out.push({ from: 0, to: o });
  for (let i = o; i < n; i += P) out.push({ from: i, to: Math.min(i + P, n) });
  return out;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Chunk the bars into P-bar phrases (P = 8, or 4 for songs under 16 bars), at the offset o < P
 * that gives the most similar chunk pairs; group chunks greedily; merge adjacent chunks of one
 * group into a section; then name: loudest repeated group = chorus, quiet unrepeated first chunk
 * = intro, unrepeated last chunk = outro, the rest numbered. A single group = one loop section.
 */
export function detectSections(bars: Bar[], barEnergy: number[]): Section[] {
  const n = bars.length;
  if (n === 0) return [];
  const P = n < 16 ? 4 : 8;

  let chunks = chunksAt(n, P, 0);
  // most similar pairs wins; ties go to the offset whose similar pairs match best, then smallest o
  let bestPairs = -1;
  let bestFit = -1;
  for (let o = 0; o < Math.min(P, n); o++) {
    const cs = chunksAt(n, P, o);
    let pairs = 0;
    let fit = 0;
    for (let i = 0; i < cs.length; i++)
      for (let j = i + 1; j < cs.length; j++) {
        const v = overlap(bars, cs[i], cs[j]);
        if (v >= SIMILAR) {
          pairs++;
          fit += v;
        }
      }
    if (pairs > bestPairs || (pairs === bestPairs && fit > bestFit + 1e-9)) {
      bestPairs = pairs;
      bestFit = fit;
      chunks = cs;
    }
  }

  // greedy grouping against each group's first chunk
  const leaders: Chunk[] = [];
  const groupOf = chunks.map((c) => {
    const g = leaders.findIndex((l) => similar(bars, l, c));
    if (g >= 0) return g;
    leaders.push(c);
    return leaders.length - 1;
  });

  if (leaders.length === 1) return [{ label: 'Vòng hợp âm', bars: bars.slice() }];

  // merge adjacent chunks of the same group
  const runs: { group: number; from: number; to: number }[] = [];
  chunks.forEach((c, i) => {
    const last = runs.at(-1);
    if (last && last.group === groupOf[i]) last.to = c.to;
    else runs.push({ group: groupOf[i], from: c.from, to: c.to });
  });

  // repetition is counted per chunk ("cụm"), adjacent or not
  const chunkCount = leaders.map((_, g) => groupOf.filter((x) => x === g).length);
  const energyOf = (from: number, to: number) => mean(barEnergy.slice(from, to));
  const groupEnergy = leaders.map((_, g) =>
    mean(runs.filter((r) => r.group === g).flatMap((r) => barEnergy.slice(r.from, r.to))),
  );

  // intro / outro: a one-chunk group at the very start (quiet) / very end
  const labels: string[] = new Array(runs.length);
  const firstRun = runs[0];
  const lastRun = runs[runs.length - 1];
  if (chunkCount[firstRun.group] === 1 && energyOf(firstRun.from, firstRun.to) < INTRO_ENERGY * median(barEnergy.slice(0, n)))
    labels[0] = 'Dạo đầu';
  if (runs.length > 1 && chunkCount[lastRun.group] === 1) labels[runs.length - 1] = 'Kết';

  // with intro/outro set aside, a single remaining group is the song's loop
  const rest = new Set(runs.filter((_, i) => !labels[i]).map((r) => r.group));
  if (rest.size === 1) runs.forEach((_, i) => (labels[i] ??= 'Vòng hợp âm'));

  let chorus = -1;
  for (let g = 0; g < leaders.length; g++)
    if (chunkCount[g] >= 2 && (chorus < 0 || groupEnergy[g] > groupEnergy[chorus])) chorus = g;

  const numbers = new Map<number, number>();
  runs.forEach((r, i) => {
    if (labels[i]) return;
    if (r.group === chorus) labels[i] = 'Điệp khúc';
    else {
      if (!numbers.has(r.group)) numbers.set(r.group, numbers.size + 1);
      labels[i] = `Đoạn ${numbers.get(r.group)}`;
    }
  });

  return runs.map((r, i) => ({ label: labels[i], bars: bars.slice(r.from, r.to) }));
}
