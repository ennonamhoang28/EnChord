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
