import { chordEquals } from '../music/notes';
import type { Bar, BarChord, ChordBeat } from './types';

/**
 * For each beatsPerBar in {3,4} and phase < beatsPerBar:
 *   score = (chord changes landing on a downbeat / all changes) / (1 / beatsPerBar).
 * 3/4 wins only when its best score beats 1.3 x the best 4/4 score.
 */
export function detectMeter(chords: ChordBeat[]): { beatsPerBar: 3 | 4; phase: number } {
  const changes: number[] = [];
  for (let i = 1; i < chords.length; i++) if (!chordEquals(chords[i].chord, chords[i - 1].chord)) changes.push(i);
  if (changes.length === 0) return { beatsPerBar: 4, phase: 0 };

  const best = (bpb: 3 | 4) => {
    let phase = 0;
    let score = -1;
    for (let p = 0; p < bpb; p++) {
      const hits = changes.filter((i) => (i - p) % bpb === 0).length;
      const s = (hits / changes.length) * bpb;
      if (s > score) {
        score = s;
        phase = p;
      }
    }
    return { phase, score };
  };
  const four = best(4);
  const three = best(3);
  if (three.score > 1.3 * four.score) return { beatsPerBar: 3, phase: three.phase };
  return { beatsPerBar: 4, phase: four.phase };
}

/** Most frequent chord in beats[from, to); ties go to the earliest; uncertain if most beats are uncertain. */
function majority(chords: ChordBeat[], from: number, to: number, beat: number): BarChord {
  const counts: { chord: ChordBeat['chord']; n: number }[] = [];
  let unsure = 0;
  for (let i = from; i < to; i++) {
    const c = chords[i];
    if (c.uncertain) unsure++;
    const hit = counts.find((x) => chordEquals(x.chord, c.chord));
    if (hit) hit.n++;
    else counts.push({ chord: c.chord, n: 1 });
  }
  let top = counts[0];
  for (const x of counts) if (x.n > top.n) top = x;
  return { chord: top.chord, beat, uncertain: unsure * 2 > to - from };
}

/** First beat index of every bar for `n` beats: a pickup bar [0, phase) when phase > 0, then every beatsPerBar. */
export function barStarts(n: number, beatsPerBar: number, phase: number): number[] {
  const starts: number[] = [];
  if (phase > 0 && phase < n) starts.push(0);
  for (let i = phase % beatsPerBar; i < n; i += beatsPerBar) starts.push(i);
  if (starts.length === 0 && n > 0) starts.push(0);
  return starts;
}

/**
 * Beats before `phase` form a short pickup bar, then one bar per `beatsPerBar` beats.
 * Each bar keeps the majority chord of its first half (ceil(n/2) beats) and second half,
 * merged into one chord when both halves agree.
 */
export function groupBars(
  beatTimes: number[],
  chords: ChordBeat[],
  beatsPerBar: 3 | 4,
  phase: number,
  duration: number,
): Bar[] {
  const n = Math.min(beatTimes.length, chords.length);
  const starts = barStarts(n, beatsPerBar, phase);
  return starts.map((from, k) => {
    const to = k + 1 < starts.length ? starts[k + 1] : n;
    const len = to - from;
    const half = Math.ceil(len / 2);
    const first = majority(chords, from, from + half, 0);
    let barChords: BarChord[] = [first];
    if (len > half) {
      const second = majority(chords, from + half, to, half);
      if (chordEquals(first.chord, second.chord)) barChords = [{ ...first, uncertain: majority(chords, from, to, 0).uncertain }];
      else barChords = [first, second];
    }
    return {
      start: beatTimes[from],
      end: k + 1 < starts.length ? beatTimes[to] : duration,
      chords: barChords,
    };
  });
}
