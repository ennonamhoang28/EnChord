import { parseChord } from './chordNames';

export const SR = 44100;
const MIDI_C4 = 60;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Sine plus 3 harmonics (amplitudes 1, 1/2, 1/3, 1/4), added into out[from, to). */
function addNote(out: Float32Array, midi: number, from: number, to: number, amp: number): void {
  const f = hz(midi);
  const fade = Math.min(441, (to - from) >> 2); // 10 ms ramps, no edge clicks
  for (let i = from; i < to && i < out.length; i++) {
    const t = (i - from) / SR;
    const env = Math.min(1, (i - from) / fade, (to - i) / fade);
    let v = 0;
    for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * f * h * t) / h;
    out[i] += amp * env * v;
  }
}

/** Short decaying noise burst. */
function addClick(out: Float32Array, at: number, amp: number): void {
  let seed = at + 1;
  for (let i = 0; i < 441 && at + i < out.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    out[at + i] += amp * Math.exp(-i / 60) * ((seed / 0x7fffffff) * 2 - 1);
  }
}

/** Triad (C4 octave) plus bass root (C3 octave) per chord, with a click on every beat. */
export function synthProgression(chords: string[], opts: { bpm: number; beatsPerChord: number }): Float32Array {
  const beat = Math.round((60 / opts.bpm) * SR);
  const perChord = beat * opts.beatsPerChord;
  const out = new Float32Array(perChord * chords.length);
  chords.forEach((name, k) => {
    const c = parseChord(name);
    const minor = c.quality === 'min' || c.quality === 'm7';
    const from = k * perChord;
    for (const iv of [0, minor ? 3 : 4, 7]) addNote(out, MIDI_C4 + ((c.root + iv) % 12), from, from + perChord, 0.08);
    addNote(out, MIDI_C4 - 12 + c.root, from, from + perChord, 0.1);
    for (let b = 0; b < opts.beatsPerChord; b++) addClick(out, from + b * beat, 0.5);
  });
  return out;
}

/** One sustained note (C4 octave) for `seconds`, no clicks. */
export function synthDrone(note: string, seconds: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * SR));
  addNote(out, MIDI_C4 + parseChord(note).root, 0, out.length, 0.2);
  return out;
}
