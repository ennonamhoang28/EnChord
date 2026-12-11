import './ui/styles.css';
import type { Stage } from './analysis/pipeline';
import { AnalysisError, type AnalysisErrorCode, type AnalysisResult } from './analysis/types';
import { checkFileSize, checkMetadataDuration, decodeToMono } from './audio/decode';
import { toText } from './ui/exportText';
import { renderError, renderHome, renderProgress, renderResult } from './ui/render';
import { createPlayer, type Player } from './ui/player';
import { buildDisplay, findBarStart, INITIAL_VIEW, makeBarLocator, setTranspose, type ViewState } from './ui/viewModel';

type WorkerOut =
  | { type: 'progress'; stage: Stage; fraction: number }
  | { type: 'done'; result: AnalysisResult }
  | { type: 'error'; code: AnalysisErrorCode };

const root = document.getElementById('app')!;
let worker: Worker | null = null;
let result: AnalysisResult | null = null;
let title = '';
let view: ViewState = INITIAL_VIEW;

let player: Player | null = null;
let currentBar = -1;
let display: ReturnType<typeof buildDisplay> | null = null;
let lastUserScroll = 0;

window.addEventListener('wheel', () => { lastUserScroll = Date.now(); }, { passive: true });
window.addEventListener('touchmove', () => { lastUserScroll = Date.now(); }, { passive: true });

// If the worker goes silent (e.g. iOS kills it without an 'error' event), give up after this long.
const WORKER_SILENCE_MS = 90_000;
let watchdog: ReturnType<typeof setTimeout> | undefined;

function stopWorker() {
  clearTimeout(watchdog);
  watchdog = undefined;
  worker?.terminate();
  worker = null;
}

function destroyPlayer() {
  player?.destroy();
  player = null;
  currentBar = -1;
}

function barEl(i: number): HTMLElement | null {
  return root.querySelector<HTMLElement>(`[data-bar="${i}"]`);
}

function applyCurrent(scroll: boolean) {
  root.querySelectorAll('.bar.current').forEach(e => e.classList.remove('current'));
  if (currentBar < 0) return;
  const el = barEl(currentBar);
  if (!el) return;
  el.classList.add('current');
  if (scroll && Date.now() - lastUserScroll > 4000) {
    const r = el.getBoundingClientRect();
    const bottomLimit = window.innerHeight - 96;
    if (r.top < 0 || r.bottom > bottomLimit) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

root.addEventListener('click', e => {
  const cell = (e.target as Element).closest('[data-bar]');
  if (!cell || !player || !display) return;
  const t = findBarStart(display, Number(cell.getAttribute('data-bar')));
  if (t === null) return;
  player.seek(t);
  player.play();
});

function showHome() {
  stopWorker();
  destroyPlayer();
  result = null;
  renderHome(root, { onFile: start });
}

function showError(code: AnalysisErrorCode) {
  stopWorker();
  destroyPlayer();
  renderError(root, code, showHome);
}

function showResult() {
  if (!result) return;
  const r = result;
  const d = buildDisplay(r, view);
  display = d;
  const ui = renderResult(root, title, d, view, {
    onTranspose: dlt => { view = setTranspose(view, view.transpose + dlt); showResult(); },
    onResetTranspose: () => { view = setTranspose(view, 0); showResult(); },
    onCapo: capo => {
      view = { ...view, capo, showSounding: capo === null ? false : view.showSounding };
      showResult();
    },
    onShowSounding: v => { view = { ...view, showSounding: v }; showResult(); },
    onDownload: () => {
      const blob = new Blob([toText(r, view, title)], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title}.txt`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    onCopy: async () => {
      try {
        await navigator.clipboard.writeText(toText(r, view, title));
        ui.copyButton.textContent = 'Đã chép';
        setTimeout(() => { ui.copyButton.textContent = 'Chép'; }, 1500);
      } catch {
        ui.copyButton.textContent = 'Không chép được';
        setTimeout(() => { ui.copyButton.textContent = 'Chép'; }, 2000);
      }
    },
    onAnother: showHome,
  });
  applyCurrent(false);
}

function startPlayer(file: File) {
  destroyPlayer();
  if (!result) return;
  const p = createPlayer(file, i => { currentBar = i; applyCurrent(true); });
  // Bar timings don't depend on transpose/capo, so one locator serves the whole result.
  p.setLocator(makeBarLocator(buildDisplay(result, INITIAL_VIEW)));
  document.body.append(p.el);
  player = p;
}

// Overall progress: decoding takes the first 10%, the worker's 0..1 fills the rest.
async function start(file: File) {
  stopWorker();
  destroyPlayer();
  title = file.name.replace(/\.[^.]+$/, '').trim() || 'EnChord';
  view = INITIAL_VIEW;
  const prog = renderProgress(root, file.name);
  try {
    checkFileSize(file.size);
    prog.update('decode', 0.02);
    await checkMetadataDuration(file); // reject long files before the memory-heavy decode
    const samples = await decodeToMono(file);
    prog.update('decode', 0.1);
    const w = new Worker(new URL('./analysis/worker.ts', import.meta.url), { type: 'module' });
    worker = w;
    const armWatchdog = () => {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => { if (worker === w) showError('failed'); }, WORKER_SILENCE_MS);
    };
    w.onmessage = (e: MessageEvent<WorkerOut>) => {
      if (worker !== w) return;
      armWatchdog();
      const m = e.data;
      if (m.type === 'progress') prog.update(m.stage, 0.1 + 0.9 * m.fraction);
      else if (m.type === 'done') { result = m.result; stopWorker(); startPlayer(file); showResult(); }
      else showError(m.code);
    };
    w.onerror = () => { if (worker === w) showError('failed'); };
    w.onmessageerror = () => { if (worker === w) showError('failed'); };
    armWatchdog();
    w.postMessage({ type: 'analyze', samples }, [samples.buffer]);
  } catch (err) {
    showError(err instanceof AnalysisError ? err.code : 'failed');
  }
}

showHome();
