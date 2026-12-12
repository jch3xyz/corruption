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
five handles with no group, then its engine. **Round 10** added
**transform** between feedback and the engine: the drift pad, the
zoom · twist pad, and beneath them the mirrors; and then **colour**: the
hue and the channel split. **Round 11 (John's notes as a fresh user,
2026-12-07)** filed three rows he does not play in the engines — sort
by, clear buffer, tail; the `flowAmount` row reads **curl**; edges and
follow motion were rescaled, and follow motion no longer needs feedback;
**red, green and blue** levels joined colour beside the hue; and three
pads took six rows: **direction · curl** (the first polar pad) in flow,
and **dry · wash** and **wobble** (rate × depth, a new key) in Audio,
which is now mix and the two pads. Later the same day, after John tried
the panel, **the hue was removed** ("I don't like the hue knob after all…
I like the RGB sliders"), and sort and flow were regrouped on his word:
jitter below follow motion, **ribbons and sort passes back in sort**
under it, and **flow mode at the top of flow** — the Video engine is
setup alone again. Then, playing that build, two more pads: **ribbons ·
passes** under jitter and **scale · speed** under direction · curl (each
with a log axis across), and **flow mode moved to the foot of flow**.
**2026-12-12 (John)**: edges went to the Video engine, right after sort by
("Edges to the engine"), so sort is amount · follow motion · jitter · the
ribbons · passes pad; and the direction · curl pad's radius now reads
**outward** — the centre is curl 0, the rim curl 1 ("radius=0 should be
curl = 0 ; radius=max should be curl = max").

| Param | Panel label | Default | Range | What it does |
|---|---|---|---|---|
| **Global block (above the first divider)** | | | | |
| `enabled` | the A/B (big button) | on | on/off | Master switch — the panel's big **A/B** button (a press under 600 ms latches; a hold past 600 ms is a momentary compare that returns on release). Off restores every video/image/word untouched and ramps audio dry. The toolbar badge reads **ON** while it is on. |
| `video` | video chip | on | on/off | Video on/off (the **video** chip, 2026-10-12). Off suspends every video job exactly as `enabled: false` does — overlay dropped, the video shown as transmitted — while images, text and audio carry on. |
| `images` | images chip | on | on/off | Images on/off (the **images** chip, 2026-10-12). Off suspends every image job — the still shown as it arrived. Image look comes from the sort knobs under Video. |
| **Video · sort** | | | | |
| `threshold` | amount (shown inverted) | **0.05** | 0–1 | Luma above this is eligible for sorting (and feedback). Near-zero corrupts almost everything while true black holds as a barrier; 1 = untouched. The single most expressive knob. **Shown inverted, as amount = 1 − threshold** (the handles round, 2026-10-12): the slider, the typed value and the arrow keys all speak amount, so up is more of the picture sorted (0.95 at rest). Storage, presets and `DEFAULTS` keep `threshold` in the stored sense, unchanged. |
| `motionGate` | follow motion | **0** | 0–0.5 (step 0.005) | *Video only, feedback on or off* (since round 11; John, 2026-12-07: "Yes, decouple it."). Its row sits in **sort** since round 9, right under amount since edges went to the engine (2026-12-12) — in feedback until round 8 part 3, then in the *where* group until that dissolved; until round 11 it hid with feedback off, because the motion reading it needs was only computed inside the feedback composite. A pair may only trade when BOTH members' motion trail clears this, so damage stays strictly inside what the transmission itself is changing: action smears, stillness holds and heals. The trail decays ~1 s; each keyframe floods it hot, so a reset briefly sorts everywhere before confinement returns. 0 = sort regardless of motion. **With feedback off** and the gate above 0, each frame is a clean copy that also carries the motion trail (`runMotionCopy`: the composite run as a wire, RGB bit for bit a reset); a fresh bundle resets first, so frame one never reads an empty previous frame as motion; at 0 the job resets as it always did. Raising it from 0 there starts with the whole picture sorting, then contracts onto what moves in under a second (a reset writes alpha 1, as the feedback keyframe does). Hides only with the video chip off; stills have no motion to follow. **0–0.5 since round 11** (John, 2026-12-07: "pretty much never useful to raise it above ~.5, most of the time it's operating ~0-0.25"): half the old travel at twice the resolution. |
| `temperature` | jitter | **0** | 0–0.5 | Fraction of pair-verdicts inverted per pass. The sort simmers at its equilibrium instead of settling into it: ribbons boil at their edges and the picture never comes to rest. Applies in straight sort and feedback alike; barriers still hold (the boil stays inside bright spans). 0.5 = a pure random walk, no net sorting. Right under amount from the handles round; **since round 11 below the two gates** (John, 2026-12-07, after trying the panel: "Jitter can move below 'follow motion'"; below follow motion alone since edges went to the engine, 2026-12-12), heading what the sort does to its ribbons — how much they boil, how far they run, how settled they get. |
| `streak` | ribbons · passes (pad), x — *ribbons* | **256** | 1–256 (a log axis on the pad) | Longest compare-exchange stride (rounded down to a power of two). Directly sets how far pixels can travel per frame — the ribbon-length knob. A sort handle from the handles round (2026-10-12) until round 9, when John's field data (2026-12-06: he never plays it) filed it in the engine; **back in sort since round 11, under jitter** (John, 2026-12-07, after trying the panel: "Take 'Ribbons' and 'Sort Passes' out of the engine and put them back in the sort column underneath Jitter"). Answers to the mediums. **The x of the ribbons · passes pad since later in round 11** (`PADS.weave`; John, the same day: "Can you put ribbons and sort passes together on an XY pad?"), field `r`: right = longer ribbons. The axis is logarithmic (`curve: 'log'`): the engine rounds to a power of two anyway, so each doubling gets the same travel (an eighth of the pad) and the middle is 16, not 128; storage, presets and the typed field stay plain integers. At the rest (256, 64) the dot is in the pad's top-right corner. 1 = classic single-step odd-even. Shapes images too. |
| `passes` | ribbons · passes (pad), y — *sort passes* | **64** | 0–64 | Sort passes per frame. A full 256→1 stride ladder is 18 passes, so 64 runs ~3.5 settling cycles; **0 = no sort** (the pad's bottom edge). In the engine until round 11; then back in sort under ribbons (the same word of John's), and **since later in round 11 the y of the ribbons · passes pad** (`PADS.weave`, field `p`, linear): up = more fully sorted, at more cost to the graphics card. The pad is the sort column's last row and, like its neighbours, hides with both mediums off. Shapes images too. |
| **Video · flow** (round 9) | | | | |
| `flowMode` | flow mode | **paths** | paths / facets | Two quantizers, both kept (John liked both; paths is his resting pick since 2026-12-12, facets until then). **facets**: 8 fixed sectors, no dither — straight runs inside each patch, pooling at anchored seams where the field bends. **paths**: 16 sectors, boundary dithered per pass — seams wander, material rounds curves, ribbons meander. Also the direction's quantizer with curl at 0 (facets turns the sort in 45° steps, paths glides; see `angle`). In the engine from the handles round; in round 11 (John, 2026-12-07, after trying the panel: "Bring 'flow mode' out of the engine back to the flow column at the top of it") it headed the flow column, and later the same day (John, playing that build: "And move 'flow mode' below 'flow speed'") **it is the flow column's last row**, under the scale · speed pad. **No gate of its own any more**: in the engine it hid at curl 0 unless the direction was off 0; at the top, a row that came and went would have moved the pad under the hand, so it was ungated, and at the foot it stays ungated because it still does something at curl 0 off the 45° multiples. It is shown whenever video or images are on, and its tip says when it changes nothing (curl 0 with the direction on a multiple of 45°). At curl 0 the scale · speed pad above it hides, so it sits right under the direction · curl pad. A select: nothing is written beside the dropdown. |
| `angle` | direction · curl (polar pad), bearing — *direction* | **0** | 0–359°, wraps | Which way the sort climbs, in degrees **clockwise on screen from up**: **0 = up** (the classic: the higher key climbs to the top, bit for bit), **90 = right**, **180 = down**, **270 = left** (round 8 part 2). Applied *after* the flow field: added to the field's own angle before it is quantized, so with flow on the whole streamline pattern turns, at any flow amount. With flow off every pixel shares one direction through the same quantizer the flow mode uses — **facets** turns the sort in 45° steps (30 and 44 are the same picture), **paths** glides (16 sectors under the per-pass jitter, so the one direction dithers between neighbours and the average climb follows the true angle — measured 29° and 58° for 30 and 60). So `flowMode` matters with flow at 0 once the direction is off 0 (its row, in the flow column since round 11 and at its foot since later that day, is always in reach). **Since round 11 the bearing of the direction · curl pad** (`PADS.aim`, the first polar pad, below; John, 2026-12-07: "Flow direction is nice, it would be better as an XY pad"): the dot's bearing from the centre is the direction. It was the panel's first **knob**, round 8 part 2 to round 10. A typed value (the `°` field) wraps rather than clamps (450 → 90, −30 → 330). Every angle is a permutation (harness-pinned). Shapes images too. |
| `flowAmount` | direction · curl (polar pad), radius — *curl* | **0.5** | 0–1 | **The resting state flows** (John's sweet spot, 2026-08-12). 0 = the classic vertical grammar, bit-identical. Up = sorting follows a slowly morphing **curl-noise flow field**: ribbons meander and curl along streamlines instead of climbing columns. Directions quantize to 16 sectors with a per-pass dithered boundary, so material rounds curves instead of pooling at fixed seams. Still a permutation — nothing added, nothing lost, harness-pinned. **Every element draws its own seed, rerolled when its content changes** (a new video in YouTube's reused player is new content): pattern, phase, morph rate, swirl size, and handedness all differ per medium — no two screens show the same corruption, and no knob controls this (it is identity, not a parameter). **Labelled curl since round 11** (John, 2026-12-07: "I always get confused on what it actually does… call it 'Curl'"); it was *flow*. Only this row: the group, flow scale, flow speed and flow mode keep their names (John: "Flow scale and Flow speed still make sense to me"), and the key is unchanged. **The radius of the direction · curl pad since round 11, read outward since 2026-12-12**: the dot's distance from the centre is curl, so the centre is curl 0 (the sort runs straight the way the bearing points) and the rim is curl 1 (all current); at rest (0.5) the dot sits halfway up. Within a small dead centre the bearing is held and curl snaps to 0. Until 2026-12-12 it read inward (distance = 1 − curl, the rim curl 0); John: "radius=0 should be curl = 0 ; radius=max should be curl = max". **The field** (round 11, `73e97de`; John on flow scale: "a uniform almost tiled flow field"): two octaves of value noise, each now sampled in its own rotated frame (31° and −22°) through a slow domain warp (about ±0.9 cell, 0.22 waves per cell), so at a high flow scale the swirls no longer stand in rows and columns; before it both octaves sat on lattices square to the frame. Seeds, the curl step, the encoding and amount 0 = exact vertical are unchanged. |
| `flowScale` | scale · speed (pad), x — *flow scale* | **2.5** | 1–12 (a log axis on the pad) | *Flow only.* **A handle in the flow group since round 9** (John, 2026-12-06: flow scale and speed are "impactful enough to be in the main controls"), right under the curl it answers to (the direction · curl pad since round 11: it hides with the point at the centre — at the rim until the radius turned outward, 2026-12-12). Noise cells across the frame: higher = tighter, busier swirls; lower = broad sweeping currents. **The x of the scale · speed pad since later in round 11** (`PADS.swirl`; John: "Might as well continue the theme and combine flow scale and flow speed into an XY pad"), field `sc`, the def's label kept ("Flow scale and Flow speed still make sense to me"). The axis is logarithmic (`curve: 'log'`): he plays it low, and by ratio 1–4 is about half the pad instead of a quarter; the middle is √12 ≈ 3.5 on the 0.5 grid. Storage, presets and the typed field stay plain numbers. Both its keys answer to curl, so the pad hides whole at curl 0. Since round 11 the cells no longer line up into a grid at high values (see `flowAmount`); a few stretched channels where the warp squeezes cells are John's to judge on footage. |
| `flowSpeed` | scale · speed (pad), y — *flow speed* | **0.045** | 0–0.2 | *Flow only.* A handle in the flow group since round 9, with flow scale; **the y of the scale · speed pad since later in round 11** (`PADS.swirl`, field `sp`, linear). How fast the field morphs (streamlines re-carve in place rather than marching). 0 = frozen geometry — flow without evolution (the pad's bottom edge). At the rest (2.5, 0.045) the dot sits in the pad's lower left. |
| **Video · feedback** | | | | |
| `feedbackVideo` | feedback | **on** | on/off | Temporal feedback on videos — **the resting state** (John, 2026-08-12; previously off): smear accumulates, drifts, decays, clears at slow 30–60 s keyframes. Off = straight per-frame pixel sorting. |
| `decay` | trail | **0.95** | 0.8–0.999 | *Video feedback only.* Accumulator retention per frame. Higher = smear lingers longer. **Fixed** since 2026-12-12 (0.81 before), like the other three feedback-column keys: see below. |
| `feedbackBlend` | blend | **brighter** | brighter · mix · screen · add | *Video feedback only.* How the trail meets the new frame (design review M5). **brighter** = `max(history·decay, incoming)`, the codec-faithful rule and the resting state: the trail shows only where it outshines the frame, so it hides over bright moving footage. **mix** = a straight crossfade with history (blend amount *is* the crossfade; at 1 the picture freezes, fades and snaps back where the trail drops under the barrier). **screen** = the trail lightens the frame, visible over light material without clipping. **add** = the trail piles on and burns out: on still footage at trail 0.81 any channel above ~0.19 saturates to white. True black still holds as a barrier in every rule. |
| `feedbackMix` | blend amount | **1** | 0–1 | *Video feedback only.* How much of the trail survives against the new frame: for brighter, screen and add, the composite lerps from the incoming frame (0, every frame fresh) to the full rule (1); for mix it is the crossfade itself. At brighter and 1 the composite is the pre-blend shader bit for bit. |

**The feedback column is off the panel and not optional (John,
2026-12-12).** `feedbackVideo`, `decay`, `feedbackBlend` and `feedbackMix`
are `FIXED` in params.js: the effect and the panel read their defaults
(feedback on, trail 0.95, brighter, 1) whatever storage, a preset or a
MIDI binding holds. Their rows exist but never show; the group is
`hidden: true` in defs.js. Drop a key from `FIXED` and the flag from the
group to make it playable again.
| **Video · transform** (round 10; both pads hide with feedback off, the mirrors stay) | | | | |
| `driftX` | drift (pad), x | **−0.0025** | ±0.01 | *Video feedback only; in transform since round 10.* Horizontal smear, UV units per frame. **Stored sense: positive = the trail moves left** (the composite samples history at `vUV + uDrift`; tier 0 pins it: +0.01 for 5 frames carries a mark 3.2 px left on a 64 px frame), so the resting −0.0025 drifts gently right. **Played mirrored** (round 10, `invert: true`, as amount is to `threshold`): the pad's x and its typed field show −driftX, so right on the pad is right on the picture (+0.0025 at rest). Storage, presets and `DEFAULTS` keep the stored sense. |
| `driftY` | drift (pad), y | **0.0020** | ±0.01 | *Video feedback only.* Vertical smear; **positive = upward** — the resting state climbs gently. Purely visual — the audio wobble it used to drive is now `audioFbWobble`. |
| `feedbackTwist` | zoom · twist (pad), x — *twist* | **0** | ±5 (degrees) | *Video feedback only.* Degrees per frame the trail turns about the centre, **clockwise positive**; rigid on any frame shape. With zoom, a spiral. At trail 0.81 the full 5° turns a mark about a quarter turn before it fades. Drift composes with both. |
| `feedbackZoom` | zoom · twist (pad), y — *zoom* | **0** | ±0.05 | *Video feedback only.* **The loop transform** (round 10; John's "transform"). Each frame the trail grows by `1 + zoom` about the frame's centre: **positive = it comes outward** — you dive into it, the video-feedback tunnel — **negative = it sinks toward the centre**. A fraction of its size per frame: at trail 0.81 (a life of ~20 frames) the full ±0.05 carries a mark to ~2.6× or ~0.36× its radius before it fades; at a long trail small values go far. 0 with twist 0 = the composite before the transform existed, bit for bit. |
| `mirror` | mirrors | **0** | 0–8 (whole) | **The output fold** (round 10; John: "Mirror -> Kaleidoscope"). How many mirror lines cross the frame's centre: **0 = off, 1 = a mirror, 2 = four-way, 3–8 = a kaleidoscope** of 2N wedges — one mechanism, so one slider sweeps from the first to the last. Applied **at output**, in the present pass, on the way to the canvas: the accumulator is only read, so the sort, the trail and the gates never see it, and taking it away leaves exactly the picture that was there. At 0 the present pass is the one before the fold existed, bit for bit. Not a feedback key: **shapes images too**, and stays with feedback off. |
| `mirrorAngle` | mirror angle (a knob) | **0** | 0–359°, wrapping | *Mirrors only (hidden at 0).* Turns the mirror lines, degrees **clockwise from up** like `angle`. The source is the wedge that runs clockwise from it, so with one mirror **0 shows the right half on both sides, 90 the bottom, 180 the left, 270 the top** (tier 0 pins each); in a kaleidoscope it turns the whole figure, and which slice of the picture it is cut from. Shapes images too. |
| **Video · colour** (round 10; at output, not feedback keys: they stay with feedback off and shape images too) | | | | |
| `splitX` | split (pad), x | **0** | ±0.05 | **The channel split** (round 10; John: "the colour column", and "forget the invert"). Since round 11 the colour column's first row: a hue knob (`hueShift`, a rotation about the grey axis) stood above it from round 10 until John cut it (2026-12-07: "I don't like the hue knob after all, we can get rid of it. I like the RGB sliders."); a stored or preset `hueShift` is read by nothing. The red image slides by (`splitX`, `splitY`) and the blue the opposite way; green stays. Fractions of the frame, as drift is. **The stored sense is the seen sense: positive = red to the right** (tier 0: +0.04 on a 100 px frame carries red 4 px right and blue 4 px left), so unlike `driftX` nothing is played mirrored. Applied at output to the picture **before the mirrors fold it** — each channel reads `fold(uv) ± offset` — so a kaleidoscope stays symmetric with the fringes inside it; a read that leaves the frame bounces back in. 0, 0 = off. Shapes images too. |
| `splitY` | split (pad), y | **0** | ±0.05 | The split's vertical half: **positive = red upward**, blue downward. |
| `gainR` | red | **1** | 0–2 (step 0.01) | **The levels** (round 11; John, 2026-12-07, on the one hue knob: "I'd rather have access to the RGB in some way" — and offered faders in its place or beside it, "Beside hue" — and once he had them the hue went: "I like the RGB sliders"). How much red reaches the screen: a per-channel multiply, then a clamp, in the output program, **last** — the order is fold · split · levels — so each fader is the channel you see: with the channels split, red at 0 takes away the displaced red image too. 1 = as it is, multiplied by exactly 1.0; 0 takes the channel out (the picture goes cyan); 2 burns it out. At 1/1/1 the present pass is the passthrough, bit for bit. Output only: the sort and the trail never see it; no gate of its own; shapes images too. Its thumb is tinted red. |
| `gainG` | green | **1** | 0–2 (step 0.01) | The same for green: 0 = the picture goes magenta. Thumb tinted green. |
| `gainB` | blue | **1** | 0–2 (step 0.01) | The same for blue: 0 = the picture goes yellow. Thumb tinted blue. |
| **Video · engine (folded)** | | | | |
| `sortKey` | sort by | **luma** | luma · hue · saturation · red · green · blue | What decides which pixel climbs (round 8 part 2; John: "visually impactful", and the name is his — *sort by* over *sort mode*). **luma** = the bright rises, the classic and the resting state, bit for bit. **hue** = colours stratify into bands (red 0 → green ⅓ → blue ⅔ → back toward red; grey counts as 0). **saturation** = the vivid rises over the drab (`(max − min) / max`; black is 0). **red / green / blue** = one channel leads. **The ordering only**: the barrier stays on luma, so `threshold` (amount) means the same under every key and dark material always holds the picture together — a dark but vivid blue still walls the sort off under hue. Every key is a permutation (harness-pinned); equal keys never trade. Shapes images too. **The Video engine's first row since round 11** (John, 2026-12-07: "Somewhat interesting, effect not necessarily noticeable to the undiscerning eye. Probably don't need."): a sort handle from round 8 part 2 until then. Still a sort key — it answers to the mediums, not to feedback. |
| `edgeGate` | edges | **0** | −1…1 | Where the sort may happen, by the picture's own edges (John: an automatic mask from the video that stacks with follow motion — "sounds fun"). An **edge map** is rendered each frame from the **clean** frame, never the sorted buffer (Sobel on luma, ÷ 8 × 4, clamped: a hard black/white edge reads 1, a 1/32-per-pixel gradient ~0.12, flat colour 0). Real footage almost all reads 0–0.25 on that map, so **since round 11 the stored value is rescaled onto that band** (`edgeGateUniform` in `pipeline.js`; John, 2026-12-07: the range was "too large" — past ~0.1 "almost as if the entire glitch effect has turned off", and the left half indistinguishable from 0). **Right of centre (s = the stored value)**: a pair trades only where both members — and the span midpoint — read at least 0.25·s²: fills drop out first, until at full right only outlines over 0.25 shred. **Left of centre (s = its size)**: only where they read at most 0.25·(1 − s)²: just left of 0 only edges over ~0.25 hold, and at full left only perfectly flat texels trade. `EDGE_GATE_SPAN` 0.25 and `EDGE_GATE_CURVE` 2 are a by-eye calibration for John; the shader is unchanged. Before round 11 the stored value went straight to the shader (right: at least g; left: at most 1 + g), which put all the right half's action in 0…~0.1 and none of the left's before ~−0.75 — **a value stored before round 11 means something stronger now.** **0 = everywhere**, bit-identical, and no edge pass runs. Stacks with follow motion and the barrier. A permutation at every value (harness-pinned). Shapes images too. **In the Video engine since 2026-12-12, right after sort by** (John: "Edges to the engine"): a sort-column row, beside follow motion, from round 9 until then. Still a sort key — it answers to the mediums (video or images), not to feedback; folded with the engine, its gate is still kept. |
| `maxRes` | max res | 1920 | 480–1920 | Processing resolution cap, long axis. Lower it on weak GPUs; output upscales through the overlay. |
| `maxVideos` | max videos | **12** | 1–16 | Concurrent video jobs, biggest visible first. Paused videos count too — they get a one-shot sorted still (rVFC never fires for them). Raised from 8 for grid feeds (Instagram explore) where a dozen previews are on screen at once. |
| `keyframe` | clear buffer (a button) | **0** | a counter | *Video feedback only.* **A trigger, not a value** (round 8, John: "a clear buffer button under the feedback tab"). The row's **clear** button writes the counter up by one; every video job that sees a larger value than it last answered takes the keyframe branch on its next tick — the trail wiped to a clean frame, exactly as the random `resetMinS`/`resetMaxS` clock does, and the clock keeps running. A job starts level with the counter it is built with, so a value left in storage never fires on load. Presets never capture or load it, and *default* and a double-click leave it alone. **In the engine since round 11, beside the clear rhythm it interrupts** (John, 2026-12-07: "I've never cleared the buffer"): it sat first in the engine when it came (round 8, the feedback column being full), was the feedback group's last row in round 9 and 10, and the feedback switch's tip now points to the engine. Still hidden with feedback off. |
| `resetMinS` / `resetMaxS` | clear min s / clear max s | **30 / 60** | 1–30 / 2–60 | *Video feedback only.* Keyframe rhythm: the accumulator resets to a clean frame at a random interval in this window. Slow by default — damage accumulates for half a minute or more before clearing. |
| `textScramble` | text chip | **on** | on/off | The text mode — **on in the resting state** (the call the proposal deferred to the room; John made it 2026-08-12). Letters rearrange inside each word, page-wide; anything that isn't a letter (space, punctuation, digit, emoji) is a barrier no glyph crosses, so every word keeps its length and the page keeps its shape. Off restores every run. **An on/off effect with no knobs** (John, 2026-10-11): the former `textMin` slider is gone and the minimum run length is the constant `TEXT_MIN` = 8 in `text-scramble.js` — prose and most labels dissolve, the shortest furniture (Home, OK) survives. A `textMin` left in an older profile is ignored. |
| `audioEnabled` | audio chip | on | on/off | Audio master — the **audio** chip (its section row went 2026-10-11; chip and key are one control). Off ramps every tap to dry — the tap itself is permanent by design. |
| **Audio** (one effect under the section header, no group; round 9. Since round 11 three rows: mix, the dry · wash pad, the wobble pad) | | | | |
| `audioMix` | mix | 1 | 0–1 | Wet/dry for the whole sound, in the tap graph after everything else (30 ms ramps). 0 = the internet as transmitted, 1 = all apparatus. The first of Audio's handles: it is the first level a player reaches for. Distinct from `audioDirect` (dry, on the pad beneath), which is inside the DSP. Stays a slider above the two pads, the master (round 11). |
| `audioDirect` | dry · wash (pad), x — *dry* | **0** | 0–1 | Direct signal level *inside* the DSP: the body sums its resonant part with this (`direct·x + bodyMix·resonant`, ahead of the smear), so at any value above 0 the source itself passes through the apparatus. **0 since 2026-12-06 — John's gallery setting**: only the body is heard, rung by the source. **A played handle since round 9** (second of Audio's handles; it was an engine row "kept for comparison"): in performance John brings it up so some of the original stays intelligible. 1 was the default from the 2026-08-13 rework; see the resting-state note below for what 0 measures. **The x of the dry · wash pad since round 11** (`PADS.voice`; John, 2026-12-07: "Between Mix, Dry, and Level all being individual knobs it gets confusing which one I want to turn to… maybe these can all be integrated somehow"): right = more of the source itself. Not a smear key, so with the smear off the pad stays and plays dry alone. |
| `audioFbReturn` | dry · wash (pad), y — *wash* (was *level*) | **0.75** | 0–1 | *Audio fb only.* How loud the wash sits, as a **fraction of the loop gain**. Tail and level used to be one number: at loop gain 0.95 the wash settles ~1/(1−g) ≈ 20× above whatever just arrived and buries it; **1 = that old behaviour exactly.** **0.75 since 2026-12-06**: John rides it between 0.5 and 0.99, and the default is the middle of that. It was 0.25 from the 2026-08-13 rework, the measured setting at which the output follows the source (with dry 1 — envelope correlation 0.94; see the resting-state note below). **The y of the dry · wash pad since round 11**: up = the wash louder; the pad's origin, bottom left, is the body alone. The word *level* has left the face (the pad says *wash*, its field is captioned `w`); the key and tip are unchanged. With the smear off its axis is locked — the field folds away and the dot rests at 0. |
| `audioFbWobbleRate` | wobble (pad), x — *rate* | **0.1** | 0.1–8 Hz (step 0.01; a log axis on the pad) | *Audio fb only.* **New in round 11** (John, 2026-12-07: "I wonder if there's opportunity for an XY pad where one axis distorts time and the other distorts pitch?"). How fast the smear's delay read point wobbles, in Hz; the worklet clamps it to 0.1–8. **0.1 is the fixed rate the wobble always had**, in the same expression, so the resting sound is unchanged sample for sample; the phase accumulates per sample, so a rate change never jumps the read point. At the far corner (8 Hz, depth 0.4) the read point runs **backwards** for part of every cycle and up to ~8× forward for the rest — a harsh pitch-and-reverse warble, bounded: the read stays 0.21–0.49 s behind the write head in a 2 s line, linearly interpolated, tanh on write-back. The pad's x axis is logarithmic (`curve: 'log'`): position f maps to 0.1·80^f, so the middle of the pad is 0.89 Hz and the slow drift has half the travel; the stored value, presets and the typed field are plain Hz. |
| `audioFbWobble` | wobble (pad), y — *depth* | **0.01** | 0–0.4 | *Audio fb only.* Delay wobble depth — the tape-warble on the echo stack. 0 = no wobble, a static echo stack. **0.01 since 2026-12-06**, John's gallery setting: a trace that keeps the wash alive, and "any higher becomes harder to listen to continuously" — though in performance he rides it for an audible change. Until 2026-08-12 this rode the visual `driftY` slider; detangled so performing the video never bends the sound. **The y of the wobble pad since round 11** (`PADS.warble`): up = deeper, right = faster (`audioFbWobbleRate`); the bottom edge is no wobble at any speed. Both keys are smear keys, so the pad hides whole with the smear off. |
| **Audio · engine (folded)** | | | | |
| `audioFeedback` | smear | **on** | on/off | The smear: the engine's output recirculates through a 0.35 s delay line (its read point wobbling on a sine LFO — `audioFbWobbleRate`, 0.1 Hz at rest — tanh-clipped write-back), continuously — see `audioFbClear`. **Its switch is in the engine since round 9** (John never turns it off). Off: the wobble pad hides, the dry · wash pad's wash axis locks (dry still plays), and tail, beneath it in the engine since round 11, hides. |
| `audioFbDecay` | tail | **0.999** | 0.8–0.999 | *Audio fb only.* The smear's **tail length** — and only that since 2026-08-13. Maps to loop gain 0.5–0.95, the visual `decay` (trail) knob's range, so it feels like the same knob. **In the engine since round 11, under the smear switch that gates it** (John, 2026-12-07: "I tend to keep it all the way up"); one of Audio's handles in round 9 and 10. |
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
- `gainR`, `gainG`, `gainB` (round 11) → `uGainOn` and `uGain` (a `vec3`,
  each held to 0…2 by `gainLevel` in pipeline.js, anything not a number
  read as 1): `c.rgb = clamp(c.rgb · uGain, 0, 1)`, **last** — the output
  order is fold · split · levels. A channel at 1 is multiplied by
  exactly 1.0. (Round 10's hue — `uHue`, a `mat3` from `hueMatrix` — stood
  between the split and the levels until it was removed in round 11.)
- With `mirror` 0, the split at (0, 0) and the levels at 1/1/1 the output
  program is not used at all: `present(bundle, mirrors, mirrorDeg, splitX,
  splitY, gainR, gainG, gainB)` draws with the passthrough exactly as
  before. Each of the three is its own uniform-flagged branch, so each
  keeps the others' guarantees.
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
- `edgeGate` → `uEdgeGate` through `edgeGateUniform` (round 11: right
  0.25·s², left −(1 − 0.25·(1 − s)²), 0 exactly 0), and **the edge pass**: while it is off 0 both
  jobs call `runEdgePass` after the reset/composite, rendering `edge.js`
  (Sobel on the clean upload `frameTex`, ÷ 8 × 4, clamped, into the
  bundle's R8 `edge` texture at processing resolution). The sort samples it
  on unit 2 as `uEdge`: g > 0 refuses unless both members (and the
  midpoint) read ≥ g, g < 0 unless they read ≤ 1 + g.
- `motionGate` → `uMotionGate` in the sort pass: a pair (and the span
  midpoint) trades only where the motion trail in the accumulator's alpha
  clears it (|frame − prev| against the
  bundle's clean `prev` snapshot, decaying 0.90 a frame). With feedback on
  the composite writes it; **with feedback off** (round 11) and the gate
  above 0 the job runs `runMotionCopy` — `runComposite` at drift 0, decay
  0, threshold 0, blend and blend amount 0, so the RGB is bit for bit what
  `runReset` writes and only alpha carries the trail. A bundle whose
  `prev` holds no real frame yet (`primed` false) takes `runReset` first.
- `flowAmount`, `flowScale`, `flowSpeed` → the field pass (`field.js`):
  curl of `n2`, two octaves of value noise scrolling against each other.
  Since round 11 `n2` reads through a static domain warp (`WARP` 1.8 →
  ±0.9 cell, `WARP_F` 0.22 waves per cell, on a 73° rotated frame) and
  samples its octaves in frames rotated 31° and −22°; the curl's finite
  differences stay in the unwarped domain, so it is still the curl of one
  scalar field. Four noise taps where there were two.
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
Two sections under a global block — Video in six groups (sort · flow ·
feedback · transform · colour · engine; transform and colour since round
10) and Audio as one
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
redrawn in round 9; in round 11 three rows filed in the engines, three
pads made, then three rows brought back out and two of them, with two
more, made into two more pads). The effect you can see or hear comes first and the
setup folds away. Since the **handles round** (John, 2026-10-12) an effect
group holds only its handles — controls named for what they do — and
whatever shapes rather than steers is filed in the engine. **Round 9 (John's
field data after performing and installing the piece, 2026-12-06)** redrew
the groups around what he actually plays:

- **Video** — **sort** (amount, then follow motion, a gate — video
  only, feedback on or off since round 11, hidden only with the video
  chip off; a condition both pixels must meet, stacking with edges in the
  engine; then jitter, how the ribbons
  boil; last the **ribbons · passes** pad, how far they run (across, a
  log axis) and how settled they get (up; the bottom edge is no sort)),
  **flow** (the **direction · curl** polar pad — since round 11;
  direction was a knob and curl a slider — then the **scale · speed**
  pad, flow scale across on a log axis and flow speed up, which hides
  whole at curl 0, the point at the centre, directly under the pad that
  brings it back; last **flow mode**, facets or paths, always in view
  while a medium is on), **feedback** (its own switch, then trail,
  blend and blend amount), **transform** (round 10: the picture's geometry — the
  **drift** pad, moved here from feedback, and the **zoom · twist** pad,
  which move the trail each frame and are feedback keys, so they hide with
  feedback off; then **mirrors** and **mirror angle**, the output fold,
  which are not: they stay with feedback off and for images alone, so the
  group stays with them, and the angle hides while mirrors is 0, gate
  `mirrors`), **colour** (round 10: the finished picture's colour, at
  output like the mirrors — the **split** pad and, since round 11, the
  **red**, **green** and **blue** levels, three sliders (round 10's hue
  knob went in round 11); not feedback keys and with no gate of their own,
  so the whole column stays with feedback off and for images alone, and
  hides only with both mediums off), **engine** (sort by, then **edges**
  — the other gate, which shapes images too, in the engine since
  2026-12-12: "Edges to the engine"; max res, max videos; **clear
  buffer**, a button that wipes the trail now, then the clear rhythm:
  clear min s, clear max s — seven rows, with the caption all eight cells
  of one mixer column). What
  moved, and why: in round 9 flow
  scale and flow speed came up from the engine (John: "impactful enough to
  be in the main controls"); ribbons went down (he never plays it); the
  *where* group dissolved into sort once span and the soft barrier were cut
  — two rows do not earn a column; clear buffer came home to feedback, where
  John first asked for it. In round 11 (John's notes as a fresh user,
  2026-12-07) sort by went to the engine ("Probably don't need") and clear
  buffer back to it ("I've never cleared the buffer"), beside the rhythm
  it interrupts; the flow row was relabelled curl ("I always get confused
  on what it actually does"), and then joined the direction on one pad
  ("it would be better as an XY pad"); the levels came beside the hue ("I'd
  rather have access to the RGB in some way"; "Beside hue"). Then, after
  he tried the panel the same day: the hue went ("I don't like the hue
  knob after all… I like the RGB sliders"); jitter moved below follow
  motion ("Jitter can move below 'follow motion'"); ribbons and sort
  passes came back to sort ("put them back in the sort column underneath
  Jitter") — so round 9's "he never plays it" no longer holds for
  ribbons; he asked for it — and flow mode came out of the engine to head
  flow ("at the top of it"). Then, playing that build: ribbons and sort
  passes became one pad ("Can you put ribbons and sort passes together on
  an XY pad?"), flow mode went to the foot of flow ("And move 'flow mode'
  below 'flow speed'"), and flow scale and flow speed became one pad
  ("Might as well continue the theme and combine flow scale and flow
  speed into an XY pad"). He also asked to split dry · wash back into two
  sliders and cancelled it before it merged: "I like the pad".
- **Audio** — **one effect, no group caption, three rows since round
  11**: mix (the whole-sound wet/dry, a slider, the master), the **dry ·
  wash** pad (x = **dry**, the source let through the process — up from
  the engine in round 9: John plays it in performance and rests it at 0;
  y = the wash, `audioFbReturn`, which the face called *level* until round
  11) and the **wobble** pad (x = rate, `audioFbWobbleRate`, new in round
  11; y = depth). Round 11 made the pads from John's notes: "Between Mix,
  Dry, and Level all being individual knobs it gets confusing which one I
  want to turn to", and for the wobble "one axis distorts time and the
  other distorts pitch". Tail was a handle until round 11 (John: "I tend
  to keep it all the way up"). John: with the body always at full and the smear always on
  "it basically feels like there's only one audio effect". The rows sit
  directly under the Audio header (`group` is absent in the control table).
  The **engine** holds the smear's own switch and, under it, tail; body
  amount, ring time, drive (all three always at the top in his use), max sources, smear clear, clear
  fade s and clear min/max s. The `audio` master is the chip above.
- **Text** has no section: it is the chip and nothing else.

The trade-off, stated (Nielsen 8 against 6): the smear's switch now sits in
the fold while what it gates is on the face, so a player who switches
smear off loses the wobble pad and the dry · wash pad's wash axis to a
switch they can no longer see (tail, level and wobble until round 11). Accepted because the switch is never used off in practice, the
engine is one click away, and the row count in view is what the round was
for.

In the mixer the effect columns fit their eight lane cells: sort 8 (the
Video header, the caption, four rows and the ribbons · passes pad's two
cells — all eight), flow 6 (caption, the direction · curl pad's two
cells, the scale · speed pad's two cells, flow mode; at curl 0, 4),
feedback 5 (caption, switch, trail, blend, blend amount), transform 6
(caption, two pads of two cells each, mirrors — 7 with mirror angle,
while there are mirrors), colour 6 (caption, the split pad's two cells,
red, green, blue) and Audio 7 (its header takes two cells for the
status line, then mix and the two pads of two cells each). The Video
engine is 6 rows since round 11's regroup, one column again when
unfolded (it was 9 earlier that day and wrapped); the Audio engine is 10
(7 with smear clear off, as at rest), so with smear clear on it spills
into a second column too. **Six effect
columns are in view with no sideways scroll from 1634 px up (measured: the
lane needs 1334 px and gets the frame's width less 300) — 1728 and 1920
of the tested widths; at 1512, 1440 and 1280 the lane scrolls sideways**
(below; four fitted 1280 in round 9, five fitted 1440 with transform, and
colour is the sixth).

Both **engine** groups start folded behind a disclosure (`engine ▸`; click
for `engine ▾`). The folded rows still exist — presets and storage
reach them exactly as before; they are only out of sight. The open state is
remembered per section in the storage key `engineOpen` (`{video, audio}`),
panel furniture outside `DEFAULTS` like `tooltips`.

**Four control forms beyond the slider, all driven by the control table**
(the handles round, 2026-10-12; the knob, round 8 part 2; the polar pad,
round 11). Eight pads in all (`PADS`, in its order: weave, aim, swirl,
drift, spin, split, voice, warble): drift, spin (zoom · twist) and split
from rounds 8–10, and round 11's aim (direction · curl, polar), voice
(dry · wash), warble (wobble), weave (ribbons · passes) and swirl
(scale · speed). Three axes are logarithmic (`curve: 'log'`): `streak`,
`flowScale`, `audioFbWobbleRate`:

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
  70 px column (66 until round 11, when "direction" became the widest
  word) and may run to two lines (*zoom ·* / *twist*) — the row is
  two cells tall — which is what fits the square and the fields into a
  204 px column.
- **the split pad** (round 10) — the third pad, `PADS.split`, in the
  colour group: **x = `splitX`, y = `splitY`**. Push the point and the red
  image goes that way, the blue the other, green stays; at the cross the
  three sit together. **Neither axis is played mirrored**: the output
  shader was written so the stored sense is the seen sense (+x right, +y
  up), and tier 0 pins it — `driftX` remains the only inverted pad axis.
  Plain x and y fields; arrows, typing and double-click as the other pads.
- **the dry · wash and wobble pads** (round 11) — `PADS.voice` (x =
  `audioDirect`, y = `audioFbReturn`, fields `d` and `w`) and
  `PADS.warble` (x = `audioFbWobbleRate`, y = `audioFbWobble`, fields `r`
  and `d`). Both ranges start at their minimum, so the cross sits in the
  bottom-left corner, along the left and bottom edges like a graph's axes,
  and the resting dots sit half off the edge (dry 0; rate 0.1). **A pad's
  two keys need not share a gate**: a pad row hides only when both are
  gated; when one is, that axis is **locked** — its field folds away, its
  dot rests at the axis's zero, no pointer, arrow or reset reaches it, and
  the cursor says which way the point still moves. With the smear off the
  wash is gated and dry is not, so dry · wash stays and plays dry alone;
  both wobble keys are smear keys, so that pad hides whole. The rate axis
  is logarithmic — a def flag, `curve: 'log'`, read by the pad through
  `logValue`/`logFrac` in defs.js; storage and the typed field stay in Hz,
  and an arrow moves 1% of the travel or one grid step, whichever moves.
- **the ribbons · passes and scale · speed pads** (later in round 11) —
  `PADS.weave` (x = `streak`, y = `passes`, fields `r` and `p`), the sort
  column's last row, and `PADS.swirl` (x = `flowScale`, y = `flowSpeed`,
  fields `sc` and `sp`), between the direction · curl pad and flow mode.
  No new pad code: an entry in `PADS` and each x axis flagged `curve:
  'log'`. Ribbons by ratio because the engine rounds it to a power of
  two (each doubling an eighth of the travel, the middle 16); flow scale
  because John plays it low (1–4 about half the pad, the middle 3.5).
  The cross is the bottom-left corner on both; the bottom edge is no sort
  on the one and frozen shapes on the other. On ribbons' integer grid an
  arrow is one step near the bottom and 1% of the travel near the top
  (256 ← lands on 242); on flow scale's 0.5 grid 1% is always under a
  step, so every press is a half. The weave answers to the mediums; both
  swirl keys answer to curl, so it hides whole at curl 0.
- **the polar pad** (round 11) — `polar: true` in `PADS`, so far one:
  **direction · curl** (`PADS.aim`, fields `°` and `c`). The same footprint,
  round, read by bearing and distance rather than across and up: **x is
  the key on the bearing** (`angle`, degrees clockwise from up, a `wrap`
  def) and **y the key on the radius, read outward** — the centre is its
  min, the rim its max — so the dot's distance from the centre is curl:
  at the centre the sort runs straight the way the bearing points, at the
  rim it is all current (John, 2026-12-12: "radius=0 should be curl = 0 ;
  radius=max should be curl = max"; it read inward, distance 1 − curl,
  until then). A tick stands at 0 (the top); a faint needle
  runs from the centre to the rim along the bearing, so the direction
  reads when the dot is at the centre; within a dead centre (4% of the
  radius, never under 1.5 px) the bearing is held and curl snaps to 0.
  Past the rim the reach stops at 1 (curl 1) while the bearing still follows.
  **Arrows follow the surface**: ←/→ turn the bearing (wrapping), ↑ moves
  the dot outward and ↓ inward — so ↑ *raises* curl, as on a Cartesian
  pad (it lowered it while the radius read inward). Shift ×10;
  double-click restores both. The names stay x and y so every path that
  walks a pad's two keys (gates, presets, reset) is one code path.
- **the knob** (`type: 'knob'`) — one value as a rotary, since round 11
  only `mirrorAngle` (*mirror angle*), because an angle is something to
  point rather than an amount to push. The first knob was `angle`,
  *direction* (round 8 part 2 to round 10); since round 11 it is the
  bearing of the polar pad. Round 10's `hueShift` (*hue*, an angle on the
  colour wheel) was a knob too, until the hue was removed in round 11. The knob cell is a dial: a ring, a small tick at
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
stays as the group's header — and clear buffer and the clear timings in
the engine with them (follow motion no longer, since round 11: it answers
to the video chip); curl at 0 (the polar pad's centre)
hides the scale · speed pad whole, directly under it, and flow mode — the
column's last row, ungated since round 11 — rises to sit right under the
polar pad (it does not hide: it still steps or glides the direction at
curl 0, so its tip says when it changes nothing instead; a demoted row can still be hidden twice, by the fold
and by its gate, as clear buffer is); smear off hides the wobble pad and locks the dry · wash pad's wash
axis (the pad stays for dry; a pad hides only when both its keys are
gated, round 11), and hides tail and smear clear in the engine, though
the *smear* switch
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
    document that scrolls is lifted clear at its end — *the lift*, below;
    on YouTube since round 11);
    there is deliberately **no hover-to-unfold**, because the rail sits where a
    player's scrubber often is and the pointer crosses it constantly.
    Trade-offs: the bigger rail covers 12 px more of the page (minimalism)
    for targets a stranger can hit (user control, error prevention);
    click-anywhere is the flexible path, with the tab and ▴ kept as the
    explicit affordances (recognition over recall).
  - **The mixer (240 px).** The panel's mixer layout: the global block as a
    260 px cluster at the left (title, A/B, chips, presets and the prefs
    line, which wraps inside the cluster). Then the sections as columns in a lane — **sort ·
    flow · feedback · transform · colour · audio, all six in view with no
    sideways scroll from 1634 px up (1728 and 1920 of the tested widths);
    at 1512, 1440 and 1280 the lane scrolls sideways** (round 10:
    transform took a column, then colour. Round 9's four fitted 1280 and
    five fitted 1440; John's ask — video and audio controls at hand
    without horizontal scrolling — now holds from 1634, which his own
    ~2000 px screen clears and a 1440 or 1512 laptop does not; with
    feedback off the transform column keeps only its mirrors and the
    colour column stays whole). The Audio column
    has no caption: its header and status line take the first two cells and
    mix and the two pads (two cells each) fall beneath (round 11; five
    one-cell handles in rounds 9 and 10). The lane is eight rows of 28 px:
    12 px type, a 6 px slider track with a 16 px thumb, 58 px value fields
    (so *-0.0025* fits). **The columns spread with the width** (John,
    2026-10-12: the mixer left most of a wide screen empty):
    `grid-auto-columns: minmax(204px, 340px)` (204 again since round 10,
    as in round 8: five columns fit 1440 at 204 — cluster 260 + 5 × 204 +
    the gaps + the fold button's 40; round 9's four fitted 1280 at 220).
    At 1280 every column sits at the 204 minimum and the lane scrolls. The slider pays for the narrow end, the label
    and value cells keeping their 98 and 58. A select row writes nothing
    in its value cell (round 11, John: "the label for the selected item in
    the dropdown does not need to stand next to the dropdown since it
    already is its own label"), so the dropdown takes the width its
    longest word needs, reaching into that blank cell and never past the
    row. Each lane row is a size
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
1512, 1728 and 1920 wide (since round 10: six effect columns — sort · flow ·
feedback · transform · colour · audio — in view with no sideways scroll at
1728 and 1920, all six laid out at 1280, 1440 and 1512 with the lane
scrolling to the last; each its own
column, rows fitting, the flow column its caption and four rows, the
transform column its caption and two pads of two cells each with every
part inside its row, then mirrors and — with mirrors up — the angle knob,
seven cells of eight and the lane no wider, the colour column its caption,
the hue's knob and the split pad between transform and Audio, the Audio column its header and five rows with no
caption, clear buffer ending the feedback column, the sort column more than 40 px wider at
1920 than at 1280 and never narrower as the width grows, the cluster in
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
pages untouched (and, in round 9, a `height: 100%` root — lifted by the
spacer since round 11), the lift following content that
grows and shrinks, off in fullscreen, and the root's `style` attribute back
byte for byte on every way out, including a page that rewrites it
meanwhile; since round 11 also the spacer on the YouTube layout,
`test/fixtures/lift/abs.html` — lifted at both heights, scroll-into-view
above the rail, following the page, put back once when the page removes
it, gone in fullscreen and back after, the root exactly as it was on
destroy).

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

**The lift (round 9; its second way, round 11; John, 2026-12-06: "would be nice if the entire page
was lifted by the panel instead of the panel covering the page").** A
measured answer, not a full one. The bottom of a page is defined by three
things — where `position: fixed` hangs, what `100vh` measures, where the
scrollport ends — and all three come from the viewport, which a content
script cannot resize. `test/harness/lift.html` runs every in-page candidate
against the synthetic layouts in `test/fixtures/lift/` (nine in round 9;
round 11 added `abs.html`, the YouTube watch page's layout) at both strip
heights and prints the matrix: a transform or containment on `<html>` lifts
fixed footers and makes fixed headers scroll away; moving the scroll into
`<body>` lifts shells and zeroes `window.scrollY` (every window scroll
listener goes quiet); shrinking `<html>` lifts only shells built on the
`height: 100%` chain and cannot be shown harmless for the ones that also
size children from the viewport; unguarded root padding makes app shells
scrollable that were not. What is harmless everywhere it applies is what
shipped (`createLift` in `strip.js`, always on, no setting):

- **Where the document itself scrolls** (the root is the scroller and
  already overflows), the document is made longer by the height of the
  strip (40 px at rest, 240 unfolded) so the **end of the page scrolls
  clear of it**, and `<html>` gets `scroll-padding-bottom`, so anchors,
  focus and `scrollIntoView` land above it (a page's own scroll padding is
  left alone). On such a page that is all a shorter viewport would change,
  apart from bottom-fixed and bottom-sticky bars. Two ways, tried in order:
  1. **Pad** — `<html>` gets `padding-bottom` the strip's height, on top
     of any padding the page has.
  2. **Spacer** (round 11; John, 2026-12-07: "It's still not lifting the
     page above it") — only where padding did not lengthen the page. On the
     YouTube watch page, measured live, `<html>` and `<body>` compute to
     0 px tall and the app (`ytd-app`) is `position: absolute` with
     `min-height: 100%` inside a `<body>` with `overflow-y: scroll`: the
     scroll extent is the app's overflow, root padding sits unseen at the
     top, and the document grew by 0 px — so round 9's lift was withdrawn
     there every time. There the lift is one empty `<deflection-lift>`
     element, a child of `<html>` like the strip, `visibility: hidden`,
     `pointer-events: none`, `aria-hidden`, absolutely positioned just past
     the document's end (measured on the same page: +240 px exactly). A
     root pinned at `height: 100%` whose content overflows it — covered in
     round 9 — is lifted this way too.
- **Verified by its effect**: the document must grow by exactly the strip's
  height, or the padding's declarations are taken back, then the spacer is
  removed, at once.
- **Not lifted, and not touched**: app shells that fill the viewport
  (`100vh`/`100dvh` or the `100%` chain), fixed footers, bottom-sticky
  bars, pages shorter than the viewport. The strip covers them as before.
- It follows the page (a `ResizeObserver` on the root and body, and window
  resize): content that grows past the viewport gains it, content that
  shrinks back gives it up. Those are deaf on the spacer's layouts (a 0 px
  root never resizes), so while the lift is not standing on padding it is
  also re-judged on a 2 s clock: the spacer follows a page that grows past
  it, and is put back if the page removes it. It is **not re-measured while
  the reader is at the very end** — reading whether the page got shorter
  means taking the spacer out of the way for a moment, and a layout in
  that moment would pull the scroll back. It is taken back in fullscreen,
  on destroy and on the failure path.
- **Restore**: the spacer, if there is one, is removed; the two
  declarations go out through the CSSOM, each only while it is still ours (a value the page has written since is the
  page's); where nobody has written the attribute since, the page's own
  `style` text is put back byte for byte.

Lifting *every* layout — the page ending where the strip begins, which is
what John asked for — needs a real viewport change, which means resizing
the browser window (a panel window docked under it) — assessed, not built;
see design-review.md, rounds 9 and 11. The side panel resizes the page
sideways and is built, but a tab share does not capture it; the docked
window would show only in a whole-screen share. Whether he shares the
whole screen in sets is the open question (round 11).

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
