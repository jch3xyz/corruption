// Pure DSP for the audio engine — chrome-free on purpose, importable by the
// worklet, the harness, and any plain page. Everything here is deterministic
// given its inputs; that is what makes tier-1 testing real.

export function rms(buf, start, len) {
  let sum = 0;
  for (let i = start; i < start + len; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / Math.max(1, len));
}

// --- Body engine: the fixed modal table -----------------------------------
//
// Three fundamentals in just intonation × 16 stretched partials → 48 modes.
// The stretch is what makes the bank read as a struck *object*: a comb drags
// in its own integer harmonics and cannot hold it. That is measured, not
// assumed — allpass dispersion in a comb loop was tried (2026-08-13) at K = 0,
// 6 and 12 first-order sections and moved the partials identically, 0.06–0.08 %
// at partial 10 where this table gives 1.98 %, because a first-order allpass
// only disperses near Nyquist and does nothing across 55–1500 Hz. Damping
// references the lowest fundamental so high modes always die faster, one
// global physical law.

export const BODY_FUNDAMENTALS = [55, 82.5, 137.5];
export const BODY_PARTIALS = 16;
export const BODY_STRETCH = 4e-4;
export const BODY_DAMP_EXP = 0.7;

export function modeTable(sampleRate, t60Base) {
  const fLow = BODY_FUNDAMENTALS[0];
  const modes = [];
  for (const f0 of BODY_FUNDAMENTALS) {
    for (let k = 1; k <= BODY_PARTIALS; k++) {
      const f = k * f0 * Math.sqrt(1 + BODY_STRETCH * k * k);
      if (f >= 0.45 * sampleRate) continue; // safety, not expected to fire
      modes.push({
        f,
        t60: t60Base * Math.pow(fLow / f, BODY_DAMP_EXP),
        amp: 1 / Math.sqrt(k), // natural spectral tilt: high partials quieter
      });
    }
  }
  return modes;
}

// (The timebase engine's deflection-field DSP lived here until the bake-off
// verdict — body won. See tag `audio-bakeoff` for lagField/slewLag/heads.)
