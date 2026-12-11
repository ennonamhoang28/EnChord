import { expect, test } from 'vitest';
import { toText } from '../../src/ui/exportText';
import { AnalysisError } from '../../src/analysis/types';
import { R } from './fixture';
import { buildDisplay, INITIAL_VIEW, setTranspose } from '../../src/ui/viewModel';

test('export text', () => {
  expect(toText(R, { transpose: 0, capo: 3, showSounding: false }, 'Bài thử')).toBe(
`Bài thử
Tone: Si giáng trưởng (Bb) | Tempo: 92 BPM | Nhịp: 4/4
Capo 3 · bấm thế G

[Đoạn 1]
| [G] | [C] | [D] | [Em] |

[Điệp khúc]
| [C] | [D] [G] |
`);
});

test('export without capo, null bpm, wraps at 4 bars', () => {
  const r = { ...R, bpm: null, sections: [{ label: 'A', bars: [...R.sections[0].bars, R.sections[1].bars[0]] }] };
  r.sections[0].bars[4] = { ...r.sections[0].bars[4], chords: [{ chord: null, beat: 0, uncertain: true }] };
  expect(toText(r, { transpose: 0, capo: null, showSounding: false }, 'T')).toBe(
`T
Tone: Si giáng trưởng (Bb) | Tempo: – | Nhịp: 4/4

[A]
| [Bb] | [Eb] | [F] | [Gm] |
| [–] |
`);
});

test('AnalysisError', () => {
  const e = new AnalysisError('decode');
  expect(e).toBeInstanceOf(AnalysisError);
  expect(e).toBeInstanceOf(Error);
  expect(e.code).toBe('decode');
  expect(e.name).toBe('AnalysisError');
});

test('export with capo and real chords says so on the capo line', () => {
  expect(toText(R, { transpose: 0, capo: 3, showSounding: true }, 'Bài thử')).toBe(
`Bài thử
Tone: Si giáng trưởng (Bb) | Tempo: 92 BPM | Nhịp: 4/4
Capo 3 · bấm thế G (đang ghi hợp âm thật)

[Đoạn 1]
| [Bb] | [Eb] | [F] | [Gm] |

[Điệp khúc]
| [Eb] | [F] [Bb] |
`);
});

test('showSounding without capo writes no capo line', () => {
  const t = toText(R, { transpose: 0, capo: null, showSounding: true }, 'T');
  expect(t).not.toContain('Capo');
  expect(t).not.toContain('hợp âm thật');
});

test('negative transpose + capo in a flat key: screen and .txt agree', () => {
  const s = { ...setTranspose(INITIAL_VIEW, -1), capo: 2 }; // Bb -> A, capo 2 -> G shapes
  const d = buildDisplay(R, s);
  expect(d.keyName).toBe('La trưởng (A)');
  expect(d.headerLine).toBe('Tone A · Capo 2 · bấm thế G');
  const labels = d.sections.map(sec => sec.bars.map(b => b.labels));
  expect(labels).toEqual([[['G'], ['C'], ['D'], ['Em']], [['C'], ['D', 'G']]]);
  const txt = toText(R, s, 'T');
  expect(txt).toContain('Tone: La trưởng (A) |');
  expect(txt).toContain('\nCapo 2 · bấm thế G\n');
  const barLines = txt.split('\n').filter(l => l.startsWith('|'));
  expect(barLines).toEqual(labels.map(sec => `| ${sec.map(b => b.map(l => `[${l}]`).join(' ')).join(' | ')} |`));
});
