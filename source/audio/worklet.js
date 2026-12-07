// The DEFLECTION audio processor: a fixed resonant body struck by the
// stream, smeared by a recirculating feedback layer — and, since round 10,
// the finished sound optionally broken into grains. The bake-off verdict
// (John, 2026-08-11): body + continuous exciter won; the timebase engine is
// preserved at tag `audio-bakeoff`, never resurrected by accident.
//
//   body — 48 modal resonators (stretched partials over three just
//          fundamentals); the browsing only decides when and how hard the
//          body is driven. Identity lives in the apparatus, not the source.
//   smear — the body's output recirculating through a 0.35 s delay line.
//   grain — optional, 0 at rest (dsp.js GrainLayer): a 3 s memory of the
//          FINISHED sound (body + smear, pre-clip) replayed as overlapping
//          grains and mixed against it, last before the soft clip. It was
//          built in front of the body; John heard it there and moved it
//          (2026-12-07: "grains should go after the body after all" — after
//          everything). The body and the smear run underneath it always.
//
//   stream → body → smear → [grain] → soft clip → silence gate
//
// Discipline (from the multiple-perspectives run):
// - non-finite guards on everything entering recursive state;
// - silence in → silence out is enforced by an output gate, exact zeros;
// - process() must never throw: a dead processor is permanently silent
//   media, which violates "never break the page".

import { rms, modeTable, GrainLayer } from './dsp.js';

const PRESENCE_OPEN_DB = -55;
const PRESENCE_CLOSE_DB = -65;
const PRESENCE_CLOSE_S = 0.2;
const MUTE_FLOOR = 1e-4; // −80 dBFS
const BODY_STATE_CAP = 0.35; // per-mode amplitude bound (hard backstop)
const BODY_OUT_GAIN = 0.4;
const BODY_CONT_BOOST = 4; // continuous-path peak gain = amp × this

// The resting state, kept equal to params.js DEFAULTS through graph.js's
// workletParams() (the audio harness renders both and compares them bit for
// bit). The values are John's gallery settings (2026-12-06): the body at
// full, no dry, a loud wash with a trace of wobble.
const DEFAULT_PARAMS = {
  direct: 0, // the source's own level INSIDE the DSP, summed with the body.
  //           0 = only the body is heard, rung by the source; up = the
  //           source itself comes through (a played knob since round 9)
  bodyMix: 2, // how loud the resonant part sits (0–2)
  sustain: 12,
  drive: 1.0,
  fb: true,
  fbDecay: 0.999,
  fbReturn: 0.75, // wash level as a FRACTION OF THE LOOP GAIN. Split from
  //                 the tail on 2026-08-13 because one number used to set
  //                 both the tail length and the wash level: at loop gain
  //                 0.95 the wash settles ~1/(1−g) ≈ 20× over what feeds it.
  //                 1 is exactly that old behaviour.
  fbClear: false, // smear runs continuous by default: gain < 1 IS its decay
  fbClearS: 1, // when clearing: fade the wash over ~this long; 0 = hard cut
  wobble: 0.01, // delay wobble depth, 0..0.4; 0 = a static echo stack
  clearMinS: 1, // when clearing: the smear's own keyframe window —
  clearMaxS: 60, // decoupled from the visual reset rhythm (2026-08-12)
  // The grain layer (round 10). 0 = it does not run and nothing is
  // allocated: the processor is the one it was, sample for sample.
  grain: 0, // how much of the finished sound is grains of itself (equal-power against it)
  grainSize: 120, // grain length, ms (10–500)
  grainScatter: 0.3, // 0 = every grain reads the latest slice · 1 = anywhere in the memory
  grainPitch: 0, // the share of grains played off-speed (−8ve, +8ve, +5th)
  grainHold: false, // stop recording: the grains keep playing what is held
};

// --- Engine: fixed resonant body ------------------------------------------

class BodyEngine {
  constructor(sr, channels, p) {
    this.sr = sr;
    this.channels = channels;
    this.sustain = p.sustain;
    this.modes = modeTable(sr, this.sustain);
    const n = this.modes.length;
    this.a1 = new Float64Array(n);
    this.a2 = new Float64Array(n);
    this.gCont = new Float64Array(n); // peak-normalized (resonz): drones bounded
    this.y1 = []; // per channel per mode
    this.y2 = [];
    this.x1 = new Float64Array(channels); // exciter history for the resonz zeros
    this.x2 = new Float64Array(channels);
    for (let c = 0; c < channels; c++) {
      this.y1.push(new Float64Array(n));
      this.y2.push(new Float64Array(n));
    }
    this.coeffsDirty = true;
  }

  setSustain(s) {
    if (s === this.sustain) return;
    this.sustain = s;
    this.coeffsDirty = true;
  }

  // The continuous drive wants the constant-peak-gain resonz form — a plain
  // two-pole's low-frequency skirt lets one sustained tone pin all 48 modes
  // at their caps and the sum rails the clip (harness-caught). The (1 − z⁻²)
  // zeros kill that skirt, so continuous input excites only its sympathetic
  // partials.
  refreshCoeffs() {
    const table = modeTable(this.sr, this.sustain);
    for (let i = 0; i < table.length; i++) {
      const m = table[i];
      const r = Math.pow(10, -3 / (m.t60 * this.sr));
      const w = (2 * Math.PI * m.f) / this.sr;
      this.a1[i] = 2 * r * Math.cos(w);
      this.a2[i] = r * r;
      this.gCont[i] = ((m.amp * (1 - r * r)) / 2) * BODY_CONT_BOOST;
    }
    this.coeffsDirty = false;
  }

  reset() {
    for (const y of this.y1) y.fill(0);
    for (const y of this.y2) y.fill(0);
    this.x1.fill(0);
    this.x2.fill(0);
  }

  process(inBufs, outBufs, channels, n, p) {
    if (this.coeffsDirty) this.refreshCoeffs();
    const nModes = this.a1.length;
    const drive = p.drive;
    // The bank is a FILTER, not a synth: the direct signal is summed with the
    // resonators, so the source passes through the apparatus instead of only
    // driving it. `direct` is deliberately not scaled by `drive` — drive is
    // strike force into the modes, not a level for the transmission. Where
    // `direct` RESTS is John's call: 0 since 2026-12-06 (only the bank is
    // heard — still a filter of the stream, since the drive is continuous).
    const direct = p.direct ?? DEFAULT_PARAMS.direct;
    const bodyMix = p.bodyMix ?? DEFAULT_PARAMS.bodyMix;
    for (let s = 0; s < n; s++) {
      // The stream drives the body always, bounded by resonz normalization
      // + caps.
      for (let c = 0; c < channels; c++) {
        const xin = inBufs[c][s];
        const x = xin * drive;
        const xz = x - this.x2[c]; // resonz numerator (1 − z⁻²)
        this.x2[c] = this.x1[c];
        this.x1[c] = x;
        const y1 = this.y1[c];
        const y2 = this.y2[c];
        const g = this.gCont;
        let sum = 0;
        for (let i = 0; i < nModes; i++) {
          // The cap is per-sample: a resonantly driven mode grows several
          // × per 128-sample block, so a block-rate cap would let the
          // output rail the clip between checks (harness-caught).
          let y = this.a1[i] * y1[i] - this.a2[i] * y2[i] + g[i] * xz;
          if (y > BODY_STATE_CAP) y = BODY_STATE_CAP;
          else if (y < -BODY_STATE_CAP) y = -BODY_STATE_CAP;
          y2[i] = y1[i];
          y1[i] = y;
          sum += y;
        }
        outBufs[c][s] = direct * xin + bodyMix * sum * BODY_OUT_GAIN;
      }
    }
    // Block-rate state hygiene: flush denormals, purge non-finite.
    for (let c = 0; c < channels; c++) {
      const y1 = this.y1[c];
      const y2 = this.y2[c];
      for (let i = 0; i < nModes; i++) {
        const a = y1[i];
        const b = y2[i];
        if (!Number.isFinite(a) || !Number.isFinite(b)) {
          y1[i] = 0;
          y2[i] = 0;
        } else if (Math.abs(a) < 1e-18 && Math.abs(b) < 1e-18) {
          y1[i] = 0;
          y2[i] = 0;
        }
      }
    }
  }
}

// --- Feedback/smear layer ---------------------------------------------------
//
// A LAYER, not a mode (ported intact from the first audio phase): the body's
// output recirculates through a 0.35 s delay line whose read point wobbles
// on a 0.1 Hz LFO, tanh-clipped on write-back. Continuous by default — its
// loop gain (< 1) is its own decay; the optional keyframe clear rides the
// shared visual reset rhythm when enabled.

class FeedbackLayer {
  constructor(sr, channels) {
    this.sr = sr;
    this.channels = channels;
    this.len = Math.ceil(2 * sr);
    this.lines = Array.from({ length: channels }, () => new Float32Array(this.len));
    this.w = 0;
    this.phase = 0;
    this.nextResetAt = -1; // scheduled on first process (needs params)
    this.clearEnv = 1; // keyframe fade: echo return × this while clearing
    this.clearing = false;
    this.pendingFill = false;
  }

  reset() {
    for (const line of this.lines) line.fill(0);
    this.nextResetAt = -1;
    this.clearEnv = 1;
    this.clearing = false;
    this.pendingFill = false;
  }

  scheduleReset(p) {
    const minS = p.clearMinS ?? 1;
    const maxS = Math.max(minS, p.clearMaxS ?? 60);
    return currentFrame + (minS + Math.random() * (maxS - minS)) * this.sr;
  }

  process(bufs, channels, n, p) {
    // fbDecay 0.8..0.999 → loop gain 0.5..0.95 (the visual decay knob's
    // range, so the knob feels like the same knob). The loop gain sets the
    // TAIL and nothing else since 2026-08-13; how loud the wash sits under the
    // direct sound is `fbReturn`, a fraction of it. They were one number, and
    // that is why the piece sounded the same on every video: at gain 0.95 the
    // recirculating wash settles ~1/(1−g) ≈ 20× above whatever just arrived.
    // fbReturn 1 reproduces the old behaviour exactly.
    const gain = Math.min(0.95, 0.5 + (((p.fbDecay ?? DEFAULT_PARAMS.fbDecay) - 0.8) / 0.199) * 0.45);
    const ret = gain * Math.min(1, Math.max(0, p.fbReturn ?? DEFAULT_PARAMS.fbReturn));
    const base = 0.35 * this.sr;
    const modDepth = Math.min(0.4, Math.abs(p.wobble ?? DEFAULT_PARAMS.wobble));
    const phaseInc = (2 * Math.PI * 0.1) / this.sr;

    // The keyframe — optional for audio, and OFF by default (John's call:
    // the loop gain < 1 is already a natural decay, so unlike the video
    // accumulator the smear needs no clearing to stay clean; continuous
    // sounds nicer). When on: hard cut works for video (one frame in an
    // already glitching image) but audio hears the wash vanish in a sample,
    // so the clear fades the echo return over ~fbClearS seconds first, then
    // wipes the line while it is inaudible. fbClearS 0 = a hard cut.
    const clearS = Math.max(0, p.fbClearS ?? 1);
    if (p.fbClear) {
      if (this.nextResetAt < 0) this.nextResetAt = this.scheduleReset(p);
      if (!this.clearing && currentFrame >= this.nextResetAt) {
        if (clearS < 0.01) {
          for (const line of this.lines) line.fill(0);
        } else {
          this.clearing = true; // rhythm counts from the start of the fade
        }
        this.nextResetAt = this.scheduleReset(p);
      }
    } else {
      this.nextResetAt = -1; // clears re-enabled → rhythm restarts fresh
    }
    // τ = clearS/7 → the envelope reaches its floor in ≈ clearS seconds.
    const clearCoef = clearS >= 0.01 ? 1 - Math.exp(-7 / (clearS * this.sr)) : 1;

    for (let i = 0; i < n; i++) {
      this.phase += phaseInc;
      const delay = base * (1 + modDepth * Math.sin(this.phase));
      if (this.clearing) {
        this.clearEnv -= this.clearEnv * clearCoef;
        if (this.clearEnv < 1e-3) {
          this.clearing = false;
          this.pendingFill = true; // wipe at block end, off the hot path
        }
      }
      const env = this.clearing || this.pendingFill ? this.clearEnv : 1;
      for (let c = 0; c < channels; c++) {
        const line = this.lines[c];
        const readPos = this.w - delay;
        const r0 = Math.floor(readPos);
        const frac = readPos - r0;
        const a = line[((r0 % this.len) + this.len) % this.len];
        const b = line[(((r0 + 1) % this.len) + this.len) % this.len];
        const echo = (a + (b - a) * frac) * env;
        const dry = bufs[c][i];
        // The loop keeps its own long tail; the return decides how loud it is.
        line[this.w % this.len] = Math.tanh(dry + gain * echo);
        bufs[c][i] = dry + ret * echo;
      }
      this.w++;
    }

    if (this.pendingFill) {
      for (const line of this.lines) line.fill(0);
      this.pendingFill = false;
      this.clearEnv = 1;
    }
  }
}

// --- The shell --------------------------------------------------------------

class DeflectionAudio extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.p = { ...DEFAULT_PARAMS, ...(options?.processorOptions?.params ?? {}) };
    this.body = null;
    this.fbLayer = null;
    this.channels = 0;
    this.inBufs = null;
    this.out = null;
    this.monoIn = null;
    this.dcX = null;
    this.dcY = null;
    this.present = false;
    this.closeBlocks = 0;
    this.quietBlocks = 0;
    this.muted = false;
    this.statsAtFrame = 0;
    this.lastLoudFrame = 0;
    this.grain = null; // built the first time grain rises above 0
    this.grainBufs = null; // the layer's output (what goes to the clip) while it runs
    this.grainOpen = true; // the mute gate (audio-job.js: element muted / volume 0)

    this.port.onmessage = (e) => {
      const m = e.data;
      if (m?.type === 'params' && m.params) this.applyParams(m.params);
      else if (m?.type === 'grainGate') {
        // The element's mute and volume act upstream of the tap, so a HELD
        // texture would sound straight through the user's mute. The job
        // tells us; the layer fades its grains out and keeps them out. On
        // the way back the silence gate is lifted so a held texture can
        // return before the source itself does (it re-arms within six
        // blocks if there is nothing to hear).
        this.grainOpen = m.open !== false;
        if (this.grainOpen) {
          this.muted = false;
          this.quietBlocks = 0;
        }
      }
    };
  }

  applyParams(params) {
    Object.assign(this.p, params);
    this.body?.setSustain(this.p.sustain);
  }

  ensure(channels, n) {
    if (this.channels === channels && this.inBufs && this.inBufs[0].length >= n)
      return;
    this.channels = channels;
    this.inBufs = [];
    this.out = [];
    for (let c = 0; c < channels; c++) {
      this.inBufs.push(new Float32Array(n));
      this.out.push(new Float32Array(n));
    }
    this.monoIn = new Float32Array(n);
    this.dcX = new Float32Array(channels);
    this.dcY = new Float32Array(channels);
    this.body = new BodyEngine(sampleRate, channels, this.p);
    this.fbLayer = new FeedbackLayer(sampleRate, channels);
    this.grain = null; // a new channel count or block size: start it over
    this.grainBufs = null;
  }

  process(inputs, outputs) {
    try {
      const input = inputs[0];
      const output = outputs[0];
      if (!input || input.length === 0 || !input[0]) return true; // bypassed: idle

      const n = input[0].length;
      const channels = Math.min(input.length, output.length);
      this.ensure(channels, n);

      // Sanitize + DC-block into scratch; derive the mono feed.
      for (let c = 0; c < channels; c++) {
        const src = input[c];
        const dst = this.inBufs[c];
        let x1 = this.dcX[c];
        let y1 = this.dcY[c];
        for (let s = 0; s < n; s++) {
          const raw = src[s];
          const x = Number.isFinite(raw) ? raw : 0;
          y1 = x - x1 + 0.9995 * y1;
          x1 = x;
          dst[s] = y1;
        }
        this.dcX[c] = x1;
        this.dcY[c] = Number.isFinite(y1) ? y1 : 0;
      }
      for (let s = 0; s < n; s++) {
        let m = 0;
        for (let c = 0; c < channels; c++) m += this.inBufs[c][s];
        this.monoIn[s] = m / channels;
      }

      // Presence: opens instantly, closes after 200 ms below the floor.
      const inR = rms(this.monoIn, 0, n);
      const inDb = 20 * Math.log10(inR + 1e-12);
      if (inDb > PRESENCE_OPEN_DB) {
        this.present = true;
        this.closeBlocks = 0;
        this.muted = false;
        this.quietBlocks = 0;
      } else if (this.present && inDb < PRESENCE_CLOSE_DB) {
        this.closeBlocks++;
        if (this.closeBlocks * n >= PRESENCE_CLOSE_S * sampleRate) {
          this.present = false;
          this.closeBlocks = 0;
        }
      }

      if (this.muted) {
        for (let c = 0; c < output.length; c++) output[c].fill(0);
        this.tickStats(inR);
        return true;
      }

      const p = this.p;
      this.body.process(this.inBufs, this.out, channels, n, p);

      // The smear layer runs on the body's output, pre-clip.
      if (p.fb) this.fbLayer.process(this.out, channels, n, p);

      // The grain layer, when up, is LAST: what goes to the clip is
      // cos·finished + sin·grains(finished). The body and the smear above
      // have already run on the stream itself, as always — they never hear
      // the grains — so their state is current whenever the knob comes down
      // or a hold lets go. At 0 this branch is never taken and the clip
      // reads the smear's own buffers, exactly as before the layer existed.
      //
      // A knob pulled to 0 does not cut: the layer slews its amount
      // (GRAIN_SLEW_S), so it keeps running until the amount in force has
      // reached 0 — by then its output IS its input, sample for sample — and
      // only then is it reset, so nothing stale can return with the knob.
      let fin = this.out;
      let underPeak = 0; // the finished sound beneath the grains, for the gate
      const grainAmount = p.grain > 0 ? Math.min(1, p.grain) : 0; // NaN → 0
      if (grainAmount > 0 || (this.grain && this.grain.level > 0)) {
        if (!this.grain) {
          this.grain = new GrainLayer(sampleRate, channels);
          this.grainBufs = [];
          for (let c = 0; c < channels; c++) this.grainBufs.push(new Float32Array(this.inBufs[0].length));
        }
        for (let c = 0; c < channels; c++) {
          const a = this.out[c];
          for (let s = 0; s < n; s++) {
            const abs = Math.abs(a[s]);
            if (abs > underPeak) underPeak = abs;
          }
        }
        this.grain.process(
          this.out, this.grainBufs, channels, n,
          grainAmount, p.grainSize, p.grainScatter, p.grainPitch, !!p.grainHold, this.grainOpen
        );
        fin = this.grainBufs;
        if (grainAmount === 0 && this.grain.level === 0) this.grain.reset();
      } else if (this.grain?.active) {
        this.grain.reset(); // the knob is down: nothing stale may return with it
      }

      // Soft clip at −6 dBFS and write out; the gate below may still zero it.
      let outPeak = 0;
      for (let c = 0; c < channels; c++) {
        const dst = output[c];
        const a = fin[c];
        for (let s = 0; s < n; s++) {
          const clipped = 0.5 * Math.tanh(a[s] * 2);
          dst[s] = clipped;
          const abs = Math.abs(clipped);
          if (abs > outPeak) outPeak = abs;
        }
      }
      for (let c = channels; c < output.length; c++) output[c].set(output[0]);

      // Silence gate: with input absent and the engine at the floor, snap
      // to exact zeros and reset ring-down state (silence in, silence out —
      // enforced, not asymptotic).
      //
      // With the grain layer up there are two things to be at the floor: the
      // OUTPUT (so the gate never closes on a held texture that can be
      // heard — a hold sustains through silence, that is its point) and the
      // finished sound BENEATH the grains (so the gate never resets a body
      // and a smear that are still ringing unheard — under a closed mute
      // gate at grain 1, say — and they are still there when the grains come
      // off). With the layer down, beneath IS the output and this is the
      // gate it always was.
      if (!this.present) {
        if (outPeak < MUTE_FLOOR && underPeak < MUTE_FLOOR) this.quietBlocks++;
        else this.quietBlocks = 0;
        if (this.quietBlocks > 5) {
          this.muted = true;
          this.body?.reset();
          this.fbLayer?.reset(); // stale echoes must not return with presence
          // …nor stale grains — except a HOLD, which is the player's own
          // capture and must still be there when the source comes back.
          // (A held texture that can be heard never gets here: it keeps the
          // output above the floor. One that cannot — the mute gate is
          // closed, or what was held is silence — gets here with its memory
          // kept, and the layer is not run again until presence or the mute
          // gate's reopening lifts this gate.)
          if (!this.p.grainHold) this.grain?.reset();
          for (let c = 0; c < output.length; c++) output[c].fill(0);
        }
      }

      this.tickStats(inR);
      return true;
    } catch (err) {
      // A throw would kill the processor permanently (and with it the
      // element's audio, since taps are irreversible). Report, output
      // silence for this quantum, keep living.
      try {
        this.port.postMessage({ type: 'error', message: String(err) });
        for (const ch of outputs[0] ?? []) ch.fill(0);
      } catch {
        /* nothing left to do */
      }
      return true;
    }
  }

  tickStats(inR) {
    if (inR > 1e-4) this.lastLoudFrame = currentFrame;
    if (currentFrame - this.statsAtFrame >= sampleRate) {
      this.statsAtFrame = currentFrame;
      this.port.postMessage({
        type: 'stats',
        rms: inR,
        silentMs: ((currentFrame - this.lastLoudFrame) / sampleRate) * 1000,
        grain: !!this.grain, // whether the grain layer's memory exists (false until grain first rises above 0)
      });
    }
  }
}

registerProcessor('deflection-audio', DeflectionAudio);
