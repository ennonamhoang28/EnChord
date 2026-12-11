import { expect, test } from 'vitest';
import { toText } from '../../src/ui/exportText';
import { AnalysisError } from '../../src/analysis/types';
import { R } from './fixture';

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
