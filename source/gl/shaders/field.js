// The flow field (John's pick from the dynamism survey, 2026-08-12): a
// per-bundle direction texture the sort pass follows instead of straight
// columns. Curl of morphing value noise — divergence-free, so streamlines
// swirl and meander rather than converging or draining. This pass stores
// the CONTINUOUS unit direction; the sort pass quantizes it to 16 integer
// offsets per pass with a dithered sector boundary (compare-exchange must
// land on exact texels to remain a permutation, but a FIXED quantization
// anchors refusal seams and material pools there instead of rounding the
// curve — the lesson of the first, 8-direction cut).
//
// Rendered at 1/4 the processing resolution once per frame (not per sort
// pass): the field is low-frequency by construction, and this keeps the
// sort's per-pass cost at two texelFetches plus an atan.
//
// uAmount blends the direction from vertical (0) toward the curl (1). At
// 0 every cell stores exact vertical, which the sort quantizes to (0,1)
// under any jitter — bit-identical to the classic grammar, harness-pinned.
export const FRAG_FIELD = `#version 300 es
precision highp float;
uniform vec2 uProcSize;
uniform float uScale;
uniform float uSpeed;
uniform float uTime;
uniform float uAmount;
uniform float uFlowSeed;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float vnoise(vec2 x) {
  vec2 i = floor(x);
  vec2 f = fract(x);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
             u.y);
}
// Two octaves scrolling against each other: the field morphs in place
// rather than translating, so streamlines re-carve instead of marching.
//
// Value noise puts one swirl per lattice cell, and both octaves used to sit
// on lattices square to the frame, so at a high flow scale the swirls stood
// in rows and columns (John, round 11: "a uniform almost tiled flow field").
// Two fixes, neither of which moves anything: each octave samples its own
// rotated domain (31° and -22°: off the frame's axes, and 53° apart, so the
// two lattices don't line up with each other either), and both read through
// a slow domain warp — static, about four and a half cells to a wave,
// displacing up to ±0.9 cell — so cell size and spacing drift across the
// frame and no row holds its phase for long. At the resting scale (2.5) the
// frame spans about half a warp wave, so the swirls keep their size and
// smoothness. The warp's slope stays well under one (WARP·WARP_F·1.5 ≈ 0.6
// per axis), so it squeezes cells but does not fold them: the curl's weak
// spots are as rare as before (round 11, measured over 16 seeds at scale
// 12). The curl's finite differences stay in the unwarped domain — still
// the curl of one scalar field, still divergence-free. The counter-scroll
// is still the only motion. Harness-pinned: "no grid at flow scale 12".
const float WARP = 1.8;     // displacement, in cells (vnoise − 0.5 → ±0.9)
const float WARP_F = 0.22;  // warp frequency, in waves per cell
const float ANG_W = 1.274;  //  73°
const float ANG_1 = 0.541;  //  31°
const float ANG_2 = -0.384; // -22°
const mat2 ROT_W = mat2(cos(ANG_W), sin(ANG_W), -sin(ANG_W), cos(ANG_W));
const mat2 ROT_1 = mat2(cos(ANG_1), sin(ANG_1), -sin(ANG_1), cos(ANG_1));
const mat2 ROT_2 = mat2(cos(ANG_2), sin(ANG_2), -sin(ANG_2), cos(ANG_2));
float n2(vec2 p, float t) {
  vec2 pw = ROT_W * p * WARP_F;
  vec2 w = p + WARP * (vec2(vnoise(pw + vec2(17.3, 4.1)), vnoise(pw + vec2(-8.7, 31.9))) - 0.5);
  return vnoise(ROT_1 * w + vec2(t, 0.0)) + 0.5 * vnoise(ROT_2 * w * 1.7 - vec2(0.0, t * 0.7));
}
void main() {
  // Five characters drawn from the element's seed (John, 2026-08-12:
  // "each element should be unique" — and not just in pattern, in motion):
  // where in the noise it lives, its phase, its morph rate, its swirl
  // size, and its handedness. One magnet per screen, no two poled alike.
  // All of it cancels at uAmount 0, which stays exact vertical.
  vec2 home = vec2(hash(vec2(uFlowSeed, 1.7)), hash(vec2(uFlowSeed, 9.2))) * 64.0;
  float phase = hash(vec2(uFlowSeed, 3.1)) * 100.0;
  float rate = 0.6 + hash(vec2(uFlowSeed, 5.4));
  float size = 0.8 + 0.45 * hash(vec2(uFlowSeed, 7.8));
  float pole = hash(vec2(uFlowSeed, 2.6)) < 0.5 ? -1.0 : 1.0;

  // Each field texel covers a 4x4 cell of the accumulator.
  vec2 uv = (gl_FragCoord.xy * 4.0 + 2.0) / uProcSize;
  vec2 q = uv * uScale * size + home;
  float t = uTime * uSpeed * 10.0 * rate + phase;
  float e = 0.35;
  float dx = n2(q + vec2(e, 0.0), t) - n2(q - vec2(e, 0.0), t);
  float dy = n2(q + vec2(0.0, e), t) - n2(q - vec2(0.0, e), t);
  vec2 curl = pole * vec2(dy, -dx);
  float len = length(curl);
  vec2 dir = len > 1e-5 ? curl / len : vec2(0.0, 1.0);
  // The epsilon keeps normalize() defined when the mix cancels exactly.
  dir = normalize(mix(vec2(0.0, 1.0), dir, uAmount) + vec2(1e-4));
  // The CONTINUOUS direction ships to the sort pass, which quantizes it
  // per pass with a dithered sector boundary — that is what lets material
  // round a curve instead of pooling at a fixed quantization seam.
  outColor = vec4((dir + 1.0) * 0.5, 0.0, 1.0);
}`;
