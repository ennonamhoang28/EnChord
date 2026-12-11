// Every tunable constant lives here (Task 7 tunes this file).
export const PARAMS = {
  seventhPenalty: 0.05, // subtracted from cosine score of 7 and m7 (Task 7: 0.06 -> 0.05)
  keyBonus: 0.035, // added for chords diatonic to the key (Task 7: 0.03 -> 0.035; 0.045+ hurts)
  selfTransition: 0.9, // probability of keeping the chord on the next beat
  emissionSharpness: 10, // emission log = sharpness * score (brief said 20, but then the brief's blip test fails: switch cost 2*6.07 < 20*0.83)
  silenceEnergy: 0.01, // beat RMS below this -> N
  uncertainMargin: 0.02,
  uncertainMinScore: 0.6,
  // chord template weights
  weightRoot: 1.0,
  weightThird: 1.0,
  weightFifth: 0.8,
  weightSeventh: 0.6,
  // Essentia feature extraction (Task 5)
  rhythmMethod: 'degara', // RhythmExtractor2013 method
  rhythmMinTempo: 40,
  rhythmMaxTempo: 208,
  keyProfile: 'temperley', // KeyExtractor profileType (Task 7: edma gave Eb for an Ab song, temperley/bgate/shaath right on both)
  frameSize: 4096, // chroma frame (samples)
  hopSize: 2048,
  windowType: 'hann',
  peaksMax: 60, // SpectralPeaks maxPeaks
  peaksMinHz: 80,
  peaksMaxHz: 5000,
  hpcpSize: 12,
  hpcpReferenceHz: 440,
  hpcpNormalized: 'unitMax',
  // Beatless detection: fewer than minBeats ticks, or an onset rate (Essentia OnsetRate, onsets/s)
  // below minOnsetRate, means the ticks are spurious (degara emits a regular grid even on a drone:
  // ~96 BPM on a sustained note) -> fixed grid of fallbackBeatSeconds with bpm = null.
  minBeats: 8,
  minOnsetRate: 0.5, // synthetic drone ~0.05/s, clicked progression ~2/s
  fallbackBeatSeconds: 0.5,
  minDurationSeconds: 5,
};
