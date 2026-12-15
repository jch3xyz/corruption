# CORRUPTION — Build Plan, Status & Handoff

## Context

CORRUPTION (Proposal B in [admin/DEFLECTION - proposal.md](../admin/DEFLECTION%20-%20proposal.md))
is an art-installation Chrome extension: Nam June Paik's *Magnet TV* restated
for the browser. The transmission arrives perfect; the apparatus of display
bends. It intercepts every video frame, image, and sound between decode and
output: pixels sort on the GPU; audio drives a fixed resonant body (48
stretched-partial modal resonators) whose output smears through a
recirculating delay. Nothing added, nothing lost, unreadable anyway.

Conceptually the project has grown from "codec-corruption aesthetic" into a
device that turns the live internet into a generative artwork with code
aesthetics. **The piece's resting state** (John, 2026-08-11; sweet spot
settled 2026-08-12): **temporal feedback on videos** — a fast decay
(0.81; 0.95 since 2026-12-12) smearing through a **half-blended flow field** (facets until 2026-12-12, **paths** since; small slow
swirls, flowScale 2.5 / flowSpeed 0.045, every element seeded its own),
threshold 0.05 so true black still bars the sort, slow 30–60 s
keyframes — over **straight-sorted image stills**, with **page-wide text
scrambling ON at textMin 8** (the call the proposal deferred to the
room: made), plus **the body engine continuously driven + a
never-clearing audio smear** whose loop gain is its own decay. Visual
feedback is video only (`feedbackVideo` on) and owns every shaping knob;
images are always one-shot sorted stills (image feedback removed
2026-10-12). The audio smear is independent (`audioFeedback`), and since
the detangle no visual slider reaches it.

**Since 2026-12-06 it is also John's live-performance instrument**: sets
played in the browser by mouse on a shared screen, where the knobs moving
on screen are part of what the audience sees. The installation and the
stranger remain; the balance to hold is usability against bloat, decided
from what he actually uses (round 9, below).

Runs on a kiosk (Mac mini M4) for weeks unattended. Vanilla JS, Manifest V3,
no build step — "Load unpacked" points at `source/`.

## Status — everything below is committed and harness-verified

**Open design problem, 2026-12-14: approachability.** User testing of
0.11.x found the panel works from the second touch on, but non-technical
visitors are "afraid to press the wrong thing": it reads as a cockpit,
not a toy. Framing only, nothing decided or built; John has not asked
for design research yet. **Read [approachability.md](approachability.md)
before proposing any change to the panel's overall form.**

**Handoff, 2026-12-07 (round 11, the fresh user).** Branch `round-11`,
the sweep's nine commits, its docs, then three more once John had tried
the panel and three more while he played that build; nothing pushed.
Version **0.11.2**. John's notes on every
control outside the engines, "from the perspective of a fresh user" ("I
wish there were fewer things to look at and more visual hierarchy"), and
first: "It's still not lifting the page above it." **The lift had never
worked on YouTube** (a 0 px `<html>`/`<body>` with the app absolutely
positioned: padding lengthened the page by 0 px and the self-check
withdrew it); it now falls back to one invisible spacer past the
document's end, still only the END of the page — the docked-window
question is back with him. **The edges slider is rescaled** onto the
0–0.25 band real edges live in (old stored values mean something
stronger). **Sort by, clear buffer and tail went to the engines**, the
flow row reads **curl**, follow motion runs 0–0.5 and **works with
feedback off**. **Red, green and blue levels** at output — and then,
after he played them, **the hue is gone** ("I like the RGB sliders"):
output order fold · split · levels, `mirrorAngle` the only knob. **The
flow field lost its grid** (a domain warp). **The smear's wobble has a
rate.** **Three pads**: direction · curl (the first polar pad), dry ·
wash, wobble rate × depth — the rate on a **log axis**. A select row no
longer repeats its choice beside the dropdown. **Regrouped on his word
after trying it, then two more pads while playing it:** sort = amount ·
edges · follow motion · jitter · the ribbons · passes pad; flow = the
direction · curl pad · the scale · speed pad · flow mode (ungated, at
the foot); the Video engine is setup alone, one column. Ribbons and flow
scale ride **log axes** like the wobble rate. He asked to split dry ·
wash back into two sliders and cancelled it before it merged ("I like
the pad"). Net of the round: face rows 25 → 23, pads 3 → 8, stored
params 49 → 52 — two rows smaller, more than half the face's parameters
on pads, and a pad is still two things to learn. Suites at head
`8891468` (headless): visual 134/134, panel 505/505, strip 90/90, text
35/35, audio 33/33. **Open:** visual hierarchy — a proposal was built,
tried and declined for now ("we'll ideate on visual hierarchy later"),
kept on branch `proposal/hierarchy-round-11`; the docked window
(unanswered); automation (deferred); and the by-eye and by-ear items —
the edges constants, the flow field on footage, the pads' flagged calls
(the two newest not yet reported on), the wobble rate. Full record in
`design-review.md` (Round 11). Next:
John's real-Chrome pass on the checklist's round-11 items.

**Handoff, 2026-12-06, later the same day (round 10, the first
addition).** Branch `round-10-additions`, cut from `round-9-cuts`; nothing
pushed. **Zoom and twist in the feedback loop** (`feedbackZoom`,
`feedbackTwist`, 0 at rest, bit-identical there), played on a second pad
in a new Video group, **transform**, which also holds the drift pad; five
effect columns again (in view from 1440). **The drift pad's left-right
mirror is fixed** at the view (`driftX` is `invert: true`). **Mirror →
kaleidoscope at output** (`mirror`, `mirrorAngle`), in the transform
group, for videos and images. **The colour column** (`hueShift`, a knob;
`splitX`/`splitY`, a pad), also at output — no invert (John: "forget the
invert"); six effect columns, in view from 1634 px. **A grain layer was
built, moved and removed** (2026-12-07: John heard it before the body,
then after everything, then "remove the grain effect entirely, it's not
adding much to the experience"; tag `audio-grain`). Version 0.10.5.
Suites at head (headless): visual 118/118, panel 431/431, strip 75/75,
text 35/35, audio 26/26. Next: John's real-Chrome pass (the
checklist's round-9 and round-10 items), then his pick from the
additions queue in `design-review.md`.

**Handoff, 2026-12-06 (round 9, the cuts).** Branch `round-9-cuts`, one
commit per cut, nothing pushed; tag `pre-round-9` is the tree before it.
From John's field data (performing and the gallery): span, the soft
barrier, MIDI, the comb body, the gated exciter and follow are **deleted**;
the panel is regrouped to sort · flow · feedback and one audio effect; the
DEFAULTS are his gallery settings; the strip is the default home again;
the strip lifts the end of a scrolling page. Suites at head (headless):
visual 91/91, panel 387/387, strip 75/75, text 35/35, audio 26/26.
**Everything below this paragraph is the log as it was
written**: entries before round 9 describe MIDI, the comb, follow, the
where group, span and the soft barrier as they stood then. Round 9's entry
and `design-review.md` (Round 9) say what replaced them. Next: John's
real-Chrome pass on the checklist's round-9 items, then the additions
queue in `design-review.md`.

**Handoff, 2026-10-12 (end of the cloud session; John continues locally).**
Branch `claude/release-packaging-options-w09tf2`, draft PR #1, everything
pushed. The design-iteration stage is through its first loop: heuristic
review ×3 rounds, room evidence, and four panel commits (image feedback
removed; the global block with the A/B, four medium switches and presets;
Video/Audio regrouped into effect / effect / engine; round-3 fixes), plus
the two panel-placement prototypes behind `panelHome`. Suites at head:
panel 211/211, strip 36/36, text 35/35, audio tiers 34/34; the visual
suite's headless run fails the same 10 starvation checks as the untouched
base and needs a visible tab (round 6 found those were no WebGL2 under
`--disable-gpu` and a layout fault in the harness page; it now runs
headless green). **Nothing on this branch has been exercised
in a real Chrome yet**, so the first local step is the checklist below, then
the two decisions John holds (seam on the page; placement default), then
the effects queue in `design-review.md`. Read `design-review.md` before
touching the panel again; it carries the reasoning and the open items.


| Commit | What landed |
|---|---|
| Phase 0 | Repo, MV3 skeleton (bootstrap → dynamic-import modules), icons |
| Phase 1 | Registry (MutationObserver + 2 s sweep + IntersectionObserver), sibling-canvas Overlay with object-fit math, VideoJob rVFC loop, DRM gate, self-healing |
| Phase 2 | One shared WebGL2 context, allocate-once bundles, float ping-pong, passthrough; **context-restore bug found & fixed: extension enables reset with the context — re-request EXT_color_buffer_float on `webglcontextrestored`** |
| Phase 3 | Sort + composite shaders, keyframe resets, FrameGovernor (adaptive passes/res), control panel + Web MIDI learn |
| straight-sort pivot | Per-frame sorting default; stride-ladder (brick odd-even, 256→1) for long ribbons; `feedback` demoted to toggle |
| maxVideos | Cap became a param (default 8); paused videos get one-shot sorted stills (rVFC never fires for them) |
| Phase 4 | Image path: DNR ACAO rule enabled + 3-route CORS strategy (direct / detached-crossorigin / SW base64), still re-render on param change, feedback-mode image ticker; video black-output probe |
| defaults | threshold 0, passes 64, streak 256 (full-frame sorting), feedback off |
| audio bake-off | Two complete engines behind one worklet, live-switchable via `audioMode`: **body** (48 modal resonators) and **timebase** (45 s reservoir, 5 lag-controlled heads). Plumbing restored from `audio-v1` with its latent bugs fixed. |
| audio fb layer | The first phase's feedback/smear layer ported intact (`audioFeedback` + `audioFbDecay`; wobble from `driftY`): 0.35 s modulated delay on the engine output. Clears optional (`audioFbClear`, off) with a smooth fade (`audioFbClearS`). |
| verdict | **Body won** (John, on live browsing: body + continuous exciter + smear). Timebase engine, `audioMode`, and its knobs removed; the two-engine state is tag `audio-bakeoff`. DEFAULTS = John's live-iterated settings. Audio harness 25/25. |
| tainted-video mirror | The Phase 4 IOU paid: videos whose GL upload throws SecurityError (direct cross-origin src, no-cors — Instagram explore reel previews) recover via a detached `crossorigin` mirror element riding the DNR ACAO rule; page element untouched, mirror failure abandons as before. Harness check behind the :8439 gate. |
| Phase 5 — text mode | **Built, defaulted off, undecided.** First landed as caption-swapping between cards (the proposal's recommendation — complete at tag `text-swap`, its suite was 26/26); John then chose **scrambling, page-wide**: letters rearrange inside their own word, non-letters are barriers, `textMin` (default 12) is the navigability dial. Character-data writes only, self-invalidating records, restore on either toggle. Suite rewritten for the scramble grammar: 35/35. |
| split feedback | Visual feedback became **two toggles sharing one knob set**: `feedbackVideo` (**on** — the resting state flipped, John 2026-08-12) and `feedbackImage` (**off** — stills stay one-shot; the ticker rides this toggle alone). New shared defaults: driftY +0.0020 (upward), reset window 30–60 s. Visual suite +2 ticker checks (pane-immune). |
| dynamism 1/2 | **`temperature`** (stochastic pair-verdict inversion — the sort simmers instead of settling; hash keyed on the pair so every pass stays a permutation) and **`motionGate`** (pairs trade only where the motion trail — |frame − prev frame|, carried in accumulator alpha against a new per-bundle `prev` snapshot — clears the gate: damage follows the action, stillness heals). Both inert at 0, both barrier-preserving. New tier 0 in the visual harness: direct-pipeline micro-tests (static sources, pane-immune) pinning determinism, permutation, disorder persistence, and strict gate containment. |
| dynamism 2/2 — flow | **The pairing axis became a parameter.** `flowAmount` blends the sort's direction from vertical toward a curl-noise flow field (¼-res RG8 per bundle, rendered once per frame, quantized to the 8 integer offsets); `flowScale`/`flowSpeed` shape it. Pairs trade only when both endpoints agree on direction — flow seams are barriers — which is what keeps every pass a permutation along arbitrary streamlines. Tier 0 pins: bit-identity at 0, global conservation at 1, determinism at fixed field time, field evolution. |
| sweet spot | **John's settled defaults from live iteration** (2026-08-12): threshold 0.05, decay 0.81, flow ON at 0.5 in facets mode (scale 2.5, speed 0.045), temperature/motionGate parked at 0, **text scramble ON at textMin 8** — the room-call the proposal deferred, now made. Visual harness pins textScramble off for its own boot (it would scramble the suite's output). |
| flow seeds | **Each element is its own instrument** (John: "each element should be unique... not just offset, they're all also flowing exactly the same way"): per-job seeds derive five characters in the field shader — noise home, phase, morph rate, swirl size, handedness (half the magnets poled opposite). Seeds key to CONTENT, not element (rerolled on src change), because YouTube reuses one <video> across navigations. Pipeline stays pure (seed is an input); tier 0 18/18 incl. seed differentiation + conservation under any seed. |
| flow modes | The 8-direction facet grammar came back as a peer, not a casualty: `flowMode` selects **paths** (16 dithered sectors, curving — default) or **facets** (8 fixed sectors, anchored seams — the first cut, which John liked on sight). One field texture (continuous directions), two quantizers in the sort pass. Tier 0 16/16: facet determinism + global conservation + the two modes provably differ. |
| flow paths | The flow field's promise made good (John: "I would still like to see flow-field paths"): directions now quantize to **16 sectors with a per-pass dithered boundary** instead of 8 fixed ones. Fixed quantization anchored refusal seams and material pooled at them instead of rounding curves; with the boundary wandering (golden-ratio sweep, keyed on pass index so runs stay reproducible), average motion follows the true continuous angle — ribbons meander and curl. Field texture now stores the continuous direction; tier 0 still 13/13 incl. global conservation and bit-identity at 0. |
| audio: a process, not a synth | **The audio path got a conservation law.** John, 2026-08-13: "no discernible change of sound between 2 different videos… it was probably lost in translation that I wanted the audio effect to be *a process done to the audio*." Measured on the real worklet: envelope correlation with the source **0.22 avg, −0.01 on speech** — timbral contrast survived at 84%, so it was never colour, it was *time*. Two causes, both fixed: (1) the engine output was `sum(modes)` alone, so the input never appeared in the output — both engines now output `direct·x + bodyMix·resonant` and the bank is a **filter**; (2) the smear's single gain set both tail length *and* level, so at loop gain 0.95 the wash sat ~20× over the direct sound — `audioFbDecay` now owns the tail alone and `audioFbReturn` the level. New **comb** engine (`audioBody`) as a peer for the A/B John called for. Result: envelope correlation 0.94 both engines, 91% of a bright source's energy above 2.3 kHz (was ~0). Audio suite 34 auto + 9 live = 43/43, incl. a conservation check the suite never had. |
| audio detangle | **The visual sliders no longer reach the audio** (John's request: performing the video must never bend the sound). The smear's wobble left `driftY` for its own `audioFbWobble` (0–0.4, default 0 = the resting state unchanged); the optional clear rhythm left `resetMinS`/`resetMaxS` for `audioFbClearMinS`/`audioFbClearMaxS` (1/60). Harness asserts the detangle structurally (no visual key in the worklet's param surface) and behaviorally (the wobble knob moves the echoes). Audio suite 27/27 incl. live tier. |
| **named** | **The piece became CORRUPTION** (John, 2026-08-20): *if the signal is corrupting us, we take back power by corrupting the signal.* The rename covers the user-facing surfaces only — manifest name and description, panel title, harness titles, these documents. **Internal identifiers deliberately keep `deflection`** (John's call): `__deflection`, `data-deflection`, the `deflection-audio` worklet, the `[DEFLECTION]` log prefix. Every console trick in this file still works verbatim. The repo folder and `admin/DEFLECTION - proposal.md` keep their names too — the proposal is the archival record of what was proposed. |
| panel rebuild | **The panel became an instrument** (John, 2026-08-20). A global block (`enabled`, `tooltips`, the defaults buttons), then four sections behind dividers — Video / Images / Text / Audio, with the sort+feedback knobs that video and images share filed under **Video** (John's call over giving them sections of their own). Numeric readouts became **editable fields**: typed values track the knob live, clamp to the range and snap to the step. **Double-click a row** restores that one parameter. **`set defaults`** captures the live panel as the default set (storage `userDefaults`), so a configuration found by ear during install becomes the resting state with no source edit; **`clear saved`** drops it back to `params.js`. A **tooltip layer** explains every control, toggled by `tooltips` (default on). New suite: `test/harness/panel.html`, 62/62. |

Audio lineage: the first phase (spectral/granular sorting) was removed for
mirroring the pixel-sort grammar — tag `audio-v1`. The bake-off's two
engines came from a multiple-perspectives run (5 isolated probes, 5 blind
critics); body won on John's ears, and the losing timebase engine is tag
`audio-bakeoff`. The run's corrections are baked into the implementation —
see "The audio engine" in parameters.md.

**John's live-chosen settings are now the DEFAULTS** (2026-08-11; sweet
spot 2026-08-12): **video feedback on** (images: one-shot stills) (decay 0.81,
threshold 0.05, driftX −0.0025, driftY +0.0020, reset 30–60 s, flow at
0.5 in **facets** mode (**paths** since 2026-12-12), scale 2.5, speed 0.045, temperature and motion
gate at 0, text scramble ON at textMin 8); audio fb on at fbDecay 0.999 with
**clears off** (`audioFbClear` — his call: the smear's gain < 1 is its own
decay, continuous sounds nicer; the video keyframe still clears), maxTaps 8,
body at sustain 12 / drive 1.0 / continuous exciter.

**Audio defaults moved 2026-08-13** with the rework above: `audioBody` modal,
`audioDirect` 1, `audioBodyMix` 1, `audioFbReturn` 0.25, `audioCombDamp` 0.45.
These are measured starting points, **not John's ears yet** — the A/B and the
balance are the open item below. The previous sound is exactly reachable at
`audioDirect` 0 + `audioFbReturn` 1, which is how to compare.

**Audio defaults moved again 2026-12-06 (round 9), and these are John's
ears:** `audioDirect` 0, `audioBodyMix` 2, `audioFbReturn` 0.75,
`audioFbWobble` 0.01 — what he leaves running in the gallery. They measure
like the pre-rework sound (envelope correlation −0.01); he chose that
knowing it, with dry promoted to a handle he plays to bring the source
back. `audioBody` and `audioExciter` no longer exist (modal, continuous).

**Remaining:**

- **Audio A/B — closed 2026-12-06 (round 9): modal + continuous.** John
  always ran modal with the continuous exciter and found follow "borderline
  reducing the actual effect"; the comb, the gated exciter and follow are
  deleted (tag `pre-round-9`). The long-session coherence worry below is
  moot at his settings (dry 0: the fixed chord is all there is). The item
  as it stood: ~~the aesthetic call, open.~~ The rework is built and
  harness-verified; what the numbers cannot settle is which apparatus wins and
  where the balance sits. In real Chrome: browse a talking-head video and a
  music video back to back, flip `audioBody` modal ↔ comb (modal = struck
  metal, comb = tube/spring), and ride `audioBodyMix` and `audioFbReturn`.
  The specific risk to listen for is **coherence over a long session**: making
  the bank a filter dropped lattice salience 25 → ~6.6 (raw audio is 5.6), so
  the fixed chord that unified eight hours is largely gone. If it stops
  cohering, the fallback is a fixed transmission colour (a permanent EQ
  signature — resonant peak, notch, band limit) which adds identity at no cost
  to specificity because it ignores content entirely. Since round 7
  `audioFollow` is a third axis on the same question: it buys specificity
  by retuning the chord to each source, which spends exactly the coherence
  this item worries about — so judge it in the same long listen. Log the
  verdict here.
- **Phase 5 — text mode**: built, harness-verified, and **decided**:
  `textScramble` defaults ON (John, 2026-08-12 — the call the proposal
  deferred to the room). **The `textMin` slider is gone (John, 2026-10-11,
  testing the branch: "more of an on/off effect")**: the minimum run length
  is the constant `TEXT_MIN` = 8 in `text-scramble.js`, the Text section
  went with it, and the text chip is the whole control. The earlier swap
  design remains tag `text-swap`; the toggle remains for performance and
  for the kill switch.
- **Floated, undecided (John, 2026-08-12): a separate CSS-scramble toggle**
  — deforming the page's own stylesheets as a distinct layer. Not built;
  needs a feasibility read first (cross-origin stylesheets are the
  question). Log the verdict here when it's taken up.
- **Floated, potential feature (John, 2026-11-20): collaborative corrupted
  browsing over WebRTC.** Several people in one corrupted session at once,
  sharing the instrument rather than each playing alone. John's framing:
  it is the antithesis of a medium structured to produce social
  atomization, so it extends the piece's argument rather than adding a
  feature. **More ideas likely live in this direction** (the social side of
  the piece); log them beside this one as they come. Not built, no design
  yet. Questions for when it is taken up, recorded so they are not
  re-derived: what is shared (the panel's parameter state and the A/B, so
  everyone bends their own copy of the same page in step; the URL and
  scroll, i.e. co-browsing; or one player's corrupted output streamed to
  the others); WebRTC still needs a signaling channel, which means the
  first server this project has ever had (or a manual offer/answer copy,
  or a third-party signaling service), against the no-server,
  give-it-away extension; and consent, since a shared session crosses the
  instrumented-terminal line the proposal draws in its signage section.
  Log the verdict here when it's taken up.
- **Phase 6 — kiosk hardening + soak**: not started. Chrome for Testing at a
  pinned version (branded Chrome ≥137 removed `--load-extension`), template
  profile restored nightly via launchd (doubles as the consent-signage
  session wipe), flags incl. `--autoplay-policy=no-user-gesture-required`
  (any audio work will need it to skip the first-gesture wait), `--start-fullscreen` vs
  `--kiosk` decision (popup panel conflicts with `--kiosk`), 72 h + 7-day
  soak, `kiosk-setup.md` written well enough to build the cold spare from.
- **Packaging — decided (John, 2026-10-12): the standard browser extension
  stays the release form.** The options were weighed once, in chat, and had
  never been written down; this is the record so they aren't re-derived.
  What any host has to supply: the CORS rewrite (`rules/cors-media.json`
  keeps canvases and audio taps untainted — leave the extension model and
  this becomes a proxy, i.e. the rejected Proposal A), WebGL2 with float
  colour buffers, and AudioWorklet on cross-origin media.

  | Form | What it is | Mobile | Cost |
  |---|---|---|---|
  | Chrome extension (current) | Web Store or sideload; the kiosk form | no | built |
  | Firefox port | same MV3 code, manifest tweaks | Android (add-ons) | days |
  | Safari web extension | Xcode converter wraps `source/` in a Mac/iOS app | iPhone/iPad | days + review |
  | Electron shell | own Chromium, extension loaded; DNR unsupported → header hook | no | 1–2 weeks |
  | Tauri / WKWebView app | system webview, injected scripts, own proxy for CORS | iOS/Android | longest; Phase 6 redone |

  The bounded-app case was interface control; John chose to keep the
  extension and put that effort into the extension's own UI instead. If
  mobile comes up again, the cheapest probe is the Safari conversion (same
  source; the open question is the media tap under Safari). Nothing here
  reopens unprompted.
- **Next stage — design iteration (John, 2026-10-12).** The work after
  packaging is the interface. **Primary goal: usability**, as defined by
  Nielsen's ten heuristics — John's working copy is
  `~/Reference/Usability Heuristics/nielsen-usability-heuristics.md` (also
  in Dropbox at the same path), read it before touching the panel. Its
  framing for this project: the heuristics are lenses, not a checklist;
  they conflict (status vs minimalism, control vs error prevention,
  flexibility vs consistency) and the trade-offs are made on purpose and
  stated; severity outranks count. Hold each panel change against the
  ten-question pass at the end of that document. Expect the UI work to
  feed back into the effects themselves — refinements and possibly new
  layers will surface from designing the controls; log those as they
  appear rather than folding them silently into panel commits. The
  CSS-scramble toggle above is in that queue — fourth in the order John
  accepted after round 5 (open item 6 below).

  **Who the user is (John, 2026-10-12): the stranger, not John.** The
  panel was built for John tuning a preset he could leave on a kiosk and
  forget. That framing is retired. The piece is now **an instrument, and
  the interactivity is integral to it**: the person who installed it from
  the store, or walked up at an art crawl, is meant to play it, with no
  mental model of sort passes or resonators. John's expert surface stays
  reachable but is the second user. Method, in order: (1) a Nielsen
  heuristic evaluation by several independent reviewers against the
  shipped panel, findings ranked by severity, logged in
  `documentation/design-review.md`; (2) a think-aloud test with real
  people on a fixed task list — John already holds first-hand observations
  from two art crawls, which go into that round as evidence that outranks
  the heuristics; (3) merge both into one ranked list, fix the painful
  items first, re-run the heuristic pass on the revised panel. The panel
  harness stays the regression net throughout. **Rounds 1 and 2 are done
  (2026-10-12)** and live in `design-review.md` with the order of work.
  Decisions taken there: **`feedbackImage` is removed** (John: pointless,
  always off); the user avatar is synth-literate, so instrument vocabulary
  is the target language; the four medium toggles and a large A/B get the
  top of the panel; Video and Audio each regroup into effect / effect /
  engine; a whole-video toggle is added. The feedback composite's
  brighter-wins rule is now an open effects question (M5), as is a
  source-following audio apparatus (M8). Comb body and gated exciter are
  removal candidates pending a deliberate A/B, John's call.
  **Global block redesign landed (M1, M2, M3, M7):** title line with the
  shortcuts, a large A/B on `enabled` (click latches, hold bypasses), four
  medium chips (new params `video`/`images`, gated in `registry.rebalance()`),
  presets original · A · B · C behind a save mode with ten-second undo,
  toolbar badge/title; the legacy `userDefaults` migrates to preset slot A.
  **M6 landed 2026-10-12:** image feedback is gone — its toggle, the image
  animation ticker and the two knobs only it read, the panel's Images
  section, and the visual suite's two ticker checks. Images are one-shot
  sorted stills; git history keeps the old path.
  **M4 + M8 UI landed 2026-10-12:** Video regrouped into sort · feedback ·
  engine and Audio into body · smear · engine (engines folded, `engineOpen`),
  labels in synth vocabulary with keys unchanged, an audio status line fed
  by `deflection:stats` messages, plus round-1 findings 6–10 (tips lead with
  what you see/hear and end with the key, in a bottom strip; inert rows name
  their gate; ⊙ hidden until a MIDI device; slider out of the double-click;
  clamps flash). The effects questions (M4's distortion handle, M5, M8's
  source-following apparatus) stay open.
  **Round 3 fixes landed 2026-10-12** (three heuristic reviewers): the A/B
  latches on any press under 600 ms and only a longer hold compares;
  *original* is now *default* under a PRESETS caption, base marked by a dot;
  the help strip rests at one line and grows over the rows on hover without
  reflow; mix leads the audio body, dry moved to the engine; save mode says
  *replace A*, a save-over can be undone, saving marks the base, cancelling
  flashes; loads and chips while OFF say *switch ON to see it*; chip jumps
  flash where they land (images → SORT); Video rows read *needs video* /
  *needs video or images*; the MIDI learn line hides with no device.

  **M9 decided (John, testing the branch in real Chrome, 2026-10-11): the
  strip.** "I prefer the bottom strip to the separate webpage approach."
  It was the default `panelHome` until 2026-10-12, when John made the
  responsive window the default (Round 8); strip and side panel remain. The strip
  rests as a **transport line** — a 28 px rail carrying the A/B, the four
  chips and the presets — and unfolds to a 208 px **mixer** with the four
  effect columns (sort · feedback · body · smear) in view at 1280 px with no
  sideways scroll (since round 8 part 3 five, with where, in view from
  1440; the lane scrolls sideways at 1280) (both John's asks: the key gesture always one click
  away; video and audio controls at hand without horizontal scrolling; the
  strip free to grow taller). John's picks among the rest options: the
  transport line over fold-to-tab and over always-open-translucent. See
  [parameters.md](parameters.md#where-the-panel-lives-panelhome-the-window-by-default-john-2026-10-12)
  for the housing, what is verified and what still needs a real Chrome.
  Strip suite: `test/harness/strip.html` (41 checks).

  **Round 4 — John's own testing (2026-10-11), landed the same day**, each
  its own commit, logged in `design-review.md`: the `textMin` slider
  removed (text is a switch; the Text section went with it, the chips are
  the four masters); gated rows hidden rather than greyed (the gating
  switch stays as the header of what it hides; a switched-off medium's
  section says which chip brings it back); the help column replaced by a
  hover bubble beside the control, nothing at rest, and the MIDI block
  hidden until a controller connects (MIDI is a feature; keyboard and
  mouse are the primary mode); the strip as above. Also a dependency-free
  headless runner for the pure-DOM suites (`node test/headless.mjs`).

  **Round 4b (2026-10-12) — John on the strip at his own width** (YouTube,
  ~2000 px), four commits, logged in design-review.md: (1) **the layout
  follows the shape** — the layout value renamed `strip` → `mixer`; the
  strip's frame is always the mixer (or the rail), and every other home is
  the mixer at ≥ 900 px wide and 2:1, else the column, re-laid live with
  the engine disclosures moving between the title line and the group; (2)
  **the window remembers its size and place** (`panelBounds`, validated,
  saved when it settles in the normal state; `panelWindowId` also kept in
  `chrome.storage.session`, so after the worker sleeps a drag still counts
  and a second open focuses the window); (3) **the rail is a control
  surface** — 40 px (was 28), targets ≥ 26 px, a click anywhere off a
  control unfolds it, the `CORRUPTION ▴` tab back above its right end; (4)
  **the mixer uses the width** — 240 px (was 208), 28 px rows, columns that
  spread from 220 to 340 px, verified at 1280, 1440, 1512, 1728 and 1920;
  the cluster 260 px with the prefs and MIDI lines wrapping (the *panel
  lives in* / *flow scale* overlap fixed) and a guard that checks every
  descendant of the cluster against the lane. John's calls: keep covering
  the page (pushing it up was possible and declined); the default home
  deferred until both homes are judged on real use (the strip stays the
  default in code); the rail ~40 px with large targets. Suites (headless):
  panel 299/299, strip 52/52, text 35/35, audio 34/34 unchanged.

  **Round 5 — handles (2026-10-12).** John's call, over the other
  candidates for the next step (the feedback blend, the source-following
  audio body, an intensity macro): **handles first** — answer his round-4
  note that the controls were made easier to navigate but not simplified
  or given more hold, using the round-4 table in design-review.md. Four
  commits, logged in design-review.md round 5: (1) `1acd69b` **threshold
  reads as amount** — the row shows and plays 1 − threshold, through a def
  flag (`invert: true`) and the pure `toView`/`fromView` helpers; slider,
  typed field, arrows and MIDI speak amount, storage/presets/maps keep
  `threshold`; (2) `8ae1306` **the drift pad** — `driftX`/`driftY` played as
  one 2-D surface (`pad: 'drift'`, `PADS`), drag or arrows, up is up, two
  typed fields and two ⊙, spanning two lane rows in the mixer; (3) `b7b1d34` **the
  regroup and rename** — each effect column holds only its handles, named
  for the result: sort = amount · flow · jitter · ribbons (`streak`,
  promoted); feedback = feedback · trail (`decay`) · drift pad · follow
  motion (`motionGate`); body = mix · body amount · ring time · drive;
  smear = smear · tail · level (`audioFbReturn`) · wobble. Demoted to the
  engines: the flow's shape (flow mode/scale/speed, still gated on flow),
  the clear rhythm (clear min/max s, still gated on feedback) and body
  type; the mixer's label column 88 → 98 px for *follow motion*; (4) the
  docs (parameters.md, this file, design-review.md, CLAUDE.md). Storage
  keys, `DEFAULTS`, presets and MIDI maps unchanged throughout.
  Trade-offs: the flow's shape and the clear rhythm are a fold away
  (recognition costs a click) so each column reads as three or four
  handles named for what they do (minimalism; match with the real world);
  amount puts the number in step with the direction at the cost of the
  value cell diverging from the stored key (the tip's key line keeps it
  honest); the pad is a control form the stranger has not met here, kept
  legible by its cross, its two fields and per-axis learn. The effect
  columns fit eight lane cells (sort 6, feedback 6, body 7, smear 5); the
  engines are 8 and 9 rows, so an unfolded engine spills into a second
  column and the lane scrolls sideways only then. Suites (headless):
  panel 348/348 (299 before the round: 312 after amount, 335 after the
  pad), strip 52/52, text 35/35.

  **Round 6 — the feedback blend (M5, 2026-10-12).** The first of the
  layers John accepted after the handles. Design review M5: feedback kept
  history only where history × decay outshone the frame, so the trail was
  invisible over bright moving footage. Two params — `feedbackBlend`
  (*blend*: brighter · mix · screen · add, `FEEDBACK_BLENDS`, the shader's
  `uBlend` order) and `feedbackMix` (*blend amount*, 0–1) — and a branch in
  the composite: brighter = `max(decayed, incoming)` as before, mix = a
  crossfade with history (the amount is the crossfade), screen, add
  (clamped); for brighter/screen/add the amount lerps incoming → rule. The
  mask still reads the kept value (the dark barrier holds in every rule)
  and the alpha motion trail never reads the blend. Defaults brighter and
  1: the shader evaluates the original `max()` and skips the lerp, so the
  resting picture is unchanged. The rows sit after follow motion, filling
  the feedback column's eight lane cells exactly; both hide with feedback
  off; not in the registry's image `effectKeys` (video only). Trade-offs:
  add burns to white (on still footage at trail 0.81 any channel above
  ~0.19 saturates — blend amount is the leash); mix at 1 is history
  alone, a freeze-fade-snap pulse rather than a crossfade; the feedback
  column is now full. Three commits: `8d0ecc6` **the visual suite runs
  headless** — SwiftShader flags in `test/headless.mjs` give headless
  Chrome WebGL2, and `index.html` puts the video grid above the status
  lines, which had pushed the videos out of the viewport as tier 0 grew
  (the "starvation" failures were that layout fault plus no WebGL2 under
  `--disable-gpu`): the untouched head goes from 48/52 (12/35 without
  SwiftShader) to 54/54 headless in ~25 s; `a860383` **the blend**, with
  six tier-0 checks on the read-back accumulator (rest = brighter at 1 =
  `max()`, amount 0 a wire in every rule, add > screen > brighter > mix
  on mid-grey, alpha identical across rules and amounts, determinism);
  and these docs. Suites (headless): visual 60/60, panel 349/349, strip
  52/52, text 35/35, audio 34/34. **Next layer: the source-following
  audio body (M8).**

  **Round 7 — the source-following body (M8, 2026-10-12).** The second
  layer John accepted after the handles. Design review M8: the body is a
  fixed chord, so every source excites the same metal and the piece sounds
  the same all night; re-admitting the direct signal was the only way to
  make videos differ. One param, `audioFollow` (*follow*, 0–1, rest 0),
  after body amount in the body column (now exactly its eight lane cells).
  A pure `PitchFollower` in `dsp.js` (2048-pt Hann FFT every 1024 samples,
  peak in 55–1000 Hz, gated at 8× the band median and −55 dBFS, a
  subharmonic check rather than HPS, ~300 ms log smoothing, ~1 s hold)
  feeds the shell, which folds the pitch into the chord's lowest octave
  (`hz/55` into [1, 2), sticky by a semitone so a voice near 110 Hz does
  not flip the chord across the edge), applies `r^follow` and glides on
  log(ratio) (~200 ms), home when unsure. Both engines take
  `setTuning(ratio)` per block past 0.2 %: modal moves only its pole angles
  (ring, gains and state kept); the comb re-derives delay and loop gain
  (`CombLine.setFreq`). At follow 0 nothing runs and the sound is the fixed
  chord bit for bit (verified against the pre-follow worklet). Still a
  process: follow 1 at body amount 0 is a wire. Measured on 220 vs 330 Hz
  plucks: spectral correlation on the body alone 0.029 → 0.017 (modal),
  0.178 → 0.151 (comb); in the shipped mix 0.171 → 0.159 (modal; the comb's
  resonant part is too quiet there to resolve); the moved chord's new
  string ×950 (modal body); envelope correlation with each source 0.94.
  Trade-off: specificity against the fixed chord's coherence — the risk
  the A/B names. Two commits: `52e5c49` the layer (audio 55/55, 34 before;
  panel 350/350) and these docs. Suites (headless): audio 55/55, panel
  350/350, strip 52/52, text 35/35. **Next layer: the performance ramp.**

  **Round 8 — the visual round, part 1 (John's notes, 2026-10-12).** Three
  decided changes, logged in design-review.md: (1) `8549d0a` **the window
  is the default home** — `PANEL_HOME.default`, the service worker's
  `DEFAULT_HOME` and `initStrip`'s default all read `window` (window first
  in *panel lives in*), and the harness checks the three agree; the strip
  stays opt-in because of the two problems it showed on real pages; (2)
  `febc6c1` **the strip asks for MIDI only on demand** — hosted, the panel
  no longer calls `requestMIDIAccess()` on load (every site's permissions
  policy answered with a console violation or a prompt); a **MIDI…** button
  in the mixer's prefs line asks once, steps aside when granted, flashes
  *refused* when the page says no; the window and side panel still ask at
  boot; (3) **clear buffer** — a new param `keyframe`, a counter rather
  than a value, and the panel's first **trigger** row (`type: 'trigger'`):
  first in the Video engine (the feedback column is full at eight cells;
  the feedback switch's tip points to it), a **clear** button that writes
  the counter up by one, gated with feedback, excluded from presets, a
  MIDI CC firing it once per rise through 64; each video job answers a
  larger counter by taking the keyframe branch on its next tick
  (`lastKeyframe` taken from the params it is built with, so a stored
  counter never fires on load; `resets` counts every keyframe for the
  harness). Suites (headless): panel 365/365
  (350 before), strip 52/52, text 35/35, visual 62/62 (60 before), audio
  55/55. (4) **the boot guard** — the "frame error" John reported was
  *Unsafe attempt to load URL chrome-extension://…/content/main.js from
  frame with URL https://www.youtube.com/* at `bootstrap.js`'s `import()`
  (and `strip.js` from `main.js`): the import ran in a **prerendered**
  document (YouTube prerenders likely navigations) or a context
  **invalidated** by an extension reload, neither of which may load
  extension resources. `bootstrap.js` is now an async IIFE that awaits a
  one-shot `prerenderingchange` while `document.prerendering` is true and
  returns quietly without `chrome.runtime.id`; `main.js` checks the id
  before the strip's import. The visual suite pins it statically and by
  running the real `bootstrap.js` against stand-ins for both conditions.
  Visual 68/68 (+6).

  **Round 8, part 2 — sort by and direction (John: "visually impactful").**
  Two new sort handles, logged in design-review.md: (1) `97e9bca` **sort
  by** (`sortKey`: luma · hue · saturation · red · green · blue; John's
  name) — `uKey` and `key()` in the sort shader decide the ORDER, the
  barrier stays on luma, key 0 is the same expression (bit-identical); a
  select after amount; (2) **direction** (`angle`, 0–359° clockwise from
  up, wrapping) — `uAngle` added to the field's angle before it is
  quantized (flow on: the whole pattern turns), or one shared direction
  through the mode's quantizer (flow off: facets 45° steps, paths glides);
  0 bit-identical; played on the panel's first **knob** (`type: 'knob'`,
  `wrap: true`, `settle` in defs.js; a dial over a hidden range holder).
  The sort column is now exactly eight cells. `flowMode` stays in reach
  with flow at 0 once the direction is off 0 (it is the direction's
  quantizer). Suites (headless): visual 84/84 (68 before), panel 392/392
  (365 before), strip 52/52, text 35/35.

  **Round 8, part 3 — where: edges, span, soft barrier (John: follow
  motion is the gate he likes; an automatic mask that stacks with it —
  edges, "sounds fun" — plus a span cap and a soft barrier he will judge
  by eye).** Logged in design-review.md: (1) `5bf4ae0` a new Video group
  **where** (`gate`, after feedback, before the engine) holding **follow
  motion** (moved from feedback; still gated by it) and three new params,
  all 0 at rest (bit-identical): `edgeGate`, `span`, `barrierSoft`, in
  `SORT_KEYS` (they shape images too) and `effectKeys`; the mixer gains a
  fifth effect column, so the rule is now **five columns in view with no
  sideways scroll from 1440 up, the lane scrolling sideways at 1280**
  (min column 220 → 204 px); (2) `c2d530f` **edges** — `edge.js`, Sobel on
  the CLEAN upload into an R8 `bundle.edge` (`runEdgePass`, only while the
  gate is off 0), sampled on unit 2 as `uEdge`: g > 0 both members (and the
  midpoint) ≥ g, g < 0 both ≤ 1 + g; (3) `1f066f5` **span** — walls along the
  brick's projection, cells N·|v| long measured from the frame's first
  corner along v; (4) `0632ac4` **soft barrier** — the luma barrier as a band
  with one draw per pair per pass (the temperature's hash family, other
  constants), shared by both members and the midpoint; not floored at
  black (at the resting threshold a wide band lets black trade —
  flagged for John's eye); `runSortPasses` gained `opts.seed` so tier 0
  can replay jitter and the soft draw. Suites (headless): visual 99/99 (84
  before), panel 399/399 (392 before), strip 52/52, text 35/35.

  **Round 9 — the cuts (John's field data, 2026-12-06).** The piece has
  become what he performs with, and he came back from sets and the gallery
  with what he does and does not touch; he asked for new things to play
  and for the unfinished removal of knobs, and chose the cuts first. Full
  reasoning, the field data and the trade-offs are in design-review.md
  (Round 9). Tag `pre-round-9` marks the tree before; branch
  `round-9-cuts`. (1) `e388995` **span and the soft barrier deleted**
  (never used) — the sort shader is byte-identical to the edges commit;
  version 0.9.0. (2) `5c67075` **MIDI deleted** (he will never attach a
  controller; the knobs moving on the shared screen are the show):
  midi.js, learn, every ⊙, the device block, the strip's MIDI… button;
  rows are label · control · value; the column and the mixer are
  pixel-identical. (3) `3aefe05` **the comb body, comb damp, the gated
  exciter and follow deleted** — the A/B closes as modal + continuous;
  56 renders through the real worklet (7 settings × 4 inputs × mono and
  stereo) hash identically before and after. (4) `fed407a` **the
  regroup**: Video = sort (amount · sort by · jitter · edges · follow
  motion) · flow (direction · flow · flow scale · flow speed) · feedback
  (+ clear buffer as its last row); ribbons to the engine; the where
  group dissolved; Audio = mix · dry · tail · level · wobble with no
  caption, the smear switch, body amount, ring time and drive in the
  engine; **DEFAULTS = his gallery settings** (dry 0, body amount 2,
  level 0.75, wobble 0.01 — envelope correlation −0.01 at rest, 0.94 at
  the settings the conservation gate still pins); four effect columns,
  220 px minimum, in view from 1280. (5) `86a35c9` **the strip is the
  default home again** — both problems that demoted it are gone. (6)
  `b8b2e1e` **the lift** — John asked for the page to be lifted, not
  covered; twelve in-page techniques were measured against nine layouts
  (`test/harness/lift.html`) and the one that is harmless everywhere
  ships, always on: where the document itself scrolls, `<html>` gets
  bottom padding and scroll padding the height of the strip, self-checked
  and restored byte for byte. App shells, fixed footers and sticky bars
  stay covered; a docked window would lift everything and was assessed,
  not built (design-review.md, *The lift*). Stored params 48 → 42. Suites
  (headless): visual 91/91, panel 387/387, strip 75/75, text 35/35, audio
  26/26. Not verified: anything in real Chrome.

  **Round 10 — additions: zoom and twist (John, 2026-12-06: "yes, zoom
  and twist").** Logged in design-review.md (Round 10). (1) `27e2902`
  **the loop transform** — the composite's history sample goes from
  `vUV + uDrift` to a similarity transform about the frame's centre:
  `feedbackZoom` (per-frame scale, ±0.05; up = the trail grows outward)
  and `feedbackTwist` (degrees per frame, ±5; right = clockwise), the
  2×2 matrix built on the CPU with the frame's aspect; at 0 / 0 a uniform
  flag keeps the old expression (bit-identical); with the transform on, a
  sample outside the frame has no history. Played on a second pad, **zoom
  · twist** (`PADS.spin`, fields z and t), in a new Video group
  **transform** with the drift pad (the feedback column was full); the
  group hides whole with feedback off. Five effect columns: 204 px
  minimum, in view from 1440, the lane scrolling at 1280. Version 0.10.0.
  (2) `d1a8e47` **the drift pad's x was mirrored** — a positive stored
  `driftX` carries the trail left; the pad now plays −driftX
  (`invert: true`), storage and the resting look untouched; tier 0 pins
  the drift's sense for the first time. (3) `1a30e0a` **mirror →
  kaleidoscope at output** — `mirror` (0–8 mirror lines through the
  centre: 1 a mirror, 2 four-way, 3 and up a kaleidoscope) and
  `mirrorAngle` (a knob, hidden at 0), a fold in `present`
  (`shaders/output.js`) in pixel space; the accumulator is untouched and
  at 0 the passthrough runs as before; the kept wedge is the plain
  picture bit for bit; a sample folded out of the frame bounces back in.
  Videos and images; both rows in transform, no new column. (4) `da48625`
  **the colour column** — `hueShift` (a knob: a rotation about the grey
  axis, exact channel swaps at 120 and 240) and `splitX`/`splitY` (a pad:
  red the way it is pushed, blue the other way, green stays), in the
  output program in the order fold · split · hue; no invert, on John's
  word; a new Video group, colour — six effect columns, in view from
  1634 px. Version 0.10.2. Stored params 42 → 49. Suites (headless):
  visual 118/118, panel 431/431, strip 75/75, text 35/35, audio 26/26. (5)
  **the grain layer — built (`e8496ea`), moved to the end of the chain
  (`21c115b`), removed (`9e80915`).** Granular audio, John's own idea:
  hold, cloud, stutter and pitch scatter from one engine (a 3 s memory of
  windowed grains), first feeding the body, then — after he listened to
  renders — over the finished sound. After a second listen: "it's not
  adding much to the experience." The removal is an exact revert (source
  and tests byte-identical to `a336f3c` apart from the version, 0.10.5);
  the working layer is tag `audio-grain`. Not verified: real
  footage, the ranges by eye (at trail 0.999 the useful area of the zoom
  · twist pad is its inner fifth), the mirrors' ceiling of 8.

  **Round 11 — the fresh user (John's notes, 2026-12-07).**
  Logged in design-review.md (Round 11), with his per-control verdicts.
  Branch `round-11`. (1) `36148b0` **the lift's second way** — measured
  on the live YouTube watch page: `<html>` and `<body>` compute to 0 px,
  `ytd-app` is `position: absolute` with `min-height: 100%` inside a
  `<body>` with `overflow-y: scroll`, so root padding lengthened the
  document by 0 px and round 9's self-check withdrew the lift every time.
  Where the root scrolls and padding does not lengthen the page,
  `createLift` now places one invisible `<deflection-lift>` element just
  past the document's end (measured on the same page: +240 px exactly),
  verified by effect like the padding; a 2 s clock keeps it at the end of
  a page that changes length (a 0 px root never fires a resize), and it is
  not re-measured while the reader is at the very end. A root pinned at
  `height: 100%` is lifted this way too. New fixture
  `test/fixtures/lift/abs.html`; the lift matrix gains the layout and an
  unguarded-spacer row. Still only the end of the page: the page ending
  where the strip begins needs a viewport change (side panel, built; the
  docked window, not built — recommended only if he shares the whole
  screen). Version 0.11.0. (2) `7a78a99` **edges rescaled** —
  `edgeGateUniform` (`pipeline.js`) maps the stored −1…1 onto the band
  real edges read (0–0.25): right, trade where e ≥ 0.25·s²; left, where
  e ≤ 0.25·(1−s)²; 0 exactly inert; shader byte-identical;
  `EDGE_GATE_SPAN` 0.25 and `EDGE_GATE_CURVE` 2 are by-eye calibration for
  John. Before it the right half's work was all in 0…~0.1 and the left
  did nothing until ~−0.75. Old stored values mean something stronger.
  (3) `e37c129` **the face** — sort by → the Video engine's first row;
  clear buffer → the Video engine beside the clear rhythm; tail → the
  Audio engine under the smear switch; the `flowAmount` row labelled
  **curl** (only that row — John: "Flow scale and Flow speed still make
  sense to me"); follow motion 0–0.5 at step 0.005. Face rows 25 → 22
  (a pad and the feedback switch each count one; recounted from defs.js —
  this entry first said 26 → 23). The open Video engine
  is now more rows than a column holds and wraps. (4) `8dd56f6` **red,
  green and blue levels** (John: "I'd rather have access to the RGB in
  some way" — then "Beside hue"): `gainR`/`gainG`/`gainB`, 0–2, 1 at
  rest, a per-channel multiply in the output program, last — fold ·
  split · hue · levels — so each is the channel you see; passthrough at
  1/1/1, bit for bit; stills take it; three slider rows in colour, thumbs
  tinted. (5) `be1118c` **follow motion without feedback** (John: "Yes,
  decouple it."): with feedback off and the gate up, each frame is
  `runMotionCopy` — the composite as a wire, RGB bit for bit a reset,
  the motion trail in alpha; a fresh bundle resets first; at 0 it is
  `runReset` as before. The row answers to the video chip. Raising it
  from 0 starts with the whole picture sorting for under a second, as
  after a feedback keyframe. (6) `73e97de` **the flow field's grid** —
  `n2` warps its domain (±0.9 cell, 0.22 waves per cell) and samples each
  octave rotated (31°, −22°); the warp is what breaks the grid (rotation
  alone measured worse, 26.2 vs 19.2); tier 0 pins the lattice score at
  scale 12 (9.8 / 10.0, old 22.9 / 22.1, pass under 13). (7) `796a738`
  **the wobble's rate** — the worklet's LFO takes `wobbleRate` (0.1–8 Hz,
  clamped; 0.1 is the old constant, sample for sample); the far corner
  (8 Hz, depth 0.4) runs the read point backwards for part of each cycle,
  bounded. (8) `5d88093` **three pads** — direction · curl
  (`PADS.aim`, `polar: true`: bearing = `angle`, radius = 1 − curl, a
  needle, a dead centre that holds the bearing and snaps curl to 1,
  ←/→ turn, ↑ out — so ↑ lowers curl); dry · wash (`PADS.voice`:
  `audioDirect` across, `audioFbReturn` up; with the smear off it stays
  and plays dry alone); wobble (`PADS.warble`: the new
  `audioFbWobbleRate` across, depth up; hides with the smear off).
  `setGated` handles a pad whose keys answer to different gates. The
  direction is no longer a knob. Face rows 25 → 23 (the wobble's rate
  never had a row), stored params 52 → 53. Decided, not built: no automation yet ("we'll address potential
  automation features later"). Suites (headless, all together on the
  merged tree): visual 136/136, panel 472/472, strip 90/90, text 35/35,
  audio 33/33. Not verified: anything in real Chrome. (9) **the wobble
  pad's rate on a log axis** — linear, 0.1–1 Hz was the pad's left ninth
  in octave steps; `curve: 'log'` at step 0.01 maps position to
  min·(max/min)^f (`logValue`/`logFrac` in defs.js), the middle is
  0.89 Hz, storage and the typed field stay in Hz, and an arrow moves 1%
  of the travel or one grid step, whichever moves. After the docs
  (`173030d`), the same day, John tried the panel: (10) `537f9d0` **a
  select row no longer repeats its choice** (John: "the label for the
  selected item in the dropdown does not need to stand next to the
  dropdown since it already is its own label") — the value cell of blend,
  sort by and flow mode stays blank, and the dropdown takes the width its
  longest word needs, never past the row. (11) **the hierarchy pass,
  declined for now** — "A", one lit control per column at rest (amount,
  the direction · curl pad, trail, mirrors, hue, mix), the rest receding
  until a column is under the pointer or focus, and "B / bare", which
  also dropped the receded rows' boxes; shown as a five-strip picture,
  merged uncommitted so he could reload it: "Neither, go back to regular,
  we'll ideate on visual hierarchy later." Taken back out; kept on branch
  `proposal/hierarchy-round-11` (cut from `5d88093`: `headline: true` on
  defs and `PADS.aim`, one CSS block under `:root.ranked`, a tier 4 in
  the panel harness). (12) `9a37cd9` **the hue is removed** (John: "I
  don't like the hue knob after all, we can get rid of it. I like the
  RGB sliders.") — `hueShift` gone from DEFAULTS, the panel, the jobs,
  the registry and the output program (`uHue`, `hueMatrix`); output order
  fold · split · levels; a stored `hueShift` is read by nothing; the knob
  form stays for `mirrorAngle`; sort by hue is unrelated and stays. The
  last tree with the hue is `537f9d0`. Stored params 53 → 52. The
  levels' order check now shows that no red escapes the red fader, not
  the order itself. (13) `b052503` **sort, flow and the Video engine
  regrouped** (John: "Jitter can move below 'follow motion'. Bring 'flow
  mode' out of the engine back to the flow column at the top of it. Take
  'Ribbons' and 'Sort Passes' out of the engine and put them back in the
  sort column underneath Jitter.") — sort = amount · edges · follow
  motion · jitter · ribbons · sort passes (all eight mixer cells); flow =
  flow mode · the aim pad · flow scale · flow speed; the Video engine =
  sort by · max res · max videos · clear buffer · clear min s · clear max
  s, one column again when open. Flow mode is no longer gated on curl or
  direction (above the pad, a row that came and went would move the pad
  under the hand; its tip says when it changes nothing); `ANGLE_TOO` is
  gone. Ribbons had gone to the engine in round 9 because he never
  played it; he asked for it back. Face rows 22 → 25. Version 0.11.1.
  Suites at `b052503`: visual 134, panel 482, strip 90, text 35, audio
  33. Then, playing that build: (14) `d493cbc` **ribbons · passes is
  one pad** (John: "Can you put ribbons and sort passes together on an
  XY pad?") — `PADS.weave` under jitter in the two rows' cells: `streak`
  across on a log axis (`curve: 'log'`: the engine rounds ribbons down to
  a power of two, so each doubling gets an eighth of the travel; the
  middle is 16), `passes` up, linear, the bottom edge no sort; at his
  resting 256 / 64 the dot is in the top-right corner. Seven pads; face
  rows 25 → 24. Panel 482 → 492. (15) **the dry · wash split,
  cancelled** — "re-separate 'dry' and 'wash' into 2 separate sliders.
  Wash should be under Dry", then, before it merged: "Cancel the
  dry-wash change, I like the pad". Started in a worktree and discarded;
  nothing reached the branch. (16) `7d6a4ab` **flow mode to the foot of
  the flow column** (John: "And move 'flow mode' below 'flow speed'.";
  merged before (14)) — still ungated; at curl 0 it sits right under the
  direction · curl pad, which never moves. Panel 482, rewritten checks.
  (17) `8891468` **scale · speed is one pad** (John: "Might as well
  continue the theme and combine flow scale and flow speed into an XY
  pad") — `PADS.swirl` between the aim pad and flow mode: `flowScale`
  across on a log axis (he plays it low; 1–4 is about half the pad, the
  middle 3.5), `flowSpeed` up, linear, the bottom edge frozen; both keys
  still gated on curl, so the pad hides whole at curl 0; the defs keep
  the labels flow scale / flow speed, the fields captioned `sc` / `sp`.
  Neither pad needed new pad code: a `PADS` entry and the log flag. Eight
  pads; face rows 24 → 23. Version 0.11.2. Panel 492 → 505.
  Net of the round: face rows 25 → 23, pads 3 → 8 (weave, aim, swirl,
  drift, spin, split, voice, warble), three log axes (`streak`,
  `flowScale`, `audioFbWobbleRate`), stored params 49 → 52. Suites at
  `8891468` (headless, all together on the merged tree): visual 134/134,
  panel 505/505, strip 90/90, text 35/35, audio 33/33.
  Not verified: real Chrome beyond John's own tries between commits.
  How
  it was done: Opus agents for the mechanical parts, a Fable agent for
  the pads, each feature in its own worktree, squash-merged one per
  commit by the main session with every suite re-run on the merged tree;
  the session restarted mid-round and was finished from the worktrees.

  **The feedback column leaves the face (John, 2026-12-12; 0.11.3).**
  John first asked for blend and blend amount to move to the engine,
  then: "hide the entire feedback column but default the trail to .95
  first … for now I don't want any of those controls to be optional."
  The trail default is **0.95** (was 0.81). `GROUPS` marks feedback
  `hidden: true` and `setGroupShown` never shows a hidden group; its rows
  stay in the DOM, so storage, presets and the every-param-has-a-row
  check are unchanged. Its four keys (`feedbackVideo`, `decay`,
  `feedbackBlend`, `feedbackMix`) are **`FIXED`** in params.js: the
  content script's `loadParams` and the panel's hydrate pin them to their
  defaults with `pinFixed`, and storage changes to them are dropped on
  both sides, so a value stored before the change (feedback off, a short
  trail, a preset) cannot leave the trail off. Feedback is therefore
  always on: the transform pads and the engine's clear rows always show
  for video. Five effect columns in the mixer, all in view from 1440 px.
  To make a key playable again, drop it from `FIXED` and the `hidden`
  flag from its group. Suites (headless, scrollbars hidden as on a Mac):
  visual 134/134, panel 507/507, strip 90/90, text 35/35, audio 33/33.
  With this container's Linux scrollbars, the 1280 px strip's four
  vertical-fit checks fail on main too (eight there, at three widths).

  **Edges to the engine; the curl reads outward (John, 2026-12-12;
  0.11.4).** "Edges to the engine": `edgeGate` left the sort column for
  the Video engine, right after sort by — the two engine rows that shape
  the sort itself. Sort is now amount · follow motion · jitter · the
  ribbons · passes pad (seven of the mixer column's eight cells, the last
  free); the engine is sort by · edges · max res · max videos · clear
  buffer · clear min s · clear max s, seven rows, with its caption all
  eight cells of one column. Edges still answers to the mediums, and both
  group tips were reworded. Then the direction · curl pad: "Right now
  maximum curl is at the center of the circle and minimum curl is at the
  edge. It should be the opposite. radius=0 should be curl = 0 ;
  radius=max should be curl = max." The radius reads **outward**:
  distance from the centre = curl, so the centre runs straight and the
  rim is all current; the dead centre snaps curl to 0 and keeps the
  bearing; past the rim the reach stops at curl 1; ↑ moves the dot out
  and now *raises* curl, as on a Cartesian pad, so one arrow table serves
  both forms. The scale · speed pad still hides at curl 0 — now the
  pad's centre. Rest (0°, 0.5) is still halfway up. Keys, ranges, steps
  and defaults unchanged. Suites (headless, scrollbars hidden): visual
  134/134, panel 507/507, strip 90/90, text 35/35, audio 33/33.

  **Flow mode rests on paths (John, 2026-12-12; 0.11.5).** "Set default
  flow mode to paths." `DEFAULTS.flowMode` is `'paths'` (facets since
  2026-08-12). Nothing else moved; a stored flow mode still wins, so the
  panel's **default** preset is what brings an existing install to paths.

  **Open items John holds (revised 2026-12-06 after round 9):** (7) is
  closed (modal + continuous; follow deleted) and (2) is decided again
  (the strip). New from round 9: (10) by ear, in real Chrome — the new
  defaults and the regrouped panel; (11) whether the smear switch should
  exist at all (level 0 silences the wash) and whether the four
  smear-clear rows stay; (12) the additions queue (design-review.md,
  Round 9): feedback zoom/twist, the pointer magnet, an output stage
  (mirror/kaleidoscope, invert, hue/channel split), hold, scenes with a
  morph time, granular audio — none decided (since then: zoom and twist,
  mirrors and the colour column are in; granular was built and removed,
  2026-12-07); (13) "only one audio effect" is named, not answered — the
  grain layer was the attempt and it did not add enough; (14) whether the partial lift is enough, or the
  covered layouts (Shorts-style shells, fixed footers) matter enough in
  his sets to build the docked window — which a tab share would not
  capture. **Round 11:** the partial lift had never worked on YouTube
  (measured live: `<html>` and `<body>` 0 px tall, `ytd-app` absolutely
  positioned, root padding lengthened the document by 0 px, an element
  past the end by exactly 240 px); it now does by a spacer, but still
  only at the page's end, and he asked for more — the page ending where
  the strip begins, which needs a viewport change. The side panel does
  it sideways (built; a tab share does not capture it); the docked window
  would do it (not built; only a whole-screen share shows it). The
  question put to him: does he share the whole screen in sets? Build the
  docked window only if so. **Not answered.** New in round 11: (15)
  **automation** (mirror angle on an LFO or absTime, other knobs in
  motion) — deferred, not rejected: "we'll address potential automation
  features later"; (16) **the pads' flagged calls**, the building agent's
  for him to overrule — the needle on the polar pad, the dead centre
  snapping curl to 1 (to 0 since the radius reads outward, 2026-12-12), the captions `°`/`c`, `d`/`w`, `r`/`d` (and since
  `d493cbc` / `8891468`, `r`/`p` and `sc`/`sp`), dry · wash
  playing dry alone with the smear off (and the wobble pad hiding), the
  resting dots half off the edge on the two audio pads, "level" gone
  from the face (and "flow scale" / "flow speed" now live only in the
  scale · speed pad's fields and tips), and where the middles of the two
  new log axes sit (ribbons 16, flow scale 3.5); (17) **the flow field on footage** — a few stretched
  channels where the warp squeezes cells, and the morphing now drifting
  along rotated axes — and with it flow scale, improve or remove (his
  "on the fence"); (18) **the edges constants by eye**
  (`EDGE_GATE_SPAN` 0.25, `EDGE_GATE_CURVE` 2, in `pipeline.js`); (19)
  **visual hierarchy** — the other half of his fresh-user note; a
  proposal (one lit control per column, the rest receding) was built,
  tried and declined for now: "Neither, go back to regular, we'll ideate
  on visual hierarchy later." His to reopen; kept on branch
  `proposal/hierarchy-round-11`, not on `round-11`. Hue → RGB is closed:
  the levels came beside the hue, and then the hue went ("I like the RGB
  sliders"). The list as it stood before round 9:

  **Open items John holds (2026-10-11; (2) reinstated 2026-10-12; revised
  after round 5):** (1) the in-page first-run mark, the remaining half of
  the seam; (2) ~~which home is the default~~ — decided 2026-10-12: the
  window; the strip stayed opt-in because of the two problems it showed on
  real pages (the per-site MIDI request on load, now on demand, and a frame error
  since read and fixed — the boot guard, round 8); (3) ~~threshold shown inverted as an *amount*~~ — done, round 5;
  (4) an intensity macro; (5) headline knobs that ship at the rail (ring
  time, drive, tail); (6) **the next layers, in the order John accepted
  (2026-10-12): ~~the feedback blend (M5)~~ — done, round 6;
  ~~the source-following audio body (M8)~~ — done, round 7; the
  performance ramp next, then the CSS-scramble toggle (which needs its
  feasibility read first)**; whether brighter stays the resting blend is
  his to judge on real footage; (7) the comb body / gated exciter A/B,
  and with it the long-session coherence listen, now with follow as a
  third axis (how far up follow can go before the night stops cohering); (8) the controls themselves — the handles half answered by
  round 5; the question of *which* controls a player needs *when* rides
  with (4) and (5); (9) the outside-the-box forms — a keyboard-summoned
  overlay that survives fullscreen, and handles on the media itself —
  logged, not scheduled; (10) collaborative corrupted browsing over WebRTC
  and the social direction it opens (John, 2026-11-20) — floated, logged
  above under Status, not scheduled.

For a full technical description of both pipelines — the GL sort/composite
path and the resonant-body audio path, with the reasoning behind each —
see [how-it-works.md](how-it-works.md).

## Architecture map

```
source/
├── manifest.json                  # MV3; DNR ruleset ENABLED (browser-wide ACAO on image/media)
├── rules/cors-media.json
├── background/service-worker.js   # opens the panel in its home (window / side panel / strip), remembers the window's bounds, image-fetch base64 fallback (route 3)
├── content/
│   ├── bootstrap.js               # classic script → dynamic import (content scripts can't be modules)
│   ├── main.js                    # boot, params flow, tiny-iframe early-exit
│   ├── params.js                  # DEFAULTS; chrome.storage.local is the single source of truth
│   ├── registry.js                # discovery (video/img/audio), caps, sweep, audio ranking
│   ├── video-job.js               # rVFC → GL pipeline; DRM gate; black-output probe; governor
│   ├── image-job.js               # 3-route CORS; one-shot stills
│   ├── audio-job.js               # playback-driven tap lifecycle; safety gate; bypass semantics
│   ├── text-scramble.js           # optional text mode: letters rearranged inside words (off)
│   ├── strip.js                   # the panel as an in-page bottom strip: 40 px rail + tab, 240 px mixer (iframe of panel.html?layout=strip)
│   ├── overlay.js                 # sibling canvas; object-fit/position replication
│   └── metrics.js                 # FrameGovernor (rVFC presentedFrames deltas)
├── gl/  context.js · pipeline.js · shaders/{common,passthrough,composite,sort}.js
├── audio/ graph.js · worklet.js · dsp.js · fft.js   # worklet = modal body + smear layer; fft.js serves the harness only
└── panel/ panel.html · panel.js · panel.css  # one page for every home; layout follows its shape (rail / mixer / column)
    └── defs.js                    # the control table (sections, ranges, hover copy)
                                   # + the pure value helpers, shared with its harness
```

Design invariants that hold everywhere:

- **One shared expensive resource per page** (GL context, AudioContext),
  per-element jobs with allocate-once buffers; zero allocations in frame paths.
- **Sweep-first**: no site-specific selector is load-bearing; the 2 s sweep
  makes observer edge cases irrelevant. `yt-navigate-finish` is a fast-path.
- **Never break the page**: every failure abandons to untouched original
  (visible video, audible audio). The kill switch (Ctrl+Shift+D) restores
  everything instantly.
- **Sorting grammar (visual)**: stride-ladder odd-even compare-exchange;
  threshold gates participation; dark material is a barrier; bright rises
  toward top. The audio engines deliberately do NOT mirror this grammar —
  that mirroring was the first audio attempt's mistake (tag `audio-v1`).
- Params: panel writes chrome.storage.local (throttled ~30 Hz), content
  scripts subscribe. (MIDI learn was removed in round 9.)

## Hard-won corrections (do not relearn these)

1. **Proposal's composite shader was wrong**: masking feedback on
   `luma(incoming)` kills persistence the moment a bright object moves. Mask
   on `kept = max(history*decay, incoming)` instead (composite.js).
2. **WebGL context restore resets extension enables** — re-request
   `EXT_color_buffer_float` in `webglcontextrestored` or all float FBOs render
   black (gl/context.js; the harness's non-black assertion guards this).
3. **MV3 messaging can't transfer bytes** (JSON-serialized) and SWs have no
   `URL.createObjectURL` — image route 3 ships base64 data URLs.
4. **The DNR ACAO rule helps images/fetches, NOT media elements**: media
   without `crossorigin` fetches in no-cors mode and never consults response
   headers. Audio safety must therefore be **predicted pre-tap** (same-origin /
   blob (YouTube MSE) / data / MediaStream / `crossorigin="anonymous"` only).
   *(Binds any future audio effect.)*
5. **`createMediaElementSource` is permanent and re-tapping throws** — taps
   must live in a WeakMap that survives job destroy (YouTube re-parents its
   <video>); disable has to be a wet/dry gain bypass, never an un-tap. Tapping
   an unsafe element silences it unrecoverably (both paths) — never tap unsafe.
   *(Binds any future audio effect.)*
6. **rVFC only fires on new frames**: paused videos need one-shot renders;
   hidden tabs stop rVFC/IO/rAF entirely (correct for kiosk, brutal for the
   in-session test pane — see Dev workflow).
7. **Chrome heuristic-caches old-mtime modules for hours** — always test
   through `test/serve.py` (sends no-store), never a plain http.server.
8. **Stored params beat code defaults**: after changing DEFAULTS, press
   **default** in the panel's preset row or the old values persist from
   storage. "default" (labelled "original" until round 3) is never stored,
   so it always reaches freshly edited code defaults. (Until 2026-10-12 a saved "set defaults" snapshot,
   `userDefaults`, stood in front of them; it now migrates to preset slot A.
   A row double-click returns to the last-loaded preset, `presetBase`.)
9. **An effect must be a process done to the audio, not a synth the audio
   drives.** The engine used to output `sum(modes)` — the input never appeared
   in the output — while the visual side is a permutation with harness-asserted
   conservation. Anything that resynthesises rather than filters will sound the
   same on every source; the tell is envelope correlation with the input, which
   was −0.01 on speech. Both engines now sum a direct path, and the harness
   gates that correlation.
10. **In a recirculating loop, decay time and wet level are not the same
    number.** A loop at gain *g* settles at ~`1/(1−g)` × its input, so the
    0.95 smear sat ~20× over the direct sound and erased whatever the engine
    preserved. Tail (`audioFbDecay`) and level (`audioFbReturn`) are separate
    knobs; don't re-merge them.
11. **Allpass dispersion does not stretch a comb's partials in the audible
    range** — measured at K = 0, 6, 12 sections, all identical (0.06–0.08% at
    partial 10 vs the modal table's 1.98%), because a first-order allpass only
    disperses near Nyquist. The comb engine is a peer with its own character,
    not a modal bank to be repaired. Don't re-try this.

## Dev workflow

```bash
python3 test/serve.py        # :8437, no-store + ACAO (mimics the DNR rule)
python3 test/serve.py 8439   # second origin for the image CORS-route test
node test/headless.mjs panel strip text   # the pure-DOM suites in headless Chrome
HARNESS_SHOT_DIR=/tmp/shots HARNESS_VIEWPORT=1512x982 node test/headless.mjs strip
```

`test/headless.mjs` (2026-10-11) drives Google Chrome headless over the
DevTools protocol with no dependencies, waits for each suite's COMPLETE
line and prints the failures; exit code 1 on any failure. A headless page
counts as visible, so the panel, strip, text and audio (tiers 1–2) suites
run deterministically there — unlike a background tab in the app's browser
pane, which throttles timers, skips transitions and reports `hidden`, and
fails a dozen checks for nothing. The visual suite still needs a real,
visible tab. The runner also takes screenshots, for looking at a layout
without a visible tab: with `HARNESS_SHOT_DIR` set it saves `<page>.png`
after each suite, at `HARNESS_VIEWPORT` (default 1400x900); for a page that
is not a suite (`panel-frame.html` at 1000x320, say) `HARNESS_NO_SUITE=1`
waits `HARNESS_WAIT_MS` (default 1500) and shoots.

- Visual/lifecycle suite: `http://localhost:8437/test/harness/index.html`
  (32 checks; +2 more with the :8439 server up for the cross-origin image
  route). Runs headless since round 6: `node test/headless.mjs index`
  (SwiftShader WebGL2, ~25 s, 60/60 at round 6). A *hidden* tab still
  starves frames and produces false timeouts (documented in harness
  header), so in a browser it needs a visible tab. Last full run
  **50/50 (2026-08-20, embedded pane, visible)**; 32/32 at 2026-08-12
  before the tier-0 additions. Two latent test bugs fixed
  that day: the disable check iterated `j.video` over image jobs (TypeError
  read as timeout since Phase 4), and the still-re-render check nudged
  `threshold` 0→0.05, which changes nothing now that the default is 0 —
  both were masked when global feedback animated images under the tests.
- **Totals at round 11 (2026-12-07, headless, all run together on the
  merged tree, at `8891468`):** visual 134, panel 505, strip 90, text 35,
  audio 33 (at the regroup, `b052503`: 134, 482, 90, 35, 33; at the
  sweep, `5d88093`: 136, 472, 90, 35, 33; round 10: 118, 431, 75, 35,
  26). Visual lost the hue's two own checks with the hue; the panel
  gained the select row's, the hue's removal and the regroup's, then the
  ribbons · passes pad's (+10) and the scale · speed pad's (+13). `node test/headless.mjs lift` prints the
  lift matrix (a reference page, not a suite; about a minute, run alone). The per-suite notes below are older: the
  audio suite's comb, follower and gated-exciter tiers and the panel
  suite's MIDI checks are gone, and the audio suite gained resting-state
  and determinism checks at John's defaults.
- Audio suite: `http://localhost:8437/test/harness/audio.html` — tier 1 (pure
  DSP, incl. the comb's tuning/decay/reset) + tier 2 (both engines + feedback
  layer through OfflineAudioContext) are fully deterministic, 34 checks; tier 3
  ("run live tap tests" button) adds 9 live-tap checks incl. tap permanence and
  re-tap reuse. Last full run: **43/43 (2026-08-13)**. Unlike the visual suite
  it is immune to pane visibility (offline rendering). Tier 2b is the set that
  matters most now: it pins **conservation** (`bodyMix 0` → the apparatus is a
  wire, corr 0.9999) and **envelope correlation ≥ 0.7** at the defaults, so the
  failure that produced "it sounds like a synth" can't recur silently.
- Text suite: `http://localhost:8437/test/harness/text.html` — 35 checks,
  pure DOM (no rVFC, no GL, no AudioContext), so it is deterministic and
  likewise immune to pane visibility. Tier 1 checks the scramble grammar as
  a pure function (glyph conservation, barrier integrity, grapheme
  handling); tier 2 drives the module page-wide against a synthetic
  document (prose, navigation, form values, live CSS, contenteditable);
  tier 3 asserts the registry calls it on the sweep, both toggles, and the
  debounced `textMin` drag. Last run: 35/35.
- Panel suite: `http://localhost:8437/test/harness/panel.html` — 62 checks,
  pure DOM and likewise pane-immune. Tier 1 is the control table and the
  value helpers as pure functions (every stored param has exactly one row,
  every row has hover copy, every numeric default sits on its own slider
  grid, clamping/snapping/format, how saved defaults resolve). Tier 2 drives
  the **shipped** panel inside an iframe: `panel-frame.html` *fetches*
  `source/panel/panel.html` rather than copying it, so the markup under test
  can never drift, and stubs `chrome.storage.local` so the suite reads
  exactly what the panel wrote. Last run: **62/62 (2026-08-20)**.
- Extension: chrome://extensions → Load unpacked → `source/`. Reload after
  edits; Chrome writes `source/_metadata/` (gitignored).
- Proof-of-interception tricks: invert/hide `canvas[data-deflection]`;
  `__deflection.registry.stats()` from the CORRUPTION console context
  (route counters, audio tap counts, swapped-caption count).

## John's manual checklist (needs real Chrome; not yet all exercised)

Rewritten for round 9 (2026-12-06): the MIDI, span / soft barrier, follow
and comb items went with their features. Round 11's items come first.

- **Round 11, first.** Reload the extension from `source/` on branch
  `round-11`. Stored values beat code defaults: if anything looks off
  (an old edges value now means something stronger), press **default**.
  - **The lift on YouTube.** On a watch page, with the strip open (the
    mixer) and then folded (the rail), scroll to the very end of the
    comments: the last comment should clear the strip, and the page
    should not jump while you rest there (wait past a few 2 s ticks, and
    let more comments load). In DevTools a `<deflection-lift>` element
    sits as a child of `<html>`; it should be gone in fullscreen and come
    back after, and gone with the home set to window.
  - **Edges through both halves** on real footage. Right: fills should
    drop out over most of the half, until only the strongest outlines
    shred at the far end — no stretch where it reads as off. Left: the
    outlines should start holding just left of centre, until only flat
    areas tear at the far end. Judge the two constants (`EDGE_GATE_SPAN`
    0.25, `EDGE_GATE_CURVE` 2 in `pipeline.js`): too much at either end?
  - **Follow motion over its new travel** (0–0.5): is the 0–0.25 you work
    in comfortable at half the slider, and is the top still useful? Then
    **switch feedback off**: the row should stay; raise it on a playing
    video — the whole picture sorts for under a second, then the sort
    contracts onto what moves. Is that first second acceptable?
  - **The sweep's three pads under a hand.** **direction · curl** (the round one
    in flow; its radius reads outward since 2026-12-12): at the very
    centre the sort runs straight the way the needle points (top = up,
    right = right), the needle still shows the bearing and the `c` field
    reads 0, and the scale · speed pad under it should fold away whole;
    draw outward — the ribbons curl, all current at the rim. Focus it
    and try the arrows: ←/→ turn, ↑ moves out (curl goes UP), ↓ in. **dry · wash**: right
    brings the words back, up raises the wash; switch smear off in the
    Audio engine — the pad should stay, move only sideways, its `w`
    field gone. **wobble**: see the ear item below. The needle, the
    dead centre, the captions (`°`/`c`, `d`/`w`, `r`/`d`), the dots
    resting half off the edge and "level" gone from the face are calls
    made for you to overrule.
  - **Red, green and blue** on a playing video and on images: each down
    to 0 (cyan, magenta, yellow), each up to 2 (burns out); then push the
    **split** pad off centre and ride red again — the displaced red image
    should go with it. Double-click each: exactly as before. (The hue is
    gone; a preset saved with one still loads, the hue ignored.)
  - **The ribbons · passes pad** (the sort column's last row, under
    jitter). Walk the corners: bottom edge = no sort at any ribbon
    length; top-left = short ribbons fully sorted; top-right = your rest
    (256, 64), where the dot should sit at **default**. Ribbons runs on a
    log axis: the middle of the pad is 16, each doubling the same travel
    — does the spread of lengths land where your hand expects? Arrows:
    → from 1 steps one, near the top a press moves about 14.
  - **The scale · speed pad** (in flow, between the direction · curl pad
    and flow mode). Flow scale runs on a log axis: the left half is
    about 1–4, where you play it; the middle is 3.5. Bottom edge =
    frozen shapes; up, they change faster. At **default** the dot sits
    in the lower left (2.5, 0.045). Bring the direction · curl point to
    the centre: this pad should vanish whole and flow mode rise to sit right
    under the round pad; draw outward and it comes back between them. Two
    pads stacked, one round and one square: easy to tell apart?
  - **Flow scale at 8–12 on footage** (the scale · speed pad's right
    third): the grid of swirls should be gone. Look for stretched channels where the warp squeezes cells, and
    for the morphing drifting along tilted axes — acceptable?
  - **The wobble pad by ear — the far corner at low volume first** (8 Hz,
    full depth runs the echoes backwards for part of every cycle: a harsh
    pitch-and-reverse warble). Walk the corners: slow and deep, fast and
    shallow, fast and deep. The rate runs on a log axis: the left half of
    the pad is 0.1–0.9 Hz, where the slow drift lives.
  - **The engines**: find sort by (first in the Video engine) and edges
    right under it (there since 2026-12-12), clear
    buffer (beside clear min s / max s; gone with feedback off) and tail
    (under smear in the Audio engine). With the Video engine open it
    should be one column of seven rows. **Ribbons, sort passes and flow
    mode are back on the face**: ribbons and sort passes as one pad under
    jitter at the bottom of the sort column, which fills seven of its
    eight cells.
  - **Flow mode at the foot of the flow column.** It should stay in view
    whatever the pad does. Bring the aim pad's point to the centre (curl 0):
    flow mode now sits right under the round pad. Flip facets ↔ paths:
    with the direction on 0, 45, 90… nothing should change (the tip says
    so); turn the bearing off a multiple of 45° and facets should step
    while paths glides. Then draw the point outward — the scale · speed
    pad comes back above flow mode — and compare the two as currents.
    Does the round pad stay put under your hand the whole time?
  - **Select rows**: blend, sort by and flow mode show their choice in
    the dropdown only, with blank space to its right; in a narrow mixer
    column "brighter" and "saturation" should show whole.

- **Round 9, first.** Reload the extension from `source/` on branch
  `round-9-cuts`. Stored values beat code defaults, so press **default**
  to hear and see the new resting state. A preset saved before the round
  still loads; its dead keys are ignored.
  - **The new defaults by ear:** dry 0, body amount 2, level 0.75, wobble
    0.01 — is this the gallery sound? Ride **dry** up on a talking head:
    the words should come back through the wash. Ride mix and wobble.
  - **The regrouped panel under your hand** (as round 9 left it; round
    11 moved sort by, clear buffer and tail to the engines, made direction
    and curl one pad and dry and level another, then put jitter under
    follow motion and brought ribbons, sort passes and flow mode back to
    the face, then made ribbons and sort passes one pad and flow scale
    and flow speed another — see above): sort (amount · sort by ·
    jitter · edges · follow motion), flow (direction · flow · flow scale ·
    flow speed — scale and speed should fold away at flow 0), feedback
    with **clear** as its last row, and one audio column (mix · dry · tail
    · level · wobble). Open the Audio engine and switch smear off: tail,
    level and wobble disappear from the main column — acceptable, or
    should the switch go (level 0 does the same)?
  - **The strip as the default:** with nothing stored for *panel lives in*
    (or set to `bottom strip`), every page carries the rail. No MIDI
    prompt or console violation on any site. Check the kiosk profile: a
    profile that should not show the rail needs `panel lives in` set to
    `window` once.
  - **The lift:** on a YouTube watch page, a news article and a search
    page, scroll to the very end with the rail and then with the mixer —
    the last content should clear the strip (`<html>` carries
    `padding-bottom` and `scroll-padding-bottom`; on YouTube, since
    round 11, a `<deflection-lift>` spacer instead of the padding). Shorts, TikTok and
    Twitch should look exactly as before (covered). Fold and unfold at the
    bottom of a long page; fullscreen a video and exit; switch the home to
    window and reload: `<html>` should have no leftover style. On
    github.com with DevTools open: no CSP violation from the lift.
    Navigate YouTube home → Shorts → back: the lift comes and goes.
- **Round 10: zoom and twist** on a playing video with feedback on. The
  **zoom · twist** pad in the transform column: push up — the trail
  should grow outward from the centre, the tunnel coming toward you;
  down — it sinks to the centre; right — it turns clockwise; a diagonal
  is the spiral. With drift too, the spiral's eye slides. Borders should
  show the fresh frame, not streaks. Try it at trail 0.81 and near 0.999:
  is the whole pad usable at the first, and is the inner fifth too
  twitchy at the second? Does a long zoomed trail read as glow or as
  mush? Double-click the pad: both back to 0, and the picture is exactly
  the round-9 one. Switch feedback off: the transform column disappears.
  **The drift pad:** push right — the trail should now go right (it was
  mirrored); at rest the dot sits right of centre and x reads 0.0025.
- **Round 10: mirrors** on a playing video and on a page of images.
  **mirrors** at 1: the right half on both sides; turn **mirror angle**
  to 90 (the bottom half), 180 (the left), 45 (a diagonal — the corners
  should show picture, never black). 2: four-way. 3 and up: a
  kaleidoscope; turn the angle and the figure turns clockwise. Back to 0:
  the angle knob folds away and the picture is exactly as before. With
  the sort and a zoom · twist spiral underneath, the fold should stay
  perfectly symmetric. Is 8 enough? Do the bounced corners on a wide
  video bother you? Pause a video and turn the angle: nothing moves until
  it plays (known). Images should re-fold at once.
- **Round 10: colour** on a playing video and on a page of images (the
  hue knob that headed it was removed in round 11). **split**: push the
  point right — red fringes to the right, blue to the left; push up — red
  up. Is ±0.05 the right reach? With mirrors on, the figure
  should stay symmetric with the fringes inside it. Double-click each:
  the picture is exactly as before. Six columns: at your width all in
  view; on a laptop the lane scrolls to reach colour and audio.
- **The strip on YouTube at your width.** **The rail:** 40 px along the
  bottom with the `CORRUPTION ▴` tab standing above its right end; a click
  on the title or a gap unfolds it, a click on a chip or a preset does
  only that; the tab folds and unfolds without taking focus from the
  player; the A/B latches on a click and compares while held past 600 ms;
  the four chips drop their medium; Ctrl+Shift+P folds and unfolds;
  fullscreen hides the strip and the tab. **The mixer:** sort · flow ·
  feedback · transform · colour · audio across your width with no
  sideways scroll from 1634 (it scrolls at 1512 and under);
  the prefs line wraps inside the cluster; `engine ▸` on a title line
  unfolds a captioned column; hovering a row shows a bubble beside it
  (none on the rail); the audio status line under AUDIO names sources on
  a playing video (the stats plumbing content script → service worker →
  panel is untested outside the harness); the toolbar badge reads ON and
  clears on Ctrl+Shift+D; how badly the rail and the mixer sit over the
  player's own controls.
- **The window and the side panel.** Set `panel lives in` to `window`,
  Ctrl+Shift+P: it opens as the column at 400 × 720. Drag it wide (≥ 900
  px and at least 2:1): it becomes the mixer, and tall again the column,
  the `engine ▸` disclosures moving with it. Close it and reopen: the same
  place and shape. Leave it a minute (the service worker sleeps) and click
  the icon: it focuses the window rather than opening a second. Then
  `side`, close, Ctrl+Shift+P: the column; does the side panel open, does
  a second icon click close it?
- **A strict-CSP site (github.com)** with the strip as home: if the page's
  Content Security Policy refuses the extension's iframe, the strip should
  remove itself within 8 s, leave the page as it was, and the icon and
  shortcut then open the window.
- Visual suite re-run in real Chrome (the embedded pane starves rVFC and
  can't adjudicate it; headless Chrome runs it green since round 6, on
  SwiftShader rather than your GPU).
- **The boot guard (Errors page stays empty).** At chrome://extensions,
  open CORRUPTION's **Errors** and clear them. Then, without touching the
  extensions page again, reload a YouTube tab, play a video, click through
  to two or three suggested videos (the navigations YouTube prerenders) —
  the piece should bend each as usual. Back on the Errors page the list
  should still be empty: no *Unsafe attempt to load URL … content/main.js*
  or *… strip.js*. (Reloading the extension under an open tab and then
  using that tab is the other case; it should stay quiet too.)
- **Sort by and direction** on real footage. Sort by: hue on a colourful
  video (colour bands stratify), saturation on a talking head (the vivid
  rises over a grey set), red/green/blue on the same frame; then amount
  low — the dark barrier should hold alike under every key (sort by is
  in the Video engine since round 11). Direction (the bearing of the
  direction · curl pad since round 11; the knob questions below are
  round 8's): flow at 0, turn the knob slowly — facets jumps in 45° steps, paths
  glides; 90 sends the bright to the right edge, 180 hangs it from the
  bottom. Flow back to 0.5: the swirls' whole pattern turns. In the mixer,
  is the 24 px knob readable, is drag-up = clockwise right, and is 2 px per
  degree the right rate?
- **Edges** on real footage (round 8's item; the values are on the old
  scale — round 11's edges item above replaces them). Outlines and texture
  shred to the right, fills tear to the left; then follow motion up too —
  only moving edges go.
- **Clear buffer** on a playing video with feedback on: click **clear** in
  the Video engine (round 11; it was the feedback column's last row) — the trail wipes to a clean frame at
  once on every video on the page, and builds again. Reload the page:
  nothing clears on load.
- **The feedback blend** on a bright moving video: feedback on, switch
  blend to screen and then add, and ride blend amount — the trail should
  read over light material where brighter hid it; add should burn toward
  white with blend amount as the leash, and true black should still hold;
  try mix below 1 (an echo) and at 1 (a freeze-fade pulse).
- Audio plumbing: page mute/volume through the chain; a cross-origin-audio
  site stays untouched w/ console log.
- Visual: fullscreen/theater tracking, 5× SPA navigation canvas-leak check,
  DRM trailer untouched, 30-min GPU-memory flatness (rides Phase 6 soak).
- Text mode — **the aesthetic call is the only thing left**: flip
  `textScramble` on and browse (its reach is fixed at 8 since 2026-10-11). The grammar
  is covered by the synthetic suite, and the write mechanism was checked
  against live YouTube (zero childList mutations from a `nodeValue` write,
  no Polymer revert within 2 s — see site-notes). What remains for real
  Chrome is a signed-in home feed and an Instagram feed: watch for text
  flickering between real and scrambled on re-render, confirm typing in
  search stays clean, and confirm the toggle and Ctrl+Shift+D put
  everything back.

## Conventions

- Vanilla JS ES modules, no bundler, no dependencies. GLSL as template
  literals; any DSP as pure chrome-free modules (that's what makes it testable).
- Every phase/iteration = one commit, made only after its harness gate runs.
  Commit messages explain the *why* and record verification results.
- documentation/: parameters.md (knobs, shader/DSP mapping),
  site-notes.md (per-site quirks), this file (plan/status/handoff).
