// Audio harness for the body engine + smear layer (the bake-off verdict;
// the timebase engine's checks left with it — tag `audio-bakeoff`) and,
// since round 10, the grain layer over the finished sound. Tier 1
// tests the pure DSP modules with no audio API at all; tier 2 renders the
// real worklet deterministically through OfflineAudioContext (no gesture,
// no rendering pipeline — immune to the hidden-pane flakiness that plagues
// the visual harness); tier 3 taps a live <audio> element and runs behind
// a button so the click doubles as the autoplay gesture.
//
// Assertions are structural invariants, never golden files. Randomness is
// a fixed LCG so runs are byte-identical.
//
// Run: python3 test/serve.py  →  http://localhost:8437/test/harness/audio.html

import { createFFT } from '../../source/audio/fft.js';
import {
  rms,
  modeTable,
  BODY_FUNDAMENTALS,
  BODY_PARTIALS,
  BODY_STRETCH,
  GrainLayer,
  grainPrng,
  grainOverlap,
  grainGain,
  grainLength,
  GRAIN_BUFFER_S,
  GRAIN_RELEASE_S,
  GRAIN_SLEW_S,
  GRAIN_RATES,
  GRAIN_VOICES,
} from '../../source/audio/dsp.js';
import { acquireAudio, tapSafety, workletParams } from '../../source/audio/graph.js';
import { DEFAULTS } from '../../source/content/params.js';
import { AudioJob } from '../../source/content/audio-job.js';

const status = document.getElementById('status');
let passCount = 0;
let failCount = 0;

function line(text, cls) {
  const div = document.createElement('div');
  if (cls) div.className = cls;
  div.textContent = text;
  status.appendChild(div);
}

function check(name, ok) {
  line(`${ok ? 'PASS' : 'FAIL'}: ${name}`, ok ? 'pass' : 'fail');
  ok ? passCount++ : failCount++;
}

const rmsOf = (arr, start, len) => rms(arr, Math.max(0, start | 0), len | 0);

let seed = 42;
const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

// --- Tier 1: pure modules ---------------------------------------------------

function tier1() {
  // FFT roundtrip
  {
    const N = 2048;
    const fft = createFFT(N);
    const re = new Float32Array(N);
    const im = new Float32Array(N);
    const orig = new Float32Array(N);
    for (let i = 0; i < N; i++) orig[i] = re[i] = rand() * 2 - 1;
    fft.forward(re, im);
    fft.inverse(re, im);
    let maxErr = 0;
    for (let i = 0; i < N; i++) maxErr = Math.max(maxErr, Math.abs(re[i] - orig[i]));
    check(`fft roundtrip (max err ${maxErr.toExponential(1)})`, maxErr < 1e-3);
  }

  // Mode table: 48 modes, stretched-partial formula, damping law, headroom.
  {
    const sr = 48000;
    const modes = modeTable(sr, 6);
    const kOfIdx = (i) => (i % BODY_PARTIALS) + 1;
    let formulaOk = true;
    for (let i = 0; i < modes.length; i++) {
      const f0 = BODY_FUNDAMENTALS[Math.floor(i / BODY_PARTIALS)];
      const k = kOfIdx(i);
      const expect = k * f0 * Math.sqrt(1 + BODY_STRETCH * k * k);
      if (Math.abs(modes[i].f - expect) > 1e-6) formulaOk = false;
    }
    const nyquistOk = modes.every((m) => m.f < 0.45 * sr);
    const t60ByF = [...modes].sort((a, b) => a.f - b.f);
    let dampOk = true;
    for (let i = 1; i < t60ByF.length; i++) {
      if (t60ByF[i].t60 > t60ByF[i - 1].t60 + 1e-9) dampOk = false;
    }
    check(
      `mode table: ${modes.length} modes, stretched formula, under 0.45·fs`,
      modes.length === BODY_FUNDAMENTALS.length * BODY_PARTIALS && formulaOk && nyquistOk
    );
    check('mode damping is monotone (higher always dies faster)', dampOk);
  }

  // The detangle (2026-08-12): performing the video must never bend the
  // sound. The worklet's entire param surface is built from audio knobs;
  // the visual sliders that used to leak in (driftY → wobble depth,
  // resetMin/MaxS → clear rhythm) must be inert here.
  {
    const wp = workletParams({
      driftY: 0.01, // full-scale visual drift
      resetMinS: 2, // a tight visual keyframe window
      resetMaxS: 3,
      audioFbWobble: 0.2,
      audioFbClearMinS: 5,
      audioFbClearMaxS: 9,
    });
    const leaked = ['driftY', 'resetMinS', 'resetMaxS'].filter((k) => k in wp);
    check(
      'detangle: visual sliders never reach the worklet',
      leaked.length === 0 &&
        wp.wobble === 0.2 &&
        wp.clearMinS === 5 &&
        wp.clearMaxS === 9
    );
  }

  // The same rule, made exhaustive: perturbing ANY non-audio stored key
  // leaves the worklet's params exactly as they were.
  {
    const base = JSON.stringify(workletParams(DEFAULTS));
    const moved = Object.keys(DEFAULTS)
      .filter((k) => !k.startsWith('audio'))
      .filter((k) => {
        const v = DEFAULTS[k];
        const nudged = typeof v === 'number' ? v + 0.37 : typeof v === 'boolean' ? !v : `${v}-x`;
        return JSON.stringify(workletParams({ ...DEFAULTS, [k]: nudged })) !== base;
      });
    check(
      `detangle, exhaustive: no visual key moves the worklet surface (${moved.join(', ') || 'none move'})`,
      moved.length === 0
    );
  }
}

// --- Tier 2: the body through the real worklet ------------------------------

const SR = 48000;

const BODY = {
  sustain: 2,
  drive: 0.5,
  fb: false, // engine tests isolate the engine; DEFAULT_PARAMS has fb on
  direct: 0, // …and isolate the RESONATORS: since 2026-08-13 the body sums
  bodyMix: 1, // the direct signal in, which these checks are not about.
  //            Pinned at 1 on purpose: the shipped default is 2 since
  //            2026-12-06, and these bounds were measured at 1.
};

// The 2026-08-13 rework's own settings — dry 1, body amount 1, return 0.25,
// no wobble — pinned here now that they are no longer the shipped defaults
// (John's gallery settings became DEFAULTS on 2026-12-06: dry 0, body amount
// 2, return 0.75, wobble 0.01). The conservation gate below is about what
// the apparatus CAN do at these settings; the resting state is measured
// separately, in tier2Resting.
const REWORK = {
  direct: 1, bodyMix: 1, sustain: 12, drive: 1,
  fb: true, fbDecay: 0.999, fbReturn: 0.25, wobble: 0, fbClear: false,
};

// The smear checks are about tail and clear semantics, not level, so they pin
// the return at the loop gain — the behaviour they were written against.
const FB_RETURN_LEGACY = 1;

// `events` are messages posted to the processor mid-render ({ at: seconds,
// msg }): the offline context is suspended at that time, the message goes
// down the port, and rendering resumes — how a knob moves, a hold lands or
// the mute gate closes while the sound is running. `messages`, if given,
// collects what the processor posts back (its 1 Hz stats).
async function renderThrough(wparams, buildInput, seconds, { events = [], messages = null } = {}) {
  const frames = Math.ceil(seconds * SR);
  const ctx = new OfflineAudioContext(1, frames, SR);
  await ctx.audioWorklet.addModule('/source/audio/worklet.js');
  const node = new AudioWorkletNode(ctx, 'deflection-audio', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    processorOptions: { params: wparams },
  });
  if (messages) node.port.onmessage = (e) => messages.push(e.data);
  for (const ev of events) {
    ctx.suspend(ev.at).then(() => {
      node.port.postMessage(ev.msg);
      ctx.resume();
    });
  }
  // Full-length buffer (silence is explicit zeros): the source must keep
  // the input connected to the end or ring-down/tail semantics can't render.
  const buf = ctx.createBuffer(1, frames, SR);
  buildInput(buf.getChannelData(0));
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(node);
  node.connect(ctx.destination);
  src.start();
  const rendered = await ctx.startRendering();
  if (messages) await new Promise((r) => setTimeout(r, 60)); // let the port drain
  return { out: rendered.getChannelData(0), input: buf.getChannelData(0) };
}

const fillNoise = (amp) => (data) => {
  for (let i = 0; i < data.length; i++) data[i] = amp * (rand() * 2 - 1);
};

async function tier2() {
  // Exact silence in → exact silence out.
  try {
    const { out } = await renderThrough(BODY, () => {}, 1.5);
    let maxAbs = 0;
    for (let i = 0; i < out.length; i++) maxAbs = Math.max(maxAbs, Math.abs(out[i]));
    check('body: digital silence in → exact zeros out', maxAbs === 0);
  } catch (e) {
    check(`body silence render (${e.message})`, false);
  }

  // NaN in the stream must never reach the output or kill the processor.
  try {
    const { out } = await renderThrough(
      BODY,
      (data) => {
        fillNoise(0.1)(data);
        data[1000] = NaN;
        data[2000] = Infinity;
      },
      2
    );
    const finite = out.every(Number.isFinite);
    const alive = rmsOf(out, 1.0 * SR, 0.5 * SR) > 1e-6;
    check('body: injected NaN/Inf → finite output, processor alive', finite && alive);
  } catch (e) {
    check(`body NaN render (${e.message})`, false);
  }

  // Body: a short burst rings down monotonically and actually decays.
  try {
    const burst = (data) => {
      const start = Math.round(0.1 * SR);
      for (let i = 0; i < Math.round(0.01 * SR); i++) {
        data[start + i] = 0.8 * Math.sin((2 * Math.PI * 1000 * i) / SR);
      }
    };
    const { out } = await renderThrough(BODY, burst, 3.5);
    const w = (t) => rmsOf(out, t * SR, 0.4 * SR);
    const windows = [w(0.3), w(0.8), w(1.3), w(1.8), w(2.3)];
    let monotone = windows[0] > 1e-5;
    for (let i = 1; i < windows.length; i++) {
      if (windows[i] > windows[i - 1] * 1.05) monotone = false;
    }
    const decayed = windows[4] < windows[0] * 0.05;
    check(
      `body: burst rings down monotonically (${windows.map((v) => v.toFixed(4)).join(' → ')})`,
      monotone && decayed
    );
  } catch (e) {
    check(`body ring-down render (${e.message})`, false);
  }

  // Body: sustained near-resonant tone stays bounded (the near-singular case).
  try {
    const { out, input } = await renderThrough(
      BODY,
      (data) => {
        for (let i = 0; i < data.length; i++) {
          data[i] = 0.3 * Math.sin((2 * Math.PI * 220 * i) / SR);
        }
      },
      3
    );
    const outR = rmsOf(out, 2 * SR, 1 * SR);
    const inR = rmsOf(input, 2 * SR, 1 * SR);
    check(
      `body: sustained tone bounded (out ${outR.toFixed(3)} ≤ in+6dB ${(inR * 2).toFixed(3)})`,
      Number.isFinite(outR) && outR <= inR * 2
    );
  } catch (e) {
    check(`body tone render (${e.message})`, false);
  }

  // Feedback/smear layer: silence stays exact zeros; echoes recirculate at
  // 0.35 s and decay; the keyframe reset hard-clears the line. wobble 0
  // pins the delay (no LFO) and clearMin=Max removes the jitter, so every
  // window lands deterministically.
  try {
    const FB = {
      ...BODY,
      fb: true,
      fbDecay: 0.96,
      fbReturn: FB_RETURN_LEGACY,
      fbClear: true, // the clear tests exercise the optional clear path
      fbClearS: 0, // hard-cut clears; the smooth path has its own check
      wobble: 0,
      clearMinS: 1000,
      clearMaxS: 1000,
    };
    const { out: zout } = await renderThrough(FB, () => {}, 1.2);
    let maxAbs = 0;
    for (let i = 0; i < zout.length; i++) maxAbs = Math.max(maxAbs, Math.abs(zout[i]));
    check('feedback: digital silence in → exact zeros out', maxAbs === 0);

    const burst = (data) => {
      const start = Math.round(0.05 * SR);
      for (let i = 0; i < Math.round(0.01 * SR); i++) {
        data[start + i] = 0.8 * Math.sin((2 * Math.PI * 1000 * i) / SR);
      }
    };
    const { out } = await renderThrough(FB, burst, 1.6);
    const at = (sec) => rmsOf(out, sec * SR, 0.03 * SR);
    const pre = at(0.28); // gap: body ring has faded, first echo not yet due
    const e1 = at(0.05 + 0.35);
    const e2 = at(0.05 + 0.7);
    check(
      `feedback: echoes present and decaying (pre ${pre.toFixed(4)}, e1 ${e1.toFixed(4)}, e2 ${e2.toFixed(4)})`,
      e1 > Math.max(0.002, 3 * pre) && e2 < e1 && e2 > 0.2 * e1
    );

    const { out: outR } = await renderThrough(
      { ...FB, clearMinS: 0.6, clearMaxS: 0.6 },
      burst,
      1.6
    );
    const r1 = rmsOf(outR, (0.05 + 0.35) * SR, 0.03 * SR);
    const r2 = rmsOf(outR, (0.05 + 0.7) * SR, 0.03 * SR);
    check(
      `feedback: hard keyframe reset clears the line (${r1.toFixed(4)} → ${r2.toFixed(4)})`,
      r1 > 0.002 && r2 < r1 * 0.15
    );

    // Smooth clear: with fbClearS 0.8 the echo at reset+0.15 s must be
    // partially faded — audibly reduced but NOT gone (that partial value is
    // the smoothness) — and the envelope dead well before the next echo.
    const { out: outS } = await renderThrough(
      { ...FB, clearMinS: 0.6, clearMaxS: 0.6, fbClearS: 0.8 },
      burst,
      1.6
    );
    const s1 = rmsOf(outS, (0.05 + 0.35) * SR, 0.03 * SR); // pre-reset: full
    const s2 = rmsOf(outS, (0.05 + 0.7) * SR, 0.03 * SR); // mid-fade
    const s3 = rmsOf(outS, 1.1 * SR, 0.03 * SR); // envelope floor
    check(
      `feedback: smooth clear fades instead of cutting (${s1.toFixed(4)} → ${s2.toFixed(4)} → ${s3.toFixed(4)})`,
      s1 > 0.002 && s2 > 0.03 * s1 && s2 < 0.75 * s1 && s3 < 0.1 * s1
    );

    // Clears OFF (the default): the reset rhythm must not touch the smear —
    // echoes ride through the same 0.6 s reset window at full strength,
    // decaying only by their own loop gain.
    const { out: outC } = await renderThrough(
      { ...FB, fbClear: false, clearMinS: 0.6, clearMaxS: 0.6 },
      burst,
      1.6
    );
    const c1 = rmsOf(outC, (0.05 + 0.35) * SR, 0.03 * SR);
    const c2 = rmsOf(outC, (0.05 + 0.7) * SR, 0.03 * SR);
    check(
      `feedback: clears off → smear is continuous through the reset window (${c1.toFixed(4)} → ${c2.toFixed(4)})`,
      c1 > 0.002 && c2 > 0.5 * c1
    );

    // The wobble knob is real: at depth 0.4 the delay line drifts, so the
    // echoes leave the pinned 0.35 s slots they occupy in outC (wobble 0).
    // Same input, same engine, both renders deterministic — the difference
    // is the LFO alone.
    const { out: outW } = await renderThrough(
      { ...FB, fbClear: false, clearMinS: 0.6, clearMaxS: 0.6, wobble: 0.4 },
      burst,
      1.6
    );
    let dsum = 0;
    for (let i = 0; i < outW.length; i++) dsum += (outW[i] - outC[i]) ** 2;
    const drms = Math.sqrt(dsum / outW.length);
    check(
      `feedback: the wobble knob moves the echoes (delta rms ${drms.toFixed(5)})`,
      drms > 1e-3
    );
  } catch (e) {
    check(`feedback render (${e.message})`, false);
  }

  await tier2Specificity();
  await tier2Resting();
  await tier2Grain();
}

// --- Tier 2b: does the source survive? --------------------------------------
//
// The suite had no check that could fail when the output stopped tracking the
// input, which is exactly how the piece came to sound the same on every video
// (measured 2026-08-13: envelope correlation with the source was −0.01 on
// speech-like material). These make "a process done to the audio" a number the
// suite defends — the audio counterpart of the visual suite's conservation
// assertions.

const ENV_SR = 200;

function envelopeOf(buf, skipS = 0.5) {
  const step = SR / ENV_SR;
  const n = Math.floor((buf.length - skipS * SR) / step);
  const e = new Float32Array(Math.max(0, n));
  for (let i = 0; i < e.length; i++) {
    let s = 0;
    const o = Math.round(skipS * SR + i * step);
    for (let j = 0; j < step; j++) s += buf[o + j] * buf[o + j];
    e[i] = Math.sqrt(s / step);
  }
  return e;
}

function correlation(a, b) {
  const n = Math.min(a.length, b.length);
  if (n < 8) return 0;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= n;
  mb /= n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  return num / (Math.sqrt(da * db) || 1e-12);
}

// Fraction of output energy above `hz` — the bank tops out at 2310 Hz, so
// before the direct path this was ~0 for every source on earth.
function bandShare(buf, hz, skipS = 0.5) {
  const N = 8192;
  const fft = createFFT(N);
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  const acc = new Float64Array(N / 2);
  let frames = 0;
  for (let off = Math.round(skipS * SR); off + N <= buf.length; off += N / 2) {
    for (let i = 0; i < N; i++) {
      re[i] = buf[off + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      im[i] = 0;
    }
    fft.forward(re, im);
    for (let k = 0; k < N / 2; k++) acc[k] += Math.hypot(re[k], im[k]);
    frames++;
  }
  if (!frames) return 0;
  const k0 = Math.round(hz / (SR / N));
  let hi = 0;
  let all = 0;
  for (let k = 1; k < N / 2; k++) {
    const p = (acc[k] / frames) ** 2;
    all += p;
    if (k >= k0) hi += p;
  }
  return hi / (all || 1);
}

// Syllabic probe: 4 Hz amplitude envelope over a voice-ish band, plus
// fricative bursts. Deterministic (fixed LCG).
const syllabic = (amp) => (data) => {
  for (let i = 0; i < data.length; i++) {
    const t = i / SR;
    const syl = Math.max(0, Math.sin(2 * Math.PI * 4 * t)) ** 2;
    const fric = Math.sin(2 * Math.PI * 0.7 * t) > 0.6 ? 0.5 * (rand() * 2 - 1) : 0;
    let v = 0;
    for (const f of [220, 540, 1250]) v += Math.sin(2 * Math.PI * f * t) / 3;
    data[i] = amp * (syl * v + syl * fric);
  }
};

const bright = (amp) => (data) => {
  let p = 0;
  let q = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / SR;
    const ph = (t * 6) % 1;
    const x = (rand() * 2 - 1) * Math.exp(-ph * 20);
    const y = x - p + 0.99 * q; // crude high-pass, twice
    p = x;
    q = y;
    data[i] = amp * y;
  }
};

async function tier2Specificity() {
  // 1. Conservation: with the resonators muted the apparatus must be a wire.
  // Small amplitude keeps the output soft-clip in its linear region.
  try {
    const { out, input } = await renderThrough(
      { ...BODY, direct: 1, bodyMix: 0, fb: false },
      syllabic(0.05),
      2
    );
    const a = out.subarray(Math.round(0.5 * SR));
    const b = input.subarray(Math.round(0.5 * SR));
    const c = correlation(a, b);
    const ratio = rmsOf(out, 0.5 * SR, SR) / (rmsOf(input, 0.5 * SR, SR) || 1e-12);
    check(
      `body: direct path is a wire — bodyMix 0 → out ≈ in (corr ${c.toFixed(4)}, level ${ratio.toFixed(3)})`,
      c > 0.999 && ratio > 0.9 && ratio < 1.1
    );
  } catch (e) {
    check(`body conservation render (${e.message})`, false);
  }

  // 2. The gate: with the source let through (dry 1, body amount 1, return
  // 0.25 — REWORK, the shipped defaults until 2026-12-06) the output must
  // follow the source. This is the check whose absence let the piece drift
  // into sounding the same on every video; it now guards that the knobs can
  // still reach that sound, wherever they rest.
  try {
    const { out, input } = await renderThrough(REWORK, syllabic(0.25), 6);
    const c = correlation(envelopeOf(input, 1), envelopeOf(out, 1));
    check(`body: output follows the source at dry 1 / body amount 1 / return 0.25 (envelope corr ${c.toFixed(2)} ≥ 0.7)`, c >= 0.7);
  } catch (e) {
    check(`body envelope-tracking render (${e.message})`, false);
  }

  // 3. The return knob's direction, and that the old behaviour is still
  // reachable: fbReturn 1 with no direct path is what the piece used to be.
  try {
    const { fbReturn: _pinned, ...base } = REWORK;
    const quiet = await renderThrough({ ...base, fbReturn: 0.1 }, syllabic(0.25), 6);
    const loud = await renderThrough({ ...base, fbReturn: 1 }, syllabic(0.25), 6);
    const cq = correlation(envelopeOf(quiet.input, 1), envelopeOf(quiet.out, 1));
    const cl = correlation(envelopeOf(loud.input, 1), envelopeOf(loud.out, 1));
    check(
      `feedback: a quieter wash tracks the source better (return 0.1 → ${cq.toFixed(2)} > return 1 → ${cl.toFixed(2)})`,
      cq > cl
    );

    const old = await renderThrough({ ...base, direct: 0, fbReturn: 1 }, syllabic(0.25), 6);
    const co = correlation(envelopeOf(old.input, 1), envelopeOf(old.out, 1));
    check(
      `feedback: the pre-2026-08-13 sound is still reachable (direct 0, return 1 → corr ${co.toFixed(2)} ≤ 0.5)`,
      co <= 0.5
    );
  } catch (e) {
    check(`feedback return-level render (${e.message})`, false);
  }

  // 4. Bandwidth: the modal bank stops at 2310 Hz, so bright material used to
  // vanish. The direct path is what gives consonants and cymbals somewhere to go.
  try {
    const { out } = await renderThrough(REWORK, bright(0.3), 4);
    const share = bandShare(out, 2300, 1);
    check(`body: with dry up, a bright source survives above the bank (${(100 * share).toFixed(1)}% > 10% over 2.3 kHz)`, share > 0.1);
  } catch (e) {
    check(`body bandwidth render (${e.message})`, false);
  }
}

// --- Tier 2c: the resting state ---------------------------------------------
//
// Since 2026-12-06 the shipped defaults are John's gallery settings — dry 0,
// body amount 2, return 0.75, wobble 0.01 — not the rework's. These pin that
// there is ONE resting state (params.js, graph.js's fallbacks and the
// worklet's built-in defaults agree), that it is safe (finite, under the
// soft clip, silent on silence) and reproducible, and they MEASURE how
// closely it follows the source, without gating on it: that number is the
// aesthetic call's price tag, reported rather than judged.
async function tier2Resting() {
  const RESTING = workletParams(DEFAULTS);
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const peakOf = (buf) => buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

  check(
    `resting state: graph.js falls back to the shipped defaults (dry ${RESTING.direct}, body amount ${RESTING.bodyMix}, return ${RESTING.fbReturn}, wobble ${RESTING.wobble})`,
    JSON.stringify(workletParams({})) === JSON.stringify(RESTING) &&
      RESTING.direct === 0 && RESTING.bodyMix === 2 && RESTING.fbReturn === 0.75 && RESTING.wobble === 0.01
  );

  try {
    // Determinism (the last such check went with the comb): the probe is
    // rebuilt from the same seed, so two renders must agree sample for sample
    // — wobble LFO, smear and all.
    const probe = () => {
      seed = 4242;
      return syllabic(0.25);
    };
    const a = await renderThrough(RESTING, probe(), 6);
    const b = await renderThrough(RESTING, probe(), 6);
    check('resting state: two identical renders are bit-identical', same(a.out, b.out));

    // The worklet's own DEFAULT_PARAMS, reached by handing it no params.
    const bare = await renderThrough({}, probe(), 6);
    check(
      'resting state: the worklet’s built-in defaults are the shipped defaults (no params → the same samples)',
      same(bare.out, a.out)
    );

    const c = correlation(envelopeOf(a.input, 1), envelopeOf(a.out, 1));
    const peak = peakOf(a.out);
    check(
      `resting state, MEASURED not gated: envelope correlation with the source is ${c.toFixed(2)} on the syllabic probe (the rework's settings read ≥ 0.7; peak ${peak.toFixed(3)})`,
      Number.isFinite(c) && a.out.every(Number.isFinite)
    );
  } catch (e) {
    check(`resting-state render (${e.message})`, false);
  }

  try {
    // Loud and resonant: full-scale drive on the body's three fundamentals.
    // The output soft clip is 0.5·tanh(2x), so nothing may pass 0.5.
    const { out } = await renderThrough(
      RESTING,
      (data) => {
        for (let i = 0; i < data.length; i++) {
          let v = 0;
          for (const f of BODY_FUNDAMENTALS) v += Math.sin((2 * Math.PI * f * i) / SR) / 3;
          data[i] = v;
        }
      },
      6
    );
    const peak = peakOf(out);
    check(
      `resting state: full-scale resonant drive stays finite and under the soft clip (peak ${peak.toFixed(3)} ≤ 0.5)`,
      out.every(Number.isFinite) && peak <= 0.5
    );
  } catch (e) {
    check(`resting-state loud render (${e.message})`, false);
  }

  try {
    const { out } = await renderThrough(RESTING, () => {}, 1.5);
    check('resting state: digital silence in → exact zeros out', peakOf(out) === 0);
  } catch (e) {
    check(`resting-state silence render (${e.message})`, false);
  }
}

// --- The grain layer (round 10) ---------------------------------------------
//
// John, 2026-12-06: "granular audio" — hold, cloud, stutter and pitch
// scatter. It was built in front of the body; he heard that and moved it
// (2026-12-07: "grains should go after the body after all" — after
// everything): the layer is the last thing before the soft clip and its
// input is the FINISHED sound, body and wash together. dsp.js's GrainLayer
// is pure and did not care where it sat, so tier 1 drives it directly,
// sample-exact, as before; tier 2 renders it through the real worklet,
// where it now follows the body and the smear and meets the clip and the
// silence gate. Nothing here is judged by ear and nothing claims how it
// sounds: these are the properties that can be measured.

// Drive a GrainLayer over `input` in blocks; `at(seconds)` returns the knob
// positions for the block starting then (defaults: grain 1, size 120 ms,
// scatter 0.3, pitch 0, not held, gate open).
function runGrain(input, at = () => ({}), block = 128) {
  const gl = new GrainLayer(SR, 1);
  const out = new Float32Array(input.length);
  for (let f = 0; f < input.length; f += block) {
    const n = Math.min(block, input.length - f);
    const o = { g: 1, size: 120, sc: 0.3, pt: 0, hold: false, open: true, ...at(f / SR) };
    const ob = [new Float32Array(n)];
    gl.process([input.subarray(f, f + n)], ob, 1, n, o.g, o.size, o.sc, o.pt, o.hold, o.open);
    out.set(ob[0], f);
  }
  return { out, gl };
}

const makeSignal = (seconds, f) => {
  const d = new Float32Array(Math.ceil(seconds * SR));
  for (let i = 0; i < d.length; i++) d[i] = f(i / SR);
  return d;
};
const syllabicAt = (t) => {
  const syl = Math.max(0, Math.sin(2 * Math.PI * 4 * t)) ** 2;
  const fric = Math.sin(2 * Math.PI * 0.7 * t) > 0.6 ? 0.5 * (rand() * 2 - 1) : 0;
  let v = 0;
  for (const f of [220, 540, 1250]) v += Math.sin(2 * Math.PI * f * t) / 3;
  return 0.25 * (syl * v + syl * fric);
};
const peakAbs = (buf, from = 0, to = buf.length) => {
  let m = 0;
  for (let i = from; i < to; i++) m = Math.max(m, Math.abs(buf[i]));
  return m;
};
const sameSamples = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const dBof = (x) => 20 * Math.log10(x + 1e-30);

// Long-term power spectrum (8192-point Hann frames, half overlapped).
function powerSpectrum(buf, fromS = 1, toS = buf.length / SR) {
  const N = 8192;
  const fft = createFFT(N);
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  const acc = new Float64Array(N / 2);
  const end = Math.min(buf.length, Math.round(toS * SR));
  for (let off = Math.round(fromS * SR); off + N <= end; off += N / 2) {
    for (let i = 0; i < N; i++) {
      re[i] = buf[off + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      im[i] = 0;
    }
    fft.forward(re, im);
    for (let k = 0; k < N / 2; k++) acc[k] += re[k] * re[k] + im[k] * im[k];
  }
  return acc;
}
// The share of a spectrum's power within ±hw Hz of f.
function shareNear(spec, f, hw) {
  let near = 0;
  let all = 0;
  for (let k = 1; k < spec.length; k++) {
    all += spec[k];
    if (Math.abs((k * SR) / 8192 - f) <= hw) near += spec[k];
  }
  return near / (all || 1);
}

function tier1Grain() {
  // The pieces: the PRNG, the overlap and level laws, the grain length.
  {
    const a = grainPrng();
    const b = grainPrng();
    const c = grainPrng(12345);
    const xs = Array.from({ length: 2000 }, () => a());
    const ys = Array.from({ length: 2000 }, () => b());
    const zs = Array.from({ length: 2000 }, () => c());
    const mean = xs.reduce((m, v) => m + v, 0) / xs.length;
    check(
      `grain: the PRNG is the same sequence every time, in [0, 1), another for another seed (mean ${mean.toFixed(3)})`,
      xs.every((v, i) => v === ys[i]) && xs.every((v) => v >= 0 && v < 1) && xs.some((v, i) => v !== zs[i]) && Math.abs(mean - 0.5) < 0.03
    );
    check(
      `grain: the laws — overlap 2 at scatter 0 rising to 8 at 1; gain 1 at scatter 0 (coherent grains, Hann tiles) and 1/√(0.375·overlap) above it (${grainGain(0.01).toFixed(3)} … ${grainGain(1).toFixed(3)}); grain length even and clamped to 10–500 ms (${grainLength(1, SR)}, ${grainLength(120, SR)}, ${grainLength(9999, SR)} samples); ${GRAIN_VOICES} voices, a ${GRAIN_BUFFER_S} s memory`,
      grainOverlap(0) === 2 && grainOverlap(1) === 8 && grainOverlap(5) === 8 && grainOverlap(NaN) === 2 &&
        grainGain(0) === 1 && Math.abs(grainGain(1) - 1 / Math.sqrt(3)) < 1e-12 && grainGain(0.5) < 1 &&
        grainLength(1, SR) === 480 && grainLength(120, SR) === 5760 && grainLength(9999, SR) === 24000 &&
        grainLength(NaN, SR) === 5760 && [1, 33.3, 120, 499].every((ms) => grainLength(ms, SR) % 2 === 0) &&
        GRAIN_VOICES > 8 && GRAIN_RATES.join() === '0.5,2,1.5'
    );
  }

  // Made of the input, and nothing else.
  {
    const silent = runGrain(new Float32Array(4 * SR), () => ({ sc: 1, pt: 1 })).out;
    check('grain: silence in → exact zeros out (grain 1, scatter 1, pitch 1)', peakAbs(silent) === 0);

    seed = 4242;
    const noise = makeSignal(5, () => 0.25 * (rand() * 2 - 1));
    const L = grainLength(120, SR);
    const { out } = runGrain(noise, () => ({ sc: 0 }));
    let maxErr = 0;
    for (let i = 2 * SR; i < noise.length; i++) maxErr = Math.max(maxErr, Math.abs(out[i] - noise[i - (L + 1)]));
    check(
      `grain: at scatter 0 every grain reads the latest slice and Hann at overlap 2 tiles — the output IS the input, ${L + 1} samples late (120 ms grains; max error ${maxErr.toExponential(1)})`,
      maxErr < 1e-6
    );

    const sine = makeSignal(8, (t) => 0.3 * Math.sin(2 * Math.PI * 440 * t));
    const cloud = runGrain(sine, () => ({ sc: 1 })).out;
    const at440 = shareNear(powerSpectrum(cloud, 4), 440, 50);
    check(
      `grain: a 440 Hz sine through a full cloud (scatter 1, pitch 0) has energy only at the sine (${(100 * at440).toFixed(2)}% within ±50 Hz)`,
      at440 > 0.99
    );

    // Pitch: a share of the grains at 0.5×, 2× and 1.5×.
    const shim = powerSpectrum(runGrain(sine, () => ({ sc: 0.3, pt: 1 })).out, 4);
    const s220 = shareNear(shim, 220, 40);
    const s880 = shareNear(shim, 880, 80);
    const s660 = shareNear(shim, 660, 60);
    const s440 = shareNear(shim, 440, 40);
    check(
      `grain: pitch 1 puts the sine's energy at 220, 880 and 660 Hz (${(100 * s220).toFixed(0)}% · ${(100 * s880).toFixed(0)}% · ${(100 * s660).toFixed(0)}%, ${(100 * (s220 + s880 + s660)).toFixed(1)}% in all) and none at 440 (${(100 * s440).toFixed(2)}%)`,
      s220 > 0.15 && s880 > 0.15 && s660 > 0.15 && s220 + s880 + s660 > 0.97 && s440 < 0.01
    );
  }

  // Level: within ±3 dB of the stream across the scatter range, on noise
  // and on the syllabic probe; and the equal-power mix against the stream.
  {
    const rows = [];
    let worst = 0;
    for (const [name, make] of [['noise', () => 0.25 * (rand() * 2 - 1)], ['syllabic', syllabicAt]]) {
      seed = 42;
      const inp = makeSignal(12, make);
      const ref = rmsOf(inp, 4 * SR, 8 * SR);
      const row = [];
      for (const sc of [0, 0.5, 1]) {
        const d = dBof(rmsOf(runGrain(inp, () => ({ sc })).out, 4 * SR, 8 * SR) / ref);
        worst = Math.max(worst, Math.abs(d));
        row.push(`${sc}: ${d.toFixed(2)}`);
      }
      const half = dBof(rmsOf(runGrain(inp, () => ({ g: 0.5, sc: 0.5 })).out, 4 * SR, 8 * SR) / ref);
      const shimmer = dBof(rmsOf(runGrain(inp, () => ({ sc: 0, pt: 1 })).out, 4 * SR, 8 * SR) / ref);
      worst = Math.max(worst, Math.abs(half), Math.abs(shimmer));
      rows.push(`${name} — scatter ${row.join(', ')} dB; grain 0.5 ${half.toFixed(2)} dB; pitch 1 at scatter 0 ${shimmer.toFixed(2)} dB`);
    }
    check(`grain: the layer alone keeps its level within ±3 dB of its input (${rows.join(' · ')})`, worst <= 3);
  }

  // The cloud decorrelates time and keeps the spectrum.
  {
    seed = 42;
    const inp = makeSignal(12, syllabicAt);
    const L = grainLength(20, SR);
    const latest = runGrain(inp, () => ({ sc: 0, size: 20 })).out;
    const cloud = runGrain(inp, () => ({ sc: 1, size: 20 })).out;
    const c0 = correlation(envelopeOf(inp, 4), envelopeOf(latest.subarray(L + 1), 4));
    const c1 = correlation(envelopeOf(inp, 4), envelopeOf(cloud, 4));
    const si = powerSpectrum(inp, 4);
    const so = powerSpectrum(cloud, 4);
    const bands = [220, 540, 1250].map((f) => [shareNear(si, f, 60), shareNear(so, f, 60)]);
    check(
      `grain: the cloud blurs time and keeps the spectrum — envelope correlation with the source ${c0.toFixed(2)} at scatter 0 (delay taken out), ${c1.toFixed(2)} at scatter 1; the probe's three partials keep their shares (${bands.map(([a, b]) => `${(100 * a).toFixed(0)}→${(100 * b).toFixed(0)}%`).join(', ')})`,
      c0 > 0.95 && c1 < 0.3 && bands.every(([a, b]) => Math.abs(a - b) < 0.05)
    );
  }

  // Hold.
  {
    seed = 42;
    const inp = makeSignal(12, (t) => (t < 4 ? syllabicAt(t) : 0));
    const ref = rmsOf(inp, 1 * SR, 3 * SR);
    const held = runGrain(inp, (t) => ({ hold: t >= 3.5, sc: 0.5 }));
    const unheld = runGrain(inp, () => ({ sc: 0.5 }));
    const heldDb = dBof(rmsOf(held.out, 10 * SR, 2 * SR) / ref);
    check(
      `grain: a hold outlasts its source — six seconds after the input stops the held texture is still at ${heldDb.toFixed(1)} dB re the source and the memory is frozen; unheld, the same input has drained to exact zeros`,
      heldDb > -6 && held.gl.frozen && peakAbs(unheld.out, 8 * SR) === 0 && !unheld.gl.frozen
    );

    seed = 42;
    const late = makeSignal(8, (t) => (t < 1 ? 0 : t < 5 ? syllabicAt(t) : 0));
    const early = runGrain(late, () => ({ hold: true, sc: 0.5 }));
    check(
      `grain: a hold with nothing captured is never silent — held from the first sample, it keeps listening until the memory has filled (${rmsOf(early.out, 1.5 * SR, 1.5 * SR).toFixed(4)} rms while filling), then freezes (${rmsOf(early.out, 6 * SR, 2 * SR).toFixed(4)} rms a second after the input stopped)`,
      rmsOf(early.out, 1.5 * SR, 1.5 * SR) > 0.01 && rmsOf(early.out, 6 * SR, 2 * SR) > 0.01 && early.gl.frozen
    );

    const tones = makeSignal(10, (t) => 0.3 * Math.sin(2 * Math.PI * (t < 5 ? 440 : 1000) * t));
    const rel = runGrain(tones, (t) => ({ hold: t >= 3.5 && t < 6, sc: 0.5 }));
    const during = shareNear(powerSpectrum(rel.out, 5.2, 5.9), 440, 50);
    const after440 = shareNear(powerSpectrum(rel.out, 7), 440, 50);
    const after1k = shareNear(powerSpectrum(rel.out, 7), 1000, 60);
    check(
      `grain: letting go resumes recording — held on 440 Hz while the source moves to 1000 Hz, the output stays at 440 (${(100 * during).toFixed(1)}%); a second after release it is all 1000 Hz (${(100 * after1k).toFixed(1)}%, ${(100 * after440).toFixed(3)}% left at 440)`,
      during > 0.99 && after1k > 0.99 && after440 < 0.001 && !rel.gl.frozen
    );
  }

  // The stutter: held, scatter 0, a short grain.
  {
    seed = 42;
    const inp = makeSignal(8, (t) => (t < 4 ? 0.25 * (rand() * 2 - 1) : 0));
    const L = grainLength(40, SR);
    const { out } = runGrain(inp, (t) => ({ hold: t >= 3.5, sc: 0, size: 40 }));
    const a0 = 6 * SR;
    const ac = (lag) => {
      let num = 0;
      let d1 = 0;
      let d2 = 0;
      for (let i = 0; i < SR; i++) {
        num += out[a0 + i] * out[a0 + i + lag];
        d1 += out[a0 + i] ** 2;
        d2 += out[a0 + i + lag] ** 2;
      }
      return num / (Math.sqrt(d1 * d2) || 1e-12);
    };
    check(
      `grain: the stutter — held at scatter 0 with 40 ms grains, noise comes out periodic at half the grain length (autocorrelation ${ac(L / 2).toFixed(4)} at ${L / 2} samples = 20 ms; ${ac(L / 2 + 37).toFixed(2)} off it, ${ac(L / 4).toFixed(2)} at a quarter), still sounding (${rmsOf(out, a0, SR).toFixed(3)} rms)`,
      ac(L / 2) > 0.999 && Math.abs(ac(L / 2 + 37)) < 0.3 && Math.abs(ac(L / 4)) < 0.3 && rmsOf(out, a0, SR) > 0.05
    );
  }

  // The mute gate.
  {
    seed = 42;
    const inp = makeSignal(6, () => 0.25 * (rand() * 2 - 1));
    const { out } = runGrain(inp, (t) => ({ hold: t >= 3.2, open: !(t >= 4 && t < 5) }));
    let last = 4 * SR;
    for (let i = 4 * SR; i < 5 * SR; i++) if (out[i] !== 0) last = i;
    const fade = (last - 4 * SR) / SR;
    check(
      `grain: the mute gate fades a held texture to exact zeros in ${GRAIN_RELEASE_S} s (measured ${fade.toFixed(3)} s) and brings it back when it reopens (${rmsOf(out, 5.3 * SR, 0.7 * SR).toFixed(3)} rms)`,
      fade <= GRAIN_RELEASE_S + 0.003 && fade > GRAIN_RELEASE_S - 0.02 && peakAbs(out, 4.25 * SR, 5 * SR) === 0 &&
        rmsOf(out, 5.3 * SR, 0.7 * SR) > 0.05
    );
  }

  // The amount is slewed: at the output a step in it would be a click.
  {
    seed = 42;
    const inp = makeSignal(5, () => 0.25 * (rand() * 2 - 1));
    const down = runGrain(inp, (t) => ({ g: t >= 3 ? 0 : 1, sc: 0.7 }));
    let last = 3 * SR;
    for (let i = 3 * SR; i < inp.length; i++) if (down.out[i] !== inp[i]) last = i;
    const fade = (last - 3 * SR) / SR;
    // Just before the knob moved the output is all grains; just after the
    // fade it is the input, sample for sample; in between both are present.
    const mid = rmsOf(down.out, 3 * SR + 400, 160);
    const steady = runGrain(inp, () => ({ g: 0.5, sc: 0.7 }));
    const stepped = runGrain(inp, (t) => ({ g: t >= 3 ? 0.5 : 1, sc: 0.7 }));
    let settles = 0;
    for (let i = 3 * SR; i < inp.length; i++) if (stepped.out[i] !== steady.out[i]) settles = i;
    const rmsSteady = rmsOf(steady.out, 4 * SR, SR);
    check(
      `grain: the amount is slewed, ${GRAIN_SLEW_S * 1000} ms for the whole range — pulled from 1 to 0 the output is the input again, sample for sample, ${fade.toFixed(4)} s later (never a cut: ${mid.toFixed(3)} rms half-way), the amount in force is then 0, and a layer started AT its amount does not ramp (level ${runGrain(inp.subarray(0, 256), () => ({ g: 0.6 })).gl.level}); pulled to 0.5 it settles at the level a steady 0.5 has (${rmsOf(stepped.out, 4 * SR, SR).toFixed(4)} vs ${rmsSteady.toFixed(4)} rms)`,
      fade > GRAIN_SLEW_S - 0.004 && fade <= GRAIN_SLEW_S + 0.003 && mid > 0.05 && down.gl.level === 0 &&
        runGrain(inp.subarray(0, 256), () => ({ g: 0.6 })).gl.level === 0.6 && stepped.gl.level === 0.5 &&
        Math.abs(dBof(rmsOf(stepped.out, 4 * SR, SR) / rmsSteady)) < 0.5 && settles > 3 * SR
    );
  }

  // Determinism, block sizes, bad knobs.
  {
    seed = 42;
    const inp = makeSignal(5, syllabicAt);
    const knobs = () => ({ sc: 0.7, pt: 0.5 });
    const a = runGrain(inp, knobs).out;
    const b = runGrain(inp, knobs).out;
    let threw = false;
    let odd = null;
    try {
      odd = [1, 37, 500].map((n) => runGrain(inp, knobs, n).out);
    } catch {
      threw = true;
    }
    check(
      'grain: two runs are bit-identical, and so is the same input in blocks of 1, 37 and 500 samples (the layer is sample-exact, whatever the quantum)',
      sameSamples(a, b) && !threw && odd.every((o) => sameSamples(o, a))
    );
    // Stereo: one set of grains reads every channel at the same positions,
    // so the image is the source's (a right channel at 0.7 of the left stays
    // exactly that, cloud, shimmer and all).
    {
      const left = inp;
      const right = inp.map((v) => 0.7 * v);
      const gl = new GrainLayer(SR, 2);
      let worst = 0;
      let energy = 0;
      for (let f = 0; f + 128 <= left.length; f += 128) {
        const ob = [new Float32Array(128), new Float32Array(128)];
        gl.process([left.subarray(f, f + 128), right.subarray(f, f + 128)], ob, 2, 128, 1, 120, 0.7, 0.5, false, true);
        for (let i = 0; i < 128; i++) {
          worst = Math.max(worst, Math.abs(ob[1][i] - 0.7 * ob[0][i]));
          energy += ob[0][i] * ob[0][i];
        }
      }
      check(
        `grain: stereo grains share their positions — a right channel at 0.7 of the left comes out at 0.7 of the left (worst ${worst.toExponential(1)})`,
        worst < 1e-6 && energy > 1
      );
    }
    const nan = runGrain(inp, () => ({ g: NaN, size: NaN, sc: NaN, pt: NaN })).out;
    const wild = runGrain(inp, () => ({ g: 5, size: 1e9, sc: -3, pt: Infinity })).out;
    check(
      `grain: knobs that are NaN or far out of range never throw and never go non-finite (NaN grain = the input untouched; wild peak ${peakAbs(wild).toFixed(3)})`,
      nan.every(Number.isFinite) && wild.every(Number.isFinite) && sameSamples(nan, inp) && peakAbs(wild) < 1
    );
  }
}

async function tier2Grain() {
  const RESTING = workletParams(DEFAULTS);
  const probe = () => {
    seed = 4242;
    return syllabic(0.25);
  };

  // At rest the layer does not exist.
  try {
    check(
      `grain: the resting surface carries the layer switched off (grain ${RESTING.grain}, size ${RESTING.grainSize} ms, scatter ${RESTING.grainScatter}, pitch ${RESTING.grainPitch}, hold ${RESTING.grainHold}), and no picture key reaches it`,
      RESTING.grain === 0 && RESTING.grainSize === 120 && RESTING.grainScatter === DEFAULTS.audioGrainScatter && RESTING.grainPitch === 0 &&
        RESTING.grainHold === false && JSON.stringify(workletParams({})) === JSON.stringify(RESTING)
    );
    const { grain: _g, grainSize: _s, grainScatter: _c, grainPitch: _p, grainHold: _h, ...before } = RESTING;
    const msgs = [];
    const a = await renderThrough(before, probe(), 4); // the round-9 surface: no grain keys at all
    const b = await renderThrough(RESTING, probe(), 4, { messages: msgs });
    const c = await renderThrough({ ...RESTING, grainSize: 30, grainScatter: 1, grainPitch: 1, grainHold: true }, probe(), 4);
    const stats = msgs.filter((m) => m?.type === 'stats');
    check(
      `grain: at grain 0 the sound is the sound without the layer, sample for sample — whatever its other knobs say — and its memory is never allocated (${stats.length} stats reports, all grain: false)`,
      sameSamples(a.out, b.out) && sameSamples(a.out, c.out) && stats.length >= 3 && stats.every((m) => m.grain === false)
    );
    const up = [];
    await renderThrough({ ...RESTING, grain: 0.5 }, probe(), 2.5, { messages: up });
    check(
      'grain: the memory is allocated the first time grain rises above 0 (the stats then report it)',
      up.filter((m) => m?.type === 'stats').length >= 2 && up.filter((m) => m?.type === 'stats').every((m) => m.grain === true)
    );
  } catch (e) {
    check(`grain rest render (${e.message})`, false);
  }

  // One resting state for the layer's own knobs, and determinism.
  try {
    const a = await renderThrough({ ...RESTING, grain: 0.6 }, probe(), 5);
    const bare = await renderThrough({ grain: 0.6 }, probe(), 5);
    const again = await renderThrough({ ...RESTING, grain: 0.6 }, probe(), 5);
    check(
      'grain: the worklet’s built-in size, scatter and pitch are the shipped defaults (grain up, nothing else given → the same samples), and two renders are bit-identical',
      sameSamples(a.out, bare.out) && sameSamples(a.out, again.out) && peakAbs(a.out) > 0.01
    );
    const dense = { ...RESTING, grain: 1, grainScatter: 0.7, grainPitch: 0.5 };
    const d1 = await renderThrough(dense, probe(), 5);
    const d2 = await renderThrough(dense, probe(), 5);
    check('grain: a pitched cloud of the finished sound (body, smear, then grains) renders bit-identically twice', sameSamples(d1.out, d2.out) && !sameSamples(d1.out, a.out));
  } catch (e) {
    check(`grain determinism render (${e.message})`, false);
  }

  // Silence in, silence out — through the whole chain.
  try {
    const { out } = await renderThrough({ ...RESTING, grain: 1, grainScatter: 1, grainPitch: 1 }, () => {}, 2);
    check('grain: digital silence in → exact zeros out, through the body, the smear, the grains and the clip', peakAbs(out) === 0);
  } catch (e) {
    check(`grain silence render (${e.message})`, false);
  }

  // Bounded at every extreme, at John's defaults, under full-scale drive.
  try {
    const loud = (data) => {
      for (let i = 0; i < data.length; i++) {
        let v = 0;
        for (const f of BODY_FUNDAMENTALS) v += Math.sin((2 * Math.PI * f * i) / SR) / 3;
        data[i] = v;
      }
    };
    const cases = [
      ['size 10', { grainSize: 10, grainScatter: 1, grainPitch: 1 }],
      ['size 500', { grainSize: 500, grainScatter: 1, grainPitch: 1 }],
      ['scatter 0', { grainScatter: 0, grainPitch: 0 }],
      ['scatter 0.05', { grainScatter: 0.05, grainPitch: 0 }], // nearly coherent grains under the cloud's gain
      ['held', { grainScatter: 1, grainPitch: 1, grainHold: true }],
      ['held, scatter 0.05', { grainScatter: 0.05, grainHold: true }],
    ];
    const peaks = [];
    let ok = true;
    for (const [name, extra] of cases) {
      const { out } = await renderThrough({ ...RESTING, grain: 1, ...extra }, loud, 6);
      const pk = peakAbs(out);
      peaks.push(`${name} ${pk.toFixed(3)}`);
      if (!out.every(Number.isFinite) || pk > 0.5) ok = false;
    }
    check(`grain: full-scale resonant drive stays finite and under the soft clip at every extreme — the layer sits before the clip, so the clip bounds whatever the grains sum to (peaks: ${peaks.join(', ')}; ≤ 0.5)`, ok);
  } catch (e) {
    check(`grain loud render (${e.message})`, false);
  }

  // NaN/Inf in the stream, with the layer up.
  try {
    const { out } = await renderThrough(
      { ...BODY, grain: 1, grainScatter: 0.6, grainPitch: 0.5 },
      (data) => {
        fillNoise(0.1)(data);
        data[1000] = NaN;
        data[2000] = Infinity;
        data[90000] = -Infinity;
      },
      3
    );
    check('grain: injected NaN/Inf → finite output, processor alive', out.every(Number.isFinite) && rmsOf(out, 2 * SR, 0.9 * SR) > 1e-6);
  } catch (e) {
    check(`grain NaN render (${e.message})`, false);
  }

  // The mute gate's plumbing: the job reports the element's audibility, the
  // graph forwards it to the worklet only when it changes. (Fakes on both
  // sides: no tap is made here — taps are permanent, and tier 3 owns one.)
  try {
    const el = document.createElement('audio');
    const job = new AudioJob(el, { enabled: true });
    const said = [];
    job.graph = { setGrainGate: (tap, open) => said.push(open), bypass() {} };
    job.tap = { engaged: false };
    const tick = () => new Promise((r) => setTimeout(r, 30));
    el.muted = true;
    await tick();
    el.muted = false;
    await tick();
    el.volume = 0;
    await tick();
    el.volume = 0.4;
    await tick();
    job.destroy();
    el.muted = true; // after destroy: nobody is listening
    await tick();
    const graph = acquireAudio();
    const posted = [];
    const tap = { grainOpen: true, worklet: { port: { postMessage: (m) => posted.push(m) } } };
    graph.setGrainGate(tap, true); // no change: nothing sent
    graph.setGrainGate(tap, false);
    graph.setGrainGate(tap, false);
    graph.setGrainGate(tap, true);
    check(
      `grain: the mute gate is driven by the element — muted or at volume 0 closes it, unmuted or raised reopens it, and a destroyed job stops listening (${said.join(', ')}); the graph tells the worklet only on a change (${posted.map((m) => `${m.type} ${m.open}`).join(', ')})`,
      said.join() === 'false,true,false,true' && posted.length === 2 && posted[0].type === 'grainGate' && posted[0].open === false &&
        posted[1].open === true && tap.grainOpen === true
    );
  } catch (e) {
    check(`grain mute-gate plumbing (${e.message})`, false);
  }

  // The layer's input is the finished sound, and the body and the smear
  // run on beneath it.
  try {
    const L = grainLength(120, SR);
    const rows = [];
    let worst = 0;
    for (const [name, base] of [['John’s defaults', RESTING], ['dry 1', { ...RESTING, direct: 1 }]]) {
      const live = await renderThrough(base, probe(), 6);
      const late = await renderThrough({ ...base, grain: 1, grainScatter: 0 }, probe(), 6);
      let err = 0;
      for (let i = 2 * SR; i < live.out.length; i++) err = Math.max(err, Math.abs(late.out[i] - live.out[i - (L + 1)]));
      worst = Math.max(worst, err);
      rows.push(`${name}: max error ${err.toExponential(1)}`);
    }
    check(
      `grain: the layer is last — at grain 1, scatter 0, not held, the output is the grain-0 output (body, wash and clip) ${L + 1} samples late, i.e. one 120 ms grain: the whole finished sound is delayed by the grain length (${rows.join('; ')})`,
      worst < 1e-6
    );

    const ref = await renderThrough(RESTING, probe(), 6);
    const down = await renderThrough({ ...RESTING, grain: 1, grainScatter: 0.7, grainPitch: 0.5 }, probe(), 6, {
      events: [{ at: 3, msg: { type: 'params', params: { grain: 0 } } }],
    });
    let last = 3 * SR;
    for (let i = 3 * SR; i < ref.out.length; i++) if (down.out[i] !== ref.out[i]) last = i;
    const step = (buf) => {
      let m = 0;
      for (let i = 3 * SR - 4800; i < 3 * SR + 4800; i++) m = Math.max(m, Math.abs(buf[i] - buf[i - 1]));
      return m;
    };
    let differed = false;
    for (let i = 2 * SR; i < 3 * SR; i++) if (down.out[i] !== ref.out[i]) differed = true;
    check(
      `grain: the body and the smear stay live under the grains — a pitched cloud at grain 1, the knob pulled to 0 at 3 s: ${((last - 3 * SR) / SR * 1000).toFixed(1)} ms later (the amount’s slew) the output is, sample for sample, the render that never had grains; and it gets there without a click (largest sample-to-sample step in the 200 ms around it ${step(down.out).toFixed(4)}; the live sound’s own ${step(ref.out).toFixed(4)})`,
      differed && last - 3 * SR <= (GRAIN_SLEW_S + 0.003) * SR + 128 && last > 3 * SR && step(down.out) < 3 * step(ref.out)
    );
  } catch (e) {
    check(`grain placement render (${e.message})`, false);
  }

  // The level through the whole chain. The layer now sees pre-clip levels
  // several times the stream's (the wash at level 0.75) and is followed by
  // the clip, so the law tier 1 pins on the layer alone is re-measured here
  // against the finished sound, at John's defaults and with dry up.
  try {
    const rows = [];
    let worst = 0;
    for (const [name, base] of [['defaults', RESTING], ['dry 1', { ...RESTING, direct: 1 }]]) {
      for (const [inName, build] of [['noise', () => { seed = 42; return fillNoise(0.25); }], ['probe', probe]]) {
        const lvl = async (extra) => rmsOf((await renderThrough({ ...base, ...extra }, build(), 9)).out, 5 * SR, 4 * SR);
        const ref = await lvl({});
        const row = [];
        for (const sc of [0, 0.5, 1]) {
          const d = dBof((await lvl({ grain: 1, grainScatter: sc })) / ref);
          worst = Math.max(worst, Math.abs(d));
          row.push(d.toFixed(2));
        }
        const shimmer = dBof((await lvl({ grain: 1, grainScatter: 0, grainPitch: 1 })) / ref);
        worst = Math.max(worst, Math.abs(shimmer));
        rows.push(`${name}, ${inName}: ${row.join(' / ')} dB; pitch 1 at scatter 0 ${shimmer.toFixed(2)} dB`);
      }
    }
    check(`grain: through the whole chain the level at grain 1 stays within ±3 dB of the finished sound at grain 0, at scatter 0 / 0.5 / 1 (${rows.join(' · ')})`, worst <= 3);
  } catch (e) {
    check(`grain level render (${e.message})`, false);
  }

  // A hold outlasts the wash beneath it; a closed mute gate does not reset
  // what is still ringing beneath. (John's defaults: the 47 s tail.)
  try {
    const stops = (data) => {
      seed = 4242;
      for (let i = 0; i < Math.min(data.length, 4 * SR); i++) data[i] = syllabicAt(i / SR);
    };
    const G = { ...RESTING, grain: 1, grainScatter: 0.5 };
    const live = await renderThrough(RESTING, stops, 20);
    const held = await renderThrough(G, stops, 20, { events: [{ at: 3.5, msg: { type: 'params', params: { grainHold: true } } }] });
    const liveDb = dBof(rmsOf(live.out, 18 * SR, 2 * SR) / rmsOf(live.out, 1 * SR, 2 * SR));
    const heldDb = dBof(rmsOf(held.out, 18 * SR, 2 * SR) / rmsOf(held.out, 1 * SR, 2 * SR));
    check(
      `grain: a hold freezes the finished sound and outlasts the wash beneath it — at John’s defaults, fourteen seconds after the source stops the live sound has fallen ${(-liveDb).toFixed(1)} dB while the held texture stands at ${heldDb >= 0 ? '+' : ''}${heldDb.toFixed(1)} dB re what it was while the source played`,
      heldDb > -3 && liveDb < -12
    );

    const gate = (open, at) => ({ at, msg: { type: 'grainGate', open } });
    const open = await renderThrough(G, stops, 12);
    const shut = await renderThrough(G, stops, 12, { events: [gate(false, 4), gate(true, 8)] });
    const half = await renderThrough({ ...G, grain: 0.5 }, stops, 12, { events: [gate(false, 4), gate(true, 8)] });
    const after = dBof(rmsOf(shut.out, 9 * SR, 2 * SR) / rmsOf(open.out, 9 * SR, 2 * SR));
    check(
      `grain: the mute gate over a ringing wash, not held — closed at grain 1 the output is exact zeros (from ${GRAIN_RELEASE_S} s after it closes: at 1 the grains are all there is), but the body and the smear ring on beneath and are NOT reset, so reopened the grains of the tail are back at the level they would have had (${after.toFixed(2)} dB re a gate that never closed); at grain 0.5 the live share keeps sounding through the closed gate (${rmsOf(half.out, 5 * SR, 2 * SR).toFixed(4)} rms)`,
      peakAbs(shut.out, (4 + GRAIN_RELEASE_S + 0.01) * SR, 8 * SR) === 0 && Math.abs(after) < 1 && rmsOf(shut.out, 9 * SR, 2 * SR) > 0.002 &&
        rmsOf(half.out, 5 * SR, 2 * SR) > 0.002
    );
  } catch (e) {
    check(`grain long-tail render (${e.message})`, false);
  }

  // Hold meets the silence gate, and the mute gate. (A short body with no
  // smear, so the body's own ring is over in seconds and what is left is
  // the hold.)
  try {
    const P = { ...BODY, direct: 1, grain: 1, grainScatter: 0.5 };
    const source = (data) => {
      seed = 4242;
      for (let i = 0; i < Math.min(data.length, 4 * SR); i++) data[i] = syllabicAt(i / SR);
    };
    const hold = (on, at) => ({ at, msg: { type: 'params', params: { grainHold: on } } });
    const unheld = await renderThrough(P, source, 14);
    const held = await renderThrough(P, source, 14, { events: [hold(true, 3.5)] });
    const heldRms = rmsOf(held.out, 12 * SR, 2 * SR);
    check(
      `grain: through the worklet a hold sustains through silence — eight seconds after the source stops, with the body beneath it long rung out, the output is still at ${heldRms.toFixed(4)} rms (the silence gate does not close on a held texture, and does not reset its memory), while unheld the same source has fallen to exact zeros (from 6 s: the body’s ring, then the grains still reading it)`,
      heldRms > 0.01 && peakAbs(unheld.out, 6 * SR) === 0 && peakAbs(unheld.out, 0, 4 * SR) > 0.01
    );

    const muted = await renderThrough(P, source, 14, {
      events: [hold(true, 3.5), { at: 6, msg: { type: 'grainGate', open: false } }, { at: 11, msg: { type: 'grainGate', open: true } }],
    });
    const back = rmsOf(muted.out, 12 * SR, 2 * SR);
    check(
      `grain: the mute gate — closed at 6 s, a held texture is gone (exact zeros from ${GRAIN_RELEASE_S} s later: the grains are the last thing in the chain, and at grain 1 all of it); reopened with the source still silent, it comes back (${back.toFixed(4)} rms) because reopening lifts the silence gate`,
      peakAbs(muted.out, (6 + GRAIN_RELEASE_S + 0.01) * SR, 11 * SR) === 0 && rmsOf(muted.out, 4.5 * SR, 1.4 * SR) > 0.01 && back > 0.01
    );

    const released = await renderThrough(P, source, 14, { events: [hold(true, 3.5), hold(false, 8)] });
    check(
      'grain: letting go of a hold over a silent source returns to silence in, silence out — the grains still sounding finish their windows, the chain beneath is already silent, and the output is exact zeros within a second of the release (at 8 s)',
      rmsOf(released.out, 6 * SR, 1.5 * SR) > 0.01 && peakAbs(released.out, 9 * SR) === 0
    );
  } catch (e) {
    check(`grain hold render (${e.message})`, false);
  }
}

// --- Tier 3: live tap (button = autoplay gesture) ----------------------------

function wavUrl(freq = 440, seconds = 2, sr = 22050) {
  const n = (seconds * sr) | 0;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const w = (off, s) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  w(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    v.setInt16(44 + i * 2, Math.sin((2 * Math.PI * freq * i) / sr) * 0.5 * 32767, true);
  }
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

const waitFor = async (fn, timeout = 5000) => {
  const t0 = performance.now();
  for (;;) {
    try {
      if (fn()) return true;
    } catch {
      /* retry */
    }
    if (performance.now() - t0 >= timeout) return false;
    await new Promise((r) => setTimeout(r, 100));
  }
};

async function tier3() {
  const el = document.createElement('audio');
  el.src = wavUrl();
  el.loop = true;
  document.body.appendChild(el);
  await el.play();

  check('blob-source element gates as safe', tapSafety(el) === 'safe');

  const params = {
    enabled: true,
    audioEnabled: true,
    audioMix: 1,
    audioMaxTaps: 4,
    audioSustain: 4,
    audioDrive: 0.5,
    audioDirect: 1, // pinned: the live tier was written with the source let
    audioBodyMix: 1, // through at body amount 1, not the resting 0 and 2
    audioFeedback: false,
  };

  const graph = acquireAudio();
  check('audio graph available', !!graph);
  await graph.ctx.resume();

  const job1 = new AudioJob(el, params);
  job1.setAllowed(true);
  check('job engages a playing element', await waitFor(() => job1.tap?.engaged));

  let stats = null;
  let workletError = null;
  const watch = (job) => {
    if (!job.tap?.worklet) return;
    const prev = job.tap.worklet.port.onmessage;
    job.tap.worklet.port.onmessage = (e) => {
      if (e.data?.type === 'stats') stats = e.data;
      if (e.data?.type === 'error') workletError = e.data.message;
      prev?.(e);
    };
  };
  watch(job1);
  check('worklet reports signal (rms > 0)', await waitFor(() => stats && stats.rms > 0.01, 4000));

  // Live smear flip — params reach the worklet without error.
  params.audioFeedback = true;
  job1.applyParams();
  stats = null;
  check(
    'live smear toggle: worklet alive, no error',
    (await waitFor(() => stats && stats.rms > 0.01, 4000)) && !workletError
  );
  params.audioFeedback = false;
  job1.applyParams();

  // Live grain layer (round 10): the knobs reach the worklet, its memory is
  // allocated only once grain is up, and the element's mute closes the
  // grain gate on the real tap (and unmuting reopens it).
  check('live: before grain is raised the worklet reports no grain memory', stats?.grain === false);
  params.audioGrain = 0.8;
  params.audioGrainScatter = 0.7;
  params.audioGrainHold = true;
  job1.applyParams();
  stats = null;
  check(
    'live grain + hold: worklet alive, no error, memory allocated',
    (await waitFor(() => stats && stats.rms > 0.01 && stats.grain === true, 4000)) && !workletError
  );
  el.muted = true;
  const closed = await waitFor(() => job1.tap.grainOpen === false, 2000);
  el.muted = false;
  const reopened = await waitFor(() => job1.tap.grainOpen === true, 2000);
  el.volume = 0;
  const closedByVolume = await waitFor(() => job1.tap.grainOpen === false, 2000);
  el.volume = 1;
  check(
    'live: muting the element closes the grain gate on its tap, unmuting reopens it, and volume 0 closes it too',
    closed && reopened && closedByVolume && (await waitFor(() => job1.tap.grainOpen === true, 2000)) && !workletError
  );
  params.audioGrain = 0;
  params.audioGrainHold = false;
  job1.applyParams();

  // Permanence: a second direct tap must throw; our graph must reuse.
  let threw = false;
  try {
    graph.ctx.createMediaElementSource(el);
  } catch {
    threw = true;
  }
  check('second raw tap throws (permanence)', threw);

  const tapBefore = job1.tap;
  job1.destroy();
  const job2 = new AudioJob(el, params);
  job2.setAllowed(true);
  check(
    'job recreate reuses the tap (no InvalidStateError)',
    (await waitFor(() => job2.tap?.engaged)) && job2.tap === tapBefore
  );

  job2.params = { ...params, enabled: false };
  job2.applyParams();
  check('disable bypasses cleanly', await waitFor(() => !job2.tap.engaged));

  check('no worklet errors across the live tier', !workletError);

  el.pause();
  line('tier 3 done.', '');
}

// --- run ---------------------------------------------------------------------

(async () => {
  status.innerHTML = '';
  try {
    tier1();
  } catch (e) {
    check(`tier 1 crashed (${e.message})`, false);
  }
  try {
    tier1Grain();
  } catch (e) {
    check(`tier 1 (grain) crashed (${e.message})`, false);
  }
  await tier2();
  const done = document.createElement('div');
  done.id = 'done';
  done.textContent = `AUTO TIERS COMPLETE: ${passCount} passed, ${failCount} failed`;
  done.className = failCount === 0 ? 'pass' : 'fail';
  status.appendChild(done);
})();

document.getElementById('live').addEventListener('click', async () => {
  try {
    await tier3();
  } catch (e) {
    check(`tier 3 crashed (${e.message})`, false);
  }
  const done = document.createElement('div');
  done.id = 'live-done';
  done.textContent = `LIVE TIER COMPLETE: ${passCount} passed, ${failCount} failed (cumulative)`;
  done.className = failCount === 0 ? 'pass' : 'fail';
  status.appendChild(done);
});
