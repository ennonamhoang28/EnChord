import type { AnalysisResult, Bar } from '../../src/analysis/types';
import type { Chord } from '../../src/music/notes';

const c = (root: number, quality: Chord['quality'] = 'maj'): Chord => ({ root, quality });
const bar = (i: number, chords: Chord[]): Bar => ({
  start: i * 2,
  end: i * 2 + 2,
  chords: chords.map((ch, k) => ({ chord: ch, beat: k * 2, uncertain: false })),
});

export const R: AnalysisResult = {
  duration: 14,
  bpm: 92,
  meter: '4/4',
  key: { tonic: 10, mode: 'major' },
  sections: [
    { label: 'Đoạn 1', bars: [bar(0, [c(10)]), bar(1, [c(3)]), bar(2, [c(5)]), bar(3, [c(7, 'min')])] },
    { label: 'Điệp khúc', bars: [bar(4, [c(3)]), bar(5, [c(5), c(10)])] },
  ],
};
