import { formatTime } from './viewModel';

export interface Player {
  play(): void;
  pause(): void;
  seek(t: number): void;
  /** Give the player the bar lookup (t -> bar index, -1 if none). */
  setLocator(fn: (t: number) => number): void;
  destroy(): void;
  el: HTMLElement;
}

export function createPlayer(file: File, onBar: (index: number) => void): Player {
  const url = URL.createObjectURL(file);
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = url;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn primary play';
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0'; range.max = '0'; range.step = '0.1'; range.value = '0';
  range.setAttribute('aria-label', 'Thời gian');
  const time = document.createElement('span');
  time.className = 'ptime';
  const el = document.createElement('div');
  el.className = 'playerbar';
  el.append(btn, range, time);

  let locate: (t: number) => number = () => -1;
  let last = -2;
  let raf = 0;
  let dragging = false;

  const setBar = (i: number) => { if (i !== last) { last = i; onBar(i); } };
  const dur = () => (Number.isFinite(audio.duration) ? audio.duration : 0);

  function refreshUi() {
    btn.textContent = audio.paused ? '▶' : '❚❚';
    btn.setAttribute('aria-label', audio.paused ? 'Phát' : 'Dừng');
    if (!dragging) range.value = String(audio.currentTime);
    time.textContent = `${formatTime(audio.currentTime)} / ${formatTime(dur())}`;
  }
  function tick() {
    refreshUi();
    setBar(locate(audio.currentTime));
    raf = audio.paused ? 0 : requestAnimationFrame(tick);
  }
  function startLoop() { if (!raf) raf = requestAnimationFrame(tick); }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }

  audio.addEventListener('loadedmetadata', () => { range.max = String(dur()); refreshUi(); });
  audio.addEventListener('durationchange', () => { range.max = String(dur()); refreshUi(); });
  audio.addEventListener('play', startLoop);
  audio.addEventListener('pause', () => { stopLoop(); refreshUi(); });
  audio.addEventListener('seeked', () => { refreshUi(); setBar(locate(audio.currentTime)); });
  audio.addEventListener('ended', () => {
    stopLoop();
    refreshUi();
    setBar(-1);
  });

  const play = () => { void audio.play().catch(() => refreshUi()); };
  const pause = () => audio.pause();
  btn.addEventListener('click', () => (audio.paused ? play() : pause()));
  range.addEventListener('input', () => {
    dragging = true;
    audio.currentTime = Number(range.value);
    time.textContent = `${formatTime(audio.currentTime)} / ${formatTime(dur())}`;
  });
  range.addEventListener('change', () => { dragging = false; refreshUi(); });
  refreshUi();

  return {
    el, play, pause,
    seek(t) { audio.currentTime = Math.max(0, t); },
    setLocator(fn) { locate = fn; last = -2; },
    destroy() {
      stopLoop();
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(url);
      el.remove();
    },
  };
}
