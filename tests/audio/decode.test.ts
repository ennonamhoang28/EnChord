import { expect, test } from 'vitest';
import { checkDuration, checkFileSize, decodeToMono } from '../../src/audio/decode';

test('guards size and duration', () => {
  expect(() => checkFileSize(101 * 1024 * 1024)).toThrow(expect.objectContaining({ code: 'too-big' }));
  expect(() => checkFileSize(5 * 1024 * 1024)).not.toThrow();
  expect(() => checkDuration(15 * 60 + 1)).toThrow(expect.objectContaining({ code: 'too-long' }));
  expect(() => checkDuration(240)).not.toThrow();
});

test('decode failure maps to friendly error', async () => {
  const ctx = { decodeAudioData: () => Promise.reject(new Error('bad')) } as unknown as BaseAudioContext;
  await expect(decodeToMono(new File([new Uint8Array(10)], 'x.jpg'), ctx)).rejects.toMatchObject({ code: 'decode' });
});

import { checkMetadataDuration, downmix } from '../../src/audio/decode';

const fakeBuffer = (chans: number[][]) => ({
  numberOfChannels: chans.length,
  length: chans[0].length,
  duration: chans[0].length / 44100,
  sampleRate: 44100,
  getChannelData: (i: number) => Float32Array.from(chans[i]),
}) as unknown as AudioBuffer;

test('downmix averages channels', () => {
  expect(Array.from(downmix(fakeBuffer([[1, 0.5, -1], [0, 0.5, 1]])))).toEqual([0.5, 0.5, 0]);
  expect(Array.from(downmix(fakeBuffer([[0.25, -0.75]])))).toEqual([0.25, -0.75]);
});

test('decodeToMono returns the down-mixed decoded buffer', async () => {
  const buf = fakeBuffer([[1, 1], [0, 0.5]]);
  const ctx = { decodeAudioData: () => Promise.resolve(buf) } as unknown as BaseAudioContext;
  expect(Array.from(await decodeToMono(new File([new Uint8Array(4)], 'a.mp3'), ctx))).toEqual([0.5, 0.75]);
});

test('decodeToMono still rejects too-long after decoding', async () => {
  const buf = { ...fakeBuffer([[0]]), duration: 15 * 60 + 5 } as unknown as AudioBuffer;
  const ctx = { decodeAudioData: () => Promise.resolve(buf) } as unknown as BaseAudioContext;
  await expect(decodeToMono(new File([new Uint8Array(4)], 'a.mp3'), ctx)).rejects.toMatchObject({ code: 'too-long' });
});

test('metadata duration guard rejects long files before decoding', async () => {
  const f = new File([new Uint8Array(4)], 'a.mp3');
  await expect(checkMetadataDuration(f, async () => 60 * 60)).rejects.toMatchObject({ code: 'too-long' });
  await expect(checkMetadataDuration(f, async () => 240)).resolves.toBeUndefined();
  // unknown / unreadable metadata: carry on, the post-decode check is the safety net
  await expect(checkMetadataDuration(f, async () => null)).resolves.toBeUndefined();
  await expect(checkMetadataDuration(f, async () => Infinity)).resolves.toBeUndefined();
  await expect(checkMetadataDuration(f, async () => NaN)).resolves.toBeUndefined();
  await expect(checkMetadataDuration(f, () => Promise.reject(new Error('x')))).resolves.toBeUndefined();
});
