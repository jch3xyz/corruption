# CORRUPTION: the approachability problem

**Status: framing only. No research done, nothing decided, nothing built.**
Recorded 2026-12-15 from a conversation with John on 2026-12-14, after
user testing of 0.11.x. John asked for the problem to be written down so
the next session has the context; he said design research is not the
next step yet. Read this before proposing any change to the panel's
overall form. The quotes are John's.

## Where the panel stands

John considers the main goal of the last rounds met: the controls are
intuitive in the sense that even without knowing what a knob does,
moving it makes something visible happen at once. Further small tweaks
in that direction are possible, but the current panel is "far and away
better than the first version in that regard."

He is also happy with how simple it now is:

> "There's very few high impact effects and very few high impact
> controls exposed for each effect, and they're arranged in columns so
> that I find it fairly easy to find things that I want to do, which I
> could not say about the previous two versions, where even I would get
> lost or not remember what a certain knob did based on what its name
> was."

So the problem below is not "too many controls" and not "bad labels".
Do not answer it with more pruning or relabelling.

## The problem

At first glance the interface is not approachable for people who are not
technical.

> "Most people there that aren't techie, their initial reaction was,
> I'm afraid to press the wrong thing."

> "It doesn't feel like a toy or a game. It feels like a cockpit or
> control panel where it's possible to do something wrong."

Two causes, in John's account:

1. **The gallery context.** He had to convince people the piece was
   interactive at all.
2. **The interface itself.** It reads as equipment.

What happened next is the important part:

> "Usually what I was happy with is that moving any knob made something
> happen, and that made them happy, and then they were in."

So the panel works from the second touch onward. What fails is the
moment before the first touch, and in the room John was the fix, giving
people permission. Without him there, nothing does.

### Why the current direction cannot solve it

The panel was modelled on software instruments in a DAW such as Ableton:
a device with labelled knobs, many of the labels familiar from other
synthesizers (wet, dry, feedback). John is a DAW user, and so were the
people who played it most readily in earlier rounds. The assumption was
that good labels and few knobs would make it approachable.

> "Just because I've labeled it wet dry doesn't mean that they have any
> previous experience with that idea."

The usability yardstick in use since October (Nielsen's ten heuristics)
measures how well someone gets on once they are using a thing.
Approachability is decided earlier, in the first seconds, before anyone
touches anything. That is why further work along the heuristics is not
expected to close this gap.

## Who the player is

Still open. John said the instrument mindset is hard to leave "and maybe
I don't have to. Maybe that has something to do with my target
audience." Three people are in play and they pull differently:

- **John performing.** He plays it by mouse on a shared screen, and the
  knobs moving on screen are part of what the audience sees (CLAUDE.md).
  The mixer serves him well.
- **The synth-literate stranger.** The round-2 avatar. Also served by
  the mixer.
- **The non-technical visitor.** In the latest testing, often the one
  having the most fun once past the first touch. Served badly at first
  glance.

How far any change needs to go depends on how much the third person
matters. That is John's call and has not been made.

## What testers reached for

From John's observation of the non-technical people who enjoyed it most:

- **Amount and follow motion.** The wet/dry-like controls: obvious
  change either way.
- **Mirrors.** John's favourite and most people's. It changes the
  picture drastically, and its symmetry reads as a mandala. People
  described it as **meditative**.
- **The colour controls, especially split.**
- **The XY pads** were useful, but "you can't make everything an XY pad,
  because there's a sense of there being too many of them, and it's
  still overwhelming."

Where people got lost was **feedback**: the subtlest effect, and one
whose visibility depends on other settings:

- With mirrors on, feedback happens before the fold, so much of it is
  cut away into rotated slices.
- With amount low, feedback is barely visible.
- Without dark areas in the picture, people see the flow field and
  cannot tell what feedback means.

John does not want to remove feedback. (The feedback column was hidden
and its values fixed on 2026-12-12; see build-plan.md.)

### A rule that falls out of this

Every favourite does something visible **whatever the other controls
are set to**. Feedback is the one effect whose visibility is
conditional. Proposed, not yet adopted: **a control a stranger meets
first has to work unconditionally.** The 2026-12-12 change already acts
on it.

## Ideas raised, none chosen

Recorded so they are not re-derived, with the objections raised at the
time.

- **A simple front screen with about four big knobs and an "advanced
  controls" button leading to the current panel.** John's own first
  idea, which he distrusts as "too obvious of a solution that's not
  changing paradigms in the way my intuition is telling me to", while
  noting that "intuition doesn't mean correct". The objection: it aims
  at control count, which he says is no longer the problem, and four
  labelled knobs still read as equipment. If it is ever built, the rule
  above says which controls go on it.
- **The picture as the control surface.** Nam June Paik's interface was
  a magnet held against the glass: no labels, the picture bent under the
  hand. Dragging on the video itself would set an effect. Related to
  "handles on the media itself", logged in October as an outside-the-box
  form (build-plan.md open item 9).
- **The kaleidoscope as the metaphor.** It came from the visitors rather
  than from the proposal: mirrors was the favourite and was described as
  a mandala and meditative. It is a toy nearly everyone has held, with
  one gesture, that cannot be turned wrong.
- **Attract mode.** The panel plays itself when idle, as arcade machines
  do; a touch takes over. It shows that the thing moves and that
  movement is safe. It fits the performance use, where moving knobs are
  already part of the show.
- **A visible way back.** One obvious "start over" control, so nothing
  feels permanent.
- **Words at the threshold.** A line on the wall or the panel: touch
  anything, nothing breaks.
- **Body tracking (MediaPipe).** Raised by a visitor at an art crawl,
  logged in round 2 (design-review.md M10). John's objection still
  stands: if a person cannot do the specific thing they want, it is not
  an instrument.

The last four are cheap and work at the threshold without touching the
panel's structure.

### Constraints any answer has to respect

- John performs with the mixer. Whatever is added, the current panel
  stays reachable and stays what he plays.
- The panel is built from one table (`source/panel/defs.js`) and already
  changes layout by shape, so a second face over the same parameters is
  structurally possible.
- "Usability against bloat: cut before adding" (CLAUDE.md) still holds.

## Precedents to collect when research starts

Named from memory, not yet checked:

- **Kai's Power Tools.** 1990s image filters with deliberately strange,
  toy-like controls. Closest in domain, and the cautionary tale about
  discoverability.
- **Photo Booth and Instagram filters.** Choose by seeing a live result,
  with no parameters shown.
- **Electroplankton, Bloom, Patatap, Chrome Music Lab.** Sound toys
  where any touch makes something good and no control is named.
- **Kaoss Pad.** One surface a non-musician can play in seconds.

## The framing, as it stands

A problem statement to start from:

> How do we make the first touch feel safe and inviting, with nobody
> there to give permission?

What to measure when this is tested, since task completion is the wrong
test:

- Does a stranger touch it without being told to?
- What do they touch first?
- How long do they keep exploring unprompted?
- What words do they use for what they see? Those words are the
  vocabulary.

The usual next step in a design method would be a few cheap tries at
the threshold, counted against those measures, before rebuilding
anything. **John has not asked for that yet.**
