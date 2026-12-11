import { AnalysisError } from '../analysis/types';

export const MAX_BYTES = 100 * 1024 * 1024;
export const MAX_SECONDS = 15 * 60;
export const SAMPLE_RATE = 44100;

export function checkFileSize(bytes: number): void {
  if (bytes > MAX_BYTES) throw new AnalysisError('too-big');
}

export function checkDuration(seconds: number): void {
  if (seconds > MAX_SECONDS) throw new AnalysisError('too-long');
}

// Works with both promise-based and callback-only decodeAudioData (older Safari).
function decodeData(ctx: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    try {
      const p = ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    } catch (e) {
      reject(e);
    }
  });
}

export const METADATA_TIMEOUT_MS = 5000;

/** Resolves a file's duration in seconds or null when it can't be read. */
export type DurationReader = (file: File) => Promise<number | null>;

/**
 * Reads the duration from an <audio> element's metadata (no full decode). Resolves null on
 * error or after `timeoutMs`; the object URL is always revoked.
 */
export const readMetadataDuration: DurationReader = file =>
  new Promise<number | null>(resolve => {
    let url = '';
    let audio: HTMLAudioElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (d: number | null) => {
      clearTimeout(timer);
      if (audio) {
        audio.onloadedmetadata = null;
        audio.onerror = null;
        audio.removeAttribute('src');
        try { audio.load(); } catch { /* ignore */ }
      }
      if (url) URL.revokeObjectURL(url);
      resolve(d);
    };
    try {
      url = URL.createObjectURL(file);
      audio = document.createElement('audio');
      audio.preload = 'metadata';
      audio.muted = true;
      audio.onloadedmetadata = () => finish(audio!.duration);
      audio.onerror = () => finish(null);
      timer = setTimeout(() => finish(null), METADATA_TIMEOUT_MS);
      audio.src = url;
    } catch {
      finish(null);
    }
  });

/**
 * Rejects with 'too-long' when the metadata duration exceeds MAX_SECONDS, before any decoding.
 * Unknown, non-finite or unreadable durations pass (the post-decode check is the safety net).
 */
export async function checkMetadataDuration(file: File, read: DurationReader = readMetadataDuration): Promise<void> {
  let d: number | null = null;
  try {
    d = await read(file);
  } catch {
    return;
  }
  if (d !== null && Number.isFinite(d)) checkDuration(d);
}

/** Averages all channels into one Float32Array. */
export function downmix(buffer: AudioBuffer): Float32Array {
  const n = buffer.numberOfChannels;
  if (n === 1) return buffer.getChannelData(0);
  const out = new Float32Array(buffer.length);
  for (let c = 0; c < n; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < out.length; i++) out[i] += ch[i];
  }
  for (let i = 0; i < out.length; i++) out[i] /= n;
  return out;
}

/**
 * Decodes a file to mono Float32 PCM at 44.1 kHz. A 44.1 kHz OfflineAudioContext makes
 * decodeAudioData resample straight to the target rate (no hardware-rate copy, no render pass);
 * channels are then averaged in JS.
 */
export async function decodeToMono(file: File, ctx?: BaseAudioContext): Promise<Float32Array> {
  let decoder = ctx;
  if (!decoder) {
    const Offline: typeof OfflineAudioContext | undefined =
      window.OfflineAudioContext || (window as any).webkitOfflineAudioContext; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!Offline) throw new AnalysisError('decode');
    try {
      decoder = new Offline(1, 1, SAMPLE_RATE);
    } catch {
      throw new AnalysisError('decode');
    }
  }
  let buffer: AudioBuffer;
  try {
    const data = await file.arrayBuffer();
    buffer = await decodeData(decoder, data);
  } catch {
    throw new AnalysisError('decode');
  }
  checkDuration(buffer.duration);
  try {
    return downmix(buffer);
  } catch {
    throw new AnalysisError('decode');
  }
}
