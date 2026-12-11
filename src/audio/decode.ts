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

/** Decodes a file to mono Float32 PCM at 44.1 kHz. */
export async function decodeToMono(file: File, ctx?: BaseAudioContext): Promise<Float32Array> {
  let own: AudioContext | null = null;
  let decoder = ctx;
  if (!decoder) {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext || (window as any).webkitAudioContext; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!Ctor) throw new AnalysisError('decode');
    own = new Ctor();
    decoder = own;
  }
  let buffer: AudioBuffer;
  try {
    const data = await file.arrayBuffer();
    buffer = await decodeData(decoder, data);
  } catch {
    throw new AnalysisError('decode');
  } finally {
    if (own) own.close().catch(() => undefined);
  }
  checkDuration(buffer.duration);
  try {
    const Offline: typeof OfflineAudioContext =
      window.OfflineAudioContext || (window as any).webkitOfflineAudioContext; // eslint-disable-line @typescript-eslint/no-explicit-any
    const off = new Offline(1, Math.max(1, Math.ceil(buffer.duration * SAMPLE_RATE)), SAMPLE_RATE);
    const src = off.createBufferSource();
    src.buffer = buffer;
    src.connect(off.destination); // mono destination: browser down-mixes
    src.start();
    const rendered = await off.startRendering();
    return rendered.getChannelData(0);
  } catch {
    throw new AnalysisError('decode');
  }
}
