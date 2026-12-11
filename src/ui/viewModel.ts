import type { AnalysisResult, Meter } from '../analysis/types';
import { chordSymbol, keyNameVi, keySymbol } from '../music/notes';
import { transposeChord, transposeKey } from '../music/transpose';
import { suggestCapo, type CapoOption } from '../music/capo';

export interface ViewState { transpose: number; capo: number | null; showSounding: boolean }
export const INITIAL_VIEW: ViewState = { transpose: 0, capo: null, showSounding: false };

export function setTranspose(s: ViewState, t: number): ViewState {
  return { ...s, transpose: Math.max(-11, Math.min(11, Math.round(t))), capo: null, showSounding: false };
}

export interface DisplayBar { index: number; start: number; end: number; labels: string[]; uncertain: boolean[] }
/** One line of the grid: up to 4 bars, labelled with the first bar's start time. */
export interface DisplayRow { time: string; bars: DisplayBar[] }

const BARS_PER_ROW = 4;
export interface DisplayModel {
  headerLine: string;
  /** Key symbol of the capo shape key (e.g. 'G'), or null without capo. */
  shapeKeySymbol: string | null;
  originalKeyName: string;
  keyName: string;
  bpmText: string;
  meter: Meter;
  capoOptions: CapoOption[];
  bars: DisplayBar[];
  rows: DisplayRow[];
}

export function buildDisplay(r: AnalysisResult, s: ViewState): DisplayModel {
  const soundingKey = transposeKey(r.key, s.transpose);
  const capo = s.capo;
  const shapeKey = capo !== null ? transposeKey(soundingKey, -capo) : soundingKey;
  const useShapes = capo !== null && !s.showSounding;
  const shift = s.transpose - (useShapes ? capo! : 0);
  const spellKey = useShapes ? shapeKey : soundingKey;

  const allSounding = r.sections.flatMap(sec =>
    sec.bars.flatMap(b => b.chords.map(c => transposeChord(c.chord, s.transpose))));

  // Sections are not shown: guessing them from audio was unreliable, so the song is one grid.
  const bars = r.sections.flatMap(sec => sec.bars).map((b, index) => ({
    index,
    start: b.start,
    end: b.end,
    labels: b.chords.map(c => chordSymbol(transposeChord(c.chord, shift), spellKey)),
    uncertain: b.chords.map(c => c.uncertain),
  }));
  const rows: DisplayRow[] = [];
  for (let i = 0; i < bars.length; i += BARS_PER_ROW) {
    const rowBars = bars.slice(i, i + BARS_PER_ROW);
    rows.push({ time: formatTime(rowBars[0].start), bars: rowBars });
  }

  const headerLine = capo !== null
    ? `Tone ${keySymbol(soundingKey)} · Capo ${capo} · bấm thế ${keySymbol(shapeKey)}`
    : `Tone ${keySymbol(soundingKey)}`;

  return {
    headerLine,
    shapeKeySymbol: capo !== null ? keySymbol(shapeKey) : null,
    originalKeyName: keyNameVi(r.key),
    keyName: keyNameVi(soundingKey),
    bpmText: r.bpm === null ? '–' : `${r.bpm} BPM`,
    meter: r.meter,
    capoOptions: suggestCapo(allSounding, soundingKey),
    bars,
    rows,
  };
}

export function findBarAt(d: DisplayModel, t: number): number {
  const bars = d.bars;
  let lo = 0;
  let hi = bars.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const b = bars[mid];
    if (t < b.start) hi = mid - 1;
    else if (t >= b.end) lo = mid + 1;
    else return b.index;
  }
  return -1;
}

/** Bar timings never change with transpose/capo, so build the lookup once per result. */
export function makeBarLocator(d: DisplayModel): (t: number) => number {
  const bars = d.bars;
  return t => {
    let lo = 0;
    let hi = bars.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const b = bars[mid];
      if (t < b.start) hi = mid - 1;
      else if (t >= b.end) lo = mid + 1;
      else return b.index;
    }
    return -1;
  };
}

export function findBarStart(d: DisplayModel, index: number): number | null {
  return d.bars[index]?.start ?? null;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
