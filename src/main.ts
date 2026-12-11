import './ui/styles.css';
import type { Stage } from './analysis/pipeline';
import { AnalysisError, type AnalysisErrorCode, type AnalysisResult } from './analysis/types';
import { checkFileSize, decodeToMono } from './audio/decode';
import { toText } from './ui/exportText';
import { renderError, renderHome, renderProgress, renderResult } from './ui/render';
import { buildDisplay, INITIAL_VIEW, setTranspose, type ViewState } from './ui/viewModel';

type WorkerOut =
  | { type: 'progress'; stage: Stage; fraction: number }
  | { type: 'done'; result: AnalysisResult }
  | { type: 'error'; code: AnalysisErrorCode };

const root = document.getElementById('app')!;
let worker: Worker | null = null;
let result: AnalysisResult | null = null;
let title = '';
let view: ViewState = INITIAL_VIEW;

function stopWorker() { worker?.terminate(); worker = null; }

function showHome() {
  stopWorker();
  result = null;
  renderHome(root, { onFile: start });
}

function showError(code: AnalysisErrorCode) {
  stopWorker();
  renderError(root, code, showHome);
}

function showResult() {
  if (!result) return;
  const r = result;
  const d = buildDisplay(r, view);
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
}

// Overall progress: decoding takes the first 10%, the worker's 0..1 fills the rest.
async function start(file: File) {
  stopWorker();
  title = file.name.replace(/\.[^.]+$/, '').trim() || 'EnChord';
  view = INITIAL_VIEW;
  const prog = renderProgress(root, file.name);
  try {
    checkFileSize(file.size);
    prog.update('decode', 0.02);
    const samples = await decodeToMono(file);
    prog.update('decode', 0.1);
    const w = new Worker(new URL('./analysis/worker.ts', import.meta.url), { type: 'module' });
    worker = w;
    w.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === 'progress') prog.update(m.stage, 0.1 + 0.9 * m.fraction);
      else if (m.type === 'done') { result = m.result; stopWorker(); showResult(); }
      else showError(m.code);
    };
    w.onerror = () => showError('failed');
    w.postMessage({ type: 'analyze', samples }, [samples.buffer]);
  } catch (err) {
    showError(err instanceof AnalysisError ? err.code : 'failed');
  }
}

showHome();
