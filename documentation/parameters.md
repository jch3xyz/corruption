# Parameters

Every effect parameter, its range, and what it does. All values live in
`chrome.storage.local`; the panel writes them, every tab follows within a
frame or two.

Open the panel: click the toolbar icon, or Ctrl+Shift+P.
Kill switch: Ctrl+Shift+D toggles `enabled` without the panel.
How the panel itself works — the A/B, the medium chips, presets, sections
and their groups, typed values, tooltips — is [below](#the-panel).

**Keys and labels.** The `Param` column is the key: what storage,
presets and the code use, and what every tooltip names on its last
line. It never changes. The *panel label* is the player's word for the same
knob — synth vocabulary (wet/dry, tail, ring time), relabelled 2026-10-12
for the stranger (design review M4/M8, finding 6), and since the handles
round the same day, names for the result (amount, ribbons, trail, follow
motion, level). The table is in panel order, group by group: each effect
group holds only its handles, and the engines hold setup plus what shapes
rather than steers. **Round 9 (John's field data, 2026-12-06)** redrew the
groups: Video is sort · flow · feedback · engine, and Audio is one effect —
five handles with no group, then its engine (and since round 10 a second
effect between them, **grain**: the layer over the finished sound). **Round 10** added
**transform** between feedback and the engine: the drift pad, the
zoom · twist pad, and beneath them the mirrors; and then **colour**: the
hue and the channel split.

| Param | Panel label | Default | Range | What it does |
|---|---|---|---|---|
| **Global block (above the first divider)** | | | | |
| `enabled` | the A/B (big button) | on | on/off | Master switch — the panel's big **A/B** button (a press under 600 ms latches; a hold past 600 ms is a momentary compare that returns on release). Off restores every video/image/word untouched and ramps audio dry. The toolbar badge reads **ON** while it is on. |
| `video` | video chip | on | on/off | Video on/off (the **video** chip, 2026-10-12). Off suspends every video job exactly as `enabled: false` does — overlay dropped, the video shown as transmitted — while images, text and audio carry on. |
| `images` | images chip | on | on/off | Images on/off (the **images** chip, 2026-10-12). Off suspends every image job — the still shown as it arrived. Image look comes from the sort knobs under Video. |
| **Video · sort** | | | | |
| `threshold` | amount (shown inverted) | **0.05** | 0–1 | Luma above this is eligible for sorting (and feedback). Near-zero corrupts almost everything while true black holds as a barrier; 1 = untouched. The single most expressive knob. **Shown inverted, as amount = 1 − threshold** (the handles round, 2026-10-12): the slider, the typed value and the arrow keys all speak amount, so up is more of the picture sorted (0.95 at rest). Storage, presets and `DEFAULTS` keep `threshold` in the stored sense, unchanged. |
| `sortKey` | sort by | **luma** | luma · hue · saturation · red · green · blue | What decides which pixel climbs (round 8 part 2; John: "visually impactful", and the name is his — *sort by* over *sort mode*). **luma** = the bright rises, the classic and the resting state, bit for bit. **hue** = colours stratify into bands (red 0 → green ⅓ → blue ⅔ → back toward red; grey counts as 0). **saturation** = the vivid rises over the drab (`(max − min) / max`; black is 0). **red / green / blue** = one channel leads. **The ordering only**: the barrier stays on luma, so `threshold` (amount) means the same under every key and dark material always holds the picture together — a dark but vivid blue still walls the sort off under hue. Every key is a permutation (harness-pinned); equal keys never trade. Shapes images too. |
| `temperature` | jitter | **0** | 0–0.5 | Fraction of pair-verdicts inverted per pass. The sort simmers at its equilibrium instead of settling into it: ribbons boil at their edges and the picture never comes to rest. Applies in straight sort and feedback alike; barriers still hold (the boil stays inside bright spans). 0.5 = a pure random walk, no net sorting. |
| `edgeGate` | edges | **0** | −1…1 | Where the sort may happen, by the picture's own edges (John: an automatic mask from the video that stacks with follow motion — "sounds fun"). An **edge map** is rendered each frame from the **clean** frame, never the sorted buffer (Sobel on luma, ÷ 8 × 4, clamped: a hard black/white edge reads 1, a 1/32-per-pixel gradient ~0.12, flat colour 0). **Right of centre (g > 0)**: a pair trades only where both members — and the span midpoint — read at least g: outlines shred, fills hold. **Left of centre (g < 0)**: only where they read at most 1 + g: flat regions tear, outlines hold. **0 = everywhere**, bit-identical, and no edge pass runs. Stacks with follow motion and the barrier. A permutation at every value (harness-pinned). Shapes images too. |
| `motionGate` | follow motion | **0** | 0–1 | *Video feedback only* (its row sits in **sort** beside edges since round 9 — in feedback until round 8 part 3, then in the *where* group until that dissolved; it still reads the trail, so it still hides with feedback off). A pair may only trade when BOTH members' motion trail clears this, so damage stays strictly inside what the transmission itself is changing: action smears, stillness holds and heals. The trail decays ~1 s; each keyframe floods it hot, so a reset briefly sorts everywhere before confinement returns. 0 = sort regardless of motion. |
| **Video · flow** (round 9) | | | | |
| `angle` | direction (a knob) | **0** | 0–359°, wraps | Which way the sort climbs, in degrees **clockwise on screen from up**: **0 = up** (the classic: the higher key climbs to the top, bit for bit), **90 = right**, **180 = down**, **270 = left** (round 8 part 2). Applied *after* the flow field: added to the field's own angle before it is quantized, so with flow on the whole streamline pattern turns, at any flow amount. With flow off every pixel shares one direction through the same quantizer the flow mode uses — **facets** turns the sort in 45° steps (30 and 44 are the same picture), **paths** glides (16 sectors under the per-pass jitter, so the one direction dithers between neighbours and the average climb follows the true angle — measured 29° and 58° for 30 and 60). So `flowMode` matters with flow at 0 once the direction is off 0, and its row stays in reach then. Played on the panel's first **knob** (below); a typed value wraps rather than clamps (450 → 90, −30 → 330). Every angle is a permutation (harness-pinned). Shapes images too. |
| `flowAmount` | flow | **0.5** | 0–1 | **The resting state flows** (John's sweet spot, 2026-08-12). 0 = the classic vertical grammar, bit-identical. Up = sorting follows a slowly morphing **curl-noise flow field**: ribbons meander and curl along streamlines instead of climbing columns. Directions quantize to 16 sectors with a per-pass dithered boundary, so material rounds curves instead of pooling at fixed seams. Still a permutation — nothing added, nothing lost, harness-pinned. **Every element draws its own seed, rerolled when its content changes** (a new video in YouTube's reused player is new content): pattern, phase, morph rate, swirl size, and handedness all differ per medium — no two screens show the same corruption, and no knob controls this (it is identity, not a parameter). |
| `flowScale` | flow scale | **2.5** | 1–12 | *Flow only.* **A handle in the flow group since round 9** (John, 2026-12-06: flow scale and speed are "impactful enough to be in the main controls"), right under the flow row that gates it. Noise cells across the frame: higher = tighter, busier swirls; lower = broad sweeping currents. |
| `flowSpeed` | flow speed | **0.045** | 0–0.2 | *Flow only.* A handle in the flow group since round 9, with flow scale. How fast the field morphs (streamlines re-carve in place rather than marching). 0 = frozen geometry — flow without evolution. |
| **Video · feedback** | | | | |
| `feedbackVideo` | feedback | **on** | on/off | Temporal feedback on videos — **the resting state** (John, 2026-08-12; previously off): smear accumulates, drifts, decays, clears at slow 30–60 s keyframes. Off = straight per-frame pixel sorting. |
| `decay` | trail | **0.81** | 0.8–0.999 | *Video feedback only.* Accumulator retention per frame. Higher = smear lingers longer. |
| `feedbackBlend` | blend | **brighter** | brighter · mix · screen · add | *Video feedback only.* How the trail meets the new frame (design review M5). **brighter** = `max(history·decay, incoming)`, the codec-faithful rule and the resting state: the trail shows only where it outshines the frame, so it hides over bright moving footage. **mix** = a straight crossfade with history (blend amount *is* the crossfade; at 1 the picture freezes, fades and snaps back where the trail drops under the barrier). **screen** = the trail lightens the frame, visible over light material without clipping. **add** = the trail piles on and burns out: on still footage at trail 0.81 any channel above ~0.19 saturates to white. True black still holds as a barrier in every rule. |
| `feedbackMix` | blend amount | **1** | 0–1 | *Video feedback only.* How much of the trail survives against the new frame: for brighter, screen and add, the composite lerps from the incoming frame (0, every frame fresh) to the full rule (1); for mix it is the crossfade itself. At brighter and 1 the composite is the pre-blend shader bit for bit. |
| `keyframe` | clear buffer (a button) | **0** | a counter | *Video feedback only.* **A trigger, not a value** (round 8, John: "a clear buffer button under the feedback tab"). The row's **clear** button writes the counter up by one; every video job that sees a larger value than it last answered takes the keyframe branch on its next tick — the trail wiped to a clean frame, exactly as the random `resetMinS`/`resetMaxS` clock does, and the clock keeps running. A job starts level with the counter it is built with, so a value left in storage never fires on load. Presets never capture or load it, and *default* and a double-click leave it alone. **The feedback group's last row since round 9**: it sat first in the engine only because the feedback column was full when it came, and follow motion has since left that column; the feedback switch's tip points down to it. |
| **Video · transform** (round 10; both pads hide with feedback off, the mirrors stay) | | | | |
| `driftX` | drift (pad), x | **−0.0025** | ±0.01 | *Video feedback only; in transform since round 10.* Horizontal smear, UV units per frame. **Stored sense: positive = the trail moves left** (the composite samples history at `vUV + uDrift`; tier 0 pins it: +0.01 for 5 frames carries a mark 3.2 px left on a 64 px frame), so the resting −0.0025 drifts gently right. **Played mirrored** (round 10, `invert: true`, as amount is to `threshold`): the pad's x and its typed field show −driftX, so right on the pad is right on the picture (+0.0025 at rest). Storage, presets and `DEFAULTS` keep the stored sense. |
| `driftY` | drift (pad), y | **0.0020** | ±0.01 | *Video feedback only.* Vertical smear; **positive = upward** — the resting state climbs gently. Purely visual — the audio wobble it used to drive is now `audioFbWobble`. |
| `feedbackTwist` | zoom · twist (pad), x — *twist* | **0** | ±5 (degrees) | *Video feedback only.* Degrees per frame the trail turns about the centre, **clockwise positive**; rigid on any frame shape. With zoom, a spiral. At trail 0.81 the full 5° turns a mark about a quarter turn before it fades. Drift composes with both. |
| `feedbackZoom` | zoom · twist (pad), y — *zoom* | **0** | ±0.05 | *Video feedback only.* **The loop transform** (round 10; John's "transform"). Each frame the trail grows by `1 + zoom` about the frame's centre: **positive = it comes outward** — you dive into it, the video-feedback tunnel — **negative = it sinks toward the centre**. A fraction of its size per frame: at trail 0.81 (a life of ~20 frames) the full ±0.05 carries a mark to ~2.6× or ~0.36× its radius before it fades; at a long trail small values go far. 0 with twist 0 = the composite before the transform existed, bit for bit. |
| `mirror` | mirrors | **0** | 0–8 (whole) | **The output fold** (round 10; John: "Mirror -> Kaleidoscope"). How many mirror lines cross the frame's centre: **0 = off, 1 = a mirror, 2 = four-way, 3–8 = a kaleidoscope** of 2N wedges — one mechanism, so one slider sweeps from the first to the last. Applied **at output**, in the present pass, on the way to the canvas: the accumulator is only read, so the sort, the trail and the gates never see it, and taking it away leaves exactly the picture that was there. At 0 the present pass is the one before the fold existed, bit for bit. Not a feedback key: **shapes images too**, and stays with feedback off. |
| `mirrorAngle` | mirror angle (a knob) | **0** | 0–359°, wrapping | *Mirrors only (hidden at 0).* Turns the mirror lines, degrees **clockwise from up** like `angle`. The source is the wedge that runs clockwise from it, so with one mirror **0 shows the right half on both sides, 90 the bottom, 180 the left, 270 the top** (tier 0 pins each); in a kaleidoscope it turns the whole figure, and which slice of the picture it is cut from. Shapes images too. |
| **Video · colour** (round 10; at output, not feedback keys: they stay with feedback off and shape images too) | | | | |
| `hueShift` | hue (a knob) | **0** | 0–359°, wrapping | **The colour column** (round 10; John: "the colour column", and "forget the invert"). Every colour turned about the grey axis of RGB — a 3 × 3 rotation built on the CPU. It stands in for a channel mixer, which would be nine knobs: **at 120 red becomes green, green blue and blue red — an exact channel swap; at 240 the other way round** (tier 0: 0/255 off a permutation). **Grey, black and white never move** (they sit on the axis), and R+G+B is kept; between the swaps a saturated colour can leave the cube and clamps. Applied **last, at output**, after the mirrors and the split: the accumulator is only read. 0 = off, bit for bit. Shapes images too. |
| `splitX` | split (pad), x | **0** | ±0.05 | **The channel split** (round 10). The red image slides by (`splitX`, `splitY`) and the blue the opposite way; green stays. Fractions of the frame, as drift is. **The stored sense is the seen sense: positive = red to the right** (tier 0: +0.04 on a 100 px frame carries red 4 px right and blue 4 px left), so unlike `driftX` nothing is played mirrored. Applied at output to the picture **before the mirrors fold it** — each channel reads `fold(uv) ± offset` — so a kaleidoscope stays symmetric with the fringes inside it; a read that leaves the frame bounces back in. 0, 0 = off. Shapes images too. |
| `splitY` | split (pad), y | **0** | ±0.05 | The split's vertical half: **positive = red upward**, blue downward. |
| **Video · engine (folded)** | | | | |
| `streak` | ribbons | **256** | 1–256 | Longest compare-exchange stride (rounded down to a power of two). Directly sets how far pixels can travel per frame — the ribbon-length knob. A sort handle from the handles round (2026-10-12) until round 9, when John's field data (2026-12-06: he never plays it) filed it in the engine again. 1 = classic single-step odd-even. |
| `passes` | sort passes | **64** | 0–64 | Sort passes per frame. A full 256→1 stride ladder is 18 passes, so 64 runs ~3.5 settling cycles. |
| `maxRes` | max res | 1920 | 480–1920 | Processing resolution cap, long axis. Lower it on weak GPUs; output upscales through the overlay. |
| `maxVideos` | max videos | **12** | 1–16 | Concurrent video jobs, biggest visible first. Paused videos count too — they get a one-shot sorted still (rVFC never fires for them). Raised from 8 for grid feeds (Instagram explore) where a dozen previews are on screen at once. |
| `flowMode` | flow mode | **facets** | paths / facets | *Flow — or a direction off 0.* Two quantizers, both kept (John liked both; facets is his resting pick). **facets**: 8 fixed sectors, no dither — straight runs inside each patch, pooling at anchored seams where the field bends. **paths**: 16 sectors, boundary dithered per pass — seams wander, material rounds curves, ribbons meander. |
| `resetMinS` / `resetMaxS` | clear min s / clear max s | **30 / 60** | 1–30 / 2–60 | *Video feedback only.* Keyframe rhythm: the accumulator resets to a clean frame at a random interval in this window. Slow by default — damage accumulates for half a minute or more before clearing. |
| `textScramble` | text chip | **on** | on/off | The text mode — **on in the resting state** (the call the proposal deferred to the room; John made it 2026-08-12). Letters rearrange inside each word, page-wide; anything that isn't a letter (space, punctuation, digit, emoji) is a barrier no glyph crosses, so every word keeps its length and the page keeps its shape. Off restores every run. **An on/off effect with no knobs** (John, 2026-10-11): the former `textMin` slider is gone and the minimum run length is the constant `TEXT_MIN` = 8 in `text-scramble.js` — prose and most labels dissolve, the shortest furniture (Home, OK) survives. A `textMin` left in an older profile is ignored. |
| `audioEnabled` | audio chip | on | on/off | Audio master — the **audio** chip (its section row went 2026-10-11; chip and key are one control). Off ramps every tap to dry — the tap itself is permanent by design. |
| **Audio** (one effect: five handles under the section header, no group; round 9) | | | | |
| `audioMix` | mix | 1 | 0–1 | Wet/dry for the whole sound, in the tap graph after everything else (30 ms ramps). 0 = the internet as transmitted, 1 = all apparatus. The first of Audio's five handles: it is the first level a player reaches for. Distinct from `audioDirect` (dry, the next row), which is inside the DSP. |
| `audioDirect` | dry | **0** | 0–1 | Direct signal level *inside* the DSP: the body sums its resonant part with this (`direct·x + bodyMix·resonant`, ahead of the smear), so at any value above 0 the source itself passes through the apparatus. **0 since 2026-12-06 — John's gallery setting**: only the body is heard, rung by the source. **A played handle since round 9** (second of Audio's five; it was an engine row "kept for comparison"): in performance John brings it up so some of the original stays intelligible. 1 was the default from the 2026-08-13 rework; see the resting-state note below for what 0 measures. |
| `audioFbDecay` | tail | **0.999** | 0.8–0.999 | *Audio fb only.* The smear's **tail length** — and only that since 2026-08-13. Maps to loop gain 0.5–0.95, the visual `decay` (trail) knob's range, so it feels like the same knob. |
| `audioFbReturn` | level | **0.75** | 0–1 | *Audio fb only.* How loud the wash sits, as a **fraction of the loop gain**. Tail and level used to be one number: at loop gain 0.95 the wash settles ~1/(1−g) ≈ 20× above whatever just arrived and buries it; **1 = that old behaviour exactly.** **0.75 since 2026-12-06**: John rides it between 0.5 and 0.99, and the default is the middle of that. It was 0.25 from the 2026-08-13 rework, the measured setting at which the output follows the source (with dry 1 — envelope correlation 0.94; see the resting-state note below). |
| `audioFbWobble` | wobble | **0.01** | 0–0.4 | *Audio fb only.* Delay wobble depth — the tape-warble on the echo stack. 0 = no wobble, a static echo stack. **0.01 since 2026-12-06**, John's gallery setting: a trace that keeps the wash alive, and "any higher becomes harder to listen to continuously" — though in performance he rides it for an audible change. Until 2026-08-12 this rode the visual `driftY` slider; detangled so performing the video never bends the sound. |
| **Audio · grain** (round 10: a captioned group after the five handles; the four below `audioGrain` are hidden while it is 0) | | | | |
| `audioGrain` | grain | **0** | 0–1 | The grain layer: how much of the **finished sound** (body + smear, just before the soft clip) is grains of itself rather than the sound straight (equal-power). Slewed, 20 ms for the whole range, so a typed or restored value never clicks. **0 = the layer does not run and allocates nothing** — the sound is the round-9 sound bit for bit. See *The grain layer*, below. |
| `audioGrainSize` | size | **120** | 10–500 ms | Grain length. Short = fragments, long = whole syllables. Also the layer's delay at scatter 0 — at grain 1 the whole sound then runs one grain late — and, held at scatter 0, twice the stutter's period. |
| `audioGrainScatter` | scatter | **0.3** | 0–1 | Where grains are drawn from: 0 = the latest slice (the finished sound, one grain late; held, the stutter), 1 = anywhere in the 3 s memory (the cloud). Also sets the overlap, 2 → 8. |
| `audioGrainPitch` | pitch | **0** | 0–1 | The share of grains played off-speed, drawn evenly from an octave down (0.5×), an octave up (2×) and a fifth up (1.5×). |
| `audioGrainHold` | hold | **off** | on/off | Stops the memory recording: the grains keep playing what is held. A hold with an unfilled memory keeps listening until it fills. **Never in a preset** (a gesture, like `keyframe`). Released by the element's mute; cut by pause. |
| **Audio · engine (folded)** | | | | |
| `audioFeedback` | smear | **on** | on/off | The smear: the engine's output recirculates through a 0.35 s delay line (0.1 Hz wobble, tanh-clipped write-back), continuously — see `audioFbClear`. **Its switch is in the engine since round 9** (John never turns it off); tail, level and wobble, among the handles, still hide when it is off. |
| `audioBodyMix` | body amount | **2** | 0–2 | How loud the resonant part sits beside the direct path: the output is `direct·x + bodyMix·resonant`. **2, the top, since 2026-12-06** — John always runs it there, so the row is filed in the engine (it was 1, and a body handle, from the 2026-08-13 rework until round 9). Making the bank a filter cost lattice salience (25 → ~7 measured at 1, raw audio being 5.6); this is the knob that buys it back. |
| `audioSustain` | ring time | **12** | 2–12 | T60 at the lowest string (55 Hz), seconds. Higher modes always die faster ((55/f)^0.7) — the ring-length knob. In the engine since round 9: John leaves it at the top. |
| `audioDrive` | drive | **1.0** | 0–1 | Strike force into the resonators. Per-mode caps bound runaway, so drive shapes attack more than loudness. In the engine since round 9: John leaves it at the top. |
| `audioMaxTaps` | max sources | **8** | 1–8 | Concurrent *engaged* taps, most recently playing first — the audio sibling of `maxVideos`. Everything safe gets tapped; beyond the cap, elements play dry (idle processors cost ~nothing). Matters on feed pages with several sounding videos; each engaged tap is its own worklet. |
| `audioFbClear` | smear clear | **off** | on/off | *Audio fb only.* Whether the smear clears on its own `audioFbClearMinS`/`audioFbClearMaxS` rhythm at all (its own window since 2026-08-12 — the visual `resetMinS`/`resetMaxS` no longer reach the audio). **Off is the piece**: the loop gain (< 1) is already a natural decay, so unlike the video accumulator the smear needs no clearing — it stays continuous. |
| `audioFbClearS` | clear fade s | 1 | 0–4 | *Audio fb clear only.* When clearing is on, the keyframe fades the wash out over ~this many seconds before the line wipes, instead of cutting in one sample. **0 = the original hard cut.** The video keyframe stays a hard cut by design — one frame hides in a glitching image; a vanished wash doesn't. |
| `audioFbClearMinS` / `audioFbClearMaxS` | clear min s / clear max s | 1 / 60 | 1–30 / 2–60 | *Audio fb clear only.* The smear's own keyframe window: when clearing is on, the wash clears at a random interval in this range — the audio sibling of the visual `resetMinS`/`resetMaxS`, and no longer the same sliders. |

## The audio engine — a process done to the audio (reworked 2026-08-13)

The engine now outputs `direct·x + bodyMix·resonant`. **The source passes
through the apparatus rather than merely driving it**, which is the whole
change: until 2026-08-13 the output was `resonant` alone, a resynthesis on a
fixed 48-line basis that never contained the input. The video side is a
permutation with harness-asserted conservation; the audio side had no
conservation law at all, and that asymmetry is what made every video sound
like the same synth.

Measured before the change (four dissimilar 10 s probes, real worklet run
offline): envelope correlation with the source **0.22 average — −0.01 on
speech**, i.e. the output's loudness contour was statistically unrelated to
the video's. Third-octave timbral contrast survived at 84%, so colour was
never the problem; *time* was. Output energy above 2.3 kHz was 1.5%, because
the bank tops out at 2310 Hz and its 48 modes accept 54.3 Hz of the 24 kHz
band — 0.23%. After: envelope correlation 0.94 (harness-asserted),
91% of a bright source's energy above 2.3 kHz.

**The resting state is no longer the rework's (John, 2026-12-06).** Those
numbers are for dry 1 / body amount 1 / level 0.25, the defaults the rework
shipped. After performing and installing the piece John made his gallery
settings the defaults — **dry 0, body amount 2, level 0.75, wobble 0.01**
(ring time 12, drive 1, smear on at tail 0.999 as before): only the body is
heard, with a loud wash. In performance he brings **dry** up when the words
should come through, which is why dry is now a handle. The rework made the
knobs; where they rest is his call. The audio harness keeps the conservation
gate at the rework's settings, pinned explicitly (envelope correlation 0.94),
and *measures without gating* the same number at the resting state: **−0.01
on the syllabic probe** — the pre-rework figure, as expected with no direct
path (peak 0.081 at input 0.25; full-scale resonant drive peaks 0.494 under
the 0.5 soft clip). The source's envelope does not survive at rest; one knob
(dry) brings it back.

**The body** — 48 modal resonators, three just-intonation fundamentals
(55/82.5/137.5 Hz) × 16 stretched partials (`f_k = k·f₀·√(1+4e-4k²)`). The
stretch is what makes it read as a struck object; a comb cannot carry it —
allpass dispersion in a comb loop was measured at K = 0, 6 and 12 first-order
sections and moved the partials identically (0.06–0.08% at partial 10, where
the modal table gives 1.98%), because a first-order allpass only disperses
near Nyquist. The stream drives the body continuously, under constant-peak-gain
(resonz) normalization, so it excites only its sympathetic partials.

Identity lives in the apparatus: the tuning is fixed in source. Latency ≈ 0 —
the sound coincides with the visual event.

The losing **timebase** engine (a 45 s reservoir read by lag-controlled
heads) is preserved at tag `audio-bakeoff` with its harness checks — judged
on live browsing, removed 2026-08-11.

The feedback layer smears the engine's output continuously — its loop gain
(< 1) is a built-in decay, so unlike the video accumulator it never needs a
clear to stay clean. **Its tail and its level are now two knobs**
(`audioFbDecay` / `audioFbReturn`): one number used to set both, and at loop
gain 0.95 the wash settles ~20× over the direct sound, which erased whatever
the front end preserved. At high `audioFbDecay` the tail can still outlive
input by tens of seconds; the output gate at the floor is what keeps
silence-in/silence-out honest, and `audioFbClear` restores the keyframe
rhythm if the piece ever wants it back.

Rules the implementation lives by: safety is predicted before tapping
(same-origin / blob / data / MediaStream / `crossorigin="anonymous"` only);
taps are permanent, disable is a gain bypass; every input sample is
finiteness-checked before recursive state; the output gate snaps to exact
zeros once input is absent and the engine reaches the floor; `process()`
never throws (a dead processor is permanently silent media).

## The grain layer (round 10; John, 2026-12-06: "granular audio")

John asked for it and chose its shape: **all four of hold/freeze, cloud,
stutter and pitch scatter.** He first chose to have the grains enter before
the body, and it was built there; on hearing it he said "grains should go
after the body after all" and, asked which of two places, chose **after
everything** (2026-12-07). So the layer is the last thing before the soft
clip:

```
stream → body → smear → GRAIN → soft clip → silence gate
```

`GrainLayer` (`audio/dsp.js`, pure) keeps a 3 s memory of the **finished
sound** — the smear's output, or the body's when the smear is off — and
replays it as overlapping Hann-windowed grains; what goes to the clip is
`cos(g·π/2)·finished + sin(g·π/2)·grains`. What that means:

- **The grains are made of what is heard**, wash and all. A stutter
  stutters the finished sound; a hold freezes it; pitch scatter transposes
  it, body chord included.
- **The body and the smear run underneath, always, on the stream itself.**
  They never hear the grains. At grain 1 the live finished sound is unheard
  but still computed, so it is current the moment the knob comes down or a
  hold lets go (measured: 20 ms after the knob reaches 0 the output is,
  sample for sample, a render that never had grains).
- **The tail is the grains' material, not their neighbour.** Before the
  body, the 47 s wash rang on over whatever the grains did. Now a stutter
  or a cloud cuts into the wash itself, and a held texture holds a slice of
  it while the live wash decays beneath (at John's defaults, fourteen
  seconds after the source stops the live sound has fallen 18 dB and a held
  texture has not fallen at all).
- **Dry has nothing to do with it.** Before the body, dry decided whether
  the grains were heard raw. Now they are always grains of the output; dry
  only sets how much of the source is in that output, as it does at grain 0.
- **At scatter 0, not held, the layer is a clean delay of one grain** (bit
  exact), so at grain 1 the whole finished sound runs one grain length late:
  120 ms at rest, 10–500 ms across the size knob. Sound against picture
  moves by that much.
- The layer sits **before** the soft clip, so the clip still bounds whatever
  the grains sum to (full-scale resonant drive at every extreme: peak ≤
  0.498).

It is neither retired audio design. `audio-v1` **sorted** spectral grains
(the pixel sort's grammar, mirrored): nothing here is ordered or compared.
The timebase engine was a 45 s reservoir whose heads **replaced** the body:
this replaces nothing — a layer over the finished sound, its memory 3 s of
the piece's own output, 0 at rest, and at 0 it does not exist.

**One mechanism, four sounds.** (The layer alone, in the pure tier: these
are properties of the module, wherever it sits.)

| | how it is played | what the layer does |
|---|---|---|
| (scatter 0, not held) | — | every grain reads the latest slice; Hann at overlap 2 tiles, so the output **is** the input, one grain length late (measured: bit-exact, 5761 samples at 120 ms) |
| **cloud** | scatter up | grains start anywhere in the last 3 s; the envelope correlation with the layer's input falls from 1.00 to 0.03 on the syllabic probe while its spectrum keeps its shape |
| **freeze** | hold | the memory stops recording; six seconds after its input stops a held texture is still at −0.6 dB re that input |
| **stutter** | hold, scatter 0, a short size | the one held slice repeats at **half the grain length** (40 ms grains: periodic at 960 samples, autocorrelation 1.0000) |
| **shimmer** | pitch up | that share of the grains plays at 0.5×, 2× or 1.5×; a 440 Hz sine at pitch 1 comes out at 220, 880 and 660 Hz (28 / 35 / 37 %) and not at 440 |

**The numbers.**

- **Memory:** 3 s per channel, 576 kB at 48 kHz (1.15 MB for a stereo tap),
  allocated the first time grain rises above 0 and never before. At grain 0
  the layer does not run: 56 renders through the real `process()` hash
  identically to the worklet before the layer existed, in its first place
  and again in this one.
- **Voices:** 16, allocated once. Overlap is `2 + 6·scatter`: 2 where the
  grains all read the same slice (the least that tiles a Hann window), 8 for
  a dense cloud; spawn times jitter by ± scatter/2 of the interval.
- **Level law:** `1` at scatter 0 (coherent copies summing to exactly 1),
  `1/√(0.375·overlap)` above it (grains from different moments add in
  power; 0.375 is the mean of Hann²). On the layer alone: within ±0.11 dB
  of its input across scatter 0 / 0.5 / 1 on noise and on the syllabic
  probe; worst case pitch 1 at scatter 0, −2.1 dB (off-speed grains are not
  coherent there). **Through the whole chain in its new place** — where the
  layer sees pre-clip levels several times the stream's and is followed by
  the clip — grain 1 against grain 0, at John's defaults and at dry 1, on
  noise and the probe: within 0.5 dB at scatter 0 and 0.5, −0.96 dB at worst
  at scatter 1 (the probe at the defaults), −1.4 to −1.6 dB at pitch 1 /
  scatter 0. The mix is **equal-power**: grains are at least one grain
  length away from what they are mixed with, so the two are incoherent and a
  linear crossfade would dip 3 dB at the middle.
- **The amount is slewed**, 20 ms for the whole range (`GRAIN_SLEW_S`). In
  front of the body a jump in it was swallowed by the body's ring; at the
  output it would be a click. A layer starts *at* its amount (no ramp: the
  grains establishing is already covered), and a knob pulled to 0 keeps the
  layer running for those 20 ms, by which time its output is its input, and
  only then is it reset.
- **Whole-sample starts.** A grain begins a whole number of samples back, so
  at speed 1 it reads the memory's own samples with no interpolation.
  (Starting at a random fraction cost white noise a third of its power to
  linear interpolation — measured, −1.8 dB — before that.) Off-speed grains
  interpolate linearly.
- **Stereo:** one set of grains reads every channel at the same positions,
  so the image is the source's.
- **Deterministic:** a `mulberry32` PRNG seeded from a constant; two renders
  are bit-identical, and so is the same input in blocks of 1, 37 or 500
  samples.
- **Size** is a linear slider, 10–500 ms by 5, 120 at rest; the length is
  rounded to an even number of samples so half a grain is whole.

**Hold, silence, pause, mute.**

- *Not held*, "silence in, silence out" holds as before: the body and the
  wash ring out, the grains read the last of it, and the output falls to
  exact zeros; the gate then resets the body, the smear and the grain
  memory together.
- *Held*, the texture sustains through quiet passages — that is its point —
  and now outlasts the wash beneath it too. **The silence gate looks at two
  things once the layer is up: the output and the finished sound beneath
  the grains.** It closes only when both are at the floor. So it never
  closes on a held texture that can be heard, and it never resets a body and
  a smear that are still ringing unheard (below).
- If the gate does close under a hold (the mute gate is shut, or what was
  held is silence), the body and smear reset as always but the held memory
  is kept, and the layer is not run again until the source returns or the
  mute gate reopens.
- **A hold with nothing captured is never silent:** while the memory has not
  filled once, a hold keeps recording, then freezes.
- **Letting go starts the memory over.** The frozen material is not the
  recent past, and the seam where recording resumes would click inside any
  grain that read across it; so the grains already sounding finish their
  windows while the live sound fades back in under them, and new grains
  come from new sound.
- **Pause and ended** go through the existing bypass: the wet gain ramps to
  0 (30 ms time constant) and the worklet's input is disconnected 150 ms
  later, so it idles. A held texture is cut with everything else and is
  still there when playback resumes.
- **Mute and volume 0** act upstream of the tap, so a held texture would
  sound straight through the user's mute. `AudioJob` listens for
  `volumechange` and reports audibility; the graph forwards a `grainGate`
  message on a change; the worklet fades the grains to exact zeros in
  200 ms and holds them there, and fades them back when it reopens
  (reopening also lifts the silence gate, so the texture returns even if the
  source is still quiet). With the layer last, **at grain 1 a closed gate is
  silence 200 ms later** — the grains are all there is — where at grain 0,
  and for the live share at any grain below 1, the body and the wash ring on
  after a mute as they always have. Beneath a closed gate they are not
  reset while they ring (measured: reopened four seconds later, the grains
  of the tail are back at exactly the level they would have had). The tap,
  the body and the smear are left as they were — this is not a bypass.
- **Known limit:** lowering the element's volume *without* muting quiets
  the stream but not what is already held; the held texture keeps the level
  it was captured at until the hold is released.
- **The hold is latched and stored**, like every switch: left on, each new
  source records its first three seconds and freezes. Presets neither
  capture nor load it (`PRESET_EXCLUDED`).

**Measured where it can be:** the audio suite's grain tiers (pure DSP and
through the worklet), and its live tier in a visible tab — the knobs reach a
real tap, the memory is allocated only once grain is up, and muting the
element closes the gate. That mute and volume act upstream of the tap was
measured in the app's Chromium pane on a `MediaElementAudioSourceNode`:
muted reads exactly 0, volume 0.3 reads 0.30 of full, volume 0 reads 0.
**Not verified:** how any of it sounds — nothing here was judged by ear, in
either place; the move itself is the one judgment by ear there has been,
and it is John's — and the layer on a real page in his own Chrome.

## The text mode (`textScramble`, ON in the resting state)

The sorting grammar applied to language, page-wide. Letters rearrange
**inside their own word**; anything that isn't a letter — space,
punctuation, digit, emoji — is a barrier no glyph crosses, exactly as
sub-threshold pixels refuse to be traded through in the sort shader. Word
count, word lengths, and every mark stay where they were: the page keeps
its shape and loses its sense. Nothing added, nothing lost, unreadable
anyway.

(John's calls, 2026-08-12, superseding the proposal's recommendation: first
scrambling over swapping-between-cards — the swap version is complete at
tag `text-swap` — then the whole page over captions-only.)

Reach is one number, `TEXT_MIN` (8): only runs of at least that many
characters scramble. The proposal's worry about scrambling — an unreadable
interface is an unnavigable one — is answered by that minimum rather than
by a containment rule: interface labels are short, prose is long, and 8
sits between them. It was a panel slider (`textMin`) until 2026-10-11; John
retired it — the mode is an on/off effect — and his setting became the
constant. Search inputs survive because form *values* aren't text nodes —
the one lifeline that is free.

What never scrambles, regardless of the minimum (these are data-loss, not
aesthetics): `script`/`style` (live CSS — scrambling it wrecks layout
rather than bending rendering), `input`/`textarea`/contenteditable (the
visitor's own words, which a site might save), `aria-hidden` text, and
media fallback text.

Grapheme-aware: a combining accent travels with its base letter. Records
are per-text-node and self-invalidating — a node the site re-renders is
dropped, never restored over live content. Turning the mode off — or the
`enabled` kill switch — puts every run back.

## Image pipeline (Phase 4)

Every on-screen `<img>` ≥48 px gets a sorted still (re-rendered when the
effect params change; the panel debounces at ~200 ms). The texture source
resolves through three routes, counted in `__deflection.registry.stats().images`:

1. **direct** — same-origin or already CORS-clean (Wikipedia, YouTube
   thumbnails).
2. **cors** — a detached `crossorigin` re-fetch; works because the
   extension's declarativeNetRequest rule sets `Access-Control-Allow-Origin: *`
   on image/media responses **browser-wide while the extension is enabled**.
3. **sw** — bytes fetched by the service worker, returned as a base64 data
   URL (rare; signed CDNs that reject Origin-bearing requests).

All three fail → the image is left untouched. The page's own `<img>` src is
never mutated. Videos also carry a black-output probe: 2 consecutive black
reads (2 s apart) while playback advances → the original shows through;
recovers automatically when real content returns.

## Shader mapping

- `threshold` → `uThreshold` in the sort pass (both members of a compare
  pair — plus the span midpoint at strides > 1 — must exceed it, so dark
  pixels are barriers and sorting stays inside bright spans) and in the
  composite mask when feedback is on.
- `streak`/`passes` → the stride ladder in `runSortPasses`: two passes per
  stride level (both parities), largest power of two ≤ `streak` down to 1,
  cycled until the pass budget is spent.
- `decay` → `uDecay`, `driftX/Y` → `uDrift`. The composite keeps
  `kept = max(history * decay, incoming)` wherever `luma(kept)` clears the
  threshold — masking on the kept value (not incoming, as the proposal's
  sketch had it) is what lets smear persist past the frames that caused it
  and self-clear as it decays below threshold.
- `feedbackZoom`, `feedbackTwist` → `uXf` (a `mat2`) and `uXfOn`. The
  history is sampled at the inverse of what the trail should do:
  `huv = uXf·(vUV − ½) + ½ + uDrift`, with
  `uXf = (1/s)·[cos θ, sin θ / a; −a·sin θ, cos θ]`, `s = 1 + zoom`,
  `θ = twist` in radians, `a = width / height` — built on the CPU in
  `runComposite` (no trig in the shader; the `a` terms take the turn in
  pixel space, so it is rigid on a frame that is not square). With both at
  0 `uXfOn` is 0 and the shader takes the old `texture(uAccum, vUV +
  uDrift)` expression untouched. With the transform on, a sample that lands
  outside the frame has **no history**: the incoming frame shows there and
  the motion trail starts from the incoming motion alone (the rest path
  still clamps to the edge texel, as it always did).
- `mirror`, `mirrorAngle` → the **output program** (`gl/shaders/output.js`)
  in `present(bundle, mirrors, mirrorDeg)`: `uWedge = π / N`, `uTheta` (the
  angle in radians), `uAspect = width / height`. In the canvas's own space
  and in pixels: `p = (uv − ½)·(aspect, 1)`, `φ` = p's angle clockwise from
  up, `a = mod(φ − θ, 2·wedge)`, mirrored where `a > wedge`, sampled at
  radius `|p|`, angle `θ + a`. Inside the source wedge the pixel's own uv is
  used as it stands (what is kept comes through bit for bit; on the axis
  angles the reflections measure exact too); a fold that lands outside the
  frame bounces back in (a mirrored repeat computed in the shader — never
  black, never the clamped edge). With `mirror` 0 the fold is skipped
  (`uFold` 0).
- `splitX`, `splitY` → the same output program, `uSplitOn` and
  `uSplit = (−splitX, +splitY)`: red is read at `suv + uSplit` and blue at
  `suv − uSplit`, where `suv` is the FOLDED position (the pixel's own uv
  with no mirrors), each bounced back into the frame; green is the one
  sample at `suv`. In the canvas's space (x right, y down) that puts the
  red image +x right and +y up. Three samples while split, one otherwise.
- `hueShift` → `uHueOn` and `uHue`, a `mat3` built by `hueMatrix` in
  pipeline.js: `M = cos·I + (1 − cos)/3·J + sin/√3·K` (J all ones,
  K = [0 −1 1; 1 0 −1; −1 1 0]), written as exact 0s and 1s at 0°, 120° and
  240°. Applied last, to the assembled colour, clamped to [0, 1].
- With `mirror` 0, `hueShift` 0 and the split at (0, 0) the output program
  is not used at all: `present(bundle, mirrors, mirrorDeg, hueDeg, splitX,
  splitY)` draws with the passthrough exactly as before. Each of the three
  is its own uniform-flagged branch, so each keeps the others' guarantees.
- `feedbackBlend` → `uBlend` (0 brighter, 1 mix, 2 screen, 3 add; the
  order of `FEEDBACK_BLENDS` in params.js), `feedbackMix` → `uMix`. The
  blend replaces the `max` in `kept`; for brighter, screen and add the
  result is then lerped from incoming by `uMix`, for mix `uMix` is the
  crossfade. The mask still reads `luma(kept)`.
- `sortKey` → `uKey` (0 luma, 1 hue, 2 saturation, 3 red, 4 green, 5
  blue; the order of `SORT_BY` in params.js, unknown names read as luma).
  The shader's `key()` decides the ORDER — the higher key climbs — while
  the threshold tests (both members, the span midpoint) still read
  `luma()`. Key 0 is the very same expression as before, so the default is
  bit-identical.
- `edgeGate` → `uEdgeGate`, and **the edge pass**: while it is off 0 both
  jobs call `runEdgePass` after the reset/composite, rendering `edge.js`
  (Sobel on the clean upload `frameTex`, ÷ 8 × 4, clamped, into the
  bundle's R8 `edge` texture at processing resolution). The sort samples it
  on unit 2 as `uEdge`: g > 0 refuses unless both members (and the
  midpoint) read ≥ g, g < 0 unless they read ≤ 1 + g.
- `angle` → `uAngle`, in radians (the jobs convert: `angleRadians` in
  params.js). With flow on it is added to the field's angle in
  `fieldDir`, before `quantizeDir`; with flow off and `uAngle` ≠ 0 the one
  shared direction is `quantizeDir(π/2 + uAngle)` — facets' 8 fixed
  sectors or paths' 16 jittered ones. At 0 with flow off `v` stays exactly
  (0, 1). The higher key seeks the smaller projection along `v` and texel
  *y* grows toward the video's bottom, so a growing angle turns the climb
  clockwise on screen: 0 up, 90 right, 180 down, 270 left.

## Adaptive governor (metrics.js)

Per-video. When rVFC reports dropped frames for ~15 consecutive callbacks,
it steps down: first halves `passes` (floor 2), then processing resolution
×0.75, then ×0.5. After 10 s clean it steps back up. You'll see softer
resolution before you ever see judder. It never touches storage — the panel
always shows your requested values.

## The panel

Rebuilt 2026-08-20 for performing rather than for reading source; the global
block redesigned 2026-10-12 for the stranger (design review M1, M2, M3, M7).
Two sections under a global block — Video in five groups (sort · flow ·
feedback · transform · engine; transform since round 10) and Audio as one
effect with its engine (round 9, John's field data 2026-12-06; before it, regrouped 2026-10-12 into effect / effect /
engine, M4/M8, with a *where* group from round 8 part 3) — and the whole
thing explains itself on hover.

**The global block** is everything above the first divider, in order:

- **Title line.** CORRUPTION, one plain sentence saying what it does, and
  the two shortcuts. The shortcut line reads the real bindings from
  `chrome.commands.getAll()` (so a rebind at chrome://extensions/shortcuts
  shows), falling back to the manifest's suggested keys.
- **The A/B** — one large button bound to `enabled`. Yellow *ON — bending
  the page* or dark *OFF — page untouched*. **Any press shorter than 600 ms
  latches** (`LATCH_MS`), however slow and deliberate the click. **A press
  held past 600 ms is a momentary compare**: the face reads *holding … let
  go to return*, and release (or pointer-leave, or cancel) puts the piece
  back exactly where the press began, so a stranger can hold to see the
  page untouched and let go to return. The flip itself shows under the
  finger at 250 ms, so a compare is seen before the latch window closes; a
  release before 600 ms keeps it. Space/Enter latch. Loading a preset or *default* while the piece is OFF puts
  *switch ON to see it* on the face for ~1.5 s, since the load landed but
  nothing shows.
- **The four medium chips** — video · images · text · audio. The pill
  switches the medium (`video`, `images`, `textScramble`, `audioEnabled`);
  the caption above it (underlined on hover) jumps to the section that
  shapes it, and the header it lands on flashes. **images** lands on the
  **sort** caption under Video — the only knobs that shape a still — and
  the help strip says *images are shaped by SORT*. **The chips are the only
  face of all four keys** (2026-10-11): text has no knobs, so its caption is
  a plain label and there is no Text section, and audio's master row went
  the same way. Chips dim while the A/B is off, because it governs
  all four; a chip still switches then, and the strip says *switch ON to
  see it*.
- **Presets** (below), under a small muted *PRESETS* caption.

The sort knobs genuinely belong to video *and* images — one shader, two
callers — and John's call (2026-08-20) is that they live under **Video**,
with the tooltips saying so, rather than being duplicated or given a
section of their own. Images are one-shot sorted stills with no knobs of
their own (image feedback and its animation ticker were removed
2026-10-12, John); the feedback knobs shape video only.
So: if a knob shapes images at all, it is under Video. Each section header
is a jump target (`#section-video`, `#section-audio`).

**Groups: the handles, then the engine** (2026-10-12, design review M4/M8;
redrawn in round 9). The effect you can see or hear comes first and the
setup folds away. Since the **handles round** (John, 2026-10-12) an effect
group holds only its handles — controls named for what they do — and
whatever shapes rather than steers is filed in the engine. **Round 9 (John's
field data after performing and installing the piece, 2026-12-06)** redrew
the groups around what he actually plays:

- **Video** — **sort** (amount, sort by, jitter, then the two gates: edges,
  which shapes images too, and follow motion, which reads the feedback trail
  and so still hides with feedback off; each gate a condition both pixels
  must meet, and they stack), **flow** (direction — the knob — then flow,
  flow scale and flow speed; scale and speed hide at flow 0, directly under
  the row that brings them back), **feedback** (its own switch, then trail,
  blend and blend amount, and **clear buffer**, a button that wipes the
  trail now), **transform** (round 10: the picture's geometry — the
  **drift** pad, moved here from feedback, and the **zoom · twist** pad,
  which move the trail each frame and are feedback keys, so they hide with
  feedback off; then **mirrors** and **mirror angle**, the output fold,
  which are not: they stay with feedback off and for images alone, so the
  group stays with them, and the angle hides while mirrors is 0, gate
  `mirrors`), **colour** (round 10: the finished picture's colour, at
  output like the mirrors — **hue**, a knob, and the **split** pad; not
  feedback keys and with no gate of their own, so the whole column stays
  with feedback off and for images alone, and hides only with both mediums
  off), **engine** (ribbons; sort passes, max res, max
  videos; flow mode, shown while flow is above 0 or the direction is off 0;
  the clear rhythm: clear min s, clear max s). What moved, and why: flow
  scale and flow speed came up from the engine (John: "impactful enough to
  be in the main controls"); ribbons went down (he never plays it); the
  *where* group dissolved into sort once span and the soft barrier were cut
  — two rows do not earn a column; clear buffer came home to feedback, where
  John first asked for it, now that the column has room.
- **Audio** — **one effect, five handles, no group caption**: mix (the
  whole-sound wet/dry), **dry** (the source let through the process — up
  from the engine: John plays it in performance and rests it at 0), tail,
  level, wobble. John: with the body always at full and the smear always on
  "it basically feels like there's only one audio effect". The rows sit
  directly under the Audio header (`group` is absent in the control table).
  The **engine** holds the smear's own switch, body amount, ring time, drive
  (all three always at the top in his use), max sources, smear clear, clear
  fade s and clear min/max s. The `audio` master is the chip above.
  **Round 10 added a second audio effect, grain** — a captioned group after
  the five handles (which stay caption-less: they are the main effect, and
  the header is their caption): grain · size · scatter · pitch · hold. The
  last four hide while grain is 0, so at rest the group is its caption and
  one row.
- **Text** has no section: it is the chip and nothing else.

The trade-off, stated (Nielsen 8 against 6): the smear's switch now sits in
the fold while the rows it gates (tail, level, wobble) are handles, so a
player who switches smear off loses three handles to a switch they can no
longer see. Accepted because the switch is never used off in practice, the
engine is one click away, and the row count in view is what the round was
for.

In the mixer the effect columns fit their eight lane cells: sort 7 (the
Video header, the caption, five rows), flow 5, feedback 6 (caption, switch,
trail, blend, blend amount, clear buffer), transform 6 (caption, two
pads of two cells each, mirrors — 7 with mirror angle, while there are
mirrors), colour 4 (caption, the hue's knob, the split pad's two cells) and
Audio 7 (its header takes two cells for the
status line, then the five handles) and grain 2 (its caption and the grain
row — 6 with grain up: size, scatter, pitch and hold beneath). The Video engine is 7 rows, one column when
unfolded; the Audio engine is 9 (6 with smear clear off, as at rest), so
with smear clear on it spills two rows into a second column. **Seven effect
columns are in view with no sideways scroll from 1852 px up (measured: the
lane needs 1552 px and gets the frame's width less 300) — 1920 of the
tested widths; at 1728, 1512, 1440 and 1280 the lane scrolls sideways**
(below; four fitted 1280 in round 9, five fitted 1440 with transform, six
1634 with colour, and grain is the seventh).

Both **engine** groups start folded behind a disclosure (`engine ▸`; click
for `engine ▾`). The folded rows still exist — presets and storage
reach them exactly as before; they are only out of sight. The open state is
remembered per section in the storage key `engineOpen` (`{video, audio}`),
panel furniture outside `DEFAULTS` like `tooltips`.

**Three control forms beyond the slider, all driven by the control table**
(the handles round, 2026-10-12; the knob, round 8 part 2):

- **amount** — an inverted view. `threshold` ran against "more" (lower
  sorted more), so its def carries `invert: true` and the row is played
  upside down: the pure helpers `toView` / `fromView` in `defs.js` map
  `max + min − v` (for 0–1, amount = 1 − threshold), and the slider, the
  typed value cell and the arrow keys all speak the view — turned up is
  more amount. Presets, storage and `DEFAULTS` keep `threshold` in the stored sense; the tip's key line
  still reads `key: threshold`. Threshold carried *more* / *less* captions
  at its ends until John removed them (confusing for anyone who knows what
  a threshold is); the question that left open — show it as an amount —
  is answered by this view.
- **the drift pad** — one 2-D surface for `driftX` and `driftY`. A def
  names its pad (`pad: 'drift'`) and `PADS.drift` names the x and y keys;
  the panel builds one row where the first key sits. Push the point and
  the trail slides that way, faster the further out; the cross marks
  (0, 0), **up on the pad is up on the picture**, and right is right. The
  x axis is played mirrored: a positive stored `driftX` carries the trail
  left, so `driftX` carries `invert: true` and the pad's x, its typed
  field and its arrows speak the view, −driftX (the dot rests right of
  centre, where the resting trail goes); y is `driftY` as stored, since a
  positive `driftY` already climbs. Drag it, or focus it
  and nudge with the arrow keys (shift ×10, each arrow on its own axis);
  two small typed fields (x above y) take exact values; double-click the
  name or the pad to restore both.
  Each key keeps its def, storage, preset slot and tip. In the column it
  is a 72 px square; in the mixer it spans two lane rows (56 px, a 50 px
  square), the two cells its two rows used to take. Since round 10 it
  heads the **transform** group.
- **the zoom · twist pad** (round 10) — the second pad, `PADS.spin`:
  **x = `feedbackTwist`** (right = the trail turns clockwise), **y =
  `feedbackZoom`** (up = it grows outward, you dive in; down = it sinks to
  the centre); the cross is neither, a corner is a spiral. One drag plays
  both, each on its own range — which is why it is a pad: John plays by
  mouse. Two optional `PADS` keys serve it: `caps` names the two typed
  fields (**z** and **t**; "x" and "y" would not say which is which) and
  `fields` orders them (zoom above twist, the label's order). Everything
  else is the drift pad's: arrows nudge (shift ×10), double-click the name
  or the pad restores both to 0. In the mixer a pad row's label takes a
  66 px column and may run to two lines (*zoom ·* / *twist*) — the row is
  two cells tall — which is what fits the square and the fields into a
  204 px column.
- **the split pad** (round 10) — the third pad, `PADS.split`, in the
  colour group: **x = `splitX`, y = `splitY`**. Push the point and the red
  image goes that way, the blue the other, green stays; at the cross the
  three sit together. **Neither axis is played mirrored**: the output
  shader was written so the stored sense is the seen sense (+x right, +y
  up), and tier 0 pins it — `driftX` remains the only inverted pad axis.
  Plain x and y fields; arrows, typing and double-click as the other pads.
- **the knob** (`type: 'knob'`) — one value as a rotary; first `angle`,
  *direction*, because an angle is a direction to point rather than an
  amount to push, and since round 10 the two other angles: `mirrorAngle`
  (*mirror angle*) and `hueShift` (*hue*, an angle on the colour wheel). The knob cell is a dial: a ring, a small tick at
  0 (the top) and a pointer at the value, turning clockwise (0 up, 90
  right — the way the sort climbs). **Drag up to turn it clockwise**, down
  to turn it back: 1° per 2 px, shift ×0.25 for fine. Focused, the arrows
  turn it ±1 (shift ±10); the typed value cell takes degrees; double-click
  the name or the dial to restore it. A def with `wrap: true` comes round
  instead of stopping — past 359 to 0, below 0 to 359, a typed 450 to 90
  (the row flashes, as a clamp does) — through `settle` in `defs.js`
  (`quantize` everywhere else). Like the pad, the state lives in a hidden
  range input, so presets, the gates and the storage subscriber treat it exactly as a slider. 40 px in
  the column, 24 px in a mixer row.

**Trigger rows** (round 8). A def with `type: 'trigger'` is a button that
fires rather than a value that is set — so far one, `keyframe`, *clear
buffer*. The knob cell is a **clear** button and the value cell stays
empty; the key stores a counter, a click writes it up by one (from the
stored value, so two panels never collide) and flashes the row, and the
content side acts once per increase. A trigger is excluded from presets
(`PRESET_EXCLUDED`), a double-click does nothing (its hint says so: there
is nothing to put back), and it hides with its gate like any row.

**Audio status line.** One muted line under the Audio header says what the
tab you are looking at is putting through the body: *3 sources through the
body*, *2 sources on this page, none reaching the body* (paused, past the
cap, or out of the browser's reach), *nothing on this page to tap*, or
*audio off* / *piece off*. Every content-script frame posts its
`registry.stats().audio` counts (`taps`, `engaged`) to the service worker
on change and every ~2 s while it has taps (message type
`deflection:stats`, op `put`); the worker sums them per tab; the panel asks
for the active tab of the last-focused normal window on open and every 2 s
(op `get`) and takes pushes between asks (op `push`). Outside the extension
— the dev preview, the panel harness — there is no runtime and the line
stays empty. Nothing about it can touch the page: every call is guarded and
a failure only stops the reporter.

**Gated rows hide, they do not grey** (John, 2026-10-11: a control that
waits on another switch should not be visible until that switch is on).
Feedback off hides every feedback knob beneath the *feedback* switch, which
stays as the group's header — clear buffer, the group's last row, and
follow motion over in sort included — and the clear timings in the engine
with them; flow at 0 hides flow scale and flow speed directly under the
flow row, and flow mode in the engine (a demoted row can be hidden twice, by
the fold and by its gate); smear off hides tail, level and wobble among
Audio's handles and smear clear in the engine, though the *smear* switch
itself now sits in the engine (round 9; the trade-off is stated above);
clear off hides the clear timings.
When a whole medium is off the section keeps its header and shows one
italic line instead of its groups — *off — switch video or images on
above*, *off — switch audio on above* — so the stranger is told where the
knobs went. Each hidden row records its reason in `data-gate` (`feedback`,
`flow`, `smear`, `clear`, `video`, `video or images`, `audio`;
the outermost switch wins) and is disabled, so neither mouse nor keyboard
reaches it. Trade-off, made on purpose: recognition (you cannot see that
feedback *has* knobs until it is on) for minimalism and a surface that
unfolds like a patch — the switch is the header of what it reveals, the
same gesture as the engine folds.

**Typing values.** Every numeric row's readout is an editable field. Type a
number and the knob follows as you type; press Enter (or click away) and the
text settles at the parameter's own precision. Values outside the range
**clamp to the limit** rather than being rejected, and off-grid values snap
to the parameter's step, so the field, the knob and storage can never
disagree. ↑/↓ step by one increment, shift+↑/↓ by ten; Escape abandons the
edit. A field that has your caret in it is never reformatted mid-keystroke,
but a value arriving from elsewhere — a preset load, the other panel
window — does update it.

**Presets.** Every move is already kept (storage persists across restarts);
presets are snapshots to jump between. Under a small *PRESETS* caption the
row is **default · A · B · C · save…** (*default* was labelled *original*
until round 3; a stored `presetBase` of `"original"` still reads as
default):

- **default** puts every parameter back to the `DEFAULTS` compiled into
  `params.js`. Nothing in the UI can redefine it, so the way back to the
  shipped piece always exists.
- **A · B · C** are slots. Clicking one **loads** it; an empty slot is
  dashed and only says "empty".
- **save…** is deliberately secondary and two clicks: it puts the row in a
  visible save mode (an empty slot reads *save → B*, a filled one *replace
  A*; a Cancel appears), the next slot click writes the current settings
  there, flashes "saved to A", **marks that slot as the base**, and the row
  returns to load mode. Escape or a click anywhere else cancels, and the
  save button flashes "cancelled" so the exit is seen. This is the fix for
  the room slip (meaning to restore, pressing save).
- **Every load and every default restore** flashes ("loaded" /
  "restored") and offers **undo** for ten seconds, which puts back exactly
  the settings — and the base — from before.
- **Saving over a filled slot** offers the same ten-second **undo**, which
  puts the slot's previous contents back (the knobs are left as they are).
- Presets never capture or load the A/B (`enabled`): loading a look while
  comparing must not switch the page back on. Nor the clear-buffer counter
  (`keyframe`): it is an event, not part of a look, and loading a preset
  must never fire it or wind it back.

Storage: one key `presets` (`{A, B, C}`, each a values object or null) and
`presetBase`, both outside `DEFAULTS`, so no content script sees them. The
old single snapshot (`userDefaults`, from the "set defaults" button) is
migrated on panel boot: if slot A is empty it moves into A, A becomes the
base, and `userDefaults` is removed.

**One parameter at a time.** Double-click a row's name (or anywhere on the
row but its slider and value field) to put just that parameter back to the
**base preset** — the last one loaded or saved (default, or a slot;
stored as `presetBase`). The base is marked with a small yellow dot before
its name — a mark, not a pressed look, so nothing in the row reads as
selected — and its tooltip says so. The row flashes to confirm. Double-clicking inside a value
field selects the text instead, as it should, and two quick clicks on a
slider thumb are a nudge, never a reset. A typed value that had to clamp
flashes its row the same way, so the clamp is visible.

**Tooltips.** Everything in the panel — the title line, the A/B, the chips,
the presets caption, every row, value field, section header, group caption
and button — carries hover copy explaining what it is and what it does. The
copy appears in a **bubble beside the hovered control** (2026-10-11,
replacing the help strip under the column and the help column at the
strip's right edge, which John found took real estate and stayed even with
tooltips off): **nothing shows at rest**, so the panel's whole height is
controls. The bubble sits above the control when there is room, else
below, is clamped inside the panel, is at most 340 px wide, and ignores
the pointer so appearing beside the hovered row cannot steal the hover. A
click can also put a one-line message in it for a moment, anchored to what
was clicked (*switch ON to see it*, *images are shaped by SORT*). A
parameter's tip leads with what you will see or hear, then the precise
sentence, then the gesture hint, and ends with its storage key in muted
type (`key: audioFbReturn`) so the panel and this sheet stay
cross-referenced. The harness renders every tip into the bubble and checks
it fits a 340 × 150 budget — the most that can stand beside a row in the
shortest home. The `tooltips` switch at the bottom turns the layer off
entirely; it defaults on and the setting persists (storage key `tooltips`,
outside `DEFAULTS`). The aim John set is a panel so plain the bubbles are
never needed; they are the fallback, not the furniture.

**Outside the panel.** The toolbar icon carries a yellow **ON** badge while
`enabled` is on and none when off, and its hover title names the piece and
the shortcuts (the service worker updates both on every change). There is
no in-page mark; that is John's call.

The panel has its own harness: `test/harness/panel.html`.

### Where the panel lives (`panelHome`; the strip by default, John 2026-12-06)

Design review M9: the room found a separate window odd, and a synth-literate
player expects a horizontal strip under the picture, like a mixer. Three
homes were built behind one stored preference; John played them and chose
the strip (2026-10-11). Testing the strip on YouTube he then asked for a
detached window that answers to its own shape, and once both were built
he made the window the default (2026-10-12): it opens apart from the
page, the column when tall and the mixer when dragged wide. After
performing and installing the piece **he made the strip the default
again** (2026-12-06: "overall best placement"); the two problems that had
kept it opt-in are gone — the per-site MIDI request went with MIDI
(round 9) and the frame error was fixed by the boot guard (round 8). The
window stays one choice away under *panel lives in*. `panelHome` is
a **panel preference, not a parameter**: it lives outside `DEFAULTS` beside
`tooltips`, so no content script's param filter sees it, and the harness's
"every stored key has a row" check excludes it. Its row is **panel lives
in**, in the prefs line. **A change applies the next time the panel opens**;
the panel you are using never moves out from under you.

| value | home | how it opens |
|---|---|---|
| `window` | its own popup window, **responsive by shape**: 400 × 720 the first time (the column), the mixer once dragged wide; it reopens at the size and place it was last left | toolbar icon, Ctrl+Shift+P; a second open focuses the window already open |
| `strip` (the default) | a strip along the bottom of every page: a **40 px rail** at rest, a **240 px mixer** unfolded | always present; a click anywhere on the rail that is not a control, the `CORRUPTION ▴` tab above its right end, the ▴/▾ button, Ctrl+Shift+P and the toolbar icon unfold and fold it |
| `side` | Chrome's side panel, docked in the browser window (Chrome 114+); always narrow, so always the column | toolbar icon (Chrome opens it itself), Ctrl+Shift+P |

All three run the same `panel.html`, `panel.js` and `panel.css`; there is
one source of truth for every control, tip and gesture. The default lives
in three places that must agree — `PANEL_HOME.default` in `defs.js`,
`DEFAULT_HOME` in the service worker and the `panelHome` default
`initStrip` reads — and the panel harness checks that they do; an unknown
stored value reads as the window everywhere.

**The layout follows the shape** (2026-10-12). The panel has three layouts —
the **column** (sections stacked in a narrow scroll), the **mixer** (the
global block as a cluster at the left, the sections as columns in a lane)
and the **rail** (one transport line) — and picks one from the space it is
given, in every home. Inside the strip's iframe (`?layout=strip`, `HOSTED`
in `panel.js`) it is always the mixer, or the rail when the frame is under
60 px tall (`RAIL`, `max-height: 60px`). Everywhere else it is the mixer
when the page is at least 900 px wide and at least 2:1 (`MIXER`,
`(min-width: 900px) and (min-aspect-ratio: 2/1)`), else the column. So the
side panel is the column; the window at 400 × 720 is the column; a window
dragged to 900 px wide and 2:1 is the mixer; the strip's frame is the mixer,
or the rail at 40 px. `paintLayout()` sets `data-layout='mixer'` on the root
or clears it, and moves each engine's `engine ▸` disclosure onto its
section's title line (mixer) or back to the head of its group (column); it
runs after the build and on every change, so a window dragged across the
line re-lays itself live, both ways. The layout value was `strip` until this
change; it is `mixer` now (`:root[data-layout='mixer']`) — the strip is a
home, the mixer is a layout. Only the hosted panel has the fold button and
talks to the strip (`toggle`, `ready`).

- **The strip.** `source/content/strip.js`, top frame only, independent of
  `enabled`. A `<deflection-strip>` element on `<html>` with its geometry
  set inline `!important` and a closed shadow root, so page CSS cannot move
  it or reach inside. It hosts `panel.html?layout=strip` in an iframe that
  is always there while the tab is visible, at one of two heights:
  - **The rail (40 px), the transport line.** One row: the title, the A/B
    (30 px tall with 13 px state; click latches, hold compares), the four
    medium chips (28 px pills), the presets (~26 px buttons), and the fold
    button ▴ (26 × 26) at the right end, 16 px apart. The rail was 28 px
    until John found it, and its targets, too small (2026-10-12); these are
    targets a stranger can hit. **A click anywhere on the rail that is not
    a control unfolds it** — the title and the gaps included; a chip, the
    A/B, a preset or ▴ does only its own job, and while the preset row is in
    save mode a click elsewhere only cancels the save. Above the rail's
    right end stands the **`CORRUPTION ▴` tab** (▾ while open), back from
    before the rail because it helped the strip stand out from the page: a
    click toggles, it never takes focus, it hides with the rest in
    fullscreen. No hover help on the rail (the bubble is suppressed and the
    title is plain). The transport line is what John chose over a
    fold-to-tab (the key gesture would have been two clicks away) and over
    always-open (it would always cover the player's controls). The rail
    covers the bottom 40 px of the viewport, fixed footers included (a
    document that scrolls is lifted clear at its end — *the lift*, below);
    there is deliberately **no hover-to-unfold**, because the rail sits where a
    player's scrubber often is and the pointer crosses it constantly.
    Trade-offs: the bigger rail covers 12 px more of the page (minimalism)
    for targets a stranger can hit (user control, error prevention);
    click-anywhere is the flexible path, with the tab and ▴ kept as the
    explicit affordances (recognition over recall).
  - **The mixer (240 px).** The panel's mixer layout: the global block as a
    260 px cluster at the left (title, A/B, chips, presets and the prefs
    line, which wraps inside the cluster). Then the sections as columns in a lane — **sort ·
    flow · feedback · transform · colour · audio · grain, all seven in view
    with no sideways scroll from 1852 px up (1920 of the tested widths);
    at 1728, 1512, 1440 and 1280 the lane scrolls sideways** (round 10:
    transform took a column, then colour, then grain. Round 9's four fitted
    1280, five fitted 1440 and six 1634; John's ask — video and audio
    controls at hand without horizontal scrolling — now holds from 1852,
    which his own ~2000 px screen clears and a laptop does not; with
    feedback off the transform column keeps only its mirrors and the
    colour column stays whole). The Audio column
    has no caption: its header and status line take the first two cells and
    the five handles fall beneath. The grain column to its right is headed
    by its own caption on the first cell, like the Video columns. The lane is eight rows of 28 px:
    12 px type, a 6 px slider track with a 16 px thumb, 58 px value fields
    (so *-0.0025* fits). **The columns spread with the width** (John,
    2026-10-12: the mixer left most of a wide screen empty):
    `grid-auto-columns: minmax(204px, 340px)` (204 again since round 10,
    as in round 8: five columns fit 1440 at 204 — cluster 260 + 5 × 204 +
    the gaps + the fold button's 40; round 9's four fitted 1280 at 220).
    At 1280 every column sits at the 204 minimum and the lane scrolls. The slider pays for the narrow end, the label
    and value cells keeping their 98 and 58 — and selects show a clipped face
    with the value spelled out beside them. Each lane row is a size
    container: in a column under 250 px (around 1280) selects drop to
    11 px. A section
    header starts a column, its first group's caption sits beneath it, and
    every later group starts a fresh column. A folded engine costs no
    column: its `engine ▸` disclosure sits on the section's title line;
    unfolded, its rows take a column of their own under an *ENGINE* caption
    (the lane scrolls sideways only then). Gated rows hide here too, so a
    column closes up to its switch. The fold button ▾ sits in the top-right
    corner.
  The panel reads which it is from its own height (the `max-height: 60px`
  media query), so no state travels down; the fold button, a click on the
  rail and the tab all end in the strip resizing (the panel posts `toggle`
  up). The fold state is `stripOpen` (written by the strip, followed by
  every tab). The iframe is out of the page's tab order (`tabindex="-1"`)
  and nothing in the housing ever takes focus; it is dropped while the tab
  is hidden, so only the visible tab runs a panel. The strip hides while
  anything is fullscreen (hidden, not removed: leaving fullscreen brings
  it back as it was, with no reboot of the panel inside). If the panel inside does not report that it booted within
  8 s, the strip removes itself and the page is as it was; the toolbar and
  shortcut then open the window instead.
- **The window.** `openWindow()` in the service worker. The first time it
  opens 400 × 720, the column; the panel inside follows the window's shape
  as above, so the player sizes and places it — tall for the column, wide
  for the mixer. **It remembers its bounds**: `panelBounds`
  `{width, height, left, top}` in chrome.storage.local (panel furniture
  outside `DEFAULTS`, like `tooltips`; in the panel harness's `PANEL_ONLY`
  list, so the parameter checks leave it alone), written 400 ms after a
  move or resize settles and only while the window is in its normal state
  (maximised, minimised and fullscreen are not shapes to come back to). A
  value that is not four integers with width ≥ 320 and height ≥ 200 is
  ignored, and a remembered position Chrome refuses (a screen since
  unplugged) falls back to 400 × 720, so a bad value never costs the panel.
  An MV3 worker sleeps after ~30 s idle; it keeps `panelWindowId` in
  `chrome.storage.session` as well, so after it wakes a drag is still
  recognised as the panel's and a second open focuses the window instead
  of making another. The window on a second screen is the performer's home
  (as in the lecture performance), out of reach of a page's fullscreen.
- **Side panel.** Uses the manifest's `side_panel.default_path` and the
  `sidePanel` permission. With `side` chosen the service worker sets
  `openPanelOnActionClick`, so the toolbar click is Chrome's own; the
  shortcut calls `chrome.sidePanel.open()` inside the key's gesture. It is
  always the column. Below 380 px wide the panel tightens its gutters and
  lets the shortcuts line and the preset row wrap (the harness checks 320,
  360 and 420 px for overflow and for every tip fitting the bubble).
- **Fallbacks.** Every side-panel and strip call is guarded. A Chrome without
  `chrome.sidePanel`, a page with no content script (chrome:// pages, the Web
  Store), or a strip that failed all fall through to the window.

**Verified** (headless Chrome, `node test/headless.mjs panel strip text`,
2026-10-12: panel 299/299, strip 52/52, text 35/35): the prefs row, its
three options and its storage; the mixer at 240 px tall and 1280, 1440,
1512, 1728 and 1920 wide (since round 10: seven effect columns — sort · flow ·
feedback · transform · colour · audio · grain — in view with no sideways
scroll at 1920, all seven laid out at 1280, 1440, 1512 and 1728 with the
lane scrolling to the last; the grain column its caption and one row at
rest, its caption and five rows with grain up; each its own
column, rows fitting, the flow column its caption and four rows, the
transform column its caption and two pads of two cells each with every
part inside its row, then mirrors and — with mirrors up — the angle knob,
seven cells of eight and the lane no wider, the colour column its caption,
the hue's knob and the split pad between transform and Audio, the Audio column its header and five rows with no
caption, clear buffer ending the feedback column, the sort column never
narrower as the width grows, wider at 1920 than at 1280 and at its 340 px
cap on a 3000 px frame, the cluster in
view, and **no descendant of the cluster crossing the lane's left edge** —
the guard the *panel lives in* / *flow scale* overlap escaped, because the
old check measured only the four containers, whose own boxes never crossed;
with the old prefs rules put back it fails at every width), and at 1280 the
engine disclosure on the title line, an unfolded engine adding a captioned
column, gates closing a column up, and the bubble beside a row inside the
frame;
the rail at 40 px tall and the same five widths (one aligned line, every
target there and at least 26 px tall, nothing spilling out, the fold button
26 × 26 at the right, sections and prefs hidden, no bubble, the A/B
latching), and at 1280 the click-anywhere relay (the background and the
title toggle once; a chip pill and a chip name do not; a save-mode cancel
does not; the fold button toggles once); the layout by shape in a frame
with no `?layout` (1000 × 320 is the mixer with the disclosure in the Video
header, 700 × 700 the column with it in its group, the same frame resized
each way flips both, and the disclosure still folds and unfolds after); the
side-panel widths 320–420 px; the strip's housing on a mock page with
hostile CSS (`test/harness/strip.html`: the rail's geometry, isolation, the
tab — named, riding the rail's top edge folded and open, taking the pointer
there, never taking focus, a click folding and a second unfolding —, a
click on the panel's background unfolding and a chip pill not, unfold by
the panel's button, fold by keyboard and message, focus kept, fullscreen,
browser-tab visibility at both heights, the failure path leaving the page
untouched; and the lift — a flow document's last line above the rail and
above the mixer, scroll-into-view above it, shells / fixed footers / short
pages / a `height: 100%` root untouched, the lift following content that
grows and shrinks, off in fullscreen, and the root's `style` attribute back
byte for byte on every way out, including a page that rewrites it
meanwhile).

**Not verified without a real Chrome** (the extension cannot load in
headless Playwright, and nothing headless runs the service worker): the
window's remembered bounds (drag it wide and it is the mixer; close and
reopen and it comes back in the same place and shape; a second icon click
after a minute idle focuses it rather than opening another); that
`sidePanel.open()` from the shortcut is accepted as a gesture, including
when the shortcut is what woke the service worker (the code falls back to
the window if it is refused); whether a second toolbar click closes the
side panel; that Chrome's command takes Ctrl+Shift+P before a page that
binds it; a site with a strict Content Security Policy, which could refuse
the extension's iframe (untested; the 8 s failure path should then open the
window — github.com is the checklist case); how the rail and the mixer sit
over real players' controls and fixed footers at John's width.

**The lift (round 9; John, 2026-12-06: "would be nice if the entire page
was lifted by the panel instead of the panel covering the page").** A
measured answer, not a full one. The bottom of a page is defined by three
things — where `position: fixed` hangs, what `100vh` measures, where the
scrollport ends — and all three come from the viewport, which a content
script cannot resize. `test/harness/lift.html` runs every in-page candidate
against nine synthetic layouts (`test/fixtures/lift/`) at both strip
heights and prints the matrix: a transform or containment on `<html>` lifts
fixed footers and makes fixed headers scroll away; moving the scroll into
`<body>` lifts shells and zeroes `window.scrollY` (every window scroll
listener goes quiet); shrinking `<html>` lifts only shells built on the
`height: 100%` chain and cannot be shown harmless for the ones that also
size children from the viewport; unguarded root padding makes app shells
scrollable that were not. What is harmless everywhere it applies is what
shipped (`createLift` in `strip.js`, always on, no setting):

- **Where the document itself scrolls** (the root is the scroller and
  already overflows), `<html>` gets `padding-bottom` the height of the strip
  (40 px at rest, 240 unfolded, on top of any padding the page has) so the
  **end of the page scrolls clear of it**, and `scroll-padding-bottom`, so
  anchors, focus and `scrollIntoView` land above it (a page's own scroll
  padding is left alone). On such a page that is all a shorter viewport
  would change, apart from bottom-fixed and bottom-sticky bars.
- **Verified by its effect**: the document must grow by exactly the strip's
  height, or the two declarations are taken back at once — a root pinned at
  `height: 100%` whose content overflows it takes the padding without
  growing, and stays covered.
- **Not lifted, and not touched**: app shells that fill the viewport
  (`100vh`/`100dvh` or the `100%` chain), fixed footers, bottom-sticky
  bars, pages shorter than the viewport. The strip covers them as before.
- It follows the page (a `ResizeObserver` on the root and body, and window
  resize): content that grows past the viewport gains it, content that
  shrinks back gives it up. It is taken back in fullscreen, on destroy and
  on the failure path.
- **Restore**: the two declarations go out through the CSSOM, each only
  while it is still ours (a value the page has written since is the
  page's); where nobody has written the attribute since, the page's own
  `style` text is put back byte for byte.

Lifting *every* layout needs a real viewport change, which means resizing
the browser window (a panel window docked under it) — assessed, not built;
see design-review.md, round 9.

**Known costs of the strip.** The rail covers the bottom 40 px of every
viewport and the mixer 240 px, fixed footers, app shells and players' own
controls included; only a scrolling document's end is lifted clear (above).
Fullscreen
hides it, so a mouse user has no controls in fullscreen; that matters for
the performer, whose home is the window on a second screen (a
keyboard-summoned overlay is the direction if it matters more).
`panel.html` is web-accessible so pages can host it, which also means any
page can detect that the extension is installed — already true before the
strip, since the content scripts are web-accessible for their dynamic
import; it is fingerprinting only, and not a concern for an art piece.
Open visual notes: *CORRUPTION* reads twice at rest (the rail's title and
the tab); at 1920 the rail's controls end around x = 840 and the rest of the
line is empty, and the mixer's capped columns leave ~230 px empty at the
right.
