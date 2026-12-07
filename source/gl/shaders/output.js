// The output program — the present pass's other program: what is done to
// the finished picture on the way to the canvas. First the fold, then (the
// colour column, further down) the channel split, the hue and the levels.
//
// The output fold (round 10; John: "Mirror -> Kaleidoscope"). A mirror and
// a kaleidoscope are one mechanism: N
// mirror lines through the frame's centre. One line is a mirror (two
// halves), two are a four-way, three and more a kaleidoscope of 2N wedges,
// so one handle sweeps from the first to the last.
//
// It runs AT OUTPUT, on the way to the canvas, and nowhere else: the
// accumulator is only read. The sort, the feedback loop, the motion trail in
// its alpha and the edge map never see the fold — it is a way of LOOKING at
// the finished picture, so it can be played hard without disturbing what is
// building underneath, and taking it away leaves exactly the picture that
// was there. (Folded inside the loop it would compound every frame and the
// sort would immediately break the symmetry it had just been given.)
//
// The fold, in the canvas's own space (after the V flip: x right, y down)
// and in PIXELS, so the wedges are true angles on a frame of any shape:
//
//   p = (uv − ½) · (aspect, 1)
//   φ = angle of p, clockwise on screen from up        atan(p.x, −p.y)
//   a = mod(φ − θ, 2·wedge)       wedge = π / N, θ = the mirrors' angle
//   a > wedge  →  a = 2·wedge − a                      the mirror
//   sample at radius |p|, angle θ + a
//
// The source is therefore the wedge that runs CLOCKWISE from the ray at θ.
// With one mirror at 0° that is the right half, shown also on the left; at
// 90° the bottom half, at 180° the left, at 270° the top (tier 0 pins each
// against where a mark was painted).
//
// Inside the source wedge the sample is the pixel's own uv, taken as it
// stands rather than through the polar round trip: what is kept comes
// through bit for bit, and only its reflections are resampled. The centre
// (|p| = 0, where atan has no answer) is kept the same way.
//
// Outside the frame: a folded point can land past an edge — a diagonal
// mirror on a wide frame reaches further across than the frame is tall. It
// bounces back in (a mirrored repeat, 1 − |mod(uv, 2) − 1|, computed here
// because the accumulator's sampler clamps), so the fold never shows black
// and never smears the edge texel: every output pixel is a pixel of the
// picture.
//
// The colour column (round 10; John: "the colour column", no invert; the
// levels, round 11) — three more things done on the way to the canvas, in
// this order after the fold:
//
//   THE SPLIT (uSplit): the picture's three channels pulled apart. Red is
//   read `uSplit` away from where green is read, blue the same distance the
//   other way, green where it always was — so the red image slides one way
//   and the blue the other. The offsets are added to the FOLDED position:
//   each channel is `picture(fold(uv) ± offset)`, a function of fold(uv)
//   alone, so the split lies inside the kaleidoscope and the figure stays
//   exactly as symmetric as it was (split after the fold would fringe every
//   wedge the same screen-way and break it). A displaced read that leaves
//   the frame bounces back in like a folded one: never black, never the
//   clamped edge. In the canvas's space (x right, y down) red is read at
//   suv + (−splitX, +splitY), so a positive splitX carries the red image
//   RIGHT and a positive splitY carries it UP — the stored sense is the
//   seen sense, no mirrored view (tier 0 pins both).
//
//   THE HUE (uHue): every colour turned about the grey axis of RGB, by a
//   3 × 3 matrix built on the CPU (pipeline.js hueMatrix: no trig here).
//   Grey, black and white sit ON the axis and never move; the sum R+G+B is
//   kept. At 120° and 240° the matrix is a pure channel permutation (red →
//   green → blue → red at 120), snapped to 0s and 1s on the CPU so no float
//   residue leaks: those two are exact. Between them a saturated colour can
//   leave the cube; it clamps. Applied to the assembled colour, so the
//   split's fringes turn with everything else; only the levels come after.
//
//   THE LEVELS (uGain; round 11, 2026-12-07, John: "Beside hue") — how
//   much red, green and blue reaches the screen, each 0–2, 1 = as it is.
//   A per-channel multiply, then the clamp. Applied after the hue, so each
//   fader is literally the red, green or blue you see: with the hue at
//   120, red at 0 takes away what is red ON SCREEN (the source's blue),
//   not what was red in the source. A channel at 1 is multiplied by
//   exactly 1.0 and so comes through bit for bit; at 0 it is exactly 0.
//
// Each of the four is its own uniform-flagged branch, so each keeps the
// others' guarantees: with no split and no hue the fold is exactly the
// program it was; with no mirrors and no split the hue reads the pixel's
// own uv (no resampling at all); with no split only one sample is taken.
//
// At rest (no mirrors, no split, hue 0, levels 1/1/1) this program is not
// used at all: present() draws with the passthrough program exactly as
// before any of this existed, so the resting picture is bit-identical.
export const FRAG_OUTPUT = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uFold;    // 1 while there are mirrors
uniform float uAspect;  // w / h
uniform float uTheta;   // the mirrors' angle, radians clockwise from up
uniform float uWedge;   // pi / N
uniform float uSplitOn; // 1 while the channels are split
uniform vec2 uSplit;    // red's read offset, canvas space (blue's is the opposite)
uniform float uHueOn;   // 1 while the hue is turned
uniform mat3 uHue;
uniform float uGainOn;  // 1 while any level is off 1
uniform vec3 uGain;     // red, green, blue levels, 0–2
in vec2 vUV;
out vec4 outColor;
const float TAU = 6.283185307179586;
vec2 bounce(vec2 v) { return 1.0 - abs(mod(v, 2.0) - 1.0); }
void main() {
  vec2 uv = vec2(vUV.x, 1.0 - vUV.y);          // upright: the canvas's space
  vec2 suv = uv;
  if (uFold > 0.5) {
    vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
    float r = length(p);
    if (r > 1e-6) {
      float phi = atan(p.x, -p.y);
      float d = mod(phi - uTheta, TAU);        // [0, TAU): from the source ray
      if (d > uWedge) {                        // outside the source wedge
        float a = mod(d, 2.0 * uWedge);
        if (a > uWedge) a = 2.0 * uWedge - a;
        float psi = uTheta + a;
        vec2 q = r * vec2(sin(psi), -cos(psi));
        suv = q / vec2(uAspect, 1.0) + 0.5;
        suv = bounce(suv);                     // back into the frame
      }
    }
  }
  vec4 c = texture(uTex, suv);                 // one sample, outside the per-pixel branches
  if (uSplitOn > 0.5) {                        // uniform branches from here on
    c.r = texture(uTex, bounce(suv + uSplit)).r;
    c.b = texture(uTex, bounce(suv - uSplit)).b;
  }
  if (uHueOn > 0.5) c.rgb = clamp(uHue * c.rgb, 0.0, 1.0);
  if (uGainOn > 0.5) c.rgb = clamp(c.rgb * uGain, 0.0, 1.0);  // last: the channels you see
  outColor = c;
}`;
