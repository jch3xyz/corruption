# CORRUPTION — browser extension (art installation)

Chrome MV3 extension that intercepts every video frame, image, and sound in
the browser and rearranges it (GPU pixel sorting; audio through a fixed
resonant body + smear layer). Paik's *Magnet TV* for the web: the bytes
arrive perfect, the rendering bends. *If the signal is corrupting us, we
take back power by corrupting the signal.*

**Named CORRUPTION 2026-08-20** (was DEFLECTION). John's call: the rename
covers user-facing surfaces only — manifest, panel, harness titles, docs.
**Internal identifiers keep `deflection` on purpose** (`__deflection`,
`data-deflection`, the `deflection-audio` worklet, `[DEFLECTION]` logs), as
do the repo folder and the archival proposal in `admin/`. Don't "finish" the
rename in code unprompted.

**Read [documentation/build-plan.md](documentation/build-plan.md) first** —
it is the handoff document: current status (all committed work is
harness-verified), architecture map, the list of hard-won corrections (do not
relearn those), dev workflow, and what remains.

**The audio is a process done to the audio, not a synth it drives**
(reworked 2026-08-13 on John's report that two videos sounded alike). The
body outputs `direct·x + bodyMix·resonant`, so the source can pass
*through* the apparatus — before this the output was `sum(modes)` alone and
never contained the input, which measured as −0.01 envelope correlation on
speech. The smear's tail (`audioFbDecay`) and level (`audioFbReturn`) are
separate knobs; merged, the wash sat ~20× over the direct sound. **The body
is modal only, continuously driven** (round 9, 2026-12-06): the comb body,
the gated exciter and follow (`audioFollow`, round 7) were deleted on
John's field data, which closes the A/B as modal + continuous — don't
reopen it. **The resting DEFAULTS are John's gallery settings** (dry 0,
body amount 2, level 0.75, wobble 0.01). They measure like the pre-rework
sound (envelope correlation −0.01 on the syllabic probe); that is his call,
made knowing it — don't "fix" it. Dry is the knob that brings the source
back, and he plays it. The audio harness still gates the process property
where the dry path is up (dry 1 / body amount 1 / level 0.25, corr ≥ 0.7).
Retired designs live in tags — `audio-v1` (spectral sorting, mirrored the
pixel-sort grammar), `audio-bakeoff` (the timebase engine, lost on John's
ears), `pre-round-9` (the tree before round 9's cuts: comb, gated
exciter, follow, MIDI, span, soft barrier) and `audio-grain` (round 10's
grain layer — hold, cloud, stutter, pitch scatter; built before the body,
moved after everything, then removed 2026-12-07 on John's ears: "not
adding much to the experience"). Do not resurrect any of them unprompted.
**The piece has one audio effect, and "only one audio effect" is still
his open complaint**: at his settings the body and wash are dominant and
stationary, so rearranging them in time read as more of the same.

**It is also John's live-performance instrument** (2026-12-06): he plays
it by mouse on a shared screen, and the knobs moving on screen are part of
what the audience sees — which is why there is no MIDI (removed in round
9). What he rides in a set (mix, dry, wobble; amount, flow and its scale
and speed, jitter, edges, follow motion) outranks setup. The stranger in
the gallery or from the store is still the other player. **The balance to
hold is usability against bloat: cut before adding, and decide cuts from
what he actually uses.**

**The text mode is built and defaults ON** (`textScramble`, John's call
2026-08-12 — the decision the proposal deferred to the room): page-wide
word scrambling, letters never crossing a non-letter barrier, runs shorter
than `TEXT_MIN` (8, a constant since John retired the `textMin` slider on
2026-10-11) left alone for navigability. John chose scrambling over the proposal's
swap design — the complete swap implementation is tag `text-swap`; don't
resurrect it unprompted, and don't argue the toggle on or off in code.

Quick facts:

- Load unpacked from `source/`. Vanilla JS, no build step, no dependencies.
- Dev server for harnesses: `python3 test/serve.py` (no-store — plain
  http.server serves stale modules). Visual suite at
  `/test/harness/index.html` (a visible tab, or headless:
  `node test/headless.mjs index`), audio suite at
  `/test/harness/audio.html` (deterministic offline tiers + live-tap button),
  text suite at `/test/harness/text.html` (pure DOM, deterministic), panel
  suite at `/test/harness/panel.html` (pure DOM; drives the shipped panel in
  an iframe against a stubbed chrome.storage).
  Strip suite at `/test/harness/strip.html` (mock video page; mounts the
  in-page bottom strip directly, no extension needed). **Run the pure-DOM
  suites headless: `node test/headless.mjs panel strip text audio`** — a
  background tab in the app's browser pane reports hidden and fails checks
  for nothing.
- Params live in chrome.storage.local; stored values beat code defaults —
  press the panel's **default** preset after changing DEFAULTS (it is never stored).
  Presets A/B/C (`presets`) are snapshots; a row double-click returns to the last-loaded one (`presetBase`).
- The panel is an instrument, not a form (rebuilt 2026-08-20; regrouped
  around John's field data in round 9, 2026-12-06; pruned and padded on
  his notes as a fresh user in round 11, 2026-12-07, then regrouped and
  padded further on his word as he played it): two sections (Video,
  Audio) behind dividers, typed values that clamp and snap, double-click a
  row to restore one parameter, and a hover bubble on everything (nothing
  at rest). **Video has five effect groups (sort · flow · feedback ·
  transform · colour) and an engine; Audio is one effect with no caption, and an
  engine.** sort =
  amount · follow motion
  (`motionGate`, 0–0.5, video only — feedback on or off since round 11:
  with feedback off the frame is `runMotionCopy`, a reset with the motion
  trail in alpha) · jitter · the **ribbons · passes** pad (`streak`
  across on a log axis, middle 16; `passes` up, bottom edge = no sort;
  back from the engine, round 11, at John's ask, then one pad); flow = the
  **direction · curl** polar pad (`angle`,
  degrees clockwise from up, on the bearing; `flowAmount`, labelled
  *curl*, on the radius read outward: distance from the centre = curl,
  the centre straight, the rim all current — John, 2026-12-12; inward
  until then)
  · the **scale · speed** pad (`flowScale` across on a log axis, middle
  3.5; `flowSpeed` up, bottom edge = frozen; hides whole at curl 0, the
  pad's centre; the defs keep the labels flow scale / flow speed) · flow mode
  (`flowMode`, facets/paths, at the foot since round 11 and never gated
  on curl — at curl 0 it rises to sit under the polar pad, which never
  moves);
  feedback = the switch · trail · blend · blend amount
  (`feedbackBlend`/`feedbackMix`) — **off the face since 2026-12-12**
  (John): the group is `hidden: true` and its four keys are `FIXED` in
  params.js (feedback on, trail 0.95, brighter, 1, whatever is stored),
  so the mixer has five effect columns; transform (round 10) = how the
  trail moves each frame, two pads: drift (`driftX`/`driftY`) and zoom ·
  twist (`feedbackZoom`/`feedbackTwist`: a similarity transform about the
  frame's centre in the composite, 0/0 bit-identical, no history outside
  the frame), which hide with feedback off, then mirrors (`mirror`: the
  number of mirror lines through the centre, 0 off · 1 a mirror · 2
  four-way · 3+ a kaleidoscope) · mirror angle (`mirrorAngle`, a knob,
  hidden at 0) — a fold in `present` (`shaders/output.js`), at OUTPUT, so
  the accumulator, the sort and the trail are untouched; videos and
  images; colour (round 10; **no invert — John dropped it — and no hue —
  removed round 11**: "I like the RGB sliders") = split (`splitX`/`splitY`,
  a pad: red the way it is pushed, blue the other way) · red · green ·
  blue (`gainR`/`gainG`/`gainB`, round 11, 0–2, 1 at rest: levels), also
  in the output program, order fold · split · levels; audio = mix · the **dry · wash** pad
  (`audioDirect` across, `audioFbReturn` up — "level" is off the face; with
  the smear off it stays and plays dry alone) · the **wobble** pad
  (`audioFbWobbleRate`, 0.1–8 Hz, across on a log axis — `curve: 'log'`; `audioFbWobble` up), directly
  under the Audio header. Five effect columns (six until the feedback column
  was hidden, 2026-12-12), in view from 1440 px, the lane scrolling
  sideways at 1280. Everything that shapes rather than steers is in the
  **engines**, folded by default (Video, one column: sort by (`sortKey`:
  the ordering key; the barrier stays on luma), edges (`edgeGate`, from
  the CLEAN frame's edge map; the stored −1…1 is rescaled onto the
  0–0.25 band real edges read by `edgeGateUniform` in `pipeline.js`,
  round 11; in the engine since 2026-12-12, John: "Edges to the engine";
  still gated by the mediums), max res, max videos, clear
  buffer (`keyframe`, a **trigger** row: a
  counter the button writes up by one, never in a preset), the clear
  rhythm; Audio: the smear switch, tail, body amount, ring time, drive,
  max sources, the smear clears — so the smear's gate sits in the fold
  while the wash axis and the wobble pad sit outside it, an accepted
  trade-off). Gates are keyed, not grouped; a pad whose two keys answer
  to different gates locks the gated axis and hides only when both are
  gated. **Four control forms the table drives:** **amount** is
  `threshold` shown inverted (`invert: true`, `toView`/`fromView`; the
  stored key and presets stay `threshold`), **a pad** plays two keys as
  one 2-D surface (`pad:`, `PADS`: weave (ribbons · passes), swirl
  (scale · speed), drift, spin, split, voice (dry · wash) and warble
  (wobble); three axes are `curve: 'log'` — `streak`, `flowScale`,
  `audioFbWobbleRate` — laid out by ratio, stored and typed as plain
  numbers; **`driftX` is `invert: true` too** — a positive
  stored driftX carries the trail LEFT, so the pad plays −driftX to keep
  right on the pad right on the picture; tier 0 pins the sense), **the
  polar pad** (`polar: true`, so far `PADS.aim`, direction · curl: x on
  the bearing, a `wrap` def; y on the radius, centre = min, rim = max
  since 2026-12-12; arrows follow the surface, so ↑ moves out and RAISES
  curl, as on a square pad), and **the knob** plays
  `mirrorAngle`, now the only one, as a rotary (`type: 'knob'`, `wrap: true`:
  0–359, wrapping; `settle` in defs.js; `angle` was the first knob until
  round 11). **The four chips are the four masters** (video, images, text,
  audio — text has no knobs). **Gated rows hide**, they do not grey.
  **Labels are the stranger's words, named for the result; keys never
  change** (storage, docs), and every tip ends with its key. Rows, groups
  and hover copy live in `source/panel/defs.js`; **add a row there when
  you add a param, with its `group`** — the panel harness fails if a
  stored param has no row, a row has no tip, or a row leaves its group.
- **The panel's layout follows its shape, in every home** (2026-10-12):
  the **rail** (one transport line), the **mixer** (a cluster plus the
  effect columns) or the **column**. The strip's frame is always the mixer,
  or the rail when 40 px tall; the window and side panel are the mixer at
  ≥ 900 px wide and 2:1, else the column (the layout value is `mixer`; the
  strip is a home). The **strip** — a 40 px rail with the CORRUPTION tab,
  a 240 px mixer — **is the default home** (John, 2026-12-06, from
  performing and the gallery; it was the default first on 2026-10-11 and
  the window held it in between); the **window** — responsive by shape,
  remembering its bounds (`panelBounds`) — and the side panel are one
  choice away under *panel lives in*. The default lives in `defs.js`, the
  service worker and `initStrip`; the harness checks they agree. **The
  strip lifts only the END of a document that scrolls** (`createLift` in
  `strip.js`: guarded root padding + scroll padding, else — where padding
  does not lengthen the page, as on YouTube's 0 px root, round 11 — one
  hidden `<deflection-lift>` spacer past the end, kept there by a 2 s
  clock; self-checked, restored byte for byte); app shells, fixed footers
  and sticky bars stay covered.
  That was measured (`node test/headless.mjs lift`, alone, ~1 min) — no
  in-page technique moves them without breaking pages, so don't retry
  transforms, containment or moving the scroll into `<body>`.
- How both pipelines actually work: [documentation/how-it-works.md](documentation/how-it-works.md).
  Per-knob documentation: [documentation/parameters.md](documentation/parameters.md).
  Site quirks: [documentation/site-notes.md](documentation/site-notes.md).
- **Version.** `source/manifest.json`'s minor number is the design-review
  round in progress (0.11.x during round 11), the patch number counts fixes
  inside a round, 1.0.0 is the first release form put in front of
  strangers. Bump with a round's first commit.
- **Release form is the browser extension** (John, 2026-10-12; options
  logged in build-plan.md — don't re-derive them). **Current stage is design
  iteration of the panel, and the yardstick is usability per Nielsen's ten
  heuristics** (John's copy: `~/Reference/Usability Heuristics/`). Read it
  before changing the interface; state the heuristic trade-offs you make.
  **The open problem is approachability, not usability** (2026-12-14):
  non-technical visitors find the panel a cockpit at first glance. Read
  [documentation/approachability.md](documentation/approachability.md)
  before proposing a change to the panel's overall form; nothing there
  is decided.
  A visual-hierarchy proposal (one lit control per column) is kept on
  branch `proposal/hierarchy-round-11`, declined for now ("we'll ideate on
  visual hierarchy later") — don't merge it or restart that work unprompted.
- Discipline: one commit per verified iteration; run the relevant harness
  before committing; never break the page — every failure path must leave
  the original media untouched.
