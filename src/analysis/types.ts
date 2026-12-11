import type { Chord, Key } from '../music/notes';

export interface BeatFrame { time: number; chroma: Float32Array; energy: number } // chroma 12 bins, index 0 = C
export interface ChordBeat { chord: Chord | null; uncertain: boolean }
export interface BarChord { chord: Chord | null; beat: number; uncertain: boolean }
export interface Bar { start: number; end: number; chords: BarChord[] }
export interface Section { label: string; bars: Bar[] }
export type Meter = '4/4' | '3/4';
export interface AnalysisResult { duration: number; bpm: number | null; meter: Meter; key: Key; sections: Section[] }

export type AnalysisErrorCode = 'too-short' | 'too-long' | 'too-big' | 'decode' | 'failed';

export class AnalysisError extends Error {
  code: AnalysisErrorCode;
  constructor(code: AnalysisErrorCode) {
    super(code);
    this.code = code;
    this.name = 'AnalysisError';
    Object.setPrototypeOf(this, AnalysisError.prototype);
  }
}

export const ERROR_TEXT: Record<AnalysisErrorCode, string> = {
  'too-short': 'Bài ngắn quá để phân tích (tối thiểu 5 giây).',
  'too-long': 'Bài dài quá (tối đa 15 phút).',
  'too-big': 'File lớn quá (tối đa 100 MB).',
  decode: 'Không đọc được file này. Thử file mp3 hoặc m4a khác.',
  failed: 'Phân tích bị lỗi. Thử lại hoặc chọn bài khác.',
};
