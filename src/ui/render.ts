import { ERROR_TEXT, type AnalysisErrorCode } from '../analysis/types';
import { keySymbol } from '../music/notes';
import type { DisplayModel, ViewState } from './viewModel';

type Child = Node | string;
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Record<string, string> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v; else el.setAttribute(k, v);
  }
  el.append(...kids);
  return el;
}

// A file dropped anywhere in the window must never make the browser open it. On the drop
// screen it starts analysis; on every other screen it is ignored.
let windowDrop: ((file: File) => void) | null = null;
let windowDropInstalled = false;
function installWindowDrop(): void {
  if (windowDropInstalled) return;
  windowDropInstalled = true;
  window.addEventListener('dragover', e => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = windowDrop ? 'copy' : 'none';
  });
  window.addEventListener('drop', e => {
    e.preventDefault();
    const f = e.dataTransfer?.files[0];
    if (f && windowDrop) windowDrop(f);
  });
}

export interface HomeHandlers { onFile(file: File): void }
export function renderHome(root: HTMLElement, hl: HomeHandlers): void {
  installWindowDrop();
  windowDrop = f => hl.onFile(f);
  const input = h('input', { type: 'file', accept: 'audio/*,.mp3,.m4a,.wav', class: 'file-input' });
  input.addEventListener('change', () => { const f = input.files?.[0]; if (f) hl.onFile(f); });
  const zone = h('label', { class: 'drop' }, h('span', {}, 'Thả file nhạc vào đây hoặc bấm để chọn'), input);
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', e => {
    e.preventDefault(); e.stopPropagation(); zone.classList.remove('over');
    const f = e.dataTransfer?.files[0]; if (f) hl.onFile(f);
  });
  root.replaceChildren(h('main', { class: 'screen' },
    h('h1', {}, 'EnChord'), zone, h('p', { class: 'note' }, 'File nhạc không rời khỏi máy bạn.')));
}

export const STAGE_LABEL = {
  decode: 'Đang đọc file…',
  rhythm: 'Đang tìm nhịp…',
  key: 'Đang tìm tone…',
  chroma: 'Đang nghe hợp âm…',
  chords: 'Đang nghe hợp âm…',
  sections: 'Đang xếp ô nhịp…',
} as const;
export type ProgressStage = keyof typeof STAGE_LABEL;

export interface ProgressView { update(stage: ProgressStage, fraction: number): void }
export function renderProgress(root: HTMLElement, fileName: string): ProgressView {
  windowDrop = null;
  const bar = h('progress', { max: '1', value: '0' });
  const label = h('p', { class: 'stage' }, STAGE_LABEL.decode);
  root.replaceChildren(h('main', { class: 'screen' },
    h('h1', {}, 'EnChord'), h('p', { class: 'fname' }, fileName), bar, label));
  return {
    update(stage, fraction) {
      bar.value = Math.max(0, Math.min(1, fraction));
      label.textContent = STAGE_LABEL[stage];
    },
  };
}

function button(text: string, onClick: () => void, cls = 'btn', extra: Record<string, string> = {}): HTMLButtonElement {
  const b = h('button', { type: 'button', class: cls, ...extra }, text);
  b.addEventListener('click', onClick);
  return b;
}

export function renderError(root: HTMLElement, code: AnalysisErrorCode, onRetry: () => void): void {
  windowDrop = null;
  root.replaceChildren(h('main', { class: 'screen' },
    h('h1', {}, 'EnChord'),
    h('p', { class: 'error', role: 'alert' }, ERROR_TEXT[code]),
    button('Chọn bài khác', onRetry, 'btn primary')));
}

export interface ResultHandlers {
  onTranspose(delta: number): void;
  onResetTranspose(): void;
  onCapo(capo: number | null): void;
  onShowSounding(v: boolean): void;
  onDownload(): void;
  onCopy(): void;
  onAnother(): void;
}

export function transposeLabel(d: DisplayModel, t: number): string {
  if (t === 0) return `Chuyển tone: 0 (${d.originalKeyName})`;
  const sign = t > 0 ? `+${t}` : `−${Math.abs(t)}`;
  return `Chuyển tone: ${sign} → ${d.keyName}`;
}

export function renderResult(
  root: HTMLElement, title: string, d: DisplayModel, s: ViewState, hl: ResultHandlers,
): { copyButton: HTMLButtonElement } {
  windowDrop = null;
  const capoRow = h('div', { class: 'row wrap' },
    button('Không capo', () => hl.onCapo(null), s.capo === null ? 'btn chip on' : 'btn chip'),
    ...d.capoOptions.map(o =>
      button(`Capo ${o.capo} · thế ${keySymbol(o.shapeKey)}`, () => hl.onCapo(o.capo),
        s.capo === o.capo ? 'btn chip on' : 'btn chip')));
  if (s.capo !== null) {
    const cb = h('input', { type: 'checkbox' });
    cb.checked = s.showSounding;
    cb.addEventListener('change', () => hl.onShowSounding(cb.checked));
    capoRow.append(h('label', { class: 'toggle' }, cb, ' Hiện hợp âm thật'));
  }

  const grid = h('section', { class: 'sheet' }, ...d.rows.map(row => h('div', { class: 'line' },
    h('span', { class: 'time' }, row.time),
    h('div', { class: 'grid' }, ...row.bars.map(b => {
      const cell = h('div', { class: b.labels.length > 1 ? 'bar split' : 'bar', 'data-bar': String(b.index) });
      b.labels.forEach((l, i) => {
        const c = h('span', { class: ['chord', b.uncertain[i] ? 'unsure' : '', l.length > 3 ? 'long' : ''].filter(Boolean).join(' ') }, l);
        if (b.uncertain[i]) c.append(h('sup', {}, '?'));
        cell.append(c);
      });
      return cell;
    })))));

  const copyButton = button('Chép', hl.onCopy);
  root.replaceChildren(h('main', { class: 'screen result' },
    h('h2', { class: 'title' }, title),
    h('p', { class: 'meta' }, `Tone gốc: ${d.originalKeyName} · ${d.bpmText} · ${d.meter}`),
    h('div', { class: 'row transpose' },
      button('−', () => hl.onTranspose(-1), 'btn icon', { 'aria-label': 'Hạ tone' }),
      h('span', { class: 'tlabel' }, transposeLabel(d, s.transpose)),
      button('+', () => hl.onTranspose(1), 'btn icon', { 'aria-label': 'Tăng tone' }),
      button('Về tone gốc', hl.onResetTranspose)),
    capoRow,
    h('p', { class: 'headerline' }, h('strong', {}, d.headerLine)),
    grid,
    h('div', { class: 'row wrap actions' },
      button('Tải .txt', hl.onDownload), copyButton, button('Phân tích bài khác', hl.onAnother))));
  return { copyButton };
}
