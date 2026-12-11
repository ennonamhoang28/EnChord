import type { Chord, Key, Quality } from '../music/notes';
import type { BeatFrame, ChordBeat } from './types';
import { PARAMS } from './params';

const QUALITIES: Quality[] = ['maj', 'min', '7', 'm7'];
const N_CHORDS = 48;
const N_STATES = 49;

// index q*12 + root; index 48 = null (N)
export const STATES: (Chord | null)[] = [
  ...QUALITIES.flatMap((quality) => Array.from({ length: 12 }, (_, root) => ({ root, quality }))),
  null,
];

function template(chord: Chord): Float32Array {
  const t = new Float32Array(12);
  const minor = chord.quality === 'min' || chord.quality === 'm7';
  t[chord.root] = PARAMS.weightRoot;
  t[(chord.root + (minor ? 3 : 4)) % 12] = PARAMS.weightThird;
  t[(chord.root + 7) % 12] = PARAMS.weightFifth;
  if (chord.quality === '7' || chord.quality === 'm7') t[(chord.root + 10) % 12] = PARAMS.weightSeventh;
  return t;
}

/** Cosine similarity with each of the 48 chord templates (7 / m7 penalised). */
export function scoreChroma(chroma: Float32Array): Float32Array {
  const scores = new Float32Array(N_CHORDS);
  let norm = 0;
  for (let i = 0; i < 12; i++) norm += chroma[i] * chroma[i];
  norm = Math.sqrt(norm);
  if (norm === 0) return scores;
  for (let s = 0; s < N_CHORDS; s++) {
    const chord = STATES[s] as Chord;
    const t = template(chord);
    let dot = 0;
    let tn = 0;
    for (let i = 0; i < 12; i++) {
      dot += chroma[i] * t[i];
      tn += t[i] * t[i];
    }
    let score = dot / (norm * Math.sqrt(tn));
    if (chord.quality === '7' || chord.quality === 'm7') score -= PARAMS.seventhPenalty;
    scores[s] = score;
  }
  return scores;
}

function diatonicSet(key: Key): Set<number> {
  const t = key.mode === 'minor' ? (key.tonic + 3) % 12 : key.tonic;
  const idx = (q: Quality, off: number) => QUALITIES.indexOf(q) * 12 + ((t + off) % 12);
  return new Set([
    idx('maj', 0), idx('maj', 5), idx('maj', 7),
    idx('min', 2), idx('min', 4), idx('min', 9),
    idx('7', 7),
  ]);
}

export function decodeChords(beats: BeatFrame[], key: Key | null): ChordBeat[] {
  const T = beats.length;
  if (T === 0) return [];
  const diatonic = key ? diatonicSet(key) : null;
  const chordScores: Float32Array[] = [];
  const emis: Float64Array[] = [];

  for (const b of beats) {
    const sc = scoreChroma(b.chroma);
    const silent = b.energy < PARAMS.silenceEnergy;
    let nScore = 0;
    if (silent) {
      sc.fill(-1);
      nScore = 1;
    } else if (diatonic) {
      for (const s of diatonic) sc[s] += PARAMS.keyBonus;
    }
    const e = new Float64Array(N_STATES);
    for (let s = 0; s < N_CHORDS; s++) e[s] = PARAMS.emissionSharpness * sc[s];
    e[48] = PARAMS.emissionSharpness * nScore;
    chordScores.push(sc);
    emis.push(e);
  }

  const lSelf = Math.log(PARAMS.selfTransition);
  const lOther = Math.log((1 - PARAMS.selfTransition) / (N_STATES - 1));
  const back: Uint8Array[] = [];
  let prev = Float64Array.from(emis[0]); // uniform initial
  for (let t = 1; t < T; t++) {
    let best = 0;
    for (let s = 1; s < N_STATES; s++) if (prev[s] > prev[best]) best = s;
    const cur = new Float64Array(N_STATES);
    const bp = new Uint8Array(N_STATES);
    for (let s = 0; s < N_STATES; s++) {
      const stay = prev[s] + lSelf;
      const jump = prev[best] + lOther;
      if (stay >= jump || best === s) {
        cur[s] = stay + emis[t][s];
        bp[s] = s;
      } else {
        cur[s] = jump + emis[t][s];
        bp[s] = best;
      }
    }
    back.push(bp);
    prev = cur;
  }

  const path = new Array<number>(T);
  let last = 0;
  for (let s = 1; s < N_STATES; s++) if (prev[s] > prev[last]) last = s;
  path[T - 1] = last;
  for (let t = T - 1; t > 0; t--) path[t - 1] = back[t - 1][path[t]];

  return path.map((s, t) => {
    const chord = STATES[s];
    if (chord === null) return { chord: null, uncertain: false };
    const sc = chordScores[t];
    let b1 = -Infinity;
    let b2 = -Infinity;
    for (let i = 0; i < N_CHORDS; i++) {
      if (sc[i] > b1) {
        b2 = b1;
        b1 = sc[i];
      } else if (sc[i] > b2) b2 = sc[i];
    }
    return { chord, uncertain: b1 - b2 < PARAMS.uncertainMargin || b1 < PARAMS.uncertainMinScore };
  });
}
