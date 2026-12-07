// The output fold (round 10; John: "Mirror -> Kaleidoscope") — the present
// pass's other program. A mirror and a kaleidoscope are one mechanism: N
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
// At rest (no mirrors) this program is not used at all: present() draws
// with the passthrough program exactly as before the fold existed, so the
// resting picture is bit-identical.
export const FRAG_OUTPUT = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uAspect;  // w / h
uniform float uTheta;   // the mirrors' angle, radians clockwise from up
uniform float uWedge;   // pi / N
in vec2 vUV;
out vec4 outColor;
const float TAU = 6.283185307179586;
void main() {
  vec2 uv = vec2(vUV.x, 1.0 - vUV.y);          // upright: the canvas's space
  vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
  float r = length(p);
  vec2 suv = uv;
  if (r > 1e-6) {
    float phi = atan(p.x, -p.y);
    float d = mod(phi - uTheta, TAU);          // [0, TAU): from the source ray
    if (d > uWedge) {                          // outside the source wedge
      float a = mod(d, 2.0 * uWedge);
      if (a > uWedge) a = 2.0 * uWedge - a;
      float psi = uTheta + a;
      vec2 q = r * vec2(sin(psi), -cos(psi));
      suv = q / vec2(uAspect, 1.0) + 0.5;
      suv = 1.0 - abs(mod(suv, 2.0) - 1.0);    // bounce back into the frame
    }
  }
  outColor = texture(uTex, suv);               // one sample, outside the branches
}`;
