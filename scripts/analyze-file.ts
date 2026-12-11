// Usage: npm run analyze -- <audio file> [--truth <ground-truth.txt>] [--json]
// Decodes with ffmpeg (mono 44.1 kHz f32), runs the browser pipeline in Node, prints the chord
// sheet (toText), per-stage timings and, with --truth, the comparison with a hopamchuan sheet.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, extname } from 'node:path';
import { performance } from 'node:perf_hooks';
import { analyze, type Stage } from '../src/analysis/pipeline';
import { chordSymbol, keySymbol, type Chord, type Key } from '../src/music/notes';
import { toText } from '../src/ui/exportText';
import { INITIAL_VIEW } from '../src/ui/viewModel';
import { chordSequence, compareSequences, parseTruth } from './compare';

const RATE = 44100;

function decode(file: string): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-']);
    const chunks: Buffer[] = [];
    let err = '';
    ff.stdout.on('data', (c: Buffer) => chunks.push(c));
    ff.stderr.on('data', (c: Buffer) => (err += c));
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg exited ${code}: ${err}`));
      const buf = Buffer.concat(chunks);
      // copy into an aligned buffer (Buffer.concat may return a slice of a shared pool)
      const out = new Float32Array(Math.floor(buf.length / 4));
      new Uint8Array(out.buffer).set(buf.subarray(0, out.length * 4));
      resolve(out);
    });
  });
}

const relative = (k: Key): Key =>
  k.mode === 'major' ? { tonic: (k.tonic + 9) % 12, mode: 'minor' } : { tonic: (k.tonic + 3) % 12, mode: 'major' };
const sameKey = (a: Key, b: Key) => a.tonic === b.tonic && a.mode === b.mode;

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--truth');
  const ti = args.indexOf('--truth');
  const truthFile = ti >= 0 ? args[ti + 1] : undefined;
  if (!file) {
    console.error('usage: npm run analyze -- <audio file> [--truth <file>] [--json]');
    process.exit(2);
  }

  const t0 = performance.now();
  const samples = await decode(file);
  const tDecode = performance.now() - t0;

  const { Essentia, EssentiaWASM } = createRequire(import.meta.url)('essentia.js');
  const tInit0 = performance.now();
  const ess = new Essentia(EssentiaWASM);
  const tInit = performance.now() - tInit0;

  const marks: [Stage | 'end', number][] = [];
  const tA = performance.now();
  const result = analyze(samples, RATE, ess, (s, f) => marks.push([f === 1 ? 'end' : s, performance.now()]));
  const tAnalyze = performance.now() - tA;

  // diagnostics (not part of the timed pipeline)
  const v = ess.arrayToVector(samples);
  const o = ess.OnsetRate(v);
  const onsetRate: number = o.onsetRate;
  o.onsets.delete();
  v.delete();
  const firstBeat = result.sections[0]?.bars[0]?.start ?? 0;

  const title = basename(file, extname(file));
  console.log(toText(result, INITIAL_VIEW, title));
  console.log('--- timings (ms) ---');
  console.log(`decode (ffmpeg) ${tDecode.toFixed(0)} | essentia init ${tInit.toFixed(0)}`);
  for (let i = 0; i < marks.length - 1; i++) console.log(`${marks[i][0].padEnd(9)} ${(marks[i + 1][1] - marks[i][1]).toFixed(0)}`);
  console.log(`analyze total ${tAnalyze.toFixed(0)} for ${result.duration.toFixed(1)} s of audio`);
  console.log('--- diagnostics ---');
  console.log(`key ${keySymbol(result.key)} | bpm ${result.bpm ?? 'beatless'} | meter ${result.meter} | onsetRate ${onsetRate.toFixed(2)}/s | firstBeat ${firstBeat.toFixed(2)} s`);
  console.log(`sections: ${result.sections.map((s) => `${s.label}(${s.bars.length})`).join(' ')}`);

  if (truthFile) {
    const truth = parseTruth(readFileSync(truthFile, 'utf8'));
    const tChords = truth.sections.flatMap((s) => s.chords);
    const got = chordSequence(result);
    const exact = compareSequences(tChords, got);
    const triads = compareSequences(tChords, got, { triads: true });
    const expectKey: Key = { tonic: (truth.key.tonic + exact.bestShift) % 12, mode: truth.key.mode };
    const keyMatch = sameKey(result.key, expectKey) ? 'exact' : sameKey(result.key, relative(expectKey)) ? 'relative' : 'no';
    console.log('--- comparison ---');
    console.log(`truth key ${keySymbol(truth.key)} +${exact.bestShift} = ${keySymbol(expectKey)} | app ${keySymbol(result.key)} | key match: ${keyMatch}`);
    console.log(`exact : shift ${exact.bestShift} jaccard ${exact.jaccard.toFixed(3)} seqSim ${exact.sequenceSimilarity.toFixed(3)}`);
    console.log(`triads: shift ${triads.bestShift} jaccard ${triads.jaccard.toFixed(3)} seqSim ${triads.sequenceSimilarity.toFixed(3)}`);
    const distinct = (cs: Chord[], k: Key) => [...new Set(cs.map((c) => chordSymbol(c, k)))].join(' ');
    console.log(`truth chords (+shift): ${distinct(tChords.map((c) => ({ ...c, root: (c.root + exact.bestShift) % 12 })), expectKey)}`);
    console.log(`app chords: ${distinct(got, result.key)}`);
    if (args.includes('--json')) {
      console.log(JSON.stringify({ key: keySymbol(result.key), keyMatch, bpm: result.bpm, exact, triads, onsetRate, firstBeat, tAnalyze }));
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
