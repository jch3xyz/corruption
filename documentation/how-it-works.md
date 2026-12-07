# How CORRUPTION works

A technical description of the piece as built. For *what the knobs do* see
[parameters.md](parameters.md); for *status and what remains* see
[build-plan.md](build-plan.md); for per-site quirks see
[site-notes.md](site-notes.md).

The thesis in one line: **the transmission arrives perfect and the apparatus
of display bends it.** Nothing is fetched, injected, or generated — every
photon and every sample the visitor perceives derives from bytes the browser
already decoded. Both the visual and audio paths are strictly *interception
and deformation*, and both are built so that any failure returns the original
media untouched.

---

## 1. The shell

**Manifest V3 extension, no build step, no dependencies.** Vanilla ES modules
loaded from `source/` via "Load unpacked".

Content scripts can't be ES modules, so `content/bootstrap.js` is a classic
script whose only job is a dynamic `import()` of `content/main.js`. That
requires the module files to be listed in `web_accessible_resources`
(`content/*.js`, `gl/*.js`, `gl/shaders/*.js`, `audio/*.js`) — a missing entry
there is a silent no-op, not an error.

Injection is `<all_urls>`, `all_frames: true`, at `document_idle`. `main.js`
early-exits in subframes smaller than 200×150 so ad iframes are never
instrumented.

### Discovery and the job model

`content/registry.js` owns discovery. The design rule is **sweep-first**: no
site-specific selector is load-bearing anywhere in the codebase.

```
MutationObserver (100 ms debounce) ─┐
2 s interval sweep ─────────────────┼─→ scan(): querySelectorAll('video, img, audio')
'yt-navigate-finish' fast path ─────┘         │
                                              ├─→ VideoJob   ┐
IntersectionObserver → visibleArea            ├─→ ImageJob   ├─ this.jobs      (ranked by visible area)
ResizeObserver       → syncGeometry()         └─→ AudioJob   ┘  this.audioJobs (ranked by recency of playback)
'playing' (capture)  → rebalanceAudio()
```

The MutationObserver makes discovery *snappy*; the 2 s sweep makes it
*correct*, which is why observer edge cases never became site-specific
patches. The sweep also runs each job's `checkHealth()` — that's where a
dropped overlay gets re-inserted and a stalled rVFC chain gets rescheduled.

Two ranking policies, deliberately asymmetric:

- **Visual** jobs rank by on-screen area; the biggest `maxVideos` (default 12)
  visible videos activate, the rest suspend. Images activate whenever visible.
- **Audio** jobs rank by *most recently started playback*, capped at
  `audioMaxTaps` (default 8). Visibility is irrelevant — a `display:none`
  `<audio>` playing music is exactly the target.

A `<video>` therefore carries **two independent jobs**: a VideoJob in
`this.jobs` and an AudioJob in `this.audioJobs`, which can be in different
states (mirrored but not tapped, tapped but suspended, either abandoned alone).

### Parameters

`chrome.storage.local` is the single source of truth. The panel writes
(batched at ~30 Hz so knob sweeps don't flood storage); every content script
subscribes via `chrome.storage.onChanged`, filtered against a whitelist of
`DEFAULTS` keys. `main.js` mutates the live params object **in place** and then
notifies the registry, so jobs read `this.params.x` and always see current
values; `paramsChanged(changed)` exists purely for side effects (re-ranking,
still invalidation, pushing params to worklets).

Consequence worth knowing: **stored values beat code defaults.** After editing
`DEFAULTS`, press the panel's **default** preset or the old values persist
from storage. Presets (`presets`, slots A/B/C) and the double-click base
(`presetBase`) live in storage outside `DEFAULTS`; "default" is never
stored, so it always means the code as it stands.

The registry gates jobs in `rebalance()`: `enabled` off suspends every job
(and restores text); with it on, `video: false` suspends the video jobs and
`images: false` the image jobs at the same point, each reactivating on the
next rebalance once switched back. Audio and text answer to their own keys.

---

## 2. The visual side

### 2.1 One context, many jobs

Per-element WebGL contexts would hit Chrome's ~16-context cap on any feed page,
so there is **one shared WebGL2 context per page**, on a detached canvas
(`gl/context.js`). Jobs render into their own viewport region of it and copy
the result out.

WebGL2 plus `EXT_color_buffer_float` is required — the accumulator is RGBA16F
so smear can decay smoothly below 8-bit quantization. If either is missing,
`acquireGL()` latches `unavailable` and every job leaves its media alone.

Context loss is treated as a rehearsed path, not an exception: `webglcontextlost`
is `preventDefault()`ed (or the context never comes back), jobs skip GL work
while `lost`, and on restore the programs are rebuilt and every job drops its
now-invalid textures. **Extension enables reset with the context**, so
`EXT_color_buffer_float` is re-requested inside the restore handler — without
that, RGBA16F stops being color-renderable and every FBO draw fails silently to
black. The harness guards this specifically.

### 2.2 The per-job GPU bundle

```
frameTex   RGBA8    native video size      ← texSubImage2D target
accum[0]   RGBA16F  processing resolution  ┐ ping-pong pair,
accum[1]   RGBA16F  processing resolution  ┘ each with an FBO
prev       RGBA8    processing resolution  the clean previous frame (motion trail)
field      RG8      ¼ processing res       the flow field's directions
edge       R8       processing resolution  the clean frame's edge map (edges gate)
```

Allocated once via `texStorage2D` and reused every frame — **the rVFC path
performs zero GPU allocations.** Processing resolution is native, capped at
`maxRes` on the long axis and scaled further by the governor, so the first
composite doubles as the downscale.

### 2.3 The per-frame sequence

Driven by `requestVideoFrameCallback`, which fires only on newly *presented*
frames. (Paused videos therefore never tick — they get one-shot renders on
`activate`, `seeked`, and `loadeddata`.)

```
uploadFrame(bundle, source)            texSubImage2D — throws SecurityError if tainted
   │
   ├── straight sort:  runReset()      passthrough copy of the frame → accumulator
   │
   └── feedback:       runComposite()  incoming vs drifted, decayed accumulator
                       runReset()      …except at a keyframe, which clears the damage
   │
runEdgePass(bundle)                    only while edgeGate ≠ 0: Sobel on frameTex → edge
runFieldPass(bundle, …)                only while flowAmount > 0: the flow field
   │
runSortPasses(bundle, passes, threshold, streak, opts)    K compare-exchange passes, ping-ponging
   │
present(bundle, mirrors, angle,        → default framebuffer, bottom-left region, flipped;
        hue, splitX, splitY)             with mirrors, a split or a hue, through the output
   │                                     program (2.5a): fold, then split, then hue
ctx.drawImage(glc.canvas, …fitRect)    same-task copy into the overlay 2D canvas
```

The `drawImage` is valid without `preserveDrawingBuffer` precisely because it
happens in the same task as the `present` — nothing composites in between.

**Order matters and was a hard-won correction:** composite *into* the
accumulator, then sort *on* the accumulator, so sort progress genuinely
accumulates across frames rather than restarting each frame.

`present` is the only place the **output program** (2.5a: the mirrors'
fold, the channel split, the hue) acts: it reads the accumulator and writes
the canvas, so nothing above it in the sequence — the composite, the edge
map, the flow field, the sort — ever sees a folded, split or hue-turned
picture, and the next frame starts from the plain one.

The edge pass reads `frameTex` — the raw upload, which both paths leave
untouched (`runReset` copies it, `runComposite` reads it) — never the
accumulator: the edge map must describe the picture as transmitted, not
the ribbons already sorted into it. Stills (2.9) run the same sequence once
with `runReset`.

### 2.4 The composite shader (temporal feedback)

```glsl
vec4 incoming = texture(uFrame, vUV);
vec4 history;
bool none = false;                       // the transformed sample fell outside the frame
if (uXfOn > 0.5) {                       // zoom or twist off 0
  vec2 huv = uXf * (vUV - 0.5) + 0.5 + uDrift;
  none = huv.x < 0.0 || huv.x > 1.0 || huv.y < 0.0 || huv.y > 1.0;
  history = texture(uAccum, huv);
  if (none) history = vec4(0.0);
} else {
  history = texture(uAccum, vUV + uDrift);   // the resting path, untouched
}
vec3 prev     = texture(uPrev, vUV).rgb;
vec3 decayed  = history.rgb * uDecay;
vec3 kept     = max(decayed, incoming.rgb);                 // brighter (uBlend 0)
if (uBlend == 1) {
  kept = mix(incoming.rgb, decayed, uMix);                  // mix: the crossfade
} else {
  if (uBlend == 2) kept = 1.0 - (1.0 - incoming.rgb) * (1.0 - decayed);  // screen
  else if (uBlend == 3) kept = clamp(incoming.rgb + decayed, 0.0, 1.0);  // add
  if (uMix < 1.0) kept = mix(incoming.rgb, kept, uMix);
}
if (none) kept = incoming.rgb;           // no history there: the frame shows
float mask    = step(uThreshold, luma(kept));
float motion  = clamp(distance(incoming.rgb, prev) * 3.0, 0.0, 1.0);
outColor = vec4(mix(incoming.rgb, kept, mask), max(motion, history.a * 0.90));
```

Four behaviors fall out of those lines: history **moves** (sampling the
accumulator at an offset — and, since round 10, transformed — UV), **decays**
(multiplied by `uDecay` each frame), **meets the incoming frame by a blend
rule**, and **is confined** to regions clearing the luma threshold.

**The loop transform** (`feedbackZoom`, `feedbackTwist` → `uXf`, `uXfOn`;
round 10, John's "transform"). Drift is a translation per frame; `uXf`
generalises it to a similarity about the frame's centre, which is the
video-feedback tunnel and spiral: every frame the whole trail grows by
`s = 1 + zoom` and turns clockwise by `θ`, so what was laid down ten frames
ago has grown and turned ten times. The shader samples the history at the
*inverse* of that — to draw a trail that has grown, look closer to the
centre — and the matrix is built on the CPU, once per composite, in
`runComposite`:

```
uXf = (1/s) · [  cos θ      sin θ / a ]      s = 1 + zoom
              [ −a·sin θ    cos θ     ]      a = width / height
huv = uXf · (vUV − ½) + ½ + uDrift
```

The `a` terms take the turn in pixel space: UV space is square whatever the
frame's shape, so a rotation done there would shear a 16:9 picture. Tier 0
pins it on a 96 × 48 frame — a quarter turn carries a mark 16 px above
centre to 16 px right of it; turned in UV it would land 32 px out. The
senses are pinned the same way, against where a mark was painted: zoom > 0
moves it outward, twist > 0 takes a mark right of centre *down*.

Two rules keep it honest:

- **At rest it is not there.** With zoom and twist both 0, `uXfOn` is 0 and
  the shader evaluates the original `texture(uAccum, vUV + uDrift)` — the
  same expression, the clamped edge included — so the resting picture is
  bit-identical to the shader before the transform existed (checked by
  hash against the old shader when it was written; tier 0 keeps the path
  pinned to `max(history·decay, incoming)`). A uniform branch, like the
  blend's.
- **Outside the frame there is no history.** A shrinking or turning trail
  samples beyond the edge near the border. Clamping there would drag the
  border's edge texels inward as streaks; instead the sample counts as no
  history at all — the incoming frame shows, and the motion trail (alpha)
  starts from the incoming motion alone. It is applied to `kept` *after*
  the blend, because **mix at amount 1 is history alone** and zeroed
  history would paint the border black rather than show the frame.

Each pass through the loop is a bilinear resample, so a transformed trail
softens as it ages — as a drifting one always has; the sort that runs on the
accumulator afterwards re-cuts it into ribbons.

**The blend** (`feedbackBlend` → `uBlend`, `feedbackMix` → `uMix`; design
review M5) is how the decayed history meets the new frame:

| Rule | `kept` | What you see |
|---|---|---|
| brighter (0, the resting state) | `max(decayed, incoming)` | the trail only where it outshines the frame — codec-faithful, hidden over bright motion |
| mix (1) | `mix(incoming, decayed, amount)` | a straight crossfade with history, the video-feedback classic |
| screen (2) | `1 − (1 − incoming)(1 − decayed)` | the trail lightens the frame, over light material too, without clipping |
| add (3) | `clamp(incoming + decayed, 0, 1)` | the trail piles on and burns to white |

For brighter, screen and add the amount then lerps from the incoming frame
(0: every frame fresh) to the full rule (1); for mix the amount *is* the
crossfade. **Brighter-wins stays the default for the reason it was built:**
real codec corruption persists because a damaged reference frame keeps
being referenced, and the damage shows where the new picture does not
overwrite it — in the dark. That makes the trail subtle over bright moving
footage, which is exactly what the room found (M5); the other rules trade
that fidelity for a trail that shows everywhere. At brighter and amount 1
the shader evaluates the original `max()` and skips the lerp, so the
resting state is the pre-blend expression, unchanged (tier 0 checks it
against `max(decayed, incoming)` on the read-back accumulator). The branch
is `if/else` on a uniform `int` — uniform control flow, no `switch` — which
compiles under ANGLE (verified on its SwiftShader backend headless). Two edges to know: **add burns** — on still
footage at decay 0.81 any channel above ~0.19 converges to white, since
`k = i + 0.81k` saturates; **mix at 1 is history alone**, so the frame
enters only where the decayed trail falls under the barrier, and the
picture freezes, fades and snaps back (~1/3 s at decay 0.81).

The masking term is a deliberate deviation from the original proposal, and the
reason is instructive. Masking on `luma(incoming)` discards history the instant
a bright object moves off a pixel, so no smear ever outlives its source —
which defeats the entire point. Masking on `kept` lets smear persist over
newly-dark regions, decay on its own schedule, and self-clear once it falls
below threshold. The harness's trail test exists to catch a regression here.
The mask reads `kept` after the blend, so true black stays a barrier in every
rule.

Because texture *v* grows toward the video's bottom, **positive `driftY` makes
trails climb upward**. On x the same reading runs the other way: sampling
history to the *right* of each pixel pulls it left, so **positive `driftX`
carries trails leftward** (tier 0 pins both senses). The panel's drift pad
plays `driftX` mirrored so that right on the pad is right on the picture.

The alpha channel carries a **motion trail** for the sort pass's motion gate:
`|incoming − previous frame|`, amplified, decaying at ~0.90 per frame. The
reference is `uPrev` — a clean RGBA8 copy of the last frame, snapshotted into
the bundle after every composite/reset — never the accumulator, because the
accumulator holds *sorted* material and diffing against it would measure our
own damage and read the whole frame as motion. The blend never touches alpha:
the trail is the same in every rule at every amount. Alpha never reaches the screen
(the shared context is `alpha: false`), and it swaps along with its pixel, so
motion tags travel with their material.

### 2.5 The sort shader (the pixel sorting proper)

True pixel sorting is sequential and unshippable at frame rate. What runs here
is **generalized odd-even transposition with a stride** — a data-parallel
compare-exchange where every pixel decides its own output by looking at exactly
one partner.

```glsl
int s = int(uStride);
int block = p.y / s;
bool isUpper = ((block + int(uParity)) & 1) == 0;
int partnerY = isUpper ? p.y + s : p.y - s;
...
if (lSelf < uThreshold || lOther < uThreshold) { outColor = self; return; }  // barrier
if (s > 1) { /* span-midpoint threshold check keeps barriers honest */ }
outColor = (lUpper < lLower) ? other : self;                                 // symmetric swap
```

The swap is *symmetric*: both members of a pair independently compute the same
comparison and each outputs the other's value, which is what makes the pass
correct without any write coordination.

Three properties define the look:

1. **The threshold is a barrier, not a filter.** Sub-threshold pixels don't
   merely decline to sort — they refuse to be traded through, so sorting stays
   confined inside bright spans and dark material holds the image together. At
   strides > 1 the span midpoint is also checked, so a long stride can't
   teleport a pixel across a dark gap.
2. **The higher key rises toward smaller *y***, i.e. the video's top — at
   `angle` 0, the resting state (the direction turns it; below). The key is **luma** at rest — bright rises — and `sortKey`
   (*sort by*, round 8 part 2) swaps it for hue, saturation or one channel:
   `float key(vec3 c)` on `uKey`, plain if-chains on the int. Only the
   *ordering* reads the key (`lUpper < lLower` compares keys); the barrier
   tests — both members and the span midpoint — still read `luma()`, so
   amount means the same under every key and a dark but vivid pixel still
   walls the sort off under hue. The permutation argument is untouched:
   both members compute the same pair of keys and the same refusals. Key 0
   is the very same `luma()` expression, so the resting picture is
   bit-identical, and equal keys never trade.
3. **The stride ladder** is what produces ribbons rather than mush:

The pairing axis itself became a parameter with the **flow field**
(`flowAmount`, John's pick from the dynamism survey): a per-bundle ¼-res
RG8 texture, rendered once per frame, holding the curl of value noise as
a CONTINUOUS unit direction. The sort pass quantizes it to one of 16
integer offsets — axes, diagonals, knight moves — because exchanges must
land on exact texels to stay permutations, and the quantization boundary
is **dithered per pass** (a golden-ratio sweep of ±half a sector). That
dither is the difference between facets and paths: a fixed quantization
anchors refusal seams wherever the field crosses a sector edge and
material pools there; with the boundary wandering, a cell near an edge
trades along one neighbor direction on some passes and the other on the
rest, so the average motion follows the true angle and ribbons genuinely
round their curves. Both grammars survive as **`flowMode`** — **paths**
(16 dithered sectors, the default) and **facets** (8 fixed sectors, no
dither: the first cut's look, straight faceted runs pooling at anchored
seams) — kept as peers because John liked both once he saw them. One
field texture, two quantizers in the sort pass.
Pairs are blocked by the projection `floor(dot(p,v) / (s·|v|²))` — for
v=(0,1) exactly the old y/s brick — and a pair only trades when both
endpoints quantize to the same v this pass. Partner symmetry survives
because the jitter is shared: if q agrees with p's direction, q's own
blocking arithmetic points straight back at p, and every refusal
condition is computed identically by both members. The curl is
divergence-free (streamlines swirl rather than draining), and the field
morphs in place over `flowSpeed`, so the ribbon geometry itself
re-carves over time. **Each element is its own instrument**: every job
draws a flow seed (rerolled when the element's SOURCE changes — YouTube
reuses one `<video>` across navigations, so the seed keys to content,
not element) from which the field shader derives five characters —
noise-domain home, phase, morph rate, swirl size, and handedness. Feeds
become a wall of distinct instruments and every clicked video deflects
its own way; the pipeline itself stays a pure function (the seed is an
input), which is what keeps the harness byte-reproducible. At `flowAmount 0` the sort is bit-identical to the
vertical grammar — harness-pinned, along with global pixel conservation
at full flow.

**The direction** (`angle`, round 8 part 2) turns the whole sort.
`uAngle` (radians) is applied *after* the field: `fieldDir` quantizes
`atan(d.y, d.x) + uAngle`, so with flow on the entire streamline pattern
turns at any flow amount, and both members of a pair still compute the
same turned direction, so the partner check is unchanged. With flow off
every pixel shares one direction, `quantizeDir(π/2 + uAngle)`, through the
same quantizer the mode uses: **facets** has 8 fixed sectors, so the sort
turns in 45° steps; **paths** has 16 sectors under the per-pass jitter, so
the single direction dithers between neighbouring sectors from pass to pass
and the average climb follows the true angle — the paths grammar applied to
the whole frame (measured on a white square: 29° for 30, 58° for 60). One
shared `v` per pass needs no partner check: the brick pairing is symmetric
for any common `v`. At 0 with flow off `v` stays exactly (0, 1), so the
resting picture is bit-identical. The sense: the higher key seeks the
smaller projection along `v`, and texel *y* grows toward the video's
bottom, so a growing angle turns the climb clockwise on screen — 0 up, 90
right, 180 down, 270 left, pinned by the harness.

Two per-pair gates extend the grammar (John, 2026-08-12), both exactly inert
at 0 and both preserving the symmetric-swap/permutation property:

- **`temperature`** inverts the comparison verdict for a hash-chosen fraction
  of pairs each pass. The hash keys on the pair's shared identity (the upper
  member's coordinates + a per-pass seed), so both partners reach the same
  verdict and every pass remains a permutation. The sort simmers at its
  equilibrium; barriers still confine the boil to bright spans.
- **`motionGate`** requires BOTH members (and the span midpoint, at strides
  > 1) to carry a motion trail above the gate. min(), not max(), keeps the
  containment strict: a hot pixel cannot drag cold material into the churn,
  so the damage boundary IS the motion boundary. Harness-pinned: with the
  gate up, a moving band sorts while pixels outside it stay byte-identical.

One more gate came with the panel's **where** group (round 8 part 3,
John 2026-10-12: follow motion is the gate he likes; edges stacks with
it; since round 9 both rows sit in the sort group, the where group having
dissolved once it was down to two). The rule is the one every gate above keeps: a condition **both
members must meet, computed identically by both**, so a refusal is
symmetric and every pass stays a permutation. The gates stack — a pair
trades only where every gate that is up lets it — and each is exactly
inert at 0, so the resting picture is bit-identical (all harness-pinned).

- **`edgeGate`** (*edges*, −1…1) — an automatic mask from the picture's own
  outlines. A per-frame **edge map** (`edge.js`, an R8 texture at processing
  resolution) is rendered from the **clean** frame, `frameTex`, never from
  the sorted buffer — the same reason the motion trail diffs against the
  clean previous frame: measuring our own damage would light every ribbon
  up as an edge and the gate would feed on itself. Sobel on luma, normalised
  by the kernel weight (÷ 8) and amplified ×4, clamped: a hard black/white
  edge reads 1 (any step of half the luma range saturates), a gradient of
  1/32 per pixel about 0.12, flat colour 0. With g > 0 a pair trades only
  where both members (and the span midpoint) read at least g — outlines
  shred and fills hold; with g < 0 only where they read at most 1 + g — flat
  regions tear and outlines hold. The pass runs only while the gate is off
  0, and the sort samples the map only then.

The per-pass seed the temperature's draw uses is a counter shared across
calls, so a hot sort is not replayable by default; `runSortPasses` takes
`opts.seed` to start the sequence from a given value, which is how tier 0
pins determinism for jitter.


```
top = largest power of two ≤ streak
schedule = [(top,0),(top,1),(top/2,0),(top/2,1), … ,(1,0),(1,1)]   cycled
```

At `streak: 256` that's 9 levels × 2 parities = 18 passes per full ladder, and
the default 64 passes runs about 3.5 complete cycles per frame. Long strides
move pixels far, fast; the stride-1 passes settle local order. This is the
"partial bitonic" shape: locally sorted, globally streaky.

### 2.5a The output program: the fold, the split, the hue

`gl/shaders/output.js`, round 10. Three things are done to the finished
picture on the way to the canvas, in this order: the **fold** (mirrors →
kaleidoscope), the **channel split**, the **hue**. Each is its own
uniform-flagged branch; with all three at rest the program is not used.

**The fold.** A mirror and a kaleidoscope are one
mechanism — **N mirror lines through the frame's centre** — so one
parameter (`mirror`, 0–8) sweeps from a mirror (1) through a four-way (2)
into a kaleidoscope of 2N wedges, and a second (`mirrorAngle`, degrees
clockwise from up) turns the lines.

```
p = (uv − ½) · (aspect, 1)            the canvas's own space, in pixels
φ = angle of p, clockwise from up      atan(p.x, −p.y)
a = mod(φ − θ, 2·wedge)                wedge = π / N, θ = the angle
a > wedge → a = 2·wedge − a            the mirror
sample at radius |p|, angle θ + a
```

The source is the wedge that runs clockwise from the ray at θ: with one
mirror, 0° shows the right half on both sides, 90° the bottom, 180° the
left, 270° the top. Working in pixels rather than UV is what makes the
wedges true angles on a wide frame (a UV-space fold is off by more than half
the range of a pixel's value on a 2:1 test frame; tier 0 measures it).

Three decisions:

- **At output, not in the loop.** The fold lives in `present`, which only
  reads the accumulator. Folded inside the loop it would compound every
  frame, and the sort — which is not symmetric: the bright climbs one way —
  would break the symmetry it had just been handed. At output it is a way
  of *looking* at the finished picture: perfectly symmetric, playable hard
  without disturbing the sort and the trail building underneath, and gone
  without a trace when the mirrors go. Tier 0 pins that the accumulator,
  alpha included, is bit-identical with the mirrors on.
- **What is kept is not resampled.** Inside the source wedge the shader
  uses the pixel's own uv as it stands instead of taking it through the
  polar round trip, so the kept part comes through bit for bit and only
  its reflections are computed. (On the four axis angles with one or two
  mirrors the reflections measure exact as well: a reflected texel centre
  lands on a texel centre.)
- **Past the edge the fold bounces back.** A diagonal mirror on a wide
  frame reaches further across than the frame is tall. The shader brings
  such a point back in with a mirrored repeat (`1 − |mod(uv, 2) − 1|`; the
  accumulator's own sampler clamps), so the fold never shows black and
  never smears the edge texel: every output pixel is a pixel of the
  picture.

**The split** (`splitX`, `splitY`; the colour column, round 10). The
picture's channels pulled apart: red is read `uSplit` away from where green
is read, blue the same distance the other way.

```
suv   = fold(uv)                       the pixel's own uv with no mirrors
red   = picture(bounce(suv + uSplit)).r        uSplit = (−splitX, +splitY)
green = picture(suv).g
blue  = picture(bounce(suv − uSplit)).b
```

In the canvas's space (x right, y down) reading red at `(−splitX, +splitY)`
from the pixel puts the red image `+splitX` to the right and `+splitY` up —
the stored sense is the seen sense, and tier 0 pins it against a painted
mark (unlike `driftX`, nothing has to be played mirrored). Two decisions:

- **The split lies inside the fold.** The offsets are added to the
  *folded* position, so each channel is a function of `fold(uv)` alone and
  the kaleidoscope stays exactly as symmetric as it was, with the fringes
  folded into it. Split after the fold would fringe every wedge the same
  way on screen and break the figure. Tier 0: what is presented is the
  pixel-space fold of the split picture (within 1.4/255), and one mirror on
  an axis still reflects exactly.
- **Past the edge it bounces back**, with the same mirrored repeat as the
  fold: never black, never the clamped edge texel.

**The hue** (`hueShift`). Every colour turned about the grey axis
(1, 1, 1) of RGB, by a `mat3` built on the CPU (`hueMatrix` in
pipeline.js — no trig in the shader):

```
M = cos·I + (1 − cos)/3·J + sin/√3·K        J all ones, K = [0 −1 1; 1 0 −1; −1 1 0]
```

Rows and columns each sum to 1, so grey stays grey and R+G+B is kept. At
120° and 240° M is a pure channel permutation — at 120 red → green → blue →
red — and the CPU writes it as exact 0s and 1s, so those two are channel
swaps to the bit (tier 0: 0/255). This one knob is what stands in for a
colour channel mixer, which would be nine. Between the swaps a saturated
colour can leave the cube and clamps. It is applied **last**, to the
assembled colour, so the split's fringes turn with everything else; and
with no mirrors and no split it reads the pixel's own uv, so the hue alone
resamples nothing.

With no mirrors, no split and hue 0 the output program is not used at all:
`present` draws with the passthrough program, same uniforms as ever, so the
resting picture is bit-identical. With the hue on, the fold's kept wedge is
still the pixel's own uv (tier 0: the hue-turned plain picture, bit for
bit). Stills take all three through the same `present`, and a change to any
of the five keys re-renders them (`effectKeys` in the registry).

### 2.6 The overlay

The output canvas is inserted as an **immediate sibling** of the media element,
absolutely positioned against the parent (patched to `position: relative` if it
computed to `static`), `pointer-events: none`. Sibling placement means it
survives scrolling with zero per-frame work and survives fullscreen because it
lives inside the fullscreened subtree.

Geometry sync is event-driven only (ResizeObserver, `fullscreenchange`, the
sweep) — never per frame. `objectFitRect()` replicates the element's *computed*
`object-fit` and `object-position` so letterboxing lines up exactly; Blink's UA
stylesheet gives `<video>` `object-fit: contain`, which is why this is needed
even on sites that never set it.

The original element is hidden (`opacity: 0`) **only after a frame is actually
on the canvas**, and restored the moment anything goes wrong. That ordering is
the whole "never break the page" guarantee in one line.

### 2.7 Getting the pixels at all: CORS

A cross-origin texture upload taints the context and throws `SecurityError`.
The extension's declarativeNetRequest rule sets `Access-Control-Allow-Origin: *`
on **image and media responses browser-wide while the extension is enabled**,
which makes recovery possible — but only for fetches that actually perform a
CORS check.

**Images** resolve through three routes, counted in
`__deflection.registry.stats().images`:

1. `direct` — same-origin or already clean.
2. `cors` — a detached `Image` with `crossOrigin = 'anonymous'` re-fetching the
   same URL; the DNR rule supplies the header.
3. `sw` — bytes fetched in the service worker and returned as a base64 data
   URL (MV3 messaging can't transfer binary, and service workers have no
   `URL.createObjectURL`). Rare; for signed CDNs that reject `Origin`-bearing
   requests.

All three failing leaves the image untouched. The page's own `src` is **never**
mutated — that would fight site lazy-loaders.

**Videos** were the gap until recently, and the reason is a genuine asymmetry:
*a media element without a `crossorigin` attribute fetches in no-cors mode and
never consults response headers*, so the DNR rule cannot help it. The fix is the
video sibling of image route 2 — on `SecurityError`, spawn a **detached
`<video crossorigin="anonymous">` on the same URL**, which does perform a CORS
check, does see the ACAO header, and is therefore origin-clean. The pipeline
reads from that mirror; the page's element is never touched and keeps playing.
The mirror follows it loosely (src swaps, play/pause, 0.3 s drift correction) —
loose is fine, because the output is smear, not broadcast.

This is what makes Instagram explore work: clicked reels are MSE (`blob:`,
origin-clean, always worked); grid previews are direct cross-origin mp4s that
used to abandon on taint.

### 2.8 Two safety nets

**The adaptive governor** (`metrics.js`, one per video) reads
`presentedFrames` deltas from rVFC metadata — a jump of 2+ means the compositor
presented frames the pipeline never processed. After 15 consecutive dropped
callbacks it steps down a ladder: first halve the sort passes (cheapest lever),
then processing resolution ×0.75, then ×0.5. Ten clean seconds steps back up.
It never touches storage, so the panel always shows the *requested* values, not
the degraded ones.

**The black-output probe** catches DRM and broken pipelines that slip past the
`encrypted`/`mediaKeys` gate and upload as pure black while the element itself
shows content. Every 2 s an 8×8 `readPixels` samples the center of the output;
two consecutive black reads *while playback is advancing* → unmirror and show
the original. It recovers automatically, so a legitimate fade-to-black only
ever swaps between two black rectangles.

### 2.9 Images specifically

Straight-sort mode is deterministic, so a still image gets **one** render per
source/params change and immediately releases its GPU bundle. Images never
animate: image feedback and its registry-owned animation ticker were removed
2026-10-12 (John's call, design review M6 — git history keeps them). The
feedback knobs shape video only.

### 2.10 The text mode (optional, off by default)

The sorting grammar applied to language, page-wide (`text-scramble.js`).
Letters rearrange **inside their own word**; anything that isn't a letter —
space, punctuation, digit, emoji — is a barrier no glyph crosses, exactly
as sub-threshold pixels refuse to be traded through in the sort shader.
Word count, word lengths, and every mark hold position, so the page keeps
its shape and loses its sense. Nothing added, nothing lost, unreadable
anyway.

This supersedes the proposal's recommendation (swap captions between
cards; that version is complete at tag `text-swap`) by John's call. The
proposal's objection to scrambling — an unreadable interface is an
unnavigable one — is answered by a **minimum run length** rather than by
containment: only runs of at least `TEXT_MIN` (8) characters are eligible,
interface labels are short, and prose is long. It was the `textMin` slider
until 2026-10-11, when John retired it as a knob (the mode is on/off) and
his setting became the constant. Form *values* aren't text nodes at all, so
search keeps working regardless.

Hard exclusions, which are data-integrity rather than aesthetics:
`script`/`style`/`noscript` (a page's CSS is live text — scrambling it
wrecks layout rather than bending rendering), `input`/`textarea`/
contenteditable (the visitor's own words, which a site might save),
`aria-hidden` text, media fallback text, and our own overlays.

Two structural rules, both harness-guarded:

1. **Only `Text.nodeValue` is written.** Character data is not a childList
   mutation, so the registry's MutationObserver cannot see the write and
   cannot loop on it. Writing `textContent` or replacing nodes would.
2. **Records are self-invalidating.** If a site re-renders a node we hold,
   the value we wrote is gone, so the record is dropped rather than
   restored — stale text can never be written back over live content.
   This is the case that matters on YouTube, which reuses the same DOM
   nodes for the next video.

Scrambling is grapheme-aware (`Intl.Segmenter`) so combining accents travel
with their base letters, and a word is re-shuffled until it differs — a
short word that happens to shuffle into itself would otherwise read as a
skip. The walk reads no layout, so a pass costs no reflow; it rides the 2 s
sweep rather than the 100 ms scan, which both bounds its cost on busy feeds
and gives arriving text a moment of legibility before it dissolves —
the same rhythm as a video frame arriving intact and then sorting.

---

## 3. The audio side

Same philosophy, entirely different mechanism — and deliberately **not** the
pixel-sorting grammar transposed into the spectral domain. (That was the first
audio attempt; it worked and was removed for being derivative. Tag `audio-v1`.)

### 3.1 The tap, and why it's irreversible

```
                      ┌─→ dry gain ─────────────┐
<video>/<audio> ──────┤                         ├─→ destination
   (page element)     └─→ AudioWorklet → wet ───┘
```

Two facts drive the entire design:

**`createMediaElementSource()` is permanent.** Once an element is tapped, its
audio routes through the graph for the element's lifetime, a second tap throws
`InvalidStateError`, and there is no un-tap. So taps live in a `WeakMap` keyed
by element that **survives job destroy/recreate** (YouTube re-parents its
`<video>` across navigations, destroying and rebuilding the job), and "off" is
always a wet/dry gain bypass — 30 ms `setTargetAtTime` ramps, click-free.

**Taint cannot be detected after the fact.** A cross-origin element without
CORS outputs *silence* through both the wet and dry paths, unrecoverably —
and unlike the video path there is no re-fetch trick, because the tap is on the
element itself. So safety is **predicted before tapping**:

```
mediaKeys present            → 'drm'   (never tap)
srcObject (MediaStream)      → 'safe'  (origin-clean by construction)
blob: or data:               → 'safe'  (YouTube/Instagram MSE lands here)
same-origin URL              → 'safe'
crossOrigin === 'anonymous'  → 'safe'
anything else                → 'cors'  (never tap — original plays untouched)
```

Bypassing also **disconnects the worklet's input** 150 ms after the ramp, so
`process()` sees an empty input array and returns immediately. N bypassed
processors on a feed page cost essentially nothing.

The AudioContext is created with `latencyHint: 'playback'` — a bigger buffer,
more DSP headroom, worse latency, which is the correct trade for an
installation. Because a page's context may start suspended under autoplay
policy, engagement is queued behind a `whenRunning()` gate that any real user
gesture drains (and the kiosk flag `--autoplay-policy=no-user-gesture-required`
makes moot).

### 3.2 Inside the worklet: the shared shell

One processor, `'deflection-audio'`, running on 128-sample render quanta. Every
block:

```
input → finiteness sanitize (non-finite → 0)
      → DC block            y[n] = x[n] − x[n−1] + 0.9995·y[n−1]
      → mono sum (for the presence gate and the stats)
      → presence gate       open above −55 dBFS · close after 200 ms below −65 dBFS
      → BodyEngine
      → FeedbackLayer       (if enabled)
      → GrainLayer          only while audioGrain > 0: cos·finished + sin·grains (§3.2a)
      → soft clip           0.5·tanh(2x)   ≈ −6 dBFS knee
      → silence gate        exact zeros once input is absent and the engine hits the floor
```

`process()` is wrapped in a try/catch that reports the error over the port and
outputs silence for that quantum — because **an uncaught throw permanently
kills the processor**, and since taps are irreversible, a dead processor means
permanently silent media. That would violate "never break the page" in the one
way that can't be undone.

A 1 Hz stats message (input RMS, silence duration, and whether the grain
layer's memory exists) goes back to the page, where it's used to detect
unpredicted CORS silence. It reads the true input, at the head of the chain.

### 3.2a The grain layer (round 10)

John asked for granular audio — hold, cloud, stutter and pitch scatter. He
first had it enter **before the body**, and it was built there: the grains
replaced the stream as what struck the metal. On hearing it he moved it —
"grains should go after the body after all", and of the two places that
could mean, **after everything** (2026-12-07). `GrainLayer` (in `dsp.js`,
pure, so the harness drives it sample by sample) is now the last stage
before the soft clip: it keeps a 3 s circular memory of the **finished
sound** — the smear's output, the body's when the smear is off — and
replays it as Hann-windowed grains, and what goes to the clip is

```
out = cos(g·π/2·warm)·finished + sin(g·π/2)·gain(scatter)·env·Σ grains
```

The module did not change for the move (it never knew what its input was);
the worklet's wiring did, and so did what the layer means:

- **The body and the smear always run on the stream itself**, above the
  layer. They never hear the grains. At grain 1 their output is unheard
  but computed, so it is current when the knob comes down or a hold lets
  go.
- **The grains are made of what is heard** — the wash included. In front of
  the body, the long tail rang on over whatever the grains did; now a
  stutter cuts the tail and a hold freezes a slice of it.
- **Dry no longer decides anything about the grains.** They are always
  grains of the output.
- **At scatter 0, unheld, the layer is a clean delay of one grain**, so at
  grain 1 the whole sound runs one grain length late (120 ms at rest).
- **It stays before the clip**, so the clip still bounds whatever the grains
  sum to.
- **The amount is slewed** (`GRAIN_SLEW_S`, 20 ms for the whole range) — the
  one change to the module. A jump in the amount used to land on the body's
  input and be swallowed by its ring; at the output it would click. The
  layer starts at its amount (no ramp), and a knob pulled to 0 keeps it
  running until the amount in force is 0, when its output is its input
  sample for sample; only then is it reset.

It replaces nothing and it sorts nothing — which is what separates it from
the two retired audio designs (`audio-v1` sorted spectral grains, mirroring
the pixel sort; the timebase engine was a 45 s reservoir whose heads stood
in for the body). It is a layer over the finished sound, its memory is
three seconds of the piece's own output, and it is 0 at rest. At
`audioGrain` 0 the branch is never taken, the clip reads the smear's own
buffers and the memory is never allocated: the processor is bit for bit the
one it was.

- **The memory.** `Float32Array(3 s)` per channel (576 kB at 48 kHz),
  built in `process()` the first time grain is above 0 — the one allocation
  the layer ever makes on the audio thread. `filled` counts the valid
  samples behind the write head; a reset zeroes `filled`, not the memory.
- **A grain** is a voice: a read position, a speed and an age. 16 voices in
  typed arrays. It starts a whole number of samples behind the write head —
  at least `speed × length`, so it never reads past the head, and when the
  memory is recording no further back than the recorder will leave alone
  for its whole life — and `scatter` spreads the start from that nearest
  point to the far end of the memory. At speed 1 it reads the memory's own
  samples; off-speed (0.5×, 2×, 1.5×, drawn evenly for a `pitch` share of
  the grains) it interpolates linearly.
- **The schedule.** A grain every `length / overlap` samples, overlap
  `2 + 6·scatter`, jittered by ± scatter/2 of the interval. At scatter 0
  there is no jitter and no randomness at all: periodic Hann windows at
  overlap 2 sum to exactly 1, every grain reads the same latest slice, and
  the output is the input delayed by one grain length plus a sample — the
  harness finds zero error.
- **The level law.** Coherent grains (scatter 0) sum in amplitude to 1;
  grains from different moments sum in power, `overlap × mean(hann²) =
  0.375·overlap`, so above scatter 0 the gain is `1/√(0.375·overlap)`. The
  mix with the live sound is equal-power for the same reason: the grains
  are at least a grain length away from it, so the two are incoherent.
  Re-measured through the whole chain in the new place, where the layer
  sees pre-clip levels several times the stream's: grain 1 against grain 0
  stays within 1 dB across the scatter range at John's defaults and at
  dry 1.
- **`warm`** slews 0 → 1 over one grain length once the memory holds a
  grain's worth, and back down when it does not: the live sound keeps the
  share the grains have not yet taken up, so nothing dips when the layer
  starts or a hold is let go, and the live sound's gain never steps.
- **Hold** stops the recorder (once the memory has filled at least once).
  Letting go sets `filled` to 0 — the frozen material is not the recent
  past, and a grain reading across the seam where recording resumes would
  click — so the sounding grains finish on the old material while the
  live sound fades back in.
- **Meeting the gates.** With the layer up, the silence gate (§3.5) wants
  two things at the floor with the input absent: the *output*, so it never
  closes on a held texture that can be heard (a hold outlasts the wash
  beneath it), and the finished sound *beneath* the grains, so it never
  resets a body and a smear that are still ringing unheard (under a closed
  mute gate at grain 1, the output is silent while the tail rings on
  below; it is still there when the gate reopens). With the layer down,
  beneath is the output and the gate is the one it always was. When it
  does close it resets the body and the smear and, unless a hold is on,
  the grain memory too. Pause and ended are the
  graph's bypass (the worklet idles). Mute is different: the element's
  `muted` and `volume` act upstream of the tap, so the stream goes silent
  but a held texture would not. `AudioJob` reports audibility on
  `volumechange`, `AudioGraph.setGrainGate` forwards a `grainGate` message
  when it changes, and the layer's `env` fades the grains to exact zeros
  in 200 ms and back; reopening also lifts the silence gate, so the texture
  returns even over a still-quiet source. Since the grains are last, at
  grain 1 a closed gate is silence; the live share below grain 1, like the
  sound at grain 0, rings on after a mute as it always has. Lowering the
  volume without
  muting does not reach what is already held — a known limit.
- **Determinism.** A `mulberry32` generator seeded from a constant per
  processor; the positions are computed per sample from the write head as
  of that sample, so the output does not depend on the block size.

### 3.3 The body engine

**The apparatus has one permanent voice, and the transmission passes through
it.** The identity lives in the resonator, not the source — that is the answer
to the hardest problem in the piece, how eight hours of unrelated internet
audio cohere as one work.

> **Corrected 2026-08-13.** That sentence used to end "…and the browsing only
> decides how hard it is driven," and the code matched: the engine output was
> `sum(modes)` alone, so the input never appeared in the output. That made the
> source a scalar — a drive amount — and the result a resynthesis on a fixed
> 48-line basis. Meanwhile the *visual* side is a permutation whose global
> conservation the harness asserts. The audio path had no conservation law at
> all, and the audible consequence was exactly what you would predict: every
> video sounded like the same synth.
>
> Measured on the real worklet over four dissimilar probes, before the fix:
> envelope correlation with the source **0.22 average, −0.01 on speech-like
> material** — the output's loudness contour was statistically unrelated to the
> video's. Third-octave timbral contrast survived at 84%, so it was never a
> colour problem; it was a *time* problem, and source recognition is
> overwhelmingly temporal. Output energy above 2.3 kHz was 1.5%, since the bank
> stops at 2310 Hz and its 48 high-Q modes accept 54.3 Hz of the 24 kHz band —
> 0.23% of the spectrum.
>
> The engine now outputs `direct·x + bodyMix·resonant`. The bank is a
> **filter** — bandpasses in parallel with a direct path, a resonating body the
> signal goes *through* — rather than a synth the signal triggers. Everything
> below (the stretch, the resonz normalization, the caps, the damping law) is
> unchanged; only the output sum is. Harness-asserted after: envelope
> correlation with the source (measured 0.94), and `bodyMix 0` must reduce the
> whole apparatus to a wire.
>
> The cost, accepted knowingly: lattice salience falls from 25.2 to ~6.6, where
> raw unprocessed audio is 5.6. The fixed chord that unified the piece is
> mostly gone, and `audioBodyMix` is the knob that buys it back. If long
> sessions stop cohering, the fallback is a fixed transmission colour — a
> permanent EQ signature that costs no specificity because it does not depend
> on the content at all.
>
> **Where the knobs rest is a separate matter, and John's (2026-12-06).** The
> numbers above are for `direct 1`, `bodyMix 1`, smear level 0.25 — the
> defaults the rework shipped, and still the settings the harness pins for
> its conservation gate. After performing and installing the piece John made
> his gallery settings the defaults: **`audioDirect` 0, `audioBodyMix` 2,
> `audioFbReturn` 0.75, `audioFbWobble` 0.01**. At rest only the bank is
> heard — still a filter of the stream, since the drive is continuous, but
> with no direct path the source's envelope does not survive (the harness
> measures −0.01 at the resting state on its syllabic probe, without gating
> on it). `audioDirect` — *dry*, a handle in the panel since round 9 — is the
> one knob that brings the source back, and he plays it in performance.

**48 modal resonators.** Three fundamentals in just intonation
(55 / 82.5 / 137.5 Hz) × 16 partials, with a stretch:

```
f_k  = k · f₀ · √(1 + 4e-4·k²)      stretched partials — an object, not a comb
T60  = sustain · (55/f)^0.7          higher modes always die faster
amp  = 1/√k                          natural spectral tilt
```

The stretch is what makes the bank read as a struck *object* rather than a
harmonic comb. Modal resonators (not waveguides) were chosen precisely so the
stretch survives — a comb drags in its own integer harmonics and swamps it.

That last claim was tested rather than inherited (2026-08-13), because a comb
became attractive once the engine had to be a filter: allpass dispersion in the
loop is the standard stiff-string trick for inharmonic partials, so it looked
like the objection might be answerable. It is not. K = 0, 6 and 12 first-order
allpass sections moved the partials **identically** — 0.06–0.08% deviation at
partial 10, where this table gives 1.98% — because a first-order allpass only
disperses near Nyquist and does nothing across 55–1500 Hz. So a comb can only
ever be exactly harmonic — a different character (tube/pipe/spring), not this
object. Don't re-try allpass stretch on one.

Each mode is a two-pole resonator, `y[n] = a₁y[n−1] − a₂y[n−2] + g·x[n]`, with
`r = 10^(−3/(T60·fs))`, `a₁ = 2r·cos(ω)`, `a₂ = r²`.

**The stream drives the bank continuously, and that needs its own
normalization** — found by the harness, not by theory. Continuous drive
requires the constant-peak-gain **resonz** form: gain `amp·(1−r²)/2` with a
`(1 − z⁻²)` numerator, i.e. injecting `x[n] − x[n−2]`. Without those zeros, a
plain two-pole's low-frequency skirt (an impulse-normalized `g = amp`, which
suits a body that is only ever struck) lets a single sustained tone pin all 48
modes at their limits and the sum rails the clip — the harness caught exactly
that (output flat at 0.498 RMS). The zeros kill the skirt, so continuous input
excites only its *sympathetic* partials.

A per-sample amplitude cap (±0.35) is the hard backstop. It has to be
per-sample: a resonantly driven mode grows several-fold within one 128-sample
block, so a block-rate cap would let the output rail between checks — also
harness-caught.

### 3.4 The smear layer

A recirculating delay line on the body's output — a *layer*, not a mode:

```
echo  = interpolated read at 0.35 s · (1 + depth·sin(2π·0.1t))
line ← tanh(in + loopGain · echo)   the TAIL; soft-clipped write-back bounds it
out   = in + return · echo          the LEVEL, independent of the tail
loopGain = 0.5 … 0.95   from fbDecay 0.8 … 0.999
return   = loopGain · audioFbReturn  0.75 default (0.25 until 2026-12-06); 1 = the pre-2026-08-13 layer
depth    = audioFbWobble             its own knob (0–0.4) since 2026-08-12
```

**The tail and the level were one number until 2026-08-13, and that is the
second reason nothing survived this layer.** A recirculating loop at gain *g*
settles at roughly `1/(1−g)` times its input, so at 0.95 the wash sat about
**20× above the direct sound** and buried it — which is why fixing the engine
alone (§3.3) was not enough: with the old smear in front of it, speech envelope
correlation fell straight back to −0.01. Splitting them keeps the 47 s tail John
settled on and only decides how loudly it sits: at return 0.25, measured
correlation goes 0.22 → 0.89 with the tail untouched. `audioFbReturn` 1
reproduces the old layer exactly, and the harness pins both that and the
knob's direction.

**It never clears, by design.** The video accumulator needs its keyframe reset
against mud buildup; the audio loop doesn't, because its gain is capped strictly
below 1 — every echo generation decays geometrically — and the `tanh` bounds the
line absolutely. Clearing was only ever the aesthetic mirror of the video
keyframe, and continuous sounds better. The optional `audioFbClear` restores
the keyframe rhythm, in which case the clear *fades* the echo return over
`audioFbClearS` and wipes the line only once it's inaudible (a one-sample cut is
invisible in a glitching image but very audible in a wash).

The wobble depth and the clear rhythm were originally inherited from the
visual sliders (`driftY` and `resetMinS`/`resetMaxS`, exactly as the first
audio phase had them). That coupling was **detangled on John's request**
(2026-08-12): `audioFbWobble` and `audioFbClearMinS`/`audioFbClearMaxS` own
those behaviors now, and no visual parameter reaches the worklet at all —
the harness asserts this structurally. At `audioFbWobble: 0` the smear is
a static echo stack rather than a tape-warble; the default has been 0.01
since 2026-12-06, John's gallery setting — a trace of warble, since more
is hard to listen to for hours.

### 3.5 Silence in, silence out

The constraint that keeps the piece honest: **the process may never generate
sound independently.** With memory in the system (a delay line at 0.999 decay
rings for tens of seconds) that isn't automatic, so it's enforced rather than
assumed: once the presence gate closes and output peak sits below −80 dBFS for
five consecutive blocks, the processor snaps to **exact zeros** and resets both
the resonator state and the delay lines — so stale echoes can never resurface
with the next sound. The harness asserts bit-exact zeros on silent input.

The grain layer (§3.2a), last in the chain, obeys it when it is not held:
the body and the wash ring out, the grains read the last of them, and the
gate — which, with the layer up, waits for both the output and the finished
sound beneath the grains to reach the floor — resets all three together. A
**hold** is the one deliberate exception — the player has asked for a moment
to outlast its source, and now its wash too — and it is bounded on every
other side: it is made only of what the piece itself put out, pause cuts
it, mute releases it, and it is 0 at rest.

---

## 4. Invariants that hold everywhere

- **One shared expensive resource per page** (the GL context, the AudioContext);
  per-element jobs hold allocate-once buffers; the frame and audio paths perform
  zero allocations.
- **Never break the page.** Every failure path abandons to untouched original —
  visible video, audible audio. Ctrl+Shift+D restores everything instantly.
- **Predict, don't detect, for audio safety** (taint is undetectable post-tap
  and unrecoverable); **detect and recover for video** (taint throws, and a
  crossorigin mirror is available).
- **Sweep-first discovery**; no site-specific selector is load-bearing.
- **The sorting grammar is visual only.** The audio path deliberately does not
  mirror it — that mirroring was the first audio attempt's mistake.
- **Deterministic tests where possible**: pure DSP with no audio API, then
  `OfflineAudioContext` renders of the real worklet, with live taps quarantined
  behind an explicit button. Assertions are structural invariants, never golden
  files.

## 5. Reading the code

```
source/
├── content/bootstrap.js   classic script → dynamic import (content scripts can't be modules)
│   ├── main.js            boot, params flow, tiny-iframe early-exit
│   ├── registry.js        discovery, ranking, caps, sweep
│   ├── video-job.js       rVFC loop, DRM gate, CORS mirror, black probe, governor
│   ├── image-job.js       3-route CORS resolution, one-shot stills
│   ├── audio-job.js       playback-driven tap lifecycle, safety gate, bypass
│   ├── text-scramble.js   optional text mode: letters rearranged inside words, page-wide
│   ├── overlay.js         sibling canvas, object-fit replication
│   └── metrics.js         FrameGovernor
├── gl/    context.js · pipeline.js · shaders/{common,passthrough,composite,sort,field,edge,output}.js
├── audio/ graph.js · worklet.js · dsp.js · fft.js (fft.js: the audio harness's measurements)
└── panel/ panel.html · panel.js · panel.css
```

Three rejected designs are preserved as tags and should not be resurrected:
`audio-v1` (spectral/granular sorting — mirrored the pixel-sort grammar),
`audio-bakeoff` (the time-base deflection engine: a 45 s reservoir read by
lag-controlled heads, which lost the live A/B), and `text-swap` (captions
traded whole between cards — John chose scrambling over it).
