// Programs, geometry, and per-job GPU resource bundles. Allocate-once
// discipline lives here: bundles are created via texStorage2D and reused
// every frame — the rVFC path performs zero GPU allocations.
//
// Per-frame order (correction #3 in the build plan): composite the incoming
// frame INTO the accumulator, then run K sort passes ON the accumulator, so
// sort progress genuinely accumulates across frames. A reset replaces the
// composite with a clean copy of the frame — the keyframe rhythm.

import { VERT_FULLSCREEN } from './shaders/common.js';
import { FRAG_PASSTHROUGH } from './shaders/passthrough.js';
import { FRAG_COMPOSITE } from './shaders/composite.js';
import { FRAG_SORT } from './shaders/sort.js';
import { FRAG_FIELD } from './shaders/field.js';
import { FRAG_EDGE } from './shaders/edge.js';
import { FRAG_OUTPUT } from './shaders/output.js';

export function createPipeline(gl) {
  // Fullscreen triangle.
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const passthrough = buildProgram(gl, VERT_FULLSCREEN, FRAG_PASSTHROUGH, [
    'uTex',
    'uFlipY',
  ]);
  const composite = buildProgram(gl, VERT_FULLSCREEN, FRAG_COMPOSITE, [
    'uFrame',
    'uAccum',
    'uPrev',
    'uDrift',
    'uXf',
    'uXfOn',
    'uDecay',
    'uThreshold',
    'uBlend',
    'uMix',
  ]);
  const sort = buildProgram(gl, VERT_FULLSCREEN, FRAG_SORT, [
    'uTex',
    'uField',
    'uUseFlow',
    'uFacets',
    'uSectorJitter',
    'uParity',
    'uStride',
    'uThreshold',
    'uTemp',
    'uMotionGate',
    'uSeed',
    'uKey',
    'uAngle',
    'uEdge',
    'uEdgeGate',
  ]);
  const edge = buildProgram(gl, VERT_FULLSCREEN, FRAG_EDGE, ['uFrame', 'uTexel']);
  // The output program (round 10): present()'s other program, used only
  // while something is done on the way to the canvas — the mirrors' fold,
  // the channel split, the hue, the three levels (round 11).
  const output = buildProgram(gl, VERT_FULLSCREEN, FRAG_OUTPUT, [
    'uTex',
    'uFold',
    'uAspect',
    'uTheta',
    'uWedge',
    'uSplitOn',
    'uSplit',
    'uHueOn',
    'uHue',
    'uGainOn',
    'uGain',
  ]);
  // The hue's matrix, column-major, rebuilt in place per present: no
  // allocation in the frame path.
  const hueMat = new Float32Array(9);
  const field = buildProgram(gl, VERT_FULLSCREEN, FRAG_FIELD, [
    'uProcSize',
    'uScale',
    'uSpeed',
    'uTime',
    'uAmount',
    'uFlowSeed',
  ]);

  // The loop transform's matrix (round 10), column-major for uniformMatrix2fv.
  // Allocated once: the frame path fills it in place.
  const loopXf = new Float32Array(4);

  // Advances once per sort pass so the temperature hash draws fresh pairs
  // every pass; wraps far below integer precision loss.
  let sortSeed = 0;

  function drawQuad() {
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  function bindWrite(bundle) {
    const write = 1 - bundle.read;
    gl.bindFramebuffer(gl.FRAMEBUFFER, bundle.accum[write].fbo);
    gl.viewport(0, 0, bundle.w, bundle.h);
    return write;
  }

  // Keep a clean downscaled copy of the frame just consumed — the motion
  // reference for the NEXT composite. Runs after every reset/composite so
  // the reference is always exactly one frame behind, whatever mode the
  // job is in. `primed` marks a bundle whose reference holds a real frame
  // (a fresh bundle's is zeroed: diffing against it reads the whole frame
  // as motion), so runMotionCopy's caller knows to reset first.
  function snapshotPrev(bundle) {
    bundle.primed = true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, bundle.prev.fbo);
    gl.viewport(0, 0, bundle.w, bundle.h);
    gl.useProgram(passthrough.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bundle.frameTex);
    gl.uniform1i(passthrough.uniforms.uTex, 0);
    gl.uniform1f(passthrough.uniforms.uFlipY, 0);
    drawQuad();
  }

  return {
    // Upload the current decoded frame. Throws SecurityError on a tainted
    // source — callers abandon the job so the original stays visible.
    uploadFrame(bundle, source) {
      gl.bindTexture(gl.TEXTURE_2D, bundle.frameTex);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        bundle.srcW,
        bundle.srcH,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source
      );
    },

    // Keyframe: overwrite the accumulator with a clean copy of the frame.
    // (Frame alpha is 1, so a reset also floods the motion trail hot for
    // one frame — a fresh keyframe is "all new material", which is right.)
    runReset(bundle) {
      const write = bindWrite(bundle);
      gl.useProgram(passthrough.handle);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bundle.frameTex);
      gl.uniform1i(passthrough.uniforms.uTex, 0);
      gl.uniform1f(passthrough.uniforms.uFlipY, 0);
      drawQuad();
      bundle.read = write;
      snapshotPrev(bundle);
    },

    // Feedback: incoming frame composited against the drifted, decaying
    // accumulator (the proposal's shader), motion trail written to alpha
    // against the clean previous frame. The prev snapshot happens AFTER
    // the draw so the composite always sees the frame before this one.
    // blend: 0 brighter · 1 mix · 2 screen · 3 add (FEEDBACK_BLENDS order);
    // mix: how much of the trail survives. The defaults (0, 1) are the
    // original brighter-wins composite, bit for bit.
    // zoom, twist (round 10): the loop transform — each frame the trail
    // grows by 1 + zoom about the frame's centre (negative = it shrinks
    // toward it) and turns clockwise by `twist` degrees. The history is
    // sampled at the inverse, so the matrix handed to the shader is
    // (1/s)·R(−θ), with the turn taken in pixel space (a = w/h) so it is
    // rigid on a frame that is not square. Both 0 (the default) leaves the
    // flag off and the shader on its old path: bit-identical.
    runComposite(bundle, { driftX, driftY, decay, threshold, blend = 0, mix = 1, zoom = 0, twist = 0 }) {
      const write = bindWrite(bundle);
      gl.useProgram(composite.handle);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bundle.frameTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bundle.accum[bundle.read].tex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, bundle.prev.tex);
      gl.uniform1i(composite.uniforms.uFrame, 0);
      gl.uniform1i(composite.uniforms.uAccum, 1);
      gl.uniform1i(composite.uniforms.uPrev, 2);
      gl.uniform2f(composite.uniforms.uDrift, driftX, driftY);
      const z = Number(zoom) || 0;
      const t = Number(twist) || 0;
      if (z !== 0 || t !== 0) {
        const s = Math.max(0.5, 1 + z); // far past the panel's ±0.05; never 0
        const th = (t * Math.PI) / 180;
        const a = bundle.w / bundle.h;
        const c = Math.cos(th) / s;
        const sn = Math.sin(th) / s;
        loopXf[0] = c; // column 0: (m00, m10)
        loopXf[1] = -a * sn;
        loopXf[2] = sn / a; // column 1: (m01, m11)
        loopXf[3] = c;
        gl.uniformMatrix2fv(composite.uniforms.uXf, false, loopXf);
        gl.uniform1f(composite.uniforms.uXfOn, 1);
      } else {
        gl.uniform1f(composite.uniforms.uXfOn, 0);
      }
      gl.uniform1f(composite.uniforms.uDecay, decay);
      gl.uniform1f(composite.uniforms.uThreshold, threshold);
      gl.uniform1i(composite.uniforms.uBlend, blend | 0);
      gl.uniform1f(composite.uniforms.uMix, mix);
      drawQuad();
      bundle.read = write;
      gl.activeTexture(gl.TEXTURE0);
      snapshotPrev(bundle);
    },

    // Follow motion with feedback off (round 11, 2026-12-07; John: "Yes,
    // decouple it."): the frame as a clean copy of itself in RGB — bit for
    // bit what runReset writes — while alpha carries the motion trail, the
    // same measure and the same 0.90 decay the composite keeps, against the
    // same clean previous frame. It IS the composite, run as a wire: no
    // drift, no transform (the shader's old path, history at vUV), blend
    // amount 0, so kept = mix(incoming, ·, 0) = incoming exactly and the
    // dark-barrier mask then chooses between incoming and itself — decay
    // and threshold are never seen in RGB. The history is read for its
    // alpha alone. Tier 0 pins the bytes against a reset. Only for a primed
    // bundle (snapshotPrev): on a fresh one the caller resets first.
    runMotionCopy(bundle) {
      this.runComposite(bundle, { driftX: 0, driftY: 0, decay: 0, threshold: 0, blend: 0, mix: 0 });
    },

    // K compare-exchange passes ping-ponging over the working buffer.
    // Schedule: a descending stride ladder (largest power of two ≤ streak
    // down to 1, two passes per level for both parities), cycled until the
    // pass budget is spent. Long strides move pixels far fast; stride 1
    // settles the local order.
    // Renders the direction field for this frame (call once per frame,
    // before the sort passes, whenever flow is in play).
    runFieldPass(bundle, { amount, scale, speed, time, seed }) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bundle.field.fbo);
      gl.viewport(0, 0, bundle.fieldW, bundle.fieldH);
      gl.useProgram(field.handle);
      gl.uniform2f(field.uniforms.uProcSize, bundle.w, bundle.h);
      gl.uniform1f(field.uniforms.uScale, scale);
      gl.uniform1f(field.uniforms.uSpeed, speed);
      gl.uniform1f(field.uniforms.uTime, time);
      gl.uniform1f(field.uniforms.uAmount, amount);
      gl.uniform1f(field.uniforms.uFlowSeed, seed ?? 0);
      drawQuad();
    },

    // The edge map for the edges gate (round 8 part 3): Sobel on the CLEAN
    // uploaded frame (frameTex — the raw upload in both the reset and the
    // composite paths), never on the sorted buffer. Call once per frame or
    // still, after the upload, whenever edgeGate is not 0.
    runEdgePass(bundle) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bundle.edge.fbo);
      gl.viewport(0, 0, bundle.w, bundle.h);
      gl.useProgram(edge.handle);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bundle.frameTex);
      gl.uniform1i(edge.uniforms.uFrame, 0);
      gl.uniform2f(edge.uniforms.uTexel, 1 / bundle.w, 1 / bundle.h);
      drawQuad();
    },

    runSortPasses(bundle, passes, threshold, streak, opts = {}) {
      if (passes <= 0) return;
      let top = 1;
      while (top * 2 <= Math.max(1, streak || 1)) top *= 2;
      const schedule = [];
      for (let s = top; s >= 1; s >>= 1) schedule.push([s, 0], [s, 1]);

      gl.useProgram(sort.handle);
      gl.uniform1f(sort.uniforms.uThreshold, threshold);
      gl.uniform1f(sort.uniforms.uTemp, opts.temperature ?? 0);
      gl.uniform1f(sort.uniforms.uMotionGate, opts.motionGate ?? 0);
      gl.uniform1f(sort.uniforms.uUseFlow, opts.flow ? 1 : 0);
      gl.uniform1f(sort.uniforms.uFacets, opts.facets ? 1 : 0);
      // The ordering key (SORT_BY order in params.js); absent = 0 = luma.
      gl.uniform1i(sort.uniforms.uKey, opts.key | 0);
      // The direction, radians, clockwise on screen from "up"; 0 = the
      // classic columns (flow off) or the field untouched (flow on).
      gl.uniform1f(sort.uniforms.uAngle, opts.angle || 0);
      gl.uniform1i(sort.uniforms.uTex, 0);
      // Always bound (every bundle owns one) so samplers stay complete;
      // never sampled unless uUseFlow is on.
      gl.uniform1i(sort.uniforms.uField, 1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bundle.field.tex);
      // The edges gate (round 8 part 3; rescaled round 11): opts.edgeGate
      // is the STORED value, mapped by edgeGateUniform onto the shader's
      // uEdgeGate — > 0 both members (and the midpoint) must be at least
      // that edgy, < 0 at most 1 + it; 0 = off. The edge map is likewise
      // always bound and only sampled when the gate is on.
      gl.uniform1f(sort.uniforms.uEdgeGate, edgeGateUniform(opts.edgeGate));
      gl.uniform1i(sort.uniforms.uEdge, 2);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, bundle.edge.tex);
      gl.activeTexture(gl.TEXTURE0);
      // The per-pass seed (temperature): the shared counter,
      // or — when opts.seed is an integer — a sequence starting from it, so
      // a caller (tier 0) can replay the exact draws. The counter does not
      // advance for a seeded call.
      const seeded = Number.isInteger(opts.seed);
      const base = seeded ? opts.seed : sortSeed;
      for (let i = 0; i < passes; i++) {
        const [stride, parity] = schedule[i % schedule.length];
        const write = bindWrite(bundle);
        gl.bindTexture(gl.TEXTURE_2D, bundle.accum[bundle.read].tex);
        gl.uniform1f(sort.uniforms.uStride, stride);
        gl.uniform1f(sort.uniforms.uParity, parity);
        // Golden-ratio sweep of the flow-quantization boundary, keyed on
        // the pass index WITHIN this call (not the global seed) so
        // identical calls stay bit-identical — tier 0 asserts that.
        gl.uniform1f(sort.uniforms.uSectorJitter, ((i * 0.6180339887498949) % 1) - 0.5);
        gl.uniform1i(sort.uniforms.uSeed, (base + i + 1) & 0x7fffffff);
        drawQuad();
        bundle.read = write;
      }
      if (!seeded) sortSeed = (sortSeed + passes) & 0x7fffffff;
    },

    // Draw the current accumulator to the default framebuffer (bottom-left
    // region of the shared canvas), flipped upright for canvas display.
    //
    // What is done HERE, on the way to the canvas (round 10; shaders/
    // output.js), reads the accumulator and never writes it, so the sort,
    // the trail and the gates never see any of it:
    //
    //   mirrors, mirrorDeg — the output fold: N mirror lines through the
    //   frame's centre (1 = a mirror, 2 = four-way, 3 and up = a
    //   kaleidoscope), turned `mirrorDeg` degrees clockwise from up;
    //   hueDeg — every colour turned about the grey axis, degrees (120 and
    //   240 are exact channel swaps);
    //   splitX, splitY — the channels pulled apart, fractions of the frame:
    //   the red image goes (+x right, +y up), the blue the opposite way,
    //   green stays;
    //   gainR, gainG, gainB (round 11) — how much red, green and blue
    //   reaches the screen, 0–2, 1 = as it is. Last, after the hue, so each
    //   is the channel you see.
    //
    // With all of them at rest (the defaults) this is the passthrough draw
    // it always was — same program, same uniforms: the resting picture is
    // bit-identical. Plain numbers, not an options object: nothing is
    // allocated here.
    present(bundle, mirrors = 0, mirrorDeg = 0, hueDeg = 0, splitX = 0, splitY = 0, gainR = 1, gainG = 1, gainB = 1) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, bundle.w, bundle.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bundle.accum[bundle.read].tex);
      const n = mirrorCount(mirrors);
      const hue = hueDegrees(hueDeg);
      const sx = splitAmount(splitX);
      const sy = splitAmount(splitY);
      const split = sx !== 0 || sy !== 0;
      const gr = gainLevel(gainR);
      const gg = gainLevel(gainG);
      const gb = gainLevel(gainB);
      const gain = gr !== 1 || gg !== 1 || gb !== 1;
      if (n === 0 && hue === 0 && !split && !gain) {
        gl.useProgram(passthrough.handle);
        gl.uniform1i(passthrough.uniforms.uTex, 0);
        gl.uniform1f(passthrough.uniforms.uFlipY, 1);
      } else {
        gl.useProgram(output.handle);
        gl.uniform1i(output.uniforms.uTex, 0);
        gl.uniform1f(output.uniforms.uFold, n > 0 ? 1 : 0);
        gl.uniform1f(output.uniforms.uAspect, bundle.w / bundle.h);
        gl.uniform1f(output.uniforms.uTheta, mirrorTheta(mirrorDeg));
        gl.uniform1f(output.uniforms.uWedge, Math.PI / (n || 1));
        // Red is READ at (−x, +y) from the pixel in the canvas's space (x
        // right, y down), so its image lands +x to the right and +y up.
        gl.uniform1f(output.uniforms.uSplitOn, split ? 1 : 0);
        gl.uniform2f(output.uniforms.uSplit, -sx, sy);
        gl.uniform1f(output.uniforms.uHueOn, hue !== 0 ? 1 : 0);
        gl.uniformMatrix3fv(output.uniforms.uHue, false, hueMatrix(hue, hueMat));
        gl.uniform1f(output.uniforms.uGainOn, gain ? 1 : 0);
        gl.uniform3f(output.uniforms.uGain, gr, gg, gb);
      }
      drawQuad();
    },
  };
}

// The stored `mirror` onto a count of mirror lines: a whole number, 0 (off)
// to 8; anything else (NaN, a negative, a string) is off.
export const MIRRORS_MAX = 8;
export function mirrorCount(v) {
  const n = Math.round(Number(v));
  return n >= 1 ? Math.min(MIRRORS_MAX, n) : 0;
}

// The stored `mirrorAngle` (degrees clockwise from up) onto the shader's
// radians, brought into [0, 2π) so the shader's own wrap starts near zero.
export function mirrorTheta(deg) {
  const d = Number(deg) || 0;
  return ((((d % 360) + 360) % 360) * Math.PI) / 180;
}

// The stored `hueShift` (degrees) brought into [0, 360); anything that is
// not a number is 0 (off).
export function hueDegrees(deg) {
  const d = Number(deg);
  if (!Number.isFinite(d)) return 0;
  const m = ((d % 360) + 360) % 360;
  return m === 360 ? 0 : m;
}

// The hue's rotation about the grey axis (1, 1, 1) of RGB, written
// column-major into `out` (a Float32Array(9)) for uniformMatrix3fv:
//
//   M = cos·I + (1 − cos)/3·J + sin/√3·K      J all ones, K = [0 −1 1; 1 0 −1; −1 1 0]
//
// Grey stays grey (rows sum to 1) and R+G+B is kept (columns sum to 1). At
// 0°, 120° and 240° the three distinct entries are exactly 0 and 1 — the
// identity and the two channel rotations (at 120: red → green → blue → red)
// — and they are written as such, so no float residue from cos/sin leaks
// into a channel swap.
export function hueMatrix(deg, out) {
  const d = hueDegrees(deg);
  let diag, up, down; // diag; the entry that carries r → g; the one that carries g → r
  if (d === 0) [diag, up, down] = [1, 0, 0];
  else if (d === 120) [diag, up, down] = [0, 1, 0];
  else if (d === 240) [diag, up, down] = [0, 0, 1];
  else {
    const c = Math.cos((d * Math.PI) / 180);
    const s = Math.sin((d * Math.PI) / 180) / Math.sqrt(3);
    const k = (1 - c) / 3;
    diag = c + k;
    up = k + s; // out.g ← in.r, out.b ← in.g, out.r ← in.b
    down = k - s; // out.r ← in.g, out.g ← in.b, out.b ← in.r
  }
  // Row-major M = [diag down up; up diag down; down up diag]; columns:
  out[0] = diag; out[1] = up; out[2] = down; // column 0: what in.r feeds
  out[3] = down; out[4] = diag; out[5] = up; // column 1: what in.g feeds
  out[6] = up; out[7] = down; out[8] = diag; // column 2: what in.b feeds
  return out;
}

// The stored `edgeGate` (−1…1, 0 off) onto the sort shader's uEdgeGate
// (round 11, 2026-12-07). The edge map reads 0…1, but real footage almost
// all sits in 0–0.25 (a soft gradient ~0.12, flat colour 0). Fed straight
// through, the positive side did everything in 0…~0.1 and was simply off
// past it, and the negative side did nothing until ~−0.75 (its cutoff
// 1 + g had to fall to ~0.25 to meet a real pixel). So both sides now spend
// their whole travel inside that band:
//
//   v > 0:  g = EDGE_GATE_SPAN · s^EDGE_GATE_CURVE            (s = min(1, v))
//           trade where e ≥ g; full right = e ≥ 0.25
//   v < 0:  g = −(1 − EDGE_GATE_SPAN · (1 − s)^EDGE_GATE_CURVE)   (s = min(1, −v))
//           the shader's cutoff 1 + g runs 0.25 → 0: just left of centre
//           only edges over ~0.25 hold; full left = cutoff 0, only
//           perfectly flat texels trade
//   0, or not a number: exactly 0 (the gate inert, no edge pass).
//
// EDGE_GATE_SPAN and EDGE_GATE_CURVE are a by-eye calibration that John
// judges on real footage (round 11, 2026-12-07); retune them here, not in
// the shader.
export const EDGE_GATE_SPAN = 0.25;
export const EDGE_GATE_CURVE = 2;
export function edgeGateUniform(v) {
  const n = Number(v);
  if (!n || !Number.isFinite(n)) return 0;
  const s = Math.min(1, Math.abs(n));
  return n > 0
    ? EDGE_GATE_SPAN * s ** EDGE_GATE_CURVE
    : -(1 - EDGE_GATE_SPAN * (1 - s) ** EDGE_GATE_CURVE);
}

// A stored split axis onto the shader's offset: a fraction of the frame,
// held to ±SPLIT_MAX; anything that is not a number is 0 (off).
export const SPLIT_MAX = 0.05;
export function splitAmount(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(SPLIT_MAX, Math.max(-SPLIT_MAX, n)) || 0;
}

// A stored channel level (`gainR`/`gainG`/`gainB`, round 11) onto the
// shader's multiplier: held to 0…GAIN_MAX; anything that is not a number is
// 1 (as it is — at rest).
export const GAIN_MAX = 2;
export function gainLevel(v) {
  const n = Number(v);
  if (v == null || v === '' || !Number.isFinite(n)) return 1;
  return Math.min(GAIN_MAX, Math.max(0, n));
}

// Per-job GPU resources. frameTex holds the upload at native video size;
// the RGBA16F accumulator pair runs at processing resolution (maxRes cap),
// so the composite doubles as the downscale.
export function createBundle(gl, srcW, srcH, w, h) {
  const frameTex = createTex(gl, gl.RGBA8, srcW, srcH);
  const target = () => {
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    return fbo;
  };
  const accum = [0, 1].map(() => {
    const tex = createTex(gl, gl.RGBA16F, w, h);
    const fbo = target();
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0
    );
    return { tex, fbo };
  });
  // Clean copy of the last-consumed frame: the motion reference. RGBA8 —
  // the diff needs no float precision.
  const prev = (() => {
    const tex = createTex(gl, gl.RGBA8, w, h);
    const fbo = target();
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0
    );
    return { tex, fbo };
  })();
  // The flow field's direction texture: one texel per 4×4 accumulator
  // cell, RG8 holding the quantized offset vector as (v+1)/2.
  const fieldW = Math.max(1, Math.ceil(w / 4));
  const fieldH = Math.max(1, Math.ceil(h / 4));
  const fieldT = (() => {
    const tex = createTex(gl, gl.RG8, fieldW, fieldH);
    const fbo = target();
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0
    );
    return { tex, fbo };
  })();
  // The edge map (round 8 part 3): one R8 texel per accumulator texel, the
  // clean frame's Sobel magnitude. Rendered only while the edges gate is on.
  const edge = (() => {
    const tex = createTex(gl, gl.R8, w, h);
    const fbo = target();
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0
    );
    return { tex, fbo };
  })();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { srcW, srcH, w, h, frameTex, accum, prev, field: fieldT, fieldW, fieldH, edge, read: 0 };
}

export function destroyBundle(gl, bundle) {
  gl.deleteTexture(bundle.frameTex);
  for (const { tex, fbo } of bundle.accum) {
    gl.deleteTexture(tex);
    gl.deleteFramebuffer(fbo);
  }
  gl.deleteTexture(bundle.prev.tex);
  gl.deleteFramebuffer(bundle.prev.fbo);
  gl.deleteTexture(bundle.field.tex);
  gl.deleteFramebuffer(bundle.field.fbo);
  gl.deleteTexture(bundle.edge.tex);
  gl.deleteFramebuffer(bundle.edge.fbo);
}

function createTex(gl, internalFormat, w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, internalFormat, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

function buildProgram(gl, vertSrc, fragSrc, uniformNames) {
  const compile = (type, src) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`[DEFLECTION] shader compile failed: ${log}`);
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  const handle = gl.createProgram();
  gl.attachShader(handle, vs);
  gl.attachShader(handle, fs);
  gl.linkProgram(handle);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(handle);
    gl.deleteProgram(handle);
    throw new Error(`[DEFLECTION] program link failed: ${log}`);
  }
  const uniforms = {};
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(handle, name);
  }
  return { handle, uniforms };
}
