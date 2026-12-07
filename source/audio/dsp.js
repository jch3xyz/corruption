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

// --- The grain layer (round 10; John, 2026-12-06: "granular audio" — hold,
// cloud, stutter and pitch scatter) -----------------------------------------
//
// A short memory of whatever it is given, replayed as overlapping windowed
// grains: out = cos·in + sin·grains(in). The grains are made of nothing but
// the input, so this is still a process done to the audio.
//
// WHERE it sits is the worklet's business, and it moved. It was built in
// front of the body (the grains fed the metal); John heard that and said
// "grains should go after the body after all" — after EVERYTHING, he chose
// (2026-12-07): the layer is now the last thing before the soft clip, and
// its input is the FINISHED sound, body and wash together. So a stutter
// stutters what is heard, a hold freezes what is heard, and the body and
// the smear keep running underneath, unheard at grain 1 and current when
// the knob comes back down. This module did not change for the move, except
// for the slew on the amount (below): a jump in it used to be swallowed by
// the body's ring; at the output it would be a click.
//
// It is neither of the two retired audio designs, on purpose. `audio-v1`
// SORTED spectral grains (the pixel sort's grammar, mirrored): nothing here
// is ordered or compared — grains are drawn by position, at random. The
// timebase engine (tag `audio-bakeoff`) was a 45 s reservoir whose
// lag-controlled heads REPLACED the body: this replaces nothing — a layer
// over the finished sound, a 3 s memory of the piece's own output, 0 at
// rest, and at 0 it does not exist.
//
// One mechanism, four sounds:
//   scatter 0, not held  every grain reads the latest slice: the input,
//                        one grain-length late (Hann at overlap 2 sums to 1)
//   scatter up           grains start anywhere in the last seconds: the CLOUD
//   hold                 the buffer stops recording: the FREEZE; with scatter
//                        0 and a short size the one slice repeats, at half
//                        the grain length: the STUTTER
//   pitch                a share of the grains play off-speed (an octave
//                        down, an octave up, a fifth up): the SHIMMER

export const GRAIN_BUFFER_S = 3; // the memory: 576 kB per channel at 48 kHz
export const GRAIN_VOICES = 16; // overlap tops out at 8; jitter and long tails need the rest
export const GRAIN_SIZE_MIN_MS = 10;
export const GRAIN_SIZE_MAX_MS = 500;
export const GRAIN_RATES = [0.5, 2, 1.5]; // octave down, octave up, a fifth up
export const GRAIN_RELEASE_S = 0.2; // the mute gate's fade, each way
export const GRAIN_SLEW_S = 0.02; // the amount moves this fast at most: 0 ↔ 1 in 20 ms
export const GRAIN_SEED = 0x9e3779b9;

const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0); // NaN → 0

// mulberry32: small, fast, and the same sequence on every machine — two
// renders of the same input are bit-identical (the harness pins it).
export function grainPrng(seed = GRAIN_SEED) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How many grains sound at once: 2 where they all read the same slice (the
// least that tiles a Hann window), up to 8 for a dense cloud.
export const grainOverlap = (scatter) => 2 + 6 * clamp01(scatter);

// The level law. At scatter 0 the grains are coherent copies and Hann at
// overlap 2 sums to exactly 1. Anywhere above it they are drawn from
// different moments, so their POWERS add: N overlapping Hann grains carry
// N · mean(hann²) = 0.375·N of the source's power. Measured, not assumed —
// the harness holds the layer within ±3 dB of its input across the range.
export const grainGain = (scatter) =>
  clamp01(scatter) > 0 ? 1 / Math.sqrt(0.375 * grainOverlap(scatter)) : 1;

// Grain length in samples, even (so half a grain is a whole number of
// samples and overlap 2 tiles exactly).
export function grainLength(sizeMs, sampleRate) {
  const ms = Number.isFinite(sizeMs) ? Math.min(GRAIN_SIZE_MAX_MS, Math.max(GRAIN_SIZE_MIN_MS, sizeMs)) : 120;
  return Math.max(4, 2 * Math.round((ms / 1000) * sampleRate * 0.5));
}

export class GrainLayer {
  constructor(sampleRate, channels, seed = GRAIN_SEED) {
    this.sr = sampleRate;
    this.channels = channels;
    this.len = Math.ceil(GRAIN_BUFFER_S * sampleRate);
    this.bufs = [];
    for (let c = 0; c < channels; c++) this.bufs.push(new Float32Array(this.len));
    this.w = 0; // the next sample to be written
    this.filled = 0; // valid samples behind the write head (≤ len)
    this.frozen = false; // a hold that has what it needs: nothing is recording
    this.rand = grainPrng(seed);
    const V = GRAIN_VOICES;
    this.vOn = new Uint8Array(V);
    this.vPos = new Float64Array(V); // read position, in buffer samples (wrapped on read)
    this.vRate = new Float64Array(V);
    this.vAge = new Int32Array(V); // samples played
    this.vLen = new Int32Array(V); // samples to play
    this.next = 0; // samples until the next grain
    this.warm = 0; // 0 → 1 as the first grains establish: the input covers the gap
    this.env = 1; // the mute gate: 1 open, 0 released
    this.g = 0; // the amount in force, slewed toward the knob (GRAIN_SLEW_S)
    this.gSet = false; // false until the first block: it starts AT the knob
    this.acc = new Float64Array(channels);
  }

  // Forget everything heard: no stale sound may return when the layer does.
  // (The memory is not wiped — `filled` is what makes it readable.)
  reset() {
    this.w = 0;
    this.filled = 0;
    this.frozen = false;
    this.vOn.fill(0);
    this.next = 0;
    this.warm = 0;
    this.g = 0;
    this.gSet = false;
  }

  get active() {
    return this.filled > 0 || this.warm > 0;
  }

  // The amount actually in force. The worklet keeps the layer running while
  // this is above 0, so a knob pulled to 0 fades out instead of cutting.
  get level() {
    return this.gSet ? this.g : 0;
  }

  // One grain, if the memory holds enough for it. `now` is the write head as
  // of this sample; a grain reads [now − d, now − d + rate·L): never past the
  // head, and never over a sample the recorder is about to replace.
  spawn(now, filled, L, scatter, pitch, recording) {
    if (filled < L + 4) return false;
    let rate = 1;
    if (pitch > 0 && this.rand() < pitch) rate = GRAIN_RATES[Math.min(2, Math.floor(this.rand() * 3))];
    let lo = rate * L + 2;
    let hi = filled - 2 - (recording && rate < 1 ? (1 - rate) * L : 0);
    if (hi < lo) {
      rate = 1; // too little memory for this speed yet: play it straight
      lo = L + 2;
      hi = filled - 2;
    }
    // A whole number of samples back: a grain at speed 1 then reads the
    // memory's own samples, with no interpolation and so no dulling (linear
    // interpolation at a random fraction costs white noise a third of its
    // power — measured, −1.8 dB, before this line).
    const d = Math.round(scatter > 0 ? lo + scatter * this.rand() * (hi - lo) : lo);
    for (let v = 0; v < GRAIN_VOICES; v++) {
      if (this.vOn[v]) continue;
      this.vOn[v] = 1;
      this.vPos[v] = now - d;
      this.vRate[v] = rate;
      this.vAge[v] = 0;
      this.vLen[v] = L;
      return true;
    }
    return true; // every voice busy: this grain is skipped, the schedule holds
  }

  // inBufs → outBufs (which may not alias): cos·in + sin·grains.
  // `open` is the mute gate (false: the grains fade out over GRAIN_RELEASE_S
  // and stay out — a held texture must not outlive the user's mute).
  //
  // The amount is slewed, GRAIN_SLEW_S for the whole range: the layer's
  // output is what is heard, so a knob typed, restored or loaded from a
  // preset must not step it. It STARTS at the knob (the first block after
  // construction or reset does not ramp: `warm` already covers the grains
  // establishing), and while the knob is still it is the knob exactly — the
  // block's own constants below, untouched.
  process(inBufs, outBufs, channels, n, amount, sizeMs, scatter, pitch, hold, open) {
    const target = clamp01(amount);
    if (!this.gSet) {
      this.g = target;
      this.gSet = true;
    }
    const slewing = this.g !== target;
    const gStep = 1 / (GRAIN_SLEW_S * this.sr);
    const sc = clamp01(scatter);
    const pt = clamp01(pitch);
    const L = grainLength(sizeMs, this.sr);
    const len = this.len;
    const interval = Math.max(1, L / grainOverlap(sc));
    const gain = grainGain(sc);
    let g = this.g;
    let wet = Math.sin(g * Math.PI * 0.5) * gain;
    let half = g * Math.PI * 0.5;

    // Record, unless a hold has all it needs. A hold that has captured less
    // than the whole memory keeps listening until it has, so it is never
    // silent for want of material.
    const recording = !hold || this.filled < len;
    // Letting go of a hold: what was frozen is not the recent past, and the
    // seam where recording resumes would click inside any grain that read
    // across it. So the memory starts over — the grains already sounding
    // finish their windows on the old material while the input fades back
    // in under them (warm, below), and new grains come from new sound.
    const filled0 = recording && this.frozen ? 0 : this.filled;
    this.frozen = !recording;
    const w0 = this.w;
    if (recording) {
      for (let c = 0; c < channels; c++) {
        const src = inBufs[c];
        const buf = this.bufs[c];
        let w = w0;
        for (let s = 0; s < n; s++) {
          buf[w] = src[s];
          if (++w === len) w = 0;
        }
      }
      this.w = (w0 + n) % len;
      this.filled = Math.min(len, filled0 + n);
    }

    const acc = this.acc;
    const envStep = 1 / (GRAIN_RELEASE_S * this.sr);
    const warmStep = 1 / L;
    let bad = false;
    for (let s = 0; s < n; s++) {
      const now = recording ? w0 + s + 1 : w0;
      const filled = recording ? Math.min(len, filled0 + s + 1) : filled0;

      if (--this.next <= 0) {
        if (this.spawn(now, filled, L, sc, pt, recording)) {
          this.next += interval * (sc > 0 ? 1 + sc * (this.rand() - 0.5) : 1);
          if (this.next < 1) this.next = 1;
        } else {
          this.next = 1; // nothing to read yet: try again next sample
        }
      }
      // warm slews both ways over one grain length, never steps: a step in
      // the input's gain is a click.
      if (filled >= L + 4) {
        if (this.warm < 1) this.warm = Math.min(1, this.warm + warmStep);
      } else if (this.warm > 0) {
        this.warm = Math.max(0, this.warm - warmStep);
      }

      for (let c = 0; c < channels; c++) acc[c] = 0;
      for (let v = 0; v < GRAIN_VOICES; v++) {
        if (!this.vOn[v]) continue;
        const age = this.vAge[v];
        const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * age) / this.vLen[v]);
        const pos = this.vPos[v];
        const i0 = Math.floor(pos);
        const frac = pos - i0;
        let a = i0 % len;
        if (a < 0) a += len;
        const b = a + 1 === len ? 0 : a + 1;
        for (let c = 0; c < channels; c++) {
          const buf = this.bufs[c];
          acc[c] += win * (buf[a] + (buf[b] - buf[a]) * frac);
        }
        this.vPos[v] = pos + this.vRate[v];
        if (age + 1 >= this.vLen[v]) this.vOn[v] = 0;
        else this.vAge[v] = age + 1;
      }

      if (open) {
        if (this.env < 1) this.env = Math.min(1, this.env + envStep);
      } else if (this.env > 0) {
        this.env = Math.max(0, this.env - envStep);
      }

      if (slewing && g !== target) {
        g = g < target ? Math.min(target, g + gStep) : Math.max(target, g - gStep);
        half = g * Math.PI * 0.5;
        wet = Math.sin(half) * gain;
      }

      // The input keeps the share the grains have not yet taken up, so
      // nothing dips while the first grains establish.
      const dry = g >= 1 && this.warm >= 1 ? 0 : Math.cos(half * this.warm);
      const wg = wet * this.env;
      for (let c = 0; c < channels; c++) {
        const y = dry * inBufs[c][s] + wg * acc[c];
        if (y !== y || y === Infinity || y === -Infinity) bad = true;
        outBufs[c][s] = y;
      }
    }

    this.g = g;

    // Belt and braces: the memory only ever holds what the guarded chain
    // before it produced, so this cannot fire — but a non-finite sample must
    // never reach the output.
    if (bad) {
      for (let c = 0; c < channels; c++) outBufs[c].set(inBufs[c].subarray(0, n));
      this.reset();
    }
  }
}
