// Phase 1 harness: drives Registry/VideoJob/Overlay with captureStream
// videos (real decoded frames, real rVFC) and asserts lifecycle behavior.
// No extension loading required — these modules are chrome-free.
//
// Run: python3 -m http.server 8437  (from the repo root)
// then open http://localhost:8437/test/harness/index.html
// The page must stay visible: a hidden tab stops rendering, which stops
// frames, rVFC, and IntersectionObserver, and tests will time out.
import { Registry } from '../../source/content/registry.js';
import { DEFAULTS } from '../../source/content/params.js';
import { acquireGL } from '../../source/gl/context.js';
import { createBundle, destroyBundle, hueMatrix, edgeGateUniform } from '../../source/gl/pipeline.js';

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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 8000, step = 100) {
  const t0 = performance.now();
  for (;;) {
    try {
      if (fn()) return true;
    } catch {
      /* condition not ready yet */
    }
    if (performance.now() - t0 >= timeout) return false;
    await sleep(step);
  }
}

document.addEventListener('visibilitychange', () => {
  line(`note: page became ${document.visibilityState}`, '');
});

function makeVideo(label, hue) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 180;
  const ctx = c.getContext('2d');
  let t = 0;
  setInterval(() => {
    t++;
    ctx.fillStyle = `hsl(${hue} 60% 22%)`;
    ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = `hsl(${hue} 90% 60%)`;
    ctx.fillRect((t * 3) % 320, 20, 40, 120);
    ctx.fillStyle = '#fff';
    ctx.font = '20px monospace';
    ctx.fillText(label, 10, 170);
  }, 33);
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.srcObject = c.captureStream(30);
  v.play();
  return v;
}

// --- Tier 0: direct-pipeline micro-tests -----------------------------------
// Static canvas sources through the real GL pipeline, no rVFC and no
// observers, so unlike everything below these run identically in a hidden
// pane. They pin the sort's structural invariants: determinism, permutation
// (nothing added, nothing lost), and the temperature / motion-gate grammar.
function tier0() {
  const glc = acquireGL();
  if (!glc) {
    check('tier 0: WebGL2 available', false);
    return;
  }
  const gl = glc.gl;
  const W = 64;
  const H = 64;

  let s = 7;
  const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const src = (paint) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    paint(c.getContext('2d'));
    return c;
  };
  const noisy = src((x) => {
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        x.fillStyle = `rgb(${(rnd() * 256) | 0},${(rnd() * 256) | 0},${(rnd() * 256) | 0})`;
        x.fillRect(i, j, 1, 1);
      }
    }
  });

  // Run a step sequence on a bundle and read the presented pixels back.
  const run = (steps) => {
    const b = createBundle(gl, W, H, W, H);
    try {
      steps(glc.pipeline, b);
      glc.ensureSize(W, H);
      glc.pipeline.present(b);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    } finally {
      destroyBundle(gl, b);
    }
  };
  const lum = (px, x, y) => {
    const i = (y * W + x) * 4;
    return 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
  };
  // Ordered-ness, direction-agnostic: violations of monotonicity down each
  // column, taken in whichever direction has fewer (present() flips V, and
  // the invariant is "columns ordered", not which way readback runs).
  const inversions = (px) => {
    let asc = 0;
    let desc = 0;
    for (let x = 0; x < W; x++) {
      for (let y = 1; y < H; y++) {
        const a = lum(px, x, y - 1);
        const b2 = lum(px, x, y);
        if (b2 > a + 0.75) asc++;
        if (b2 < a - 0.75) desc++;
      }
    }
    return Math.min(asc, desc);
  };
  const colKey = (px, x) => {
    const rows = [];
    for (let y = 0; y < H; y++) {
      const i = (y * W + x) * 4;
      rows.push(`${px[i]},${px[i + 1]},${px[i + 2]}`);
    }
    return rows.sort().join('|');
  };
  const sameColumns = (a, b) => {
    for (let x = 0; x < W; x++) if (colKey(a, x) !== colKey(b, x)) return false;
    return true;
  };

  const sortSteps = (opts) => (p, b) => {
    p.uploadFrame(b, noisy);
    p.runReset(b);
    p.runSortPasses(b, 200, 0, 64, opts);
  };
  const unsorted = run((p, b) => {
    p.uploadFrame(b, noisy);
    p.runReset(b);
  });
  const s1 = run(sortSteps());
  const s2 = run(sortSteps());
  check(
    'pipeline: temperature 0 is deterministic',
    s1.length === s2.length && s1.every((v, i) => v === s2[i])
  );
  check(
    `pipeline: columns fully ordered at temperature 0 (${inversions(s1)} inversions)`,
    inversions(s1) === 0
  );

  const hot = run(sortSteps({ temperature: 0.45 }));
  check(
    'pipeline: temperature conserves every pixel in its column (permutation)',
    sameColumns(hot, unsorted)
  );
  check(
    `pipeline: temperature keeps the sort from settling (${inversions(hot)} inversions persist)`,
    inversions(hot) > 200
  );
  // runSortPasses opts.seed: a seeded call draws from a sequence starting at
  // the seed instead of the shared counter, so the jitter replays exactly.
  const seededHot = (seed) => run(sortSteps({ temperature: 0.3, seed }));
  const hot7 = seededHot(7);
  const hot7b = seededHot(7);
  check(
    'pipeline: temperature is deterministic for a seed sequence (runSortPasses opts.seed) — the same seed replays it',
    hot7.length > 0 && hot7.length === hot7b.length && hot7.every((v, i) => v === hot7b[i])
  );

  // Motion gate. f2 = f1 except rows 24–35, which hold displaced noise.
  // Sequence: reset on f1, then 10 still composites to cool the post-reset
  // trail flood (1 → 0.9¹⁰ ≈ 0.35 < the 0.5 gate), then the perturbed
  // frame arrives and only its band carries fresh motion.
  const f2 = src((x) => {
    x.drawImage(noisy, 0, 0);
    x.save();
    x.beginPath();
    x.rect(0, 24, W, 12);
    x.clip();
    x.drawImage(noisy, 5, 3);
    x.restore();
  });
  const motionSteps = (gate, passes) => (p, b) => {
    p.uploadFrame(b, noisy);
    p.runReset(b);
    const still = { driftX: 0, driftY: 0, decay: 0.5, threshold: 0 };
    for (let i = 0; i < 10; i++) p.runComposite(b, still);
    p.uploadFrame(b, f2);
    p.runComposite(b, still);
    if (passes > 0) p.runSortPasses(b, passes, 0, 64, { motionGate: gate });
  };
  const baseline = run(motionSteps(0.5, 0));
  const gated = run(motionSteps(0.5, 200));
  const open = run(motionSteps(0, 200));
  // Rows 24–35 in source space; present() flips V, so compare via column
  // multisets restricted to bands. Simplest robust split: count changed
  // pixels in each readback row against the no-sort baseline.
  const changedRows = (px) => {
    const rows = [];
    for (let y = 0; y < H; y++) {
      let changed = 0;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (
          px[i] !== baseline[i] ||
          px[i + 1] !== baseline[i + 1] ||
          px[i + 2] !== baseline[i + 2]
        ) {
          changed++;
        }
      }
      rows.push(changed);
    }
    return rows;
  };
  const bandRows = new Set();
  for (let y = 24; y < 36; y++) bandRows.add(H - 1 - y); // flipped readback
  const g = changedRows(gated);
  const insideChanged = [...bandRows].reduce((n, y) => n + g[y], 0);
  const outsideChanged = g.reduce((n, c, y) => (bandRows.has(y) ? n : n + c), 0);
  check(
    `pipeline: motion gate confines sorting to the moving band (inside ${insideChanged}, outside ${outsideChanged})`,
    insideChanged > 50 && outsideChanged === 0
  );
  const o = changedRows(open);
  const openOutside = o.reduce((n, c, y) => (bandRows.has(y) ? n : n + c), 0);
  check(
    `pipeline: gate 0 sorts regardless of motion (${openOutside} pixels moved outside the band)`,
    openOutside > 200
  );

  // Follow motion with feedback off (round 11, 2026-12-07; John: "Yes,
  // decouple it."). Straight sort keeps starting every frame from a clean
  // copy of itself, but while the gate is up that copy is runMotionCopy —
  // the composite run as a wire — so alpha carries the motion trail. These
  // drive the pipeline the way video-job.js's feedback-off branch does:
  // a fresh (unprimed) bundle resets, every later frame takes the copy.
  {
    const readAccum = (b) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.accum[b.read].fbo);
      const px = new Float32Array(b.w * b.h * 4);
      gl.readPixels(0, 0, b.w, b.h, gl.RGBA, gl.FLOAT, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return px;
    };
    const onBundle = (w, h, steps) => {
      const b = createBundle(gl, W, H, w, h);
      try {
        return steps(glc.pipeline, b);
      } finally {
        destroyBundle(gl, b);
      }
    };
    const sameBits = (a, b2) => a.length === b2.length && a.every((v, i) => Object.is(v, b2[i]));
    const rgbOf = (px) => px.filter((_, i) => i % 4 !== 3);
    const alphaOf = (px) => px.filter((_, i) => i % 4 === 3);
    const GATE_OFF = 0.5;
    // The job's feedback-off branch, frame by frame, sorting as it goes.
    const offFrame = (p, b, frame, passes) => {
      p.uploadFrame(b, frame);
      if (b.primed) p.runMotionCopy(b);
      else p.runReset(b);
      if (passes > 0) p.runSortPasses(b, passes, 0, 64, { motionGate: GATE_OFF });
    };
    // Frame one resets (alpha 1, the keyframe flood); ten still copies cool
    // the trail to 0.9¹⁰ ≈ 0.35, under the gate.
    const COOL = Array(11).fill(noisy);

    // (1) RGB: the copy is the reset, bit for bit, over a history that has
    // been sorted (any leak of history would show), at native size and
    // downscaled (the composite doubles as the downscale, so the filtering
    // must match too), after a run of copies and sorts.
    const identity = [[W, H], [40, 24]].map(([w, h]) => onBundle(w, h, (p, b) => {
      const fresh = !b.primed;
      for (const f of [noisy, f2, noisy, f2]) offFrame(p, b, f, 200);
      p.uploadFrame(b, noisy);
      p.runMotionCopy(b);
      const viaCopy = rgbOf(readAccum(b));
      p.runReset(b); // the same uploaded frame
      const viaReset = rgbOf(readAccum(b));
      return fresh && b.primed && viaCopy.some((v) => v > 0) && sameBits(viaCopy, viaReset);
    }));
    check(
      `pipeline: follow motion, feedback off — the motion-carrying clean copy's RGB is bit-identical to runReset's over a sorted history (native ${identity[0] ? 'ok' : 'DIFFERS'}, downscaled ${identity[1] ? 'ok' : 'DIFFERS'}); a fresh bundle is unprimed until its first reset`,
      identity.every(Boolean)
    );

    // (2) Alpha: hot where the source moved between two frames, not where
    // it was still — and the same trail, bit for bit, the feedback
    // composite keeps over the same frames.
    const offAlpha = onBundle(W, H, (p, b) => {
      for (const f of COOL) offFrame(p, b, f, 200);
      offFrame(p, b, f2, 0);
      return alphaOf(readAccum(b));
    });
    const fbAlpha = onBundle(W, H, (p, b) => {
      p.uploadFrame(b, noisy);
      p.runReset(b);
      const still = { driftX: 0, driftY: 0, decay: 0.5, threshold: 0 };
      for (let i = 0; i < 10; i++) p.runComposite(b, still);
      p.uploadFrame(b, f2);
      p.runComposite(b, still);
      return alphaOf(readAccum(b));
    });
    let bandHot = 0;
    let outsideMax = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const a = offAlpha[y * W + x]; // the accumulator, unflipped: row y is source row y
        if (y >= 24 && y < 36) bandHot += a >= GATE_OFF ? 1 : 0;
        else outsideMax = Math.max(outsideMax, a);
      }
    }
    check(
      `pipeline: follow motion, feedback off — alpha carries motion where the source moved (${bandHot}/${12 * W} band pixels over the gate) and only the cooled trail where it was still (max ${outsideMax.toFixed(3)}, want 0.9¹¹ ≈ 0.314), identical to the feedback composite's trail`,
      bandHot > 0.8 * 12 * W && Math.abs(outsideMax - 0.9 ** 11) < 0.01 && sameBits(offAlpha, fbAlpha)
    );

    // (3) The gate with that alpha contains the damage to the moving band,
    // and every pass is a permutation (each column keeps its pixels).
    const offRun = (passes) => run((p, b) => {
      for (const f of COOL) offFrame(p, b, f, 200);
      offFrame(p, b, f2, passes);
    });
    const offBase = offRun(0);
    const offGated = offRun(200);
    let offIn = 0;
    let offOut = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const moved = offGated[i] !== offBase[i] || offGated[i + 1] !== offBase[i + 1] || offGated[i + 2] !== offBase[i + 2];
        if (!moved) continue;
        if (bandRows.has(y)) offIn++;
        else offOut++;
      }
    }
    check(
      `pipeline: follow motion, feedback off — the gate confines sorting to the moving band (inside ${offIn}, outside ${offOut})`,
      offIn > 50 && offOut === 0
    );
    const unsortedF2 = run((p, b) => {
      p.uploadFrame(b, f2);
      p.runReset(b);
    });
    check(
      'pipeline: follow motion, feedback off — every pass is a permutation (1, 7 and 200 passes keep each column\'s pixels; the clean copy is f2 itself)',
      sameColumns(offBase, unsortedF2) && [1, 7, 200].every((n) => sameColumns(offRun(n), unsortedF2))
    );
  }

  // The composite's core contract, pinned where pane visibility can't
  // interfere: history outlives its source through a composite (the trail),
  // and a reset wipes it (straight sort has no history). This is the
  // shader-level twin of the rVFC trail test below, which needs a visible
  // tab to adjudicate.
  const barA = src((x) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff';
    x.fillRect(10, 10, 8, 8);
  });
  const barB = src((x) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff';
    x.fillRect(40, 40, 8, 8);
  });
  const atA = (px) => lum(px, 14, H - 1 - 14); // readback is V-flipped
  const trailed = run((p, b) => {
    p.uploadFrame(b, barA);
    p.runReset(b);
    p.uploadFrame(b, barB);
    p.runComposite(b, { driftX: 0, driftY: 0, decay: 0.95, threshold: 0.1 });
  });
  const wiped = run((p, b) => {
    p.uploadFrame(b, barA);
    p.runReset(b);
    p.uploadFrame(b, barB);
    p.runReset(b);
  });
  check(
    `pipeline: composite trail outlives its source (luma ${atA(trailed).toFixed(0)} at the old bar)`,
    atA(trailed) > 100
  );
  check(
    `pipeline: reset wipes history (luma ${atA(wiped).toFixed(0)} at the old bar)`,
    atA(wiped) < 10
  );

  // The feedback blend (design review M5): how the decayed history meets
  // the incoming frame — 0 brighter (max, the resting rule), 1 mix (a
  // crossfade with history), 2 screen, 3 add — and how much of it survives.
  // These read the accumulator itself as float RGBA, alpha included, so the
  // values are the composite's own (RGBA16F) rather than the presented
  // canvas. Inputs are read back the same way (a reset is an exact copy of
  // the frame), so CPU expectations see exactly what the shader saw.
  const runAccum = (steps) => {
    const b = createBundle(gl, W, H, W, H);
    try {
      steps(glc.pipeline, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.accum[b.read].fbo);
      const px = new Float32Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return px;
    } finally {
      destroyBundle(gl, b);
    }
  };
  let s2seed = 19;
  const rnd2 = () => (s2seed = (s2seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const noisy2 = src((x) => {
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        x.fillStyle = `rgb(${(rnd2() * 256) | 0},${(rnd2() * 256) | 0},${(rnd2() * 256) | 0})`;
        x.fillRect(i, j, 1, 1);
      }
    }
  });
  const flat = (v) => src((x) => {
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(0, 0, W, H);
  });
  const grey = flat(128);
  const TOL = 1 / 255;
  const FB = { driftX: 0, driftY: 0, decay: 0.81, threshold: 0.05 };
  const asFrame = (img) => runAccum((p, b) => {
    p.uploadFrame(b, img);
    p.runReset(b);
  });
  // One composite of `inc` over a history that is exactly `hist`.
  const blendOnce = (hist, inc, opts) => runAccum((p, b) => {
    p.uploadFrame(b, hist);
    p.runReset(b);
    p.uploadFrame(b, inc);
    p.runComposite(b, { ...FB, ...opts });
  });
  const lumaOf = (r, g2, b2) => 0.2126 * r + 0.7152 * g2 + 0.0722 * b2;
  const histPx = asFrame(noisy);
  const incPx = asFrame(noisy2);
  const bitEqual = (a, b2) => a.length === b2.length && a.every((v, i) => Object.is(v, b2[i]));

  // (1) Bit-identity: the resting state is the old brighter-wins composite.
  const restDefault = blendOnce(noisy, noisy2, {});
  const restExplicit = blendOnce(noisy, noisy2, { blend: 0, mix: 1 });
  let restErr = 0;
  let restSkipped = 0;
  for (let i = 0; i < restDefault.length; i += 4) {
    const kept = [0, 1, 2].map((c) => Math.max(histPx[i + c] * FB.decay, incPx[i + c]));
    const l = lumaOf(...kept);
    if (Math.abs(l - FB.threshold) < 0.002) {
      restSkipped++;
      continue;
    }
    const pass = l >= FB.threshold;
    for (let c = 0; c < 3; c++) {
      const want = pass ? kept[c] : incPx[i + c];
      restErr = Math.max(restErr, Math.abs(restDefault[i + c] - want));
    }
  }
  check(
    `pipeline: feedback blend at rest (no options) is bit-identical to brighter at amount 1`,
    bitEqual(restDefault, restExplicit)
  );
  check(
    `pipeline: brighter at amount 1 reproduces max(history·decay, incoming) under the dark barrier (max error ${(restErr * 255).toFixed(3)}/255, ${restSkipped} px at the threshold edge skipped)`,
    restErr <= TOL && incPx.some((v) => v > 0)
  );

  // (2) Amount 0 is a wire: every rule hands back the incoming frame.
  const wireErr = [0, 1, 2, 3].map((blend) => {
    const out = blendOnce(noisy, noisy2, { blend, mix: 0 });
    let e = 0;
    for (let i = 0; i < out.length; i += 4) {
      for (let c = 0; c < 3; c++) e = Math.max(e, Math.abs(out[i + c] - incPx[i + c]));
    }
    return e;
  });
  check(
    `pipeline: feedback blend amount 0 is a wire in every rule (max error ${wireErr.map((e) => (e * 255).toFixed(2)).join(' / ')} /255: brighter / mix / screen / add)`,
    wireErr.every((e) => e <= TOL)
  );

  // (3) Ordering on mid-grey over mid-grey: add ≥ screen ≥ brighter ≥ mix at
  // 0.5, each a real step (so a blend uniform that never arrived fails),
  // and each on its formula.
  const gv = asFrame(grey)[0];
  const gd = gv * FB.decay;
  const at = (opts) => blendOnce(grey, grey, opts);
  const centre = ((H >> 1) * W + (W >> 1)) * 4;
  const got = {
    add: at({ blend: 3, mix: 1 }),
    screen: at({ blend: 2, mix: 1 }),
    brighter: at({ blend: 0, mix: 1 }),
    mix: at({ blend: 1, mix: 0.5 }),
  };
  const want = {
    add: Math.min(1, gv + gd),
    screen: 1 - (1 - gv) * (1 - gd),
    brighter: Math.max(gv, gd),
    mix: gv + (gd - gv) * 0.5,
  };
  const order = ['add', 'screen', 'brighter', 'mix'];
  const onFormula = order.every((k) => [0, 1, 2].every((c) => Math.abs(got[k][centre + c] - want[k]) <= TOL));
  const stepped = [0, 1, 2].every((c) =>
    order.every((k, i) => i === 0 || got[order[i - 1]][centre + c] > got[k][centre + c] + TOL)
  );
  check(
    `pipeline: on mid-grey, add ≥ screen ≥ brighter ≥ mix at 0.5, each on its formula (${order.map((k) => `${k} ${(got[k][centre] * 255).toFixed(1)}`).join(', ')})`,
    onFormula && stepped
  );

  // (4) The alpha motion trail never reads the blend: the same alpha in
  // every rule at every amount, through a run of composites with motion.
  const trailRun = (opts) => runAccum((p, b) => {
    p.uploadFrame(b, noisy);
    p.runReset(b);
    for (let i = 0; i < 4; i++) p.runComposite(b, { ...FB, ...opts });
    p.uploadFrame(b, f2);
    p.runComposite(b, { ...FB, ...opts });
  });
  const alphaOf = (px) => px.filter((_, i) => i % 4 === 3);
  const refAlpha = alphaOf(trailRun({}));
  const spread = Math.max(...refAlpha) - Math.min(...refAlpha);
  const alphaSame = [0, 1, 2, 3].every((blend) =>
    [1, 0.35, 0].every((mix) => bitEqual(alphaOf(trailRun({ blend, mix })), refAlpha))
  );
  check(
    `pipeline: the motion trail (alpha) is identical in every blend rule at every amount (trail spread ${spread.toFixed(2)})`,
    alphaSame && spread > 0.2
  );

  // (5) Determinism: same inputs, same output, in the new rules too.
  check(
    'pipeline: feedback blend is deterministic (screen at 0.6, add at 1, mix at 0.3)',
    [{ blend: 2, mix: 0.6 }, { blend: 3, mix: 1 }, { blend: 1, mix: 0.3 }].every((o) =>
      bitEqual(trailRun(o), trailRun(o))
    )
  );

  // --- The loop transform: zoom and twist (round 10) -----------------------
  // Drift slides the trail; the transform grows it about the frame's centre
  // (zoom) and turns it (twist). Read from the accumulator itself (float
  // RGBA). Senses are pinned against where a mark was PAINTED: a mark drawn
  // right of centre reads back at +x, one drawn above centre at −y, so
  // readback x and y are the canvas's (y down) — measured, not assumed.
  {
  const accumAt = (w, h, steps) => {
    const b = createBundle(gl, w, h, w, h);
    try {
      steps(glc.pipeline, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.accum[b.read].fbo);
      const px = new Float32Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return px;
    } finally {
      destroyBundle(gl, b);
    }
  };
  const srcAt = (w, h, paint) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'));
    return c;
  };
  const fillAt = (w, h, v) => srcAt(w, h, (x) => {
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(0, 0, w, h);
  });
  // A 4×4 white mark centred on (cx, cy), on black.
  const markAt = (w, h, cx, cy) => srcAt(w, h, (x) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff';
    x.fillRect(cx - 2, cy - 2, 4, 4);
  });
  // The mark's trail after `frames` black frames through the loop: with
  // black coming in and nothing decaying, what is left IS the moved history.
  const HOLD = { driftX: 0, driftY: 0, decay: 1, threshold: 0 };
  const carried = (w, h, cx, cy, frames, opts) => {
    const mark = markAt(w, h, cx, cy);
    const black = fillAt(w, h, 0);
    return accumAt(w, h, (p, b) => {
      p.uploadFrame(b, mark);
      p.runReset(b);
      p.uploadFrame(b, black);
      for (let i = 0; i < frames; i++) p.runComposite(b, { ...HOLD, ...opts });
    });
  };
  const centroid = (px, w, h) => {
    let sx = 0;
    let sy = 0;
    let m = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const l = px[(y * w + x) * 4];
        sx += (x + 0.5) * l;
        sy += (y + 0.5) * l;
        m += l;
      }
    }
    return { x: sx / m, y: sy / m, m };
  };
  const C = W / 2; // the frame's centre, in pixels
  const radiusOf = (c, cx = C, cy = C) => Math.hypot(c.x - cx, c.y - cy);
  const f1 = (n) => n.toFixed(1);

  // (1) Bit-identity: zoom 0 and twist 0, said out loud, are the composite
  // without the options — in every blend rule, drifting, and for −0 too.
  // (That the flagged-off path is also the shader BEFORE the transform was
  // checked once by hash when it was written; here the brighter-at-rest
  // check above keeps pinning that path to max(history·decay, incoming).)
  const DRIFTING = { driftX: 0.01, driftY: -0.005 };
  check(
    'pipeline: loop transform — zoom 0 / twist 0 is bit-identical to the composite without the options, in every blend rule (drifting; −0 too)',
    [0, 1, 2, 3].every((blend) => {
      const ref = blendOnce(noisy, noisy2, { ...DRIFTING, blend, mix: 0.6 });
      return (
        bitEqual(blendOnce(noisy, noisy2, { ...DRIFTING, blend, mix: 0.6, zoom: 0, twist: 0 }), ref) &&
        bitEqual(blendOnce(noisy, noisy2, { ...DRIFTING, blend, mix: 0.6, zoom: -0, twist: -0 }), ref)
      );
    }) && bitEqual(trailRun({ zoom: 0, twist: 0 }), trailRun({}))
  );

  // (2) The senses. A mark 16 px right of centre.
  const right16 = [C + 16, C];
  const still0 = centroid(carried(W, H, ...right16, 5, {}), W, H);
  const above16 = [C, C - 16];
  const stillUp = centroid(carried(W, H, ...above16, 5, {}), W, H);
  // Readback is the canvas, y down: painted right reads +x, painted above −y.
  const asPainted = Math.abs(still0.x - (C + 16)) < 0.01 && Math.abs(still0.y - C) < 0.01 &&
    Math.abs(stillUp.x - C) < 0.01 && Math.abs(stillUp.y - (C - 16)) < 0.01;
  const drifted = centroid(carried(W, H, ...right16, 5, { driftX: 0.01 }), W, H);
  const zIn = centroid(carried(W, H, ...right16, 5, { zoom: 0.05 }), W, H);
  const zOut = centroid(carried(W, H, ...right16, 5, { zoom: -0.05 }), W, H);
  const rIn = radiusOf(zIn);
  const rOut = radiusOf(zOut);
  check(
    `pipeline: loop transform — zoom > 0 grows the trail outward, zoom < 0 shrinks it toward the centre (a mark at radius ${f1(radiusOf(still0))} px: ${f1(rIn)} px after 5 frames at +0.05, want 16·1.05⁵ = 20.4; ${f1(rOut)} px at −0.05, want 16·0.95⁵ = 12.4)`,
    Math.abs(radiusOf(still0) - 16) < 0.01 && Math.abs(rIn - 16 * 1.05 ** 5) < 0.75 && Math.abs(rOut - 16 * 0.95 ** 5) < 0.75 &&
      Math.abs(zIn.y - C) < 0.5 && Math.abs(zOut.y - C) < 0.5
  );
  // The drift's own sense (round 10). The composite samples history at
  // vUV + uDrift, so a POSITIVE stored driftX carries the trail LEFT, and a
  // positive driftY carries it UP (smaller canvas y). The panel's drift pad
  // plays driftX mirrored (defs.js invert) and driftY as stored, on this.
  // Each axis moves 0.01 × 64 px × 5 frames = 3.2 px and the other stays,
  // on the rest path and with the transform on (zoom 1e-4: ~0.006 px).
  const DRIFT_PX = 0.01 * W * 5;
  const dyUp = centroid(carried(W, H, ...right16, 5, { driftY: 0.01 }), W, H);
  const dxOn = centroid(carried(W, H, ...right16, 5, { driftX: 0.01, zoom: 1e-4 }), W, H);
  const dyOn = centroid(carried(W, H, ...right16, 5, { driftY: 0.01, zoom: 1e-4 }), W, H);
  const driftSense = (c, wantX, wantY) => Math.abs(c.x - wantX) < 1 && Math.abs(c.y - wantY) < 1;
  check(
    `pipeline: drift's own sense — positive stored driftX carries a mark LEFT, positive driftY carries it UP (readback is the canvas, y down: a mark painted at (${f1(still0.x)}, ${f1(still0.y)}); after 5 frames at driftX +0.01 it is at (${f1(drifted.x)}, ${f1(drifted.y)}), want (${f1(C + 16 - DRIFT_PX)}, ${f1(C)}); at driftY +0.01 at (${f1(dyUp.x)}, ${f1(dyUp.y)}), want (${f1(C + 16)}, ${f1(C - DRIFT_PX)}); with the transform on, (${f1(dxOn.x)}, ${f1(dxOn.y)}) and (${f1(dyOn.x)}, ${f1(dyOn.y)}))`,
    asPainted &&
      driftSense(drifted, C + 16 - DRIFT_PX, C) && driftSense(dyUp, C + 16, C - DRIFT_PX) &&
      driftSense(dxOn, C + 16 - DRIFT_PX, C) && driftSense(dyOn, C + 16, C - DRIFT_PX)
  );
  // Clockwise on screen: a mark to the RIGHT of centre goes DOWN, a mark
  // ABOVE centre goes RIGHT.
  const tw = centroid(carried(W, H, ...right16, 6, { twist: 5 }), W, H); // 30°
  const twAbove = centroid(carried(W, H, ...above16, 6, { twist: 5 }), W, H);
  const twBack = centroid(carried(W, H, ...right16, 6, { twist: -5 }), W, H);
  const cos30 = 16 * Math.cos(Math.PI / 6);
  check(
    `pipeline: loop transform — twist > 0 turns the trail clockwise on screen (readback is the canvas, y down: marks painted right of and above centre read back at (${f1(still0.x)}, ${f1(still0.y)}) and (${f1(stillUp.x)}, ${f1(stillUp.y)}); after 6 frames at 5° = 30° the right one has gone DOWN to (${f1(tw.x)}, ${f1(tw.y)}), want (${f1(C + cos30)}, ${f1(C + 8)}); the one above has gone RIGHT to (${f1(twAbove.x)}, ${f1(twAbove.y)}), want (${f1(C + 8)}, ${f1(C - cos30)}); twist < 0 goes the other way, up to (${f1(twBack.x)}, ${f1(twBack.y)}))`,
    asPainted &&
      Math.abs(tw.x - (C + cos30)) < 0.75 && Math.abs(tw.y - (C + 8)) < 0.75 &&
      Math.abs(twAbove.x - (C + 8)) < 0.75 && Math.abs(twAbove.y - (C - cos30)) < 0.75 &&
      Math.abs(twBack.x - (C + cos30)) < 0.75 && Math.abs(twBack.y - (C - 8)) < 0.75 &&
      Math.abs(radiusOf(tw) - 16) < 0.5
  );
  // Rigid on a frame that is not square: a quarter turn on 96 × 48 takes a
  // mark 16 px above centre to 16 px right of it. Turned in UV space instead
  // it would land 32 px out.
  const WW = 96;
  const HH = 48;
  const wide = centroid(carried(WW, HH, WW / 2, HH / 2 - 16, 18, { twist: 5 }), WW, HH);
  const wideR = radiusOf(wide, WW / 2, HH / 2);
  check(
    `pipeline: loop transform — the turn is rigid on a 96 × 48 frame (a mark 16 px above centre, 18 frames at 5° = a quarter turn: at (${f1(wide.x)}, ${f1(wide.y)}), radius ${f1(wideR)} px; want (${f1(WW / 2 + 16)}, ${f1(HH / 2)}), radius 16 — a turn in UV space would put it 32 px out)`,
    Math.abs(wideR - 16) < 1 && Math.abs(wide.x - (WW / 2 + 16)) < 1 && Math.abs(wide.y - HH / 2) < 1
  );

  // (3) Outside the frame there is no history. A white frame, then grey
  // through a shrinking loop: the border's samples land outside, so the
  // border shows the incoming grey; the centre still holds the trail. The
  // clamped rest path would have filled the border with the edge's white.
  const white = fillAt(W, H, 255);
  const grey64 = fillAt(W, H, 64);
  const gv64 = asFrame(grey64)[0];
  const shrink = (opts) => accumAt(W, H, (p, b) => {
    p.uploadFrame(b, white);
    p.runReset(b);
    p.uploadFrame(b, grey64);
    p.runComposite(b, { driftX: 0, driftY: 0, decay: 0.95, threshold: 0, ...opts });
  });
  const pxAt = (px, x, y, c = 0) => px[(y * W + x) * 4 + c];
  const corners = (px, c = 0) => [pxAt(px, 0, 0, c), pxAt(px, W - 1, 0, c), pxAt(px, 0, H - 1, c), pxAt(px, W - 1, H - 1, c)];
  const shrunk = shrink({ zoom: -0.05 });
  const shrunkMix = shrink({ zoom: -0.05, blend: 1, mix: 1 });
  const turned = shrink({ twist: 5 });
  const driftedOut = shrink({ zoom: 0.0001, driftX: 0.1 }); // the transform on, drifting off the edge
  const clamped = shrink({ driftX: 0.1 }); // the rest path: clamps, as it always did
  const isGrey = (v) => Math.abs(v - gv64) <= TOL;
  const isTrail = (v) => Math.abs(v - 0.95) <= TOL;
  check(
    `pipeline: loop transform — a sample outside the frame has no history: shrinking, the corners read the incoming grey (${corners(shrunk).map((v) => (v * 255).toFixed(0)).join(', ')}; want ${(gv64 * 255).toFixed(0)}) and the centre the trail (${(pxAt(shrunk, C, C) * 255).toFixed(0)}; want 242); in mix at amount 1 too, where zeroed history would have read 0 (${corners(shrunkMix).map((v) => (v * 255).toFixed(0)).join(', ')}); twisting, the corners; drifting, the leading edge (${(pxAt(driftedOut, W - 1, C) * 255).toFixed(0)}) — while the rest path still clamps there (${(pxAt(clamped, W - 1, C) * 255).toFixed(0)})`,
    corners(shrunk).every(isGrey) && isTrail(pxAt(shrunk, C, C)) &&
      corners(shrunkMix).every(isGrey) && isTrail(pxAt(shrunkMix, C, C)) &&
      corners(turned).every(isGrey) && isTrail(pxAt(turned, C, C)) &&
      isGrey(pxAt(driftedOut, W - 1, C)) && isTrail(pxAt(driftedOut, 0, C)) && isTrail(pxAt(clamped, W - 1, C))
  );

  // (4) The motion trail (alpha) at that boundary: no trail is invented
  // outside — the border's alpha is the incoming motion alone (0 on a
  // repeated frame) while inside it is the carried trail, decaying; and it
  // still never reads the blend.
  const alphaRun = (opts) => accumAt(W, H, (p, b) => {
    p.uploadFrame(b, white);
    p.runReset(b); // alpha floods to 1
    p.uploadFrame(b, grey64);
    p.runComposite(b, { driftX: 0, driftY: 0, decay: 0.95, threshold: 0 }); // motion: alpha stays 1
    p.runComposite(b, { driftX: 0, driftY: 0, decay: 0.95, threshold: 0, ...opts }); // the same frame again: motion 0
  });
  const al = alphaRun({ zoom: -0.05 });
  const alAll = alphaOf(al);
  check(
    `pipeline: loop transform — the motion trail at the boundary: no trail invented outside (corner alpha ${corners(al, 3).map((v) => v.toFixed(2)).join(', ')}; want 0, the incoming motion alone), the carried trail inside (centre ${pxAt(al, C, C, 3).toFixed(2)}; want 0.90), finite everywhere, and the same in every blend rule`,
    corners(al, 3).every((v) => v === 0) && Math.abs(pxAt(al, C, C, 3) - 0.9) < 0.005 &&
      alAll.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) && al.every(Number.isFinite) &&
      [1, 2, 3].every((blend) => bitEqual(alphaOf(alphaRun({ zoom: -0.05, blend, mix: 0.4 })), alAll))
  );

  // (5) Determinism, and (6) drift composes: drift + zoom is neither alone,
  // and drift alone on the flagged-off path is what it always was.
  const D = { driftX: 0.004, driftY: 0.002 };
  const both = trailRun({ ...D, zoom: 0.02, twist: 2 });
  check(
    'pipeline: loop transform — deterministic (zoom, twist and drift together; shrinking in screen at 0.6)',
    bitEqual(both, trailRun({ ...D, zoom: 0.02, twist: 2 })) &&
      bitEqual(trailRun({ zoom: -0.03, blend: 2, mix: 0.6 }), trailRun({ zoom: -0.03, blend: 2, mix: 0.6 }))
  );
  const driftOnly = trailRun(D);
  const zoomOnly = trailRun({ zoom: 0.02 });
  const driftZoom = trailRun({ ...D, zoom: 0.02 });
  const dz = centroid(carried(W, H, ...right16, 5, { zoom: 0.05, driftX: 0.01 }), W, H);
  check(
    `pipeline: loop transform — drift composes: drift + zoom is neither alone, drift alone is unchanged with the options at 0, and a mark carried by both lands where neither alone puts it, pushed the drift's own way from the zoom's (x ${f1(dz.x)}; zoom alone ${f1(zIn.x)}, drift alone ${f1(drifted.x)}, neither ${f1(still0.x)})`,
    !bitEqual(driftZoom, driftOnly) && !bitEqual(driftZoom, zoomOnly) && !bitEqual(zoomOnly, trailRun({})) &&
      bitEqual(trailRun({ ...D, zoom: 0, twist: 0 }), driftOnly) &&
      Math.abs(dz.x - zIn.x) > 1 && Math.abs(dz.x - drifted.x) > 1 &&
      Math.sign(dz.x - zIn.x) === Math.sign(drifted.x - still0.x)
  );
  }

  // --- The output fold: mirrors (round 10) ---------------------------------
  // N mirror lines through the frame's centre, applied in present() on the
  // way to the canvas and nowhere else. Read from the presented pixels,
  // turned upright (the GL readback runs bottom-up), so (x, y) below is the
  // canvas's own: x right, y down. That is pinned first, against where a
  // mark was painted, and every sense after it is measured, not assumed.
  {
  const srcOf = (w, h, rgb) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    const img = x.createImageData(w, h);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const [r, g, b2] = rgb(i, j);
        const k = (j * w + i) * 4;
        img.data[k] = r;
        img.data[k + 1] = g;
        img.data[k + 2] = b2;
        img.data[k + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  };
  // What present() puts on the canvas for a clean copy of `source`, upright.
  // `n` undefined = present(b) with no options at all. hue, sx, sy: the
  // colour column's hue (degrees) and split (fractions of the frame); gr,
  // gg, gb: its red, green and blue levels (round 11).
  const shown = (w, h, source, n, deg, withAccum = false, hue = 0, sx = 0, sy = 0, gr = 1, gg = 1, gb = 1) => {
    const b = createBundle(gl, w, h, w, h);
    try {
      glc.pipeline.uploadFrame(b, source);
      glc.pipeline.runReset(b);
      glc.ensureSize(w, h);
      if (n === undefined) glc.pipeline.present(b);
      else glc.pipeline.present(b, n, deg, hue, sx, sy, gr, gg, gb);
      const raw = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
      const px = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) px.set(raw.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      if (!withAccum) return px;
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.accum[b.read].fbo);
      const acc = new Float32Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, acc);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { px, acc };
    } finally {
      destroyBundle(gl, b);
    }
  };
  const bytesEqual = (a, b2) => a.length === b2.length && a.every((v, i) => v === b2[i]);
  const at = (px, w, x, y) => [px[(y * w + x) * 4], px[(y * w + x) * 4 + 1], px[(y * w + x) * 4 + 2]];
  const gap = (a, b2) => Math.max(Math.abs(a[0] - b2[0]), Math.abs(a[1] - b2[1]), Math.abs(a[2] - b2[2]));
  // Bilinear sample of an upright readback at a point in pixels (texel
  // centres at +0.5), clamped at the edges as the accumulator's sampler is.
  const sample = (px, w, h, fx, fy) => {
    const gx = Math.min(w - 1, Math.max(0, fx - 0.5));
    const gy = Math.min(h - 1, Math.max(0, fy - 0.5));
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = Math.min(w - 1, x0 + 1);
    const y1 = Math.min(h - 1, y0 + 1);
    const tx = gx - x0;
    const ty = gy - y0;
    const a = at(px, w, x0, y0);
    const b2 = at(px, w, x1, y0);
    const c = at(px, w, x0, y1);
    const d = at(px, w, x1, y1);
    return [0, 1, 2].map((k) => (a[k] * (1 - tx) + b2[k] * tx) * (1 - ty) + (c[k] * (1 - tx) + d[k] * tx) * ty);
  };
  // The fold as the documentation states it, on the CPU, in PIXELS: where
  // the canvas pixel centred on (fx, fy) takes its colour from. `aspect`
  // null = the frame's own (true angles); 1 = a fold in UV space, the
  // mistake the non-square checks exist to catch.
  const TAU = Math.PI * 2;
  const foldPoint = (w, h, n, deg, fx, fy, aspect = null) => {
    const asp = aspect ?? w / h;
    const px0 = (fx / w - 0.5) * asp;
    const py0 = fy / h - 0.5;
    const r = Math.hypot(px0, py0);
    const th = (deg * Math.PI) / 180;
    const wedge = Math.PI / n;
    const d = ((Math.atan2(px0, -py0) - th) % TAU + TAU) % TAU;
    if (r < 1e-9 || d <= wedge) return { x: fx, y: fy, kept: true };
    let a = d % (2 * wedge);
    if (a > wedge) a = 2 * wedge - a;
    const psi = th + a;
    const bounce = (u) => 1 - Math.abs(((u % 2) + 2) % 2 - 1);
    const u = (r * Math.sin(psi)) / asp + 0.5;
    const v = -r * Math.cos(psi) + 0.5;
    return { x: bounce(u) * w, y: bounce(v) * h, kept: false, outside: u < 0 || u > 1 || v < 0 || v > 1 };
  };
  // The worst difference, over the whole frame, between what was presented
  // and the fold of the plain picture as the CPU works it out.
  const worstAgainstFold = (out, plain, w, h, n, deg, aspect = null) => {
    let worst = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const f = foldPoint(w, h, n, deg, x + 0.5, y + 0.5, aspect);
        worst = Math.max(worst, gap(at(out, w, x, y), sample(plain, w, h, f.x, f.y)));
      }
    }
    return worst;
  };
  // A smooth picture with no symmetry of its own and nothing near black.
  const smooth = (w, h) => srcOf(w, h, (i, j) => {
    const u = i / w;
    const v = j / h;
    return [
      Math.round(140 + 90 * Math.sin(u * 7.1 + 0.7) * Math.cos(v * 4.3 + 0.2)),
      Math.round(130 + 80 * Math.sin(u * 3.3 - v * 5.9 + 1.1)),
      Math.round(60 + 150 * u * (1 - 0.6 * v)),
    ];
  });
  const S = 64;
  const C2 = S / 2;
  const pic = smooth(S, S);
  const plain = shown(S, S, pic);

  // (0) The readback is the canvas: marks painted right of and above centre.
  const markPx = (cx, cy) => srcOf(S, S, (i, j) => (Math.abs(i + 0.5 - cx) < 2 && Math.abs(j + 0.5 - cy) < 2 ? [255, 255, 255] : [0, 0, 0]));
  const brightAt = (px, x, y) => at(px, S, x, y)[0] > 200;
  const markR = shown(S, S, markPx(C2 + 16, C2));
  const markU = shown(S, S, markPx(C2, C2 - 16));
  const upright = brightAt(markR, C2 + 16, C2) && !brightAt(markR, C2 - 16, C2) && brightAt(markU, C2, C2 - 16) && !brightAt(markU, C2, C2 + 16);
  check(
    'pipeline: mirrors — the presented readback, turned upright, is the canvas (a mark painted right of centre reads at +x, one painted above centre at −y)',
    upright
  );

  // (1) Rest: no mirrors is the present pass as it always was, and the fold
  // never writes the accumulator.
  const rest = shown(S, S, noisy, 0, 0, true);
  const folded = shown(S, S, noisy, 3, 20, true);
  const noisyPlain = shown(S, S, noisy);
  check(
    'pipeline: mirrors — 0 is bit-identical to present() without the options (whatever the angle; NaN, a negative and nonsense are off too), and with mirrors on the accumulator is untouched, alpha included',
    bytesEqual(rest.px, noisyPlain) &&
      [[0, 123], [NaN, 0], [-2, 45], ['x', 0], [0.4, 90]].every(([n, d]) => bytesEqual(shown(S, S, noisy, n, d), noisyPlain)) &&
      !bytesEqual(folded.px, noisyPlain) &&
      folded.acc.length === rest.acc.length && folded.acc.every((v, i) => Object.is(v, rest.acc[i]))
  );

  // (2) One mirror, the four axis angles: which half is kept, and that the
  // other is its mirror image. `keep(x, y)` says whether a canvas pixel is
  // in the kept half; `twin` is its reflection. On the per-pixel noise
  // picture, so a one-texel slip would show.
  const halves = [
    [0, 'right', (x) => x >= C2, (x, y) => [S - 1 - x, y]],
    [90, 'bottom', (x, y) => y >= C2, (x, y) => [x, S - 1 - y]],
    [180, 'left', (x) => x < C2, (x, y) => [S - 1 - x, y]],
    [270, 'top', (x, y) => y < C2, (x, y) => [x, S - 1 - y]],
  ];
  const halfReport = halves.map(([deg, name, keep, twin]) => {
    const out = shown(S, S, noisy, 1, deg);
    let keptExact = true;
    let worst = 0;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (keep(x, y)) {
          if (gap(at(out, S, x, y), at(noisyPlain, S, x, y)) !== 0) keptExact = false;
        } else {
          const [tx, ty] = twin(x, y);
          worst = Math.max(worst, gap(at(out, S, x, y), at(noisyPlain, S, tx, ty)));
        }
      }
    }
    return { deg, name, keptExact, worst };
  });
  check(
    `pipeline: mirrors — one mirror keeps the half clockwise from its angle and shows it on both sides: ${halfReport.map((r) => `${r.deg}° keeps the ${r.name} half (kept bit for bit: ${r.keptExact}; its mirror image off by at most ${r.worst}/255)`).join('; ')}`,
    upright && halfReport.every((r) => r.keptExact && r.worst <= 1)
  );

  // (3) Two mirrors at 0: the top-right quarter, four ways.
  const four = shown(S, S, noisy, 2, 0);
  let fourWorst = 0;
  let fourKept = true;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const sx = Math.max(x, S - 1 - x);
      const sy = Math.min(y, S - 1 - y);
      const g = gap(at(four, S, x, y), at(noisyPlain, S, sx, sy));
      fourWorst = Math.max(fourWorst, g);
      if (x >= C2 && y < C2 && g !== 0) fourKept = false;
    }
  }
  check(
    `pipeline: mirrors — two mirrors are a four-way: every quarter is the top-right one, reflected (kept quarter bit for bit: ${fourKept}; the three reflections off by at most ${fourWorst}/255)`,
    fourKept && fourWorst <= 1
  );

  // (4) The kaleidoscope: against the pixel-space fold over the whole frame,
  // square and not; then its symmetries read off the picture itself.
  const WW = 96;
  const HH = 48;
  const wide = smooth(WW, HH);
  const widePlain = shown(WW, HH, wide);
  const foldCases = [3, 8].map((n) => {
    const sq = worstAgainstFold(shown(S, S, pic, n, 0), plain, S, S, n, 0);
    const wd = shown(WW, HH, wide, n, 0);
    return { n, sq, wd: worstAgainstFold(wd, widePlain, WW, HH, n, 0), uv: worstAgainstFold(wd, widePlain, WW, HH, n, 0, 1) };
  });
  check(
    `pipeline: mirrors — the kaleidoscope is the fold in pixels, over the whole frame: ${foldCases.map((c) => `${c.n} mirrors within ${c.sq.toFixed(1)}/255 on 64 × 64 and ${c.wd.toFixed(1)}/255 on 96 × 48 (a fold in UV space would be ${c.uv.toFixed(0)}/255 out there)`).join('; ')}`,
    foldCases.every((c) => c.sq <= 2 && c.wd <= 2 && c.uv > 30)
  );
  // Symmetry, measured on the output: probe points on rings inside the
  // inscribed circle, each compared with itself turned by 2π/N about the
  // centre and with itself reflected across the mirror line at `lineDeg`
  // (clockwise from up). Angles are angles in PIXELS.
  const symmetry = (px, w, h, n, lineDeg) => {
    const cx = w / 2;
    const cy = h / 2;
    const rMax = Math.min(w, h) / 2 - 2;
    const lt = (lineDeg * Math.PI) / 180;
    const dx = Math.sin(lt);
    const dy = -Math.cos(lt);
    const step = TAU / n;
    let turn = 0;
    let flip = 0;
    for (let ri = 1; ri <= 5; ri++) {
      const r = (rMax * ri) / 5;
      for (let k = 0; k < 40; k++) {
        const ang = (k / 40) * TAU + 0.013;
        const x = r * Math.sin(ang);
        const y = -r * Math.cos(ang);
        const here = sample(px, w, h, cx + x, cy + y);
        const tx = r * Math.sin(ang + step);
        const ty = -r * Math.cos(ang + step);
        turn = Math.max(turn, gap(here, sample(px, w, h, cx + tx, cy + ty)));
        const dot = x * dx + y * dy;
        flip = Math.max(flip, gap(here, sample(px, w, h, cx + 2 * dot * dx - x, cy + 2 * dot * dy - y)));
      }
    }
    return { turn, flip };
  };
  const symCases = [3, 8].flatMap((n) => [
    { n, shape: '64 × 64', got: symmetry(shown(S, S, pic, n, 0), S, S, n, 0), bare: symmetry(plain, S, S, n, 0) },
    { n, shape: '96 × 48', got: symmetry(shown(WW, HH, wide, n, 0), WW, HH, n, 0), bare: symmetry(widePlain, WW, HH, n, 0) },
  ]);
  check(
    `pipeline: mirrors — ${symCases.map((c) => `${c.n} mirrors on ${c.shape}: unchanged by a turn of 360°/${c.n} (worst ${c.got.turn.toFixed(0)}/255; the bare picture ${c.bare.turn.toFixed(0)}) and by a flip across the line at 0° (${c.got.flip.toFixed(0)}; bare ${c.bare.flip.toFixed(0)})`).join('; ')} — true angles, on a frame that is not square too`,
    symCases.every((c) => c.got.turn <= 16 && c.got.flip <= 16 && c.bare.turn > 50 && c.bare.flip > 50)
  );

  // (5) The angle turns the figure clockwise on screen. With 3 mirrors at
  // 20° the mirror lines stand at 20°, 80°, 140°…; had the turn gone the
  // other way they would stand at 340°, 40°, 100°… — so the picture must be
  // unchanged by a flip across 20° and changed by one across 340°. (30°
  // could not tell: with 3 mirrors +30° and −30° are the same lines.)
  const turned = shown(S, S, pic, 3, 20);
  const on20 = symmetry(turned, S, S, 3, 20);
  const on340 = symmetry(turned, S, S, 3, 340);
  const unturned = symmetry(shown(S, S, pic, 3, 0), S, S, 3, 20);
  check(
    `pipeline: mirrors — the angle turns the figure clockwise on screen: 3 mirrors at 20° are unchanged by a flip across the line 20° clockwise of up (worst ${on20.flip.toFixed(0)}/255) and not by one across 340° (${on340.flip.toFixed(0)}); at 0° the 20° line is no mirror line (${unturned.flip.toFixed(0)}); the whole frame is the pixel-space fold at 20° within ${worstAgainstFold(turned, plain, S, S, 3, 20).toFixed(1)}/255`,
    on20.flip <= 16 && on340.flip > 50 && unturned.flip > 50 && worstAgainstFold(turned, plain, S, S, 3, 20) <= 2
  );

  // (6) Past the edge the fold bounces back in: a diagonal mirror on the
  // wide frame reaches further across than the frame is tall.
  const diag = shown(WW, HH, wide, 1, 45);
  let darkest = 255;
  let outsideN = 0;
  let outsideWorst = 0;
  for (let y = 0; y < HH; y++) {
    for (let x = 0; x < WW; x++) {
      const c = at(diag, WW, x, y);
      darkest = Math.min(darkest, Math.max(c[0], c[1], c[2]));
      const f = foldPoint(WW, HH, 1, 45, x + 0.5, y + 0.5);
      if (f.outside) {
        outsideN++;
        outsideWorst = Math.max(outsideWorst, gap(c, sample(widePlain, WW, HH, f.x, f.y)));
      }
    }
  }
  let plainDarkest = 255;
  for (let i = 0; i < widePlain.length; i += 4) plainDarkest = Math.min(plainDarkest, Math.max(widePlain[i], widePlain[i + 1], widePlain[i + 2]));
  // What a clamped sampler would have shown at one such pixel, for contrast.
  const clampGap = (() => {
    let worst = 0;
    for (let y = 0; y < HH; y++) {
      for (let x = 0; x < WW; x++) {
        const f = foldPoint(WW, HH, 1, 45, x + 0.5, y + 0.5);
        if (!f.outside) continue;
        const asp = WW / HH;
        const px0 = ((x + 0.5) / WW - 0.5) * asp;
        const py0 = (y + 0.5) / HH - 0.5;
        const dx = Math.SQRT1_2;
        const dy = -Math.SQRT1_2;
        const dot = px0 * dx + py0 * dy;
        const u = Math.min(1, Math.max(0, (2 * dot * dx - px0) / asp + 0.5));
        const v = Math.min(1, Math.max(0, 2 * dot * dy - py0 + 0.5));
        worst = Math.max(worst, gap(at(diag, WW, x, y), sample(widePlain, WW, HH, u * WW, v * HH)));
      }
    }
    return worst;
  })();
  check(
    `pipeline: mirrors — a fold that lands outside the frame bounces back in: one mirror at 45° on 96 × 48 sends ${outsideN} pixels past an edge; each shows the mirrored-repeat point (worst ${outsideWorst.toFixed(1)}/255; the clamped edge would be up to ${clampGap.toFixed(0)} off), nothing is black (darkest pixel ${darkest}; the picture's own darkest ${plainDarkest}), and the whole frame is the fold within ${worstAgainstFold(diag, widePlain, WW, HH, 1, 45).toFixed(1)}/255`,
    outsideN > 100 && outsideWorst <= 2 && clampGap > 20 && darkest >= plainDarkest - 2 && worstAgainstFold(diag, widePlain, WW, HH, 1, 45) <= 2
  );

  // (7) Determinism.
  check(
    'pipeline: mirrors — deterministic (5 mirrors at 17°, twice; 1 at 45° on the wide frame, twice)',
    bytesEqual(shown(S, S, noisy, 5, 17), shown(S, S, noisy, 5, 17)) && bytesEqual(diag, shown(WW, HH, wide, 1, 45))
  );

  // (8) Nothing invented: on a picture of flat blocks, every output pixel
  // whose source point sits clear of a block border is exactly one of the
  // picture's own colours — the one the fold says.
  const PAL = [[230, 60, 60], [60, 200, 90], [70, 110, 240], [240, 210, 70], [200, 80, 220], [70, 220, 220], [250, 140, 50], [150, 150, 150]];
  const BLOCK = 8;
  const blockOf = (fx, fy) => PAL[(Math.floor(fx / BLOCK) * 3 + Math.floor(fy / BLOCK) * 5) % PAL.length];
  const blocks = srcOf(S, S, (i, j) => blockOf(i, j));
  const clear = (f) => {
    const mx = ((f.x % BLOCK) + BLOCK) % BLOCK;
    const my = ((f.y % BLOCK) + BLOCK) % BLOCK;
    return mx > 1.25 && mx < BLOCK - 1.25 && my > 1.25 && my < BLOCK - 1.25;
  };
  const inventReport = [[5, 17], [8, 0], [1, 33], [3, 271]].map(([n, deg]) => {
    const out = shown(S, S, blocks, n, deg);
    let checked = 0;
    let wrong = 0;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const f = foldPoint(S, S, n, deg, x + 0.5, y + 0.5);
        if (!clear(f)) continue;
        checked++;
        if (gap(at(out, S, x, y), blockOf(f.x, f.y)) > 1) wrong++;
      }
    }
    return { n, deg, checked, wrong };
  });
  check(
    `pipeline: mirrors — nothing is invented: on flat blocks, every output pixel whose source sits clear of a block border is exactly the picture's own colour there (${inventReport.map((r) => `${r.n} at ${r.deg}°: ${r.checked} pixels, ${r.wrong} wrong`).join('; ')})`,
    inventReport.every((r) => r.checked > 800 && r.wrong === 0)
  );

  // --- The colour column: hue and channel split (round 10) -----------------
  // Both in present()'s output program, after the fold: each channel reads
  // the picture at fold(uv) ± the split's offset, then the hue's matrix
  // turns the assembled colour. Read from the presented pixels, upright, as
  // the mirror checks above (the readback was pinned there as the canvas).
  const col = (w, h, source, { n = 0, deg = 0, hue = 0, sx = 0, sy = 0, gr = 1, gg = 1, gb = 1 } = {}, withAccum = false) =>
    shown(w, h, source, n, deg, withAccum, hue, sx, sy, gr, gg, gb);
  const f1 = (v) => v.toFixed(1);

  // (1) Rest: hue 0 and split 0, 0 with no mirrors is the passthrough, bit
  // for bit, whatever nonsense arrives; and nothing here writes the
  // accumulator.
  const colourOn = col(S, S, noisy, { hue: 77, sx: 0.03, sy: -0.02 }, true);
  check(
    'pipeline: colour — hue 0 and split 0, 0 (no mirrors) is bit-identical to present() without the options (so are hue 360 and −360, NaN, a string, and a split of −0 or nonsense), and with the hue turned and the channels split the accumulator is untouched, alpha included',
    bytesEqual(col(S, S, noisy, {}), noisyPlain) &&
      [{ hue: 360 }, { hue: -360 }, { hue: NaN }, { hue: 'x' }, { sx: -0, sy: -0 }, { sx: NaN, sy: 'y' }, { hue: 720, sx: 'a' }].every((o) => bytesEqual(col(S, S, noisy, o), noisyPlain)) &&
      !bytesEqual(colourOn.px, noisyPlain) &&
      colourOn.acc.length === rest.acc.length && colourOn.acc.every((v, i) => Object.is(v, rest.acc[i]))
  );

  // (2) The hue at 120 and 240 is a channel swap, exactly; the direction is
  // measured on flat red. Greys never move, at any angle.
  const perm = (px0, order) => {
    const out = new Uint8Array(px0.length);
    for (let i = 0; i < px0.length; i += 4) {
      out[i] = px0[i + order[0]];
      out[i + 1] = px0[i + order[1]];
      out[i + 2] = px0[i + order[2]];
      out[i + 3] = px0[i + 3];
    }
    return out;
  };
  const worstGap = (a, b2) => {
    let worst = 0;
    for (let i = 0; i < a.length; i += 4) worst = Math.max(worst, Math.abs(a[i] - b2[i]), Math.abs(a[i + 1] - b2[i + 1]), Math.abs(a[i + 2] - b2[i + 2]));
    return worst;
  };
  const flatRed = srcOf(S, S, () => [255, 0, 0]);
  const red120 = at(col(S, S, flatRed, { hue: 120 }), S, 10, 10);
  const red240 = at(col(S, S, flatRed, { hue: 240 }), S, 10, 10);
  const h120 = col(S, S, pic, { hue: 120 });
  const h240 = col(S, S, pic, { hue: 240 });
  const greys = srcOf(S, S, (i, j) => { const g = Math.round(((i + j * S) / (S * S - 1)) * 255); return [g, g, g]; });
  const greyPlain = shown(S, S, greys);
  const greyWorst = Math.max(...[60, 120, 200, 240, 333].map((hue) => worstGap(col(S, S, greys, { hue }), greyPlain)));
  check(
    `pipeline: colour — the hue at 120° and 240° is an exact channel swap: at 120 red reads (${red120.join(', ')}) — red becomes green, so green becomes blue and blue red — and the whole picture is that permutation to ${worstGap(h120, perm(plain, [2, 0, 1]))}/255; at 240 red reads (${red240.join(', ')}), the other way round, to ${worstGap(h240, perm(plain, [1, 2, 0]))}/255; a ramp of greys, black to white, is unchanged at 60°, 120°, 200°, 240° and 333° (worst ${greyWorst}/255)`,
    red120.join() === '0,255,0' && red240.join() === '0,0,255' &&
      bytesEqual(h120, perm(plain, [2, 0, 1])) && bytesEqual(h240, perm(plain, [1, 2, 0])) && greyWorst === 0
  );

  // (3) Between the swaps: the hue is the rotation about the grey axis the
  // CPU builds (hueMatrix), it keeps R+G+B wherever nothing clamps, and it
  // changes the colour.
  const hueRef = (px0, deg) => {
    const m = hueMatrix(deg, new Float32Array(9)); // column-major
    let worst = 0;
    let worstSum = 0;
    let unclamped = 0;
    let moved = 0;
    for (let i = 0; i < px0.plain.length; i += 4) {
      const [r, g, b2] = [px0.plain[i], px0.plain[i + 1], px0.plain[i + 2]];
      const want = [0, 1, 2].map((row) => m[row] * r + m[3 + row] * g + m[6 + row] * b2);
      const got = [px0.out[i], px0.out[i + 1], px0.out[i + 2]];
      const clamped = want.map((v) => Math.min(255, Math.max(0, v)));
      worst = Math.max(worst, ...got.map((v, k) => Math.abs(v - clamped[k])));
      if (want.every((v) => v >= 0.5 && v <= 254.5)) {
        unclamped++;
        worstSum = Math.max(worstSum, Math.abs(got[0] + got[1] + got[2] - (r + g + b2)));
      }
      moved = Math.max(moved, ...got.map((v, k) => Math.abs(v - [r, g, b2][k])));
    }
    return { worst, worstSum, unclamped, moved };
  };
  const h60 = hueRef({ plain, out: col(S, S, pic, { hue: 60 }) }, 60);
  const h200 = hueRef({ plain, out: col(S, S, pic, { hue: 200 }) }, 200);
  check(
    `pipeline: colour — between the swaps the hue is the rotation about the grey axis: at 60° every pixel is the CPU's matrix of the plain one within ${h60.worst.toFixed(2)}/255 (clamped where it leaves the cube), R+G+B is kept on the ${h60.unclamped} pixels that do not clamp (worst ${h60.worstSum} in 765, three roundings), and the colour has moved by up to ${h60.moved}/255; at 200° within ${h200.worst.toFixed(2)}/255, sum ${h200.worstSum}`,
    h60.worst <= 1 && h200.worst <= 1 && h60.unclamped > 500 && h60.worstSum <= 2 && h200.worstSum <= 2 && h60.moved > 40
  );

  // (4) The split's senses, against where a mark was painted: a white mark
  // at the centre of a 100 × 100 frame; 0.04 of the frame is 4 px.
  const Q = 100;
  const dot100 = srcOf(Q, Q, (i, j) => (Math.abs(i + 0.5 - Q / 2) < 3 && Math.abs(j + 0.5 - Q / 2) < 3 ? [255, 255, 255] : [0, 0, 0]));
  const chanCentroid = (px0, k) => {
    let sum = 0;
    let cx = 0;
    let cy = 0;
    for (let y = 0; y < Q; y++) {
      for (let x = 0; x < Q; x++) {
        const v = px0[(y * Q + x) * 4 + k];
        sum += v;
        cx += v * (x + 0.5);
        cy += v * (y + 0.5);
      }
    }
    return { x: cx / sum, y: cy / sum };
  };
  const spR = col(Q, Q, dot100, { sx: 0.04 });
  const spU = col(Q, Q, dot100, { sy: 0.04 });
  const cen = (px0) => [0, 1, 2].map((k) => chanCentroid(px0, k));
  const [rR, gR, bR] = cen(spR);
  const [rU, gU, bU] = cen(spU);
  const near = (a, b2) => Math.abs(a - b2) < 0.5;
  check(
    `pipeline: colour — the split's senses are the stored ones (a mark painted at (50.0, 50.0) on 100 × 100; 0.04 = 4 px): splitX +0.04 carries the red image RIGHT to (${f1(rR.x)}, ${f1(rR.y)}) and the blue LEFT to (${f1(bR.x)}, ${f1(bR.y)}), green stays at (${f1(gR.x)}, ${f1(gR.y)}); splitY +0.04 carries red UP to (${f1(rU.x)}, ${f1(rU.y)}) and blue DOWN to (${f1(bU.x)}, ${f1(bU.y)}), green at (${f1(gU.x)}, ${f1(gU.y)})`,
    near(rR.x, 54) && near(rR.y, 50) && near(bR.x, 46) && near(bR.y, 50) && near(gR.x, 50) && near(gR.y, 50) &&
      near(rU.x, 50) && near(rU.y, 46) && near(bU.x, 50) && near(bU.y, 54) && near(gU.x, 50) && near(gU.y, 50)
  );

  // The split as the documentation states it, on the CPU: red is the plain
  // picture read (sx·w to the left, sy·h below) of the pixel, blue the
  // opposite, green the pixel's own — each read bounced back into the frame.
  const bounceTo = (v, size) => (1 - Math.abs((((v / size) % 2) + 2) % 2 - 1)) * size;
  const splitRef = (plainPx, w, h, sx, sy, fx, fy) => {
    const r = sample(plainPx, w, h, bounceTo(fx - sx * w, w), bounceTo(fy + sy * h, h))[0];
    const g = sample(plainPx, w, h, fx, fy)[1];
    const b2 = sample(plainPx, w, h, bounceTo(fx + sx * w, w), bounceTo(fy - sy * h, h))[2];
    return [r, g, b2];
  };
  const worstAgainstSplit = (out, plainPx, w, h, sx, sy) => {
    let worst = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) worst = Math.max(worst, gap(at(out, w, x, y), splitRef(plainPx, w, h, sx, sy, x + 0.5, y + 0.5)));
    }
    return worst;
  };

  // (6) Past the edge a displaced read bounces back in: never black, never
  // the clamped edge texel. Red reads 3.2 px to the left at +0.05, so the
  // left edge's red comes from inside the frame, mirrored.
  const edgeSplit = col(S, S, pic, { sx: 0.05, sy: -0.03 });
  let splitDarkest = 255;
  for (let i = 0; i < edgeSplit.length; i += 4) splitDarkest = Math.min(splitDarkest, edgeSplit[i] + edgeSplit[i + 1] + edgeSplit[i + 2]);
  const edgeWorst = worstAgainstSplit(edgeSplit, plain, S, S, 0.05, -0.03);
  const probe = { x: 0, y: 20 };
  const bounced = sample(plain, S, S, bounceTo(probe.x + 0.5 - 0.05 * S, S), bounceTo(probe.y + 0.5 - 0.03 * S, S))[0];
  const clampedEdge = at(plain, S, 0, probe.y)[0];
  check(
    `pipeline: colour — a split read that leaves the frame bounces back in: with the red image pushed right by 0.05 (and down by 0.03) on a picture with nothing near black, the darkest output pixel sums ${splitDarkest} (never black), the whole frame is the bounced split of the plain picture within ${edgeWorst.toFixed(1)}/255, and at the left edge red reads ${at(edgeSplit, S, probe.x, probe.y)[0]} — the bounced ${bounced.toFixed(1)}, not the clamped edge's ${clampedEdge}`,
    splitDarkest > 100 && edgeWorst <= 1.5 && Math.abs(at(edgeSplit, S, probe.x, probe.y)[0] - bounced) <= 1.5 &&
      Math.abs(bounced - clampedEdge) > 3
  );

  // (5) The split lies INSIDE the fold: with mirrors, each channel reads
  // the picture at fold(uv) ± offset, so what is presented is the fold of
  // the split picture and the figure is as symmetric as it was. Offsets of
  // whole texels (2/64, 1/64; 3/96, 1/48) keep the split itself exact, so
  // the comparison measures the fold alone.
  const SX = 2 / S;
  const SY = 1 / S;
  const splitPlain = col(S, S, pic, { sx: SX, sy: SY });
  const one = col(S, S, pic, { n: 1, deg: 0, sx: SX, sy: SY });
  let oneKept = true;
  let oneMirror = 0;
  for (let y = 0; y < S; y++) {
    for (let x = C2; x < S; x++) {
      const k = at(one, S, x, y);
      if (gap(k, at(splitPlain, S, x, y)) !== 0) oneKept = false;
      oneMirror = Math.max(oneMirror, gap(k, at(one, S, S - 1 - x, y)));
    }
  }
  const three = col(S, S, pic, { n: 3, deg: 20, sx: SX, sy: SY });
  const threeSym = symmetry(three, S, S, 3, 20);
  const threeFold = worstAgainstFold(three, splitPlain, S, S, 3, 20);
  const wideSplitPlain = col(WW, HH, wide, { sx: 3 / WW, sy: 1 / HH });
  const wideThree = col(WW, HH, wide, { n: 3, deg: 20, sx: 3 / WW, sy: 1 / HH });
  const wideFold = worstAgainstFold(wideThree, wideSplitPlain, WW, HH, 3, 20);
  check(
    `pipeline: colour — the split lies inside the fold: one mirror at 0° over a split picture keeps the right half as the split picture itself (bit for bit: ${oneKept}) and the left is its mirror image to ${oneMirror}/255; 3 mirrors at 20° stay symmetric (a turn of 120° worst ${threeSym.turn.toFixed(0)}/255, a flip across 20° ${threeSym.flip.toFixed(0)}) and the frame is the pixel-space fold of the split picture within ${threeFold.toFixed(1)}/255 on 64 × 64 and ${wideFold.toFixed(1)}/255 on 96 × 48 — and it is not the fold without the split (${worstGap(three, shown(S, S, pic, 3, 20))}/255 apart)`,
    oneKept && oneMirror <= 1 && threeSym.turn <= 16 && threeSym.flip <= 16 && threeFold <= 2 && wideFold <= 2 &&
      worstGap(three, shown(S, S, pic, 3, 20)) > 10 && worstAgainstSplit(splitPlain, plain, S, S, SX, SY) <= 1
  );

  // (7) Each option keeps the others' guarantees. With the hue on, the
  // mirrors' kept wedge is still the pixel's own uv: it equals the
  // hue-turned plain picture bit for bit (and at 120 the plain picture's
  // exact permutation); the split then hue is the hue of the split picture.
  const hueOnly = col(S, S, pic, { hue: 77 });
  const hueFold = col(S, S, pic, { n: 3, deg: 20, hue: 77 });
  let keptN = 0;
  let keptWrong = 0;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (!foldPoint(S, S, 3, 20, x + 0.5, y + 0.5).kept) continue;
      // Pixels on the wedge's own edge are a float's breadth from either
      // branch; judge those clear of it.
      const a = ((Math.atan2(x + 0.5 - C2, -(y + 0.5 - C2)) - (20 * Math.PI) / 180) % TAU + TAU) % TAU;
      if (a < 0.02 || a > Math.PI / 3 - 0.02) continue;
      keptN++;
      if (gap(at(hueFold, S, x, y), at(hueOnly, S, x, y)) !== 0) keptWrong++;
    }
  }
  const fold120 = col(S, S, pic, { n: 1, deg: 0, hue: 120 });
  const plain120 = perm(plain, [2, 0, 1]);
  let half120 = true;
  for (let y = 0; y < S; y++) for (let x = C2; x < S; x++) if (gap(at(fold120, S, x, y), at(plain120, S, x, y)) !== 0) half120 = false;
  const splitHue = col(S, S, pic, { sx: SX, sy: SY, hue: 120 });
  check(
    `pipeline: colour — each option keeps the others' guarantees: with the hue at 77° under 3 mirrors at 20°, the kept wedge (${keptN} pixels clear of its edges) is the hue-turned plain picture bit for bit (${keptWrong} differ); one mirror at 0° with the hue at 120° keeps the right half as the plain picture's exact channel swap (${half120}); and split then hue is the hue of the split picture — at 120°, its exact swap (${worstGap(splitHue, perm(splitPlain, [2, 0, 1]))}/255)`,
    keptN > 500 && keptWrong === 0 && half120 && bytesEqual(splitHue, perm(splitPlain, [2, 0, 1]))
  );

  // (8) Determinism.
  const all = { n: 5, deg: 17, hue: 205, sx: 0.031, sy: -0.017 };
  check(
    'pipeline: colour — deterministic (the hue alone; the split alone; mirrors, split and hue together, on square and wide frames — each twice)',
    bytesEqual(col(S, S, pic, { hue: 205 }), col(S, S, pic, { hue: 205 })) &&
      bytesEqual(col(S, S, pic, { sx: 0.031, sy: -0.017 }), col(S, S, pic, { sx: 0.031, sy: -0.017 })) &&
      bytesEqual(col(S, S, pic, all), col(S, S, pic, all)) && bytesEqual(col(WW, HH, wide, all), col(WW, HH, wide, all))
  );

  // --- The levels: red, green, blue (round 11; John: "Beside hue") --------
  // A per-channel multiply in the output program, LAST, after the hue: each
  // fader is the channel that reaches the screen. Bytes, not tolerances —
  // a level of 1 multiplies by exactly 1.0 and 0 gives exactly 0.
  const chan = (px0, k) => { const out = []; for (let i = k; i < px0.length; i += 4) out.push(px0[i]); return out; };
  const sameChan = (a, b2, k) => { for (let i = k; i < a.length; i += 4) if (a[i] !== b2[i]) return false; return true; };

  // (9) Rest: 1/1/1 is the passthrough, bit for bit (and so is anything
  // that is not a number); beside another option, 1/1/1 adds nothing.
  check(
    'pipeline: levels — red, green and blue at 1 (no other option) are bit-identical to present() without the options (so are NaN, a string and an empty string), and at 1/1/1 beside the hue at 77° and a split the picture is that option alone, bit for bit',
    bytesEqual(col(S, S, noisy, { gr: 1, gg: 1, gb: 1 }), noisyPlain) &&
      [{ gr: NaN }, { gg: 'x' }, { gb: '' }, { gr: null, gg: undefined }].every((o) => bytesEqual(col(S, S, noisy, o), noisyPlain)) &&
      bytesEqual(col(S, S, pic, { hue: 77, gr: 1, gg: 1, gb: 1 }), hueOnly) &&
      bytesEqual(col(S, S, pic, { sx: SX, sy: SY, gr: 1, gg: 1, gb: 1 }), splitPlain)
  );

  // (10) Red at 0 takes red out exactly and leaves green and blue byte for
  // byte; green at 2 doubles green, clamping at white, and leaves the others.
  const r0 = col(S, S, pic, { gr: 0 });
  const g2 = col(S, S, pic, { gg: 2 });
  const plainG = chan(plain, 1);
  const g2Got = chan(g2, 1);
  let g2Worst = 0;
  let g2Clamped = 0;
  for (let i = 0; i < plainG.length; i++) {
    const want = Math.min(255, 2 * plainG[i]);
    g2Worst = Math.max(g2Worst, Math.abs(g2Got[i] - want));
    if (2 * plainG[i] > 255) g2Clamped++;
  }
  check(
    `pipeline: levels — red at 0 zeroes the red channel exactly (largest red left ${Math.max(...chan(r0, 0))}) with green and blue byte-identical to the plain picture; green at 2 is twice the plain green, held at 255, to ${g2Worst}/255 (${g2Clamped} of ${plainG.length} pixels clamp at white), with red and blue byte-identical`,
    chan(r0, 0).every((v) => v === 0) && sameChan(r0, plain, 1) && sameChan(r0, plain, 2) &&
      g2Worst === 0 && g2Clamped > 100 && g2Clamped < plainG.length && sameChan(g2, plain, 0) && sameChan(g2, plain, 2)
  );

  // (11) The order: the levels come AFTER the hue. At 120° red becomes
  // green and blue becomes red, exactly, so what is red on screen is the
  // source's blue. Red at 0 must take THAT away — the screen's red channel
  // is 0 and the screen's green is still the source's red — and the result
  // is not what the levels-before-hue order would give (the source's red
  // removed, so the screen's green would be 0).
  const h120r0 = col(S, S, pic, { hue: 120, gr: 0 });
  const zeroK = (px0, k) => { const out = px0.slice(); for (let i = k; i < out.length; i += 4) out[i] = 0; return out; };
  const after = zeroK(perm(plain, [2, 0, 1]), 0);
  const before = perm(zeroK(plain, 0), [2, 0, 1]);
  check(
    `pipeline: levels — after the hue: with the hue at 120° and red at 0 the screen is the hue's exact swap with ITS red removed, byte for byte (${bytesEqual(h120r0, after)}): red 0 everywhere, green the source's red (up to ${Math.max(...chan(h120r0, 1))}), blue the source's green — not the levels-first picture, whose green would be 0 (${worstGap(h120r0, before)}/255 apart)`,
    bytesEqual(h120r0, after) && !bytesEqual(h120r0, before) && Math.max(...chan(h120r0, 1)) > 100
  );

  // (12) Output only: the accumulator is untouched, alpha included; and
  // deterministic with everything on.
  const levelsOn = col(S, S, noisy, { gr: 0, gg: 2, gb: 0.5 }, true);
  const allL = { n: 5, deg: 17, hue: 205, sx: 0.031, sy: -0.017, gr: 0.4, gg: 1.7, gb: 0 };
  check(
    'pipeline: levels — output only: with red 0, green 2 and blue 0.5 the picture changes and the accumulator is untouched, alpha included; deterministic with mirrors, split, hue and levels together',
    !bytesEqual(levelsOn.px, noisyPlain) &&
      levelsOn.acc.length === rest.acc.length && levelsOn.acc.every((v, i) => Object.is(v, rest.acc[i])) &&
      bytesEqual(col(S, S, pic, allL), col(S, S, pic, allL))
  );
  }

  // The flow field: sorting along curl-noise streamlines. Time is a fixed
  // uniform here, so every render is exactly reproducible.
  const flowSteps = (amount, time, facets = false, seed = 7) => (p, b) => {
    p.uploadFrame(b, noisy);
    p.runReset(b);
    if (amount > 0) {
      p.runFieldPass(b, { amount, scale: 4, speed: 0.05, time, seed });
    }
    p.runSortPasses(b, 200, 0, 64, { flow: amount > 0, facets });
  };
  const globalKey = (px) => {
    const all = [];
    for (let i = 0; i < px.length; i += 4) {
      all.push(`${px[i]},${px[i + 1]},${px[i + 2]}`);
    }
    return all.sort().join('|');
  };
  const flowed = run(flowSteps(1, 12.5));
  const flowedAgain = run(flowSteps(1, 12.5));
  check(
    'pipeline: flow is deterministic at a fixed field time',
    flowed.every((v, i) => v === flowedAgain[i])
  );
  check(
    'pipeline: flow conserves every pixel globally (permutation along streamlines)',
    globalKey(flowed) === globalKey(unsorted)
  );
  check(
    'pipeline: flow diverges from the vertical grammar',
    flowed.some((v, i) => v !== s1[i])
  );
  const flowedLater = run(flowSteps(1, 30.0));
  check(
    'pipeline: the field evolves over time (streamlines re-carve)',
    flowed.some((v, i) => v !== flowedLater[i])
  );
  const flowZero = run(flowSteps(0, 99));
  check(
    'pipeline: flowAmount 0 is bit-identical to the vertical sort',
    flowZero.every((v, i) => v === s1[i])
  );

  // Both flow modes are kept (John liked both): paths (16 dithered
  // sectors, curves) and facets (8 fixed sectors, anchored seams). Facets
  // must hold the same invariants and genuinely differ from paths.
  const faceted = run(flowSteps(1, 12.5, true));
  const facetedAgain = run(flowSteps(1, 12.5, true));
  check(
    'pipeline: facet mode is deterministic',
    faceted.every((v, i) => v === facetedAgain[i])
  );
  check(
    'pipeline: facet mode conserves every pixel globally',
    globalKey(faceted) === globalKey(unsorted)
  );
  check(
    'pipeline: the two flow modes produce different pictures',
    faceted.some((v, i) => v !== flowed[i])
  );

  // Per-element seeding: a different seed is a different instrument —
  // different pattern, phase, rate, size, handedness — but still exactly
  // a permutation of the same material.
  const otherSeed = run(flowSteps(1, 12.5, false, 400));
  check(
    'pipeline: flow seed differentiates elements',
    otherSeed.some((v, i) => v !== flowed[i])
  );
  check(
    'pipeline: a different seed still conserves every pixel',
    globalKey(otherSeed) === globalKey(unsorted)
  );

  // No grid at a high flow scale (round 11, John: "a uniform almost tiled
  // flow field"). The swirl centres — texels where the direction winds once
  // around a 2×2 quad, the same way as a vortex — are located in the field
  // texture of a 16:9 frame at scale 12, and their structure factor
  // |Σ exp(2πi k·x)|² / N (x in uv, so the old square lattice is square
  // here) is taken at its peak over every wave vector of 7.2–19.5 cycles a
  // frame: the old lattice's pitch at scale 12 for any seed's size. Points
  // on a lattice give a tall peak; scattered points stay near the floor
  // (uniform random points of the same count: ~7–9). Measured 2026-12-07
  // by running this check against the round-10 field shader (axis-aligned
  // octaves, no warp): seed 7 — 106 centres, peak 22.9; seed 400 — 74
  // centres, peak 22.1. The rotated, warped field measured 9.8 (107) and
  // 10.0 (75). The bound is 13. The centre count is held too, so
  // the check cannot pass by losing the swirls.
  {
    const FW = 1280;
    const FH = 720;
    const centres = (seed) => {
      const b = createBundle(gl, FW, FH, FW, FH);
      try {
        glc.pipeline.runFieldPass(b, { amount: 1, scale: 12, speed: 0.05, time: 12.5, seed });
        const fw = b.fieldW;
        const fh = b.fieldH;
        const px = new Uint8Array(fw * fh * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.field.fbo);
        gl.readPixels(0, 0, fw, fh, gl.RGBA, gl.UNSIGNED_BYTE, px);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        const ang = (x, y) => {
          const i = (y * fw + x) * 4;
          return Math.atan2(px[i + 1] / 127.5 - 1, px[i] / 127.5 - 1);
        };
        const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
        const pts = [];
        for (let y = 0; y < fh - 1; y++) {
          for (let x = 0; x < fw - 1; x++) {
            const a = [ang(x, y), ang(x + 1, y), ang(x + 1, y + 1), ang(x, y + 1)];
            let wind = 0;
            for (let k = 0; k < 4; k++) wind += wrap(a[(k + 1) % 4] - a[k]);
            if (wind > Math.PI) pts.push([(x + 1) / fw, (y + 1) / fh]);
          }
        }
        return pts;
      } finally {
        destroyBundle(gl, b);
      }
    };
    const peak = (pts) => {
      let best = 0;
      for (let kx = -19.5; kx <= 19.5; kx += 0.2) {
        for (let ky = 0; ky <= 19.5; ky += 0.2) {
          const r = Math.hypot(kx, ky);
          if (r < 7.2 || r > 19.5) continue;
          let re = 0;
          let im = 0;
          for (const [x, y] of pts) {
            const ph = 2 * Math.PI * (kx * x + ky * y);
            re += Math.cos(ph);
            im += Math.sin(ph);
          }
          best = Math.max(best, (re * re + im * im) / pts.length);
        }
      }
      return best;
    };
    const grid = [7, 400].map((seed) => {
      const pts = centres(seed);
      return { seed, n: pts.length, s: pts.length ? peak(pts) : 0 };
    });
    check(
      `pipeline: no grid at flow scale 12 — swirl centres hold no lattice (structure-factor peak ${grid.map((g) => `seed ${g.seed}: ${g.s.toFixed(1)} over ${g.n} centres`).join('; ')}; the old axis-aligned field measured 22.9 and 22.1; bound 13, and 50–160 centres)`,
      grid.every((g) => g.s < 13 && g.n >= 50 && g.n <= 160)
    );
  }

  // --- Sort by (round 8 part 2): the comparison key -------------------------
  // key 0 luma (the classic), 1 hue, 2 saturation, 3/4/5 red/green/blue. Only
  // the ordering reads the key; the barrier stays on luma.
  const KEYS = ['luma', 'hue', 'saturation', 'red', 'green', 'blue'];
  const cpuKey = (k, r, g2, b2) => {
    if (k === 1) {
      const mx = Math.max(r, g2, b2);
      const d = mx - Math.min(r, g2, b2);
      if (d <= 0) return 0;
      const h = mx === r ? (g2 - b2) / d : mx === g2 ? (b2 - r) / d + 2 : (r - g2) / d + 4;
      return ((h / 6) % 1 + 1) % 1;
    }
    if (k === 2) {
      const mx = Math.max(r, g2, b2);
      return mx <= 0 ? 0 : (mx - Math.min(r, g2, b2)) / mx;
    }
    if (k >= 3) return [r, g2, b2][k - 3];
    return lumaOf(r, g2, b2);
  };
  // Readback runs bottom-up (present() flips V), so the video's top is the
  // last readback row: ordered means the key never falls going up a column.
  // Near-ties (inside tol) are excused — the shader works on half floats.
  const climbs = (px, k, tol) => {
    let bad = 0;
    for (let x = 0; x < W; x++) {
      for (let y = 0; y + 1 < H; y++) {
        const i = (y * W + x) * 4;
        const j = ((y + 1) * W + x) * 4;
        const lo = cpuKey(k, px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
        const hi = cpuKey(k, px[j] / 255, px[j + 1] / 255, px[j + 2] / 255);
        if (lo > hi + tol) bad++;
      }
    }
    return bad;
  };
  const same = (a, b2) => a.length === b2.length && a.every((v, i) => v === b2[i]);
  check(
    'sort by: key absent = key 0 (luma) = the previous output, bit for bit — straight, and flowing in facets',
    same(run(sortSteps({ key: 0 })), s1) && same(run(flowSteps(1, 12.5, true)), faceted) &&
      same(run((p, b) => {
        p.uploadFrame(b, noisy);
        p.runReset(b);
        p.runFieldPass(b, { amount: 1, scale: 4, speed: 0.05, time: 12.5, seed: 7 });
        p.runSortPasses(b, 200, 0, 64, { flow: true, facets: true, key: 0 });
      }), faceted)
  );
  const byKeyOut = KEYS.map((_, k) => run(sortSteps({ key: k })));
  const perKey = KEYS.map((name, k) => ({
    name,
    columns: sameColumns(byKeyOut[k], unsorted),
    bad: climbs(byKeyOut[k], k, k === 1 || k === 2 ? 0.02 : 0.75 / 255),
    moved: byKeyOut[k].some((v, i) => v !== unsorted[i]),
  }));
  check(
    `sort by: every key is a permutation — each column keeps exactly its own pixels (${perKey.map((r) => `${r.name} ${r.columns ? 'ok' : 'LOST'}`).join(', ')})`,
    perKey.every((r) => r.columns && r.moved)
  );
  check(
    `sort by: every key sorts by what it says — the higher key climbs to the top of each column (inversions: ${perKey.map((r) => `${r.name} ${r.bad}`).join(', ')})`,
    perKey.every((r) => r.bad === 0)
  );
  check(
    'sort by: the keys are genuinely different orders (every pair of keys gives a different picture)',
    byKeyOut.every((a, i) => byKeyOut.every((b2, j) => j <= i || !same(a, b2)))
  );
  check(
    'sort by: every key is deterministic',
    KEYS.every((_, k) => same(run(sortSteps({ key: k })), byKeyOut[k]))
  );

  // Red over a dimmer green (0.21 vs 0.17 luma): luma finds the column
  // already in order and leaves it bit-identical; hue ranks green (1/3)
  // above red (0) and lifts it over.
  const redGreen = src((x) => {
    x.fillStyle = 'rgb(255,0,0)';
    x.fillRect(0, 0, W, H / 2);
    x.fillStyle = 'rgb(0,60,0)';
    x.fillRect(0, H / 2, W, H / 2);
  });
  const rgSteps = (key) => (p, b) => {
    p.uploadFrame(b, redGreen);
    p.runReset(b);
    if (key !== null) p.runSortPasses(b, 200, 0, 64, { key });
  };
  const rgIn = run(rgSteps(null));
  const rgLuma = run(rgSteps(0));
  const rgHue = run(rgSteps(1));
  const topPx = (px) => {
    const i = ((H - 1) * W + (W >> 1)) * 4; // readback's last row = the top
    return [px[i], px[i + 1], px[i + 2]].join(',');
  };
  check(
    `sort by: red over a dimmer green — luma leaves it bit-identical, hue lifts the green to the top (top pixel ${topPx(rgLuma)} → ${topPx(rgHue)})`,
    same(rgLuma, rgIn) && topPx(rgLuma) === '255,0,0' && topPx(rgHue) === '0,60,0' && sameColumns(rgHue, rgIn)
  );

  // Equal keys never trade: two colours with the same red channel (exactly
  // equal on the GPU — the same 8-bit value), interleaved row by row. Sorted
  // by red the picture is untouched; by luma or green it reorders.
  const sameRed = src((x) => {
    for (let j = 0; j < H; j++) {
      x.fillStyle = j % 2 ? 'rgb(200,180,0)' : 'rgb(200,0,0)';
      x.fillRect(0, j, W, 1);
    }
  });
  const srSteps = (key) => (p, b) => {
    p.uploadFrame(b, sameRed);
    p.runReset(b);
    if (key !== null) p.runSortPasses(b, 200, 0, 64, { key });
  };
  const srIn = run(srSteps(null));
  check(
    'sort by: equal keys never trade — rows sharing a red value stay put under red, and reorder under luma and green',
    same(run(srSteps(3)), srIn) && !same(run(srSteps(0)), srIn) && !same(run(srSteps(4)), srIn)
  );

  // The barrier stays on luma under every key: a dark band (rows 28–35, at
  // least half the longest stride wide, so no stride can straddle it past
  // its midpoint check) stays put, and each side keeps its own material.
  // The band is a deep blue, rgb(0,0,40): luma 0.011, under the 0.05
  // threshold, but HIGH under hue (2/3), saturation (1) and blue (0.16) — so
  // a barrier that read the key instead of luma would let it trade.
  const banded = src((x) => {
    x.drawImage(noisy, 0, 0);
    x.fillStyle = 'rgb(0,0,40)';
    x.fillRect(0, 28, W, 8);
  });
  const bandSteps = (key) => (p, b) => {
    p.uploadFrame(b, banded);
    p.runReset(b);
    if (key !== null) p.runSortPasses(b, 200, 0.05, 16, { key });
  };
  const bandIn = run(bandSteps(null));
  const sideKey = (px, x, y0, y1) => {
    const out = [];
    for (let y = y0; y < y1; y++) {
      const i = (y * W + x) * 4;
      out.push(`${px[i]},${px[i + 1]},${px[i + 2]}`);
    }
    return out.sort().join('|');
  };
  const bandHolds = KEYS.map((name, k) => {
    const out = run(bandSteps(k));
    let ok = out.some((v, i) => v !== bandIn[i]);
    for (let x = 0; x < W && ok; x++) {
      for (let y = 28; y < 36; y++) {
        const i = (y * W + x) * 4;
        if (out[i] !== 0 || out[i + 1] !== 0 || out[i + 2] !== 40) ok = false;
      }
      // Readback rows 0–27 are source rows 63–36 (below the band), 36–63 above.
      if (sideKey(out, x, 0, 28) !== sideKey(bandIn, x, 0, 28)) ok = false;
      if (sideKey(out, x, 36, 64) !== sideKey(bandIn, x, 36, 64)) ok = false;
    }
    return ok ? null : name;
  }).filter(Boolean);
  check(
    `sort by: the dark barrier is luma's under every key — a deep-blue band (dark, but high in hue, saturation and blue) stays put and nothing crosses it (${bandHolds.join(', ') || 'all hold'})`,
    bandHolds.length === 0
  );

  // --- Direction (round 8 part 2): the angle, applied after the field ------
  // Degrees clockwise on screen from "up"; the pipeline takes radians.
  const rad = (deg) => (deg * Math.PI) / 180;
  const angSteps = (deg, { facets = false, flow = 0, src: img = noisy, threshold = 0, streak = 64 } = {}) => (p, b) => {
    p.uploadFrame(b, img);
    p.runReset(b);
    if (flow > 0) p.runFieldPass(b, { amount: flow, scale: 4, speed: 0.05, time: 12.5, seed: 7 });
    p.runSortPasses(b, 200, threshold, streak, { flow: flow > 0, facets, angle: rad(deg) });
  };
  check(
    'direction: angle 0 is bit-identical — flow off (paths and facets), and flowing in paths and facets',
    same(run(angSteps(0)), s1) && same(run(angSteps(0, { facets: true })), s1) &&
      same(run(angSteps(0, { flow: 1 })), flowed) && same(run(angSteps(0, { flow: 1, facets: true })), faceted)
  );
  // A white 8×8 square on mid-grey: where its pixels end up says which way
  // the sort climbs. Centroid in the video's own coordinates (x right, y
  // down), from the V-flipped readback.
  const square = src((x) => {
    x.fillStyle = 'rgb(128,128,128)';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff';
    x.fillRect(28, 28, 8, 8);
  });
  const centroid = (px) => {
    let n = 0;
    let cx = 0;
    let cy = 0;
    for (let y = 0; y < H; y++) {
      for (let x2 = 0; x2 < W; x2++) {
        const i = (y * W + x2) * 4;
        if (px[i] > 250 && px[i + 1] > 250 && px[i + 2] > 250) {
          n++;
          cx += x2;
          cy += H - 1 - y;
        }
      }
    }
    return { n, x: cx / n, y: cy / n };
  };
  const fmtC = (c) => `(${c.x.toFixed(1)}, ${c.y.toFixed(1)})`;
  const climbTo = {};
  for (const deg of [0, 90, 180, 270]) climbTo[deg] = centroid(run(angSteps(deg, { facets: true, src: square })));
  const at45 = centroid(run(angSteps(45, { facets: true, src: square })));
  check(
    `direction: 0 = up, 90 = right, 180 = down, 270 = left — the white square climbs that way (centroids ${[0, 90, 180, 270].map((d) => `${d}° ${fmtC(climbTo[d])}`).join(', ')})`,
    [0, 90, 180, 270].every((d) => climbTo[d].n === 64) &&
      climbTo[0].y < 4 && Math.abs(climbTo[0].x - 31.5) < 0.01 &&
      climbTo[90].x > 59 && Math.abs(climbTo[90].y - 31.5) < 0.01 &&
      climbTo[180].y > 59 && Math.abs(climbTo[180].x - 31.5) < 0.01 &&
      climbTo[270].x < 4 && Math.abs(climbTo[270].y - 31.5) < 0.01
  );
  check(
    `direction: 45 in facets climbs up and to the right (centroid ${fmtC(at45)})`,
    at45.n === 64 && at45.x > 40 && at45.y < 23
  );
  const angles = [0, 30, 45, 90, 137, 180, 225, 270, 333];
  const lost = [];
  for (const facets of [false, true]) {
    for (const deg of angles) {
      if (globalKey(run(angSteps(deg, { facets }))) !== globalKey(unsorted)) lost.push(`${facets ? 'facets' : 'paths'} ${deg}`);
    }
    if (globalKey(run(angSteps(90, { facets, flow: 1 }))) !== globalKey(unsorted)) lost.push(`${facets ? 'facets' : 'paths'} 90 + flow`);
  }
  check(
    `direction: every angle is a permutation, flow off in both modes and flowing at 90 (${lost.join(', ') || 'every pixel kept'})`,
    lost.length === 0
  );
  check(
    'direction: deterministic (paths at 30, facets at 137, paths at 90 with flow)',
    same(run(angSteps(30)), run(angSteps(30))) &&
      same(run(angSteps(137, { facets: true })), run(angSteps(137, { facets: true }))) &&
      same(run(angSteps(90, { flow: 1 })), run(angSteps(90, { flow: 1 })))
  );
  const f30 = run(angSteps(30, { facets: true }));
  check(
    'direction: facets turns in 45° steps — 30 and 44 land in the same sector (bit-identical), and differ from 0',
    same(f30, run(angSteps(44, { facets: true }))) && !same(f30, s1)
  );
  const p30 = run(angSteps(30));
  // The square under paths at 30 and 60 (short ribbons, so it travels rather
  // than piling into a corner): the climb leans right of up, more at 60.
  const lean = (deg) => {
    const c = centroid(run(angSteps(deg, { src: square, streak: 4 })));
    return { ...c, dx: c.x - 31.5, dy: 31.5 - c.y };
  };
  const l30 = lean(30);
  const l60 = lean(60);
  check(
    `direction: paths glides — 30 differs from 0 and from facets at 30, and the square leans right of up, more at 60 (30°: dx ${l30.dx.toFixed(1)} dy ${l30.dy.toFixed(1)}; 60°: dx ${l60.dx.toFixed(1)} dy ${l60.dy.toFixed(1)})`,
    !same(p30, s1) && !same(p30, f30) && l30.n === 64 && l60.n === 64 &&
      l30.dx > 0 && l30.dy > l30.dx && l60.dx > 0 && l60.dx / l60.dy > l30.dx / l30.dy
  );
  check(
    'direction: with flow on the whole pattern turns — 90 differs from 0 at the same field',
    !same(run(angSteps(90, { flow: 1 })), flowed) && !same(run(angSteps(90, { flow: 1, facets: true })), faceted)
  );

  // --- Where: the edges gate (round 8 part 3; rescaled round 11) ---------
  // The stored value is mapped by edgeGateUniform (pipeline.js) onto the
  // shader's uEdgeGate: > 0 → 0.25·v², < 0 → −(1 − 0.25·(1 − |v|)²), so
  // both sides spend their travel in the 0–0.25 band real edges live in.
  // First the map itself.
  const fG = edgeGateUniform;
  const posVals = [...Array(100).keys()].map((i) => fG((i + 1) / 100));
  const negVals = [...Array(100).keys()].map((i) => fG(-(i + 1) / 100));
  check(
    `edges map: 0 → 0, +1 → 0.25, +0.5 → 0.0625, −1 → −1, −0.5 → −0.9375 (got ${fG(0)}, ${fG(1)}, ${fG(0.5)}, ${fG(-1)}, ${fG(-0.5)}); not-a-number → 0`,
    Object.is(fG(0), 0) && Object.is(fG(-0), 0) && fG(1) === 0.25 && fG(0.5) === 0.0625 && fG(-1) === -1 &&
      Math.abs(fG(-0.5) - -(1 - 0.0625)) < 1e-12 &&
      fG(NaN) === 0 && fG(undefined) === 0 && fG('x') === 0
  );
  check(
    `edges map: strictly monotonic on each side — 0 < g ≤ 0.25 rising to the right, −1 ≤ g < −0.75 falling to the left (just left of 0: ${fG(-0.001).toFixed(4)})`,
    posVals.every((g, i) => g > 0 && g <= 0.25 && (i === 0 || g > posVals[i - 1])) &&
      negVals.every((g, i) => g >= -1 && g < -0.75 && (i === 0 || g < negVals[i - 1])) &&
      fG(-0.001) < -0.75 && fG(-0.001) > -0.751
  );
  check(
    'edges map: values beyond ±1 clamp to the ends',
    fG(1.5) === fG(1) && fG(7) === 0.25 && fG(-1.5) === fG(-1) && fG(-7) === -1 && fG(Infinity) === 0
  );

  // Canvas rows 0–23 black, 24–63 a gentle grey ramp brightening downward
  // (128 → 230, ~0.01 luma per row, edge strength ~0.04): one hard
  // dark/bright edge across the frame between rows 23 and 24, a flat bright
  // region below it, and the ramp runs against the sort, so ungated it all
  // moves. Texel row = canvas row; present() flips, so readback row =
  // H − 1 − canvas row.
  const edgeSrc = src((x) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    for (let y = 24; y < H; y++) {
      const v = Math.round(128 + ((y - 24) * 102) / 39);
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.fillRect(0, y, W, 1);
    }
  });
  const edgeSteps = (g, { img = noisy, pass = true } = {}) => (p, b) => {
    p.uploadFrame(b, img);
    p.runReset(b);
    if (!pass) return;
    if (g) p.runEdgePass(b);
    p.runSortPasses(b, 200, 0, 64, { edgeGate: g });
  };
  check(
    'edges: gate 0 is inert — bit-identical to the sort without the option',
    same(run(edgeSteps(0)), s1)
  );
  // An edge map, read straight from its texture (texel order).
  const readEdgeMap = (img) => {
    const b = createBundle(gl, W, H, W, H);
    try {
      glc.pipeline.uploadFrame(b, img);
      glc.pipeline.runEdgePass(b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.edge.fbo);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return px;
    } finally {
      destroyBundle(gl, b);
    }
  };
  const mapRow = (map, c) => {
    let lo = 255;
    let hi = 0;
    for (let x = 0; x < W; x++) {
      const v = map[(c * W + x) * 4];
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return { lo, hi };
  };
  const edgeMap = readEdgeMap(edgeSrc);
  const edgeRow = (c) => mapRow(edgeMap, c);
  const flatRows = [...Array(H).keys()].filter((c) => c < 22 || c > 25);
  const flatMax = Math.max(...flatRows.map((c) => edgeRow(c).hi));
  check(
    `edges: the map reads ~1 on the hard edge and ~0 on the flat areas (edge rows ${edgeRow(23).lo}/${edgeRow(24).lo} of 255, flat at most ${flatMax})`,
    edgeRow(23).lo >= 230 && edgeRow(24).lo >= 230 && flatMax <= 26
  );
  const rowsChangedFrom = (base) => (px, canvasRows) =>
    canvasRows.reduce((n, c) => {
      const y = H - 1 - c;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (px[i] !== base[i] || px[i + 1] !== base[i + 1] || px[i + 2] !== base[i + 2]) n++;
      }
      return n;
    }, 0);
  const edgeIn = run(edgeSteps(0, { img: edgeSrc, pass: false }));
  const rowsChanged = rowsChangedFrom(edgeIn);
  const farRows = [...Array(H).keys()].filter((c) => c < 22 || c > 25);
  const bandRows2 = [23, 24];
  const rampRows = [...Array(H).keys()].filter((c) => c > 25);
  // Stored values for the new scale: +0.7 → g 0.1225, clear of the ramp
  // (~0.04) and of every flat row's bound (26/255); +0.3 → g 0.0225, under
  // the ramp; −0.4 → cutoff 0.09, over the ramp and far under the edge.
  const ePosV = 0.7;
  const eNegV = -0.4;
  const eOpen = run(edgeSteps(0, { img: edgeSrc }));
  const ePos = run(edgeSteps(ePosV, { img: edgeSrc }));
  const eLow = run(edgeSteps(0.3, { img: edgeSrc }));
  const eNeg = run(edgeSteps(eNegV, { img: edgeSrc }));
  const eFull = run(edgeSteps(-1, { img: edgeSrc }));
  check(
    `edges +0.7: only outlines shred — no pixel far from the edge moves (${rowsChanged(ePos, farRows)} moved; ungated ${rowsChanged(eOpen, farRows)}), the edge band trades (${rowsChanged(ePos, bandRows2)})`,
    rowsChanged(ePos, farRows) === 0 && rowsChanged(eOpen, farRows) > 500 && rowsChanged(ePos, bandRows2) > 0
  );
  check(
    `edges +0.3: low on the right the gate already reaches the soft ramp (edge ~0.04) — it sorts (${rowsChanged(eLow, rampRows)} moved), as the old scale never let it`,
    rowsChanged(eLow, rampRows) > 500 && !same(eLow, ePos)
  );
  check(
    `edges −0.4: only flat regions tear — the ramp sorts (${rowsChanged(eNeg, rampRows)} moved) while the edge band holds (${rowsChanged(eNeg, bandRows2)} moved)`,
    rowsChanged(eNeg, rampRows) > 500 && rowsChanged(eNeg, bandRows2) === 0
  );
  check(
    `edges −1: full left only perfectly flat texels trade — the ramp and the band hold, the picture is the input (${rowsChanged(eFull, [...Array(H).keys()])} moved)`,
    same(eFull, edgeIn)
  );
  check(
    `edges: a permutation at +${ePosV} / ${eNegV} / −1, on the edge source and on noise`,
    globalKey(ePos) === globalKey(edgeIn) && globalKey(eNeg) === globalKey(edgeIn) && globalKey(eLow) === globalKey(edgeIn) &&
      globalKey(run(edgeSteps(ePosV))) === globalKey(unsorted) && globalKey(run(edgeSteps(eNegV))) === globalKey(unsorted) &&
      globalKey(run(edgeSteps(-1))) === globalKey(unsorted)
  );
  check(
    `edges: deterministic at +${ePosV} / ${eNegV}`,
    same(ePos, run(edgeSteps(ePosV, { img: edgeSrc }))) && same(eNeg, run(edgeSteps(eNegV, { img: edgeSrc }))) &&
      same(run(edgeSteps(0.3)), run(edgeSteps(0.3)))
  );

  // The map did its job (round 11): a SOFT picture — canvas rows 0–15 a
  // steeper ramp (edge ~0.16), rows 16–63 a gentle one (edge ~0.02), both
  // brightening downward against the sort, nothing over 0.5. Under the old
  // identity map, stored −0.5 meant cutoff 0.5, above every texel here, so
  // the gate admitted everything and the picture was the ungated sort; now
  // it is cutoff 0.0625: the steep rows hold, the gentle rows tear.
  const softSrc = src((x) => {
    for (let y = 0; y < H; y++) {
      const v = y < 16 ? 20 + y * 10 : Math.round(170 + ((y - 16) * 60) / 47);
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.fillRect(0, y, W, 1);
    }
  });
  const softMap = readEdgeMap(softSrc);
  const softMax = Math.max(...[...Array(H).keys()].map((c) => mapRow(softMap, c).hi));
  const softIn = run(edgeSteps(0, { img: softSrc, pass: false }));
  const softChanged = rowsChangedFrom(softIn);
  const steepRows = [...Array(14).keys()].map((c) => c + 1); // 1–14, clear of the clamp and the join
  const gentleRows = [...Array(H).keys()].filter((c) => c > 17 && c < H - 1);
  const sOpen = run(edgeSteps(0, { img: softSrc }));
  const sMid = run(edgeSteps(-0.5, { img: softSrc }));
  const sFull = run(edgeSteps(-1, { img: softSrc }));
  check(
    `edges −0.5 on a soft picture (edge at most ${softMax}/255, so the old cutoff 0.5 admitted all of it): now differs from 0 and from −1 — the steep rows hold (${softChanged(sMid, steepRows)} moved; ungated ${softChanged(sOpen, steepRows)}), the gentle rows tear (${softChanged(sMid, gentleRows)})`,
    softMax <= 128 && !same(sMid, sOpen) && !same(sMid, sFull) &&
      softChanged(sMid, steepRows) === 0 && softChanged(sOpen, steepRows) > 200 && softChanged(sMid, gentleRows) > 500
  );

}

// --- The boot guard (round 8) ------------------------------------------------
// Neither condition can be produced in a test page — a prerendered document,
// a content-script context invalidated by an extension reload — so the guard
// is pinned twice: statically (the source says it), and by running the real
// bootstrap.js source against stand-ins for window, document and chrome,
// with getURL handing back a data: module that counts its own imports.
async function bootGuard() {
  const text = async (p) => (await fetch(p, { cache: 'no-store' })).text();
  const boot = await text('../../source/content/bootstrap.js');
  const main = await text('../../source/content/main.js');
  const at = (src, s) => src.indexOf(s);
  const importAt = at(boot, 'import(');
  check(
    'boot guard (static): bootstrap.js waits out document.prerendering on a one-shot prerenderingchange, and checks runtime.id, both before the import',
    at(boot, 'document.prerendering') >= 0 && at(boot, "'prerenderingchange'") >= 0 && /once: true/.test(boot) &&
      at(boot, 'runtime?.id') >= 0 && importAt > at(boot, 'prerenderingchange') && importAt > at(boot, 'runtime?.id') &&
      at(boot, '__deflectionBooted') >= 0 && /catch \(err\)/.test(boot)
  );
  check(
    'boot guard (static): main.js imports the strip only with a live runtime id',
    /if \(isTopFrame && globalThis\.chrome\?\.runtime\?\.id\) \{\s*import\('\.\/strip\.js'\)/.test(main)
  );

  const runBoot = (doc, chromeStub) => {
    const win = {};
    const warned = [];
    const con = { warn: (...a) => warned.push(a.join(' ')) };
    // bootstrap.js reads window, document, chrome and globalThis.chrome.
    new Function('window', 'document', 'chrome', 'globalThis', 'console', boot)(
      win, doc, chromeStub, { chrome: chromeStub }, con
    );
    return { win, warned };
  };
  let nonce = 0;
  const stub = (id) => {
    const c = {
      asked: 0,
      runtime: {
        id,
        getURL: () => {
          c.asked++;
          const code = `globalThis.__bootProbe = (globalThis.__bootProbe || 0) + 1; // ${++nonce}`;
          return `data:text/javascript,${encodeURIComponent(code)}`;
        },
      },
    };
    return c;
  };
  const probe = () => globalThis.__bootProbe || 0;
  const doc = (prerendering) => {
    const d = { prerendering, listeners: [] };
    d.addEventListener = (type, fn, opts) => d.listeners.push({ type, fn, once: !!opts?.once });
    return d;
  };

  const live = stub('abc');
  const p0 = probe();
  const ran = runBoot(doc(false), live);
  await waitFor(() => probe() > p0, 2000, 20);
  check(
    `boot guard: a live, active document imports the entry point once (${live.asked} import)`,
    live.asked === 1 && probe() === p0 + 1 && ran.win.__deflectionBooted === true && ran.warned.length === 0
  );

  const pre = stub('abc');
  const preDoc = doc(true);
  const p1 = probe();
  runBoot(preDoc, pre);
  await sleep(60);
  const waited = pre.asked === 0 && probe() === p1;
  const l = preDoc.listeners;
  check(
    `boot guard: a prerendered document imports nothing until it activates, through one one-shot prerenderingchange listener (${pre.asked} imports while prerendered)`,
    waited && l.length === 1 && l[0].type === 'prerenderingchange' && l[0].once
  );
  preDoc.prerendering = false;
  l[0]?.fn();
  await waitFor(() => probe() > p1, 2000, 20);
  check('boot guard: on activation the entry point is imported, once', pre.asked === 1 && probe() === p1 + 1);

  const dead = stub(undefined);
  const p2 = probe();
  const gone = runBoot(doc(false), dead);
  await sleep(60);
  check(
    'boot guard: an invalidated context (no runtime id) returns quietly — no import, no warning',
    dead.asked === 0 && probe() === p2 && gone.warned.length === 0
  );
}

async function run() {
  try {
    tier0();
  } catch (e) {
    check(`tier 0 crashed (${e.message})`, false);
  }
  try {
    await bootGuard();
  } catch (e) {
    check(`boot guard crashed (${e.message})`, false);
  }
  // Boot the registry FIRST so all videos arrive via MutationObserver.
  // feedbackVideo:true (the default, pinned here anyway) so the trail test
  // exercises the temporal path; a later check flips it off and asserts
  // straight sorting leaves no trail. The image tests are route/still
  // tests (images never animate).
  // maxVideos pinned to 4 so the cap/promotion tests stay meaningful.
  // textScramble pinned OFF: it defaults on now, and letting it run would
  // scramble this page's own PASS/FAIL output mid-suite.
  // decay/flowAmount pinned to the classic grammar: the trail assertions
  // are calibrated against decay 0.906 and vertical sorting. DEFAULTS
  // follow John's taste and will keep moving; tier 0 owns the new knobs.
  // keyframe (the clear-buffer counter) boots at 41, as if left in storage
  // by an earlier session: no job may take that as a request to clear.
  const params = {
    ...DEFAULTS,
    enabled: true,
    feedbackVideo: true,
    maxVideos: 4,
    textScramble: false,
    decay: 0.906,
    flowAmount: 0,
    keyframe: 41,
  };
  const registry = new Registry(params);
  registry.start();
  window.__deflection = { params, registry };

  const activeJobs = () =>
    [...registry.jobs.values()].filter((j) => j.active && j.kind !== 'image');

  // 6 visible videos (one with a 4:3 box to test object-fit letterboxing),
  // 1 offscreen video far below the fold.
  const grid = document.getElementById('grid');
  const videos = [];
  for (let i = 0; i < 6; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    const v = makeVideo(`v${i}`, i * 55);
    if (i === 3) v.style.height = '240px'; // 16:9 source in 4:3 box → letterbox
    cell.appendChild(v);
    grid.appendChild(cell);
    videos.push(v);
  }
  const far = makeVideo('far', 300);
  document.getElementById('farcell').appendChild(far);

  // --- Discovery, cap, mirroring ---
  check(
    'MutationObserver discovered all 7 videos',
    await waitFor(() => registry.stats().tracked === 7)
  );
  check(
    'active capped at 4',
    await waitFor(() => registry.stats().active === 4)
  );
  check(
    '4 overlay canvases in DOM',
    await waitFor(() => document.querySelectorAll('canvas[data-deflection]').length === 4)
  );
  check(
    'active videos mirrored and hidden (opacity 0)',
    await waitFor(() =>
      activeJobs().length === 4 &&
      activeJobs().every((j) => j.mirrored && j.video.style.opacity === '0')
    )
  );
  check(
    'mirror pixels actually drawn',
    await waitFor(() =>
      activeJobs().every((j) => {
        const c = j.overlay.canvas;
        const px = j.ctx.getImageData(
          Math.floor(c.width / 2),
          Math.floor(c.height / 2),
          1,
          1
        ).data;
        return px[3] > 0 && px[0] + px[1] + px[2] > 0;
      })
    )
  );
  check(
    'offscreen video untouched',
    !registry.jobs.get(far).active && far.style.opacity !== '0'
  );

  // --- Temporal feedback (Phase 3): the moving bright bar leaves a
  // decaying trail, so a row through the bar carries far more bright
  // pixels than the bar's own ~40px width. v1 (hue 55, yellow) sits well
  // above the default luma threshold; its background sits below it.
  const brightRowCount = () => {
    const j = registry.jobs.get(videos[1]);
    if (!j?.active || !j.mirrored) return -1;
    const c = j.overlay.canvas;
    const d = j.ctx.getImageData(0, Math.floor(c.height / 3), c.width, 1).data;
    let bright = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 100 || d[i + 1] > 100 || d[i + 2] > 100) bright++;
    }
    return bright;
  };
  check(
    'temporal feedback leaves trails',
    await waitFor(() => brightRowCount() > 55)
  );

  // Straight-sort mode: no history, so the trail must vanish and the row
  // returns to roughly the bar's own width. (The bar is uniform brightness,
  // so sorting it is invisible — this isolates the absence of feedback.)
  params.feedbackVideo = false;
  check(
    'straight sort mode leaves no trail',
    await waitFor(() => {
      const n = brightRowCount();
      return n > 20 && n < 55;
    })
  );

  // Follow motion with feedback off (round 11, 2026-12-07; John: "Yes,
  // decouple it."). The test videos are flat fields, so a sort inside them
  // is invisible on the canvas; the honest measure is the job's own
  // accumulator and the path it takes. With the gate up, the feedback-off
  // branch takes runMotionCopy and the trail in alpha (what the gate reads)
  // sits on the moving bar and nowhere in the static top rows; at gate 0
  // it takes runReset every frame and never the copy, exactly as before.
  {
    const glc = registry.jobs.get(videos[1])?.glc;
    const pl = glc?.pipeline;
    const calls = { copy: 0, reset: 0 };
    const origCopy = pl?.runMotionCopy;
    const origReset = pl?.runReset;
    if (pl) {
      pl.runMotionCopy = function (...a) {
        calls.copy++;
        return origCopy.apply(this, a);
      };
      pl.runReset = function (...a) {
        calls.reset++;
        return origReset.apply(this, a);
      };
    }
    const trailOf = () => {
      const j = registry.jobs.get(videos[1]);
      const b = j?.bundle;
      if (!j?.active || !b) return null;
      const gl = j.glc.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.accum[b.read].fbo);
      const px = new Float32Array(b.w * b.h * 4);
      gl.readPixels(0, 0, b.w, b.h, gl.RGBA, gl.FLOAT, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // Rows in source order (the upload is unflipped); the bar spans source
      // rows 20–140 of 180, the top 16 rows are background throughout.
      const sy = b.h / 180;
      let barHot = 0;
      let barN = 0;
      let topMax = 0;
      for (let y = 0; y < b.h; y++) {
        for (let x = 0; x < b.w; x++) {
          const a = px[(y * b.w + x) * 4 + 3];
          if (y < 16 * sy) topMax = Math.max(topMax, a);
          else if (y > 25 * sy && y < 135 * sy) {
            barN++;
            if (a >= 0.25) barHot++;
          }
        }
      }
      return { barHot, frac: barHot / Math.max(1, barN), topMax };
    };
    // Gate 0 left every frame a reset (alpha 1): the first copies inherit
    // that flood, which the sort carries along whole columns and keeps
    // topped up from the bar until the bar leaves a column; then it decays
    // at 0.90 a frame. Headless frames come slowly, hence the long wait.
    params.motionGate = 0.25;
    let last = null;
    const localised = await waitFor(() => {
      last = trailOf();
      return !!last && calls.copy > 10 && last.barHot > 100 && last.frac < 0.5 && last.topMax < 0.25;
    }, 20000);
    check(
      `follow motion, feedback off: the job takes the motion-carrying copy (${calls.copy} copies) and the trail the gate reads sits on the moving bar (${last?.barHot} px over the gate, ${((last?.frac ?? 0) * 100).toFixed(0)}% of the bar rows) and not on the still background (top rows max ${last?.topMax?.toFixed(3)})`,
      localised
    );
    params.motionGate = 0;
    await sleep(150); // let any frame already in flight with the gate up land
    calls.copy = 0;
    calls.reset = 0;
    const resetsOnly = await waitFor(() => calls.reset > 10, 4000, 20);
    check(
      `follow motion at 0, feedback off: the job is unchanged — runReset every frame (${calls.reset}), never the copy (${calls.copy})`,
      !!pl && resetsOnly && calls.copy === 0
    );
    if (pl) {
      pl.runMotionCopy = origCopy;
      pl.runReset = origReset;
    }
  }
  params.feedbackVideo = true;

  // --- The clear-buffer trigger (round 8): `keyframe` is a counter. A value
  // larger than a job has answered sends it down the keyframe branch on its
  // next tick, the reset the random clock (resetMinS..resetMaxS) takes, and
  // a job never answers the counter it was built with.
  {
    const jobs = activeJobs();
    check(
      'clear buffer: every video job starts level with the counter it was built with (41), so a stored counter never fires on load',
      jobs.length > 0 && [...registry.jobs.values()].filter((j) => j.kind === 'video').every((j) => j.lastKeyframe === 41)
    );
    // Stay clear of the random clock: one coming due in the next 3 s would
    // muddy the count, so let it pass first (it reschedules 30–60 s out).
    if (jobs.some((j) => j.nextResetAt - performance.now() < 3000)) await sleep(3500);
    const before = jobs.map((j) => j.resets);
    params.keyframe = 42;
    registry.paramsChanged({ keyframe: 42 });
    const fired = await waitFor(() => jobs.every((j, i) => j.resets > before[i]), 3000, 20);
    await sleep(400); // more ticks, no second reset
    registry.paramsChanged({ keyframe: 42 }); // the same value again: nothing
    await sleep(200);
    const minS = params.resetMinS;
    check(
      'clear buffer: a new counter value resets every active video job’s trail on its next tick, exactly once, and the random clock reschedules',
      fired &&
        jobs.every((j, i) => j.resets === before[i] + 1 && j.lastKeyframe === 42 && j.nextResetAt > performance.now() + 1000 * (minS - 2))
    );
  }

  // --- Images (Phase 4): route resolution + sorted stills ---
  // Direct route: a data-URL image (origin-clean by definition).
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = 240;
  srcCanvas.height = 160;
  const sctx = srcCanvas.getContext('2d');
  sctx.fillStyle = '#1c1c22';
  sctx.fillRect(0, 0, 240, 160);
  for (let i = 0; i < 12; i++) {
    sctx.fillStyle = `hsl(${i * 30} 90% 65%)`;
    sctx.fillRect(10 + i * 19, 20 + (i % 4) * 30, 12, 60);
  }
  const sameImg = document.createElement('img');
  sameImg.src = srcCanvas.toDataURL('image/png');
  sameImg.style.width = '240px';
  const sameCell = document.createElement('div');
  sameCell.className = 'cell';
  sameCell.appendChild(sameImg);
  grid.appendChild(sameCell);

  // Tiny image: must never get a job.
  const tinyImg = document.createElement('img');
  tinyImg.src = srcCanvas.toDataURL('image/png');
  tinyImg.style.width = '24px';
  tinyImg.style.height = '24px';
  grid.appendChild(tinyImg);

  check(
    'same-origin image sorted via direct route',
    await waitFor(() => {
      const j = registry.jobs.get(sameImg);
      if (!j?.mirrored || j.route !== 'direct') return false;
      const c = j.overlay.canvas;
      const d = j.ctx.getImageData((c.width / 2) | 0, (c.height / 2) | 0, 1, 1).data;
      return d[3] > 0;
    })
  );
  check('route counter: direct >= 1', registry.stats().images.direct >= 1);
  check(
    'tiny image ignored',
    await waitFor(() => !registry.jobs.has(tinyImg) && registry.jobs.has(sameImg))
  );

  // CORS route: same file served from another port = cross-origin. Needs a
  // second dev server: python3 test/serve.py 8439 (it sends ACAO like the
  // extension's DNR rule does). Skipped gracefully when it isn't running.
  let xoUp = false;
  try {
    await fetch('http://localhost:8439/source/manifest.json', { method: 'HEAD' });
    xoUp = true;
  } catch {
    line('note: :8439 not running — skipping cross-origin image route test');
  }
  if (xoUp) {
    const xoImg = document.createElement('img');
    xoImg.src = 'http://localhost:8439/source/icons/icon128.png';
    xoImg.style.width = '128px';
    const xoCell = document.createElement('div');
    xoCell.className = 'cell';
    xoCell.appendChild(xoImg);
    grid.appendChild(xoCell);
    check(
      'cross-origin image sorted via CORS route',
      await waitFor(() => {
        const j = registry.jobs.get(xoImg);
        return !!j?.mirrored && j.route === 'cors';
      }, 10000)
    );
    check('route counter: cors >= 1', registry.stats().images.cors >= 1);
  }

  // Params change re-renders stills (debounced 200 ms). threshold 0.9 bars
  // all but the brightest pixels from sorting, so the re-render provably
  // differs from the default full sort. (0.05 was used when the default was
  // 0.55; against today's default 0 both values sort everything and the
  // still is pixel-identical — masked for a while by image feedback
  // animating underneath this test.)
  {
    const j = registry.jobs.get(sameImg);
    // Guard, don't dereference: in a starved pane the image never rendered
    // and ctx is null — an unguarded read here threw OUTSIDE waitFor's
    // try and silently killed the whole run (no COMPLETE line, ever).
    if (j?.ctx) {
      const snap = j.ctx.getImageData(0, ((j.overlay.canvas.height / 2) | 0), j.overlay.canvas.width, 1).data.join();
      params.threshold = 0.9;
      registry.paramsChanged({ threshold: 0.9 });
      check(
        'param change re-renders image stills',
        await waitFor(() => {
          const now = j.ctx.getImageData(0, ((j.overlay.canvas.height / 2) | 0), j.overlay.canvas.width, 1).data.join();
          return now !== snap;
        })
      );
      params.threshold = DEFAULTS.threshold;
      registry.paramsChanged({ threshold: params.threshold });
      // Stills take the levels (round 11): red at 0 re-renders the still
      // with no red left in it, green and blue still there; back at 1, red
      // returns.
      const midRow = () => j.ctx.getImageData(0, ((j.overlay.canvas.height / 2) | 0), j.overlay.canvas.width, 1).data;
      const redGone = () => { const d = midRow(); let g = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] !== 0) return false; g += d[i + 1] + d[i + 2]; } return g > 0; };
      const redBack = () => { const d = midRow(); for (let i = 0; i < d.length; i += 4) if (d[i] > 0) return true; return false; };
      params.gainR = 0;
      registry.paramsChanged({ gainR: 0 });
      const gone = await waitFor(redGone);
      params.gainR = DEFAULTS.gainR;
      registry.paramsChanged({ gainR: params.gainR });
      check('stills take the levels: red at 0 re-renders the still with no red left (green and blue still there); back at 1, red returns', gone && (await waitFor(redBack)));
    } else {
      check('param change re-renders image stills (no render to test — starved pane)', false);
    }
  }


  check(
    'static parents patched to relative',
    activeJobs().every(
      (j) => getComputedStyle(j.video.parentElement).position === 'relative'
    )
  );

  // Raising maxVideos live should activate every visible video. (Runs
  // after the overlay-count check: suspended jobs keep their hidden
  // canvases by design, so this permanently adds two to the DOM.)
  params.maxVideos = 8;
  registry.refresh();
  check(
    'raised maxVideos activates all 6 visible',
    await waitFor(() => registry.stats().active === 6)
  );
  params.maxVideos = 4;
  registry.refresh();
  check(
    'lowered maxVideos suspends back to 4',
    await waitFor(() => registry.stats().active === 4)
  );

  // --- Shared GL context (Phase 2) ---
  const glcs = new Set(activeJobs().map((j) => j.glc));
  const glc = [...glcs][0];
  check(
    'all jobs share one WebGL2 context',
    glcs.size === 1 && !!glc && glc.gl instanceof WebGL2RenderingContext
  );
  check('GL canvas is detached from the DOM', !!glc && !glc.canvas.isConnected);
  check(
    'bundles allocated at processing resolution',
    activeJobs().every(
      (j) =>
        j.bundle &&
        j.bundle.srcW === 320 &&
        j.bundle.srcH === 180 &&
        j.bundle.w === 320 &&
        j.bundle.h === 180
    )
  );

  // --- object-fit: contain letterbox (320×180 source in 320×240 box) ---
  check(
    'object-fit contain letterbox rect (0,30 320x180)',
    await waitFor(() => {
      const fr = registry.jobs.get(videos[3])?.fitRect;
      return !!fr && fr.x === 0 && fr.y === 30 && fr.w === 320 && fr.h === 180;
    })
  );

  // --- Removal teardown + slot promotion ---
  // Guarded like the image-still check above: in a starved pane no job is
  // active, and an unguarded [0].video deref here killed the whole run.
  const victimJob = activeJobs()[0];
  if (victimJob?.overlay) {
    const victim = victimJob.video;
    const victimCanvas = victimJob.overlay.canvas;
    victim.parentElement.remove();
    check(
      'removed video torn down',
      await waitFor(() => !registry.jobs.has(victim) && !victimCanvas.isConnected)
    );
    check(
      'freed slot promoted another video',
      await waitFor(() => registry.stats().active === 4)
    );
  } else {
    check('removed video torn down (no active job — starved pane)', false);
    check('freed slot promoted another video (no active job — starved pane)', false);
  }

  // --- Orphaned overlay reattach (YouTube re-parent simulation) ---
  const healJob = activeJobs()[0];
  if (healJob?.overlay) {
    healJob.overlay.canvas.remove();
    check(
      'orphaned overlay reattached and re-mirrored by sweep',
      await waitFor(() => healJob.overlay.canvas.isConnected && healJob.mirrored)
    );
  } else {
    check('orphaned overlay reattached (no active job — starved pane)', false);
  }

  // --- Disable / enable ---
  params.enabled = false;
  registry.refresh();
  check(
    'disable suspends all and restores videos',
    await waitFor(
      () =>
        registry.stats().active === 0 &&
        registry.stats().activeImages === 0 &&
        // The right element per kind: VideoJob carries .video, ImageJob .img.
        // (j.video for an image job threw and read as a silent timeout.)
        [...registry.jobs.values()].every(
          (j) => (j.video ?? j.img).style.opacity !== '0'
        ) &&
        [...document.querySelectorAll('canvas[data-deflection]')].every(
          (c) => c.style.display === 'none'
        )
    )
  );

  params.enabled = true;
  registry.refresh();
  check(
    're-enable restores 4 mirrored jobs',
    await waitFor(
      () => registry.stats().active === 4 && activeJobs().every((j) => j.mirrored)
    )
  );

  // --- Scroll: IntersectionObserver hands the slot to the far video ---
  window.scrollTo(0, document.body.scrollHeight);
  check(
    'scrolled-into-view video activated and mirrored',
    await waitFor(() => {
      const j = registry.jobs.get(far);
      return j.active && j.mirrored;
    })
  );
  check(
    'scrolled-out videos suspended',
    await waitFor(() =>
      videos
        .filter((v) => v.isConnected)
        .every((v) => !registry.jobs.get(v).active && v.style.opacity !== '0')
    )
  );
  window.scrollTo(0, 0);

  // --- Paused video gets a one-shot sorted still (no rVFC fires) ---
  await waitFor(() => registry.stats().active === 4);
  const pausedVid = videos[2];
  params.enabled = false;
  registry.refresh();
  await waitFor(() => registry.stats().active === 0);
  pausedVid.pause();
  params.enabled = true;
  registry.refresh();
  check(
    'paused video mirrored via one-shot render',
    await waitFor(() => {
      const j = registry.jobs.get(pausedVid);
      return !!j?.active && j.mirrored;
    })
  );
  pausedVid.play();

  // --- Context loss / restore (Phase 2) ---
  const mirroredJob = () =>
    [...registry.jobs.values()].find((j) => j.active && j.mirrored);
  await waitFor(() => registry.stats().active === 4 && !!mirroredJob());
  const lossGlc = mirroredJob()?.glc;
  const loseExt = lossGlc?.gl.getExtension('WEBGL_lose_context');
  if (!loseExt) {
    check('WEBGL_lose_context available for recovery test', false);
  } else {
    loseExt.loseContext();
    check('context loss detected', await waitFor(() => lossGlc.lost, 4000));
    loseExt.restoreContext();
    check(
      'context restored, pipeline rebuilt',
      await waitFor(() => !lossGlc.lost, 4000)
    );
    const j = mirroredJob();
    if (j?.ctx) {
      const sample = () => {
        const c = j.overlay.canvas;
        const row = Math.floor(c.height / 2);
        const d = j.ctx.getImageData(0, row, c.width, 1).data;
        let s = '';
        for (let i = 0; i < d.length; i += 48) s += d[i] + ',';
        return s;
      };
      // Content must CHANGE and be NON-BLACK: a restore bug (e.g. extension
      // enables resetting with the context) renders black, which a plain
      // change-detection check would wrongly pass.
      const before = sample();
      const nonBlack = (s) => s.split(',').some((v) => Number(v) > 20);
      check(
        'frames render real content after restore (bundle realloc)',
        await waitFor(() => {
          const now = sample();
          return now !== before && nonBlack(now);
        })
      );
    } else {
      check('frames render real content after restore (no mirrored job — starved pane)', false);
    }
  }

  // --- Tainted-source recovery: cross-origin video via detached CORS mirror ---
  // A no-cors cross-origin src taints the GL upload (SecurityError); the job
  // must recover by re-fetching the same URL through a crossorigin mirror
  // (:8439 sends ACAO the way the extension's DNR rule does). Instagram
  // explore reel previews are exactly this case; clicked reels are MSE blobs.
  if (xoUp) {
    const xv = document.createElement('video');
    xv.src = 'http://localhost:8439/test/fixtures/tiny.webm'; // deliberately NO crossorigin
    xv.muted = true;
    xv.loop = true;
    xv.playsInline = true;
    const xvCell = document.createElement('div');
    xvCell.className = 'cell';
    xvCell.appendChild(xv);
    grid.appendChild(xvCell);
    await xv.play().catch(() => {});
    params.maxVideos = 8; // make room: the grid still holds 5 visible videos
    registry.refresh();
    check(
      'tainted cross-origin video recovers via CORS mirror',
      await waitFor(() => {
        const j = registry.jobs.get(xv);
        return !!j && !j.abandoned && !!j.srcMirror && j.mirrored;
      }, 10000)
    );
    check(
      'mirror-fed canvas draws real content (non-black)',
      await waitFor(() => {
        const j = registry.jobs.get(xv);
        if (!j?.mirrored) return false;
        const c = j.overlay.canvas;
        const d = j.ctx.getImageData((c.width / 2) | 0, (c.height / 2) | 0, 1, 1).data;
        return d[3] > 0 && d[0] + d[1] + d[2] > 30;
      }, 8000)
    );
    params.maxVideos = 4;
    registry.refresh();
  }

  // --- Per-medium switches (video / images): the master's gate, per kind ---
  // Asserted on job state and the page elements, not on mirroring, so a
  // starved pane (no rVFC, stills never rendered) still tests the logic:
  // the counts must drop to zero and return to exactly where they were.
  {
    const kindJobs = (kind) =>
      [...registry.jobs.values()].filter((j) => (j.kind === 'image') === (kind === 'image'));
    const shown = (j) => (j.video ?? j.img).style.opacity !== '0';
    // Last in the suite on purpose: every check line pushes the video grid
    // further down the status log, and in a short (headless, 720 px) window
    // an extra line earlier on scrolls the grid out of view and starves the
    // checks after it. Bring a live video into view first.
    videos.find((v) => v.isConnected)?.scrollIntoView({ block: 'start' });
    await waitFor(() => registry.stats().active > 0);
    const before = registry.stats();

    params.video = false;
    registry.paramsChanged({ video: false });
    check(
      'video:false suspends every video job and shows the originals',
      await waitFor(
        () =>
          registry.stats().active === 0 &&
          kindJobs('video').every((j) => !j.active && shown(j)) &&
          kindJobs('video').every((j) => !j.overlay || j.overlay.canvas.style.display === 'none')
      )
    );
    check('video:false leaves image jobs alone', registry.stats().activeImages === before.activeImages);
    params.video = true;
    registry.paramsChanged({ video: true });
    check(
      `video:true reactivates the same video jobs (${before.active})`,
      before.active > 0 && (await waitFor(() => registry.stats().active === before.active))
    );

    // The test images sit below the fold in a short window, so pin one more
    // copy into the viewport (position: fixed — no scroll, no reflow of the
    // video grid) to give the switch an active image job to act on.
    const pinImg = document.createElement('img');
    pinImg.src = sameImg.src;
    pinImg.style.cssText = 'position:fixed;left:8px;bottom:8px;width:120px;z-index:5';
    document.body.appendChild(pinImg);
    await waitFor(() => !!registry.jobs.get(pinImg)?.active);
    const sameImgJob = registry.jobs.get(pinImg);
    const beforeImg = registry.stats();
    params.images = false;
    registry.paramsChanged({ images: false });
    check(
      'images:false suspends every image job and shows the originals',
      await waitFor(
        () =>
          registry.stats().activeImages === 0 &&
          kindJobs('image').every((j) => !j.active && !j.mirrored && shown(j))
      )
    );
    check('images:false leaves video jobs alone', registry.stats().active === beforeImg.active);
    params.images = true;
    registry.paramsChanged({ images: true });
    check(
      `images:true reactivates the same image jobs (${beforeImg.activeImages})`,
      beforeImg.activeImages > 0 &&
        (await waitFor(
          () => registry.stats().activeImages === beforeImg.activeImages && !!sameImgJob?.active
        ))
    );
    pinImg.remove(); // the next scan tears its job down
    await waitFor(() => !registry.jobs.has(pinImg));
  }

  const done = document.createElement('div');
  done.id = 'done';
  done.textContent = `HARNESS COMPLETE: ${passCount} passed, ${failCount} failed`;
  done.className = failCount === 0 ? 'pass' : 'fail';
  status.appendChild(done);
}

run();
