// Every tunable constant lives here (Task 7 tunes this file).
export const PARAMS = {
  seventhPenalty: 0.06, // subtracted from cosine score of 7 and m7
  keyBonus: 0.03, // added for chords diatonic to the key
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
  // Task 6 adds: frameSize, hopSize, hpcp*, keyProfile, rhythmMethod
};
