# CORRUPTION — Design review, round 1 (heuristic evaluation)

**Date:** 2026-10-12. **Method:** Nielsen heuristic evaluation, four
independent reviewers, each walking ten stranger tasks against the shipped
panel (screenshots at the 400×720 popup size, `source/panel/defs.js`,
`source/panel/panel.js`, `documentation/parameters.md`). Reviewers did not
see each other's reports; walk order was varied to reduce anchoring. The
yardstick is John's copy of Nielsen's ten heuristics
(`~/Reference/Usability Heuristics/`). Severity is Nielsen's 0–4 scale.
**Agreement** counts how many of the four reviewers raised the finding
independently; it is the strongest signal in this document.

**The user:** the stranger, not John (decided 2026-10-12). The panel is an
instrument and the interactivity is integral to the piece. John's expert
surface stays reachable but is the second user.

**The tasks walked:** (1) install, open YouTube, understand this thing is
the cause; (2) find the panel; (3) calmer without turning off; (4) wilder,
find the knobs that change the most; (5) turn off only the text; (6)
something went wrong, put it back; (7) learn what one knob does unaided;
(8) make an audible change and connect gesture to result; (9) save a
setting, later return to shipped defaults; (10) leave, and know it is off.

**Status of every finding below: open.** Nothing has been changed yet. The
next round is John's think-aloud evidence from two art crawls, which
outranks any heuristic here, then one merged list, then fixes.

---

## Findings, ranked

### 1. Nothing outside the panel says the piece exists, is the cause, or is on

**Heuristics** 1, 2, 10 · **Tasks** 1, 2, 10 · **Severity 4** · **Agreement 4/4**

Every stranger meets this on first contact, and there is no workaround
short of already knowing what they installed. A store installer sees
YouTube broken and the words unreadable and blames the site or their GPU.
After Ctrl+Shift+D nothing confirms the off state except the page itself.

*Evidence.* `manifest.json` has `"action": {}` with no `default_title`;
nothing in `source/` calls `setBadgeText`, `setIcon` or `setTitle`, so the
toolbar icon is identical on and off. No first-run screen, no in-page UI.
The master switch is a row labelled `enabled` whose only readout is
"on"/"off" inside a window the stranger has not found. The panel's title
is the only attribution anywhere. Chrome parks new extensions behind the
puzzle-piece menu; Ctrl+Shift+P appears only in parameters.md.

*Proposed fix.* Put state on the action icon (badge "ON" or a dimmed icon
when off) and a `default_title` that names the piece and says "click to
play, Ctrl+Shift+D pauses". On the first page after install, one
dismissible in-page mark: "CORRUPTION is bending this page. Click the icon
to play it." Never repeated. At the kiosk, open the panel alongside on
launch rather than behind the browser.

*Trade-off.* Against minimalism (8) and the piece's purity, which wants the
page to appear simply broken with no seam. The one-time mark and the badge
are the smallest intrusion that makes tasks 1, 2 and 10 possible at all.

### 2. "set defaults" sits beside "restore defaults", same word, opposite effect, no confirmation, and silently redefines the only way back

**Heuristics** 3, 5, 9 · **Tasks** 6, 9 · **Severity 4** · **Agreement 4/4**

One click the brief invites the stranger to make ("save a setting I like")
makes every later "put it back" gesture, including double-click-a-row and
the tooltip copy, return to their own state. The way to the shipped piece
becomes a two-step (clear saved, then restore defaults) through a button
that only appears after the damage and whose label does not say what it
clears. A stranger also reads "set defaults" as "set to defaults", so the
panic click on the wrong twin locks the wreck in.

*Evidence.* `panel.html` footer: two adjacent, identically styled buttons.
`panel.js` `btnSet` writes `userDefaults` immediately and flashes "saved"
for 900 ms; `btnRestore` then resolves every row through the saved set;
`btnClear.hidden = !saved`. parameters.md documents the ritual ("hit
'clear saved' first, then 'restore defaults'"). `btnRestore` is the only
one of the three buttons that does not flash, and nothing captures the
pre-restore state, so the global restore has no feedback and no undo.

*Proposed fix.* Two always-visible, plainly named actions, "back to my
saved" and "back to original", with original never redefinable. Demote
"save as my default" visually (secondary style, bottom of the block) and
have it show when it was saved. Flash "restored" on restore and offer a
transient undo for about ten seconds using the existing `flash()` helper
and a pre-restore snapshot.

*Trade-off.* One more button against minimalism (8), and a reversible
save rather than a modal confirmation, because a confirmation on a routine
action trains click-through (5 resolved by reversibility, per 3).

### 3. There is no "how much" handle, and the one expressive knob runs backwards under a programmer's name

**Heuristics** 2, 6, 7 · **Tasks** 3, 4 · **Severity 3** · **Agreement 4/4**

Every stranger's first intent is "less" or "more". Today calmer means
three knobs in three directions: `threshold` right (inverted), `audio mix`
left, `text min chars` right. The layout gives no cue which rows are the
dials; the claim that threshold is "the single most expressive knob" lives
only in its tooltip, on the third of seventeen identical rows.

*Evidence.* `threshold` at 0.05, handle hard left, tip "1 leaves the frame
untouched", so pushing right calms it and "wilder" has 5% of travel.
`temperature` (the other strongly visible knob) is explained as "fraction
of pair verdicts inverted per pass".

*Proposed fix.* One `intensity` macro row at the top of Video (and a
global one under `enabled`), right = more, driving threshold inversely and
temperature or flow forwardly. Leave the raw rows beneath for John.
Alternatively, a direction cue on threshold ("← more").

*Trade-off.* A macro can disagree with its underlying knobs (4) and adds a
row (8). Without it the gesture-to-result link, the core of the instrument
framing, does not exist.

### 4. The resting state pins most sliders at their ceilings, so "wilder" has nowhere to go

**Heuristics** 7, 3 · **Tasks** 4, 8 · **Severity 3** · **Agreement 3/4**

Handed an instrument, the stranger can only turn it down.

*Evidence.* At maximum in the shipped defaults: `sort passes` 64/64,
`streak` 256/256, `max res` 1920, `reset min s` 30, `reset max s` 60,
`audio mix` 1.00, `direct` 1.00, `fb tail` 0.999, `max taps` 8,
`sustain s` 12, `drive` 1.00. What remains to push (`temperature`,
`flow amount`, `body mix`) is not marked as the playable set.

*Proposed fix.* For the two or three performance knobs, either widen the
range so the default sits mid-travel, or mark them visually as the front
panel and accept that the rest are caps. Caps and timing rows (`max res`,
`max videos`, `reset min/max s`, `image anim cap`, `max taps`) belong in a
collapsed "engine" group.

*Trade-off.* A wider range invites values John never tuned (5); the clamp
and per-row restore fence it.

### 5. Forty-plus rows of equal weight; the four playable knobs look like `reset min s`

**Heuristics** 8, 6 · **Tasks** 3, 4, 5, 7 · **Severity 3** · **Agreement 4/4**

The first view ends at `max res`; Text and Audio, two of the four mediums,
are below the fold with no indication they exist. `text scramble`, the one
toggle a reader needs in a hurry, sits around 950 px down a 1737 px page
in a 720 px window.

*Evidence.* `02-full-page.png`; `DEFS` has no primary flag; no section
index, jump links or scroll cue.

*Proposed fix.* Collapse each section to its toggle plus two or three
primary rows with "more" disclosing the rest; put the four section master
toggles (video feedback, image feedback, text scramble, audio) in the
global block beside `enabled`, each jumping to its section; or a sticky
section strip at the top.

*Trade-off.* Duplicated controls (4) and John's full surface one click
further (7); the harness still sees every row.

### 6. The vocabulary is the author's, in labels and in tips

**Heuristics** 2, 10 · **Tasks** 3, 4, 7, 8 · **Severity 3** · **Agreement 4/4**

Task 7 technically passes (hover and read), but what the stranger learns
is machinery, and with thirty seconds and no hover habit the labels read as
a synth service menu.

*Evidence.* Labels: `streak`, `temperature`, `exciter`, `fb tail`,
`fb return`, `fb wobble`, `comb damp`, `drive`, `direct`, `body`. Tips:
"Longest compare-exchange stride, rounded down to a power of two"; "T60 at
the lowest string (55 Hz)"; "Maps to loop gain 0.5–0.95". Several tips
carry changelog ("since the detangle", "the pre-2026-08-13 behaviour")
that means nothing to a visitor. The tooltip box covers the three
neighbouring rows' values.

*Proposed fix.* Lead every tip with one plain sentence of what you will
see or hear ("lower = more of the picture melts"), the author's sentence
second, changelog removed. Plainer labels where cheap (`streak` → ribbon
length, `sustain s` → ring time, `fb tail` → echo length). Render the tip
in a fixed strip at the panel bottom instead of over rows.

*Trade-off.* Consistency with parameters.md and the MIDI sheet (4), and
some author precision (7); keep the internal key as the tip's last line.

### 7. Audio shows "on" even when nothing is being processed

**Heuristics** 1 · **Task** 8 · **Severity 3** · **Agreement 2/4**

On many sites the tap never engages (cross-origin media, past the cap), so
the stranger drags six sliders, hears nothing, and cannot tell "no effect"
from "not tapped". Silence with no cause is the most disorienting failure
an instrument can have.

*Evidence.* `max taps` tip: "beyond the cap, elements play dry"; no status
row for engaged taps anywhere. The MIDI block's "no device" line proves the
status pattern already exists in the panel. Three stacked gains
(`audio mix`, `direct`, `body mix`, all at 1.00) with overlapping meaning
compound it.

*Proposed fix.* One status line under the Audio divider ("2 sources
tapped" / "this page's audio can't be reached"), sourced from the registry
stats the console already exposes. Demote `direct` (kept "for comparison")
and give `body mix` a plain name.

*Trade-off.* Status copy is noise for John (8); one line earns its place
because it changes what the user does next.

### 8. The panel's gestures are hidden, and a double-click on the slider silently resets the row

**Heuristics** 6, 5, 3 · **Task** 7 · **Severity 2** · **Agreement 2/4**

*Evidence.* Double-click-to-restore, typed values, arrow stepping and the
MIDI ⊙ exist only in hover copy (`ROW_HINT`, `NUM_HINT`). The `dblclick`
handler excludes only the number field, so two quick clicks on a thumb to
nudge it reset the parameter. With `tooltips` off (persisted) there is no
help at all. Typed out-of-range values clamp with no notice.

*Proposed fix.* Exclude the slider from the row double-click; a one-line
legend under the title ("hover for help, double-click a label to reset");
flash the row when a typed value clamps.

*Trade-off.* One legend line (8).

### 9. Greyed rows give no reason

**Heuristics** 1, 6 · **Tasks** 7, 8 · **Severity 2** · **Agreement 3/4**

*Evidence.* `comb damp`, `fb clear s/min/max`, `image fps`,
`image anim cap` render at 0.35 opacity (`.row.inert`); nothing says that
`body` → comb or `fb clear` → on revives them.

*Proposed fix.* Indent dependent rows under their trigger, or show the
gating condition as a muted suffix in the value cell ("comb only").

*Trade-off.* One more row look (4).

### 10. Forty-plus ⊙ buttons with no MIDI device present

**Heuristics** 8, 6 · **All tasks** · **Severity 2** · **Agreement 2/4**

*Evidence.* ⊙ on every row while the MIDI block reads "no device"; one
click arms a learn that waits forever.

*Proposed fix.* Hide the ⊙ column until `midi-status` reports a device or
an "assign MIDI" mode is entered.

*Trade-off.* John plugs in before mapping (7); trivial.

### 11. "set defaults" is the wrong word for "save", and nothing says settings already persist

**Heuristics** 2, 1 · **Task** 9 · **Severity 2** · **Agreement 1/4**

The stranger looking for "save" will not find it under "defaults", and
does not know the panel already remembers every move, so may fear closing
it. Folded into finding 2's rename, plus one status line ("changes are kept
automatically").

---

## What the four reviewers agreed the stranger most needs

All four closings converged on the same three things, in their own words:

1. **A seam.** Somewhere outside the panel, a sign that a thing called
   CORRUPTION is doing this, with a name, a way in, and a way off. Today the
   instrument begins playing before anyone knows there is an instrument.
2. **A handle.** Three or four knobs that visibly are the piece, sitting
   mid-travel so they can be pushed both ways, whose direction matches
   intuition, and which answer within a second. Everything else behind a
   fold John still owns.
3. **A safe way to break it.** One primary restore that cannot be
   redefined by a misclick, a clearly secondary and reversible save, and a
   reply from the panel about what it is acting on, so that silence or a
   black frame is never a mystery.

## Trade-offs this review takes on purpose

- **Seam vs purity.** The piece's concept wants no in-page UI. The review
  recommends the smallest seam (badge, one-time mark) rather than none,
  because without it the stranger cannot complete the first task. This is
  John's call to make, and it is the one finding where the concept might
  legitimately overrule the heuristic.
- **Macro vs honesty.** An intensity macro is a second route to the same
  state. It is recommended because it is the only route the first user
  will take; the raw rows stay canonical.
- **Front panel vs full surface.** Collapsing sections costs John a click.
  The harness continues to assert every row exists, so the expert layer
  cannot silently rot.

## Next

1. John brings the two art-crawl observations as evidence against this
   list: anything observed in the room outranks anything inferred here.
2. Merge into one ranked list; fix the painful items first (findings 1–3
   are the release blockers), re-run the panel harness after each, and
   re-run this heuristic pass on the revised panel.
3. Log verdicts here as findings close, with the trade-off chosen.

---

# Round 2: room evidence merged (2026-10-12)

John's observations from two art crawls and from his own use, including an
unplanned live use during a lecture performance, merged against round 1.
Room evidence outranks the heuristics; where it confirms a finding the
severity stands or rises, where it adds something the reviewers could not
see it is a new item, and where it answers a question the review had
deferred it is logged as a decision.

## Who the user turned out to be

- The people who **played** were synth-literate: music or video
  synthesizer users. Not technical people, but people who know what a
  wet/dry, a mix, a decay and a threshold do. Design language follows from
  this: **instrument conventions are allowed, programmer vocabulary is
  not.** This resolves round-1 finding 6 (vocabulary) toward synth terms,
  not toward plain English.
- The people who resonated with the **concept** read it as activism. That
  argues for portability and usability over everything: the extension as
  the release form, installable by anyone, and a first-run seam so they
  know what they have.
- The piece is also **a live performance tool with zero setup**: John
  played it through an Alan Watts video, subtle and intelligible at first,
  rising to fully washed out by the end. Smooth, continuous control over
  intensity across minutes is a real use, not a hypothetical one.

## The merged list, ranked

### M1. The on/off toggle is the piece's key gesture and it is a tiny checkbox

**Room evidence.** "The ability to instantly toggle it off, see the
original video, and toggle it back is what makes the piece click for
people." `enabled` is the most important control and it is extremely
small and hard to reach.
**Severity 4.** New; the reviewers rated `enabled` only for feedback, not
for size. The A/B is how strangers understand the work at all.
**Direction.** One large, unmistakable A/B control at the top of the
panel, a hold-to-bypass gesture as well as a latch, and the same control
reachable outside the panel (badge, shortcut shown on screen; see M3).

### M2. The preset system allowed the worst-case slip, and it happened

**Room evidence.** Settings drifted somewhere ugly over the night; John
went to restore defaults and pressed "set defaults". Round-1 finding 2,
confirmed in the room at the worst moment.
**Severity 4.**
**Direction.** Original is immutable and always one click away. Named
preset slots replace the single hidden snapshot. Every restore flashes
and has an undo. Save is visually secondary and reversible.

### M3. The panel does not say what it is, what it is for, or what to do

**Room evidence.** First glance reads as visual clutter. Round-1 findings 1
and 5 confirmed.
**Severity 4.**
**Direction.** A title line that names the piece and the gesture ("bend
the page, A/B to compare"), sections with far fewer rows in view, and the
seam outside the panel (badge, one-time mark) so the panel is found at
all.

### M4. Video mixes two effects and their setup into one list, and the visible effect has the least control

**Room evidence.** Two effects are going on: the pixel sort (the visible
one) and the temporal feedback. Their controls are interleaved with
engine setup (sort passes, streak, reset min/max, max res, max videos).
The sort offers density, speed and type, which are not what people reach
for; people want direct control over the distortion. The most responsive
controls are `threshold` and `motion gate` because they act as wet/dry.
There is a feedback toggle but no toggle for the whole video effect, unlike
text and audio.
**Severity 3**, confirmed and sharpened from round-1 findings 3, 4 and 5.
**Direction.** Video becomes three groups: **Sort** (front: threshold as
the wet/dry it already is, motion gate, then flow), **Feedback** (its own
toggle, decay, drift, reset), and **Engine** (collapsed: passes, streak,
res, max videos). Add a whole-video toggle beside the text and audio ones.
**Effects queue (not UI).** More direct handles on the sort itself: what a
"distortion amount" knob would be is an effects question, logged below.

### M5. Feedback reads as subtle because it only survives where the frame goes dark

**Room evidence.** People reach for feedback expecting something drastic
and see little; it mostly smooths harshness. John would not mind it being
intense and does not remember the original intent.
**What the code says.** The composite keeps history only where
`history × decay` is brighter than the incoming frame (how-it-works 2.4),
by design: it was built to persist damage the way a corrupted codec
reference frame does, clearing at keyframes (proposal, "Temporal
feedback"). So it is invisible over bright, moving footage and dramatic
only over dark regions, which is what "requires transparent sections"
describes.
**Severity 3**, an effects finding surfaced by the UI work, exactly the
feedback loop build-plan predicted.
**Effects queue.** Give feedback a blend the player can push: a mix amount
that is not brighter-wins (additive, screen, or a straight crossfade with
history), so intensity is a knob rather than a property of the footage.
The codec-faithful brighter-wins mode stays as one setting.

### M6. Image feedback is removed

**Room evidence.** "Basically pointless, I always have it off."
**Decision (John, 2026-10-12): remove `feedbackImage`.** Images keep
straight sorted stills. Remove the param, its row, its harness checks and
its documentation in one commit; the dead code path in image-job.js goes
with it. Image fps and anim cap go with it if nothing else uses them.

### M7. Text scramble needs a fast, obvious toggle

**Room evidence.** People like it, and they need to switch it off to read
and navigate, then back on. Round-1 finding 5 (below the fold) confirmed.
**Severity 3.**
**Direction.** The four medium toggles (video, images, text, audio) in a
row at the top under the A/B, each also a shortcut.

### M8. Audio has the same mixing problem, and sounds the same all night

**Room evidence.** An electronic musician read some of the audio knobs
intuitively, but effects and setup are interleaved as in video. Audio is
John's favourite part and still offers little control: it is a resonator
and a delay by design, and the result is one ambient sound regardless of
the video. The only way to make it differ is to let the direct signal back
in, which defeats the point once it becomes intelligible. John uses only
the modal body and the continuous exciter; the gated exciter "sounds like
distortion"; he does not remember the comb.
**Severity 3**, confirmed from round-1 findings 6 and 7, plus the
coherence-versus-specificity tension build-plan already names in the
audio A/B.
**Direction (UI).** Audio becomes **Body** (front: body mix as the
identity dial, sustain, drive), **Smear** (its own toggle, tail, return,
wobble), **Engine** (collapsed: taps, clears, exciter, comb damp). A
status line saying what is tapped (round-1 finding 7).
**Effects queue.** The body is fixed, so every source excites the same
chord. For it to sound different per video without re-admitting the direct
signal, something in the apparatus has to follow the source: the body's
tuning tracking the source's dominant pitch, the exciter's drive following
the source envelope more strongly, or a small set of bodies the player
chooses between. This is the A/B's successor question.
**Pending A/B, John's call:** comb body and gated exciter are candidates
for removal, but on a deliberate listen, not on memory of one night.

### M9. The panel is a separate window, and vertical

**Room evidence.** It is weird that the panel opens as another browser
window; is that how extensions work? A horizontal strip under the browser
window might be more intuitive than a vertical column beside it.
**What the code says.** An extension's UI is web pages, and Chrome gives
them several homes: an action popup (closes on blur, so useless as an
instrument), a separate window (what ships; chosen because Web MIDI
permission is per-origin and persists there), a **side panel** (docked
inside the browser window, Chrome 114+, same origin so MIDI persists too),
or an overlay the content script injects into the page itself.
**Severity 2** for the window itself; the layout question is bigger.
**Direction.** Two candidates to prototype: a side panel (docked, vertical,
no window management), and an in-page bottom strip laid out horizontally
like a mixer, which is the synth-user's expectation and the only way to
get "underneath the video". The strip has costs: it lives inside the page,
so fullscreen and page CSS can fight it. Prototype both against the same
tasks.

### M10. A body-tracking control surface

**Room evidence.** One visitor suggested MediaPipe: no knobs, people just
move. John's read: it trades understandability and control for novelty,
and if the user cannot do the specific thing they want, it is not an
instrument.
**Logged, not scheduled.** If it comes, it comes as another controller
beside MIDI, mapping pose to the same macros, never as the only surface.

## Findings from round 1 the room did not touch

Findings 8 (hidden gestures, slider double-click resets), 9 (greyed rows
without reason), 10 (⊙ on every row with no device) and 11 (nothing says
settings persist) stand at severity 2 and ride along with the
restructure.

## The effects queue (surfaced by the UI work)

1. A feedback blend the player can push (M5).
2. More direct handles on the sort's distortion (M4).
3. An audio apparatus that follows the source without re-admitting it
   (M8).
4. A performance ramp: one intensity macro that moves smoothly over
   seconds to minutes, for the Alan Watts case.

## Order of work

1. **M6**, image feedback removal: small, decided, clears a section.
2. **M1 + M2 + M3 + M7** together: the top of the panel becomes the A/B,
   the four medium toggles, and a sane preset row. This is one redesign of
   the global block and resolves four severity-4/3 items.
3. **M4 + M8**: regroup Video and Audio into effect / effect / engine.
4. **M9**: prototype side panel vs bottom strip on the regrouped controls.
5. Effects queue items as John picks them.
6. Re-run the heuristic pass on the result; next room test on the fixed
   task list.

---

# Round 3: heuristic pass on the revised panel (2026-10-12)

Three independent reviewers re-walked the ten stranger tasks against the
panel after M6, the global block redesign and the regrouping landed
(commits "Remove image feedback", "Panel global block", "Panel sections
regrouped"). Same method and yardstick as round 1.

## Round-1 findings, re-judged (consensus of three)

| # | Finding | Verdict |
|---|---|---|
| 1 | No seam outside the panel | **improved**: badge, title, lede and shortcuts; no in-page mark (John's call, open) |
| 2 | set/restore defaults twins | **closed** |
| 3 | No "how much" handle, threshold backwards | **improved**: caps make direction legible; no macro |
| 4 | Sliders pinned at ceilings | **improved**: caps folded into engine; headline knobs still at the rail |
| 5 | Forty rows of equal weight | **improved**: groups, folds, chips; Text and Audio below the fold |
| 6 | Author's vocabulary | **closed** (synth terms) |
| 7 | Audio "on" while untapped | **closed in code**, unverified in a real Chrome |
| 8 | Hidden gestures, slider double-click | **closed** |
| 9 | Greyed rows without reason | **closed** |
| 10 | ⊙ on every row | **closed** |
| 11 | "set defaults" means save | **closed** |

## New findings and what was done

Fixed in the commit "Panel round 3":

- **A slow deliberate click on the A/B did not latch** (3/3 reviewers,
  severity 3). Any press over 250 ms became a momentary compare that
  restored on release. Now any release under 600 ms latches; only a
  longer hold is the compare.
- **`original` beside an A/B that is about the original page** (3/3,
  severity 2). Renamed `default`, row captioned PRESETS, base shown as a
  dot rather than a pressed button.
- **The help strip cost 136 px at rest** (3/3, severity 2). Idle at one
  line; grows on hover as an overlay, never reflowing rows.
- **Audio's wet/dry was folded away as "output" while `dry` led the
  Body group** (2/3, severity 2–3). `mix` now leads Body; `dry` moved to
  Engine.
- Saving over a filled slot reads `replace A` and has undo; saving marks
  the slot as base; cancelling save mode flashes; loading while OFF says
  "switch ON to see it"; chip captions underline on hover and the landed
  header flashes; the images jump lands on SORT; `video` off gates the
  Feedback rows and both mediums off gate Sort; the MIDI hint hides
  without a device.

Held for John (they change what a knob means or put a seam on the page):

- **Threshold shown inverted as an `amount`** (1 − threshold, default
  0.95) so "wilder" has travel and the caps go away. The value cell would
  diverge from the stored key.
- **An intensity macro** driving threshold inversely and jitter or flow
  forwardly, the single "how much" handle the stranger reaches for. A
  second route to the same state; the raw rows stay canonical.
- **The in-page first-run mark.** The remaining half of finding 1.
- **Headline knobs at the rail** (ring time 12/12, drive 1, tail 0.999):
  widening ranges or moving defaults is an effects decision.

## Closing (consensus)

A synth-literate stranger can now find the piece, play it, break it and
recover in thirty seconds, in an instrument's words. What remains is the
"how much" handle and the seam on the page, both John's calls, and the
effects queue from round 2.

---

# Round 4: John tests the branch in real Chrome (2026-10-11)

The first local pass after the cloud session. John loaded the branch, played
the three homes and sent notes; each decided item landed the same day as
its own verified commit. Room evidence outranks the heuristics, as before.

## Decisions taken

- **The strip is the home** (M9 closed). "I prefer the bottom strip to the
  separate webpage approach." Its recorded concerns, re-weighed: covering
  the bottom of the page (the real cost — answered by resting as a 28 px
  rail), fullscreen hiding it (open; a keyboard-summoned overlay is the
  direction if it matters), MIDI in a cross-origin iframe (demoted with
  MIDI itself), CSP/CSP-like refusal (the 8 s failure path), Ctrl+Shift+P
  contention and extension detectability (footnotes). At rest the strip is
  a **transport line** — John's pick over fold-to-tab (the key gesture two
  clicks away) and over always-open-translucent (always over the player's
  controls). No hover-to-unfold, on purpose: the rail sits where a scrubber
  often is. Unfolded, it is a 208 px mixer with sort · feedback · body ·
  smear in view at 1280 px and no sideways scroll (John: video and audio at
  hand without horizontal scrolling; the strip free to grow taller). A
  folded engine costs no column: its disclosure sits on the section's
  title line.
- **Text is a switch.** "Get rid of the text slider and just leave the
  toggle. It's more of an on/off effect anyway." `textMin` is gone; 8 is a
  constant; the Text section went with it; the four chips are the four
  masters, each with its own ⊙. Trade-off: one less control against a
  navigability dial the stranger never understood.
- **Gated controls hide; they do not grey.** "If controls are greyed out
  contingent on a different toggle being on, then those controls shouldn't
  be visible at all until the toggle is on." The gating switch stays as the
  header of the knobs it hides, so the surface unfolds as it is patched (the
  engine-fold gesture everywhere); a switched-off medium's section keeps
  its header and says which chip brings it back. Trade-off: recognition
  (you cannot see that feedback *has* knobs until it is on) for minimalism
  and the instrument feel; mitigated by the switch-as-header.
- **Help is a bubble, nothing at rest.** The help column "is very large,
  takes up a lot of real-estate, and stays present even with tooltips
  off"; "in an ideal world our control panel will be so intuitive that
  tooltips would be unnecessary." John's pick over a single help toggle
  with captions and over no help at all. Heuristic 10 (help at the moment
  of need) and 8 over an always-visible legend (6); the two hidden gestures
  are now only discoverable by hovering.
- **MIDI hides until a controller connects.** "While MIDI should still be
  a feature, it will by far not be the primary mode of operation. Primary
  mode of operation is keyboard and mouse." Its block and every ⊙ wait for
  a device; the chips carry a ⊙ each so every medium stays mappable.

## The finding that is still open: the controls themselves

John, verbatim in substance: the effects were separated from the engines,
but the controls were neither simplified nor changed in how they work; they
were given no more hold over the effect and no more intuitive handles;
the existing list was only made easier to navigate. And: *which* controls a
player needs *when*, and *what* they need to know about them then, should
be re-asked — keeping the feeling of an instrument rather than a control
panel, with the honest caveat that a synthesizer is an instrument with a
control panel.

A first cut, for John to argue with (it is an effects decision, not a
panel one — each line changes what a handle means):

| Effect | Handles, named for the result | Demoted to engine |
|---|---|---|
| Sort | amount (threshold, inverted), flow, wildness (jitter) | flow mode, flow scale, flow speed |
| Feedback | trail (decay), drift (one 2-D pad for drift x/y), follow motion (motion gate) | clear window |
| Body | ring (ring time), drive, mix | body type, exciter, comb damp |
| Smear | tail, level (return), wobble | clears and their timings |

The 2-D drift pad is the one new control form: two sliders become a
direction you push. This sits with open items 2–5 from round 3 (amount,
macro, headline knobs) and the effects queue from round 2; they are one
piece of work.

## Outside the box (John: "think of this extension like a harness on the
internet… it could be a whole overlay")

Logged, not scheduled:

- **A keyboard-summoned overlay** over the page (Ctrl+Shift+P in
  fullscreen): large handles, survives fullscreen, where the strip cannot.
- **Handles on the media itself**: hover a corrupted video and its own
  overlay appears — drag sets drift direction, scroll sets amount. The
  harness idea taken literally; a content-script surface, so a spike, not
  a commit.

## Verification

Headless Chrome via `node test/headless.mjs` (new this round; a background
tab in the app's pane reports hidden and fails a dozen checks for
nothing): panel 218/218, strip 41/41, text 35/35, audio tiers 34/34. Real
Chrome: John's checklist in build-plan.md, rewritten for the strip.

## Round 4b: John's notes on the strip (2026-10-12)

John played the strip on YouTube at ~2000 px wide and sent notes. Each
landed the same day as its own verified commit (four in all; build-plan.md
round 4b). His direction for the round: a detached window that answers to
its own shape, so the player sizes and places it.

### What he reported, and what landed

- **The rail is too small, and so are its targets.** The rail is 40 px (was
  28): the A/B 30 px tall with 13 px state, chip pills 28 px, preset
  buttons ~26 px, the fold button 26 × 26, gaps of 16 px. The harness holds
  every rail target at 26 px or more, at five widths.
- **A click anywhere on the rail should unfold it.** A click on the rail
  that is not on a control unfolds it, the title included; a chip, the
  A/B, a preset or ▴ does only its own job; while the preset row is in save
  mode the click only cancels the save, so one press never does two things.
- **The old CORRUPTION tab helped the strip stand out.** It is back,
  standing on the rail's top edge at its right end: *CORRUPTION ▴* folded,
  *▾* open; a click toggles, it never takes focus, it hides with the rest
  in fullscreen.
- **The mixer leaves most of the width empty; the controls could spread
  out and grow.** The mixer is 240 px (was 208): rows of 28 px, 12 px type,
  a 6 px slider track with a 16 px thumb, 58 px value fields. The effect
  columns spread with the width, `minmax(220px, 340px)`: the sort column
  measures 224.5 px at 1280, 264.5 at 1440, 282.5 at 1512, 336.5 at 1728
  and 340 at 1920, the cap.
- **Bug: *panel lives in* overlaps *flow scale*.** The prefs line
  overflowed the 228 px cluster into the lane. The cluster is 260 px and
  the prefs and MIDI lines wrap inside it. The guard that let it through
  measured only the four containers, whose own boxes never crossed; the
  new one checks that no descendant of the cluster crosses the lane's left
  edge, and with the old rules put back it fails at every width.
- **1280 is not a typical laptop; test wider.** The mixer and rail checks
  loop 1280, 1440, 1512, 1728 and 1920. Not anticipated: at 1280 the
  columns are ~225 px, and with 58 px value fields the threshold slider was
  no wider than its thumb once its *more · less* end captions were in. The
  agent hid the captions below 250 px; John then removed them everywhere
  (below). Each lane row stays a size container, where selects drop to
  11 px under 250 px.
- **A window responsive to its own shape.** Built. The layout follows the
  shape in every home: the strip's frame is the mixer, or the rail at
  40 px; the window and the side panel are the mixer at 900 px wide and
  2:1 or more, else the column, re-laid live as the window is dragged, the
  engine disclosures moving with it. The window remembers its size and
  place (`panelBounds`), and a second open focuses it, even after the
  service worker has slept.

### John's questions, answered (2026-10-12)

- **Could the strip push the page up instead of covering it?** Possible:
  bottom padding on the page root, undone when the strip is removed. It
  fails on apps with their own scroll container, where padding the root
  moves nothing. Declined; the strip keeps covering.
- **Fullscreen hides the strip.** It only matters for the performer, and
  the performer's home is the window on a second screen, as in the lecture
  performance.
- **What is CSP?** Content Security Policy: a header a site sends listing
  what its page may load, including which origins may be iframed. A strict
  one could refuse the extension's iframe. The strip's 8 s failure path
  then removes it, leaves the page as it was, and the icon and shortcut
  open the window instead. Untested on a strict site; github.com is on the
  checklist.
- **Can a page detect the extension?** Yes, because `panel.html` is
  web-accessible — but that is fingerprinting only, not a concern for an
  art piece, and it was already true before the strip: the content
  scripts are web-accessible for their dynamic import.
- **A responsive window.** Built as above: tall is the column, wide is the
  mixer, and it remembers its bounds.

### Trade-offs, stated

- The bigger rail covers 12 px more of the page (minimalism) for targets a
  stranger can hit (user control, error prevention).
- Click-anywhere on the rail is the flexible path; the tab and ▴ stay as
  explicit affordances (recognition over recall).
- Covering, not pushing: the page loses its bottom 40 px at rest and
  240 px open, in exchange for never restyling a page and never breaking
  an app that scrolls its own container.
- **Threshold's *more · less* captions are gone** (John, 2026-10-12: "it's
  confusing for people who know what a threshold is"). Round 3's "caps make
  direction legible" is withdrawn; the direction lives in the tip, and the
  *amount* question (round 3, held for John) is the real answer.

### Open visual notes

- With a MIDI device at 1280 the ⊙ column squeezes the lane's sliders to
  ~30 px and truncates the selects: too little width for MIDI rows at
  1280. Not addressed.
- *CORRUPTION* reads twice at rest: the rail's title and the tab.
- At 1920 the rail's controls end around x = 840 and the rest of the line
  is empty; the mixer's columns stop at the 340 px cap and leave ~230 px
  empty at the right.

### Decisions

Cover, do not push. The default home is deferred until both homes — the
strip and the responsive window — are judged on real use; the strip stays
the default in code meanwhile. The rail is ~40 px with large targets.

### Verification

Headless Chrome, `node test/headless.mjs panel strip text`: panel 299/299,
strip 52/52, text 35/35; audio 34/34 unchanged. Mixer and rail at 1280,
1440, 1512, 1728 and 1920; the window's shapes at 1000 × 320 (mixer) and
700 × 700 (column), with a live resize each way. The remembered bounds and
a strict-CSP site need a real Chrome: John's checklist in build-plan.md.

---

# Round 5: handles (2026-10-12)

## The decision

John's call: **handles first.** Of the candidates for the next step — the
feedback blend (M5), the source-following audio body (M8), an intensity
macro — he chose to answer his own round-4 note before adding a layer: the
groups had been made easier to navigate, but the controls were neither
simplified nor given more hold over the effect. The round-4 table above
was the brief, and it landed in four commits: amount (`1acd69b`), the
drift pad (`8ae1306`), the regroup and rename (`b7b1d34`), and these docs.

## The handles, as they landed

Each effect column now holds only its handles — three or four controls
named for what they do to the picture or the sound. Whatever shapes
rather than steers is filed in the engine, one fold away. Keys, storage,
`DEFAULTS`, presets and MIDI maps did not change; only labels, group
membership, order and tips.

| Column | Handles, in order (key where the label changed) | Moved to the engine |
|---|---|---|
| Video · sort | amount (`threshold`, inverted) · flow · jitter · ribbons (`streak`, promoted from the engine) | flow mode · flow scale · flow speed |
| Video · feedback | feedback (the switch) · trail (`decay`) · drift (pad: `driftX` + `driftY`) · follow motion (`motionGate`) | clear min s · clear max s |
| Audio · body | mix · body amount · ring time · drive | body type |
| Audio · smear | smear (the switch) · tail · level (`audioFbReturn`) · wobble | — (the clears were already there) |

The engines, in order: **Video** — sort passes, max res, max videos, flow
mode, flow scale, flow speed, clear min s, clear max s. **Audio** — body
type, dry, max sources, exciter, comb damp, smear clear, clear fade s,
clear min s, clear max s.

Where it departs from the round-4 cut: *wildness* stayed *jitter*;
`streak` was promoted as **ribbons** (the table had no length handle, and
ribbon length is what you see); trail and the pad now come before follow
motion, so the column reads switch → how long → which way → where; ring
and mix kept their round-3 labels (ring time, mix). Gating stayed keyed, so
a demoted row answers to the same switch as before: the flow shape hides
while flow is 0 and the clear timings while feedback is off, even inside
an unfolded engine.

## The two control forms

Both are driven by the control table in `defs.js`, not special-cased:

- **amount** — an inverted view (`invert: true`). The row shows and takes
  `max + min − v` through the pure `toView` / `fromView` helpers, so for
  threshold it reads amount = 1 − threshold (0.95 at rest) and up is more
  of the picture sorted. The slider, the typed value cell, the arrow keys
  and a MIDI sweep all speak the view; presets, storage, MIDI maps and
  `DEFAULTS` keep `threshold`. This answers the question round 4b left
  open when the *more · less* captions went.
- **the drift pad** (`pad: 'drift'`, `PADS.drift`) — `driftX` and `driftY`
  as one 2-D surface. Push the point and the trail slides that way, faster
  the further out; the cross is (0, 0); up on the pad is up on the
  picture. Drag it, or focus it and nudge with the arrows (shift ×10); two
  small typed fields take exact values; double-click the name or the pad
  restores both; each key keeps its own ⊙. In the mixer it spans two lane
  rows, the two cells its rows used to take.

## Trade-offs, stated

- **A fold away, for columns that read at a glance.** The flow's shape and
  the clear rhythm cost one click now (they are still recognised, not
  recalled, but behind a disclosure) so that every column is three or
  four handles named for the result (aesthetic and minimalist design;
  match between system and the real world: ribbons, trail, follow motion,
  level).
- **Amount agrees with its direction; the value cell no longer matches
  the stored key.** The number now climbs as the effect does (match with
  the real world); the tip says *stored inverted, as threshold* and its
  key line keeps it honest for storage and the MIDI sheet.
- **A new control form.** Two numbers become one gesture — a direction you
  push — at the cost of a form the stranger has not met on this panel; the
  cross, the two fields and per-axis learn keep it legible and playable
  from a controller.
- **The engines grew** to 8 and 9 rows, so an unfolded engine spills a row
  or two into a second column and the lane scrolls sideways only then. The
  effect columns still fit their eight cells (sort 6, feedback 6, body 7,
  smear 5) and stay in view, with no sideways scroll, from 1280 px.
- **A wider label column.** *follow motion* is the widest lane label, so
  the mixer's label column went 88 → 98 px and the sliders give up 10 px.

## Open visual notes

- An unfolded engine's spilled row sits at the top of its own column,
  level with the section titles and with no caption over it.
- With a MIDI device at 1280 the ⊙ column now squeezes the lane's sliders
  to ~20 px (round 4b noted ~30), and the drift pad's square is wider than
  its knob cell, so its fields crowd the pad and the ⊙ beside them. Too
  little width for MIDI rows at 1280, as before; not addressed.

## What is left

- **Headline knobs at the rail** (ring time, drive, tail) and the
  **intensity macro** — still John's, and the *which controls when*
  question rides with them.
- **The layers, in the order John accepted:** the feedback blend (M5)
  next, then the source-following audio body (M8), then the performance
  ramp, then the CSS-scramble toggle, which needs its feasibility read
  first.

## Verification

Headless Chrome, `node test/headless.mjs panel strip text`: panel 348/348
(299 before the round; 312 after amount, 335 after the pad), strip 52/52,
text 35/35. The panel suite pins the new group membership and labels, the
renamed handles' tips, the engines' exact contents in the table and the
DOM, the pad between trail and follow motion with follow motion ending the
feedback column at every strip width, no effect column spilling, and every
lane label on one line. Screenshots checked by eye: the mixer at 1512 and
at 1280 with a MIDI device, both engines unfolded at 1512 and 1920, and the
400 px column.

# Round 6: feedback blend (M5)

## What landed

The first of the layers John accepted after the handles: **the feedback
blend**, answering M5 (the room reached for feedback expecting something
drastic and saw little, because the trail survives only where it
outshines the frame). Two params, two rows at the foot of the feedback
column — `feedbackBlend` (**blend**, a select) and `feedbackMix` (**blend
amount**, 0–1) — and a branch in the composite:

| Rule | `kept` | What you see |
|---|---|---|
| brighter | `max(decayed, incoming)` | today's codec-faithful rule: the trail only over the dark |
| mix | `mix(incoming, decayed, amount)` | a straight crossfade with history |
| screen | `1 − (1 − incoming)(1 − decayed)` | the trail lightens the frame, over light material too |
| add | `clamp(incoming + decayed, 0, 1)` | the trail piles on and burns out |

For brighter, screen and add the amount lerps from the incoming frame (0,
every frame fresh) to the full rule (1); for mix it is the crossfade. The
mask still reads the kept value, so **the dark barrier holds in every
rule**, and the motion trail in alpha never reads the blend. Commits
`8d0ecc6` (the visual suite runs headless — see Verification), `a860383`
(the blend) and these docs.

**The defaults are unchanged.** John's resting state is brighter at amount
1, and at those values the shader evaluates the original `max()` and
skips the lerp: the resting picture is the pre-blend composite. The
feedback column now reads feedback · trail · drift (pad) · follow motion
· blend · blend amount — with the caption, exactly the eight lane cells a
mixer column has.

## What to look and listen for

- **Screen and add over bright footage.** The point of the layer: put a
  bright, moving video up with feedback on, switch blend from brighter to
  screen and then add, and ride blend amount. Under brighter the trail
  vanishes over light material; under screen it should read over light
  material too, lifting the frame toward white without a hard clip (only
  pure white hides it); under add it should pile up fast.
- **Add burns to white.** That is the drastic end the room asked for, and
  the trade-off: on still or slow footage at trail 0.81 any channel above
  ~0.19 saturates, so add at amount 1 can whiten whole regions until the
  next clear. Blend amount is the leash. True black still holds: the
  barrier does not move with the blend.
- **Mix at amount 1 is history alone.** The frame enters only where the
  decayed trail sinks under the barrier, so the picture freezes, fades
  and snaps back to a fresh frame (~1/3 s at trail 0.81) — a pulse, not a
  crossfade. Below 1 it is the classic video-feedback echo. Whether the
  pulse is a gift or a trap is John's call; the code does not argue it.
- Whether brighter stays the resting rule now that the others exist — the
  defaults are John's and did not move.

## Trade-offs, stated

- **Two rows more in the feedback column**, which is now full: the next
  feedback handle has to displace one or go to the engine.
- **A select in the lane.** At 1280 the blend select is narrow and
  truncates its own label (the engine's flow mode does the same); the
  value beside it reads in full.
- **Fidelity is now a setting.** The codec-faithful rule is one of four,
  so the piece can be pushed past what a corrupted stream would do —
  which is what M5 asked for, and why brighter stays the default.

## Verification

Headless Chrome. Recording the visual suite's headless baseline turned up
that its headless failures were never starvation: under `--disable-gpu`
there is no WebGL2 at all (12 passed, 23 failed), and with SwiftShader GL
(`--use-angle=swiftshader --enable-unsafe-swiftshader`, now in
`test/headless.mjs`) the remaining four failures — and five more as soon
as tier 0 grew — were the status lines above the grid pushing the videos
out of the viewport. With the grid above the status block the untouched
head passes 54/54 headless in ~25 s; with the blend, **60/60** — tier 0
gains six checks on the read-back accumulator: rest bit-identical to
brighter at 1 and on `max(decayed, incoming)` (max error 0.062/255);
amount 0 a wire in all four rules; on mid-grey add 231.7 > screen 179.7
> brighter 128.0 > mix at 0.5 115.9, each on its formula; the alpha trail
identical in every rule at amounts 1, 0.35 and 0; determinism. Panel
349/349 (+1: the blend's rows, order, defaults and tips; the gating and
tier-3 checks extended — blend amount now ends the feedback column at
every strip width), strip 52/52, text 35/35, audio 34/34. Screenshots of
the mixer checked by eye at 1280 and 1920.

# Round 7: source-following body (M8)

## What landed

The second of the layers John accepted after the handles: **the
source-following body**, answering M8 (the body is a fixed chord, so every
source excites the same metal and the piece sounds the same all night; the
only way to make it differ was to re-admit the direct signal, which defeats
the point once intelligible). One param, `audioFollow` (**follow**, 0–1),
in the body column after body amount, so the column reads mix · body
amount · follow · ring time · drive — with the caption, exactly the eight
lane cells a mixer column has.

A pitch follower listens to the source (2048-point FFT every 1024 samples,
peak in 55–1000 Hz, gated at 8× the band's median and −55 dBFS, a
subharmonic check for voices whose 2nd or 3rd harmonic outweighs the
fundamental, smoothed ~300 ms, held ~1 s). Its pitch is folded into the
chord's lowest octave (220 Hz → ×1, 330 Hz → ×1.5), sticky by a semitone so
a voice around 110 Hz does not throw the chord across the fold's edge; the
chord moves `ratio^follow` of the way there, gliding (~200 ms), and home
whenever the follower is unsure. Only the pitches move: the stretch, each
mode's ring and the levels stay, in both engines. Commits `52e5c49` (the
layer and its checks) and these docs.

**The defaults are unchanged.** follow rests at 0, where the follower is
never built and nothing retunes: the resting sound is the fixed chord, bit
for bit — verified sample for sample against the pre-follow worklet on both
engines, continuous and gated, with and without wobble and clears.

## What to listen for

- **A talking head, then a music video, at follow 1.** The point of the
  layer: each should ring its own chord. On speech the chord should settle
  around the speaker's pitch and hold through the pauses between words; on
  music it should sit on the tune's tonal centre or bass. Ride follow from 0
  to 1 on each and listen for the chord leaving the fixed voice.
- **Where it does not engage.** Dense mixes, noise, applause and drums give
  the follower no clear peak, so the chord stays (or glides back) home.
  That is by design — unsure means the fixed chord — but it means some
  videos will not move it at all.
- **The glide.** Pitch changes should be heard as the body sliding, never
  a click or a jump. A voice crossing ~110, 220 or 440 Hz may now and then
  refold, a slide of most of an octave; the semitone of stickiness should
  make that rare.
- **Coherence over a long session.** The build plan has named this risk
  since the rework: the fixed chord was what unified eight hours of
  unrelated audio, and follow 1 gives that up by design. Whether the piece
  still reads as one apparatus across a night of videos at follow 1, or
  somewhere below it, is a listen, not a measurement. If it stops cohering,
  the fallback is still a fixed transmission colour (a permanent EQ
  signature), which adds identity without following anything.

## Trade-offs, stated

- **Specificity against coherence.** The layer exists to make sources
  differ; the more it succeeds, the less the fixed chord binds them. The
  knob is continuous so John can find the point between.
- **Modest in the shipped mix.** The body is quiet beside the direct path
  at the defaults (direct 1, body amount 1), so the measured difference is
  small there (spectral correlation 0.171 → 0.159) and large on the body
  alone (0.029 → 0.017; the moved chord's new string ×950). Body amount up
  is where follow is heard most.
- **The comb follows too, but the default mix hides it.** On the body
  alone the comb's chord moves (0.178 → 0.151, ×47 on the new string); in
  the mix its resonant part is too quiet for the spectral measure to
  resolve (0.193 → 0.194). The comb/gated A/B is still John's.
- **The body column is now full.** The next body handle has to displace one
  or go to the engine.
- **The tip is trimmed.** The agreed copy ended "the chord's lowest note
  moves within one octave; the ring and the partials stay"; at 158 px it
  overran the bubble's 150 px budget, so it ends "Only the pitch moves,
  within an octave".

## Verification

Headless Chrome. Audio **55/55** (34 before): tier 1 gains the follower (a
220 Hz sine reads 220.3; 110 Hz under a stronger 2nd or a dominant 3rd
harmonic reads 109.6, not 220 or 330; noise, silence and a −83 dBFS tone
read unsure; the hold and release; NaN, odd blocks and empty input), the
fold (220 → 1, 330 → 1.5, 55 → 1, 54 → 1.964; every pitch in [1, 2); the
sticky fold), follow 0 → exactly 1 for any pitch, the mode table at ratio
1 bit for bit and ×1.5 with every ring kept, a retuned comb line's period,
and the detangle made exhaustive (no non-audio stored key moves the
worklet's params; follow arrives). Tier 2 gains, on both engines: follow 0
bit-identical to no follow; follow 1 at body amount 0 still a wire (corr
0.9999, level 1.000); specificity on 220 vs 330 Hz plucks (above), with
each output keeping envelope correlation 0.94–0.95 with its own source;
and the chord moved (energy at 123.75 Hz and its 3rd partial ×949.6 on
the modal body alone, ×1.47 in the mix; ×47.3 on the comb alone). Panel
**350/350** (+1: the follow row's range, rest, place and tip; the audio-off
gating check extended to it; the tier-3 column check, unchanged, holds with
follow in the body column at every strip width), strip 52/52, text 35/35.

# Round 8: the visual round — part 1 (2026-10-12)

John's notes after living with both homes and the strip on real pages.
Three changes he decided, each its own commit, and one item left open
then, since resolved (the frame error, below).

## What landed

1. **The window is the default home** (`8549d0a`). Decided after both homes
   were built: the detached window lays itself out to its own shape (the
   column when tall, the mixer when dragged wide), remembers its bounds and
   sits apart from the page — on a second screen, out of reach of a page's
   fullscreen. The strip stays one choice away under *panel lives in*. It
   stayed opt-in because of the two problems it showed on real pages, the
   next item and the frame error below. The default lives in three places
   (`PANEL_HOME.default`, the service worker's `DEFAULT_HOME`, the default
   `initStrip` reads); all three moved, and the panel harness now checks
   that they agree. A profile that already stored a home keeps it.
2. **The strip asks for MIDI only on demand** (`febc6c1`). The reason: John
   saw permission errors from site after site. The strip's iframe booted
   the panel, which called `requestMIDIAccess()` at once, and every host
   page's permissions policy answered — a console violation or a prompt,
   on pages where nobody wanted MIDI. Hosted, the panel no longer asks at
   boot; a small **MIDI…** button in the mixer's prefs line makes the one
   request when clicked, steps aside when granted (the MIDI line takes
   over once a device is there) and flashes *refused* when the page says
   no. The iframe keeps `allow="midi"`, which is what lets the on-demand
   request succeed where a page permits it. The window and side panel, the
   extension's own pages, still ask at boot.
3. **Clear buffer** (this round's third commit). John asked for "a clear
   buffer button under the feedback tab": a utility, not a headline handle
   — a way to wipe the trail now rather than waiting out the 30–60 s
   random clock, and with MIDI, to wipe it in rhythm. It is the panel's
   first **trigger** row: `keyframe`, a counter the **clear** button writes
   up by one; every video job answers a larger value by taking the
   keyframe branch on its next tick, and the random clock keeps running.

## Resolved after the round: the frame error

- **The frame error**, which John reported alongside the MIDI errors, was
  not the strip's. Read from the console text (round 8, the fourth
  commit): *Unsafe attempt to load URL chrome-extension://…/content/main.js
  from frame with URL https://www.youtube.com/. Domains, protocols and
  ports must match*, at `bootstrap.js`'s `import()`, and the same for
  `strip.js` from `main.js`. The import ran in a document that may not load
  extension resources: a **prerendered** page (YouTube prerenders likely
  navigations; content scripts run there) or a content-script context
  **invalidated** by an extension reload. Harmless — the catch swallowed it
  and the page booted once shown — but noise on the Errors page. Fixed at
  the boot: `bootstrap.js` waits for a one-shot `prerenderingchange` while
  `document.prerendering` is true and returns quietly when
  `chrome.runtime.id` is gone; `main.js` checks the id again before the
  strip's import. The visual suite runs the real `bootstrap.js` against
  stand-ins for both conditions (see site-notes.md, YouTube).

## Trade-offs, stated

- **The default home.** The window costs a second surface to place and is
  a window away from the page it plays; the strip is always under the
  picture but covers 40 px of every page and had to ask every page for
  MIDI. John chose the window; the strip's problems are why it stays
  opt-in rather than co-default.
- **MIDI in the strip is one click per page load.** The grant persists per
  extension origin, so there is no second prompt; the click buys no
  console noise and no prompt on pages where nobody wanted MIDI (error
  prevention, user control). The performer's home, the window, still asks
  at boot.
- **Clear buffer is under engine, not feedback.** John said "under the
  feedback tab", but the feedback column is full at its eight lane cells;
  a ninth would spill and break the column (the harness's spill check
  forbids it). So it heads the Video engine, a fold away, and the feedback
  switch's tip says where it is ("clear buffer, under engine, wipes the
  trail now") — recognition costs a click, which fits a utility rather
  than a handle. The unfolded Video engine is now 9 rows, so its second
  column holds two.
- **A counter, not a toggle.** A stored boolean would need resetting and
  would fire again on reload; a counter that only ever moves up is an
  event every tab can see once, and each job answers only a value larger
  than the one it was built with, so nothing clears on load. Presets never
  capture or load it, and double-click has nothing to restore.
- **The feedback switch's tip was trimmed** to fit the pointer inside the
  bubble's 150 px budget ("The trail wipes to a clean frame at slow random
  moments" became "It wipes clean at slow random moments").

## Verification

Headless Chrome, `node test/headless.mjs panel strip text index audio`:
panel **365/365** (350 before: +1 for the home defaults agreeing across the
three files; +4 for MIDI on demand — no request and no device class in a
hosted boot, one request on the click with the button stepping aside and
a second click asking nothing, a refusing page, no button outside the
strip; +10 for clear buffer — the def, presets excluding it, the row and
its button at the head of the Video engine, each click +1 with a flash,
double-click inert, a counter written elsewhere counted from, gated with
feedback, *default* and a preset carrying a counter leaving it alone, and a
learned CC firing on each rise through 64 only, counting from a stored 7);
visual **62/62** (60 before: every job starts level with a booted counter
of 41; a new value resets every active job's trail on its next tick
exactly once and the random clock reschedules); strip 52/52, text 35/35,
audio 55/55 unchanged. Not verified without a real Chrome: the MIDI…
request inside a real page's frame (allowed or refused), and the clear on
real footage — both on the manual checklist in build-plan.md.

# Round 8 part 2: sort by and direction (2026-10-12)

John asked for something visually impactful in the sort column, and chose
the forms himself: the comparison key as a dropdown named **sort by** (his
pick over *sort mode*), and the direction as a **knob** — the panel's first
rotary. Other knobs (a rotary for any other row) are deferred: this round
adds the form for the one value that is genuinely circular. Two commits
(`97e9bca` sort by, then direction with these notes).

## What landed

1. **Sort by** (`sortKey`: luma · hue · saturation · red · green · blue).
   What decides which pixel climbs: luma (the classic, bit for bit), hue
   (colours stratify into bands), saturation (the vivid rises over the
   drab), or one channel. **Only the ordering reads the key; the barrier
   stays on luma**, so amount means the same thing under every key and
   dark material still holds the picture together — a deep, vivid blue is
   still a wall under hue. A select right after amount.
2. **Direction** (`angle`, 0–359°, wrapping). Which way the sort climbs,
   clockwise on screen from up: 0 up, 90 right, 180 down, 270 left. Applied
   after the field, so with flow on the whole streamline pattern turns.
   With flow off the one shared direction goes through the flow mode's own
   quantizer: in **facets** it turns in 45° steps (30 and 44 are the same
   picture); in **paths** it glides — the direction dithers between
   neighbouring sectors pass to pass and the average climb follows the
   true angle. Played on a **knob**: drag up to turn clockwise (1° per
   2 px, shift fine), arrows step it, the field takes degrees and wraps (a
   typed 450 lands on 90), double-click restores 0.

The sort column is now amount · sort by · direction · flow · jitter ·
ribbons: with the Video header and the caption, exactly the mixer's eight
cells.

## What to look for

- **Sort by on real footage**: hue on a colourful music video (bands of
  colour stratify, the picture's light no longer decides); saturation on a
  talking head (skin and clothes rise over a grey set); red/green/blue on
  the same frame (one channel leads, the others drag). Then amount low:
  the dark barrier should hold the same way under every key.
- **Direction with flow off** (flow 0): turn the knob slowly. In facets it
  should jump at 45° steps; in paths it should glide, the ribbons leaning
  at the knob's angle. 180 hangs the picture's bright from the bottom
  edge.
- **Direction with flow on** (the resting 0.5): the swirls' whole pattern
  turns; does a turned current read as a different instrument, or the
  same one tilted?
- **The knob itself** in the mixer at 24 px: readable at a glance? Is up =
  clockwise the right drag, and is 2 px per degree the right rate (a full
  turn is 720 px of travel; shift is fine)?

## Trade-offs, stated

- **The barrier stays on luma under every key.** A key-driven barrier
  would let hue sort straight through dark material and read more
  violently, but amount would then mean something different per key, and
  the one rule the piece keeps — true black holds — would break. Kept.
- **0–359, wrapping, rather than 0–360.** Every direction has exactly one
  value, so presets and double-click compare cleanly, and a MIDI sweep goes
  once round (CC 127 → 359) instead of ending where it began. A typed
  value wraps (450 → 90, −30 → 330) and the row flashes, as a clamp does.
- **flow mode is no longer flow-only.** With flow at 0 and the direction
  off 0, the flow mode picks the direction's quantizer (45° steps or the
  glide), so its row stays in reach then; flow scale and flow speed still
  wait for flow.
- **The A/B check makes room for the dial.** The column's 40 px dial makes
  its row taller than a slider row; the harness's "A/B dominates" check
  now compares the A/B's area with the dial (as with the pad) instead of
  holding the dial's row to the one-line height.

## Verification

Headless Chrome, `node test/headless.mjs index panel strip text`: visual
**84/84** (76 before direction, 68 before sort by): angle 0 bit-identical
flow off (paths and facets) and flowing (paths and facets); a white square
climbs to the top at 0, the right at 90, the bottom at 180, the left at
270, up-right at 45; every angle a permutation (nine angles in both modes,
and 90 with flow); deterministic; facets 30 = facets 44 ≠ 0; paths 30 ≠ 0
≠ facets 30, leaning 29° at 30 and 58° at 60; flow on, 90 turns the
pattern. Panel **392/392** (370 before): the def and `settle`; the knob
row's structure and its 40 px dial; a 100 px drag → 50°, shift fine,
wrapping both ways, a typed 450 → 90 and −30 → 330, arrows on the dial and
in the field wrapping, double-click on the name or the dial, a value from
elsewhere followed, flow mode live while turned, presets capturing it,
gated with both mediums off, a MIDI sweep 127 → 359; and at every strip
width the sort column is the header, the caption and six rows in eight
cells with the 24 px dial inside its 28 px row. Strip 52/52, text 35/35.
Not verified without real Chrome and real footage: everything under *What
to look for*.

# Round 8 part 3: where — edges, span, soft barrier (2026-10-12)

John's calls: **follow motion is the gate he likes**; he wants an
additional **automatic** mask derived from the video that stacks with it
(edges — "sounds fun"), a **span** cap ("I'll judge by eye") and a **soft
barrier** ("I'll judge by eye"). All three rest at 0, so the resting
picture is bit-identical. Five commits (`5bf4ae0` the group and the params,
`c2d530f` edges, `1f066f5` span, `0632ac4` soft barrier, then these notes).

## What landed

1. **A new Video group, *where*** (`gate`), between feedback and the
   engine: *where the sort may happen; each gate is a condition both
   pixels must meet before they trade; they stack.* **follow motion**
   moved into it as the first row — it still reads the feedback trail, so
   it still hides with feedback off — and the feedback column dropped to
   seven cells. The other three shape images too and hide only with both
   mediums off.
2. **edges** (`edgeGate`, −1…1). An edge map from the **clean** frame each
   frame (Sobel on luma; a hard black/white edge reads 1, a soft gradient
   ~0.1, flat colour 0) — never from the sorted buffer, which would measure
   the piece's own damage. Right of centre, only outlines shred and fills
   hold; left of centre, only flat regions tear and outlines hold.
3. **span** (0–512 px, step 8). Walls every so many pixels along the sort
   direction: a run never reaches past its cell. Ribbons is how far a
   pixel jumps per frame; span is how far a run may ever reach.
4. **soft barrier** (0–0.5). The dark barrier becomes a band under the
   threshold where a pixel trades now and then, its odds rising toward
   the threshold — the ends of ribbons fray instead of cutting clean.

## What to look for

- **edges ±** on real footage. Right (try 0.3–0.6) on a talking head or a
  city street: outlines and texture should shred while skin, sky and
  walls hold — the picture's drawing comes apart, its fills stay. Left
  (try −0.3 to −0.7): the reverse — fills tear and the outlines stay drawn
  over the damage, so the picture stays legible. Then follow motion up
  with edges on: only moving edges should go.
- **span short vs long**. 16–48: fine banding, a grid of small sorted
  cells along the sort direction (turn the direction knob to see the
  walls turn with it; with flow on the cells follow the current). 256 and
  up: whole-frame tears, close to no walls at all on most videos. Does a
  middle value read as a distinct instrument from ribbons?
- **soft barrier by eye**. Amount lowered first (amount ~0.5, so the
  barrier is a real dark band), then soft barrier up from 0: ribbon ends
  should fray and shimmer instead of cutting clean. Then at the resting
  amount (0.95): past ~0.05 the band reaches black itself, so the barrier
  as a whole dissolves rather than frays (see trade-offs) — is that a
  feature or should the band stop at black?
- **The mixer at John's width** (1512): five columns, sort · feedback ·
  where · body · smear, all in view; at 1440 they are at their narrowest
  (sliders ~40 px). At 1280 the lane now scrolls sideways.

## Trade-offs, stated

- **1280 scrolls sideways.** Five effect columns do not fit a 1280 lane;
  John had already called 1280 an untypical laptop width. From 1440 up
  all five are in view with no sideways scroll; at 1280 every column is
  laid out, sort and feedback start in view and the lane scrolls (the
  audio chip's jump brings Audio into view). The minimum column went 220
  → 204 px to buy 1440, and the slider pays: ~40 px at 1440, selects show
  a clipped face with their value beside them. With a MIDI device the ⊙
  column squeezes the slider to ~10 px at 1440 (it was ~30 px at 1280
  before) — MIDI rows need ~1600 px in the mixer. Heuristics: consistency
  and recognition (every gate visible together, in one named place) over
  flexibility at the narrowest width.
- **The soft band is not floored at black.** Built as specified: at the
  resting threshold (0.05) a band wider than 0.05 reaches below 0, and
  true black then trades with odds (soft − threshold)/soft — about 0.83
  per pair per pass at 0.3 — so the barrier dissolves rather than frays.
  Flooring the band at 0 would keep black absolute (the promise amount's
  tip makes) but leave the knob nearly dead above 0.05 at the resting
  amount. John's eye decides; the floor is a one-line change.
- **Span's walls start at the frame edge in every direction, in pixels
  along the direction.** The plain `floor(t / N)` on the brick's
  projection put a wall one pixel in from the edge for any direction
  that runs negative (90°, 180°, a current pointing up or left), and
  counted diagonal cells in projection units, not pixels; the shader
  measures from the frame's first corner along the direction and divides
  by N·|v|.
- **Determinism needed a seed.** The pass seed the jitter and the soft
  draw use is shared across calls, so neither was replayable; tier 0 had
  only pinned determinism at jitter 0. `runSortPasses` now takes
  `opts.seed` to start the sequence from a value (the live jobs never pass
  it, so nothing on the page changed).
- **The midpoint samples one texel.** As with the dark barrier, a long
  stride can carry a pixel over a thin outline under edges < 0 or a thin
  dark line under the soft barrier; the outline's own pixels never move.

## Verification

Headless Chrome, `node test/headless.mjs index panel strip text`: visual
**99/99** (84 before): edges 0, span 0 and soft 0 each bit-identical with
the option absent; the edge map reads 255/255 on a hard edge and at most
12/255 on flat areas; edges +0.5 moves no pixel far from the edge (3840
move ungated) while the edge band trades, −0.5 sorts the flat ramp and
holds the edge band; span 16 keeps every 16-pixel cell's own pixels in
columns and in rows at 90°, a bright run climbs to its cell's wall (rows
32–39, not 0–7), span 512 on a 64-pixel frame equals 0 climbing up, down
and flowing; the soft barrier at threshold 0.5 / soft 0.3 trades 1136
just-under pixels (0 under the hard cut) and moves no pixel under the band;
every gate a permutation and deterministic (soft and jitter for a seed
sequence). Panel **399/399** (392 before): the where group's rows, labels
and caption order; follow motion hides with feedback off while the other
three stay; video off keeps where for stills; both mediums off hide it;
five columns in view without sideways scroll at 1440/1512/1728/1920, all
five laid out at 1280 with the lane allowed to scroll; the where column
its caption and four rows. Strip 52/52, text 35/35. Not verified without
real Chrome and real footage: everything under *What to look for*.

---

# Round 9: the cuts (2026-12-06)

The scope moved. The piece is still the installation, but it has become
the instrument John performs with: live sets in the browser, screen-shared.
He came back with field data from those sets and from the gallery, asked
for more things to play (queued below) and for the unfinished work of
removing knobs. He chose to **start with the cuts**. Evidence from use
outranks the heuristics (the reference's fourth rule), so this round is
his data applied, not a heuristic pass.

## The field data

John, in substance:

- The bottom strip is the best placement overall; it would be better if
  it lifted the page instead of covering it.
- He will probably never attach a MIDI controller. In performance it is
  more compelling to see him move the knobs on screen, because the screen
  share captures it.
- Engines behind a fold are right: reachable, hidden otherwise. But flow
  scale and flow speed are impactful enough to be main controls.
- He never really used span, soft barrier or ribbons. Edges, follow motion
  and jitter are impactful.
- Audio: body amount, ring time and drive always all the way up; smear on,
  tail above 0.95, level 0.5–0.99. "It basically feels like there's only
  one audio effect", and mix was the only knob he could really play. In
  the gallery he sets wobble to 0.01 (more is hard to listen to for long);
  in performance he rode wobble to have a noticeable change.
- Follow he barely uses: because it moves toward the source, "it
  borderline sounds like it's reducing the actual effect".
- Body type always modal, exciter always continuous. Dry he played in
  performance, so some of the original stays intelligible; in the gallery
  it usually sits at 0. It may belong with the main controls.

## What landed

One commit per cut on `round-9-cuts`; tag `pre-round-9` is the tree before them,
so everything deleted is one checkout away.

| Cut | Evidence | What happened |
|---|---|---|
| span, soft barrier | never used | **Deleted** whole (params, shader, rows, tier-0 checks). The sort shader is byte-identical to the edges commit. |
| MIDI | never a controller; the on-screen gesture is the show | **Deleted** whole (asked, confirmed): midi.js, learn, every ⊙, the device block, the strip's MIDI… button. Rows are label · control · value. |
| comb body, comb damp, gated exciter | always modal + continuous | **Deleted** (asked, confirmed). The A/B open since 2026-08-13 is closed. |
| follow | "reducing the actual effect" | **Deleted** (asked, confirmed), round 7's layer with its pitch follower. |
| ribbons | never used | **Demoted** to the Video engine. It is the stride ladder's ceiling, not an extra; it stays as setup. |
| flow scale, flow speed | impactful | **Promoted** into a new flow group. |
| dry | played in performance | **Promoted** to the Audio handles; its tip no longer calls it a comparison aid. |
| body amount, ring time, drive, the smear switch | always max / always on | **Demoted** to the Audio engine. |
| the where group | two gates left | **Dissolved** into sort. |
| clear buffer | a cell came free in feedback | **Moved** from the engine to the end of the feedback column, where John first asked for it. |
| defaults | his settings | body amount 2, level 0.75 (the middle of his range), wobble 0.01, dry 0 (asked, confirmed "all four, dry at 0"). |
| home | "overall best placement" | **The strip is the default again** (asked, confirmed). |
| the strip covers the page | "would be nice if the entire page was lifted" | **A partial lift** (asked, confirmed "try"): the end of a scrolling document clears the strip. See *The lift*. |

The resting sound did not move through the deletions: 56 renders through
the real worklet hash identically before and after. It moved, on purpose,
with the defaults.

## The panel as it stands

| Section | Group | Rows |
|---|---|---|
| Video | sort | amount · sort by · jitter · edges · follow motion |
| | flow | direction · flow · flow scale · flow speed |
| | feedback | feedback · trail · drift · blend · blend amount · clear buffer |
| | engine (folded) | ribbons · sort passes · max res · max videos · flow mode · clear min s · clear max s |
| Audio | (none) | mix · dry · tail · level · wobble |
| | engine (folded) | smear · body amount · ring time · drive · max sources · smear clear · clear fade s · clear min s · clear max s |

Stored params: 48 before the round, 42 after. Rows in view at rest in the
mixer: 20, in four columns, all in view from 1280 px (five columns from
1440 before).

## Trade-offs, stated

- **Deleted rather than folded** (minimalism over flexibility). The
  alternatives were weeks of work, and a fold would have kept them
  reachable. But a control nobody reaches for still has to be read past,
  tested and documented, and John's data on each was unambiguous. The tag
  is the undo.
- **No accelerators** (flexibility lost on purpose). MIDI was the expert's
  fast path. The performer's hand is the mouse and the audience watches
  it; a second, invisible route to the same knobs would work against the
  performance.
- **The smear's gate is in the fold; the rows it hides are not**
  (minimalism over recognition). Switch smear off inside the engine and
  tail, level and wobble vanish from the main column with nothing nearby
  to say why. Accepted because he never switches it off and because a
  switch in the middle of the column re-reads audio as two effects. Open:
  the switch may be redundant altogether — level 0 silences the wash.
- **Audio has no caption while Video has three** (minimalism over internal
  consistency). A caption over a single group is noise; the Audio header
  is the caption. It comes back when a second audio effect exists.
- **Edges and follow motion read as sort modifiers, not as "where"**
  (match with the real world, at the cost of one named concept). The gates
  still stack and are still keyed.
- **The defaults are the gallery's, and they measure like the sound the
  August rework was built to escape.** At dry 0 / body amount 2 / level
  0.75 the envelope correlation with the source is −0.01 on the syllabic
  probe (0.94 at the rework's settings; −0.03 at the suite's "pre-August
  sound" example). Asked directly, John chose it: the resting state is
  what he leaves running, and dry is now a handle that brings the source
  back. The harness keeps gating the process property where the dry path
  is up, so the engine still *can* follow the source; the resting state
  chooses not to. For the stranger this means the first sound is the wash
  with no intelligible source (error prevention's "good defaults" is
  judged here by the installation, not by the first-time player).
- **The strip as default puts a 40 px rail on every page** (visibility of
  status over minimalism) and still covers what is under it wherever the
  lift does not reach.
- **The lift is uneven across sites** (user control over consistency). A
  page's end is never trapped under the panel where the document scrolls,
  and nothing changes on app shells; a stranger cannot predict which kind
  of page they are on. The alternative was no lift at all.

## The lift

John asked for the page to be lifted rather than covered. October's
answer was a reasoned no (root padding fails on apps with their own
scroll container). This round measured it: `test/harness/lift.html` runs
twelve in-page techniques against nine synthetic layouts at both strip
heights.

| Technique | Lifts | Breaks |
|---|---|---|
| Cover (before) | nothing | nothing |
| Pad the root, unguarded | the end of flow pages | app shells become scrollable; a naive restore clobbers the page's later writes to its root |
| `scroll-padding-bottom` alone | scroll-into-view | nothing, but the page's end stays covered |
| Shrink `<html>` | shells on the `height: 100%` chain only | cannot be shown harmless for apps that also size from the viewport |
| `<html>` fixed with a bottom inset | nothing | the page stops scrolling |
| Move the scroll into `<body>` | flow end, shells | `window.scrollY` stays 0: scroll listeners and infinite scroll go dead |
| Transform or containment on `<html>` | fixed footers too | fixed headers scroll away, or the page stops scrolling |
| **Guarded root padding + scroll padding (shipped)** | flow end and scroll-into-view | nothing |

The cause is one fact: where `position: fixed` hangs, what `100vh`
measures and where the scrollport ends all come from the viewport, and a
content script cannot resize it. So what shipped (`createLift`, always on,
no setting) lifts only documents whose root scrolls, checks that the
document grew by exactly the strip's height and withdraws if not, and
restores the root's `style` attribute byte for byte. **Still covered:**
app shells that fill the viewport (Shorts, TikTok, Twitch-style players),
fixed footers, bottom-sticky bars. That is less than what he asked for,
and it is the most an in-page strip can do without breaking pages.

**The one thing that lifts every layout is a real viewport change: a
docked window.** Shrink the page's window and place the panel as a popup
flush beneath it. Assessed on paper against the Chrome docs, not built:

- It would be a fourth home and 150–250 lines in the service worker,
  testable only in real Chrome.
- `chrome.windows.onBoundsChanged` fires when bounds are committed, so the
  panel would trail a drag rather than move with it; the docs do not say
  whether a pure move fires it.
- A maximized or fullscreen window must drop to `normal` first.
- A popup always has a title bar (the page gives up the panel's height
  plus about 28 px) and cannot be set always-on-top.
- Probably no rail at rest: Chrome's minimum popup height is undocumented
  and the worker's own bounds check refuses under 200 px.
- Focus leaves the page whenever a knob is clicked.
- **A tab or window share would not capture the panel**; only a
  whole-screen share would. The in-page strip is the only home every kind
  of share captures, and the knobs on screen are the point.

Recommendation: do not build it now. Revisit only if the covered cases
matter in his sets and he shares the whole screen.

## What the data said that this round did not answer

- **"There's only one audio effect."** Regrouping makes the panel honest
  about that; it does not add a second thing to play. That is the
  additions queue (granular is John's own idea; it sits next to both
  retired audio designs, so it needs his steer on what he hears).
- **Not asked about, left alone:** the four smear-clear rows (off at rest
  since August); flow mode; whether body amount, ring time and drive
  should be constants rather than engine rows.
- **Small leftovers:** the images chip still jumps to SORT ("images are
  shaped by SORT") though flow shapes images too; at 1920 the four columns
  stop at their 340 px cap and leave ~180 px empty; with smear clear on
  the Audio engine spills into a second column.
- **Stale stored keys** (`midiMap`, `audioBody`, `audioExciter`,
  `audioFollow`, `audioCombDamp`, `span`, `barrierSoft`) are read by
  nothing and are not migrated away. A preset saved before the round
  loads fine; its dead keys are ignored.

## The additions queue (proposed in the same conversation, not decided)

John's list: invert, a colour channel mixer, transform, mirror →
kaleidoscope, bloom, blur, mouse-tracking displacement; granular audio.
Sorted by where each would sit in the pipeline:

- **In the feedback loop** (compounds every frame, as drift does): zoom
  and twist on the history sample (the video-feedback tunnel); a pointer
  "magnet" that warps the sample around the cursor, plus a pointer gate;
  blur as diffusion on the trail.
- **At output** (`present` is a plain passthrough today; nothing there can
  disturb the sort): mirror/kaleidoscope, invert (output only — in the
  loop it strobes at frame rate), hue rotate and channel split in place of
  a nine-knob mixer. Bloom last, if at all: the least specific to this
  piece, and the blend's screen/add already glow.
- **Gestures and scenes**: a hold (freeze the upload; freeze a grain
  buffer), more preset slots with a morph time (the performance ramp from
  round 2's queue).
- **One caution from this round's data:** with no MIDI the mouse is on the
  panel, so a pointer magnet cannot be played while a knob is being
  ridden. It needs a latch, or it is the thing he plays *instead* of a
  knob.

## Verification

Headless Chrome, `node test/headless.mjs index panel strip text audio`,
re-run by the main session before each commit: visual **91/91** (99
before the round: the span and soft-barrier checks), panel **387/387**
(399: MIDI checks out, row-shape, regroup and default checks in), strip
**75/75** (52: the lift's checks), text **35/35**, audio **26/26** (55: the comb, follower and
gated-exciter tiers out; resting-state and determinism checks in). Mixer
at 1280, 1440 and 1920 and the column at 400 × 720 read from screenshots.
**Not verified:** anything in real Chrome — the strip as the default on
real pages, the lift on any real site and in the extension's isolated
world, the new defaults by ear, the regrouped panel under a hand.

---

# Round 10: additions — zoom and twist, mirrors, colour (2026-12-06)

The first of the additions queue from round 9. John's list had
*transform*; the recommendation was to put it **in the feedback loop**,
where it compounds every frame as drift does, and he said yes to zoom and
twist. (The pointer magnet, recommended first before the cuts, moved
back: with no MIDI his mouse is on the panel, so it needs a latch.)

## What landed

- `27e2902` **zoom and twist.** The composite sampled history at
  `vUV + uDrift`; it now takes a similarity transform about the frame's
  centre. `feedbackZoom` (per-frame scale, ±0.05) and `feedbackTwist`
  (degrees per frame, ±5), both 0 at rest, video feedback only. Zoom up:
  the trail grows outward and the tunnel comes toward you; down: it sinks
  to the centre. Twist right: clockwise. The matrix is built on the CPU
  with the frame's aspect, so the turn is rigid on any video. At 0 / 0 a
  uniform flag keeps the old expression (readbacks hash identically).
  Outside the frame there is no history, so borders do not smear inward.
- **A second pad, zoom · twist** (`PADS.spin`: x = twist, y = zoom,
  fields captioned z and t). He performs by mouse; one drag plays both.
- **A new Video group, transform**, holds both pads (drift moved out of
  feedback, which was full). It hides whole with feedback off.
- `d1a8e47` **the drift pad was mirrored left-right, and is fixed.** Pinning
  the new senses showed that a positive stored `driftX` carries the trail
  left, while the pad promised the trail follows the point. `driftX` is
  now `invert: true`: the pad and its field play −driftX, storage and the
  resting look are untouched. Tier 0 pins the drift's sense for the first
  time.

- `1a30e0a` **mirror → kaleidoscope, at output** (John: "next, mirror and
  kaleidoscope at output"). One mechanism so the one can be swept into
  the other: `mirror` is the number of mirror lines through the centre
  (0–8: 0 off, 1 a mirror, 2 four-way, 3 and up a kaleidoscope) and
  `mirrorAngle` turns them (a knob, hidden at 0). A fold in `present`,
  in pixel space; the accumulator is never touched, so the sort and the
  trail are the same underneath; at 0 the passthrough runs as before.
  The kept wedge is the plain picture bit for bit; a sample folded out
  of the frame bounces back in. Videos and images. Both rows sit in
  transform under the pads, so no column was added.

- `da48625` **the colour column: hue and split, at output** (John: "the
  colour column", then "forget the invert" — no invert was built).
  **hue** (`hueShift`, a knob) turns every colour about the grey axis;
  120 and 240 are exact channel swaps, greys never move — one knob for
  the nine a channel mixer would need. **split** (`splitX`/`splitY`, a
  pad) pulls the channels apart: red the way the point is pushed, blue
  the other way, green stays. In the output program after the fold, in
  the order fold · split · hue: the split acts on the picture before it
  is folded (a kaleidoscope stays symmetric), and the hue turns the
  fringes with everything else. Videos and images.
- **The grain layer: built, moved, removed** (`e8496ea`, `21c115b`,
  removed in `9e80915`; the working layer is tag `audio-grain`). John
  asked for granular audio — round 9 had named "there's only one audio
  effect" — and chose all four sounds (hold/freeze, cloud, stutter, pitch
  scatter). One engine, five controls (grain · size · scatter · pitch ·
  hold), a seventh column. It was built **before the body** on a
  recommendation that kept the wash's tail intact; he listened to renders
  and moved it **after everything**, where the grains are made of the
  finished sound; he listened again and removed it: "it's not adding
  much to the experience." What that tells the next attempt: at his
  settings (dry 0, body amount 2, level 0.75, tail 0.999) the body and
  the wash are so dominant and so stationary that rearranging them in
  time, before or after, reads as more of the same; a second audio
  effect that is heard as one probably has to change something the wash
  does not already smooth over. The piece has one audio effect again and
  the question is open. Do not rebuild a grain layer unprompted.

## The panel as it stands

| Section | Group | Rows |
|---|---|---|
| Video | sort | amount · sort by · jitter · edges · follow motion |
| | flow | direction · flow · flow scale · flow speed |
| | feedback | feedback · trail · blend · blend amount · clear buffer |
| | transform | drift (pad) · zoom · twist (pad) · mirrors · mirror angle |
| | colour | hue · split (pad) |
| | engine (folded) | ribbons · sort passes · max res · max videos · flow mode · clear min s · clear max s |
| Audio | (none) | mix · dry · tail · level · wobble |
| | engine (folded) | smear · body amount · ring time · drive · max sources · smear clear · clear fade s · clear min s · clear max s |

Stored params 42 → 49.

## Trade-offs, stated

- **Five effect columns again** (recognition over the 1280 fit). The
  feedback column was full at eight cells. Keeping four columns meant
  demoting blend and blend amount to the engine, rows John has not spoken
  to; a fifth column keeps every feedback handle in view and groups the
  three ways the trail moves in one place. The price is the round-8
  numbers: 204 px minimum, five in view from 1440, the lane scrolling
  sideways at 1280 — the fit the cuts had just won back. His own screen
  is about 2000 px. If blend turns out unused, demote it and the column
  count drops again.
- **A pad, not two sliders** (efficiency for the performer over
  consistency for the stranger). Same two cells either way; the pad plays
  both with one hand, and the stranger has already met the form in drift.
  In the mixer the pad's label column is 66 px and "zoom · twist" may
  wrap to two lines.
- **The drift fix changes what a practised hand does** (match with the
  real world over habit). The pad now does what its tip says. If John had
  learned the mirror, it will feel reversed once; it is one flag.
- **A group with two kinds of thing in it** (fewer columns over a clean
  gate). Transform holds what moves the trail (the pads: in the loop,
  video only, gone with feedback off) and what folds the finished picture
  (the mirrors: at output, images too, always there). They are all
  geometry, and a sixth column for two rows was the alternative. The
  colour ideas (invert, hue, channel split) would be their own column.
- **A sixth column** (grouping by kind over fitting the laptop). Colour
  is not geometry, and John asked for the column by name. Six columns are
  in view from 1634 px — 1728 and 1920, and his own ~2000 — and the lane
  scrolls sideways at 1512, 1440 and 1280, so a stranger on a laptop now
  scrolls to reach colour and audio. The column uses four of its eight
  cells; there is room for two more colour handles before it costs
  anything further.
- **Hue is one knob, not a mixer** (minimalism over control). It reaches
  only the rotations of the colour wheel, not arbitrary channel mixes;
  the two exact swaps are the mixer's most legible states.
- **One count, not a mode list** (flexibility over recognition). A select
  reading *off · mirror · quad · kaleidoscope* names the states; a slider
  of mirror lines lets him drag through them and reach the diagonal
  mirror with the angle, at the cost of a number the stranger has to try
  to understand. The tip names 0, 1, 2 and 3-and-up.

## Open

- **"Only one audio effect" is still unanswered.** The grain layer was
  the attempt and it came out (above). Nothing is queued in its place.
- **Ranges, by eye.** At trail 0.81 (a ~20-frame life) the whole pad is
  usable: full zoom carries a mark to about 2.6× or 0.36× its radius,
  full twist about a quarter turn. At trail 0.999 everything useful is in
  the pad's inner fifth, where the 0.001 and 0.1° steps are coarse. A
  response curve on the pad, or ranges that follow trail, would fix that;
  neither is built.
- The loop resamples bilinearly every frame, so long trails soften under
  zoom and twist. Inherent to video feedback; whether it reads as bloom
  or as mush on real footage is his to judge.
- The centre is the frame's centre, for zoom · twist and for the
  mirrors. The pointer magnet, if built, would move it.
- **Mirrors: the ceiling and the corners.** 8 lines (16 wedges) is a
  guess. On a wide frame a kaleidoscope's corners show bounced-back
  content, which reads as extra shapes at the edges — the outside rule
  working; a circular mask or a zoom on the wedge would hide it and is
  not built.
- **Colour, by eye:** whether ±0.05 is the right reach for split;
  whether the fringes should stay red and blue whatever the hue (apply
  hue before the split) instead of turning with it; split is in frame
  fractions like drift, so a diagonal push is longer sideways than
  upward on 16:9. Between the two swaps saturated colours clamp.
- A paused video does not re-fold when the mirrors move (it does on its
  next seek or play), as with every sort key. A performer turning the
  angle over a paused frame sees nothing; images do re-render.
- At 1920 the pad's typed fields sit far from its square (the column is
  340 px wide).

## Verification

Headless Chrome, `node test/headless.mjs index panel strip text audio`:
visual **118/118** (91 after round 9: eight loop-transform checks, the
drift pin, ten mirror checks, eight colour checks), panel **431/431**
(387), strip 75/75,
text 35/35, audio 26/26. Mirrors as measured: with one mirror the half
clockwise from the angle is kept (0 right, 90 bottom, 180 left, 270
top); axis mirrors reflect exactly; kaleidoscopes match a CPU
pixel-space fold within 0.7/255 on square and 2:1 frames. The loop-transform checks also passed in a visible tab on the
real GPU. Senses as measured: zoom +0.05 × 5 frames takes radius 16 to
20.3 px (20.4 wanted), −0.05 to 12.3 (12.4); twist +5° × 6 takes a mark
right of centre down and one above it right; a quarter turn on 96 × 48
keeps radius 16.0. **Not verified:** real footage, the extension in real
Chrome, the ranges by eye.

---

# Round 11: the fresh user — cuts, ranges, pads, the lift again (2026-12-07)

John came back with notes on every control outside the engines, written
"from the perspective of a fresh user": "Lots of knobs, all foreign to me
at first, pressure to perform, lack of understanding, feeling of
overwhelm, confusion. As a user I wish there were fewer things to look at
and more visual hierarchy to guide my attention." Before any of that:
"It's still not lifting the page above it." As in round 9, evidence from
use outranks the heuristics; this round is his notes applied, in the
order he gave them, and the heuristics are the yardstick for the
trade-offs. Branch `round-11`, version 0.11.0; 0.11.1 from the regroup
John asked for once he had tried the panel, 0.11.2 from the second pad
he asked for while playing that build (*After John tried it*, below).

## The field data

| Group | Control | John |
|---|---|---|
| sort | amount | "Very impactful, dry-wet is always a necessary knob" |
| | sort by | "Somewhat interesting, effect not necessarily noticeable to the undiscerning eye. Probably don't need." |
| | jitter | "Impactful knob… not the most exciting effect. I'm on the fence with it." |
| | edges | "One of the most impactful knobs here, but range is too large… in the positive direction, the effect is high impact until you push past ~.1 and then past that it's almost as if the entire glitch effect has turned off… I rarely ever go in the negative direction because it's hard to tell the difference between being 'anti-edges' and just having the edge effect at 0." |
| | follow motion | "One of the most impactful knobs here… the range is too big and it's pretty much never useful to raise it above ~.5, most of the time it's operating ~0-0.25." |
| flow | direction | "Flow direction is nice, it would be better as an XY pad" |
| | flow | "a really nice control, it should have a different name though because I always get confused on what it actually does… My initial suggestion is to call it 'Curl'." |
| | flow scale | "Impactful but not often reached for… increasing the scale reveals a uniform almost tiled flow field… On the fence about improving it or removing it." |
| | flow speed | "willing to leave it for now and play with it more" |
| feedback | feedback | integral, but "the various controls can get confusing as some of them only effect the feedback and some of them effect the sorting" |
| | trail | "solid, necessary" |
| | blend | "Great effect, dropdown is nice" |
| | blend amount | "On the fence only because it's usually all the way up" |
| | clear buffer | "I've never cleared the buffer" |
| transform, colour | drift, zoom · twist, split | "Another example of XY pads being fun" |
| transform | mirrors | "Amazing" |
| | mirror angle | "Cool… something I would want to automate with absTime or an LFO… There are other parameters where it's occurred to me that it would be nice if I were able to automate their motion." |
| colour | hue | "Impactful, on the fence about its implementation… boiling down color manipulation to a single knob colorizer is overly simplistic not as fun to play with." |
| audio | mix | "Very impactful" |
| | dry | "Very impactful, allows me to make the original more or less intelligible while I'm distorting it" |
| | tail | "I never really am reaching for it… I tend to keep it all the way up" |
| | level | "Between Mix, Dry, and Level all being individual knobs it gets confusing which one I want to turn to… maybe these can all be integrated somehow" |
| | wobble | "I wonder if there's opportunity for an XY pad where one axis distorts time and the other distorts pitch? Just an idea." |

## Decided in the conversation

In order, his words where they decided something:

- **Edges.** Shown a table of what each stretch of the old slider did
  (below): "Okay that makes sense. Continue."
- **Curl, and only curl.** Asked whether flow scale and flow speed should
  be renamed with it: "Flow scale and Flow speed still make sense to me."
- **No automation yet.** A "spin" gesture was proposed — knobs that turn
  themselves at a set rate, for mirror angle first: "don't do this yet,
  we'll address potential automation features later." Deferred, not
  rejected.
- **Hue → RGB.** "I think I'd rather have access to the RGB in some
  way." Offered three level faders in its place or beside it: "Beside
  hue." (Once he had played both, the hue went: *After John tried it*.)
- **Follow motion.** "Does follow motion only apply to feedback? It's
  only available when feedback is on." Told it gates the sort, and was
  hidden only because its motion reading was computed in the feedback
  step: "Yes, decouple it."

Left alone at his word: jitter, flow speed, blend amount (each "on the
fence" or "leave it for now").

## What landed

Nine commits in the sweep, one per verified iteration, the log axis
landing just before the docs (`173030d`); then, the same day, three more
once John had the panel under his hand, and three more again while he
played that build (the last six rows — and one proposal and one change
that did not land; see *After John tried it*).

| Commit | From | What happened |
|---|---|---|
| `36148b0` | "It's still not lifting the page above it." | **The lift's second way**: where padding cannot lengthen the page (YouTube), one invisible element past the document's end. See *The lift, again*. Version 0.11.0. |
| `7a78a99` | edges: "range is too large" | **The edges slider rescaled** onto the band real edges live in, so both halves spend their whole travel doing something. See *The edges scale*. |
| `e37c129` | sort by, clear buffer, tail: not played | **Three rows leave the face**: sort by heads the Video engine; clear buffer goes to the Video engine beside the clear rhythm it interrupts; tail goes to the Audio engine under the smear switch that gates it. |
| `e37c129` | flow: "call it 'Curl'" | **The `flowAmount` row is labelled curl.** Only that row; the group, flow scale, flow speed and flow mode keep their names; the key is unchanged. |
| `e37c129` | follow motion: "never useful to raise it above ~.5" | **0–0.5 at step 0.005**: half the travel at twice the resolution, so the 0–0.25 he works in is half the slider instead of a quarter. |
| `8dd56f6` | hue: "I'd rather have access to the RGB" | **Red, green and blue levels at output, beside hue** (`gainR`/`gainG`/`gainB`). See *The levels*. |
| `be1118c` | "Yes, decouple it." | **Follow motion works with feedback off.** See *Follow motion, decoupled*. |
| `73e97de` | flow scale: "a uniform almost tiled flow field" | **The flow field loses its grid.** See *The flow field*. |
| `796a738` | wobble: "one axis distorts time and the other distorts pitch" | **The smear's wobble has a rate** (0.1–8 Hz; 0.1 is the old fixed rate, sample for sample). No row yet: the key and its pad came next. |
| `5d88093` | "Another example of XY pads being fun"; "Mix, Dry, and Level… confusing" | **Three pads**: direction · curl (the first polar pad), dry · wash, wobble (rate × depth). See *The pads*. |
| `ce2a440` | (the pad as built: 0.1–1 Hz was its left ninth) | **The wobble pad's rate on a log axis**: the pad's middle is 0.89 Hz, not 4.05. See *The pads*. |
| `537f9d0` | blend: "the label for the selected item in the dropdown does not need to stand next to the dropdown" | **A select row no longer repeats its choice**: the value cell stays blank and the dropdown takes the width its longest word needs. |
| `9a37cd9` | "I don't like the hue knob after all, we can get rid of it. I like the RGB sliders." | **The hue is removed** (`hueShift` gone everywhere; output order fold · split · levels). Stored params 53 → 52. |
| `b052503` | "Jitter can move below 'follow motion'. Bring 'flow mode' out of the engine… Take 'Ribbons' and 'Sort Passes' out of the engine" | **Sort, flow and the Video engine regrouped**: three engine rows back on the face, flow mode ungated. Face rows 22 → 25. Version 0.11.1. |
| `7d6a4ab` | "And move 'flow mode' below 'flow speed'." | **Flow mode at the foot of the flow column**, still ungated. (Asked after the next row's pad; merged first.) |
| `d493cbc` | "Can you put ribbons and sort passes together on an XY pad?" | **Ribbons · passes is one pad** (`PADS.weave`), under jitter, ribbons across on a log axis, passes up. Seven pads; face rows 25 → 24. See *The pads*. |
| `8891468` | "Might as well continue the theme and combine flow scale and flow speed into an XY pad" | **Scale · speed is one pad** (`PADS.swirl`), between the direction · curl pad and flow mode, flow scale across on a log axis, flow speed up. Eight pads; face rows 24 → 23. Version 0.11.2. |

## The lift, again

**Why round 9's lift did nothing on YouTube.** Measured on the live watch
page in a browser: `<html>` and `<body>` compute to 0 px tall; the whole
app, `ytd-app`, is `position: absolute` with `min-height: 100%` inside a
`<body>` that has `overflow-y: scroll`. The document scrolls, so the lift
tried — but bottom padding on a 0 px root sits unseen at the top, and the
document grew by 0 px. Round 9's self-check (the page must grow by
exactly the strip's height) then took the padding back, every time. On
the site John uses most, the lift had never done anything. The harness
had no layout like it. An element placed past the end lengthened the same
document by exactly 240 px.

**The second way.** `createLift` (`strip.js`) now tries two things in
order, only where the root scrolls:

1. **Pad** — round 9's two declarations on `<html>`, unchanged.
2. **Spacer** — only where padding did not lengthen the page. One empty
   `<deflection-lift>` element, a child of `<html>` like the strip
   itself, `visibility: hidden`, `pointer-events: none`, `aria-hidden`,
   absolutely positioned just past the document's end with the strip's
   height. Scrollable overflow is all it adds; nothing of the page's is
   styled except `scroll-padding-bottom`, as in the first way. It is
   verified the same way (the document must grow by exactly the strip's
   height, or it goes).

The spacer needs two things the padding did not:

- **A clock.** A 0 px root never fires a resize, whatever the app inside
  it does, so while the lift is not standing on padding the strip
  re-judges it every 2 s (a sync that changes nothing reads two numbers
  and writes none). That keeps the spacer at the end of a page that grows
  (YouTube's comments load as you scroll) and puts it back if the page
  throws it out.
- **Restraint at the end.** Whether the page got shorter can only be read
  with the spacer out of the way, which shortens the document for a
  moment; a layout in that moment pulls a reader who is resting at the
  very end back up. So it is not re-measured while the view reaches the
  spacer.

A root pinned at `height: 100%` under overflowing content — round 9's
"stays covered" case — is lifted the same way now. New fixture
`test/fixtures/lift/abs.html` (the YouTube layout as measured); the lift
matrix gains that layout and an unguarded-spacer technique row, which
shows why the guard matters (unguarded, it lengthens any document,
app shells included).

**What this still does not do, and John was told plainly.** It is still
only the END of the page. What he asked for is the page ending where the
strip begins, everything above it, nothing behind it. That needs a real
viewport change, and a content script cannot make one (round 9, *The
lift*: fixed positioning, `100vh` and the scrollport all hang from the
viewport). The two homes that do resize the page:

- **The side panel** — built, one choice away under *panel lives in*. It
  resizes the page sideways rather than from below, and **a tab share
  does not capture it**.
- **The docked window** — assessed in round 9, not built: the page's
  window shrinks and the panel sits flush under it. Only a whole-screen
  share shows it.

Recommendation given: build the docked window only if he shares the
whole screen in his sets. **He has not answered; it stays open.**

## The edges scale

**Why his notes read the way they did.** The stored `edgeGate` went to
the shader as the threshold itself, on an edge map that reads 0–1 but
where real footage almost all sits in 0–0.25 (a soft gradient ~0.12,
flat colour 0). On the right a pair trades only where both members *and*
the span midpoint are at least that edgy, so everything happened in
0…~0.1 and past it hardly anything qualified — "as if the entire glitch
effect has turned off". On the left the cutoff is `1 + g`, which had to
fall to about 0.25 before it met any real pixel: nothing visible
happened until about −0.75, which is "hard to tell… from just having the
edge effect at 0".

**The rescale.** `edgeGateUniform` (`pipeline.js`) maps the stored −1…1
onto that band on both sides, and the sort shader is byte-identical:

- right (s = the stored value): trade where e ≥ 0.25·s²; full right is
  the old +0.25;
- left (s = its size): trade where e ≤ 0.25·(1 − s)²; just left of 0
  only edges over ~0.25 hold, full left (the old −1) only perfectly flat
  texels trade;
- 0 is exactly inert, and no edge pass runs.

The two constants, `EDGE_GATE_SPAN` 0.25 and `EDGE_GATE_CURVE` 2, are a
by-eye calibration for John to judge on footage, retuned in
`pipeline.js`, never in the shader. Shown the before column, John: "Okay
that makes sense. Continue."

| Stretch of the slider | Before (stored value = shader cutoff) | After |
|---|---|---|
| 0 | everywhere; no edge pass | the same, bit for bit |
| right, first part | 0 → ~0.1: all the action, fills dropping out fast | 0 → ~0.63: cutoff 0 → 0.1 — the same action over most of the half |
| right, the rest | ~0.1 → 1: next to nothing qualifies; reads as off | ~0.63 → 1: cutoff 0.1 → 0.25 — only the strongest outlines shred |
| left, first part | 0 → ~−0.75: cutoff 1 → 0.25, above every real pixel — no visible change | 0 → −0.5: cutoff 0.25 → ~0.06 — outlines hold first, then softer edges |
| left, the rest | ~−0.75 → −1: all the action | −0.5 → −1: cutoff ~0.06 → 0 — until only flat areas tear |

(The "after" cutoffs are the formula's values, not measurements on
footage.)

## The pads

John liked all three pads he had ("Another example of XY pads being
fun") and asked for two more by name — direction "better as an XY pad",
and wobble as "one axis distorts time and the other distorts pitch" —
and named mix, dry and level as one confusion. `5d88093` builds three,
by a Fable agent:

- **direction · curl** (`PADS.aim`), in the flow column — **the panel's
  first polar pad**. The same 50 px footprint, round. The dot's bearing
  is the direction, degrees clockwise from up as before (0 up, 90
  right); its distance from the centre is **1 − curl**. A tick stands at
  0 (the top, like the dials'); a faint needle runs from the centre to
  the rim along the bearing and the dot rides it; a small mark is the
  centre. At rest (0°, curl 0.5) the dot sits halfway up.
- **dry · wash** (`PADS.voice`), in Audio under mix: `audioDirect`
  across, `audioFbReturn` up, both 0–1, so the origin is the bottom-left
  corner — the body alone — and the cross lies along the left and bottom
  edges as a graph's axes. Mix stays a slider above it, the master.
- **wobble** (`PADS.warble`), under it: the new `audioFbWobbleRate`
  across (0.1–8 Hz, 0.1 at rest), the depth `audioFbWobble` up. The
  bottom edge is no wobble at any speed.

**Why the radius is 1 − curl, not curl.** Curl 0 is the sort running
straight the way it is pointed: that is where the direction is most
plainly the picture, so it is the rim, where a bearing is also easiest
to set and read. Inward the ribbons curl along the current, and the
centre is all current. Flow scale and flow speed hide at curl 0 as
before, which on the pad is the point at the rim. The direction still
turns the whole streamline pattern at any curl, so the needle keeps the
bearing readable when the dot is at or near the centre.

**Arrows follow the surface, not the number.** On the polar pad ←/→
turn the bearing (wrapping) and ↑ moves the dot outward, ↓ inward — so
**↑ lowers curl**, whose minimum is the rim. Shift ×10, as on every pad.

**Gates.** A pad's two keys need not share a gate, and `setGated` now
handles that: a pad row hides only when both keys are gated; when one
is, the pad stays for the live axis and the gated one is **locked** — its
typed field folded away, its dot at that axis's zero (what is heard),
no pointer, arrow or reset reaching it, the cursor saying which way the
point still moves. With the smear off, the wash is gated and dry is not,
so dry · wash stays and plays dry alone; the wobble pad's keys are both
smear keys, so it hides whole.

**Open design calls, made by the building agent and flagged for John to
overrule:**

- the needle on the polar pad;
- the dead centre: within 4% of the radius (never less than 1.5 px — on
  the mixer's 50 px pad, the centre pixel and the eight around it) the
  pointer cannot say which way it points, so the bearing is held and
  curl snaps to 1;
- the captions on the typed fields: `°` / `c`, `d` / `w`, `r` / `d`;
- with the smear off, dry · wash stays and plays dry alone (wash axis
  locked), and the wobble pad hides;
- the resting dots on the two audio pads sit half off the edge (dry 0
  and rate 0.1 are each axis's minimum, so the dot is centred on the
  border);
- the word "level" has left the face: the pad is *dry · wash*, its field
  captioned `w`. The key and its tip are unchanged.

**The wobble's rate** (`796a738`). The smear's delay read point wobbled
on an LFO fixed at 0.1 Hz. The worklet takes `wobbleRate` (clamped
0.1–8) in the same expression, so 0.1 is sample for sample the sound it
always was, and the phase still accumulates per sample, so a rate change
never jumps the read point. At the far corner (8 Hz, depth 0.4) the read
point runs **backwards** for part of every cycle and up to ~8× forward
for the rest: a harsh pitch-and-reverse warble, bounded (the read stays
0.21–0.49 s behind the write head in a 2 s line, linearly interpolated,
tanh on write-back as before). John was told before playing it.

**The rate on a log axis** (`ce2a440`). Linear at `5d88093`, the pad
squeezed 0.1–1 Hz into its left ninth, in steps of a whole octave at the
bottom. The rate def is flagged `curve: 'log'` at step 0.01: the pad maps
position to min·(max/min)^f, so its middle is 0.89 Hz, not 4.05. Storage,
presets, the typed field and the clamp stay in plain Hz; an arrow moves
1% of the travel (shift 10%) and falls back to one grid step where that
would snap to the same value, so a press always moves. Every unflagged
axis is unchanged.

**Two more, on his word while playing** (`d493cbc`, `8891468`; see
*After John tried it*). Neither needed new pad code: each is an entry in
`PADS` with its two defs marked `pad:`, and one axis flagged `curve:
'log'` — the machinery the wobble rate brought. Keys, ranges, steps,
defaults and the defs' labels are unchanged; the typed fields take the
same plain numbers as before; double-clicking the pad or its name puts
both back.

- **ribbons · passes** (`PADS.weave`), the sort column's last row, in the
  two cells ribbons and sort passes had, under jitter: `streak` across,
  `passes` up, fields captioned `r` / `p`. **Ribbons is on a log axis**:
  the engine rounds it down to a power of two, so each doubling gets the
  same travel — an eighth of the pad — and the middle is 16, not the
  linear 128. Passes is linear; **the bottom edge is no sort**. The cross
  is the bottom-left corner (1, 0). At John's rest (256, 64) the dot
  sits in the top-right corner, half off it like any pad at its extremes.
  The pad answers to the mediums alone, as the rows did.
- **scale · speed** (`PADS.swirl`), in the flow column between the
  direction · curl pad and flow mode, in the two cells flow scale and
  flow speed had: `flowScale` across, `flowSpeed` up, fields captioned
  `sc` / `sp` and still named flow scale and flow speed. **Flow scale is
  on a log axis**: he plays it low ("it looks best with a low value"),
  and linear, 1–4 was the left quarter of the pad; by ratio it is about
  half, and the middle is √12 ≈ 3.5 on the 0.5 grid (linear: 6.5). Speed
  is linear; **the bottom edge is frozen shapes**. Right is tighter,
  busier swirls, left broad sweeping currents. At John's rest (2.5,
  0.045) the dot sits in the lower left. Both keys stay gated on curl,
  so **at curl 0 the pad hides whole** (`setGated`: a pad row hides when
  both its keys are gated) and flow mode rises to sit right under the
  direction · curl pad, which heads the column and never moves.

**The arrows on the two new log axes.** The rule is the wobble rate's —
1% of the travel (shift 10%), or one grid step where that would snap
back — and it plays out differently on each grid. On ribbons' integer
grid, → from 1 is one grid step (to 2), ← from 256 lands on 242 (1% of
the travel), and → walks 1 to 256 in 60–75 presses (shift: 8–12). On
flow scale's 0.5 grid, 1% of the travel is always smaller than a step,
so every press is one half: 1 to 12 in 22 presses, ← from 12 lands on
11.5. Passes steps by one (64 presses to the top), flow speed by 0.005
(40); shift ten of each.

## The levels

`8dd56f6`. Round 10 chose one hue knob over a nine-knob channel mixer;
his notes say the knob is too little to play, and he wanted "access to
the RGB in some way", **beside** hue. `gainR`, `gainG`, `gainB`: 0–2
each, 1 at rest, a per-channel multiply and a clamp in the output
program. **Last**, so the order is now fold · split · hue · levels and
each fader is the red, green or blue that reaches the screen: with the
hue at 120, red at 0 takes away what is red on screen (the source's
blue), not what was red in the source. 0 takes a channel out (the
picture goes cyan, magenta or yellow), 2 burns it out. At 1/1/1 `present`
draws with the passthrough as before, bit for bit; a channel at 1 is
multiplied by exactly 1.0. Output only, like the mirrors and the rest of
colour: the sort and the trail never see it, stills take it, no gate of
its own. Three plain slider rows in the colour column, each thumb tinted
its own channel (muted to the palette) so the block reads at a glance on
a shared screen. (The hue went later the same day, on John's word, so
the order at head is fold · split · levels; see *After John tried it*.)

## Follow motion, decoupled

`be1118c`. Follow motion gates the sort, not the trail. It was hidden
with feedback off only because the motion reading it needs — |frame −
previous frame|, decaying, in the accumulator's alpha — was computed
inside the feedback composite. With feedback off and follow motion above
0, each frame is now a clean copy that also carries that reading
(`runMotionCopy`: the composite run as a wire — no drift, no transform,
blend amount 0 — whose RGB is bit for bit what a reset writes; tier 0
pins it on the GPU). A fresh bundle resets first, so the first frame
never reads an empty previous frame as motion. At follow motion 0 the
job calls `runReset` exactly as before; feedback on is untouched. The
row answers to the video chip instead of the feedback switch; its tip
ends "Video only."

**Known:** raising the knob from 0 with feedback off starts with the
whole picture sorting, then contracts onto what moves in under a second
(a reset writes alpha 1; the feedback keyframe does the same). Making it
contract at once would change the feedback keyframe too; not done.

## The flow field

`73e97de`. The field summed two octaves of value noise on lattices
square to the frame; value noise puts one swirl per lattice cell, so at
a high flow scale the swirls stood in rows and columns ("a uniform almost
tiled flow field"). At the resting scale (2.5) two or three cells are in
view and it read as organic. Now `n2` (`shaders/field.js`) warps its
domain by a slow offset (about ±0.9 cell, 0.22 waves per cell) and
samples each octave in its own rotated frame (31° and −22°). Seeds, the
curl step, the encoding, amount 0 = exact vertical and the
counter-scroll are unchanged; four noise taps where there were two.

**Rotation alone made it worse**: measured on its own, it raised the
lattice score to 26.2 from 19.2 before — rotation only tilts the grid.
The warp is what breaks it. With both, over 16 seeds:

- Swirls per frame unchanged at scale 6 and 12 (25.9 → 25.5, 103.8 →
  103.2); 3.8 → 4.8 at the resting 2.5.
- A new tier-0 check pins it: the swirl centres' lattice score at scale
  12 is 9.8 / 10.0 (the old shader: 22.9 / 22.1; pass under 13).

It was judged from before/after pictures (direction as hue, streamlines
overlaid) at scale 2.5, 6 and 12 on two seeds, by the building agent and
by the main session, and the pictures were sent to John. **Two things
are his to judge on footage:** a few stretched channels where the warp
squeezes cells, and the morphing now drifting along the rotated axes.

## After John tried it

The same afternoon, after the sweep, John had the panel in front of him
— first on his phone, then reloaded from `source/` — and four things
happened, in this order; then, playing the regrouped build, four more.

**1. A select row no longer repeats its choice** (`537f9d0`). John, from
his phone, on the blend row: "the label for the selected item in the
dropdown does not need to stand next to the dropdown since it already is
its own label. This space to the right of the dropdown can be left as a
blank space." The value cell of every select row (blend, sort by, flow
mode) stays empty. Because the dropdown is now the only place the choice
is written, it takes the width its longest word needs ("brighter" was cut
to "brigh…" in a narrow mixer column), reaching into the blank cell and
no further than the row. Minimalism at no cost to status: the same word
was on screen twice.

**2. The hierarchy pass: built, tried, declined for now.** The round
opened on "fewer things to look at and more visual hierarchy to guide my
attention". A proposal answered the second half. **A**: one lit control
per column at rest — amount, the direction · curl pad, trail, mirrors,
hue, mix — everything else receding in place, a column coming to full
strength under the pointer or focus; and a variant, **B / bare**, which
also dropped the receded rows' boxes. It was shown to John as a
five-strip picture, then merged into `source/` uncommitted so he could
reload and play it. His verdict: "Neither, go back to regular, we'll
ideate on visual hierarchy later." It was taken back out; nothing of it
is on `round-11`. It is kept on the branch **`proposal/hierarchy-round-11`**
(cut from `5d88093`: a `headline: true` flag on defs and on `PADS.aim`,
one CSS block under `:root.ranked`, a tier 4 in the panel harness). So
the round's opening complaint is half answered — fewer things, not yet
hierarchy — and the other half is his to reopen.

**3. The hue is removed** (`9a37cd9`). John, having asked for RGB access
and got the three levels beside the hue: "I don't like the hue knob after
all, we can get rid of it. I like the RGB sliders." A real removal:
`hueShift` is gone from DEFAULTS, the panel, the jobs, the registry and
the output program (`uHue`, `hueMatrix`). The output order is fold ·
split · levels, and the colour column is the split pad, then red, green,
blue. A stored or preset `hueShift` is read by nothing (presets apply by
looping over the control table, so an unknown key cannot throw). The knob
control form stays: `mirrorAngle` is now the only knob. *Sort by hue* in
the Video engine is a different thing and stays. Stored params 53 → 52.
The last tree with the hue is `537f9d0`.

**4. Sort, flow and the Video engine regrouped** (`b052503`). John,
after trying the panel: "Jitter can move below 'follow motion'. Bring
'flow mode' out of the engine back to the flow column at the top of it.
Take 'Ribbons' and 'Sort Passes' out of the engine and put them back in
the sort column underneath Jitter."

- sort = amount · edges · follow motion · jitter · ribbons · sort passes
  — with the Video header and the caption, all eight of the mixer
  column's cells. Ribbons went to the engine in round 9 because he never
  played it; he has asked for it back.
- flow = flow mode · the direction · curl pad · flow scale · flow speed.
- Video engine = sort by · max res · max videos · clear buffer · clear
  min s · clear max s: six rows, **one column again when open** (it was
  nine and wrapped).

**Flow mode is no longer gated on curl or direction.** In the engine it
hid at curl 0 unless the direction was off 0 (`ANGLE_TOO`: it is also the
direction's quantizer — facets turns the sort in 45° steps, paths
glides). At the top of the column, above the pad that sets curl and
direction, a row that came and went would shift the pad under the
player's hand, so it now stays whenever video or images are on and its
tip says when it changes nothing (curl 0 with the direction on a multiple
of 45°). `ANGLE_TOO` and its code are gone; flow scale and flow speed
still hide at curl 0. Sort passes, which in the engine was gated only by
the engine's fold, answers to the mediums like its neighbours. Face rows
22 → 25. Version 0.11.1.

Then, playing that build, the same evening:

**5. Ribbons and sort passes are one pad** (`d493cbc`). John, right after
asking for the two rows back: "Can you put ribbons and sort passes
together on an XY pad?" `PADS.weave`, *ribbons · passes*, under jitter in
the two cells the rows had: ribbons across on a log axis (the middle is
16), passes up, the bottom edge no sort; at his resting 256 / 64 the dot
sits in the top-right corner. See *The pads*. Seven pads; face rows
25 → 24.

**6. The dry · wash pad stands, on his second thought.** He asked to
"re-separate 'dry' and 'wash' into 2 separate sliders. Wash should be
under Dry" — and minutes later, before it was merged: "Cancel the
dry-wash change, I like the pad". The split was started in a worktree
and discarded; nothing of it reached the branch. A decision confirmed,
not a change: he weighed the two sliders against the pad and kept the
pad.

**7. Flow mode at the foot of the flow column** (`7d6a4ab`; merged before
item 5's commit). John: "And move 'flow mode' below 'flow speed'." It
stays ungated: it is reachable at every point of the aim pad, curl 0
included, where it still picks the direction's 45° steps or the glide.
The reason it was ungated at the top no longer applies — nothing below
the pad can move the pad — but neither does a reason to gate it: what
hides at curl 0 (then flow scale and flow speed, now their pad) sits
between the aim pad and flow mode, so flow mode simply rises to sit
right under the aim pad, which heads the column and never moves.

**8. Flow scale and flow speed are one pad** (`8891468`). John, after the
ribbons · passes pad: "Might as well continue the theme and combine flow
scale and flow speed into an XY pad." `PADS.swirl`, *scale · speed*,
between the aim pad and flow mode: flow scale across on a log axis (he
plays it low; 1–4 is now about half the pad, the middle 3.5), flow speed
up, the bottom edge frozen shapes. Both keys still gated on curl, so the
pad hides whole at curl 0. The defs keep their labels, *flow scale* and
*flow speed* (his "Flow scale and Flow speed still make sense to me"):
they name the typed fields, captioned `sc` and `sp`. Eight pads; face
rows 24 → 23. Version 0.11.2.

## The panel as it stands (at `8891468`)

| Section | Group | Rows |
|---|---|---|
| Video | sort | amount · edges · follow motion · jitter · ribbons · passes (pad) |
| | flow | direction · curl (polar pad) · scale · speed (pad) · flow mode |
| | feedback | feedback · trail · blend · blend amount |
| | transform | drift (pad) · zoom · twist (pad) · mirrors · mirror angle |
| | colour | split (pad) · red · green · blue |
| | engine (folded) | sort by · max res · max videos · clear buffer · clear min s · clear max s |
| Audio | (none) | mix · dry · wash (pad) · wobble (pad) |
| | engine (folded) | smear · tail · body amount · ring time · drive · max sources · smear clear · clear fade s · clear min s · clear max s |

**Face rows 25 → 23 over the round**, counted from `source/panel/defs.js`
at each commit with a pad as one row and the feedback switch as a row,
engines excluded (at the start: sort 5, flow 4, feedback 5, transform 4,
colour 2, Audio 5; at `8891468`: sort 5, flow 3, feedback 4, transform
4, colour 4, Audio 3): `e37c129` took three (25 → 22), the levels added
three (25), the pads took two (23: direction and curl became one row,
dry and level one; the wobble's rate never had a row of its own), the
hue took one (22), the regroup brought three back (25), the ribbons ·
passes pad took one (24) and the scale · speed pad one (23); moving flow
mode changed no count. (The sweep's docs had the start as 26, one row
high.) **Pads 3 → 8** (drift, zoom · twist and split; then direction ·
curl, dry · wash, wobble; then ribbons · passes and scale · speed). In
`PADS` order: weave, aim, swirl, drift, spin, split, voice, warble.
**Three log axes** (`curve: 'log'`): `streak`, `flowScale`,
`audioFbWobbleRate`. **Stored params 49 → 52** (`gainR`, `gainG`,
`gainB`, `audioFbWobbleRate` added; `hueShift` removed; the last two
pads added no key). Still six effect columns, in view from 1634 px: the
columns' widths did not change (the last three commits touched only a
comment in `panel.css`). In the mixer the sort column is the Video
header, its caption, four rows and the ribbons · passes pad's two cells,
all eight; flow its caption, the direction · curl pad's two cells, the
scale · speed pad's two cells and flow mode, six — two pads stacked,
one round, one square; colour its caption, the split pad's two cells and
the three levels, six; Audio its header's two cells, mix and the two
pads, seven. More than half of what the face plays is now on pads: eight
of its 23 rows are pads, carrying 16 of the 31 parameters on the face
(the other 15 rows, the feedback switch among them, carry one each). A
pad's label
column is 70 px (66 in round 10): "direction" is the widest word a pad
label breaks into.

Sort by in the engine is still a sort key (it answers to the mediums,
not to feedback); clear buffer still hides with feedback off; tail still
hides with smear off; follow motion hides only with the video chip off;
the ribbons · passes pad and flow mode hide only with both mediums off;
the scale · speed pad hides whole at curl 0.

## Trade-offs, stated

- **Three rows a fold away** (aesthetic and minimalist design over
  recognition rather than recall). Sort by, clear buffer and tail are no
  longer on the face, so a stranger meets fewer knobs — which is what he
  asked for as a fresh user — and anyone who wants them has to know the
  engine exists. Each move follows his own use: "probably don't need",
  "never cleared", "keep it all the way up". The cost lands on the
  stranger who would have tried sort by; the effect is subtle to the
  undiscerning eye, his words, so little is lost there. (Ribbons, sort
  passes and flow mode went the other way later the same day; below.)
- **Clear buffer is a trigger in a fold** (flexibility lost, on
  purpose). A button is the kind of control that wants to be at hand; it
  sits beside the clear rhythm it interrupts, where it reads as part of
  one idea, and he has never used it.
- **Tail sits in the fold while the wash and the wobble stay out**
  (minimalism over internal consistency). It sits under the switch that
  gates it, the same split round 9 accepted for the switch itself.
- **A row called curl in a group called flow, beside flow scale and flow
  speed** (match with the real world over consistency and standards).
  The row now says what it does — the ribbons curl — and the column
  name, the two shaping rows and flow mode keep theirs, on John's
  word: "Flow scale and Flow speed still make sense to me." (At head
  curl is an axis of the direction · curl pad, flow scale and flow speed
  the axes of the scale · speed pad under it, and flow mode the column's
  last row.) A
  stranger reads one name that differs from its neighbours; John reads
  the knob he kept confusing named for what he sees.
- **Edges breaks old stored values** (a slider with no dead travel over
  consistency with what was saved). A value stored or captured in a
  preset before `7a78a99` means something stronger now: his own −0.25
  sat in the old dead zone (a cutoff of 0.75) and is now a cutoff of
  ~0.14. Press **default** or re-set it. A migration would have had to
  guess which old values were deliberate.
- **Follow motion's range is cut in half** (efficiency for the performer
  over the full range). The top half is no longer reachable from the
  panel; he says it is never useful.
- **The spacer adds an element to the page** (the page's integrity, a
  little, for a lift on the site he uses most). Round 9 promised two
  declarations on `<html>` and nothing else. The spacer is one empty,
  hidden, inert element, only where padding failed, verified by effect
  and removed on every way out — but it is a node a page's script can
  see, and the 2 s clock is work on every such page while the strip is
  up. A page that throws it out gets it back once per tick.
- **The lift is still only the end** (visibility of system status: the
  strip still covers whatever sits under it mid-page). Stated to John
  rather than implied by the fix.
- **A second pad form to learn** (consistency and standards against
  match with the real world). Every pad so far read across and up; the
  aim pad reads by bearing and distance. A stranger who has learnt the
  drift pad meets a round one that behaves differently — but a direction
  is a bearing, and a round surface with a needle says so on sight,
  where an x/y pair for an angle would have to be decoded.
- **Arrows follow the surface, so ↑ lowers the number** (match with the
  real world over consistency with every other control). On the polar
  pad ↑ moves the dot outward, toward the rim, which is curl's minimum;
  the typed `c` field goes down as the key goes up. The alternative
  would have the dot move away from the arrow pressed.
- **"Level" leaves the face** (match with the real world over
  consistency with the docs and the past). The pad says *wash*, the
  thing heard; the stored key is `audioFbReturn`, parameters.md and the
  tip still say level, and a performer who knew "level" has to find it
  as the pad's y.
- **The panel ends two rows smaller, and that is not two fewer things to
  learn** (minimalism, honestly counted). Net of the round: face rows
  25 → 23, pads 3 → 8, stored params 49 → 52 (the three levels and the
  wobble's rate in, the hue out). More than half of what the face plays
  is on pads now — 16 of its 31 parameters, on eight surfaces. What the
  round did was trade sliders for pads — eight rows and a new key became
  five surfaces — cut what he did not use (sort by, clear buffer and tail
  from the face; the hue entirely), add the levels, and, on his word
  after playing it, bring three engine rows back, two of them then folded
  into a pad. A pad is two parameters: a stranger meets fewer rows, not
  fewer things, and has to find each pad's two axes (the tips and typed
  fields name them). Audio went from five rows to three and feedback from
  five to four; transform stayed at four; flow went from four to three;
  colour from two to four; sort stayed at five, and fills all eight
  mixer cells.
- **Levels beside hue, then instead of it** (flexibility over
  minimalism, then minimalism back). For an afternoon there were two
  ways to colour the picture, and they interacted (the levels acted on
  the hue's result). John chose "Beside hue", played both, and cut the
  hue: "I like the RGB sliders." Colour is now one idea — how much of
  each channel, and where it sits.
- **A round that set out for "fewer things" ends with ribbons and sort
  passes back on the face** (user control over minimalism, and evidence
  from use over the brief). Round 9 filed ribbons in the engine because
  he never played it; with the panel in his hands he asked for both
  back, under jitter, and then for both on one pad. The sort column now
  fills all eight mixer cells. A stranger meets one more surface whose
  difference from jitter has to be learnt from the tips; the player
  reaches it without opening a fold.
- **Flow mode shown where it can do nothing** (consistency of place over
  minimalism and visibility of status). At curl 0 with the direction on
  a multiple of 45° the row changes nothing, and a gated row elsewhere in
  the panel would hide. It stayed ungated at the top so the pad would not
  move under the hand; at the foot that reason is gone, but it is still
  reachable at every pad position (at curl 0 it still picks the
  direction's steps off the 45° multiples), so it stays shown. Its tip
  says when it does nothing.
- **Three log axes whose typed fields are linear numbers** (match with
  the real world over consistency). Ribbons, flow scale and the wobble
  rate are laid out by ratio on their pads — every doubling of ribbons
  an eighth of the travel, flow scale's 1–4 about half of it — so the
  dot goes where the effect changes; the typed fields, storage and
  presets stay plain numbers. Equal travel is not equal amounts on those
  three axes and is on every other, and nothing on the surface says
  which is which; the arrows move by travel (1%, or a grid step), so a
  press near the top of ribbons moves 14, near the bottom one.
- **Two pads stacked in the flow column, one round and one square**
  (consistency and standards, at a cost). The direction · curl pad reads
  by bearing and distance, the scale · speed pad under it across and up.
  Side by side the two forms are easiest to confuse; the round surface
  and its needle are the cue.
- **Words that live only in field names and tips** (match with the real
  world over recognition). "Level" left the face with the dry · wash pad
  (its field is `w`); now "flow scale" and "flow speed" have too — the
  pad says *scale · speed*, the fields `sc` and `sp` — though the defs
  keep the labels, on his word ("Flow scale and Flow speed still make
  sense to me"). "Ribbons" and "sort passes" survive in the pad's label,
  *ribbons · passes*. A performer who knew the old row name finds it
  under the field's hover, not on the face.
- **A pad that hides whole at curl 0** (visibility of status against a
  steady layout). At the aim pad's rim the scale · speed pad goes, and
  flow mode moves up two cells to sit under the aim pad; drawn inward,
  both come back between them. The aim pad never moves, so the hand on
  it is safe; what moves is below it, and only flow mode's place
  changes. The alternative — a pad that stays but does nothing — is the
  greyed control John asked not to have (2026-10-11).
- **The hierarchy half of the brief is not answered** (aesthetic and
  minimalist design, deferred). A proposal for it exists and John
  declined it for now; every row on the face still has the same weight.
- **Follow motion's first second with feedback off** (consistency with
  the feedback keyframe over an instant response): raising it from 0
  starts with the whole picture sorting.

## Open

- **Visual hierarchy** — the other half of "fewer things to look at and
  more visual hierarchy to guide my attention". A proposal (one lit
  control per column, the rest receding; and a bare variant) was built,
  tried and declined for now: "Neither, go back to regular, we'll ideate
  on visual hierarchy later." His to reopen. The proposal is kept on
  branch `proposal/hierarchy-round-11` (cut from `5d88093`, so it still
  names the hue as colour's headline); nothing of it is on `round-11`.
- **The docked window**: build it only if he shares the whole screen in
  sets. Asked; not answered.
- **Automation** (mirror angle on an LFO or absTime, other knobs in
  motion): deferred by John, not rejected.
- **The pads' design calls** (above): the needle, the dead centre's snap
  to curl 1, the captions (now also `r` / `p` and `sc` / `sp`), dry-only
  with the smear off, the resting dots half off the edge (ribbons ·
  passes rests in its top-right corner), "level" off the face and now
  "flow scale" / "flow speed" too — the building agents', for him to
  overrule. The two log axes he asked for by placement, not by curve
  (ribbons, flow scale): whether the middle of each pad (16; 3.5) is
  where his hand wants it.
- **The two new pads under his hand.** Both were asked for and built
  within the hour, and he has not reported back on either; nor on flow
  mode at the foot.
- **The flow field on footage**: the stretched channels, the drift
  along rotated axes.
- **The edges constants by eye** (`EDGE_GATE_SPAN` 0.25,
  `EDGE_GATE_CURVE` 2).
- **Feedback vs sort confusion** ("some of them only effect the feedback
  and some of them effect the sorting"): follow motion no longer hangs on
  the feedback switch, which removes one case; the rest waits with the
  hierarchy (above).
- **Flow scale** — "on the fence about improving it or removing it": the
  grid is broken up and it is now an axis of the scale · speed pad, laid
  out where he plays it; removal is not decided.
- **Jitter, flow speed, blend amount**: left as they are, at his word.
- **"Only one audio effect"** (round 10): still open. The wobble pad
  gives the wash a second dimension; whether that reads as a second
  effect is his ear's call.

## How the work was done

Opus agents for the mechanical parts, a Fable agent for the pads (John,
standing instruction: "Use opus agents for dirty work and Fable agents
for creative/cognitive work."). Each feature in its own git worktree,
squash-merged one feature per commit by the main session, every suite
re-run on the merged tree before each commit. The session was restarted
mid-round; partial work survived in the worktrees and was finished from
there.

## Verification

Headless Chrome, `node test/headless.mjs index panel strip text audio`,
all run together on the merged tree by the main session at **`8891468`**:
visual **134/134**, panel **505/505**, strip **90/90**, text **35/35**,
audio **33/33**.

How the counts got there. At the sweep (`5d88093`; the panel count from
the log-axis commit after it): visual 136 (118 at round 10: +6 the edges
map pinned and containment and permutation re-derived on the new scale,
+5 the levels, +6 follow motion with feedback off, +1 no grid at flow
scale 12), panel 472 (431: +1 the face, +10 the levels, +1 follow
motion, +26 the pads, +3 the log axis), strip 90 (75: the spacer on the
YouTube layout — lifted at both heights, scroll-into-view above the
rail, following the page, put back once when the page removes it, gone
in fullscreen and back after, the root exactly as it was on destroy),
text 35, audio 33 (26: the wobble rate). Then:

- **The select row** (`537f9d0`): panel 472 → 473 — the value cell
  blank and the dropdown showing its longest word whole.
- **The hue's removal** (`9a37cd9`): visual 136 → 134 — the two checks
  that were the hue's own went (the exact channel swaps at 120°/240° with
  greys unmoved; the rotation about the grey axis between them); the
  checks that used the hue to prove something else were re-pointed at the
  split, the mirrors or the levels (bit-identical at rest, the kept wedge
  under three mirrors now levelled rather than hue-turned, determinism).
  **One honest loss**: the levels' order check now shows that no red
  escapes the red fader, including red the split displaced — not the
  order itself, which bytes cannot show for a channel move. Panel 473 →
  474, its hue checks rewritten rather than dropped: "the hue is
  declared" became "the hue is gone" (no default, no
  row, colour = split · red · green · blue, no invert), the colour
  column's render check lost its dial, and the A/B's size check measures
  the mirror angle's dial instead.
- **The regroup** (`b052503`): panel 474 → 482. New: the three
  regrouped columns exactly (sort, flow, the Video engine); flow mode's
  tip; flow mode's dropdown showing its longest word whole at each mixer
  width with nothing beside it; the open Video engine as one column.
  Rewritten: the engines' contents (six Video rows, no ribbons, sort
  passes or flow mode), the sort column as all eight cells, the flow
  column with flow mode above the pad, and the curl-0 gate checks, so
  flow mode stays shown and ungated above the pad at 0° and turned
  alike. Strip,
  text, audio and visual unchanged.
- **Flow mode to the foot** (`7d6a4ab`): panel 482 → 482, strip 90 —
  no new checks; the flow column's order, flow mode's place in the
  group, the column's render at each mixer width and the curl-0 gate
  checks were rewritten so that at the rim flow mode is the row right
  under the aim pad, and brought back inside it sits under flow speed
  again, the pad never moving; the strip's round-pad check likewise.
- **The ribbons · passes pad** (`d493cbc`): panel 482 → 492. New: the
  pad declared (keys, axes, label, captions, ranges and rests kept); the
  log axis as pure functions (the middle 16, each power of two k/8 of the
  way, integers that clamp and snap); one row in the sort column's last
  two cells; a double-click on the name to John's rest, the dot in the
  top-right corner; drags (the centre is 16 and 32, the bottom-left 1
  and 0); the dot by ratio; every arrow press moving and staying in range
  on the integer grid; typed values; the mediums gate; a double-click on
  the pad. The sort column's render check now ends in the pad.
- **The scale · speed pad** (`8891468`): panel 492 → 505. New: the pad
  declared; the flow scale axis by ratio (√12 settling to 3.5; 4 about
  0.56 across, where linear put it at 0.27); its tip and the flow
  caption's column order; one row between the aim pad and flow mode,
  square, fields `sc` / `sp`; the dot at John's rest in the lower left;
  drags (the centre is 3.5 and 0.1); the dot by ratio; arrows on the 0.5
  and 0.005 grids (22 presses end to end, 40 for speed); typed values;
  double-clicks; the pad hiding whole at curl 0 with flow mode right
  under the aim pad, and returning between them; the mediums gate. The
  flow column's render check now measures two pads, the round one and
  the square. Strip, text, audio and visual unchanged.

The 0 px `<html>`/`<body>` and the spacer's +240 px were measured on the
live YouTube watch page. **Not verified:** anything in real Chrome beyond
John's own tries of the panel between commits (he reloaded and reacted
to the hierarchy proposal, the hue, the grouping and the regrouped
build; no checklist item has been reported back) — the spacer on the
real YouTube inside the extension's isolated world (and the page not
jumping while the reader rests at the end), the edges scale by eye, the
pads under a hand (nothing reported back on the two newest, ribbons ·
passes and scale · speed), the RGB levels and the flow field on footage, the wobble
rate by ear, follow motion with feedback off on real video, the
regrouped columns in a set.
