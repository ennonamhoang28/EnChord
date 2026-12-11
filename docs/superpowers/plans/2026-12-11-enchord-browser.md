# EnChord (bản trình duyệt): kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app tĩnh: thả một file nhạc vào, phân tích ngay trên thiết bị, rồi hiển thị tone, BPM, nhịp và vòng hợp âm theo đoạn. Có chuyển tone, gợi ý capo, nghe lại có tô sáng, và xuất file .txt.

**Architecture:** Có ba lớp. (1) `src/music/`: lý thuyết nhạc thuần (ghi tên nốt, chuyển tone, capo). (2) `src/analysis/`: Essentia.js (WASM) chỉ dùng để lấy đặc trưng (beat/BPM, tone, chroma HPCP), còn nhận diện hợp âm (so mẫu + Viterbi), chia ô nhịp và chia đoạn là code TypeScript thuần, kiểm thử được bằng dữ liệu tổng hợp. Lớp này chạy trong Web Worker. (3) `src/ui/`: TypeScript thuần, không framework. `viewModel.ts` biến kết quả phân tích cộng trạng thái xem (chuyển tone, capo) thành dữ liệu hiển thị, dùng chung cho màn hình và file .txt. Pipeline không phụ thuộc môi trường, nên chạy được cả trong Node (kiểm thử tích hợp, và script đánh giá đọc file thật qua ffmpeg).

**Tech Stack:** TypeScript, Vite 8.4.2, Vitest 5.1.2, essentia.js 0.1.3 (AGPL-3.0), tsx (chạy script Node), GitHub Pages qua GitHub Actions. Máy dev có Node 24.20 và ffmpeg (đã có trong PATH).

**Spec:** `docs/superpowers/specs/2026-12-11-enchord-design.md`

## Global Constraints

- Không backend. File nhạc không bao giờ rời thiết bị: không `fetch`/upload dữ liệu âm thanh hay kết quả.
- Phải chạy trên Safari iOS (iPhone) và Chrome/Edge Windows. Chỉ phát âm thanh sau khi người dùng bấm.
- Giao diện tiếng Việt. Hợp âm ghi ký hiệu quốc tế (`C`, `Am`, `G7`, `Am7`). Tone ghi hai kiểu: `La thứ (Am)`, `Si giáng trưởng (Bb)`.
- Bộ hợp âm: trưởng, thứ, 7, m7. Không có sus/add9/maj7/dim/đảo.
- Thăng/giáng chọn theo tone (tone F dùng `Bb`, không dùng `A#`).
- Chuyển tone chỉ đổi hợp âm hiển thị, **không** đổi cao độ khi phát.
- Khi chọn capo, lưới hiện **thế bấm**. Công tắc "Hiện hợp âm thật" để xem hợp âm đang vang. Gợi ý capo tính từ tone sau khi chuyển. Dòng đầu: `Tone Bb · Capo 3 · bấm thế G`.
- Chữ hợp âm trên điện thoại đọc được khi đặt trên giá (≥ 28px), không cuộn ngang, mỗi hàng 4 ô nhịp.
- Mục tiêu tốc độ: một bài 4 đến 5 phút phân tích dưới khoảng 1 phút trên iPhone, có thanh tiến độ.
- Repo công khai, giấy phép AGPL-3.0. Vite `base: '/EnChord/'`. Repo GitHub `ennonamhoang28/EnChord`.
- Nhịp chỉ đoán 4/4 hoặc 3/4 (mặc định 4/4 khi không chắc). Bài 6/8 sẽ hiện thành 3/4 hoặc 4/4. Đây là quyết định của kế hoạch, lệch so với spec (spec có nêu 6/8), vì bộ dò beat thường không phân biệt được 6/8.
- Không có tính năng sửa hợp âm trong app, nhưng dữ liệu giữ hợp âm theo từng ô nhịp (`Bar.chords`) để sau này thêm được.

## Review Focus

1. **Bài có khoảng lặng hoặc phần nói ở đầu/cuối, fade out**: những phần đó phải ra ô "không hợp âm" (`N`, hiển thị `–`), không ra hợp âm rác, và không làm lệch tone. Test ở Task 5 (`leading silence yields N bars`).
2. **File rất ngắn hoặc không có nhịp rõ** (dưới 5 giây, nhạc ambient không có beat): không crash. Dưới 5 giây báo lỗi tiếng Việt. Ít hơn 8 beat thì dùng lưới beat giả 0,5 giây và BPM hiện `–`. Test ở Task 5 (`too short throws`, `beatless fallback grid`).
3. **File hỏng hoặc không giải mã được** (ảnh đổi đuôi, m4p có DRM): báo `Không đọc được file này. Thử file mp3 hoặc m4a khác.` rồi quay về màn hình thả file. Test ở Task 6 (`decode failure maps to friendly error`).
4. **File quá dài** (bản live 20 phút) trên iPhone có thể hết bộ nhớ: chặn file > 100 MB trước khi giải mã, chặn > 15 phút sau khi giải mã, báo `Bài dài quá (tối đa 15 phút).` Test ở Task 6 (`guards size and duration`).
5. **Chuyển tone quá một quãng tám, kết hợp capo ở tone giáng**: +11/−11 phải quay vòng đúng, ghi tên đúng (không ra `A#` ở tone F, không ra `F##`). Đổi chuyển tone thì bỏ lựa chọn capo. Test ở Task 2 (`transpose wraps`, `capo in flat key`) và Task 3 (`changing transpose clears capo`).

---

## Cấu trúc file

```
index.html                  LICENSE (AGPL-3.0)   README.md
package.json  tsconfig.json  vite.config.ts  .gitignore
.github/workflows/deploy.yml
src/
  music/notes.ts            pitch class, Chord, Key, ghi tên theo tone, tên tiếng Việt
  music/transpose.ts        chuyển hợp âm và tone
  music/capo.ts             gợi ý capo
  analysis/types.ts         BeatFrame, ChordBeat, Bar, Section, AnalysisResult, AnalysisError
  analysis/params.ts        mọi hằng số tinh chỉnh, một chỗ duy nhất
  analysis/chords.ts        mẫu hợp âm + chấm điểm + Viterbi
  analysis/bars.ts          đoán nhịp, phách mạnh, gom ô nhịp
  analysis/sections.ts      chia đoạn, đặt tên đoạn
  analysis/beatsync.ts      gom chroma theo beat
  analysis/essentiaFeatures.ts  bọc Essentia (rhythm, key, khung HPCP)
  analysis/pipeline.ts      analyze(): ghép tất cả
  analysis/worker.ts        Web Worker
  audio/decode.ts           File → mono 44,1 kHz, chặn kích thước/thời lượng
  ui/viewModel.ts           buildDisplay(), findBarAt()
  ui/exportText.ts          toText()
  ui/render.ts  ui/player.ts  ui/styles.css  main.ts
scripts/analyze-file.ts     Node: ffmpeg giải mã → analyze → in kết quả + thời gian
scripts/compare.ts          so với đáp án hopamchuan
tests/                      *.test.ts theo từng module; tests/fixtures/ground-truth/*.txt
docs/eval/                  báo cáo đánh giá
```

---

### Task 1: Khung dự án + `music/notes.ts`

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` (khung tạm), `.gitignore`, `LICENSE`, `README.md`, `src/music/notes.ts`
- Test: `tests/music/notes.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type PitchClass = number;               // 0..11, 0 = C
  export type Quality = 'maj' | 'min' | '7' | 'm7';
  export interface Chord { root: PitchClass; quality: Quality }
  export interface Key { tonic: PitchClass; mode: 'major' | 'minor' }
  export function spellPc(pc: PitchClass, key: Key): string;     // "Bb", "F#"
  export function chordSymbol(chord: Chord | null, key: Key): string; // "Am7"; null → "–"
  export function keySymbol(key: Key): string;                    // "Bb", "Am"
  export function keyNameVi(key: Key): string;                    // "Si giáng trưởng (Bb)"
  export function chordEquals(a: Chord | null, b: Chord | null): boolean;
  ```

- [ ] **Step 1: Khung dự án.** `npm init`. Cài đúng phiên bản: `vite@8.4.2`, `vitest@5.1.2`, `typescript`, `tsx`, `essentia.js@0.1.3`. Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `analyze` (`tsx scripts/analyze-file.ts`). `vite.config.ts` đặt `base: '/EnChord/'`, `worker.format: 'es'`. `LICENSE` là toàn văn AGPL-3.0 tải từ https://www.gnu.org/licenses/agpl-3.0.txt. README một đoạn tiếng Việt: app làm gì, `npm run dev`, giấy phép AGPL vì dùng Essentia.js.

- [ ] **Step 2: Viết test lỗi** trong `tests/music/notes.test.ts`:
  ```ts
  const C = {tonic:0,mode:'major'} as const, F = {tonic:5,mode:'major'} as const,
        G = {tonic:7,mode:'major'} as const, Am = {tonic:9,mode:'minor'} as const;
  test('flat keys spell flats', () => expect(spellPc(10, F)).toBe('Bb'));
  test('sharp keys spell sharps', () => expect(spellPc(6, G)).toBe('F#'));
  test('C major uses guitarist mix', () =>
    expect([1,3,6,8,10].map(p => spellPc(p, C))).toEqual(['C#','Eb','F#','Ab','Bb']));
  test('minor key follows relative major', () =>
    expect(spellPc(10, {tonic:2,mode:'minor'})).toBe('Bb'));   // Dm ~ F
  test('chord symbols', () => {
    expect(chordSymbol({root:9,quality:'min'}, C)).toBe('Am');
    expect(chordSymbol({root:7,quality:'7'}, C)).toBe('G7');
    expect(chordSymbol({root:4,quality:'m7'}, C)).toBe('Em7');
    expect(chordSymbol(null, C)).toBe('–');
  });
  test('vietnamese key names', () => {
    expect(keyNameVi(Am)).toBe('La thứ (Am)');
    expect(keyNameVi({tonic:10,mode:'major'})).toBe('Si giáng trưởng (Bb)');
    expect(keyNameVi({tonic:6,mode:'major'})).toBe('Fa thăng trưởng (F#)');
  });
  ```

- [ ] **Step 3: Chạy** `npx vitest run tests/music/notes.test.ts`. Kỳ vọng: FAIL (module không tồn tại).

- [ ] **Step 4: Cài đặt `notes.ts`.** Bảng ghi tên chọn theo tonic của **giọng trưởng tương ứng** (`minor → (tonic+3)%12`):
  - Thăng {7,2,9,4,11,6}: `C C# D D# E F F# G G# A A# B`
  - Giáng {5,10,3,8,1}: `C Db D Eb E F Gb G Ab A Bb B`
  - C (0): `C C# D Eb E F F# G Ab A Bb B`

  Tên tiếng Việt: C Đô, D Rê, E Mi, F Fa, G Sol, A La, B Si; `#` → ` thăng`, `b` → ` giáng`; `trưởng`/`thứ`. Hậu tố hợp âm: maj `""`, min `m`, 7 `7`, m7 `m7`.

- [ ] **Step 5: Chạy** `npm test`. Kỳ vọng: PASS.

- [ ] **Step 6: Commit** `feat: project scaffold and note spelling`

---

### Task 2: Chuyển tone và gợi ý capo

**Files:**
- Create: `src/music/transpose.ts`, `src/music/capo.ts`
- Test: `tests/music/transpose.test.ts`, `tests/music/capo.test.ts`

**Interfaces:**
- Consumes: `Chord`, `Key`, `PitchClass` từ Task 1.
- Produces:
  ```ts
  export function transposeChord(c: Chord | null, semitones: number): Chord | null;
  export function transposeKey(k: Key, semitones: number): Key;
  export interface CapoOption { capo: number; shapeKey: Key; cost: number }
  export function suggestCapo(chords: (Chord | null)[], key: Key): CapoOption[];
  // trả về đúng 3 lựa chọn tốt nhất trong capo 1..7, cost tăng dần; capo 0 không nằm trong danh sách (UI có nút "Không capo" riêng)
  export function shapeCost(c: Chord): number;   // 0 dễ, 1 vừa, 2 chặn
  ```

- [ ] **Step 1: Viết test lỗi:**
  ```ts
  test('transpose wraps', () => {
    expect(transposeChord({root:9,quality:'min'}, 11)).toEqual({root:8,quality:'min'});
    expect(transposeChord({root:0,quality:'7'}, -11)).toEqual({root:1,quality:'7'});
    expect(transposeChord(null, 3)).toBeNull();
    expect(transposeKey({tonic:5,mode:'major'}, -7)).toEqual({tonic:10,mode:'major'});
  });
  test('shape costs', () => {
    expect(shapeCost({root:7,quality:'maj'})).toBe(0);   // G
    expect(shapeCost({root:11,quality:'7'})).toBe(0);    // B7
    expect(shapeCost({root:5,quality:'maj'})).toBe(1);   // F
    expect(shapeCost({root:10,quality:'maj'})).toBe(2);  // Bb
  });
  test('capo in flat key', () => {     // Bb Eb F Gm → capo 3 thế G (G C D Em)
    const chords = [[10,'maj'],[3,'maj'],[5,'maj'],[7,'min']].map(([r,q]) => ({root:r as number, quality:q as Quality}));
    const [best] = suggestCapo(chords, {tonic:10,mode:'major'});
    expect(best.capo).toBe(3);
    expect(keySymbol(best.shapeKey)).toBe('G');
  });
  test('returns three options sorted by cost', () => {
    const opts = suggestCapo([{root:10,quality:'maj'}], {tonic:10,mode:'major'});
    expect(opts).toHaveLength(3);
    expect(opts.map(o => o.cost)).toEqual([...opts.map(o => o.cost)].sort((a,b)=>a-b));
  });
  ```

- [ ] **Step 2: Chạy** `npx vitest run tests/music`. Kỳ vọng: FAIL.

- [ ] **Step 3: Cài đặt.** `shapeCost` = 0 cho C G D A E Am Em Dm C7 G7 D7 A7 E7 B7 Am7 Em7 Dm7; = 1 cho F, Bm, Bm7; còn lại = 2. Với capo `c`, thế bấm = `transposeChord(chord, -c)`, `cost` = trung bình `shapeCost` trên mọi ô hợp âm khác null (đếm cả lặp lại) cộng `0.01 * c` để phá hòa, nghiêng về capo thấp. `shapeKey = transposeKey(key, -c)`.

- [ ] **Step 4: Chạy** `npm test`. Kỳ vọng: PASS.

- [ ] **Step 5: Commit** `feat: transpose and capo suggestions`

---

### Task 3: Kiểu dữ liệu phân tích, view model, xuất .txt

**Files:**
- Create: `src/analysis/types.ts`, `src/ui/viewModel.ts`, `src/ui/exportText.ts`
- Test: `tests/ui/viewModel.test.ts`, `tests/ui/exportText.test.ts`

**Interfaces:**
- Consumes: Task 1, Task 2.
- Produces:
  ```ts
  // analysis/types.ts
  export interface BeatFrame { time: number; chroma: Float32Array; energy: number }  // chroma 12 bin, index 0 = C
  export interface ChordBeat { chord: Chord | null; uncertain: boolean }
  export interface BarChord { chord: Chord | null; beat: number; uncertain: boolean }   // beat: chỉ số phách trong ô
  export interface Bar { start: number; end: number; chords: BarChord[] }               // 1 hoặc 2 hợp âm
  export interface Section { label: string; bars: Bar[] }
  export type Meter = '4/4' | '3/4';
  export interface AnalysisResult { duration: number; bpm: number | null; meter: Meter; key: Key; sections: Section[] }
  export type AnalysisErrorCode = 'too-short' | 'too-long' | 'too-big' | 'decode' | 'failed';
  export class AnalysisError extends Error { constructor(public code: AnalysisErrorCode) }
  export const ERROR_TEXT: Record<AnalysisErrorCode, string>;
  //  too-short 'Bài ngắn quá để phân tích (tối thiểu 5 giây).'
  //  too-long  'Bài dài quá (tối đa 15 phút).'
  //  too-big   'File lớn quá (tối đa 100 MB).'
  //  decode    'Không đọc được file này. Thử file mp3 hoặc m4a khác.'
  //  failed    'Phân tích bị lỗi. Thử lại hoặc chọn bài khác.'

  // ui/viewModel.ts
  export interface ViewState { transpose: number; capo: number | null; showSounding: boolean }
  export const INITIAL_VIEW: ViewState;   // {transpose:0, capo:null, showSounding:false}
  export function setTranspose(s: ViewState, t: number): ViewState;  // kẹp vào −11..11, đặt capo = null
  export interface DisplayBar { index: number; start: number; end: number; labels: string[]; uncertain: boolean[] }
  export interface DisplaySection { label: string; bars: DisplayBar[] }
  export interface DisplayModel {
    headerLine: string;       // "Tone Am" | "Tone Bb · Capo 3 · bấm thế G"
    originalKeyName: string;  // keyNameVi(result.key)
    keyName: string;          // keyNameVi(tone sau khi chuyển)
    bpmText: string;          // "92 BPM" | "–"
    meter: Meter;
    capoOptions: CapoOption[];
    sections: DisplaySection[];   // DisplayBar.index tăng liên tục qua các đoạn
  }
  export function buildDisplay(r: AnalysisResult, s: ViewState): DisplayModel;
  export function findBarAt(d: DisplayModel, t: number): number;   // index của ô chứa t, −1 nếu không có

  // ui/exportText.ts
  export function toText(r: AnalysisResult, s: ViewState, title: string): string;
  ```

- [ ] **Step 1: Viết test lỗi** với một `AnalysisResult` dựng tay: tone Bb trưởng, 92 BPM, 2 đoạn `Đoạn 1` (ô `Bb`, `Eb`, `F`, `Gm`) và `Điệp khúc` (ô `Eb`, ô hai hợp âm `F` + `Bb`), mỗi ô 2 giây.
  ```ts
  test('sounding chords by default', () => {
    const d = buildDisplay(R, INITIAL_VIEW);
    expect(d.headerLine).toBe('Tone Bb');
    expect(d.sections[0].bars.map(b => b.labels.join(' '))).toEqual(['Bb','Eb','F','Gm']);
    expect(d.sections[1].bars[1].labels).toEqual(['F','Bb']);
    expect(d.sections[1].bars[0].index).toBe(4);
  });
  test('capo shows shapes', () => {
    const d = buildDisplay(R, {transpose:0, capo:3, showSounding:false});
    expect(d.headerLine).toBe('Tone Bb · Capo 3 · bấm thế G');
    expect(d.sections[0].bars.map(b => b.labels[0])).toEqual(['G','C','D','Em']);
  });
  test('showSounding with capo keeps real chords', () =>
    expect(buildDisplay(R, {transpose:0, capo:3, showSounding:true}).sections[0].bars[0].labels).toEqual(['Bb']));
  test('transpose then spell in new key', () => {
    const d = buildDisplay(R, setTranspose(INITIAL_VIEW, 2));    // C trưởng
    expect(d.keyName).toBe('Đô trưởng (C)');
    expect(d.sections[0].bars.map(b => b.labels[0])).toEqual(['C','F','G','Am']);
  });
  test('changing transpose clears capo', () =>
    expect(setTranspose({transpose:0, capo:3, showSounding:false}, 1).capo).toBeNull());
  test('findBarAt', () => {
    const d = buildDisplay(R, INITIAL_VIEW);
    expect(findBarAt(d, 0)).toBe(0); expect(findBarAt(d, 9.9)).toBe(4); expect(findBarAt(d, 999)).toBe(-1);
  });
  test('export text', () => {
    expect(toText(R, {transpose:0, capo:3, showSounding:false}, 'Bài thử')).toBe(
  `Bài thử
  Tone: Si giáng trưởng (Bb) | Tempo: 92 BPM | Nhịp: 4/4
  Capo 3 · bấm thế G

  [Đoạn 1]
  | [G] | [C] | [D] | [Em] |

  [Điệp khúc]
  | [C] | [D] [G] |
  `);
  });
  ```
  (Khi viết test thì bỏ thụt lề trong template string. Mỗi dòng ô nhịp tối đa 4 ô. Ô không hợp âm ghi `[–]`. Không có capo thì bỏ dòng capo. Đã chuyển tone thì dòng Tone ghi tone sau khi chuyển.)

- [ ] **Step 2: Chạy** `npx vitest run tests/ui`. Kỳ vọng: FAIL.

- [ ] **Step 3: Cài đặt.** Hợp âm vang = `transposeChord(c, s.transpose)`, ghi tên theo `transposeKey(key, s.transpose)`. Có capo và `!showSounding` thì lùi tiếp `capo` nửa cung, ghi theo tone thế bấm. `capoOptions = suggestCapo(mọi hợp âm vang, tone vang)`. `findBarAt` tìm nhị phân trên `start/end`.

- [ ] **Step 4: Chạy** `npm test`. Kỳ vọng: PASS.

- [ ] **Step 5: Commit** `feat: analysis types, view model and text export`

---

### Task 4: Nhận diện hợp âm từ chroma theo beat

**Files:**
- Create: `src/analysis/params.ts`, `src/analysis/chords.ts`
- Test: `tests/analysis/chords.test.ts`

**Interfaces:**
- Consumes: `BeatFrame`, `ChordBeat` (Task 3), `Chord`, `Key` (Task 1).
- Produces:
  ```ts
  // params.ts — mọi hằng số tinh chỉnh ở đây, Task 7 chỉnh file này
  export const PARAMS = {
    seventhPenalty: 0.06,     // trừ vào điểm cosine của 7 và m7
    keyBonus: 0.03,           // cộng cho hợp âm thuộc giọng (diatonic) của tone
    selfTransition: 0.9,      // xác suất giữ hợp âm sang beat sau
    emissionSharpness: 20,    // emission = exp(sharpness * score)
    silenceEnergy: 0.01,      // RMS beat dưới mức này → N
    uncertainMargin: 0.02, uncertainMinScore: 0.6,
    // Task 6 thêm: frameSize, hopSize, hpcp*, keyProfile, rhythmMethod
  };
  // chords.ts
  export const STATES: (Chord | null)[];   // index q*12 + root, q theo ['maj','min','7','m7']; index 48 = null (N)
  export function scoreChroma(chroma: Float32Array): Float32Array;  // độ dài 48: cosine với mẫu (đã trừ seventhPenalty)
  export function decodeChords(beats: BeatFrame[], key: Key | null): ChordBeat[];
  ```

- [ ] **Step 1: Viết test lỗi.** Có helper `chroma(...pcs)` (1 ở các pc đó, 0.05 chỗ khác) và `beat(ch, energy=0.2)`.
  ```ts
  test('major triad', () => expect(STATES[argmax(scoreChroma(chroma(0,4,7)))]).toEqual({root:0,quality:'maj'}));
  test('minor triad', () => expect(STATES[argmax(scoreChroma(chroma(9,0,4)))]).toEqual({root:9,quality:'min'}));
  test('strong seventh wins', () => {
    const c = chroma(7,11,2,5); expect(STATES[argmax(scoreChroma(c))]).toEqual({root:7,quality:'7'});
  });
  test('weak seventh stays triad', () => {
    const c = chroma(7,11,2); c[5] = 0.3; expect(STATES[argmax(scoreChroma(c))]).toEqual({root:7,quality:'maj'});
  });
  test('viterbi smooths one-beat blip', () => {
    const seq = [...Array(4)].map(() => beat(chroma(0,4,7))).concat([beat(chroma(2,5,9))], [...Array(4)].map(() => beat(chroma(0,4,7))));
    expect(decodeChords(seq, null).every(b => chordEquals(b.chord, {root:0,quality:'maj'}))).toBe(true);
  });
  test('silent beats are N', () => {
    const out = decodeChords([beat(chroma(0,4,7), 0.001), beat(chroma(0,4,7))], null);
    expect(out[0].chord).toBeNull();
  });
  test('ambiguous beat flagged uncertain', () => {
    const flat = new Float32Array(12).fill(0.5);
    expect(decodeChords([beat(flat)], null)[0].uncertain).toBe(true);
  });
  ```

- [ ] **Step 2: Chạy** `npx vitest run tests/analysis/chords.test.ts`. Kỳ vọng: FAIL.

- [ ] **Step 3: Cài đặt.** Trọng số mẫu: gốc 1.0, quãng ba 1.0, quãng năm 0.8, quãng bảy 0.6. Điểm là cosine similarity. Trạng thái N có điểm cố định 0 khi có tiếng, và điểm 1 khi `energy < silenceEnergy` (lúc đó mọi hợp âm có điểm −1). `keyBonus` cộng cho 7 hợp âm thuộc giọng (trưởng: I ii iii IV V vi, cộng V7; thứ: dùng giọng trưởng tương ứng). Viterbi chạy trên log-emission với ma trận chuyển `selfTransition` ở đường chéo, phần còn lại chia đều. `uncertain` khi (điểm cao nhất − điểm nhì) < `uncertainMargin` hoặc điểm cao nhất < `uncertainMinScore`.

- [ ] **Step 4: Chạy** `npm test`. Kỳ vọng: PASS.

- [ ] **Step 5: Commit** `feat: chord template scoring and viterbi smoothing`

---

### Task 5: Ô nhịp, đoán nhịp, chia đoạn, ghép pipeline với Essentia

**Files:**
- Create: `src/analysis/bars.ts`, `src/analysis/sections.ts`, `src/analysis/beatsync.ts`, `src/analysis/essentiaFeatures.ts`, `src/analysis/pipeline.ts`
- Test: `tests/analysis/bars.test.ts`, `tests/analysis/sections.test.ts`, `tests/analysis/pipeline.test.ts` (tích hợp, Essentia thật trong Node), `tests/helpers/synth.ts`

**Interfaces:**
- Consumes: Task 3 types, Task 4 `decodeChords`, `PARAMS`.
- Produces:
  ```ts
  // bars.ts
  export function detectMeter(chords: ChordBeat[]): { beatsPerBar: 3 | 4; phase: number };
  export function groupBars(beatTimes: number[], chords: ChordBeat[], beatsPerBar: 3|4, phase: number, duration: number): Bar[];
  // sections.ts
  export function detectSections(bars: Bar[], barEnergy: number[]): Section[];
  // beatsync.ts
  export interface ChromaFrames { times: Float64Array; chroma: Float32Array[]; energy: Float32Array }
  export function beatSync(frames: ChromaFrames, beatTimes: number[], duration: number): BeatFrame[];
  export function fallbackBeats(duration: number): number[];      // mỗi 0,5 s
  // essentiaFeatures.ts  (ess = instance `new Essentia(EssentiaWASM)`)
  export function extractRhythm(ess: any, samples: Float32Array): { bpm: number; beats: number[] };
  export function extractKey(ess: any, samples: Float32Array): Key;
  export function extractChromaFrames(ess: any, samples: Float32Array, sampleRate: number): ChromaFrames;
  // pipeline.ts
  export type Stage = 'rhythm' | 'key' | 'chroma' | 'chords' | 'sections';
  export function analyze(samples: Float32Array, sampleRate: number, ess: any,
                          onProgress?: (stage: Stage, fraction: number) => void): AnalysisResult;
  ```

- [ ] **Step 1: Viết test lỗi cho `bars` và `sections`** (dữ liệu tổng hợp):
  ```ts
  test('detects 4/4 with pickup phase', () => {
    // 1 beat lót + hợp âm đổi mỗi 4 beat
    expect(detectMeter(seqChangingEvery(4, {offset:1}))).toEqual({beatsPerBar:4, phase:1});
  });
  test('detects 3/4', () => expect(detectMeter(seqChangingEvery(3)).beatsPerBar).toBe(3));
  test('bar with half-half chords keeps two', () => {
    const bars = groupBars(times(8), beatsOf(['C','C','G','G','Am','Am','Am','Am']), 4, 0, 4);
    expect(bars.map(b => b.chords.length)).toEqual([2,1]);
  });
  test('leading silence yields N bars', () => {
    const bars = groupBars(times(8), beatsOf([null,null,null,null,'C','C','C','C']), 4, 0, 4);
    expect(bars[0].chords[0].chord).toBeNull();
  });
  test('verse/chorus labelling', () => {
    // A(8 ô) B(8) A B, năng lượng B cao hơn
    const s = detectSections(barsOf([...A8, ...B8, ...A8, ...B8]), energy([...lo8, ...hi8, ...lo8, ...hi8]));
    expect(s.map(x => x.label)).toEqual(['Đoạn 1','Điệp khúc','Đoạn 1','Điệp khúc']);
  });
  test('intro and outro', () => {
    const s = detectSections(barsOf([...I4, ...A8, ...B8, ...A8, ...B8, ...O4]), energy([...lo4, ...lo8, ...hi8, ...lo8, ...hi8, ...lo4]));
    expect(s[0].label).toBe('Dạo đầu'); expect(s.at(-1)!.label).toBe('Kết');
  });
  test('single loop song', () =>
    expect(detectSections(barsOf(Array(8).fill(LOOP4).flat()), energy(Array(32).fill(0.2))).map(x => x.label)).toEqual(['Vòng hợp âm']));
  ```

- [ ] **Step 2: Chạy** `npx vitest run tests/analysis`. Kỳ vọng: FAIL.

- [ ] **Step 3: Cài đặt `bars.ts`.** Với mỗi `bpb ∈ {3,4}` và `phase < bpb`: điểm = (số lần đổi hợp âm rơi vào phách mạnh) / (tổng số lần đổi) ÷ (1/bpb). Chọn 3/4 chỉ khi điểm 3/4 > 1.3 × điểm 4/4, còn lại 4/4. `groupBars`: các beat trước `phase` thành ô lót (ô đầu ngắn hơn). Mỗi ô lấy hợp âm chiếm đa số ở nửa đầu và nửa sau (nửa đầu = `ceil(n/2)` beat). Hai nửa giống nhau thì gộp thành 1 hợp âm. Một nửa `uncertain` khi đa số beat trong nửa đó `uncertain`.

- [ ] **Step 4: Cài đặt `sections.ts`.** Độ dài cụm P = 8 ô (4 ô nếu bài < 16 ô). Thử mọi độ lệch `o < P`; các ô trước `o` thành một cụm đầu. Chọn `o` cho nhiều cặp cụm giống nhau nhất. Hai cụm "giống" khi ≥ 75% ô có hợp âm đầu bằng nhau (`chordEquals`). Gom cụm thành nhóm theo kiểu tham lam, so với cụm đầu tiên của nhóm. Các cụm liền nhau cùng nhóm gộp lại thành một đoạn. Đặt tên:
  - Nhóm lặp ≥ 2 lần có năng lượng trung bình cao nhất → `Điệp khúc`.
  - Các nhóm khác đánh số theo lần xuất hiện đầu: `Đoạn 1`, `Đoạn 2`…
  - Cụm đầu không lặp và năng lượng < 0.8 × trung vị → `Dạo đầu`. Cụm cuối không lặp → `Kết`.
  - Cả bài chỉ có một nhóm → một đoạn `Vòng hợp âm`.

- [ ] **Step 5: Chạy** `npx vitest run tests/analysis`. Kỳ vọng: PASS.

- [ ] **Step 6: Viết test tích hợp lỗi** `tests/analysis/pipeline.test.ts`. Nạp Essentia trong Node bằng `createRequire(import.meta.url)('essentia.js')` (`{Essentia, EssentiaWASM}`). `tests/helpers/synth.ts` tạo âm 44,1 kHz: mỗi nốt là sóng sin cộng 3 họa âm, kèm tiếng click ở mỗi beat.
  ```ts
  test('synthetic C-G-Am-F at 120 BPM', () => {
    const audio = synthProgression(['C','G','Am','F','C','G','Am','F'], {bpm:120, beatsPerChord:4});
    const r = analyze(audio, 44100, ess);
    expect(Math.abs(r.bpm! - 120)).toBeLessThan(4);
    expect(keySymbol(r.key)).toBe('C');
    const bars = r.sections.flatMap(s => s.bars).map(b => chordSymbol(b.chords[0].chord, r.key));
    expect(bars.filter(x => x !== '–').slice(0, 4)).toEqual(['C','G','Am','F']);
  }, 60_000);
  test('too short throws', () => expect(() => analyze(new Float32Array(44100*3), 44100, ess)).toThrow(AnalysisError));
  test('beatless fallback grid', () => {
    const r = analyze(synthDrone('C', 20), 44100, ess);   // nốt kéo dài, không có click
    expect(r.bpm).toBeNull(); expect(r.sections.length).toBeGreaterThan(0);
  }, 60_000);
  ```

- [ ] **Step 7: Chạy** `npx vitest run tests/analysis/pipeline.test.ts`. Kỳ vọng: FAIL.

- [ ] **Step 8: Cài đặt `essentiaFeatures.ts`, `beatsync.ts`, `pipeline.ts`.**
  - Rhythm: `RhythmExtractor2013(signal, 208, 'degara', 40)`, lấy `bpm` và `ticks`.
  - Key: `KeyExtractor(signal, …, profileType 'edma')`. Hai tham số profile và method đưa vào `PARAMS` (`rhythmMethod`, `keyProfile`).
  - Chroma: dùng `FrameGenerator`, khung 4096, hop 2048, Windowing hann, Spectrum, SpectralPeaks (60 đỉnh, 80 đến 5000 Hz), HPCP (size 12, referenceFrequency 440, normalized `unitMax`). Bin 0 của HPCP là A, nên phải xoay: `chromaC[i] = hpcp[(i + 3) % 12]`. Năng lượng là RMS của khung.
  - Đặt các tham số khung/HPCP trong `PARAMS`.
  - **Gọi `.delete()` trên mọi vector WASM sau khi dùng** để tránh rò bộ nhớ, rất quan trọng trên iPhone.
  - `analyze`: dưới 5 giây thì ném `AnalysisError('too-short')`. Ít hơn 8 beat thì dùng `fallbackBeats` và `bpm = null`. Gọi `beatSync` (lấy trung bình chroma các khung trong mỗi beat), rồi `decodeChords` (truyền tone), `detectMeter`, `groupBars`, năng lượng ô = trung bình năng lượng beat, `detectSections`. BPM làm tròn số nguyên. Gọi `onProgress` mỗi giai đoạn.

- [ ] **Step 9: Chạy** `npm test`. Kỳ vọng: PASS toàn bộ.

- [ ] **Step 10: Commit** `feat: bars, meter, sections and essentia pipeline`

---

### Task 6: Giải mã âm thanh, worker, và giao diện chính

**Files:**
- Create: `src/audio/decode.ts`, `src/analysis/worker.ts`, `src/ui/render.ts`, `src/ui/styles.css`, `src/main.ts`; Modify: `index.html`
- Test: `tests/audio/decode.test.ts`

**Interfaces:**
- Consumes: `analyze`, `AnalysisError`, `ERROR_TEXT`, `buildDisplay`, `setTranspose`, `toText`.
- Produces:
  ```ts
  // audio/decode.ts
  export const MAX_BYTES = 100 * 1024 * 1024, MAX_SECONDS = 15 * 60, SAMPLE_RATE = 44100;
  export function checkFileSize(bytes: number): void;          // ném AnalysisError('too-big')
  export function checkDuration(seconds: number): void;        // ném 'too-long'
  export async function decodeToMono(file: File, ctx?: BaseAudioContext): Promise<Float32Array>;
  // lỗi decodeAudioData → AnalysisError('decode')
  // worker message: vào {type:'analyze', samples} (transfer); ra {type:'progress', stage, fraction} | {type:'done', result} | {type:'error', code}
  ```

- [ ] **Step 1: Viết test lỗi:**
  ```ts
  test('guards size and duration', () => {
    expect(() => checkFileSize(101 * 1024 * 1024)).toThrow(expect.objectContaining({code:'too-big'}));
    expect(() => checkDuration(15 * 60 + 1)).toThrow(expect.objectContaining({code:'too-long'}));
    expect(() => checkDuration(240)).not.toThrow();
  });
  test('decode failure maps to friendly error', async () => {
    const ctx = { decodeAudioData: () => Promise.reject(new Error('bad')) } as unknown as BaseAudioContext;
    await expect(decodeToMono(new File([new Uint8Array(10)], 'x.jpg'), ctx)).rejects.toMatchObject({code:'decode'});
  });
  ```

- [ ] **Step 2: Chạy** `npx vitest run tests/audio`. Kỳ vọng: FAIL. **Step 3:** Cài đặt `decode.ts`: `decodeAudioData`, rồi render qua `OfflineAudioContext(1, ceil(duration*44100), 44100)` để vừa trộn mono vừa đổi về 44,1 kHz. **Step 4:** `npm test`. Kỳ vọng: PASS.

- [ ] **Step 5: Worker.** `worker.ts` nạp `essentia-wasm.es.js` và `essentia.js-core.es.js` từ `essentia.js/dist/` một lần (lười, khi có message đầu tiên), gọi `analyze`, rồi gửi message theo giao thức trên. `AnalysisError` gửi `code`, lỗi khác gửi `'failed'`. Tạo worker bằng `new Worker(new URL('./analysis/worker.ts', import.meta.url), {type:'module'})`.

- [ ] **Step 6: Giao diện** (`render.ts` dựng DOM từ `DisplayModel`, `main.ts` giữ state):
  - **Màn thả file:** tiêu đề `EnChord`, vùng `Thả file nhạc vào đây hoặc bấm để chọn` (`<input type=file accept="audio/*,.mp3,.m4a,.wav">`), dòng nhỏ `File nhạc không rời khỏi máy bạn.`
  - **Đang phân tích:** tên file, thanh tiến độ, nhãn giai đoạn: `Đang đọc file…`, `Đang tìm nhịp…`, `Đang tìm tone…`, `Đang nghe hợp âm…`, `Đang chia đoạn…`.
  - **Lỗi:** hiện `ERROR_TEXT[code]` kèm nút `Chọn bài khác`, quay về màn thả file.
  - **Kết quả:**
    - Tên bài (tên file bỏ đuôi), `Tone gốc: {originalKeyName} · {bpmText} · {meter}`.
    - Bộ chuyển tone `−` / `Chuyển tone: +2 → Đô trưởng (C)` / `+` / `Về tone gốc`.
    - Hàng nút capo: `Không capo` cùng 3 lựa chọn `Capo 3 · thế G`. Công tắc `Hiện hợp âm thật` chỉ hiện khi đã chọn capo.
    - Dòng `headerLine` in đậm.
    - Mỗi đoạn một khối có tiêu đề, lưới 4 cột. Ô có 2 hợp âm thì chia đôi. Hợp âm `uncertain` vẽ viền đứt kèm dấu `?` nhỏ. Chữ hợp âm ≥ 28px trên màn hẹp.
    - Nút `Tải .txt` (Blob + `<a download="{tên}.txt">`), nút `Chép` (`navigator.clipboard.writeText`, báo `Đã chép`), nút `Phân tích bài khác`.
  - Bố cục một cột, không cuộn ngang ở 375px. Có chế độ tối theo `prefers-color-scheme`.

- [ ] **Step 7: Kiểm tra bằng tay.** Chạy `npm run dev`, mở trên Chrome desktop, thả `D:\Music\Mới Hôm Qua - Grey D.m4a`. Kỳ vọng: thanh tiến độ chạy, ra kết quả có các đoạn. Thử chuyển tone +2, chọn một capo, bật/tắt `Hiện hợp âm thật`, tải .txt và mở xem. Thả một file .jpg đổi đuôi .mp3, kỳ vọng ra thông báo lỗi tiếng Việt. Thu nhỏ cửa sổ về 375px, kỳ vọng không có thanh cuộn ngang.

- [ ] **Step 8: Commit** `feat: decoding, worker and main UI`

---

### Task 7: Đánh giá trên bài thật và tinh chỉnh

**Files:**
- Create: `scripts/analyze-file.ts`, `scripts/compare.ts`, `tests/fixtures/ground-truth/moi-hom-qua.txt`, `tests/fixtures/ground-truth/luon-hang-yeu-anh.txt`, `docs/eval/2026-12-11-eval.md`; Modify: `src/analysis/params.ts`
- Test: `tests/scripts/compare.test.ts`

**Interfaces:**
- Consumes: `analyze`, `toText`, `INITIAL_VIEW`.
- Produces:
  ```ts
  // scripts/compare.ts
  export function parseChordSymbol(s: string): Chord | null;    // "Bb", "A#m7", "Am" … ; ký hiệu ngoài bộ (sus, maj7, /bass) → rút về tam hợp gần nhất
  export function compareSequences(truth: Chord[], got: Chord[]):
    { bestShift: number; jaccard: number; sequenceSimilarity: number };
  // dò cả 12 nửa cung (bản hopamchuan có thể khác tone bản thu); bỏ các hợp âm lặp liền nhau;
  // sequenceSimilarity = 1 − levenshtein / max(len)
  ```

- [ ] **Step 1: Lấy đáp án.** Đọc hai trang https://hopamchuan.com/song/85547/moi-hom-qua/hnamenno_28 và https://hopamchuan.com/song/84306/luon-hang-yeu-anh/hnamenno_28. Mỗi bài ghi một file: dòng đầu là tone, sau đó mỗi đoạn một dòng gồm tên đoạn và chuỗi hợp âm theo thứ tự xuất hiện. Chỉ chép tên hợp âm và tên đoạn, **không chép lời**.

- [ ] **Step 2: Viết test lỗi** cho `compare.ts`:
  ```ts
  test('identical up to transposition', () => {
    const r = compareSequences(syms('C G Am F'), syms('D A Bm G'));
    expect(r.bestShift).toBe(2); expect(r.jaccard).toBe(1); expect(r.sequenceSimilarity).toBe(1);
  });
  test('collapses repeats', () => expect(compareSequences(syms('C C G'), syms('C G')).sequenceSimilarity).toBe(1));
  test('parses out-of-vocabulary', () => expect(parseChordSymbol('Gsus4')).toEqual({root:7,quality:'maj'}));
  ```
  Chạy, kỳ vọng FAIL. Cài đặt. Chạy, kỳ vọng PASS.

- [ ] **Step 3: Script `analyze-file.ts`.** Chạy `ffmpeg -i <file> -f f32le -ac 1 -ar 44100 -` (spawn, đọc stdout) thành `Float32Array`, rồi `analyze` với Essentia Node. In `toText(…, INITIAL_VIEW, tên)`, thời gian từng giai đoạn, tổng thời gian. Có `--truth <file>` thì in thêm kết quả `compareSequences`.

- [ ] **Step 4: Đo mức cơ sở.** Chạy `npm run analyze -- "D:\Music\Mới Hôm Qua - Grey D.m4a" --truth tests/fixtures/ground-truth/moi-hom-qua.txt`, và tương tự với `Luôn Hằng Yêu Anh - VSTRA Tyronee.m4a`. Ghi vào `docs/eval/2026-12-11-eval.md`: tone app đoán so với đáp án, BPM, jaccard, sequenceSimilarity, thời gian chạy.

- [ ] **Step 5: Tinh chỉnh `PARAMS`**, tối đa khoảng 10 lượt, mỗi lượt đổi một nhóm tham số: `selfTransition`, `seventhPenalty`, `keyBonus`, `keyProfile` (`edma`/`temperley`/`bgate`), các tham số HPCP. Dừng khi cả hai bài đúng tone (sau khi xét `bestShift`) và jaccard ≥ 0.7, hoặc khi hết lượt. Mỗi lượt ghi một dòng vào báo cáo. Sau mỗi lần đổi chạy `npm test`: test tổng hợp ở Task 5 vẫn phải PASS.

- [ ] **Step 6: Commit** `feat: evaluation scripts and tuned parameters`, kèm báo cáo. Báo cho chủ app các số liệu và file .txt của hai bài để **chủ app nghe thử và chốt bằng tai**. Đây là tiêu chí cuối cùng theo spec.

---

### Task 8: Nghe lại có tô sáng

**Files:**
- Create: `src/ui/player.ts`; Modify: `src/main.ts`, `src/ui/render.ts`, `src/ui/styles.css`

**Interfaces:**
- Consumes: `findBarAt`, `DisplayModel`.
- Produces: `export function createPlayer(file: File, onBar: (index: number) => void): { play(): void; pause(): void; seek(t: number): void; destroy(): void; el: HTMLElement }`

- [ ] **Step 1: Cài đặt.**
  - Thanh phát cố định ở đáy: nút phát/dừng, thanh thời gian kéo được, `mm:ss / mm:ss`.
  - Dùng `<audio>` với `URL.createObjectURL(file)`. Gọi `revokeObjectURL` khi `destroy` (lúc chọn bài khác).
  - Mỗi `requestAnimationFrame` khi đang phát thì gọi `findBarAt`. Index đổi thì gọi `onBar`, `render` thêm class `current` cho ô đó.
  - Ô đang phát nằm ngoài màn hình thì `scrollIntoView({block:'center', behavior:'smooth'})`. Người dùng tự cuộn thì ngưng tự cuộn 4 giây.
  - Chạm vào một ô thì `seek(bar.start)` rồi `play()`.
  - Chừa chỗ cho thanh phát để nó không che ô cuối.

- [ ] **Step 2: Kiểm tra bằng tay** trên Chrome desktop, chế độ giả lập iPhone. Phát "Mới Hôm Qua", kỳ vọng ô sáng chạy theo nhạc, chạm vào ô giữa bài thì nhảy đúng chỗ. Chuyển tone hoặc chọn capo khi đang phát, kỳ vọng nhạc không bị ngắt và ô sáng vẫn đúng.

- [ ] **Step 3: Chạy** `npm test && npm run build`. Kỳ vọng: PASS, build không lỗi.

- [ ] **Step 4: Commit** `feat: playback with chord highlighting`

---

### Task 9: Đưa lên GitHub Pages và thử trên iPhone

**Files:**
- Create: `.github/workflows/deploy.yml`

- [ ] **Step 1: Workflow** chạy khi push lên `main`: `actions/checkout@v4`, `actions/setup-node@v4` (node 24, cache npm), `npm ci`, `npm test`, `npm run build`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3` (`dist`), `actions/deploy-pages@v4`. Quyền: `pages: write`, `id-token: write`.

- [ ] **Step 2: Kết nối GitHub (cần chủ app).** Hỏi chủ app trước khi cài `gh` bằng `winget install GitHub.cli`. Chủ app tự chạy `! gh auth login` để đăng nhập tài khoản `ennonamhoang28`. Sau đó chạy `gh repo create ennonamhoang28/EnChord --public --source . --push` và `gh api -X POST repos/ennonamhoang28/EnChord/pages -f build_type=workflow`.

- [ ] **Step 3: Kiểm tra.** Chạy `gh run watch`, kỳ vọng workflow xanh. Mở https://ennonamhoang28.github.io/EnChord/, kỳ vọng thấy màn thả file.

- [ ] **Step 4: Thử trên iPhone (chủ app làm, Claude hướng dẫn).** Chép "Mới Hôm Qua" vào app Tệp (Files) hoặc iCloud, mở link trên Safari, thả file vào. Ghi lại: thời gian phân tích (mục tiêu < khoảng 1 phút), nghe lại có tô sáng, chuyển tone, capo, tải .txt. Có lỗi gì thì ghi vào `docs/eval/2026-12-11-eval.md` và sửa.

- [ ] **Step 5: Commit** `ci: deploy to GitHub Pages`, rồi push.
