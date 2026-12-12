// The panel's control table: which knob, what range, which section, and the
// hover copy for every one of them. Kept apart from panel.js so the panel
// harness can import the definitions and the pure value helpers without
// booting the UI.
//
// Section membership is John's call (2026-08-20): the sort knobs that video
// and images genuinely SHARE live under Video — so their tooltips say so
// rather than the layout lying about it. The Images section went with image
// feedback (removed 2026-10-12, John): stills have no knobs of their own.
// `enabled`, `video`, `images`, `textScramble` and `audioEnabled` belong to
// no section: they are the global block above the first divider — the A/B
// (`enabled`) and the four medium chips, which are the only face of their
// keys (since 2026-10-11; before that text and audio also had a row in their
// section). Text is an on/off effect with no knobs — its slider went with its
// section (John, 2026-10-11) — so the sections are Video and Audio.

import { DEFAULTS, FEEDBACK_BLENDS, SORT_BY } from '../content/params.js';

export const SECTIONS = [
  {
    id: 'video',
    title: 'Video',
    tip: 'Videos, and what they share with images. Sort is what you see and where, Flow how and which way it runs, Feedback the trail it leaves, Transform where the trail goes and the mirrors, Colour the split and three levels, Engine setup, folded away. Images take sort, flow, the mirrors and colour; the trail and its pads are video only.',
  },
  {
    id: 'audio',
    title: 'Audio',
    tip: 'Sound: a process done to the audio, not a synth the audio drives. The source passes through a fixed resonant body, then a long smear. Mix sets how much of it replaces the original; one pad balances the source (dry) against the smear (wash), the other bends the smear’s pitch. The line beneath says what is passing through right now.',
  },
];

// Groups inside a section (design review M4/M8, 2026-10-12). Since the
// handles round (John, 2026-10-12) an effect group holds only its handles —
// controls named for what they do to the picture or the sound — and
// whatever shapes rather than steers is filed in the engine. Round 9 (John's
// field data, 2026-12-06): Video is sort · flow · feedback · engine (where
// dissolved into sort, the flow's size and pace came up beside the
// direction) — and since round 10 transform, between feedback and the
// engine: the two pads that move the trail, and the mirrors; then colour,
// the channel split and (round 11) the red, green and blue levels (the hue
// that stood first went the same day) — and Audio is ONE effect — its handles carry no `group`
// and sit directly under the section header, with only the engine as a
// group. Round 11 (John's notes, 2026-12-07) filed three more rows he does
// not play — sort by, clear buffer, the smear's tail — in the engines, so
// Audio's face is four handles — which round 11's pads then play as three
// rows: mix, the dry · wash pad, the wobble pad (PADS below; the flow
// column's direction and curl became the polar aim pad in the same pass).
// Then, after trying the panel (John, 2026-12-07): "Take 'Ribbons' and 'Sort
// Passes' out of the engine and put them back in the sort column underneath
// Jitter", jitter below follow motion, and flow mode "out of the engine back
// to the flow column at the top of it" (then, the same day, "below 'flow
// speed'", its foot) — so the Video engine is setup alone
// again: sort by, max res, max videos, clear buffer and the clear rhythm. A
// row names its group with `group`; rows
// without one render above any group. An `engine` group is folded away behind a disclosure; its open
// state is panel furniture (storage key `engineOpen`), not a parameter.
export const GROUPS = [
  {
    id: 'sort',
    section: 'video',
    title: 'sort',
    tip: 'The visible effect: runs of the picture rearranged into ribbons. How much sorts, whether only what moves does, then how much it boils; last, one pad for how far a ribbon runs and how settled the sort gets. Every image takes these too, except follow motion.',
  },
  {
    id: 'flow',
    section: 'video',
    title: 'flow',
    tip: 'Which way the sort runs and how much the ribbons curl along a slowly changing current; then one pad for the size of its swirls and how fast they change; then the shape of the current, facets or paths. Every image takes these too.',
  },
  // Hidden (John, 2026-12-12): its four keys are FIXED in params.js, so the
  // column is off the face; its rows stay in the DOM for storage and presets.
  {
    id: 'feedback',
    section: 'video',
    title: 'feedback',
    hidden: true,
    tip: 'The trail: each frame laid over the last, so damage builds, moves and fades. Its switch, then how long it lingers and how the trail meets the new frame. Where it goes is Transform, the next column; the button that wipes it now is in the engine. Video only.',
  },
  {
    id: 'transform',
    section: 'video',
    title: 'transform',
    tip: 'The picture’s geometry. Two pads move the trail each frame — slide it (drift), grow or shrink it about the centre (zoom), turn it (twist); push the point and the trail goes that way. They need feedback and are video only. Beneath them, the mirrors fold the finished picture, video and images alike.',
  },
  // colour (round 10; John: "the colour column", and no invert): what is
  // done to the finished picture's colour on the way to the canvas — the
  // channels pulled apart, then (round 11) how much of each reaches the
  // screen. Like the mirrors it is at output, so it needs no feedback and
  // shapes stills too.
  {
    id: 'colour',
    section: 'video',
    title: 'colour',
    tip: 'The finished picture’s colour. Split pulls red and blue apart; red, green and blue set how much of each reaches the screen. Done last, on the way to the screen, so the sort and the trail are untouched underneath. Video and images alike.',
  },
  {
    id: 'engine',
    section: 'video',
    title: 'engine',
    collapsible: true,
    tip: 'Setup rather than look: what decides which pixel climbs, and whether the sort keeps to the picture’s edges or off them; the detail the sort works at and how many videos it bends; a button that wipes the trail now, and how often it wipes on its own. Folded away until you open it.',
  },
  {
    id: 'engine',
    section: 'audio',
    title: 'engine',
    collapsible: true,
    tip: 'Setup rather than sound you ride: the smear’s own switch and how long its tail hangs on; how loud the body rings, for how long and how hard it is struck; how many sources; and whether the smear ever wipes itself. Folded away until you open it.',
  },
];

// Appended under every parameter's tooltip — the two gestures that are not
// discoverable from looking at the row.
export const ROW_HINT = 'Double-click the name to put it back to the marked preset.';
// A trigger row (type: 'trigger') is a button, not a setting: it has nothing
// to put back, so its hint replaces ROW_HINT.
export const TRIGGER_HINT = 'A button, not a setting: presets, default and double-click leave it alone.';
export const NUM_HINT = 'Type + Enter; ↑/↓ steps (shift ×10); out of range clamps.';

// Labels are the player's words (synth vocabulary: wet/dry, decay, gate,
// ring time); keys are the machine's and never change — storage, presets
// and parameters.md all speak in keys, and every tooltip ends with its key.
// Tips lead with what you see or hear, then the author's precise sentence.
// Order here is render order within each section and group.
export const DEFS = [
  {
    key: 'enabled',
    label: 'enabled',
    type: 'toggle',
    tip: 'The whole piece on or off — video, images, text and sound. Click to latch; hold past half a second to compare the page untouched, and let go to come back. Ctrl+Shift+D does the same from any page.',
  },
  {
    key: 'video',
    label: 'video',
    type: 'toggle',
    tip: 'Video on/off. Off shows every video exactly as it arrived while images, text and sound keep bending. The Video section below shapes it.',
  },
  {
    key: 'images',
    label: 'images',
    type: 'toggle',
    tip: 'Images on/off. Off puts every still picture back as it arrived. Images take their look from the sort knobs in the Video section.',
  },

  // --- Video · sort: how much, where, how restless, how far and how settled ---
  // Round 9 (John's field data, 2026-12-06): the sort column is the sort and
  // its two gates. The where group dissolved into it once span and the soft
  // barrier were cut — two rows do not earn a column — and the direction and
  // the flow left for a group of their own. Round 11 (John's notes,
  // 2026-12-07): sort by went to the engine, so the column was amount ·
  // jitter · edges · follow motion. Later that day, after trying the panel
  // (John: "Jitter can move below 'follow motion'", and ribbons and sort
  // passes back "in the sort column underneath Jitter"), it is amount ·
  // edges · follow motion · jitter · ribbons · sort passes: with the Video
  // header and the caption, all eight of the mixer column's cells. Then the
  // last two became one pad (John: "Can you put ribbons and sort passes
  // together on an XY pad?"), ribbons · passes, in the same two cells.
  // 2026-12-12 (John: "Edges to the engine"): edges left, so the column is
  // amount · follow motion · jitter · the pad, seven of the eight cells.
  {
    key: 'threshold',
    label: 'amount',
    min: 0,
    max: 1,
    step: 0.01,
    // Shown and played as amount = 1 − threshold, so more is up; stored and
    // preset as threshold.
    invert: true,
    section: 'video',
    group: 'sort',
    tip: 'How much of the picture is sorted. 0 = untouched; 1 = everything but true black, which always holds as a barrier. The most expressive knob. Stored inverted, as threshold (1 − amount). Shapes images too.',
  },
  // The gates (round 8 part 3): each is a condition both members of a pair
  // must meet before they trade, computed identically by both, so every pass
  // stays a permutation; they stack. Both inert at 0. Edges shapes images
  // too; follow motion is video only — it reads the motion trail, which
  // every video frame now carries, feedback on or off (round 11,
  // 2026-12-07; John: "Yes, decouple it."), so it answers to the video
  // chip and no longer to the feedback switch.
  {
    key: 'motionGate',
    label: 'follow motion',
    // 0–0.5 by 0.005 since round 11 (John's notes, 2026-12-07): half the
    // old 0–1 travel, at twice the resolution.
    min: 0,
    max: 0.5,
    step: 0.005,
    section: 'video',
    group: 'sort',
    tip: 'How closely the sort follows motion. 0 = the whole picture sorts; up = only what moves, then only what moves fast. Action smears, stillness heals. Video only.',
  },
  // Jitter sat right under amount from the handles round; since round 11
  // (John, 2026-12-07, after trying the panel: "Jitter can move below
  // 'follow motion'") it follows the gate (two until edges left for the engine, 2026-12-12) and heads what the sort does
  // to the ribbons it makes: how much they boil, how far they run, how
  // settled they get.
  {
    key: 'temperature',
    label: 'jitter',
    min: 0,
    max: 0.5,
    step: 0.005,
    section: 'video',
    group: 'sort',
    tip: 'Random swaps on top of the sort. 0 = clean ribbons; up = grain and shimmer. A fraction of each pass’s decisions is flipped, so ribbons boil at their edges and never settle; dark barriers still hold. Shapes images too.',
  },
  // Ribbons was a sort handle from the handles round until round 9, when it
  // went to the engine as fine shape: John never played it. In round 11
  // (2026-12-07), after trying the panel, he asked for it back: "Take
  // 'Ribbons' and 'Sort Passes' out of the engine and put them back in the
  // sort column underneath Jitter." Sort passes, filed in the engine beside
  // it, came with it. Both still answer to the mediums only. Right after,
  // the same day: "Can you put ribbons and sort passes together on an XY
  // pad?" — so the two rows are one pad, the weave (PADS below): ribbons
  // across, sort passes up, in the two cells the rows had.
  // `curve: 'log'` on ribbons: the engine rounds it down to a power of two,
  // so the pad lays it out by ratio — every doubling the same travel, the
  // middle of the pad 16. Storage, presets, the field and the step-1 grid
  // stay plain integers.
  {
    key: 'streak',
    label: 'ribbons',
    pad: 'weave', // x axis of the ribbons · passes pad
    curve: 'log',
    min: 1,
    max: 256,
    step: 1,
    section: 'video',
    group: 'sort',
    tip: 'How far the ribbons run: the distance a pixel can travel in one frame. Short = fine grain; long = streaks across the frame. The longest swap distance, rounded down to a power of two. Shapes images too.',
  },
  {
    key: 'passes',
    label: 'sort passes',
    pad: 'weave', // y axis: how settled
    min: 0,
    max: 64,
    step: 1,
    section: 'video',
    group: 'sort',
    tip: 'How settled the ribbons get each frame. 0 = no sort; fewer = rough and half-formed; more = fully sorted, at more cost to the graphics card. 18 passes complete one full cycle; 64 run about three and a half. Shapes images too.',
  },

  // --- Video · flow: which way the sort runs (one pad), then the current's size and pace (one pad), then its shape ---
  // The direction (round 8 part 2) was the panel's first KNOB — a rotary,
  // since an angle is a direction to point, not an amount to push. Since
  // round 11 (John's notes, 2026-12-07: "it would be better as an XY pad")
  // it is the bearing of the POLAR aim pad, whose radius is curl (PADS.aim).
  // `wrap: true`: past 359 it comes round to 0, and a typed value wraps
  // rather than clamps (450 → 90). 0–359 rather than 0–360, so every
  // direction has exactly one value.
  {
    key: 'angle',
    label: 'direction',
    pad: 'aim', // the aim pad's bearing (PADS below; x)
    wrap: true,
    min: 0,
    max: 359,
    step: 1,
    section: 'video',
    group: 'flow',
    tip: 'Which way the sort climbs: 0 = up, 90 = right, 180 = down, 270 = left. Turns the flow’s whole pattern too. In facets mode it moves in 45° steps, in paths it glides. Shapes images too.',
  },
  {
    key: 'flowAmount',
    // "curl" since round 11 (John's notes, 2026-12-07): the row is how much
    // the ribbons curl, and "flow" is the column it heads. Key unchanged.
    label: 'curl',
    pad: 'aim', // the aim pad's radius, read outward: the centre is 0 (y)
    min: 0,
    max: 1,
    step: 0.01,
    section: 'video',
    group: 'flow',
    tip: 'How much the ribbons wander. 0 = straight runs; up = they curl along a slowly changing current. Sorting follows a morphing curl-noise field, and every video and image draws its own. Shapes images too.',
  },
  // The flow's size and pace came up from the engine in round 9 (John: they
  // are "impactful enough to be in the main controls"). Still gated on curl:
  // at curl 0 (the aim pad's centre) they hide, directly under the pad that
  // brings them back. Round 11, later (John, 2026-12-07, after the ribbons ·
  // passes pad: "Might as well continue the theme and combine flow scale and
  // flow speed into an XY pad"): the two rows are one pad, the swirl (PADS
  // below) — scale across, speed up — in the two cells the rows had. Their
  // labels stay (John, the same day: "Flow scale and Flow speed still make
  // sense to me"); they name the typed fields.
  // `curve: 'log'` on flow scale: John plays it low ("it looks best with a
  // low value"), and on a linear axis 1–4 would be the left quarter of the
  // pad; by ratio it is about half, the middle √12 ≈ 3.5. Storage, presets,
  // the field and the 0.5 grid stay plain numbers.
  {
    key: 'flowScale',
    label: 'flow scale',
    pad: 'swirl', // x axis of the scale · speed pad
    curve: 'log',
    min: 1,
    max: 12,
    step: 0.5,
    section: 'video',
    group: 'flow',
    tip: 'Size of the swirls. Higher = tighter and busier; lower = broad sweeping currents. Counts noise cells across the frame. Shapes images too.',
  },
  {
    key: 'flowSpeed',
    label: 'flow speed',
    pad: 'swirl', // y axis: how fast the current changes, linear
    min: 0,
    max: 0.2,
    step: 0.005,
    section: 'video',
    group: 'flow',
    tip: 'How fast the current changes. 0 = frozen shapes. The field re-forms in place rather than marching across the frame.',
  },
  // Flow mode was filed in the engine in the handles round as the flow's
  // fine shape. In round 11 (John, 2026-12-07, after trying the panel) it
  // came out to the top of the flow column ("Bring 'flow mode' out of the
  // engine back to the flow column at the top of it", b052503), and later
  // the same day, after playing that build, to its foot: "And move 'flow
  // mode' below 'flow speed'" — below the scale · speed pad since that pad
  // took the two rows' cells). In the engine it hid while curl was 0 unless
  // the direction was off 0 (it is also the direction's quantizer: facets
  // turns the sort in 45° steps, paths glides). It stays ungated, as it was
  // at the top: it is reachable at every pad position, curl 0 included,
  // where it still sets the direction's steps; and the pad above it that
  // hides (scale · speed, at curl 0) sits below the direction · curl pad, so
  // it never moves that pad under the hand — flow mode just rises to sit
  // right under it. Its tip says when it changes nothing instead.
  {
    key: 'flowMode',
    label: 'flow mode',
    type: 'select',
    options: ['paths', 'facets'],
    section: 'video',
    group: 'flow',
    tip: 'The shape of the current. facets = straight runs pooling at fixed seams; paths = ribbons that round their curves. 8 fixed directions, or 16 dithered. At curl 0 with the direction on a multiple of 45° it changes nothing.',
  },

  // --- Video · feedback: the switch, then the handles (the clear button is in the engine since round 11) ---
  {
    key: 'feedbackVideo',
    label: 'feedback',
    type: 'toggle',
    section: 'video',
    group: 'feedback',
    tip: 'A trail: each frame is laid over the last, so damage builds up, moves and fades. Off = every frame fresh, and the transform pads fold away. It wipes clean at slow random moments, or at once with clear buffer — both in the engine.',
  },
  {
    key: 'decay',
    label: 'trail',
    min: 0.8,
    max: 0.999,
    step: 0.001,
    section: 'video',
    group: 'feedback',
    tip: 'How long the trail lingers. Up = longer, so damage piles up before it fades. How much of the trail each frame keeps.',
  },
  {
    key: 'feedbackBlend',
    label: 'blend',
    type: 'select',
    options: FEEDBACK_BLENDS,
    section: 'video',
    group: 'feedback',
    tip: 'How the trail meets the new frame. brighter = only where it outshines the frame (hidden over bright motion); mix = a crossfade; screen = it lightens the frame; add = it piles on and burns out. Video only.',
  },
  {
    key: 'feedbackMix',
    label: 'blend amount',
    min: 0,
    max: 1,
    step: 0.01,
    section: 'video',
    group: 'feedback',
    tip: 'How much of the trail survives against the new frame. 0 = every frame fresh; 1 = the full trail. Video only.',
  },

  // --- Video · transform: the picture's geometry (round 10) ---
  // Two pads, both feedback keys (they hide with feedback off), then the
  // mirrors, which are neither (they stay, and shape images too — so the
  // group no longer hides whole). drift moved here from feedback: it is the translation
  // of the same per-frame transform that zoom and twist complete. The
  // zoom · twist pad is John's "transform" (2026-12-06): each frame the
  // trail grows or shrinks about the frame's centre and turns — the
  // video-feedback tunnel and spiral. Both 0 at rest: the composite is then
  // the one before the transform existed, bit for bit.
  {
    key: 'driftX',
    label: 'drift',
    pad: 'drift', // played as one 2-D pad with driftY (PADS below); x axis
    min: -0.01,
    max: 0.01,
    step: 0.0005,
    // Played mirrored (round 10): the composite samples history at
    // vUV + uDrift, so a POSITIVE stored driftX carries the trail LEFT
    // (tier 0 pins it), while the pad promises the trail follows the point.
    // The view is −driftX, as amount is 1 − threshold: right on the pad is
    // right on the picture, and the stored key, presets and the resting
    // look are untouched. (y needs none: texture v grows downward, so a
    // positive driftY already climbs.)
    invert: true,
    section: 'video',
    group: 'transform',
    tip: 'The trail slides sideways. Negative = left, positive = right. Measured in fractions of the frame per frame. Stored mirrored, as driftX (−value).',
  },
  {
    key: 'driftY',
    label: 'drift',
    pad: 'drift', // y axis of the drift pad
    min: -0.01,
    max: 0.01,
    step: 0.0005,
    section: 'video',
    group: 'transform',
    tip: 'The trail slides up or down. Positive = up; the resting state climbs gently. Fractions of the frame per frame, picture only — it never moves the sound.',
  },
  {
    key: 'feedbackTwist',
    label: 'twist',
    pad: 'spin', // played as one 2-D pad with feedbackZoom (PADS below); x axis
    min: -5,
    max: 5,
    step: 0.1,
    section: 'video',
    group: 'transform',
    tip: 'The trail turns about the centre, every frame. Positive = clockwise, negative = the other way; with zoom, a spiral. 0 = no turn. Degrees per frame. Video only.',
  },
  {
    key: 'feedbackZoom',
    label: 'zoom',
    pad: 'spin', // y axis of the zoom · twist pad
    min: -0.05,
    max: 0.05,
    step: 0.001,
    section: 'video',
    group: 'transform',
    tip: 'The trail grows or shrinks about the centre, every frame. Positive = it comes outward and you dive into it, a tunnel; negative = it sinks toward the centre. 0 = neither. A fraction of its size per frame. Video only.',
  },
  // The output fold (round 10; John: "Mirror -> Kaleidoscope"). One
  // mechanism — N mirror lines through the frame's centre — so one slider
  // sweeps from a mirror into a kaleidoscope. Applied on the way to the
  // canvas only (gl/shaders/output.js): the sort and the trail underneath
  // never see it. Not feedback keys: they answer to the mediums like the
  // sort keys, and the angle to the mirrors (GATE.mirrors: hidden at 0,
  // right under the row that brings it back).
  {
    key: 'mirror',
    label: 'mirrors',
    min: 0,
    max: 8,
    step: 1,
    section: 'video',
    group: 'transform',
    tip: 'Folds the finished picture across lines through its centre. 0 = off, 1 = a mirror, 2 = four-way, 3 and up = a kaleidoscope. Done last, so the sort and the trail are untouched underneath. Shapes images too.',
  },
  // A knob, like direction: an angle is something to point. 0–359, wrapping.
  {
    key: 'mirrorAngle',
    label: 'mirror angle',
    type: 'knob',
    wrap: true,
    min: 0,
    max: 359,
    step: 1,
    section: 'video',
    group: 'transform',
    tip: 'Turns the mirrors. With one mirror, 0 shows the right half on both sides, 90 the bottom, 180 the left, 270 the top. In a kaleidoscope it turns the whole figure. Shapes images too.',
  },

  // --- Video · colour: the split (round 10), then the levels (round 11) ---
  // Both at output, after the mirrors' fold: not feedback keys, and stills
  // take them. No invert (John, 2026-12-06: "forget the invert"). Round 10
  // also put a hue knob first in the column; the levels came in beside it,
  // and then it went (round 11, 2026-12-07, John: "I don't like the hue
  // knob after all, we can get rid of it. I like the RGB sliders.").
  // The split is a pad (PADS.split): the stored sense is the seen sense —
  // +x carries the red image right, +y carries it up — so neither axis is
  // played mirrored (the drift's x had to be; tier 0 pins this one too).
  {
    key: 'splitX',
    label: 'split',
    pad: 'split', // x axis
    min: -0.05,
    max: 0.05,
    step: 0.001,
    section: 'video',
    group: 'colour',
    tip: 'Red slides sideways and blue the other way. Positive = red to the right. A fraction of the frame’s width.',
  },
  {
    key: 'splitY',
    label: 'split',
    pad: 'split', // y axis
    min: -0.05,
    max: 0.05,
    step: 0.001,
    section: 'video',
    group: 'colour',
    tip: 'Red slides up or down and blue the other way. Positive = red upward. A fraction of the frame’s height.',
  },
  // The levels (round 11, 2026-12-07; John, on the one hue knob: "I'd
  // rather have access to the RGB in some way" — three faders, which then
  // replaced it). Plain sliders, 0–2, 1 at rest. Applied LAST, after the
  // split, so each fader is the red, green or blue that reaches the screen. Each row's
  // thumb is tinted its own colour (panel.css, by data-key).
  {
    key: 'gainR',
    label: 'red',
    min: 0,
    max: 2,
    step: 0.01,
    section: 'video',
    group: 'colour',
    tip: 'How much red reaches the screen. 1 = as it is; down = the picture goes cyan; up = red burns out. Done last, so it is the red you see. Shapes images too.',
  },
  {
    key: 'gainG',
    label: 'green',
    min: 0,
    max: 2,
    step: 0.01,
    section: 'video',
    group: 'colour',
    tip: 'How much green reaches the screen. 1 = as it is; down = the picture goes magenta; up = green burns out. Done last, so it is the green you see. Shapes images too.',
  },
  {
    key: 'gainB',
    label: 'blue',
    min: 0,
    max: 2,
    step: 0.01,
    section: 'video',
    group: 'colour',
    tip: 'How much blue reaches the screen. 1 = as it is; down = the picture goes yellow; up = blue burns out. Done last, so it is the blue you see. Shapes images too.',
  },

  // --- Video · engine: setup and the clear rhythm ---
  // Round 11 (John, 2026-12-07, after trying the panel): ribbons and sort
  // passes went back to the sort column and flow mode to the flow column
  // (its top, then its foot; their comments there say why), so the engine is six rows —
  // one mixer column again when it is open.
  // The comparison key (round 8 part 2; John: "visually impactful", and the
  // name is his pick — "sort by" over "sort mode"). Ordering only: the dark
  // barrier stays on luma, so amount means the same under every key. A sort
  // handle from round 8 until round 11 (John's notes, 2026-12-07: "probably
  // don't need"): he sets it, if at all, and does not ride it, so it heads
  // the engine. Still a sort key: it answers to the mediums, not to feedback.
  {
    key: 'sortKey',
    label: 'sort by',
    type: 'select',
    options: SORT_BY,
    section: 'video',
    group: 'engine',
    tip: 'What decides which pixel climbs. luma = the bright rises; hue = colours stratify into bands; saturation = the vivid rises over the drab; red/green/blue = one channel leads. The dark barrier still holds. Shapes images too.',
  },
  // edges went from the sort column to the engine on John's word
  // (2026-12-12: "Edges to the engine"), after sort by: the two engine rows
  // that shape the sort itself. Still a sort key: it answers to the mediums.
  {
    key: 'edgeGate',
    label: 'edges',
    min: -1,
    max: 1,
    step: 0.01,
    section: 'video',
    group: 'engine',
    tip: 'Where the sort may happen, by the picture’s own edges. Centre = everywhere. Right = fills drop out first, until only outlines shred; left = outlines hold first, until only flat areas tear. Shapes images too.',
  },
  {
    key: 'maxRes',
    label: 'max res',
    min: 480,
    max: 1920,
    step: 160,
    section: 'video',
    group: 'engine',
    tip: 'The detail the sort works at. Lower it if video stutters; the result is scaled back up to fit. A cap in pixels on the long side. Shapes images too.',
  },
  {
    key: 'maxVideos',
    label: 'max videos',
    min: 1,
    max: 16,
    step: 1,
    section: 'video',
    group: 'engine',
    tip: 'How many videos bend at once, biggest on screen first; the rest play untouched. Paused videos count, and each gets one sorted still.',
  },
  // A trigger, not a value (round 8, John: "a clear buffer button under the
  // feedback tab"). It went to the engine then only because the feedback
  // column was full; in round 9 it came home as the feedback column's last
  // row; in round 11 (John's notes, 2026-12-07: "I've never cleared the
  // buffer") it is back in the engine, this time beside the clear rhythm it
  // interrupts. Stored as a counter the panel increments (`keyframe`); gated
  // with the feedback keys wherever it sits (hidden with feedback off);
  // excluded from presets (PRESET_EXCLUDED).
  {
    key: 'keyframe',
    label: 'clear buffer',
    type: 'trigger',
    section: 'video',
    group: 'engine',
    tip: 'Wipe the trail to a clean frame right now, on every video. The random keyframe clock still runs.',
  },
  {
    key: 'resetMinS',
    label: 'clear min s',
    min: 1,
    max: 30,
    step: 1,
    section: 'video',
    group: 'engine',
    tip: 'Shortest wait, in seconds, before the trail wipes clean. It clears at a random moment between clear min s and clear max s.',
  },
  {
    key: 'resetMaxS',
    label: 'clear max s',
    min: 2,
    max: 60,
    step: 1,
    section: 'video',
    group: 'engine',
    tip: 'Longest wait, in seconds, before the trail wipes clean. Slow by default: damage builds for half a minute or more before it clears.',
  },

  {
    key: 'textScramble',
    label: 'text',
    type: 'toggle',
    tip: 'Text on/off. Letters rearrange inside their own word, page-wide; anything that is not a letter is a barrier no glyph crosses, so every word keeps its length and the page its shape. Runs under eight characters are left alone, so Home and OK survive.',
  },
  {
    key: 'audioEnabled',
    label: 'audio',
    type: 'toggle',
    tip: 'Sound on/off. Off = every source plays exactly as it arrived. The Audio section below shapes it. The tap on each source stays in place by design; off routes it around the process.',
  },

  // --- Audio: one effect, four handles, no group (round 9; four since round 11) ---
  // John's field data, 2026-12-06: with the body always at full and the smear
  // always on, "it basically feels like there's only one audio effect", and
  // what he rides is mix, dry and wobble. So the handles sit straight under
  // the section header — how much of the source survives (mix, dry), then
  // the wash (level, wobble) — and the body's own knobs, which he leaves at
  // the top, are filed in the engine with the smear's switch. The tail
  // joined them in round 11: he keeps it all the way up. Round 11 also turned
  // the three handles under mix into two pads (John: "between Mix, Dry, and Level
  // all being individual knobs it gets confusing which one I want to turn
  // to"): dry · wash (PADS.voice) and the wobble's rate × depth
  // (PADS.warble). Mix stays a slider above them, as the master.
  {
    key: 'audioMix',
    label: 'mix',
    min: 0,
    max: 1,
    step: 0.01,
    section: 'audio',
    tip: 'Wet/dry for the whole sound. 0 = the sound exactly as transmitted, 1 = all apparatus. Applied after everything else, on 30 ms ramps — unlike dry, on the pad below, which lives inside the process.',
  },
  // Promoted from the engine in round 9: John plays it in performance so
  // some of the source stays intelligible, and rests it at 0 in the gallery.
  {
    key: 'audioDirect',
    label: 'dry',
    pad: 'voice', // x axis of the dry · wash pad
    min: 0,
    max: 1,
    step: 0.01,
    section: 'audio',
    tip: 'The source itself, let through the process. 0 = only the body is heard, rung by the source; up = the words and the tune come through. Its level where it joins the body, ahead of the smear, so the wash carries it too.',
  },
  {
    key: 'audioFbReturn',
    label: 'level',
    pad: 'voice', // y axis: the wash
    min: 0,
    max: 1,
    step: 0.01,
    section: 'audio',
    tip: 'How loud the wash sits under the sound. Up = the wash takes over. A fraction of the loop gain, kept apart from tail on purpose: at 1 the wash settles about twenty times over the sound and buries it.',
  },
  // The wobble's speed (round 11; John: "one axis distorts time and the
  // other distorts pitch"): the x of the wobble pad, ahead of the depth so
  // the pad's keys read x then y. 0.1 Hz is the fixed rate the wobble always
  // had, so at rest nothing changes. A smear key, gated as the depth is.
  // `curve: 'log'` (round 11): the pad plays it on a logarithmic axis —
  // the middle of the pad is √(0.1·8) ≈ 0.89 Hz, so the slow end, where
  // most of the music is, gets half the travel instead of a ninth. Only the
  // pad's position ↔ value mapping bends (logFrac / logValue below);
  // storage, presets, the field and the 0.01 grid stay plain Hz.
  {
    key: 'audioFbWobbleRate',
    label: 'wobble rate',
    pad: 'warble', // x axis of the wobble pad
    curve: 'log',
    min: 0.1,
    max: 8,
    step: 0.01,
    section: 'audio',
    tip: 'How fast the warble turns over, in Hz. Left = slow drift; right = flutter, then a tearing buzz. 0.1 is where the piece rests.',
  },
  {
    key: 'audioFbWobble',
    label: 'wobble',
    pad: 'warble', // y axis: the depth
    min: 0,
    max: 0.4,
    step: 0.005,
    section: 'audio',
    tip: 'How deep the echoes warble. 0 = a steady wash; the resting state carries a trace; up = seasick, one to ride rather than leave. Depth of the delay-time wobble; no picture knob ever moves it.',
  },

  // --- Audio · engine: the smear's switch and its tail, the body, setup ---
  {
    key: 'audioFeedback',
    label: 'smear',
    type: 'toggle',
    section: 'audio',
    group: 'engine',
    tip: 'A long echo wash over the body. Off = the body alone: tail and the wobble pad fold away, and the dry · wash pad plays dry only. The output recirculates through a 0.35 s delay line, continuously.',
  },
  // The smear's tail came down from the handles in round 11 (John's notes,
  // 2026-12-07: "I tend to keep it all the way up"): set once, so it sits
  // under the switch it answers to.
  {
    key: 'audioFbDecay',
    label: 'tail',
    min: 0.8,
    max: 0.999,
    step: 0.001,
    section: 'audio',
    group: 'engine',
    tip: 'How long the wash hangs on. Up = longer — tens of seconds at the top. Tail length only, over the same range as the picture’s trail, so the two feel alike.',
  },
  {
    key: 'audioBodyMix',
    label: 'body amount',
    min: 0,
    max: 2,
    step: 0.01,
    section: 'audio',
    group: 'engine',
    tip: 'How loud the resonant body rings. 0 = none of it, only what dry lets through; 2 = the body at full, where the piece rests. The fixed voice every source sounds through.',
  },
  {
    key: 'audioSustain',
    label: 'ring time',
    min: 2,
    max: 12,
    step: 0.5,
    section: 'audio',
    group: 'engine',
    tip: 'How long the body rings after a sound strikes it. Up = longer. Seconds for the lowest note (55 Hz) to fall away by 60 dB; higher notes always die faster.',
  },
  {
    key: 'audioDrive',
    label: 'drive',
    min: 0,
    max: 1,
    step: 0.01,
    section: 'audio',
    group: 'engine',
    tip: 'How hard the sound strikes the body. Shapes the attack more than the loudness, because every partial is capped.',
  },
  {
    key: 'audioMaxTaps',
    label: 'max sources',
    min: 1,
    max: 8,
    step: 1,
    section: 'audio',
    group: 'engine',
    tip: 'How many sources sound through the body at once, most recently started first; beyond that they play untouched. Each one is its own processor.',
  },
  {
    key: 'audioFbClear',
    label: 'smear clear',
    type: 'toggle',
    section: 'audio',
    group: 'engine',
    tip: 'Whether the wash wipes itself clean now and then. Off is the piece: the wash already fades on its own. On = it clears at a random moment between clear min s and clear max s.',
  },
  {
    key: 'audioFbClearS',
    label: 'clear fade s',
    min: 0,
    max: 4,
    step: 0.1,
    section: 'audio',
    group: 'engine',
    tip: 'How long, in seconds, the wash fades before it wipes. 0 = a hard cut. The picture’s own clear is always a hard cut, by design.',
  },
  {
    key: 'audioFbClearMinS',
    label: 'clear min s',
    min: 1,
    max: 30,
    step: 1,
    section: 'audio',
    group: 'engine',
    tip: 'Shortest wait, in seconds, before the wash wipes clean. Its own rhythm, separate from the picture’s.',
  },
  {
    key: 'audioFbClearMaxS',
    label: 'clear max s',
    min: 2,
    max: 60,
    step: 1,
    section: 'audio',
    group: 'engine',
    tip: 'Longest wait, in seconds, before the wash wipes clean. Its own rhythm, separate from the picture’s.',
  },
];

// Pads: two numeric keys played as one 2-D surface (handles round,
// 2026-10-12). Each key keeps its own def, storage, preset slot and tip
// (the tips feed the pad's two small fields); a def names its pad with
// `pad`, and the pad renders where the first of its keys sits in DEFS. x runs left → right from min to max, y bottom → top, so up on the
// pad is up on the picture. Two optional keys (round 10): `caps` names the
// two typed fields when "x" and "y" would not say which is which, and
// `fields` orders them (default x above y). The cross marks zero on each
// axis: the middle of a pad whose ranges straddle it (drift, spin, split),
// the bottom-left corner of one that starts there (voice, warble, weave,
// swirl — whose x starts at 1, so the corner is its least, not a zero).
//
// `polar: true` (round 11) is the second pad form: a round surface whose
// point is read by bearing and distance rather than across and up. `x` is
// the key on the bearing — degrees clockwise from up, a `wrap` def — and `y`
// the key on the radius, read OUTWARD: the centre is its min, the rim its
// max (John, 2026-12-12; inward until then). The names stay x and y so everything that walks a pad's two keys
// (the row, gating, presets, reset, the two holders) is one code path.
export const PADS = {
  // ribbons · passes (round 11, 2026-12-07; John: "Can you put ribbons and
  // sort passes together on an XY pad?"): the sort column's last two rows
  // as one surface, in the cells they had. Right = longer ribbons
  // (`streak`, on a log axis: the engine rounds it to a power of two, so
  // each doubling gets the same travel); up = more passes (`passes`),
  // linear. The bottom edge is no sort at all. John's rest (256, 64) is the
  // top-right corner.
  weave: {
    x: 'streak',
    y: 'passes',
    label: 'ribbons · passes',
    caps: { x: 'r', y: 'p' },
    tip: 'How far the ribbons run and how settled they get. Right = longer, to streaks across the frame; up = more fully sorted, at more cost to the graphics card. Bottom edge = no sort.',
  },
  // aim (round 11; John: "Flow direction is nice, it would be better as an
  // XY pad"): direction · curl on one polar surface. The dot's bearing is
  // the way the sort climbs on the picture (0 = up, 90 = right); its
  // distance from the centre is curl — at the centre the sort runs straight
  // that way, at the rim it is all current (John, 2026-12-12: "radius=0
  // should be curl = 0 ; radius=max should be curl = max"; until then the
  // distance was 1 − curl). Rest (0°, curl 0.5) is halfway up.
  aim: {
    polar: true,
    x: 'angle',
    y: 'flowAmount',
    label: 'direction · curl',
    caps: { x: '°', y: 'c' },
    tip: 'Which way the sort runs and how much it wanders. Point it the way the pixels should climb: at the centre they run straight; outward they curl along a slow current; the rim is all current. Shapes images too.',
  },
  // scale · speed (round 11, 2026-12-07; John, after the ribbons · passes
  // pad: "Might as well continue the theme and combine flow scale and flow
  // speed into an XY pad"): the current's size and pace as one surface,
  // under the aim pad in the two cells the rows had. Right = tighter, busier
  // swirls (`flowScale`, on a log axis: John plays it low, and by ratio
  // 1–4 gets about half the travel instead of a quarter); up = they change
  // faster (`flowSpeed`), linear, the bottom edge frozen. Gated on curl as
  // the rows were: at curl 0 it hides whole. John's rest (2.5, 0.045) is
  // the lower left.
  swirl: {
    x: 'flowScale',
    y: 'flowSpeed',
    label: 'scale · speed',
    caps: { x: 'sc', y: 'sp' },
    tip: 'The current’s size and pace. Right = tighter, busier swirls; left = broad sweeping currents. Up = they change faster; bottom edge = frozen shapes.',
  },
  drift: {
    x: 'driftX',
    y: 'driftY',
    label: 'drift',
    tip: 'Which way the trail slides: push the point and the trail moves that way, faster the further out; at the cross it holds still. Up on the pad is up on the picture.',
  },
  // zoom · twist (round 10): up = the trail grows outward (you dive in),
  // down = it sinks to the centre; right = it turns clockwise, left = the
  // other way. Fields: zoom above twist, to read in the label's order.
  spin: {
    x: 'feedbackTwist',
    y: 'feedbackZoom',
    label: 'zoom · twist',
    caps: { x: 't', y: 'z' },
    fields: ['y', 'x'],
    tip: 'The trail grows and turns about the centre. Up = it comes outward, a tunnel you dive into; down = it sinks inward. Right = clockwise, left = the other way. At the cross, neither.',
  },
  // split (round 10): the channels pulled apart. Push the point and the red
  // image goes that way, the blue the opposite way, green stays where it is;
  // at the cross the three sit together. Up on the pad is up on the picture.
  split: {
    x: 'splitX',
    y: 'splitY',
    label: 'split',
    tip: 'Pulls the colours apart: red goes the way you push, blue the other way, green stays. At the cross they sit together. Inside a kaleidoscope the figure stays symmetric. Shapes images too.',
  },
  // dry · wash (round 11): what is heard inside the process, under mix.
  // Right = more of the source itself comes through (`audioDirect`); up =
  // the wash louder (`audioFbReturn`). Both 0–1, so the origin is the
  // bottom-left corner: the body alone. The wash answers to the smear's
  // switch and dry does not: with the smear off the pad stays and plays dry
  // only — its wash axis is locked at the floor and its field folds away
  // (panel.js setGated).
  voice: {
    x: 'audioDirect',
    y: 'audioFbReturn',
    label: 'dry · wash',
    caps: { x: 'd', y: 'w' },
    tip: 'What you hear inside the process. Right = the source itself, words and tune; up = the wash rises over it. Bottom left is the body alone. Mix, above, sets it against the original.',
  },
  // wobble (round 11): the tape warble's rate × depth. Right = faster
  // (`audioFbWobbleRate`, 0.1–8 Hz), up = deeper (`audioFbWobble`). The
  // bottom edge is no wobble at any speed.
  warble: {
    x: 'audioFbWobbleRate',
    y: 'audioFbWobble',
    label: 'wobble',
    caps: { x: 'r', y: 'd' },
    tip: 'Tape warble on the echoes. Up = deeper; right = faster. Slow and deep is seasick drift; fast and shallow is flutter; fast and deep tears the pitch apart. Bottom edge = a steady wash.',
  },
};

// --- Pure value helpers (shared with the panel harness) ---

export const decimals = (step) => {
  const s = String(step ?? 1);
  return s.includes('.') ? s.split('.')[1].length : 0;
};

const round = (v, d) => Number(v.toFixed(d));

// A typed number lands on the same grid the slider can produce, so field,
// slider and storage never disagree: clamp, snap to the step from `min`,
// clamp again (a max that is off-grid must still be reachable).
export function quantize(def, n) {
  const step = Number(def.step) || 1;
  const min = Number(def.min);
  const max = Number(def.max);
  const d = decimals(step);
  let v = Math.min(max, Math.max(min, n));
  v = min + Math.round((v - min) / step) * step;
  v = Math.min(max, Math.max(min, v));
  return round(v, d);
}

export const fmtNumber = (def, v) => Number(v).toFixed(decimals(def.step));

// Where a value lands on its row's grid. A def with `wrap: true` (the
// direction knob) is a circle: the number snaps to the step and then comes
// round — the span is max − min + step, so 360 is 0 again and −1 is 359 —
// instead of clamping at the ends. Every other def clamps (quantize).
export function settle(def, n) {
  if (!def.wrap) return quantize(def, n);
  const step = Number(def.step) || 1;
  const min = Number(def.min);
  const span = Number(def.max) - min + step;
  const snapped = Math.round((Number(n) - min) / step) * step;
  const v = min + (((snapped % span) + span) % span);
  return quantize(def, v);
}

// The view a row shows and edits. A def with `invert: true` is played
// upside down — the panel shows and takes `max − (v − min)` (for 0–1 that is
// 1 − v) — so a knob whose stored sense runs against "more" still reads more
// = up. Everything stored (the key, presets, DEFAULTS) stays in
// the stored sense; only what the player sees and types is the view. The
// mapping is its own inverse. Results are rounded at the step's precision so
// no float noise reaches a field; quantize and fmtNumber act on the stored
// grid, which for a range that is a whole number of steps is the view grid
// mirrored.
export function toView(def, v) {
  if (!def.invert) return v;
  const n = Number(def.max) + Number(def.min) - Number(v);
  return round(n, decimals(def.step));
}

export const fromView = toView;

// A logarithmic axis (a def with `curve: 'log'`: the wobble rate, ribbons
// on the weave pad and flow scale on the swirl pad): where a
// value sits along a pad, 0…1, and back. Position f is the value
// min · (max/min)^f, so equal travel is an equal ratio — every octave the
// same width. The ends are exact (f 0 is min, f 1 is max, no float drift),
// and a range that touches zero or below, where a ratio means nothing,
// falls back to linear. Neither snaps: the caller settles on the def's grid.
const logOk = (def) => Number(def.min) > 0 && Number(def.max) > Number(def.min);
export function logValue(def, f) {
  const min = Number(def.min);
  const max = Number(def.max);
  if (f <= 0) return min;
  if (f >= 1) return max;
  if (!logOk(def)) return min + f * (max - min);
  return min * Math.pow(max / min, f);
}
export function logFrac(def, v) {
  const min = Number(def.min);
  const max = Number(def.max);
  if (!logOk(def)) return (Number(v) - min) / (max - min);
  if (!(Number(v) > min)) return 0;
  if (Number(v) >= max) return 1;
  return Math.log(Number(v) / min) / Math.log(max / min);
}

export const fmtValue = (def, v) => {
  if (def.type === 'trigger') return ''; // a counter, never shown
  if (def.type === 'toggle') return v ? 'on' : 'off';
  if (def.type === 'select') return String(v);
  return fmtNumber(def, v);
};

// A row's restore value resolves through the BASE preset first — the slot
// last loaded (A/B/C), or null when the base is "default" — then the code
// DEFAULTS. "default" is never stored, so the compiled DEFAULTS are always
// one click away (correction #8: edit DEFAULTS in source and the panel can
// still reach them). A partial preset falls through per key.
export function defaultFor(key, base) {
  if (base && Object.prototype.hasOwnProperty.call(base, key)) {
    return base[key];
  }
  return DEFAULTS[key];
}

// The preset slots, in display order. Stored together under `presets`
// ({A, B, C}, each a values object or null), with `presetBase` naming the
// last-loaded one — both outside DEFAULTS, so no content script sees them.
export const PRESET_SLOTS = ['A', 'B', 'C'];

// Keys a preset neither captures nor loads. The A/B is the comparison
// gesture, not part of a look: loading a preset (or "default") while the
// page is switched off must not switch it back on, and a save made mid-hold
// must not capture the bypass. The clear-buffer counter (`keyframe`) is an
// event, not a look: loading a preset must never fire it or wind it back.
export const PRESET_EXCLUDED = ['enabled', 'keyframe'];

// Where the panel lives (design review M9): a panel preference, not a
// parameter — stored as `panelHome` beside `tooltips`, outside DEFAULTS, so
// no content script's param filter ever sees it. The service worker reads it
// to decide what the toolbar icon and Ctrl+Shift+P open; the content script
// reads it to decide whether to put the strip on the page. A change applies
// on the next open: a live panel is never moved out from under the player.
// The strip is the default (John, 2026-12-06, from performing and from the
// gallery: "overall best placement"). It was the default first (2026-10-11),
// then lost it to the window (2026-10-12) over a per-site MIDI prompt and a
// frame error; MIDI is gone (round 9) and the frame error was the boot
// guard's (round 8). The window stays one choice away — detached, it lays
// itself out to its own shape — and the side panel remains.
export const PANEL_HOME = {
  key: 'panelHome',
  label: 'panel lives in',
  default: 'strip',
  options: [
    ['strip', 'bottom strip'],
    ['window', 'window'],
    ['side', 'side panel'],
  ],
  tip: 'Where this panel opens: a strip along the bottom of every page that rests as one line and unfolds to a mixer (the default), its own window, laid out to the window’s shape, or docked in Chrome’s side panel. Takes effect the next time the panel opens.',
  hint: 'A panel preference, not a parameter of the piece — the panel you are using stays where it is.',
};
export const PANEL_HOMES = PANEL_HOME.options.map(([value]) => value);
