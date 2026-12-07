// Single source of truth for effect parameters. chrome.storage.local holds
// the live values; the panel writes, every content script subscribes.

// Defaults = John's live-iterated settings (2026-08-11; sweet spot settled
// 2026-08-12). The piece rests on temporal feedback on VIDEOS — a fast
// decay (0.81) smearing through a half-blended FACET flow field (small
// slow swirls, every element seeded its own) — over straight-sorted image
// stills, with page-wide text scrambling ON (its minimum run length is a
// constant in text-scramble.js, not a knob — John, 2026-10-11), plus the
// audio smear. Images never animate (image feedback removed 2026-10-12, John).
export const DEFAULTS = {
  enabled: true,
  video: true,       // per-medium switches under the master (the panel's
  images: true,      // chips, 2026-10-12): off suspends that medium's jobs
                     // exactly as `enabled: false` does — originals shown
  feedbackVideo: true,  // temporal feedback on videos — the resting state
  threshold: 0.05,   // luma above this is eligible; near-zero = the whole
                     // frame sorts but true black holds as a barrier
  sortKey: 'luma',   // what decides which pixel climbs ("sort by", round 8):
                     // the ordering key only — the barrier stays on luma.
                     // See SORT_BY; 'luma' is the classic, bit for bit
  angle: 0,          // which way the sort climbs ("direction", round 8),
                     // degrees clockwise from up: 0 = the classic (bright
                     // to the top), 90 = right, 180 = down. Turns the flow's
                     // whole pattern too. 0–359, wrapping (the panel's knob)
  passes: 64,        // sort passes per frame (~3.5 cycles of a 256→1 ladder)
  streak: 256,       // max compare-exchange stride: longer = longer ribbons
  temperature: 0,    // fraction of pair-verdicts inverted per pass: the sort
                     // simmers at its equilibrium instead of settling into it
  motionGate: 0,     // feedback modes: a pair trades only when both members'
                     // motion trail clears this; 0 = sort regardless of motion
  edgeGate: 0,       // where the sort may happen, by the clean frame's own
                     // edges (round 8 part 3), −1…1: > 0 = a pair trades
                     // only where both members' edge strength reaches it
                     // (outlines shred, fills hold); < 0 = only where both
                     // sit at or under 1 + it (fills tear, outlines hold);
                     // 0 = everywhere, and no edge pass runs
  flowAmount: 0.5,   // the resting state flows: half-blend toward the field
                     // (0 = classic vertical columns, 1 = full field)
  flowMode: 'facets', // John's resting pick: 8 fixed sectors, straight runs
                     // pooling at anchored seams · 'paths' = 16 dithered
                     // sectors, ribbons curve
  flowScale: 2.5,    // flow only: noise cells across the frame — bigger = tighter swirls
  flowSpeed: 0.045,  // flow only: how fast the field morphs; 0 = frozen streamlines
  decay: 0.81,       // feedback modes: accumulator retention per frame
  driftX: -0.0025,   // feedback modes: smear direction, UV units per frame; positive = the trail moves left (the panel shows it mirrored)
  driftY: 0.0020,    // feedback modes: positive = upward smear
  feedbackBlend: 'brighter', // feedback modes: how the trail meets the new
                     // frame (design review M5) · 'brighter' = max, the
                     // codec-faithful rule and the resting state · 'mix' =
                     // crossfade · 'screen' · 'add'. See FEEDBACK_BLENDS.
  feedbackMix: 1,    // feedback modes: how much of the trail survives against
                     // the new frame; 0 = every frame fresh, 1 = the full rule
  feedbackZoom: 0,   // feedback modes: the loop transform (round 10, John's
                     // "transform"). Each frame the trail grows by 1 + this
                     // about the frame's centre: > 0 = it comes outward, you
                     // dive into it (the video-feedback tunnel); < 0 = it
                     // shrinks toward the centre. ±0.05. 0 with twist 0 = the
                     // composite before the transform existed, bit for bit
  feedbackTwist: 0,  // feedback modes: degrees per frame the trail turns
                     // about the centre, clockwise positive, ±5. With zoom,
                     // the spiral. Drift composes with both
  resetMinS: 30,     // feedback modes: accumulator "keyframe" reset window
  resetMaxS: 60,
  keyframe: 0,       // the clear-buffer trigger: a COUNTER, not a value. Each
                     // increment asks every video job to wipe its trail to a
                     // clean frame on its next tick (the reset the random
                     // clock above takes). Jobs remember the value they were
                     // built with, so a counter stored last session never
                     // fires on load. Presets never capture or load it.
  mirror: 0,         // the output fold (round 10; John: "Mirror ->
                     // Kaleidoscope"): how many mirror lines cross the
                     // frame's centre. 0 = off (the present pass as it always
                     // was, bit for bit) · 1 = a mirror · 2 = four-way · 3–8
                     // = a kaleidoscope of 2N wedges. Applied on the way to
                     // the canvas only — the sort and the trail never see it.
                     // Videos and images alike
  mirrorAngle: 0,    // mirrors only: the mirror lines' angle, degrees
                     // clockwise from up, 0–359 wrapping (a knob, like
                     // `angle`). The source is the wedge clockwise from it:
                     // with one mirror, 0 keeps the right half, 90 the
                     // bottom, 180 the left, 270 the top
  hueShift: 0,       // the colour column (round 10; it stands in for a
                     // nine-knob channel mixer): every colour turned about
                     // the grey axis, degrees, 0–359 wrapping (a knob).
                     // 120 and 240 are exact channel swaps (120: red →
                     // green → blue → red); grey, black and white never
                     // move. Applied last, on the way to the canvas; 0 =
                     // off, bit for bit. Videos and images alike
  splitX: 0,         // the channel split (round 10): the red image slides
  splitY: 0,         // by (splitX, splitY) — fractions of the frame, +x
                     // right, +y up, as seen — the blue image the opposite
                     // way, green stays. ±0.05. Applied to the picture
                     // before the mirrors fold it, so a kaleidoscope stays
                     // symmetric. 0, 0 = off. Videos and images alike
  maxRes: 1920,      // processing resolution cap, long axis
  maxVideos: 12,     // concurrent video jobs, biggest visible first
  textScramble: true, // letters rearranged inside each word, page-wide —
                      // ON in the resting state (John's call, 2026-08-12).
                      // An on/off effect: the former textMin slider is gone
                      // (2026-10-11) and the reach is TEXT_MIN in the module.

  // --- audio (a process done to the audio, since 2026-08-13: the body
  // sums its resonant part with the DIRECT signal, so the source can pass
  // through the apparatus instead of merely driving it, and the smear's
  // tail and level are separate knobs. That rework made the knobs; where
  // they REST is John's gallery setting (2026-12-06, after performing and
  // installing the piece): the body at full, no dry, the wash loud and a
  // trace of wobble. He plays dry up in performance when the words should
  // come through; dry 1 / body amount 1 / level 0.25 are the measured
  // settings of the rework, which the audio harness still pins.) ---
  audioEnabled: true,
  audioMix: 1,       // wet/dry in the tap graph, not DSP
  audioDirect: 0,    // direct signal level inside the DSP. 0 = only the body
                     // is heard, rung by the source — John's resting state;
                     // up = the source itself comes through (a played knob)
  audioBodyMix: 2,   // how loud the resonant part sits; 2 = the top, where
                     // John always leaves it
  audioFeedback: true,  // echo/smear layer on the engine output
  audioFbDecay: 0.999,  // smear TAIL only; maps to loop gain 0.5–0.95
  audioFbReturn: 0.75,  // how loud the wash sits, as a fraction of the loop
                        // gain (John rides 0.5–0.99; 0.75 is the middle).
                        // 1 = the wash settling ~20× over what feeds it.
  audioFbWobble: 0.01,  // delay wobble depth 0–0.4 (tape warble); 0 = a static
                        // echo stack. 0.01 is John's gallery trace: any more is
                        // hard to live with for hours. Was coupled to driftY;
                        // detangled 2026-08-12 — audio knobs only, so performing
                        // the video never bends the sound.
  audioFbClear: false,  // the smear never clears by default: gain < 1 IS its decay
  audioFbClearS: 1,     // when clearing is on: fade the wash over ~this long; 0 = hard cut
  audioFbClearMinS: 1,  // when clearing is on: the smear's own keyframe window,
  audioFbClearMaxS: 60, // decoupled from the visual resetMinS/resetMaxS rhythm
  audioMaxTaps: 8,   // concurrent taps, most recently playing first
  audioSustain: 12,  // T60 at the lowest fundamental, seconds
  audioDrive: 1.0,   // drive into the resonators

  // --- the grain layer (round 10; John, 2026-12-06: "granular audio" — all
  // four of hold, cloud, stutter and pitch scatter). Built in front of the
  // body; he heard it there and moved it (2026-12-07: "grains should go
  // after the body after all" — after EVERYTHING). A 3 s memory of the
  // FINISHED sound (body + smear, pre-clip) replayed as overlapping grains
  // and mixed against it, last before the soft clip; made of nothing but
  // what the piece itself just put out. Audio knobs only: no picture knob
  // reaches it. ---
  audioGrain: 0,          // how much of the finished sound is grains, 0–1. 0 = the
                          // layer does not run and allocates nothing: the
                          // sound is the round-9 sound, bit for bit
  audioGrainSize: 120,    // grain length, ms (10–500). At scatter 0, unheld,
                          // the layer is a clean delay of one grain, so at
                          // grain 1 the whole sound runs this late
  audioGrainScatter: 0.3, // where grains are drawn from: 0 = the latest slice
                          // (a short clean delay; held, the STUTTER) · 1 =
                          // anywhere in the last 3 s (the CLOUD)
  audioGrainPitch: 0,     // the share of grains played off-speed — an octave
                          // down, an octave up, a fifth up (the SHIMMER)
  audioGrainHold: false,  // stop recording: the grains keep playing what is
                          // held (the FREEZE). A gesture, not a look —
                          // presets neither capture nor load it. A hold with
                          // an unfilled memory keeps listening until it fills
};

// The feedback blends, in the order of the composite shader's uBlend int.
export const FEEDBACK_BLENDS = ['brighter', 'mix', 'screen', 'add'];

// The sort keys, in the order of the sort shader's uKey int.
export const SORT_BY = ['luma', 'hue', 'saturation', 'red', 'green', 'blue'];
// A name onto the shader's int; anything unknown sorts by luma.
export const sortKeyIndex = (name) => Math.max(0, SORT_BY.indexOf(name));

// The stored direction (degrees) onto the shader's radians.
export const angleRadians = (deg) => ((Number(deg) || 0) * Math.PI) / 180;

export async function loadParams() {
  const stored = await chrome.storage.local.get(DEFAULTS);
  return { ...DEFAULTS, ...stored };
}

export function onParamsChanged(callback) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const next = {};
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (key in DEFAULTS) next[key] = newValue;
    }
    if (Object.keys(next).length > 0) callback(next);
  });
}
