// Panel harness. The panel grew real logic on 2026-08-20 — sections,
// value fields you can type into, a saved default set, per-row restore, and
// a tooltip layer — so it gets a suite like every other part of the piece.
//
// Tier 1 is the control table and the value helpers as pure functions.
// Tier 2 drives the SHIPPED panel inside an iframe: panel-frame.html fetches
// source/panel/panel.html so the markup under test can never drift from the
// markup that ships, and stubs chrome.storage.local so the harness can read
// exactly what the panel wrote.
//
// 2026-10-12: the global block was redesigned (design review M1/M2/M3/M7):
// title + subtitle + shortcuts, a large A/B with hold-to-bypass, four medium
// chips, and presets (immutable original, slots A/B/C behind a save mode,
// undo after every load). The old "set defaults" snapshot migrates to A.
//
// 2026-10-12, later (M4/M8 + round-1 findings 6–10): Video and Audio regroup
// into effect / effect / engine with the engine folded away (`engineOpen`),
// labels in the player's vocabulary (keys unchanged), an audio status line,
// gate captions on inert rows, the slider out of the row double-click, clamp flashes, and the tooltip moved
// to a fixed strip under the scroller.
//
// Round 3 (three heuristic reviewers): the A/B latches on any press under
// 600 ms and only a longer hold is a momentary compare; "original" is now
// "default", under a PRESETS caption, with the base marked by a dot; the
// strip rests at one line and grows over the rows on hover without moving
// them; mix leads the audio body and dry moved to the engine; save mode
// says "replace A" and a save-over can be undone; the chips land and flash;
// the Video rows name the medium switch that would wake them.
//
// Handles round (John, 2026-10-12): threshold shows as amount, drift is one
// pad, and each effect column holds only its handles, named for the result
// (ribbons, trail, follow motion, level); the flow shape and the clear
// rhythm are filed in the engines. Gates are keyed, so a demoted
// row is hidden twice — by the fold and by its gate — and the checks read
// `hidden`/`data-gate` rather than visibility for those.
//
// Round 9 (John's field data, 2026-12-06): Video is sort · flow · feedback ·
// engine — the where group dissolved into sort, flow scale and flow speed
// came up beside the direction, ribbons went to the engine, clear buffer
// ends the feedback column — and Audio is one effect: mix · dry · tail ·
// level · wobble under the section header with no group, the smear's switch
// and the body's knobs in the engine. Four mixer columns, in view from
// 1280 px. The audio defaults are his gallery settings.
//
// Round 11 (John's notes, 2026-12-07): three rows he does not play left the
// face for the engines — sort by heads the Video engine, clear buffer sits
// beside the clear rhythm, tail under the smear's switch — so Audio's face
// is mix · dry · level · wobble. The flow row is labelled curl (the column
// stays flow), and follow motion runs 0–0.5 by 0.005. Then three sets of
// rows became pads (John: "another example of XY pads being fun"): direction
// · curl is the aim pad, a POLAR pad — the dot's bearing is the direction,
// its distance from the rim the curl (from the centre since 2026-12-12) —
// and Audio's face is mix, the dry ·
// wash pad (audioDirect × audioFbReturn) and the wobble pad (the new
// audioFbWobbleRate × audioFbWobble).
//
// Later in round 11 (John, 2026-12-07, after trying the panel): jitter
// moved below follow motion, ribbons and sort passes came back from the
// engine to the sort column under it, and flow mode came out to head the
// flow column — always shown with its medium, no longer gated on curl or
// the direction. The Video engine is six rows, one column when open.
// Then, after John played that build (2026-12-07): "And move 'flow mode'
// below 'flow speed'." Flow mode is the flow column's last row, still
// ungated: at curl 0 it sits right under the pad, else under flow speed.
// Then two more pairs became pads (John, 2026-12-07): ribbons · passes in
// the sort column, and ("Might as well continue the theme and combine flow
// scale and flow speed into an XY pad") scale · speed in the flow column —
// flow scale across on a log axis, flow speed up — under the aim pad and
// above flow mode, hidden whole at curl 0.
//
// 2026-12-12 (John): "Edges to the engine" — edges left the sort column for
// the Video engine, right after sort by, so the sort column is amount ·
// follow motion · jitter · ribbons · passes and the engine seven rows. And
// the aim pad's radius reads OUTWARD ("radius=0 should be curl = 0 ;
// radius=max should be curl = max"): the centre is curl 0, the rim curl 1,
// so the scale · speed pad hides with the dot on the centre.
//
// Run: python3 test/serve.py  →  http://localhost:8437/test/harness/panel.html

import { DEFAULTS, FIXED, pinFixed } from '../../source/content/params.js';
import { RAIL_HEIGHT, STRIP_HEIGHT } from '../../source/content/strip.js';
import {
  DEFS,
  PADS,
  SECTIONS,
  GROUPS,
  quantize,
  settle,
  fmtValue,
  fmtNumber,
  toView,
  fromView,
  logValue,
  logFrac,
  decimals,
  defaultFor,
  PRESET_SLOTS,
  PRESET_EXCLUDED,
  PANEL_HOME,
  PANEL_HOMES,
} from '../../source/panel/defs.js';

// Keys the panel may store that are NOT parameters: panel furniture and the
// preset store. Excluded from "every stored key has a row". `panelHome` is
// where the panel opens (M9); `stripOpen` is written by the in-page strip;
// `panelBounds` (the window's remembered size and place, round 4b) by the
// service worker, which no suite here can run — it is only listed.
const PANEL_ONLY = ['tooltips', 'presets', 'presetBase', 'engineOpen', 'panelHome', 'stripOpen', 'panelBounds'];
// Sectionless keys: the global block's own controls — the A/B and the four
// chips, which since 2026-10-11 are the only face of all four mediums.
const GLOBAL_KEYS = ['enabled', 'video', 'images', 'textScramble', 'audioEnabled'];
// The chips, in order, and the key each one drives.
const CHIP_KEYS = ['video', 'images', 'textScramble', 'audioEnabled'];

// The regrouped sections (design review M4/M8; the handles round, John
// 2026-10-12: each effect column holds only its handles, the rest is filed
// in the engine; round 9, John's field data 2026-12-06: Video is sort ·
// flow · feedback · engine, and Audio is one effect — its handles with no
// group, then the engine; round 10: transform, the two pads that move the
// trail and the mirrors that fold the output, then colour, the channel
// split, between feedback and the engine; round 11, John's notes
// 2026-12-07: sort by, clear buffer and tail filed in the engines, and the
// red, green and blue levels under the split — the hue knob that stood
// above it went the same day; later that day, after John tried the panel,
// sort = amount · edges · follow motion · jitter · ribbons · sort passes,
// flow mode ends the flow column, and the Video engine is setup and the
// clear rhythm alone; the keys of a pad stay listed one by one — ribbons ·
// passes and scale · speed among them — and shownLabel names their row;
// 2026-12-12, John: "Edges to the engine" — edges is the Video engine's
// second row, after sort by), in render order: rows
// that sit above the groups,
// then each group's rows. Key → the player's label.
const LAYOUT = {
  video: {
    loose: [],
    groups: [
      ['sort', ['threshold', 'motionGate', 'temperature', 'streak', 'passes']],
      ['flow', ['angle', 'flowAmount', 'flowScale', 'flowSpeed', 'flowMode']],
      ['feedback', ['feedbackVideo', 'decay', 'feedbackBlend', 'feedbackMix']],
      ['transform', ['driftX', 'driftY', 'feedbackTwist', 'feedbackZoom', 'mirror', 'mirrorAngle']],
      ['colour', ['splitX', 'splitY', 'gainR', 'gainG', 'gainB']],
      ['engine', ['sortKey', 'edgeGate', 'maxRes', 'maxVideos', 'keyframe', 'resetMinS', 'resetMaxS']],
    ],
  },
  audio: {
    loose: ['audioMix', 'audioDirect', 'audioFbReturn', 'audioFbWobbleRate', 'audioFbWobble'],
    groups: [
      [
        'engine',
        [
          'audioFeedback', 'audioFbDecay', 'audioBodyMix', 'audioSustain', 'audioDrive', 'audioMaxTaps',
          'audioFbClear', 'audioFbClearS', 'audioFbClearMinS', 'audioFbClearMaxS',
        ],
      ],
    ],
  },
};
const LABELS = {
  threshold: 'amount', sortKey: 'sort by', angle: 'direction', flowAmount: 'curl', temperature: 'jitter', streak: 'ribbons',
  feedbackVideo: 'feedback', decay: 'trail', driftX: 'drift', driftY: 'drift', motionGate: 'follow motion',
  feedbackBlend: 'blend', feedbackMix: 'blend amount',
  edgeGate: 'edges', mirror: 'mirrors', mirrorAngle: 'mirror angle',
  splitX: 'split', splitY: 'split', gainR: 'red', gainG: 'green', gainB: 'blue',
  keyframe: 'clear buffer', passes: 'sort passes', maxRes: 'max res', maxVideos: 'max videos',
  flowMode: 'flow mode', flowScale: 'flow scale', flowSpeed: 'flow speed',
  resetMinS: 'clear min s', resetMaxS: 'clear max s',
  audioMix: 'mix', audioBodyMix: 'body amount', audioSustain: 'ring time', audioDrive: 'drive',
  audioFeedback: 'smear', audioFbDecay: 'tail', audioFbReturn: 'level', audioFbWobble: 'wobble', audioFbWobbleRate: 'wobble rate',
  audioDirect: 'dry', audioMaxTaps: 'max sources', audioFbClear: 'smear clear', audioFbClearS: 'clear fade s',
  audioFbClearMinS: 'clear min s', audioFbClearMaxS: 'clear max s',
};
// What a key's row shows as its name: its own label, or — for a key played
// on a pad — the pad's (the key's own label then names its typed field).
const shownLabel = (key) => PADS[byKey[key].pad]?.label ?? LABELS[key];
// Changelog has no place in hover copy (finding 6).
const CHANGELOG = /since the detangle|until 20\d\d|pre-20\d\d|old synth|the old behaviour|20\d\d-\d\d-\d\d/i;

const status = document.getElementById('status');
let passCount = 0;
let failCount = 0;

function line(text, cls) {
  const div = document.createElement('div');
  if (cls) div.className = cls;
  div.textContent = text;
  status.appendChild(div);
}

function check(name, ok) {
  line(`${ok ? 'PASS' : 'FAIL'}: ${name}`, ok ? 'pass' : 'fail');
  ok ? passCount++ : failCount++;
}

const tier = (name) => line(name, 'tier');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const numeric = DEFS.filter((d) => d.type !== 'toggle' && d.type !== 'select' && d.type !== 'trigger');
const byKey = Object.fromEntries(DEFS.map((d) => [d.key, d]));

// --- Tier 1: the control table and the value helpers -----------------------

const defsSection = (key) => byKey[key].section;

function tier1() {
  tier('tier 1 — control table + value helpers (pure)');

  const keys = DEFS.map((d) => d.key);
  check(
    'every stored parameter has a row in the panel',
    Object.keys(DEFAULTS).every((k) => keys.includes(k))
  );
  check(
    'every panel row maps to a real parameter (no orphan rows)',
    keys.every((k) => k in DEFAULTS)
  );
  check('no parameter appears twice', new Set(keys).size === keys.length);

  check(
    'every row carries hover copy',
    DEFS.every((d) => typeof d.tip === 'string' && d.tip.length > 20)
  );
  check(
    'every section carries hover copy',
    SECTIONS.every((s) => typeof s.tip === 'string' && s.tip.length > 20)
  );

  const declared = new Set(SECTIONS.map((s) => s.id));
  check(
    'every row belongs to a declared section, except the global block (A/B and the four chips)',
    DEFS.every((d) => (GLOBAL_KEYS.includes(d.key) ? !d.section : declared.has(d.section)))
  );
  check(
    'the per-medium switches exist as on-by-default toggles',
    DEFAULTS.video === true &&
      DEFAULTS.images === true &&
      byKey.video?.type === 'toggle' &&
      byKey.images?.type === 'toggle'
  );
  check(
    'every grouped row names a group declared for its own section',
    DEFS.filter((d) => d.group).every((d) => GROUPS.some((g) => g.section === d.section && g.id === d.group))
  );
  check(
    'every group carries hover copy, and only the engines fold away',
    GROUPS.every((g) => typeof g.tip === 'string' && g.tip.length > 20) &&
      GROUPS.filter((g) => g.collapsible).map((g) => `${g.section}.${g.id}`).join() === 'video.engine,audio.engine'
  );
  {
    const wantOrder = Object.entries(LAYOUT).flatMap(([, l]) => [...l.loose, ...l.groups.flatMap(([, keys]) => keys)]);
    const haveOrder = DEFS.filter((d) => d.section).map((d) => d.key);
    check('the control table lists every section row in the stated group order', haveOrder.join() === wantOrder.join());
    const wantGroups = Object.values(LAYOUT).flatMap((l) => [
      ...l.loose.map((k) => [k, undefined]),
      ...l.groups.flatMap(([g, keys]) => keys.map((k) => [k, g])),
    ]);
    const wrongGroup = wantGroups.filter(([k, g]) => byKey[k]?.group !== g).map(([k]) => k);
    check(`every row sits in its stated group (${wrongGroup.join(', ') || 'all'})`, wrongGroup.length === 0);
  }
  {
    const wrong = Object.entries(LABELS).filter(([k, l]) => byKey[k]?.label !== l).map(([k]) => k);
    check(`Video and Audio rows carry the player’s labels (${wrong.join(', ') || 'all'})`, wrong.length === 0);
  }
  check(
    'the labels are the stranger’s, not the machine’s (no fb, taps, direct, temperature, sustain)',
    DEFS.every((d) => !/\bfb\b|taps|\bdirect\b|temperature|sustain|body mix|audio mix/.test(d.label))
  );
  {
    const dated = DEFS.filter((d) => CHANGELOG.test(d.tip)).map((d) => d.key);
    check(`no tip carries changelog (${dated.join(', ') || 'clean'})`, dated.length === 0);
  }
  check(
    'the tips the review named lead with what you see or hear',
    byKey.threshold.tip.startsWith('How much of the picture is sorted. 0 = untouched; 1 = everything but true black, which always holds as a barrier. The most expressive knob.') &&
      byKey.temperature.tip.startsWith('Random swaps on top of the sort. 0 = clean ribbons; up = grain and shimmer.') &&
      byKey.audioBodyMix.tip.startsWith('How loud the resonant body rings. 0 = none of it, only what dry lets through; 2 = the body at full, where the piece rests.') &&
      byKey.audioDirect.tip.startsWith('The source itself, let through the process. 0 = only the body is heard, rung by the source; up = the words and the tune come through.') &&
      byKey.audioMix.tip.startsWith('Wet/dry for the whole sound. 0 = the sound exactly as transmitted, 1 = all apparatus.')
  );
  // Round 9: dry is a played control, so its tip no longer calls it a
  // comparison aid or says it defeats the piece, and mix no longer sends the
  // reader to the engine to find it. Round 11: dry is the x of the pad under
  // mix, so mix points there rather than at "the next knob down".
  check(
    'dry reads as a played control (no "kept for comparison", no "defeats the piece"), and mix points to it on the pad below, not under engine and not as a knob',
    !/comparison|defeats/.test(byKey.audioDirect.tip) && !/under engine/.test(byKey.audioMix.tip) &&
      /dry, on the pad below/.test(byKey.audioMix.tip) && !/next knob/.test(byKey.audioMix.tip)
  );
  // The handles round renamed five rows for the result; each tip's first
  // sentence says that result before anything about the machine.
  check(
    'the renamed handles lead with what you see or hear (ribbons, trail, follow motion, level; amount above)',
    byKey.streak.tip.startsWith('How far the ribbons run: the distance a pixel can travel in one frame.') &&
      byKey.decay.tip.startsWith('How long the trail lingers.') &&
      byKey.motionGate.tip.startsWith('How closely the sort follows motion. 0 = the whole picture sorts; up = only what moves, then only what moves fast.') &&
      byKey.audioFbReturn.tip.startsWith('How loud the wash sits under the sound.')
  );
  // Round 11 (2026-12-07; John: "Yes, decouple it."): follow motion no
  // longer reads the feedback trail — every video frame carries one — so its
  // tip ends on the one gate it still has.
  check(
    'follow motion\'s tip ends "Action smears, stillness heals. Video only." and no longer says it reads the feedback trail',
    byKey.motionGate.tip.endsWith('Action smears, stillness heals. Video only.') && !/feedback/i.test(byKey.motionGate.tip)
  );
  // The feedback blend (design review M5): a select over the four rules in
  // the shader's order, brighter (the codec-faithful rule) at rest, and an
  // amount whose rest is the full rule — the resting picture is unchanged.
  check(
    'the feedback blend: four rules in the shader’s order, brighter and the full amount at rest, tips leading with what you see',
    byKey.feedbackBlend.type === 'select' && byKey.feedbackBlend.options.join() === 'brighter,mix,screen,add' &&
      DEFAULTS.feedbackBlend === 'brighter' && DEFAULTS.feedbackMix === 1 &&
      byKey.feedbackMix.min === 0 && byKey.feedbackMix.max === 1 && byKey.feedbackMix.step === 0.01 &&
      byKey.feedbackBlend.tip.startsWith('How the trail meets the new frame.') &&
      byKey.feedbackMix.tip.startsWith('How much of the trail survives against the new frame.')
  );
  // The feedback column off the face (John, 2026-12-12: "hide the entire
  // feedback column but default the trail to .95 first … I don't want any of
  // those controls to be optional"). Its four keys are FIXED: whatever is
  // stored, the effect and the panel read their defaults.
  check(
    'the feedback column is hidden and not optional: trail at 0.95 by default, its four keys FIXED, and pinFixed puts stored values back to the defaults',
    DEFAULTS.decay === 0.95 && FIXED.join() === 'feedbackVideo,decay,feedbackBlend,feedbackMix' &&
      GROUPS.some((g) => g.section === 'video' && g.id === 'feedback' && g.hidden === true) &&
      GROUPS.filter((g) => g.hidden).length === 1 &&
      (() => {
        const v = pinFixed({ feedbackVideo: false, decay: 0.81, feedbackBlend: 'add', feedbackMix: 0.2, threshold: 0.3 });
        return v.feedbackVideo === true && v.decay === 0.95 && v.feedbackBlend === 'brighter' && v.feedbackMix === 1 && v.threshold === 0.3;
      })()
  );
  // Sort by (round 8 part 2): the comparison key as a select, luma at rest
  // (the classic, bit for bit). Right after amount in the sort column until
  // round 11 (John: "probably don't need"); now the Video engine's first row.
  // Since 2026-12-12 (John: "Edges to the engine") edges follows it there,
  // and follow motion follows amount in the sort column.
  check(
    'sort by: a select over luma · hue · saturation · red · green · blue (the shader’s order), luma at rest, the first row of the Video engine with edges right after it, tip leading with what you see',
    byKey.sortKey?.type === 'select' && byKey.sortKey.label === 'sort by' &&
      byKey.sortKey.options.join() === 'luma,hue,saturation,red,green,blue' &&
      DEFAULTS.sortKey === 'luma' && byKey.sortKey.group === 'engine' && byKey.sortKey.section === 'video' &&
      DEFS.find((d) => d.section === 'video' && d.group === 'engine') === byKey.sortKey &&
      DEFS.indexOf(byKey.edgeGate) === DEFS.indexOf(byKey.sortKey) + 1 && byKey.edgeGate.group === 'engine' &&
      byKey.edgeGate.section === 'video' && DEFS.indexOf(byKey.motionGate) === DEFS.indexOf(byKey.threshold) + 1 &&
      byKey.sortKey.tip.startsWith('What decides which pixel climbs. luma = the bright rises; hue = colours stratify into bands;') &&
      /dark barrier still holds/.test(byKey.sortKey.tip) && /Shapes images too/.test(byKey.sortKey.tip)
  );
  // Direction (round 8 part 2): an angle in whole degrees that wraps
  // (0–359), 0 at rest. The panel's first knob until round 11; now the
  // bearing of the aim pad (no `type`: a pad key is a plain numeric def),
  // with curl, the pad's radius, right after. It heads the flow group again:
  // flow mode sat above it for part of round 11, then went to the foot.
  check(
    'direction: a wrapping angle, 0–359 in whole degrees, 0 at rest, no longer a knob — it is played on the aim pad — first in the flow group with curl right after it, tip naming the four quarters',
    byKey.angle?.type === undefined && byKey.angle.pad === 'aim' && byKey.angle.wrap === true && byKey.angle.label === 'direction' &&
      byKey.angle.min === 0 && byKey.angle.max === 359 && byKey.angle.step === 1 && DEFAULTS.angle === 0 &&
      byKey.angle.group === 'flow' && numeric.includes(byKey.angle) &&
      DEFS.find((d) => d.section === 'video' && d.group === 'flow') === byKey.angle &&
      DEFS.indexOf(byKey.flowAmount) === DEFS.indexOf(byKey.angle) + 1 &&
      byKey.angle.tip.startsWith('Which way the sort climbs: 0 = up, 90 = right, 180 = down, 270 = left.') &&
      /45° steps/.test(byKey.angle.tip) && /Shapes images too/.test(byKey.angle.tip)
  );
  check(
    'settle wraps a wrapping def round the circle (360 → 0, −1 → 359, 450 → 90, 359.6 → 0, 719 → 359, −30 → 330) and is quantize for every other def',
    settle(byKey.angle, 360) === 0 && settle(byKey.angle, -1) === 359 && settle(byKey.angle, 450) === 90 &&
      settle(byKey.angle, 359.6) === 0 && settle(byKey.angle, 719) === 359 && settle(byKey.angle, -30) === 330 &&
      settle(byKey.angle, 137.4) === 137 &&
      numeric.filter((d) => !d.wrap).every((d) =>
        [d.min - 1, d.min, (d.min + d.max) / 3, d.max, d.max + 1].every((n) => settle(d, n) === quantize(d, n))
      )
  );
  // What left the effect columns for the engines, in order: the engines
  // hold setup plus everything demoted, and nothing else. (Round 11, later:
  // ribbons, sort passes and flow mode came back out of the Video engine;
  // 2026-12-12, John: "Edges to the engine" — edges went in, second.)
  check(
    'the engines hold exactly their setup plus the demoted keys, in order (sort by first, edges second, then max res, max videos, clear buffer and the clear rhythm — seven rows, no ribbons, sort passes or flow mode; the smear switch and its tail first, then the body, sources and the smear clears)',
    DEFS.filter((d) => d.section === 'video' && d.group === 'engine').map((d) => d.key).join() ===
      'sortKey,edgeGate,maxRes,maxVideos,keyframe,resetMinS,resetMaxS' &&
      DEFS.filter((d) => d.section === 'audio' && d.group === 'engine').map((d) => d.key).join() ===
        'audioFeedback,audioFbDecay,audioBodyMix,audioSustain,audioDrive,audioMaxTaps,audioFbClear,audioFbClearS,audioFbClearMinS,audioFbClearMaxS'
  );
  // Round 9: the flow's size and pace are handles (John: "impactful enough
  // to be in the main controls"), right under the curl row that gates them.
  check(
    'flow scale and flow speed are handles in the flow group, directly under curl (since round 11, later, played on one pad, scale · speed)',
    byKey.flowScale.group === 'flow' && byKey.flowSpeed.group === 'flow' &&
      DEFS.indexOf(byKey.flowScale) === DEFS.indexOf(byKey.flowAmount) + 1 &&
      DEFS.indexOf(byKey.flowSpeed) === DEFS.indexOf(byKey.flowScale) + 1
  );
  // Round 11, later (John, 2026-12-07, after trying the panel): "Jitter can
  // move below 'follow motion'. Bring 'flow mode' out of the engine back to
  // the flow column at the top of it. Take 'Ribbons' and 'Sort Passes' out
  // of the engine and put them back in the sort column underneath Jitter."
  // Then (2026-12-12): "Edges to the engine", after sort by.
  // Pinned here exactly, independent of the LAYOUT table above.
  {
    const col = (g) => DEFS.filter((d) => d.section === 'video' && d.group === g).map((d) => d.key).join();
    check(
      'the three columns John regrouped, exactly: sort = amount · follow motion · jitter · ribbons · sort passes; flow = direction · curl · flow scale · flow speed (the scale · speed pad, in DEFS order) · flow mode; the Video engine = sort by · edges · max res · max videos · clear buffer · clear min s · clear max s; the sort caption’s tip no longer speaks of edges and the engine’s does',
      col('sort') === 'threshold,motionGate,temperature,streak,passes' &&
        col('flow') === 'angle,flowAmount,flowScale,flowSpeed,flowMode' &&
        col('engine') === 'sortKey,edgeGate,maxRes,maxVideos,keyframe,resetMinS,resetMaxS' &&
        !/edges/.test(GROUPS.find((g) => g.section === 'video' && g.id === 'sort').tip) &&
        /the picture’s edges/.test(GROUPS.find((g) => g.section === 'video' && g.id === 'engine').tip)
    );
  }
  // Flow mode headed the flow column, then (John, the same day: "And move
  // 'flow mode' below 'flow speed'") ends it. It still does not hide at curl
  // 0: its tip says when it does nothing instead, after the sentences that
  // say what it is.
  check(
    'flow mode: a select (paths · facets), last in the flow group right after flow speed, its tip leading with the shape of the current and saying that at curl 0 on a multiple of 45° it changes nothing',
    byKey.flowMode.type === 'select' && byKey.flowMode.options.join() === 'paths,facets' && byKey.flowMode.group === 'flow' &&
      DEFAULTS.flowMode === 'paths' && // John's resting pick since 2026-12-12 (facets until then)
      DEFS.indexOf(byKey.flowMode) === DEFS.indexOf(byKey.flowSpeed) + 1 &&
      byKey.flowMode.tip.startsWith('The shape of the current. facets = straight runs pooling at fixed seams; paths = ribbons that round their curves.') &&
      /curl 0/.test(byKey.flowMode.tip) && /multiple of 45° it changes nothing/.test(byKey.flowMode.tip)
  );
  // Round 9: John's gallery settings are the resting state of the sound.
  check(
    'the audio defaults are John’s gallery settings: body amount 2, dry 0, level 0.75, wobble 0.01, with ring time 12, drive 1 and the smear on at tail 0.999',
    DEFAULTS.audioBodyMix === 2 && DEFAULTS.audioDirect === 0 && DEFAULTS.audioFbReturn === 0.75 && DEFAULTS.audioFbWobble === 0.01 &&
      DEFAULTS.audioSustain === 12 && DEFAULTS.audioDrive === 1 && DEFAULTS.audioFeedback === true && DEFAULTS.audioFbDecay === 0.999
  );
  // Round 11: the wobble's speed is a stored key of its own, the x of the
  // wobble pad. It rests at 0.1 Hz — the fixed rate the wobble always had —
  // so the resting sound is the one before the key existed.
  {
    const r = byKey.audioFbWobbleRate;
    const src = Object.keys(DEFAULTS);
    check(
      'the wobble rate is a stored parameter with a row: audioFbWobbleRate, 0.1–8 by 0.01 on a log curve, resting at 0.1 (on its grid), labelled wobble rate, a loose Audio row right before the wobble’s depth, declared right after it in DEFAULTS; three defs carry a curve, ribbons, flow scale and the wobble rate, all log over a range above zero',
      DEFAULTS.audioFbWobbleRate === 0.1 && r?.min === 0.1 && r.max === 8 && r.step === 0.01 && r.curve === 'log' && r.label === 'wobble rate' &&
        r.section === 'audio' && r.group === undefined && r.type === undefined && numeric.includes(r) &&
        quantize(r, DEFAULTS.audioFbWobbleRate) === 0.1 && quantize(r, 0) === 0.1 && quantize(r, 99) === 8 && quantize(r, 2.044) === 2.04 &&
        quantize(r, 0.894) === 0.89 && fmtNumber(r, 0.1) === '0.10' && fmtNumber(r, 8) === '8.00' &&
        DEFS.indexOf(byKey.audioFbWobble) === DEFS.indexOf(r) + 1 &&
        src.indexOf('audioFbWobbleRate') === src.indexOf('audioFbWobble') + 1 &&
        r.tip.startsWith('How fast the warble turns over, in Hz.') && byKey.audioFbWobble.tip.startsWith('How deep the echoes warble.') &&
        DEFS.filter((d) => d.curve).map((d) => d.key).join() === 'streak,flowScale,audioFbWobbleRate' &&
        DEFS.filter((d) => d.curve).every((d) => d.curve === 'log' && d.min > 0)
    );
  }
  // The log axis (round 11): position f on the pad is min · (max/min)^f, so
  // the middle of the wobble pad is √(0.1 · 8) = √0.8 Hz. The two helpers are
  // inverses, hit the ends exactly, and fall back to linear where a ratio
  // means nothing (a range that touches zero).
  {
    const r = byKey.audioFbWobbleRate;
    const fs = [0, 0.01, 0.1, 0.25, 0.5, 0.75, 0.99, 1];
    const vs = [0.1, 0.11, 0.25, 0.89, 1, 2.5, 7.99, 8];
    const lin = { min: 0, max: 0.4, step: 0.005 };
    check(
      'the log-axis helpers: f 0 → 0.1 and f 1 → 8 exactly, f 0.5 → √0.8 ≈ 0.894; logFrac inverts logValue (and back) to 1e-12, is 0 and 1 at the ends and clamps outside them; monotonic; a range from zero falls back to linear',
      logValue(r, 0) === 0.1 && logValue(r, 1) === 8 && Math.abs(logValue(r, 0.5) - Math.sqrt(0.8)) < 1e-12 &&
        logFrac(r, 0.1) === 0 && logFrac(r, 8) === 1 && logFrac(r, 0.05) === 0 && logFrac(r, 9) === 1 &&
        fs.every((f) => Math.abs(logFrac(r, logValue(r, f)) - f) < 1e-12) &&
        vs.every((v) => Math.abs(logValue(r, logFrac(r, v)) - v) < 1e-12) &&
        fs.slice(1).every((f, i) => logValue(r, f) > logValue(r, fs[i])) &&
        logValue(lin, 0.5) === 0.2 && logFrac(lin, 0.1) === 0.25 && logValue(lin, 0) === 0 && logValue(lin, 1) === 0.4
    );
  }
  // -- pads: two numeric keys played as one 2-D surface --
  {
    const padKeys = DEFS.filter((d) => d.pad);
    const pad = PADS.drift;
    check(
      'the drift pad is declared: driftX and driftY both carry pad "drift", PADS.drift names them x and y, labelled drift',
      padKeys.map((d) => `${d.key}:${d.pad}`).join() ===
        'streak:weave,passes:weave,angle:aim,flowAmount:aim,flowScale:swirl,flowSpeed:swirl,driftX:drift,driftY:drift,feedbackTwist:spin,feedbackZoom:spin,splitX:split,splitY:split,audioDirect:voice,audioFbReturn:voice,audioFbWobbleRate:warble,audioFbWobble:warble' &&
        pad?.x === 'driftX' && pad.y === 'driftY' && pad.label === 'drift' &&
        byKey.driftX.label === 'drift' && byKey.driftY.label === 'drift' && !pad.caps && !pad.fields
    );
    {
      // Round 10: zoom and twist, the loop transform, as a second pad —
      // x = twist (right = clockwise), y = zoom (up = the trail grows
      // outward). Its fields are named, zoom above twist, because "x" and
      // "y" would not say which is which.
      const spin = PADS.spin;
      const z = byKey.feedbackZoom;
      const t = byKey.feedbackTwist;
      check(
        'the zoom · twist pad is declared: feedbackTwist is its x and feedbackZoom its y, labelled zoom · twist, its fields captioned z above t; zoom ±0.05 by 0.001 and twist ±5° by 0.1, both 0 at rest, in transform',
        spin?.x === 'feedbackTwist' && spin.y === 'feedbackZoom' && spin.label === 'zoom · twist' &&
          spin.caps?.x === 't' && spin.caps?.y === 'z' && spin.fields?.join() === 'y,x' &&
          z?.min === -0.05 && z.max === 0.05 && z.step === 0.001 && t?.min === -5 && t.max === 5 && t.step === 0.1 &&
          DEFAULTS.feedbackZoom === 0 && DEFAULTS.feedbackTwist === 0 &&
          z.group === 'transform' && t.group === 'transform' && byKey.driftX.group === 'transform' && byKey.driftY.group === 'transform' &&
          z.tip.startsWith('The trail grows or shrinks about the centre') && t.tip.startsWith('The trail turns about the centre') &&
          /clockwise/.test(t.tip) && !z.invert && !t.invert
      );
    }
    {
      // Round 10: the channel split, a third pad, in the colour group. Its
      // stored sense IS its seen sense (+x = red to the right, +y = red up;
      // tier 0 of the visual suite pins it), so neither axis is inverted —
      // only the drift's x is.
      const sp = PADS.split;
      const x = byKey.splitX;
      const y = byKey.splitY;
      check(
        'the split pad is declared: splitX is its x and splitY its y, labelled split, plain x and y fields; both ±0.05 by 0.001, 0 at rest, in colour, neither played mirrored — driftX is the only inverted pad axis',
        sp?.x === 'splitX' && sp.y === 'splitY' && sp.label === 'split' && !sp.caps && !sp.fields &&
          x?.min === -0.05 && x.max === 0.05 && x.step === 0.001 && y?.min === -0.05 && y.max === 0.05 && y.step === 0.001 &&
          DEFAULTS.splitX === 0 && DEFAULTS.splitY === 0 && x.group === 'colour' && y.group === 'colour' &&
          x.label === 'split' && y.label === 'split' && !x.invert && !y.invert &&
          padKeys.filter((d) => d.invert).map((d) => d.key).join() === 'driftX' &&
          /red/.test(x.tip) && /right/.test(x.tip) && /red/.test(y.tip) && /up/.test(y.tip)
      );
      // The hue is gone (round 11, 2026-12-07, John: "I don't like the hue
      // knob after all, we can get rid of it. I like the RGB sliders."): no
      // default, no row, no label; the split leads the colour group; and
      // there is no invert control (John, 2026-12-06: "forget the invert").
      // That present() is no longer handed it is checked in tier 2, where
      // the shipped sources can be read.
      check(
        'the hue is gone: hueShift has no default and no row, the colour group is split · red · green · blue with the split first, and there is no invert control',
        !('hueShift' in DEFAULTS) && !byKey.hueShift && !DEFS.some((d) => d.key === 'hueShift' || d.label === 'hue') &&
          DEFS.filter((d) => d.group === 'colour').map((d) => d.key).join() === 'splitX,splitY,gainR,gainG,gainB' &&
          !DEFS.some((d) => /invert/i.test(d.label) || /invert/i.test(d.key)) &&
          GROUPS.some((g) => g.id === 'colour' && g.section === 'video' && g.title === 'colour' && !/\bhue\b/i.test(g.tip)) &&
          GROUPS.map((g) => g.id).join() === 'sort,flow,feedback,transform,colour,engine,engine'
      );
    }
    {
      // Round 11: three more pads, and a second pad FORM. aim is polar —
      // the bearing is `angle` (its x), the radius `flowAmount` (its y, read
      // outward since 2026-12-12: the centre is curl 0, the rim curl 1; it
      // read inward until John's "radius=0 should be curl = 0"). The defs
      // keep their ranges, steps and rests; only how they are played changed.
      const aim = PADS.aim;
      const a = byKey.angle;
      const c = byKey.flowAmount;
      check(
        'the aim pad is declared: polar, angle on its bearing (x) and flowAmount on its radius (y), labelled direction · curl, its fields captioned ° above c; angle still 0–359 by 1 and wrapping, curl still 0–1 by 0.01, resting at 0° and 0.5, both in flow; no other pad is polar',
        aim?.polar === true && aim.x === 'angle' && aim.y === 'flowAmount' && aim.label === 'direction · curl' &&
          aim.caps?.x === '°' && aim.caps?.y === 'c' && !aim.fields &&
          a.wrap === true && a.min === 0 && a.max === 359 && a.step === 1 && !a.invert &&
          c.min === 0 && c.max === 1 && c.step === 0.01 && c.label === 'curl' && !c.invert && !c.wrap &&
          DEFAULTS.angle === 0 && DEFAULTS.flowAmount === 0.5 && a.group === 'flow' && c.group === 'flow' &&
          Object.entries(PADS).filter(([, p]) => p.polar).map(([id]) => id).join() === 'aim' &&
          /wander/.test(c.tip) && !/vertical/.test(c.tip)
      );
      const voice = PADS.voice;
      const d = byKey.audioDirect;
      const l = byKey.audioFbReturn;
      check(
        'the dry · wash pad is declared: audioDirect is its x (right = more of the source) and audioFbReturn its y (up = the wash louder), fields captioned d above w; both 0–1 by 0.01 and neither inverted, resting at dry 0 and level 0.75; loose Audio rows right after mix, which stays a slider of its own',
        voice?.x === 'audioDirect' && voice.y === 'audioFbReturn' && voice.label === 'dry · wash' && !voice.polar &&
          voice.caps?.x === 'd' && voice.caps?.y === 'w' && !voice.fields &&
          [d, l].every((def) => def.min === 0 && def.max === 1 && def.step === 0.01 && !def.invert && def.section === 'audio' && !def.group) &&
          d.label === 'dry' && l.label === 'level' && DEFAULTS.audioDirect === 0 && DEFAULTS.audioFbReturn === 0.75 &&
          DEFS.indexOf(d) === DEFS.indexOf(byKey.audioMix) + 1 && !byKey.audioMix.pad && byKey.audioMix.type === undefined
      );
      const warble = PADS.warble;
      const r = byKey.audioFbWobbleRate;
      const w = byKey.audioFbWobble;
      check(
        'the wobble pad is declared: audioFbWobbleRate is its x (right = faster) and audioFbWobble its y (up = deeper), labelled wobble, fields captioned r above d; the depth still 0–0.4 by 0.005, neither inverted, last of the loose Audio rows',
        warble?.x === 'audioFbWobbleRate' && warble.y === 'audioFbWobble' && warble.label === 'wobble' && !warble.polar &&
          warble.caps?.x === 'r' && warble.caps?.y === 'd' && !warble.fields &&
          w.min === 0 && w.max === 0.4 && w.step === 0.005 && w.label === 'wobble' && !w.invert && !r.invert &&
          DEFS[DEFS.indexOf(w) + 1]?.key === 'audioFeedback'
      );
    }
    {
      // Round 11, later (John, 2026-12-07: "Can you put ribbons and sort
      // passes together on an XY pad?"): the sort column's last two rows
      // are one pad. Ribbons across on a LOG axis (the engine rounds it to a
      // power of two, so every doubling gets the same travel), sort passes
      // up, linear. Both keep their keys, ranges, steps, rests and labels.
      const weave = PADS.weave;
      const st = byKey.streak;
      const ps = byKey.passes;
      check(
        'the ribbons · passes pad is declared: streak is its x (right = longer ribbons, on a log axis) and passes its y (up = more settled, linear), labelled ribbons · passes, fields captioned r above p; ribbons still 1–256 by 1 and sort passes 0–64 by 1, resting at 256 and 64, both in sort right after jitter, labels kept, neither inverted',
        weave?.x === 'streak' && weave.y === 'passes' && weave.label === 'ribbons · passes' && !weave.polar &&
          weave.caps?.x === 'r' && weave.caps?.y === 'p' && !weave.fields &&
          st.min === 1 && st.max === 256 && st.step === 1 && st.curve === 'log' && st.label === 'ribbons' &&
          ps.min === 0 && ps.max === 64 && ps.step === 1 && !ps.curve && ps.label === 'sort passes' &&
          DEFAULTS.streak === 256 && DEFAULTS.passes === 64 && !st.invert && !ps.invert &&
          st.group === 'sort' && ps.group === 'sort' && st.section === 'video' &&
          DEFS.indexOf(st) === DEFS.indexOf(byKey.temperature) + 1 && DEFS.indexOf(ps) === DEFS.indexOf(st) + 1 &&
          st.pad === 'weave' && ps.pad === 'weave'
      );
      // The log axis on an integer grid from 1: the left edge is 1, the
      // right 256, the middle √256 = 16, a quarter across 4 and three
      // quarters 64 — each doubling an eighth of the travel. The field and
      // storage stay plain integers.
      check(
        'the ribbons axis by ratio: f 0 → 1, f 1 → 256, f ½ → 16, f ¼ → 4, f ¾ → 64, every power of two k/8 of the way across; settled on the step-1 grid; typed integers clamp to 1–256 and snap to whole numbers',
        logValue(st, 0) === 1 && logValue(st, 1) === 256 && Math.abs(logValue(st, 0.5) - 16) < 1e-9 &&
          settle(st, logValue(st, 0.5)) === 16 && settle(st, logValue(st, 0.25)) === 4 && settle(st, logValue(st, 0.75)) === 64 &&
          [1, 2, 4, 8, 16, 32, 64, 128, 256].every((v, k) => Math.abs(logFrac(st, v) - k / 8) < 1e-12) &&
          quantize(st, 0) === 1 && quantize(st, 999) === 256 && quantize(st, 37.4) === 37 && quantize(st, 37.6) === 38 &&
          fmtNumber(st, 128) === '128' && quantize(ps, -5) === 0 && quantize(ps, 99) === 64 && fmtNumber(ps, 32) === '32'
      );
    }
    {
      // Round 11, later still (John, 2026-12-07, after the ribbons · passes
      // pad: "Might as well continue the theme and combine flow scale and
      // flow speed into an XY pad"): the flow column's two rows under the aim
      // pad are one pad. Flow scale across on a LOG axis (John plays it low:
      // "it looks best with a low value"), flow speed up, linear. Both keep
      // their keys, ranges, steps, rests and labels ("Flow scale and Flow
      // speed still make sense to me").
      const swirl = PADS.swirl;
      const sc = byKey.flowScale;
      const sp = byKey.flowSpeed;
      check(
        'the scale · speed pad is declared: flowScale is its x (right = tighter swirls, on a log axis) and flowSpeed its y (up = faster, linear), labelled scale · speed, fields captioned sc above sp; flow scale still 1–12 by 0.5 and flow speed 0–0.2 by 0.005, resting at 2.5 and 0.045, both in flow right after curl, labels kept, neither inverted',
        swirl?.x === 'flowScale' && swirl.y === 'flowSpeed' && swirl.label === 'scale · speed' && !swirl.polar &&
          swirl.caps?.x === 'sc' && swirl.caps?.y === 'sp' && !swirl.fields &&
          sc.min === 1 && sc.max === 12 && sc.step === 0.5 && sc.curve === 'log' && sc.label === 'flow scale' &&
          sp.min === 0 && sp.max === 0.2 && sp.step === 0.005 && !sp.curve && sp.label === 'flow speed' &&
          DEFAULTS.flowScale === 2.5 && DEFAULTS.flowSpeed === 0.045 && !sc.invert && !sp.invert &&
          sc.group === 'flow' && sp.group === 'flow' && sc.section === 'video' &&
          DEFS.indexOf(sc) === DEFS.indexOf(byKey.flowAmount) + 1 && DEFS.indexOf(sp) === DEFS.indexOf(sc) + 1 &&
          DEFS.indexOf(byKey.flowMode) === DEFS.indexOf(sp) + 1 && sc.pad === 'swirl' && sp.pad === 'swirl'
      );
      // The log axis on the 0.5 grid from 1: the left edge is 1, the right
      // 12, the middle √12 ≈ 3.46, which settles on 3.5; 1–4 is a little
      // over half the travel (log 4 / log 12 ≈ 0.56), where on a linear
      // axis it was the left quarter. John's rest, 2.5, sits about 37% across.
      check(
        `the flow scale axis by ratio: f 0 → 1, f 1 → 12, f ½ → √12 ≈ 3.46, settled on the 0.5 grid to 3.5; 4 sits ${logFrac(sc, 4).toFixed(3)} across (a linear axis put it at 0.273), the rest 2.5 at ${logFrac(sc, 2.5).toFixed(3)}; typed values clamp to 1–12 and snap to halves; speed clamps to 0–0.2 and snaps to 0.005`,
        logValue(sc, 0) === 1 && logValue(sc, 1) === 12 && Math.abs(logValue(sc, 0.5) - Math.sqrt(12)) < 1e-12 &&
          settle(sc, logValue(sc, 0.5)) === 3.5 && logFrac(sc, 4) > 0.55 && logFrac(sc, 4) < 0.57 &&
          logFrac(sc, 2.5) > 0.36 && logFrac(sc, 2.5) < 0.38 &&
          quantize(sc, 0) === 1 && quantize(sc, 99) === 12 && quantize(sc, 3.2) === 3 && quantize(sc, 3.3) === 3.5 &&
          fmtNumber(sc, 3.5) === '3.5' && fmtNumber(sc, 12) === '12.0' &&
          quantize(sp, -1) === 0 && quantize(sp, 1) === 0.2 && quantize(sp, 0.0437) === 0.045 && fmtNumber(sp, 0.1) === '0.100'
      );
    }
    {
      // A pad's cross marks zero. Three pads straddle it (drift, spin,
      // split: the cross is the centre); four start there or just above it
      // (ribbons · passes, scale · speed, dry · wash, the wobble: the origin
      // is the bottom-left corner); the
      // polar pad has no cross — its centre is its radius key's min (curl 0,
      // since 2026-12-12; the far end of it until then).
      const bipolar = ['drift', 'spin', 'split'];
      const corner = ['voice', 'warble', 'weave', 'swirl'];
      check(
        'a pad’s two keys are numeric and sit next to each other in DEFS, x then y; drift, zoom · twist and split are symmetric about 0 (the cross is the centre), ribbons · passes, scale · speed, dry · wash and the wobble start at 0 or just above it (the origin is the bottom-left corner), and aim is the polar one; the drift’s two share one range and step',
        Object.entries(PADS).every(([id, p]) => {
          const [a, b] = [byKey[p.x], byKey[p.y]];
          const i = DEFS.indexOf(a);
          const shape = bipolar.includes(id)
            ? a.min === -a.max && b.min === -b.max && !p.polar
            : corner.includes(id)
              ? a.min >= 0 && b.min >= 0 && a.min < a.max / 10 && b.min === 0 && !p.polar
              : id === 'aim' && p.polar === true && a.wrap === true && !b.wrap;
          return numeric.includes(a) && numeric.includes(b) && shape && DEFS[i + 1] === b && a.pad === id && b.pad === id;
        }) && Object.keys(PADS).join() === 'weave,aim,swirl,drift,spin,split,voice,warble' &&
          byKey.driftX.min === byKey.driftY.min && byKey.driftX.max === byKey.driftY.max && byKey.driftX.step === byKey.driftY.step
      );
    }
    check(
      'every pad leads with what you see, carries no changelog, and its keys keep their own tips (they feed the two fields)',
      Object.values(PADS).every(
        (p) => p.tip.length > 20 && !CHANGELOG.test(p.tip) && byKey[p.x].tip !== p.tip && byKey[p.y].tip !== p.tip
      ) && PADS.drift.tip.startsWith('Which way the trail slides') && /up on the picture/i.test(PADS.drift.tip) &&
        PADS.spin.tip.startsWith('The trail grows and turns about the centre') && /clockwise/.test(PADS.spin.tip) &&
        PADS.split.tip.startsWith('Pulls the colours apart') && /red goes the way you push/.test(PADS.split.tip) && /green stays/.test(PADS.split.tip)
    );
    check(
      'the four new pads say what each direction does: ribbons · passes — right longer, up more fully sorted, the bottom edge no sort (ribbons’ own tip still says power of two, both fields’ tips and the sort caption’s say images take them); aim — point it the way the pixels should climb, the centre straight, outward a curl, the rim all current; dry · wash — right the source, up the wash, bottom left the body alone, mix above; wobble — up deeper, right faster, the bottom edge steady',
      PADS.aim.tip.startsWith('Which way the sort runs and how much it wanders.') && /Point it the way the pixels should climb/.test(PADS.aim.tip) &&
        /at the centre they run straight/.test(PADS.aim.tip) && /outward they curl along a slow current/.test(PADS.aim.tip) &&
        /the rim is all current/.test(PADS.aim.tip) && !/inward|at the rim they run straight|centre is all current/.test(PADS.aim.tip) &&
        /Shapes images too/.test(PADS.aim.tip) &&
        PADS.voice.tip.startsWith('What you hear inside the process.') && /Right = the source itself, words and tune/.test(PADS.voice.tip) &&
        /up = the wash rises/.test(PADS.voice.tip) && /Bottom left is the body alone/.test(PADS.voice.tip) && /Mix, above, sets it against the original/.test(PADS.voice.tip) &&
        PADS.warble.tip.startsWith('Tape warble on the echoes.') && /Up = deeper; right = faster/.test(PADS.warble.tip) &&
        /Bottom edge = a steady wash/.test(PADS.warble.tip) &&
        PADS.weave.tip.startsWith('How far the ribbons run and how settled they get.') && /Right = longer, to streaks across the frame/.test(PADS.weave.tip) &&
        /up = more fully sorted, at more cost to the graphics card/.test(PADS.weave.tip) && PADS.weave.tip.endsWith('Bottom edge = no sort.') &&
        /power of two/.test(byKey.streak.tip) && /0 = no sort/.test(byKey.passes.tip) &&
        [byKey.streak, byKey.passes].every((d) => /Shapes images too/.test(d.tip)) && /Every image takes these too/.test(GROUPS.find((g) => g.id === 'sort').tip) &&
        /wobble pad fold away/.test(byKey.audioFeedback.tip) && /dry · wash pad plays dry only/.test(byKey.audioFeedback.tip)
    );
    {
      // The scale · speed pad's copy, and the flow caption read in column
      // order: the aim pad, then the one pad for size and pace, then the
      // shape. Each def's own tip still says what its axis does alone.
      const flowTip = GROUPS.find((g) => g.id === 'flow').tip;
      const at = (s) => flowTip.indexOf(s);
      check(
        'the scale · speed pad says what each direction does — right tighter and busier, left broad sweeping currents, up faster, the bottom edge frozen; flow scale’s own tip still says higher is tighter, flow speed’s that 0 is frozen; the flow caption reads in column order: direction and curl, then one pad for the swirls’ size and pace, then the shape, facets or paths',
        PADS.swirl.tip.startsWith('The current’s size and pace.') && /Right = tighter, busier swirls; left = broad sweeping currents/.test(PADS.swirl.tip) &&
          /Up = they change faster; bottom edge = frozen shapes\.$/.test(PADS.swirl.tip) &&
          byKey.flowScale.tip.startsWith('Size of the swirls. Higher = tighter and busier; lower = broad sweeping currents.') &&
          byKey.flowSpeed.tip.startsWith('How fast the current changes. 0 = frozen shapes.') &&
          at('Which way the sort runs') === 0 && at('curl') > 0 && at('one pad for the size of its swirls and how fast they change') > at('curl') &&
          at('facets or paths') > at('one pad') && /Every image takes these too/.test(flowTip)
      );
    }
  }
  // The clear-buffer trigger (round 8): a counter at 0, a trigger row, never
  // in a preset. The feedback group's last row in round 9; since round 11
  // (John: "I've never cleared the buffer") a Video engine row, right before
  // the clear rhythm, and the feedback switch and group point there.
  check(
    'clear buffer: keyframe is a trigger (a counter resting at 0), in the Video engine right before clear min s, labelled clear buffer, tip leading with what you see; feedback and its switch say it is in the engine',
    DEFAULTS.keyframe === 0 && byKey.keyframe?.type === 'trigger' && byKey.keyframe.label === 'clear buffer' &&
      byKey.keyframe.section === 'video' && byKey.keyframe.group === 'engine' &&
      DEFS.indexOf(byKey.resetMinS) === DEFS.indexOf(byKey.keyframe) + 1 &&
      byKey.keyframe.tip.startsWith('Wipe the trail to a clean frame right now, on every video.') &&
      byKey.keyframe.tip.endsWith('The random keyframe clock still runs.') && /at once with clear buffer — both in the engine/.test(byKey.feedbackVideo.tip) &&
      !/below/.test(byKey.feedbackVideo.tip) && /in the engine/.test(GROUPS.find((g) => g.id === 'feedback').tip) &&
      fmtValue(byKey.keyframe, 3) === '' && !numeric.includes(byKey.keyframe)
  );
  check('presets never capture or load the clear-buffer counter', PRESET_EXCLUDED.includes('keyframe'));
  // Follow motion's range (round 11, John's notes 2026-12-07): half the old
  // 0–1 travel at twice the resolution, its rest at 0 still on the grid.
  check(
    'follow motion runs 0–0.5 by 0.005, rests at 0, and its tip no longer promises "1 = only what moves"',
    byKey.motionGate.min === 0 && byKey.motionGate.max === 0.5 && byKey.motionGate.step === 0.005 &&
      DEFAULTS.motionGate === 0 && quantize(byKey.motionGate, 1) === 0.5 && quantize(byKey.motionGate, 0.2512) === 0.25 &&
      !/1 = only what moves/.test(byKey.motionGate.tip)
  );
  check('no row carries slider-end captions (threshold’s "more · less" went 2026-10-12, John)', DEFS.every((d) => !d.ends));
  check(
    'presets are three slots and never capture the A/B',
    PRESET_SLOTS.join() === 'A,B,C' && PRESET_EXCLUDED.includes('enabled')
  );
  check(
    'no section is empty',
    SECTIONS.every((s) => DEFS.some((d) => d.section === s.id))
  );

  // The defaults have to be reachable by the slider itself, or the field,
  // the knob and storage would disagree the moment anything is restored.
  const offGrid = numeric.filter((d) => quantize(d, DEFAULTS[d.key]) !== DEFAULTS[d.key]);
  check(
    `every numeric default sits on its own slider grid (${offGrid.map((d) => d.key).join(', ') || 'all clean'})`,
    offGrid.length === 0
  );
  check(
    'every numeric default is inside its own min/max',
    numeric.every((d) => DEFAULTS[d.key] >= d.min && DEFAULTS[d.key] <= d.max)
  );

  check(
    'a typed value below range clamps to min',
    numeric.every((d) => quantize(d, d.min - 1e6) === quantize(d, d.min))
  );
  check(
    'a typed value above range clamps to max',
    numeric.every((d) => quantize(d, d.max + 1e6) === quantize(d, d.max))
  );
  check(
    'clamping lands exactly on the limits',
    quantize(byKey.threshold, 99) === 1 &&
      quantize(byKey.threshold, -99) === 0 &&
      quantize(byKey.driftX, -5) === -0.01 &&
      quantize(byKey.maxRes, 99999) === 1920
  );
  check(
    'a typed value snaps to the step grid',
    quantize(byKey.threshold, 0.0449) === 0.04 &&
      quantize(byKey.threshold, 0.0451) === 0.05 &&
      quantize(byKey.maxRes, 500) === 480 &&
      quantize(byKey.flowScale, 2.4) === 2.5
  );
  check(
    'snapping is idempotent (no float creep on repeat)',
    numeric.every((d) => {
      const once = quantize(d, (d.min + d.max) / 3);
      return quantize(d, once) === once;
    })
  );
  check(
    'no snapped value carries float noise past its own precision',
    numeric.every((d) => {
      const v = quantize(d, (d.min + d.max) / 3);
      return Number(v.toFixed(decimals(d.step))) === v;
    })
  );
  check(
    'values format at their own precision',
    fmtNumber(byKey.driftX, -0.0025) === '-0.0025' &&
      fmtNumber(byKey.decay, 0.81) === '0.810' &&
      fmtNumber(byKey.passes, 64) === '64' &&
      fmtValue(byKey.enabled, true) === 'on' &&
      fmtValue(byKey.flowMode, 'facets') === 'facets'
  );

  // -- the view mapping (amount = 1 − threshold): a def flag, not a special case --
  {
    const inverted = numeric.filter((d) => d.invert);
    // Round 10: driftX is played mirrored too — a positive stored driftX
    // carries the trail LEFT (tier 0 in the visual suite pins it), so the
    // pad's x shows −driftX and right on the pad is right on the picture.
    check(
      'exactly two rows are inverted: threshold, shown as amount, and driftX, whose view is −stored (positive stored = the trail moves left); no other def, the zoom · twist pad included',
      inverted.map((d) => d.key).sort().join() === 'driftX,threshold' && byKey.threshold.label === 'amount' &&
        byKey.driftX.min === -byKey.driftX.max &&
        toView(byKey.driftX, -0.0025) === 0.0025 && toView(byKey.driftX, 0.01) === -0.01 && fromView(byKey.driftX, 0.004) === -0.004 &&
        !byKey.driftY.invert
    );
    check(
      'toView/fromView round-trip every numeric def across its grid (and are the identity unless inverted)',
      numeric.every((d) => {
        const n = Math.round((d.max - d.min) / d.step);
        for (let i = 0; i <= n; i += Math.max(1, Math.floor(n / 50))) {
          const v = quantize(d, d.min + i * d.step);
          if (fromView(d, toView(d, v)) !== v || toView(d, fromView(d, v)) !== v) return false;
          if (!d.invert && toView(d, v) !== v) return false;
        }
        return true;
      })
    );
    check(
      'toView(threshold, 0.05) is 0.95, the ends swap, and the view carries no float noise',
      toView(byKey.threshold, 0.05) === 0.95 &&
        toView(byKey.threshold, 0) === 1 &&
        toView(byKey.threshold, 1) === 0 &&
        fromView(byKey.threshold, 0.42) === 0.58 &&
        fmtNumber(byKey.threshold, toView(byKey.threshold, DEFAULTS.threshold)) === '0.95'
    );
    check(
      'an inverted def keeps its default on-grid in both senses',
      inverted.every((d) => {
        const view = toView(d, DEFAULTS[d.key]);
        return quantize(d, DEFAULTS[d.key]) === DEFAULTS[d.key] && quantize(d, view) === view;
      })
    );
  }

  check(
    'with "default" as the base, defaults come from the code',
    DEFS.every((d) => defaultFor(d.key, null) === DEFAULTS[d.key])
  );
  check(
    'a base preset wins over the code defaults',
    defaultFor('threshold', { threshold: 0.42 }) === 0.42
  );
  check(
    'a partial base preset still falls through per key',
    defaultFor('decay', { threshold: 0.42 }) === DEFAULTS.decay
  );
  check(
    'a saved false/0 is honoured, not treated as absent',
    defaultFor('enabled', { enabled: false }) === false &&
      defaultFor('threshold', { threshold: 0 }) === 0
  );

  // The panel's own preferences must not leak into the effect parameters —
  // content scripts filter on `key in DEFAULTS`, and these are not knobs.
  check(
    'panel-only keys stay out of the parameter set',
    !('userDefaults' in DEFAULTS) && PANEL_ONLY.every((k) => !(k in DEFAULTS))
  );
  check(
    'panelHome is a panel preference: not a parameter, no row in the table, excluded from the row check',
    !('panelHome' in DEFAULTS) &&
      !('stripOpen' in DEFAULTS) &&
      PANEL_ONLY.includes('panelHome') &&
      !DEFS.some((d) => d.key === 'panelHome' || d.key === 'stripOpen')
  );
  check(
    'panelHome offers strip · window · side, defaults to the strip (John, 2026-12-06), and its tip says when a change applies',
    PANEL_HOME.key === 'panelHome' &&
      PANEL_HOMES.join() === 'strip,window,side' &&
      PANEL_HOME.default === 'strip' &&
      PANEL_HOME.tip.length > 20 &&
      /next time/i.test(PANEL_HOME.tip)
  );
  check(
    '"every stored key has a row" ignores the preset store and panel prefs',
    Object.keys({ ...DEFAULTS, ...Object.fromEntries(PANEL_ONLY.map((k) => [k, 1])) })
      .filter((k) => !PANEL_ONLY.includes(k))
      .every((k) => DEFS.some((d) => d.key === k))
  );
}

// --- Tier 2: the shipped panel, live ---------------------------------------

const frame = document.getElementById('frame');
let win;
let doc;
let store;

const $ = (sel) => doc.querySelector(sel);
// A pad row stands for two keys (data-keys="driftX driftY"); its state
// holders are hidden ranges marked data-for, its fields data-param.
const row = (key) => doc.querySelector(`.row[data-key="${key}"], .row[data-keys~="${key}"]`);
const slider = (key) =>
  row(key).querySelector(`input[type=range][data-for="${key}"]`) ?? row(key).querySelector('input[type=range]');
const field = (key) => row(key).querySelector(`input.value.num[data-param="${key}"]`);
const keysOf = (r) => (r.dataset.keys ?? r.dataset.key).split(' ');

function type(key, text) {
  const el = field(key);
  el.focus();
  el.value = text;
  el.dispatchEvent(new win.Event('input', { bubbles: true }));
  return el;
}

function press(el, k, opts = {}) {
  el.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }));
}

function fire(el, type_, opts = {}) {
  el.dispatchEvent(new win.MouseEvent(type_, { bubbles: true, ...opts }));
}

function pointer(el, type_, opts = {}) {
  el.dispatchEvent(
    new win.PointerEvent(type_, { bubbles: true, pointerId: 1, button: 0, isPrimary: true, ...opts })
  );
}

const chip = (key) => doc.querySelector(`.chip[data-key="${key}"]`);
const text = (el) => el.textContent.trim();

async function bootFrame(src, w = 400, h = 720) {
  const f = document.createElement('iframe');
  // content-box: the panel inside gets exactly w × h.
  f.style.cssText = `width:${w}px;height:${h}px;border:1px solid #2e2e36;margin-left:8px;box-sizing:content-box`;
  f.src = src;
  document.getElementById('stage').appendChild(f);
  const deadline = Date.now() + 8000;
  while (!f.contentWindow?.__panelReady) {
    if (Date.now() > deadline) throw new Error(`${src} never booted`);
    await sleep(50);
  }
  return f;
}

async function tier2() {
  tier('tier 2 — the shipped panel, live in an iframe');

  // -- sections --
  const heads = [...doc.querySelectorAll('#controls .section')];
  check(
    'the sections render in order',
    heads.map((h) => h.querySelector('h2').textContent).join(',') ===
      SECTIONS.map((s) => s.title).join(',')
  );
  check(
    'each section is a divider line with a left-aligned title',
    heads.every((h) => {
      const cs = win.getComputedStyle(h);
      const title = win.getComputedStyle(h.querySelector('h2'));
      return (
        parseFloat(cs.borderTopWidth) > 0 &&
        cs.borderTopStyle === 'solid' &&
        title.textAlign === 'left'
      );
    })
  );

  // Walk the rendered order: every row must sit under its own section, so
  // nothing is scattered between them.
  let currentSection = null;
  const misplaced = [];
  const strayBeforeFirstDivider = [];
  for (const el of $('#controls').querySelectorAll('.section, .row')) {
    if (el.classList.contains('section')) {
      currentSection = el.dataset.section;
      continue;
    }
    const key = el.dataset.key;
    if (!currentSection) strayBeforeFirstDivider.push(key ?? el.className);
    const want = byKey[key]?.section ?? null;
    if (want !== currentSection) misplaced.push(key);
  }
  check(
    `every parameter renders under its own section (${misplaced.join(', ') || 'none scattered'})`,
    misplaced.length === 0
  );
  check(
    `nothing sits between the first divider and the top of the sections (${strayBeforeFirstDivider.join(', ') || 'clean'})`,
    strayBeforeFirstDivider.length === 0
  );

  // The global block above the first divider (2026-10-12): title line, the
  // A/B, the four medium chips — then the preset row and its note — and
  // nothing else; the tooltips switch moved down to the prefs.
  const globals = [...$('#globals').children];
  check(
    'the global block is the A/B then the four medium chips',
    globals.length === 2 &&
      globals[0].classList.contains('ab-row') &&
      globals[1].classList.contains('chips')
  );
  check(
    'the title line names the piece, says what it does, and shows both shortcuts',
    text($('h1')) === 'CORRUPTION' &&
      $('.masthead .lede')?.textContent.includes('Switch it off') &&
      /Ctrl\+Shift\+D\s+on\/off/.test($('#keys').textContent) &&
      /Ctrl\+Shift\+P\s+this panel/.test($('#keys').textContent)
  );
  const ab = $('#ab');
  check(
    'the A/B is one full-width button bound to enabled, alone in its row',
    ab?.tagName === 'BUTTON' &&
      ab.dataset.key === 'enabled' &&
      ab.getBoundingClientRect().width > 0.8 * $('#globals').getBoundingClientRect().width &&
      $('.ab-row').children.length === 1
  );
  check(
    'the A/B dominates: taller than any other one-line control in the panel, and bigger than every pad (the round one included) and the knob’s dial',
    (() => {
      const r = ab.getBoundingClientRect();
      const pads = [...doc.querySelectorAll('.pad')].map((el) => el.getBoundingClientRect());
      // The one dial left is the mirror angle's (the hue's went in round
      // 11), folded away at rest — and a hidden dial would pass at 0 × 0 —
      // so it is judged by the size its CSS gives it, which is what it
      // shows at the moment it appears.
      const kcs = win.getComputedStyle(row('mirrorAngle').querySelector('.dial'));
      const k = { width: parseFloat(kcs.width) || 0, height: parseFloat(kcs.height) || 0 };
      return (
        [...doc.querySelectorAll('.btn, .chip-toggle, .row:not(.pad-row):not(.knob-row)')].every(
          (el) => el.getBoundingClientRect().height * 1.6 < r.height
        ) && pads.length === 8 && pads.every((p) => p.width > 0 && r.width * r.height > 3 * p.width * p.height) &&
        k.width > 0 && r.width * r.height > 3 * k.width * k.height
      );
    })()
  );
  check(
    'the A/B reads ON in yellow at rest',
    ab.classList.contains('on') &&
      text(ab).startsWith('ON') &&
      win.getComputedStyle(ab).backgroundColor === 'rgb(232, 232, 100)'
  );
  check(
    'the chips are video · images · text · audio, each bound to its key',
    [...doc.querySelectorAll('.chips .chip')].map((c) => c.dataset.key).join() === CHIP_KEYS.join() &&
      [...doc.querySelectorAll('.chip-name')].map((c) => text(c).replace(/\W+$/, '')).join() ===
        'video,images,text,audio'
  );
  check(
    'every chip shows itself on at rest (filled)',
    CHIP_KEYS.every((k) => chip(k).classList.contains('on'))
  );
  check(
    'the presets close the global block, above every divider',
    (() => {
      const body = [...$('#globals').parentElement.children];
      const g = body.indexOf($('#globals'));
      const p = body.indexOf($('#presets'));
      const n = body.indexOf($('#persist-note'));
      const c = body.indexOf($('#controls'));
      return g < p && p < n && n < c;
    })()
  );
  check(
    'the preset row is default · A · B · C · save…, and nothing else shows',
    [...$('#presets').children].filter((b) => !b.hidden).map(text).join() === 'default,A,B,C,save…'
  );
  check(
    'the row carries a small muted PRESETS caption, styled like the group captions',
    (() => {
      const cap = $('#presets-head');
      if (!cap || cap.nextElementSibling !== $('#presets')) return false;
      const a = win.getComputedStyle(cap);
      const b = win.getComputedStyle(doc.querySelector('#controls div.group-head'));
      return text(cap) === 'presets' && a.textTransform === 'uppercase' && a.fontSize === b.fontSize && a.color === b.color;
    })()
  );
  check(
    'the base preset is marked by a small dot, not a pressed look: no button in the row differs in fill or edge',
    (() => {
      const base = $('#preset-default');
      const dot = win.getComputedStyle(base, '::before');
      const cs = win.getComputedStyle(base);
      const plain = win.getComputedStyle($('#preset-save'));
      return (
        base.classList.contains('base') &&
        dot.content !== 'none' && dot.backgroundColor === 'rgb(232, 232, 100)' && parseFloat(dot.width) <= 6 &&
        cs.boxShadow === 'none' &&
        cs.backgroundColor === plain.backgroundColor &&
        cs.borderTopColor === plain.borderTopColor
      );
    })()
  );
  check(
    'one line says changes persist and presets are snapshots',
    /kept automatically/.test($('#persist-note').textContent) &&
      /snapshots/.test($('#persist-note').textContent)
  );
  check(
    'the old defaults buttons are gone',
    !$('#defaults') && !$('#setdefaults') && !$('#cleardefaults')
  );
  const prefRow = $('#prefs .row.pref');
  check(
    'the tooltips switch sits at the bottom, after the controls',
    !!prefRow &&
      !!$('#tooltips') &&
      ($('#controls').compareDocumentPosition(prefRow) & win.Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  );
  check(
    'the tooltips switch lines up with the parameter rows',
    win.getComputedStyle(prefRow).gridTemplateColumns ===
      win.getComputedStyle(row('threshold')).gridTemplateColumns
  );
  // -- where the panel lives (M9): the second pref, beside tooltips --
  {
    const homeRow = $('#prefs .row.pref[data-pref="panelHome"]');
    const sel = homeRow?.querySelector('select');
    check(
      'the "panel lives in" row sits in the prefs block, right after tooltips',
      !!homeRow && homeRow.previousElementSibling === prefRow && text(homeRow.querySelector('label')) === 'panel lives in'
    );
    check(
      'it offers the three homes, the strip first and selected',
      !!sel && [...sel.options].map((o) => o.value).join() === 'strip,window,side' && sel.value === 'strip'
    );
    check(
      'it carries a tip that says a change applies on the next open',
      homeRow?.dataset.tip?.length > 20 && /next time/i.test(homeRow.dataset.tip)
    );
    check(
      'it lines up with the tooltips switch and the parameter rows',
      win.getComputedStyle(homeRow).gridTemplateColumns === win.getComputedStyle(row('threshold')).gridTemplateColumns
    );
    check('choosing nothing writes nothing', !('panelHome' in store));
    sel.value = 'window';
    sel.dispatchEvent(new win.Event('change', { bubbles: true }));
    await sleep(40);
    check('choosing a home stores it as panelHome', store.panelHome === 'window');
    win.chrome.storage.local.set({ panelHome: 'side' });
    await sleep(40);
    check('a panelHome change from elsewhere is followed', sel.value === 'side');
    win.chrome.storage.local.set({ panelHome: 'nonsense' });
    await sleep(40);
    check('an unknown stored home reads as the strip', sel.value === 'strip');
    sel.value = 'strip';
    sel.dispatchEvent(new win.Event('change', { bubbles: true }));
    await sleep(40);
    check('and the strip can be chosen back', store.panelHome === 'strip');
    // One default in three places: the service worker opens it, the content
    // script decides whether to mount the strip, the panel shows it.
    const src = async (p) => (await fetch(p, { cache: 'no-store' })).text();
    const sw = await src('../../source/background/service-worker.js');
    const st = await src('../../source/content/strip.js');
    check(
      'the service worker and the strip default to the panel’s home, the strip',
      sw.includes(`const DEFAULT_HOME = '${PANEL_HOME.default}';`) &&
        st.includes(`storage.get({ panelHome: '${PANEL_HOME.default}'`)
    );
  }
  check(
    'every section header is a jump target',
    SECTIONS.every((sec) => doc.getElementById(`section-${sec.id}`)?.classList.contains('section'))
  );
  check(
    'every parameter with a section reached the DOM as a row',
    DEFS.filter((d) => d.section).every((d) => !!row(d.key))
  );
  check(
    'nothing in the panel overflows its 400 px window',
    doc.documentElement.scrollWidth <= win.innerWidth && $('#scroll').scrollWidth <= $('#scroll').clientWidth
  );

  // -- groups (M4/M8) --
  {
    const misgrouped = [];
    for (const [sectionId, l] of Object.entries(LAYOUT)) {
      const head = doc.getElementById(`section-${sectionId}`);
      // Rows between this header and the next, in document order.
      const rowsAfter = [...doc.querySelectorAll('#controls .section, #controls .row')];
      const from = rowsAfter.indexOf(head);
      const until = rowsAfter.findIndex((el, i) => i > from && el.classList.contains('section'));
      const inSection = rowsAfter.slice(from + 1, until < 0 ? undefined : until).flatMap(keysOf);
      const want = [...l.loose, ...l.groups.flatMap(([, keys]) => keys)];
      if (inSection.join() !== want.join()) misgrouped.push(`${sectionId} order`);
      const loose = inSection.filter((k) => !row(k).closest('.group'));
      if (loose.join() !== l.loose.join()) misgrouped.push(`${sectionId} loose rows`);
      const groupEls = [...doc.querySelectorAll(`#controls .group[data-section="${sectionId}"]`)];
      if (groupEls.map((g) => g.dataset.group).join() !== l.groups.map(([g]) => g).join()) {
        misgrouped.push(`${sectionId} groups`);
      }
      for (const [gid, keys] of l.groups) {
        const g = groupEls.find((el) => el.dataset.group === gid);
        const have = g ? [...g.querySelectorAll('.row')].flatMap(keysOf) : [];
        if (have.join() !== keys.join()) misgrouped.push(`${sectionId}.${gid}`);
      }
    }
    check(
      `every row renders inside its group, in the stated order (${misgrouped.join(', ') || 'all in place'})`,
      misgrouped.length === 0
    );
  }
  check(
    'each group shows a small caption: sort · flow · feedback · transform · colour · engine in Video; Audio’s only group is its engine',
    [...doc.querySelectorAll('#controls .group-head')].map((h) => text(h).replace(/\s*[▸▾]$/, '')).join() ===
      'sort,flow,feedback,transform,colour,engine,engine'
  );
  {
    const engineRows = (sec) =>
      [...doc.querySelectorAll(`#controls .group.engine[data-section="${sec}"] .group-rows > .row`)].flatMap(keysOf);
    check(
      'the rendered engines hold exactly the setup and the demoted keys, in order, beneath their caption (edges second in the Video engine, right under sort by, since 2026-12-12)',
      engineRows('video').join() === 'sortKey,edgeGate,maxRes,maxVideos,keyframe,resetMinS,resetMaxS' &&
        row('sortKey').nextElementSibling === row('edgeGate') && row('edgeGate').closest('.group.engine')?.dataset.section === 'video' &&
        engineRows('audio').join() ===
          'audioFeedback,audioFbDecay,audioBodyMix,audioSustain,audioDrive,audioMaxTaps,audioFbClear,audioFbClearS,audioFbClearMinS,audioFbClearMaxS' &&
        ['video', 'audio'].every(
          (sec) => doc.querySelector(`#controls .group.engine[data-section="${sec}"] .group-rows`).firstElementChild.classList.contains('group-cap')
        )
    );
  }
  check(
    'the rendered labels are the player’s: each row its own, a pad’s row the pad’s (direction · curl, dry · wash, wobble)',
    Object.keys(LABELS).every((k) => text(row(k).querySelector('label')) === shownLabel(k)) &&
      text(row('angle').querySelector('label')) === 'direction · curl' && text(row('audioFbReturn').querySelector('label')) === 'dry · wash' &&
      text(row('audioFbWobbleRate').querySelector('label')) === 'wobble'
  );
  {
    // Audio's face since round 11: three rows for five keys — mix, the dry
    // · wash pad, the wobble pad.
    const audioRows = [...new Set(LAYOUT.audio.loose.map(row))];
    check(
      'no section carries a master row: the chips are the masters, and Audio’s handles follow its header directly — mix, then the dry · wash pad, then the wobble pad, no caption between, the engine after',
      !row('audioEnabled') && !row('textScramble') && !$('#section-text') &&
        audioRows.length === 3 && audioRows.map((r) => r.dataset.pad ?? r.dataset.key).join() === 'audioMix,voice,warble' &&
        $('#section-audio').nextElementSibling === audioRows[0] &&
        audioRows.every((r, i) => i === 0 || r.previousElementSibling === audioRows[i - 1]) &&
        audioRows.every((r) => r.parentElement === $('#controls') && r.getClientRects().length > 0) &&
        !audioRows[0].classList.contains('pad-row') && audioRows[0].querySelector('.knob') === slider('audioMix') &&
        audioRows[2].nextElementSibling?.dataset.group === 'engine'
    );
  }
  check(
    'threshold is a plain slider: no captions at its ends, and its knob cell is the range input itself',
    row('threshold').querySelectorAll('.cap').length === 0 && row('threshold').querySelector('.knob') === slider('threshold')
  );

  const engineHead = (sec) => doc.querySelector(`#controls .group[data-section="${sec}"][data-group="engine"] .group-head`);
  const ENGINE_KEYS = {
    video: LAYOUT.video.groups.find(([g]) => g === 'engine')[1],
    audio: LAYOUT.audio.groups.find(([g]) => g === 'engine')[1],
  };
  const shown = (el) => !!el && el.getClientRects().length > 0;
  // A gated engine row (the clear timings with clear off) stays hidden
  // however the engine folds.
  const live = (keys) => keys.filter((k) => !row(k).hidden);
  check(
    'both engine groups start folded, labelled "engine ▸"',
    ['video', 'audio'].every(
      (sec) => text(engineHead(sec)) === 'engine ▸' && engineHead(sec).getAttribute('aria-expanded') === 'false'
    )
  );
  check(
    'folded engine rows still exist in the DOM (so every param keeps its row), just out of sight',
    ['video', 'audio'].every((sec) => ENGINE_KEYS[sec].every((k) => !!row(k) && !shown(row(k))))
  );
  check('a folded engine writes nothing on boot', !('engineOpen' in store));
  engineHead('video').click();
  await sleep(60);
  check(
    'clicking the disclosure unfolds the video engine and says so (▾)',
    text(engineHead('video')) === 'engine ▾' &&
      live(ENGINE_KEYS.video).every((k) => shown(row(k))) &&
      ENGINE_KEYS.audio.every((k) => !shown(row(k)))
  );
  check(
    'the open state persists as engineOpen {video, audio}',
    store.engineOpen?.video === true && store.engineOpen?.audio === false
  );
  engineHead('audio').click();
  await sleep(60);
  engineHead('video').click();
  await sleep(60);
  check(
    'each engine folds and unfolds on its own, and storage follows',
    store.engineOpen?.video === false &&
      store.engineOpen?.audio === true &&
      live(ENGINE_KEYS.audio).every((k) => shown(row(k))) && live(ENGINE_KEYS.audio).length >= 3 &&
      ENGINE_KEYS.video.every((k) => !shown(row(k)))
  );
  win.chrome.storage.local.set({ engineOpen: { video: true, audio: true } });
  await sleep(60);
  check(
    'an engineOpen change from elsewhere (the other panel window) is followed',
    text(engineHead('video')) === 'engine ▾' && live(ENGINE_KEYS.video).every((k) => shown(row(k)))
  );

  // -- the clear-buffer trigger (round 8): a button that fires, not a value --
  // Since round 11 it is a Video engine row (both engines are open here).
  {
    const kr = row('keyframe');
    const kb = kr?.querySelector('button.knob');
    check(
      'the clear-buffer row sits in the Video engine right before clear min s, and its knob cell is a "clear" button: no slider, no number field, an empty value cell',
      kr?.closest('.group.engine')?.dataset.section === 'video' && kr.nextElementSibling === row('resetMinS') &&
        text(kr.querySelector('label')) === 'clear buffer' &&
        kb?.tagName === 'BUTTON' && kb.classList.contains('btn') && text(kb) === 'clear' && shown(kb) &&
        !kr.querySelector('input') && text(kr.querySelector('.value')) === '' && kr.dataset.param === 'keyframe' &&
        /leave it alone/.test(kr.dataset.hint)
    );
    const k0 = store.keyframe ?? 0;
    kb.click();
    await sleep(60);
    const one = store.keyframe === k0 + 1 && kr.classList.contains('flash');
    kb.click();
    await sleep(60);
    check('each click writes the counter up by exactly one, and the row flashes', one && store.keyframe === k0 + 2);
    fire(kr.querySelector('label'), 'dblclick');
    fire(kr, 'dblclick');
    await sleep(60);
    check('a double-click on the row does nothing: there is nothing to put back', store.keyframe === k0 + 2);
    win.chrome.storage.local.set({ keyframe: 40 });
    await sleep(40);
    kb.click();
    await sleep(60);
    check('a counter written elsewhere (the other panel window) is where the next click counts from', store.keyframe === 41);
    const fbBox = row('feedbackVideo').querySelector('input');
    fbBox.checked = false;
    fbBox.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    const hiddenOff = !shown(kr) && kr.hidden && kr.dataset.gate === 'feedback' && kb.disabled;
    fbBox.checked = true;
    fbBox.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'feedback off hides it with the feedback knobs (it clears a trail that is not there); feedback on brings it back, live',
      hiddenOff && shown(kr) && !kr.hidden && !kb.disabled
    );
  }

  // -- the audio status line --
  check(
    'the audio status line sits under the Audio header, and is empty without chrome.runtime',
    !win.chrome.runtime &&
      $('#section-audio #audio-status') !== null &&
      $('#audio-status').textContent === '' &&
      !shown($('#audio-status'))
  );

  // -- three cells a row: label · control · value --
  check(
    'every row is three cells, label · control · value, and the chips are name · switch: no fourth cell anywhere',
    [...doc.querySelectorAll('#controls .row, #prefs .row')].every((r) => r.children.length === 3) &&
      CHIP_KEYS.every((k) => chip(k).children.length === 2) &&
      win.getComputedStyle(row('threshold')).gridTemplateColumns.split(' ').length === 3
  );

  // -- the A/B --
  ab.click(); // keyboard-style activation (detail 0): Space/Enter
  await sleep(90);
  check(
    'clicking the A/B latches the piece off, and it says so',
    store.enabled === false && !ab.classList.contains('on') && text(ab).startsWith('OFF') &&
      text(ab).includes('untouched')
  );
  ab.click();
  await sleep(90);
  check('clicking again latches it back on', store.enabled === true && ab.classList.contains('on'));

  pointer(ab, 'pointerdown');
  await sleep(60);
  pointer(ab, 'pointerup');
  await sleep(90);
  check('a quick press-and-release latches too', store.enabled === false);
  ab.click();
  await sleep(90);

  // Round 3: a slow deliberate click (under LATCH_MS = 600) still latches,
  // even though the flip already showed under the finger.
  pointer(ab, 'pointerdown');
  await sleep(400);
  const slowFlipped = store.enabled === false;
  pointer(ab, 'pointerup');
  await sleep(90);
  check(
    'a slow 400 ms press latches: the piece stays off after release, with no "holding" face',
    slowFlipped && store.enabled === false && !ab.classList.contains('held') && text(ab).startsWith('OFF')
  );
  ab.click();
  await sleep(90);

  pointer(ab, 'pointerdown');
  await sleep(900);
  check(
    'held past 600 ms it is a compare: the piece is off while held and the face says "holding … let go"',
    store.enabled === false && ab.classList.contains('held') && text(ab).includes('holding') && text(ab).includes('let go')
  );
  pointer(ab, 'pointerup');
  await sleep(90);
  check(
    'release after a 900 ms hold comes back — no latch',
    store.enabled === true && ab.classList.contains('on') && !ab.classList.contains('held')
  );

  pointer(ab, 'pointerdown');
  await sleep(900);
  pointer(ab, 'pointerleave');
  await sleep(90);
  check('dragging off the A/B mid-hold also comes back', store.enabled === true && !ab.classList.contains('held'));

  pointer(ab, 'pointerdown');
  await sleep(400);
  pointer(ab, 'pointerleave');
  await sleep(90);
  check('dragging off before the latch decides changes nothing', store.enabled === true);

  ab.click(); // latched off: a hold now bypasses the other way
  await sleep(90);
  pointer(ab, 'pointerdown');
  await sleep(900);
  const heldOn = store.enabled === true;
  pointer(ab, 'pointercancel');
  await sleep(90);
  check('held from OFF it shows the piece, and cancel returns to OFF', heldOn && store.enabled === false);
  ab.click();
  await sleep(90);

  // -- the four chips --
  for (const key of CHIP_KEYS) {
    chip(key).querySelector('.chip-toggle').click();
    await sleep(90);
    const off = store[key] === false && !chip(key).classList.contains('on');
    chip(key).querySelector('.chip-toggle').click();
    await sleep(90);
    check(
      `the ${key} chip writes ${key} off and back on`,
      off && store[key] === true && chip(key).classList.contains('on')
    );
  }
  check(
    'the text chip has no section to jump to: its caption is a plain label, not a link',
    chip('textScramble').querySelector('.chip-name').tagName !== 'BUTTON' &&
      win.getComputedStyle(chip('textScramble').querySelector('.chip-name')).cursor !== 'pointer' &&
      chip('audioEnabled').querySelector('.chip-name').tagName === 'BUTTON'
  );
  win.chrome.storage.local.set({ textScramble: false, audioEnabled: false });
  await sleep(60);
  check(
    'a text or audio change from elsewhere (the shortcut, the other panel) reaches the chips',
    !chip('textScramble').classList.contains('on') && !chip('audioEnabled').classList.contains('on')
  );
  win.chrome.storage.local.set({ textScramble: true, audioEnabled: true });
  await sleep(60);
  check(
    'the A/B governs the chips: they dim while the piece is off',
    await (async () => {
      ab.click();
      await sleep(90);
      const dim = parseFloat(win.getComputedStyle($('.chips')).opacity) < 1;
      ab.click();
      await sleep(90);
      return dim && store.enabled === true;
    })()
  );

  check(
    'while the piece is OFF a chip still switches, and the strip says "switch ON to see it"',
    await (async () => {
      ab.click();
      await sleep(90);
      chip('video').querySelector('.chip-toggle').click();
      await sleep(60);
      const said = $('#tooltip').classList.contains('say') && text($('#tooltip')) === 'switch ON to see it';
      const switched = store.video === false;
      chip('video').querySelector('.chip-toggle').click();
      await sleep(60);
      ab.click();
      await sleep(90);
      return said && switched && store.video === true && store.enabled === true;
    })()
  );
  check(
    'a chip caption reads as a link: pointer cursor, underlined on hover',
    win.getComputedStyle($('.chip-name')).cursor === 'pointer' &&
      [...doc.styleSheets].some((sh) =>
        [...sh.cssRules].some((r) => r.selectorText === '.chip-name:hover' && /underline/.test(r.style.textDecoration || r.style.textDecorationLine))
      )
  );

  const landing = { audioEnabled: 'section-audio', images: 'group-video-sort' };
  for (const key of ['audioEnabled', 'images']) {
    $('#scroll').scrollTo(0, 0);
    await sleep(60);
    chip(key).querySelector('.chip-name').click();
    const head = doc.getElementById(landing[key]);
    let top = Infinity;
    let flashed = false;
    for (let i = 0; i < 50; i++) {
      await sleep(30);
      top = head.getBoundingClientRect().top;
      flashed ||= head.classList.contains('flash');
      if (flashed && Math.abs(top) < 40) break;
    }
    // The header reaches the top when there is enough below it to scroll;
    // otherwise the scroller goes as far as it can and the header is in view.
    const scroller = $('#scroll');
    const scrolledOut = scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 1;
    check(
      `clicking the ${key} chip's caption scrolls ${landing[key]} into view and flashes it when it lands`,
      top >= -2 && (top < 40 || (scrolledOut && top < win.innerHeight)) && flashed
    );
    if (key === 'images') {
      check(
        'the images jump lands on the SORT caption, and the strip says "images are shaped by SORT"',
        head.classList.contains('group-head') && /^sort$/i.test(text(head)) && text($('#tooltip')) === 'images are shaped by SORT'
      );
    }
  }
  $('#scroll').scrollTo(0, 0);
  await sleep(60);

  // -- the amount view: threshold is shown and played as 1 − threshold --
  check(
    'at rest the threshold row reads "amount", and slider and field show 0.95 while storage holds no amount',
    text(row('threshold').querySelector('label')) === 'amount' &&
      Number(slider('threshold').value) === 0.95 &&
      field('threshold').value === '0.95' &&
      (!('threshold' in store) || store.threshold === 0.05) &&
      !('amount' in store)
  );
  type('threshold', '0.3');
  await sleep(90);
  check(
    'typing 0.3 in the amount field stores threshold 0.7 and sets the slider to 0.3',
    store.threshold === 0.7 && Number(slider('threshold').value) === 0.3
  );
  press(field('threshold'), 'ArrowUp');
  await sleep(90);
  check(
    'ArrowUp on the amount field raises amount: the field reads 0.31, the stored threshold falls to 0.69',
    field('threshold').value === '0.31' && store.threshold === 0.69 && Number(slider('threshold').value) === 0.31
  );
  field('threshold').blur();
  win.chrome.storage.local.set({ threshold: 0.2 });
  await sleep(60);
  check(
    'a threshold change from elsewhere shows as amount (0.2 → 0.80)',
    field('threshold').value === '0.80' && Number(slider('threshold').value) === 0.8
  );
  slider('threshold').value = '0.9';
  slider('threshold').dispatchEvent(new win.Event('input', { bubbles: true }));
  await sleep(90);
  check(
    'dragging the amount slider up to 0.9 stores threshold 0.1 and the field follows',
    store.threshold === 0.1 && field('threshold').value === '0.90'
  );
  fire(row('threshold').querySelector('label'), 'dblclick');
  await sleep(90);
  check(
    'double-clicking amount restores the stored default (threshold 0.05) and shows 0.95',
    store.threshold === DEFAULTS.threshold && field('threshold').value === '0.95' && Number(slider('threshold').value) === 0.95
  );

  // -- typed values --
  type('threshold', '0.42');
  await sleep(90);
  check('typing a number moves the knob', Number(slider('threshold').value) === 0.42);
  check('typing a number reaches storage (in the stored sense: amount 0.42 is threshold 0.58)', store.threshold === 0.58);

  type('threshold', '9');
  await sleep(90);
  check(
    'typing above the range clamps to max in field, knob and storage (amount 1 = threshold 0)',
    Number(slider('threshold').value) === 1 && store.threshold === 0
  );
  press(field('threshold'), 'Enter');
  check('Enter settles the field text at the step precision', field('threshold').value === '1.00');
  type('threshold', '-3');
  await sleep(90);
  check(
    'typing below the range clamps to min (amount 0 = threshold 1, untouched)',
    Number(slider('threshold').value) === 0 && store.threshold === 1 && row('threshold').classList.contains('flash')
  );
  type('threshold', '1');
  press(field('threshold'), 'Enter');
  await sleep(60);

  type('driftX', '-99');
  await sleep(90);
  check(
    'typing below the range clamps to min (negative ranges included): driftX’s field and holder take the view, so −99 clamps to view −0.01, stored +0.01',
    Number(slider('driftX').value) === -0.01 && store.driftX === 0.01
  );

  type('flowScale', '2.4');
  press(field('flowScale'), 'Enter');
  await sleep(90);
  check(
    'a typed off-grid value snaps to the step',
    field('flowScale').value === '2.5' && store.flowScale === 2.5
  );

  type('passes', '30');
  press(field('passes'), 'ArrowUp');
  await sleep(90);
  check(
    'arrow up steps the field by one step',
    field('passes').value === '31' && store.passes === 31
  );
  press(field('passes'), 'ArrowDown', { shiftKey: true });
  await sleep(90);
  check('shift+arrow steps by ten', field('passes').value === '21' && store.passes === 21);

  field('passes').blur();

  // -- per-parameter restore --
  type('decay', '0.9');
  await sleep(90);
  fire(row('decay'), 'dblclick');
  await sleep(90);
  check(
    'double-clicking a row restores that parameter to its default',
    store.decay === DEFAULTS.decay &&
      Number(slider('decay').value) === DEFAULTS.decay &&
      field('decay').value === fmtNumber(byKey.decay, DEFAULTS.decay)
  );
  check(
    'and only that parameter — its neighbours are untouched',
    store.threshold === 0 && store.passes === 21
  );
  check('the restored row acknowledges the double-click', row('decay').classList.contains('flash'));

  // A focused field must still show news that arrived from elsewhere —
  // a restore, the other panel window — not the number under the caret.
  type('streak', '77');
  await sleep(90);
  win.chrome.storage.local.set({ streak: 128 });
  await sleep(60);
  check(
    'a focused value field follows a change that came from elsewhere',
    field('streak').value === '128' && Number(slider('streak').value) === 128
  );
  field('streak').blur();

  const before = field('threshold').value;
  fire(field('threshold'), 'dblclick');
  await sleep(60);
  check(
    'double-clicking inside a value field does not reset it (text stays selectable)',
    field('threshold').value === before && store.threshold === 0
  );

  // Finding 8: two quick clicks on a slider thumb are a nudge, not a reset.
  fire(slider('threshold'), 'dblclick');
  await sleep(60);
  check('double-clicking on a slider does not reset the row', store.threshold === 0);
  fire(row('threshold').querySelector('label'), 'dblclick');
  await sleep(60);
  check('double-clicking the label still does', store.threshold === DEFAULTS.threshold);
  type('threshold', '1');
  field('threshold').blur();
  await sleep(60);

  // Typed values that clamp flash the row; in-range ones do not.
  await sleep(600); // let earlier flashes finish
  type('flowSpeed', '0.05');
  await sleep(60);
  const quietInRange = !row('flowSpeed').classList.contains('flash');
  type('flowScale', '99');
  await sleep(60);
  check(
    'a typed value that clamps flashes its row (and an in-range one does not)',
    quietInRange && row('flowScale').classList.contains('flash') && store.flowScale === 12
  );
  press(field('flowScale'), 'Enter');
  await sleep(600);
  check('the clamp flash clears itself', !row('flowScale').classList.contains('flash'));
  // Flow scale and flow speed share one row since round 11 (the scale ·
  // speed pad): one double-click on it puts both back.
  fire(row('flowScale'), 'dblclick');
  await sleep(60);
  check(
    'one double-click on the scale · speed pad’s row puts flow scale and flow speed back together (2.5, 0.045)',
    row('flowScale') === row('flowSpeed') && store.flowScale === DEFAULTS.flowScale && store.flowSpeed === DEFAULTS.flowSpeed
  );

  // -- the drift pad: driftX and driftY as one 2-D surface --
  {
    const padRow = row('driftX');
    const pad = padRow.querySelector('.pad');
    const dot = pad.querySelector('.pad-dot');
    const dX = byKey.driftX;
    const dY = byKey.driftY;
    const frac = (def, v) => (v - def.min) / (def.max - def.min);
    // The pad plays the VIEW: x is −driftX (driftX is inverted, round 10 —
    // a positive stored driftX carries the trail left), y is driftY as
    // stored. dotIs takes view values; the checks below write −stored
    // literally rather than through toView, so a lost flag cannot agree
    // with itself.
    // Where the dot's centre sits, as fractions of the pad's inner box: x
    // from the left, y from the BOTTOM (up is up).
    const dotAt = () => {
      const r = pad.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      return {
        fx: (d.left + d.width / 2 - r.left - pad.clientLeft) / pad.clientWidth,
        fy: 1 - (d.top + d.height / 2 - r.top - pad.clientTop) / pad.clientHeight,
      };
    };
    const dotIs = (viewX, viewY) => {
      const { fx, fy } = dotAt();
      const tol = 1.5 / pad.clientWidth; // within a pixel and a half
      return Math.abs(fx - frac(dX, viewX)) <= tol && Math.abs(fy - frac(dY, viewY)) <= tol;
    };
    // A point on the pad's inner box, by fraction (fy from the bottom).
    const at = (fx, fy) => {
      const r = pad.getBoundingClientRect();
      return {
        clientX: r.left + pad.clientLeft + fx * pad.clientWidth,
        clientY: r.top + pad.clientTop + (1 - fy) * pad.clientHeight,
      };
    };
    const pairRows = doc.querySelectorAll(
      '#controls .row[data-key="driftX"], #controls .row[data-key="driftY"], #controls .row[data-keys~="driftX"], #controls .row[data-keys~="driftY"]'
    );
    check(
      'driftX and driftY render as ONE row, labelled drift, first in the transform group with the zoom · twist pad after it; trail is followed by blend in feedback',
      pairRows.length === 1 && padRow === row('driftY') && padRow.classList.contains('pad-row') &&
        text(padRow.querySelector('label')) === 'drift' &&
        padRow.closest('.group')?.dataset.group === 'transform' &&
        padRow.previousElementSibling === null && padRow.nextElementSibling === row('feedbackTwist') &&
        row('decay').nextElementSibling === row('feedbackBlend')
    );
    const holders = [...pad.querySelectorAll('input[type=range]')];
    check(
      'the knob cell is a focusable 2-D surface with a dot; the keys’ state lives in hidden ranges; two fields stand x above y, the row’s last cell',
      pad.getAttribute('role') === 'group' && pad.tabIndex === 0 && !!dot && shown(pad) &&
        holders.map((h) => h.dataset.for).join() === 'driftX,driftY' && holders.every((h) => !shown(h)) &&
        [...padRow.querySelectorAll('.pad-field')].map((f) => `${f.dataset.axis}:${f.dataset.cap}`).join() === 'x:x,y:y' &&
        field('driftX').getBoundingClientRect().bottom <= field('driftY').getBoundingClientRect().top + 0.5 &&
        padRow.children.length === 3 && padRow.lastElementChild.classList.contains('pad-fields')
    );
    {
      const pr = pad.getBoundingClientRect();
      const rr = padRow.getBoundingClientRect();
      const inRow = [...padRow.querySelectorAll('*')]
        .filter((el) => el.getClientRects().length)
        .every((el) => {
          const r = el.getBoundingClientRect();
          return r.left >= rr.left - 0.5 && r.right <= rr.right + 0.5;
        });
      check(
        `in the column the pad is a ~72 px square and everything in its row stays inside it (${Math.round(pr.width)} × ${Math.round(pr.height)} px)`,
        Math.abs(pr.width - 72) < 1 && Math.abs(pr.height - 72) < 1 && inRow &&
          doc.documentElement.scrollWidth <= win.innerWidth && $('#scroll').scrollWidth <= $('#scroll').clientWidth
      );
    }

    fire(padRow.querySelector('label'), 'dblclick'); // from the clamp test above: back to the defaults
    await sleep(90);
    check(
      'at the defaults the dot sits where the trail goes: stored driftX −0.0025 is view +0.0025, so x a fraction (+0.0025 − min)/(max − min) across, right of centre; y measured up from the bottom',
      store.driftX === DEFAULTS.driftX && DEFAULTS.driftX === -0.0025 && store.driftY === DEFAULTS.driftY &&
        dotIs(0.0025, DEFAULTS.driftY) && dotAt().fx > 0.5
    );
    check(
      'the cross marks (0, 0): the middle of a symmetric pad',
      win.getComputedStyle(pad).getPropertyValue('--zx').trim() === '50%' &&
        win.getComputedStyle(pad).getPropertyValue('--zy').trim() === '50%'
    );

    const r = pad.getBoundingClientRect();
    pointer(pad, 'pointerdown', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    pointer(pad, 'pointerup', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    await sleep(90);
    check(
      'a press at the pad’s top-right corner is view (+0.01, +0.01): it stores driftX −0.01 (the trail goes right) and driftY +0.01, and the dot and both fields (the view) follow',
      store.driftX === -0.01 && store.driftY === 0.01 && dotIs(0.01, 0.01) &&
        field('driftX').value === '0.0100' && field('driftY').value === '0.0100'
    );
    pointer(pad, 'pointerdown', at(0.5, 0.5));
    await sleep(60);
    const atCross = store.driftX === 0 && store.driftY === 0;
    pointer(pad, 'pointermove', at(0.25, 0.25));
    await sleep(60);
    const dragged = store.driftX === 0.005 && store.driftY === -0.005 && dotIs(-0.005, -0.005);
    pointer(pad, 'pointerup', at(0.25, 0.25));
    pointer(pad, 'pointermove', at(0.9, 0.9));
    await sleep(60);
    check(
      'a drag follows the pointer (down at the cross = 0, 0; to the lower-left quarter = view −0.005, −0.005, stored driftX +0.005, driftY −0.005), and stops at release',
      atCross && dragged && store.driftX === 0.005 && store.driftY === -0.005
    );

    pad.focus();
    press(pad, 'ArrowRight');
    await sleep(60);
    const right = store.driftX === 0.0045 && store.driftY === -0.005;
    press(pad, 'ArrowUp', { shiftKey: true });
    await sleep(60);
    check(
      'arrows on the focused pad nudge their own axis one step in the view (→ moves x only: view −0.005 → −0.0045, stored +0.0045; shift+↑ moves y ten steps)',
      right && store.driftX === 0.0045 && store.driftY === 0 && dotIs(-0.0045, 0)
    );
    pad.blur();

    type('driftY', '-0.008');
    await sleep(60);
    check(
      'typing in the y field moves the dot (x stays: view −0.0045, stored +0.0045)',
      store.driftY === -0.008 && store.driftX === 0.0045 && dotIs(-0.0045, -0.008)
    );
    field('driftY').blur();

    win.chrome.storage.local.set({ driftX: 0.004 });
    await sleep(60);
    check(
      'a drift change from elsewhere (the other window) moves the dot and the x field: stored driftX +0.004 shows as view −0.004',
      dotIs(-0.004, -0.008) && field('driftX').value === '-0.0040'
    );

    await sleep(600); // let any flash finish
    fire(padRow.querySelector('label'), 'dblclick');
    await sleep(90);
    check(
      'double-clicking the name restores BOTH keys to the marked preset (stored), and the dot goes home (view x = −stored)',
      store.driftX === DEFAULTS.driftX && store.driftY === DEFAULTS.driftY && dotIs(-DEFAULTS.driftX, DEFAULTS.driftY) &&
        padRow.classList.contains('flash')
    );
    type('driftY', '0.005');
    field('driftY').blur();
    await sleep(60);
    fire(field('driftY'), 'dblclick');
    await sleep(60);
    const fieldKept = store.driftY === 0.005;
    fire(pad, 'dblclick');
    await sleep(60);
    check(
      'double-clicking a field keeps its text selectable (no reset); double-clicking the pad resets both',
      fieldKept && store.driftY === DEFAULTS.driftY
    );

    const fb = row('feedbackVideo').querySelector('input');
    fb.checked = false;
    fb.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'feedback off hides the pad row and disables both keys’ holders and fields',
      !shown(padRow) && padRow.hidden && padRow.dataset.gate === 'feedback' &&
        slider('driftX').disabled && slider('driftY').disabled && field('driftX').disabled && field('driftY').disabled
    );
    fb.checked = true;
    fb.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check('feedback on brings the pad back, live', shown(padRow) && !slider('driftX').disabled && !field('driftY').disabled);

    // Leave a non-default pair for the presets below to capture: shift+←
    // takes view x +0.0025 → −0.0025 (stored driftX +0.0025, the default's
    // mirror, so a preset that saved the view would read −0.0025), ↑ takes
    // driftY 0.002 → 0.0025.
    pad.focus();
    press(pad, 'ArrowLeft', { shiftKey: true });
    press(pad, 'ArrowUp');
    pad.blur();
    await sleep(60);
  }

  // -- the zoom · twist pad (round 10): feedbackTwist and feedbackZoom, the
  // loop transform, on a second pad after the drift in the transform group --
  {
    const padRow = row('feedbackTwist');
    const pad = padRow.querySelector('.pad');
    const dot = pad.querySelector('.pad-dot');
    const tw = byKey.feedbackTwist;
    const zm = byKey.feedbackZoom;
    const frac = (def, v) => (v - def.min) / (def.max - def.min);
    const dotIs = (x, y) => {
      const r = pad.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      const fx = (d.left + d.width / 2 - r.left - pad.clientLeft) / pad.clientWidth;
      const fy = 1 - (d.top + d.height / 2 - r.top - pad.clientTop) / pad.clientHeight;
      const tol = 1.5 / pad.clientWidth;
      return Math.abs(fx - frac(tw, x)) <= tol && Math.abs(fy - frac(zm, y)) <= tol;
    };
    const at = (fx, fy) => {
      const r = pad.getBoundingClientRect();
      return {
        clientX: r.left + pad.clientLeft + fx * pad.clientWidth,
        clientY: r.top + pad.clientTop + (1 - fy) * pad.clientHeight,
      };
    };
    const group = doc.querySelector('#controls .group[data-section="video"][data-group="transform"]');
    const caps = [...padRow.querySelectorAll('.pad-field')];
    check(
      'feedbackTwist and feedbackZoom render as ONE row, labelled zoom · twist, after the drift pad in the transform group, with mirrors next',
      padRow === row('feedbackZoom') && padRow.classList.contains('pad-row') && padRow.dataset.pad === 'spin' &&
        text(padRow.querySelector('label')) === 'zoom · twist' && padRow.closest('.group') === group &&
        padRow.previousElementSibling === row('driftX') && padRow.nextElementSibling === row('mirror') &&
        doc.querySelectorAll('#controls .row.pad-row').length === 8
    );
    check(
      'its two fields say which is which — z (zoom) above t (twist), in the label’s order — each named for its key, and the label is not cut short',
      caps.map((f) => `${f.dataset.axis}:${f.dataset.cap}`).join() === 'y:z,x:t' &&
        caps.map((f) => win.getComputedStyle(f, '::before').content).join() === '"z","t"' &&
        field('feedbackZoom').getBoundingClientRect().bottom <= field('feedbackTwist').getBoundingClientRect().top + 0.5 &&
        field('feedbackZoom').getAttribute('aria-label') === 'zoom' && field('feedbackTwist').getAttribute('aria-label') === 'twist' &&
        padRow.querySelector('label').scrollWidth <= padRow.querySelector('label').clientWidth + 1 &&
        field('feedbackZoom').dataset.param === 'feedbackZoom' && field('feedbackTwist').dataset.param === 'feedbackTwist'
    );
    check(
      'at rest it does neither: both keys 0, the dot on the cross at the pad’s centre, the fields 0.000 and 0.0',
      !('feedbackZoom' in store) && !('feedbackTwist' in store) && dotIs(0, 0) &&
        win.getComputedStyle(pad).getPropertyValue('--zx').trim() === '50%' && win.getComputedStyle(pad).getPropertyValue('--zy').trim() === '50%' &&
        field('feedbackZoom').value === '0.000' && field('feedbackTwist').value === '0.0'
    );
    const r = pad.getBoundingClientRect();
    pointer(pad, 'pointerdown', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    pointer(pad, 'pointerup', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    await sleep(90);
    check(
      'a press at its top-right corner is the full spiral: up = zoom +0.05 (the trail comes outward), right = twist +5° (clockwise); the dot and both fields follow, and the drift is not touched',
      store.feedbackZoom === 0.05 && store.feedbackTwist === 5 && dotIs(5, 0.05) &&
        field('feedbackZoom').value === '0.050' && field('feedbackTwist').value === '5.0' &&
        !('driftX' in store && store.driftX === 5)
    );
    pointer(pad, 'pointerdown', at(0.5, 0.5));
    await sleep(60);
    const atCross = store.feedbackZoom === 0 && store.feedbackTwist === 0;
    pointer(pad, 'pointermove', at(0.25, 0.25));
    await sleep(60);
    const dragged = store.feedbackTwist === -2.5 && store.feedbackZoom === -0.025 && dotIs(-2.5, -0.025);
    pointer(pad, 'pointerup', at(0.25, 0.25));
    check(
      'a drag plays both at once, each on its own range (down at the cross = 0, 0; to the lower-left quarter = twist −2.5, zoom −0.025)',
      atCross && dragged
    );
    pad.focus();
    press(pad, 'ArrowRight');
    await sleep(60);
    const right = store.feedbackTwist === -2.4 && store.feedbackZoom === -0.025;
    press(pad, 'ArrowUp', { shiftKey: true });
    await sleep(60);
    check(
      'arrows nudge one step on their own axis (→ twist +0.1; shift+↑ zoom +0.010)',
      right && store.feedbackTwist === -2.4 && store.feedbackZoom === -0.015 && dotIs(-2.4, -0.015)
    );
    pad.blur();
    type('feedbackZoom', '0.2');
    await sleep(60);
    press(field('feedbackZoom'), 'Enter');
    await sleep(60);
    check('a typed zoom clamps to its own range (0.2 → 0.050); twist stays', store.feedbackZoom === 0.05 && store.feedbackTwist === -2.4 && field('feedbackZoom').value === '0.050');
    field('feedbackZoom').blur();
    await sleep(600); // let the clamp flash finish
    fire(padRow.querySelector('label'), 'dblclick');
    await sleep(90);
    check(
      'double-clicking the name puts BOTH back to 0, and the dot goes home to the cross',
      store.feedbackZoom === 0 && store.feedbackTwist === 0 && dotIs(0, 0)
    );

    const fb = row('feedbackVideo').querySelector('input');
    fb.checked = false;
    fb.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'feedback off: both pads hide, their holders and fields disabled, and the transform group stays for the mirrors — its caption over the mirrors row, not over nothing; the feedback switch’s tip says it folds the pads away',
      padRow.hidden && padRow.dataset.gate === 'feedback' && row('driftX').hidden &&
        slider('feedbackZoom').disabled && slider('feedbackTwist').disabled && field('feedbackZoom').disabled && field('feedbackTwist').disabled &&
        shown(group) && shown(group.querySelector('.group-head')) && shown(row('mirror')) && !row('mirror').hidden && !slider('mirror').disabled &&
        /transform pads/.test(byKey.feedbackVideo.tip)
    );
    fb.checked = true;
    fb.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'feedback on brings both pads back, live, above the mirrors',
      shown(group) && shown(group.querySelector('.group-head')) && shown(padRow) && shown(row('driftX')) &&
        !slider('feedbackZoom').disabled && !field('feedbackTwist').disabled
    );
  }

  // -- the colour column (round 10): the split's pad, then the levels --
  {
    const group = doc.querySelector('#controls .group[data-section="video"][data-group="colour"]');
    const padRow = row('splitX');
    const pad = padRow.querySelector('.pad');
    const dot = pad.querySelector('.pad-dot');
    const dx = byKey.splitX;
    const dy = byKey.splitY;
    const frac = (def, v) => (v - def.min) / (def.max - def.min);
    const dotIs = (x, y) => {
      const r = pad.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      const fx = (d.left + d.width / 2 - r.left - pad.clientLeft) / pad.clientWidth;
      const fy = 1 - (d.top + d.height / 2 - r.top - pad.clientTop) / pad.clientHeight;
      const tol = 1.5 / pad.clientWidth;
      return Math.abs(fx - frac(dx, x)) <= tol && Math.abs(fy - frac(dy, y)) <= tol;
    };
    const at = (fx, fy) => {
      const r = pad.getBoundingClientRect();
      return {
        clientX: r.left + pad.clientLeft + fx * pad.clientWidth,
        clientY: r.top + pad.clientTop + (1 - fy) * pad.clientHeight,
      };
    };
    check(
      'the colour group renders after transform and before the engine: its caption, then splitX and splitY as ONE pad row labelled split, then the three levels red · green · blue (round 11), and nothing else — no hue, no dial',
      !!group && group.previousElementSibling === doc.querySelector('#controls .group[data-section="video"][data-group="transform"]') &&
        group.nextElementSibling?.classList.contains('engine') && text(group.querySelector('.group-head')) === 'colour' &&
        [...group.querySelectorAll('.row')].length === 4 && group.querySelectorAll('.row')[0] === padRow &&
        [...group.querySelectorAll('.row')].slice(1).map((r) => r.dataset.key).join() === 'gainR,gainG,gainB' &&
        !group.querySelector('.dial') && !row('hueShift') && padRow === row('splitY') && padRow.classList.contains('pad-row') && padRow.dataset.pad === 'split' &&
        text(padRow.querySelector('label')) === 'split'
    );
    // ... and present() is no longer handed a hue: its signature runs
    // mirrors · angle · split · levels, and both jobs pass exactly that.
    {
      const src = async (p) => (await fetch(p, { cache: 'no-store' })).text();
      const pipe = await src('../../source/gl/pipeline.js');
      const jobs = [await src('../../source/content/video-job.js'), await src('../../source/content/image-job.js')];
      const out = await src('../../source/gl/shaders/output.js');
      const reg = await src('../../source/content/registry.js');
      const call = 'p.present(b, params.mirror ?? 0, params.mirrorAngle ?? 0, params.splitX ?? 0, params.splitY ?? 0, params.gainR ?? 1, params.gainG ?? 1, params.gainB ?? 1);';
      check(
        'the hue is gone from the output path: present(bundle, mirrors, mirrorDeg, splitX, splitY, gainR, gainG, gainB) with no hue argument and no hueMatrix, both jobs call it with the split straight after the mirror angle, the output program has no hue uniform, and the registry does not list hueShift',
        pipe.includes('present(bundle, mirrors = 0, mirrorDeg = 0, splitX = 0, splitY = 0, gainR = 1, gainG = 1, gainB = 1) {') &&
          !/hueMatrix|hueDeg|uHue/.test(pipe) && jobs.every((j) => j.includes(call) && !j.includes('hueShift')) &&
          !/uHue/.test(out) && !reg.includes('hueShift')
      );
    }
    check(
      'at rest the colour is untouched: the split’s dot on the cross at the pad’s centre, fields 0.000 and 0.000, nothing stored',
      !('splitX' in store) && !('splitY' in store) && dotIs(0, 0) &&
        win.getComputedStyle(pad).getPropertyValue('--zx').trim() === '50%' && win.getComputedStyle(pad).getPropertyValue('--zy').trim() === '50%' &&
        field('splitX').value === '0.000' && field('splitY').value === '0.000'
    );
    const r = pad.getBoundingClientRect();
    pointer(pad, 'pointerdown', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    pointer(pad, 'pointerup', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    await sleep(90);
    check(
      'a press at the split pad’s top-right corner stores splitX +0.05 and splitY +0.05 — the stored sense is the played sense, no mirrored view (red goes right and up) — and the dot and both fields follow',
      store.splitX === 0.05 && store.splitY === 0.05 && dotIs(0.05, 0.05) &&
        field('splitX').value === '0.050' && field('splitY').value === '0.050' && toView(dx, 0.05) === 0.05 && toView(dy, 0.05) === 0.05
    );
    pointer(pad, 'pointerdown', at(0.5, 0.5));
    await sleep(60);
    const atCross = store.splitX === 0 && store.splitY === 0;
    pointer(pad, 'pointermove', at(0.25, 0.75));
    await sleep(60);
    const dragged = store.splitX === -0.025 && store.splitY === 0.025 && dotIs(-0.025, 0.025);
    pointer(pad, 'pointerup', at(0.25, 0.75));
    check('a drag plays both axes (down at the cross = 0, 0; to the upper-left quarter = x −0.025, y +0.025)', atCross && dragged);
    pad.focus();
    press(pad, 'ArrowRight');
    await sleep(60);
    const right = store.splitX === -0.024 && store.splitY === 0.025;
    press(pad, 'ArrowDown', { shiftKey: true });
    await sleep(60);
    check('arrows nudge one step on their own axis (→ x +0.001; shift+↓ y −0.010)', right && store.splitX === -0.024 && store.splitY === 0.015 && dotIs(-0.024, 0.015));
    pad.blur();
    type('splitY', '-9');
    await sleep(60);
    press(field('splitY'), 'Enter');
    await sleep(60);
    check('a typed split clamps to its range (−9 → −0.050); x stays', store.splitY === -0.05 && store.splitX === -0.024 && field('splitY').value === '-0.050');
    field('splitY').blur();
    await sleep(600); // let the clamp flash finish
    const fb = row('feedbackVideo').querySelector('input');
    fb.checked = false;
    fb.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'with feedback off the colour column stays whole — it is not a feedback effect — its pad and levels live',
      shown(group) && shown(group.querySelector('.group-head')) && shown(padRow) && !padRow.hidden &&
        !('gate' in padRow.dataset) && !field('splitX').disabled &&
        ['gainR', 'gainG', 'gainB'].every((k) => shown(row(k)) && !('gate' in row(k).dataset) && !field(k).disabled)
    );
    fb.checked = true;
    fb.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    fire(padRow.querySelector('label'), 'dblclick');
    await sleep(90);
    check(
      'double-click puts the split (both axes) back to 0, the dot home on the cross',
      store.splitX === 0 && store.splitY === 0 && dotIs(0, 0)
    );

    // The levels (round 11): three plain sliders under
    // the split, 0–2 by 0.01, 1 at rest — each the red, green or blue that
    // reaches the screen.
    const LEVELS = [['gainR', 'red'], ['gainG', 'green'], ['gainB', 'blue']];
    check(
      'the levels are three plain slider rows labelled red, green and blue, 0–2 by 0.01, at 1 with nothing stored, in colour right under the split pad',
      LEVELS.every(([k, label]) => {
        const d = byKey[k];
        const r = row(k);
        const s = slider(k);
        return d && !d.type && !d.pad && !d.invert && d.min === 0 && d.max === 2 && d.step === 0.01 && d.group === 'colour' && d.section === 'video' &&
          DEFAULTS[k] === 1 && !(k in store) && text(r.querySelector('label')) === label && !r.classList.contains('pad-row') &&
          !!s && s.min === '0' && s.max === '2' && s.step === '0.01' && Number(s.value) === 1 && field(k).value === '1.00';
      }) && padRow.nextElementSibling === row('gainR') && row('gainR').nextElementSibling === row('gainG') && row('gainG').nextElementSibling === row('gainB')
    );
    const s = slider('gainR');
    s.value = '0.5';
    s.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    const slid = store.gainR === 0.5 && field('gainR').value === '0.50';
    type('gainG', '5');
    await sleep(60);
    press(field('gainG'), 'Enter');
    await sleep(60);
    const clamped = store.gainG === 2 && field('gainG').value === '2.00';
    field('gainG').blur();
    await sleep(600); // let the clamp flash finish
    type('gainB', '-1');
    field('gainB').blur();
    await sleep(90);
    check(
      'the red slider stores gainR (0.5), a typed green clamps to its range (5 → 2.00), a typed blue to the other end (−1 → 0.00)',
      slid && clamped && store.gainB === 0 && field('gainB').value === '0.00'
    );
    fire(row('gainG').querySelector('label'), 'dblclick');
    fire(row('gainB'), 'dblclick');
    await sleep(90);
    check(
      'double-click puts a level back to 1 (green and blue; red is left at 0.5 for the presets below)',
      store.gainG === 1 && store.gainB === 1 && field('gainG').value === '1.00' && Number(slider('gainB').value) === 1 && store.gainR === 0.5
    );
    // The thumbs (panel.css): each its own channel's colour, chosen by the
    // row's key, and only the fill — the size, border and focus are the
    // yellow thumb's.
    const thumbRules = [];
    for (const sheet of doc.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const rule of rules) if (rule.selectorText && /slider-thumb/.test(rule.selectorText) && /data-key="gain[RGB]"/.test(rule.selectorText)) thumbRules.push(rule);
    }
    const tint = (k) => thumbRules.find((rule) => rule.selectorText.includes(`data-key="${k}"`))?.style.backgroundColor;
    check(
      `the three level thumbs are tinted by key — red ${tint('gainR')}, green ${tint('gainG')}, blue ${tint('gainB')} — and those rules set the fill and nothing else`,
      tint('gainR') === 'rgb(224, 106, 106)' && tint('gainG') === 'rgb(106, 208, 122)' && tint('gainB') === 'rgb(106, 148, 224)' &&
        thumbRules.length === 3 && thumbRules.every((rule) => [...rule.style].every((p) => p.startsWith('background')))
    );
  }

  // -- sort by (round 8 part 2): the comparison key, a select; the Video
  // engine's first row since round 11, edges under it since 2026-12-12 --
  {
    const r = row('sortKey');
    const sel = r.querySelector('select');
    check(
      'the sort by row is a select heading the Video engine (right under its caption), edges the row under it, showing luma at rest — in the dropdown alone: the value cell beside it is blank',
      !!sel && r.previousElementSibling?.classList.contains('group-cap') && r.closest('.group')?.dataset.group === 'engine' &&
        r.closest('.group')?.dataset.section === 'video' && r.nextElementSibling === row('edgeGate') &&
        row('threshold').nextElementSibling === row('motionGate') &&
        [...sel.options].map((o) => o.value).join() === 'luma,hue,saturation,red,green,blue' &&
        sel.value === 'luma' && text(r.querySelector('.value')) === '' && r.classList.contains('select-row') && !('sortKey' in store)
    );
    sel.value = 'hue';
    sel.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check('choosing hue stores sortKey "hue"; the dropdown says so and the value cell stays blank', store.sortKey === 'hue' && sel.value === 'hue' && text(r.querySelector('.value')) === '');
    fire(r.querySelector('label'), 'dblclick');
    await sleep(60);
    check('double-clicking sort by puts luma back', store.sortKey === 'luma' && sel.value === 'luma');
    win.chrome.storage.local.set({ sortKey: 'saturation' });
    await sleep(60);
    check('a sortKey written elsewhere is followed (by the dropdown; the value cell stays blank)', sel.value === 'saturation' && text(r.querySelector('.value')) === '');
    // The dropdown is the row's only label for its choice (John, 2026-12-07),
    // so its longest word must show whole, here and on the blend.
    {
      const whole = (k) => {
        const s = row(k).querySelector('select');
        const probe = win.document.createElement('span');
        const cs = win.getComputedStyle(s);
        probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font}`;
        probe.textContent = [...s.options].map((o) => o.textContent).sort((a, b) => b.length - a.length)[0];
        win.document.body.appendChild(probe);
        const need = probe.getBoundingClientRect().width;
        probe.remove();
        const r0 = row(k).getBoundingClientRect();
        const rs = s.getBoundingClientRect();
        return { ok: rs.width >= need + 14 && rs.right <= r0.right + 0.5, need: Math.round(need), got: Math.round(rs.width) };
      };
      // (blend was the second select until 2026-12-12, when the feedback
      // column left the face; its row is hidden and measures nothing.)
      const a = whole('sortKey');
      check(
        `a select is wide enough for its longest word and stays inside its row (sort by ${a.got} px for ${a.need}), with nothing written beside it`,
        a.ok && text(row('feedbackBlend').querySelector('.value')) === '' && text(row('flowMode').querySelector('.value')) === ''
      );
    }
    // Leave hue for the presets below to capture.
    sel.value = 'hue';
    sel.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
  }

  // -- the ribbons · passes pad (round 11, later; John, 2026-12-07: "Can
  // you put ribbons and sort passes together on an XY pad?"): streak across
  // on a LOG axis (the engine rounds it to a power of two, so every
  // doubling gets the same travel; the middle is 16), passes up, linear.
  // The sort column's last row, in the two cells the two rows had. --
  {
    const padRow = row('streak');
    const pad = padRow.querySelector('.pad');
    const dot = pad.querySelector('.pad-dot');
    const st = byKey.streak;
    const ps = byKey.passes;
    const frac = (def, v) => (def.curve === 'log' ? logFrac(def, v) : (v - def.min) / (def.max - def.min));
    const dotIs = (ribbons, passes) => {
      const r = pad.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      const fx = (d.left + d.width / 2 - r.left - pad.clientLeft) / pad.clientWidth;
      const fy = 1 - (d.top + d.height / 2 - r.top - pad.clientTop) / pad.clientHeight;
      const tol = 1.5 / pad.clientWidth;
      return Math.abs(fx - frac(st, ribbons)) <= tol && Math.abs(fy - frac(ps, passes)) <= tol;
    };
    const at = (fx, fy) => {
      const r = pad.getBoundingClientRect();
      return {
        clientX: r.left + pad.clientLeft + fx * pad.clientWidth,
        clientY: r.top + pad.clientTop + (1 - fy) * pad.clientHeight,
      };
    };
    const tapAt = async (fx, fy) => {
      pointer(pad, 'pointerdown', at(fx, fy));
      pointer(pad, 'pointerup', at(fx, fy));
      await sleep(60);
    };
    const group = doc.querySelector('#controls .group[data-section="video"][data-group="sort"]');
    const caps = [...padRow.querySelectorAll('.pad-field')];
    const lab = padRow.querySelector('label');
    check(
      'streak and passes render as ONE row, labelled ribbons · passes, the sort column’s last, right under jitter (amount · follow motion · jitter · the pad; edges went to the engine 2026-12-12); a square pad, not a polar one, its fields captioned r above p and named ribbons and sort passes, the label uncut',
      padRow === row('passes') && padRow.classList.contains('pad-row') && padRow.dataset.pad === 'weave' &&
        padRow.dataset.keys === 'streak passes' && text(lab) === 'ribbons · passes' && padRow.closest('.group') === group &&
        [...group.querySelectorAll('.row')].map((r) => r.dataset.pad ?? r.dataset.key).join() === 'threshold,motionGate,temperature,weave' &&
        padRow.previousElementSibling === row('temperature') && padRow.nextElementSibling === null &&
        doc.querySelectorAll('.row[data-key="passes"]').length === 0 && doc.querySelectorAll('#controls .row[data-keys~="streak"]').length === 1 &&
        !pad.classList.contains('polar') && !pad.querySelector('.pad-spoke') &&
        caps.map((f) => `${f.dataset.axis}:${f.dataset.cap}`).join() === 'x:r,y:p' &&
        caps.map((f) => win.getComputedStyle(f, '::before').content).join() === '"r","p"' &&
        field('streak').getBoundingClientRect().bottom <= field('passes').getBoundingClientRect().top + 0.5 &&
        field('streak').getAttribute('aria-label') === 'ribbons' && field('passes').getAttribute('aria-label') === 'sort passes' &&
        field('streak').dataset.tip === st.tip && field('passes').dataset.tip === ps.tip && pad.dataset.tip === PADS.weave.tip &&
        slider('streak').dataset.for === 'streak' && slider('passes').dataset.for === 'passes' &&
        lab.scrollWidth <= lab.clientWidth + 1
    );
    // The typed-values checks above left ribbons 128 and passes 21.
    const carried = store.streak === 128 && store.passes === 21 && dotIs(128, 21);
    await sleep(600); // let any flash finish
    fire(lab, 'dblclick');
    await sleep(90);
    {
      const v = win.getComputedStyle(pad, '::before');
      const h = win.getComputedStyle(pad, '::after');
      check(
        'double-clicking the name puts BOTH back to the marked preset — John’s rest, ribbons 256 and passes 64 — and the dot goes to the top-right corner, half off it like any pad at its extremes; the fields read 256 and 64, the row flashes, and the cross is the bottom-left corner (1 and 0)',
        carried && store.streak === 256 && store.passes === 64 && dotIs(256, 64) && padRow.classList.contains('flash') &&
          field('streak').value === '256' && field('passes').value === '64' &&
          (() => {
            const r = pad.getBoundingClientRect();
            const d = dot.getBoundingClientRect();
            return Math.abs(d.left + d.width / 2 - (r.left + pad.clientLeft + pad.clientWidth)) <= 1.5 &&
              Math.abs(d.top + d.height / 2 - (r.top + pad.clientTop)) <= 1.5;
          })() &&
          win.getComputedStyle(pad).getPropertyValue('--zx').trim() === '0%' && win.getComputedStyle(pad).getPropertyValue('--zy').trim() === '100%' &&
          parseFloat(v.left) === 0 && Math.abs(parseFloat(h.top) - (pad.clientHeight - 1)) < 0.5
      );
    }
    await tapAt(0.5, 0.5);
    const centre = store.streak === 16 && store.passes === 32 && dotIs(16, 32) && field('streak').value === '16' && field('passes').value === '32';
    await tapAt(0.25, 0.25);
    const quarter = store.streak === 4 && store.passes === 16 && dotIs(4, 16);
    const r = pad.getBoundingClientRect();
    pointer(pad, 'pointerdown', { clientX: r.left + 0.5, clientY: r.bottom - 0.5 });
    pointer(pad, 'pointerup', { clientX: r.left + 0.5, clientY: r.bottom - 0.5 });
    await sleep(60);
    const floor = store.streak === 1 && store.passes === 0 && dotIs(1, 0);
    pointer(pad, 'pointerdown', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    await sleep(60);
    const corner = store.streak === 256 && store.passes === 64;
    pointer(pad, 'pointermove', at(0.75, 0.5));
    await sleep(60);
    pointer(pad, 'pointerup', at(0.75, 0.5));
    check(
      `right is longer ribbons on a log axis and up is more passes on a linear one: the centre stores ribbons 16 (√256, not the linear 128) and passes 32; a quarter in from the bottom left is 4 and 16; the bottom-left corner 1 and 0 (no sort); the top-right 256 and 64; a drag to three quarters across is 64 (${store.streak}, ${store.passes})`,
      centre && quarter && floor && corner && store.streak === 64 && store.passes === 32 && dotIs(64, 32)
    );
    // The dot by ratio: each doubling an eighth of the way across.
    {
      const dotFx = () => {
        const rr = pad.getBoundingClientRect();
        const d = dot.getBoundingClientRect();
        return (d.left + d.width / 2 - rr.left - pad.clientLeft) / pad.clientWidth;
      };
      const tol = 1.5 / pad.clientWidth;
      const xs = [];
      for (const v of [1, 2, 16, 128, 256]) {
        win.chrome.storage.local.set({ streak: v });
        await sleep(40);
        xs.push(dotFx());
      }
      check(
        `the dot sits by ratio: ribbons 1 at the left edge, 2 an eighth across, 16 in the middle, 128 seven eighths, 256 at the right edge (${xs.map((x) => x.toFixed(3)).join(', ')})`,
        [0, 1 / 8, 0.5, 7 / 8, 1].every((f, i) => Math.abs(xs[i] - f) <= tol)
      );
    }
    // Arrows: the log axis moves 1% of the travel (shift 10%) or one grid
    // step, whichever moves, so on the integer grid every press changes the
    // stored value; passes steps one (shift ten). Read off the holders,
    // which are synchronous.
    {
      const hx = slider('streak');
      const hy = slider('passes');
      const walk = (hold, key, lo, hi, shiftKey) => {
        let presses = 0;
        let ok = true;
        const upKey = key === 'ArrowRight' || key === 'ArrowUp';
        for (let i = 0; i < 400; i++) {
          const before = Number(hold.value);
          if ((upKey && before >= hi) || (!upKey && before <= lo)) break;
          press(pad, key, { shiftKey });
          const after = Number(hold.value);
          presses++;
          if (!(upKey ? after > before : after < before) || after < lo || after > hi || !Number.isInteger(after)) ok = false;
        }
        return { presses, ok, end: Number(hold.value) };
      };
      win.chrome.storage.local.set({ streak: 1, passes: 0 });
      await sleep(60);
      pad.focus();
      press(pad, 'ArrowRight');
      const firstRight = Number(hx.value);
      press(pad, 'ArrowLeft');
      const backLeft = Number(hx.value);
      press(pad, 'ArrowLeft');
      const stayLeft = Number(hx.value);
      press(pad, 'ArrowDown');
      const stayDown = Number(hy.value);
      const right1 = walk(hx, 'ArrowRight', 1, 256, false);
      press(pad, 'ArrowRight');
      const stayRight = Number(hx.value);
      press(pad, 'ArrowLeft');
      const nearTop = Number(hx.value);
      press(pad, 'ArrowRight');
      const left1 = walk(hx, 'ArrowLeft', 1, 256, false);
      const right10 = walk(hx, 'ArrowRight', 1, 256, true);
      const left10 = walk(hx, 'ArrowLeft', 1, 256, true);
      const up1 = walk(hy, 'ArrowUp', 0, 64, false);
      press(pad, 'ArrowUp');
      const stayUp = Number(hy.value);
      const down10 = walk(hy, 'ArrowDown', 0, 64, true);
      await sleep(60);
      pad.blur();
      check(
        `every arrow press moves and none leaves the ranges: → from ribbons 1 steps one grid step to ${firstRight} (1% of travel would snap back), ← there is 1 and ← again stays 1; → walks 1 to 256 in ${right1.presses} presses and stays at 256, ← from 256 lands on ${nearTop} (1% of travel), ← walks back in ${left1.presses}; shift walks it in ${right10.presses} and ${left10.presses}; passes ↑ walks 0 to 64 in ${up1.presses} and stays, shift+↓ back in ${down10.presses}, ↓ at 0 stays 0; every value an integer`,
        firstRight === 2 && backLeft === 1 && stayLeft === 1 && stayDown === 0 &&
          right1.ok && right1.end === 256 && right1.presses >= 60 && right1.presses <= 75 && stayRight === 256 && nearTop === 242 &&
          left1.ok && left1.end === 1 && left1.presses >= 60 && left1.presses <= 75 &&
          right10.ok && right10.end === 256 && right10.presses >= 8 && right10.presses <= 12 &&
          left10.ok && left10.end === 1 && left10.presses >= 8 && left10.presses <= 12 &&
          up1.ok && up1.end === 64 && up1.presses === 64 && stayUp === 64 && down10.ok && down10.end === 0 && down10.presses === 7 &&
          store.streak === 1 && store.passes === 0
      );
    }
    // The typed fields are plain integers that clamp and snap.
    type('streak', '999');
    press(field('streak'), 'Enter');
    await sleep(60);
    const hi = store.streak === 256 && field('streak').value === '256';
    type('streak', '0');
    press(field('streak'), 'Enter');
    await sleep(60);
    const lo = store.streak === 1 && field('streak').value === '1';
    type('streak', '37.6');
    press(field('streak'), 'Enter');
    await sleep(60);
    const snapped = store.streak === 38 && field('streak').value === '38' && dotIs(38, 0);
    field('streak').blur();
    type('passes', '99');
    press(field('passes'), 'Enter');
    await sleep(60);
    const phi = store.passes === 64 && field('passes').value === '64';
    type('passes', '-3');
    press(field('passes'), 'Enter');
    await sleep(60);
    const plo = store.passes === 0 && field('passes').value === '0';
    field('passes').blur();
    check(
      'typed values are plain integers: ribbons 999 → 256, 0 → 1, 37.6 → 38 (the dot by ratio); passes 99 → 64, −3 → 0; each stored under its own key',
      hi && lo && snapped && phi && plo
    );
    // Gating: both keys answer to the mediums, as the rest of the sort does.
    chip('video').querySelector('.chip-toggle').click();
    await sleep(60);
    const stills = !padRow.hidden && !('gate' in padRow.dataset) && !slider('streak').disabled && !slider('passes').disabled &&
      !field('streak').disabled && !field('passes').disabled;
    chip('images').querySelector('.chip-toggle').click();
    await sleep(60);
    const gone = padRow.hidden && padRow.dataset.gate === 'video or images' && slider('streak').disabled && slider('passes').disabled &&
      field('streak').disabled && field('passes').disabled;
    chip('images').querySelector('.chip-toggle').click();
    chip('video').querySelector('.chip-toggle').click();
    await sleep(60);
    check(
      'the pad answers to the mediums alone: video off with images on it stays, live (stills take it); both off it hides whole, gated "video or images", both holders and fields disabled; both back on it returns, live',
      stills && gone && !padRow.hidden && !('gate' in padRow.dataset) && !slider('streak').disabled && !field('passes').disabled &&
        store.video === true && store.images === true
    );
    // Leave ribbons 64 (passes back at rest) for the presets below to capture.
    await sleep(600);
    fire(pad, 'dblclick');
    await sleep(60);
    const padReset = store.streak === 256 && store.passes === 64 && padRow.classList.contains('flash');
    type('streak', '64');
    press(field('streak'), 'Enter');
    field('streak').blur();
    await sleep(60);
    check('double-clicking the pad puts both back too (256, 64)', padReset && store.streak === 64);
  }

  // -- the aim pad (round 11): direction · curl on one POLAR surface. The
  // dot's bearing from the centre is `angle`, clockwise from up; its
  // distance from the centre is `flowAmount`, so the centre is curl 0 and
  // the rim curl 1 (John, 2026-12-12: "radius=0 should be curl = 0 ;
  // radius=max should be curl = max"; until then the distance was
  // 1 − curl). (The direction was a dial from round 8 part 2.) --
  {
    const padRow = row('angle');
    const pad = padRow.querySelector('.pad');
    const dot = pad.querySelector('.pad-dot');
    const spoke = pad.querySelector('.pad-spoke');
    // The pad's centre and radius, inside the border, where the dot travels.
    const geo = () => {
      const r = pad.getBoundingClientRect();
      return {
        cx: r.left + pad.clientLeft + pad.clientWidth / 2,
        cy: r.top + pad.clientTop + pad.clientHeight / 2,
        R: pad.clientWidth / 2,
      };
    };
    // Where the dot's centre sits, in radii from the pad's centre: x to the
    // right, y UP (so the top of the rim is (0, 1)).
    const dotAt = () => {
      const { cx, cy, R } = geo();
      const d = dot.getBoundingClientRect();
      return { x: (d.left + d.width / 2 - cx) / R, y: (cy - (d.top + d.height / 2)) / R };
    };
    const dotIs = (x, y) => {
      const p = dotAt();
      const tol = 1.5 / geo().R; // within a pixel and a half
      return Math.abs(p.x - x) <= tol && Math.abs(p.y - y) <= tol;
    };
    // A point in radii from the centre, y up, as pointer coordinates.
    const at = (x, y) => {
      const { cx, cy, R } = geo();
      return { clientX: cx + x * R, clientY: cy - y * R };
    };
    const tap = async (x, y) => {
      pointer(pad, 'pointerdown', at(x, y));
      pointer(pad, 'pointerup', at(x, y));
      await sleep(60);
    };
    const needle = () => spoke.style.transform;
    const pairRows = doc.querySelectorAll('#controls .row[data-key="angle"], #controls .row[data-key="flowAmount"], #controls .row[data-keys~="flowAmount"]');
    const holders = [...pad.querySelectorAll('input[type=range]')];
    const caps = [...padRow.querySelectorAll('.pad-field')];
    check(
      'angle and flowAmount render as ONE row, labelled direction · curl, heading the flow group with the scale · speed pad (flow scale and flow speed, one row) and then flow mode under it; no dial is left in the flow column',
      pairRows.length === 1 && padRow === row('flowAmount') && padRow.classList.contains('pad-row') && padRow.dataset.pad === 'aim' &&
        padRow.dataset.keys === 'angle flowAmount' && text(padRow.querySelector('label')) === 'direction · curl' &&
        padRow.previousElementSibling === null && padRow.closest('.group')?.dataset.group === 'flow' &&
        padRow.nextElementSibling === row('flowScale') && row('flowScale') === row('flowSpeed') && row('flowScale').dataset.pad === 'swirl' &&
        row('flowSpeed').nextElementSibling === row('flowMode') && row('flowMode').nextElementSibling === null &&
        !padRow.classList.contains('knob-row') && !padRow.closest('.group').querySelector('.dial') && padRow.children.length === 3
    );
    check(
      'its knob cell is a focusable polar surface — a dot, a needle, and the two keys’ state in hidden ranges — and two typed fields stand direction (°) above curl (c), each named for its key',
      pad.classList.contains('polar') && pad.getAttribute('role') === 'group' && pad.tabIndex === 0 && shown(pad) && !!dot && !!spoke &&
        holders.map((h) => h.dataset.for).join() === 'angle,flowAmount' && holders.every((h) => !shown(h)) &&
        slider('angle') === holders[0] && slider('flowAmount') === holders[1] &&
        caps.map((f) => `${f.dataset.axis}:${f.dataset.cap}`).join() === 'x:°,y:c' &&
        caps.map((f) => win.getComputedStyle(f, '::before').content).join() === '"°","c"' &&
        field('angle').getBoundingClientRect().bottom <= field('flowAmount').getBoundingClientRect().top + 0.5 &&
        field('angle').getAttribute('aria-label') === 'direction' && field('flowAmount').getAttribute('aria-label') === 'curl' &&
        field('angle').dataset.param === 'angle' && field('flowAmount').dataset.param === 'flowAmount' &&
        padRow.lastElementChild.classList.contains('pad-fields') && /turn it/.test(pad.dataset.hint) && /out and in/.test(pad.dataset.hint)
    );
    {
      const pr = pad.getBoundingClientRect();
      const rr = padRow.getBoundingClientRect();
      const cs = win.getComputedStyle(pad);
      const tick = win.getComputedStyle(pad, '::before');
      const mark = win.getComputedStyle(pad, '::after');
      const inRow = [...padRow.querySelectorAll('*')]
        .filter((el) => el.getClientRects().length)
        .every((el) => {
          const r = el.getBoundingClientRect();
          return r.left >= rr.left - 0.5 && r.right <= rr.right + 0.5;
        });
      check(
        `in the column it has the other pads’ footprint, ~72 px, and it is ROUND (${Math.round(pr.width)} × ${Math.round(pr.height)} px, corner radius ${cs.borderTopLeftRadius}); a tick stands at the top of the rim (0°) and a small round mark at the centre; everything in its row stays inside it`,
        Math.abs(pr.width - 72) < 1 && Math.abs(pr.height - 72) < 1 && cs.borderTopLeftRadius === '50%' && cs.borderBottomRightRadius === '50%' &&
          Math.abs(pr.width - row('driftX').querySelector('.pad').getBoundingClientRect().width) < 0.5 &&
          tick.content !== 'none' && parseFloat(tick.top) === 0 && parseFloat(tick.height) > 4 && parseFloat(tick.height) < pad.clientHeight / 4 &&
          Math.abs(parseFloat(tick.left) - pad.clientWidth / 2) < 1 &&
          mark.content !== 'none' && Math.abs(parseFloat(mark.top) - pad.clientHeight / 2) < 1 && Math.abs(parseFloat(mark.left) - pad.clientWidth / 2) < 1 &&
          mark.borderTopLeftRadius === '50%' && parseFloat(mark.width) <= 6 &&
          win.getComputedStyle(pad).getPropertyValue('--zx') === '' && inRow &&
          doc.documentElement.scrollWidth <= win.innerWidth && $('#scroll').scrollWidth <= $('#scroll').clientWidth
      );
    }
    check(
      'at rest (0°, curl 0.5) the dot sits halfway up from the centre to the rim, straight above it, on a needle that points up; the fields read 0 and 0.50 and nothing is stored',
      !('angle' in store) && !('flowAmount' in store) && field('angle').value === '0' && field('flowAmount').value === '0.50' &&
        dotIs(0, 0.5) && needle() === 'rotate(0deg)'
    );

    // -- values → the dot: bearing clockwise from up, distance curl --
    const shows = async (angle, curl, x, y) => {
      win.chrome.storage.local.set({ angle, flowAmount: curl });
      await sleep(60);
      return dotIs(x, y) && field('angle').value === String(angle) && field('flowAmount').value === curl.toFixed(2) && needle() === `rotate(${angle}deg)`;
    };
    {
      const right = await shows(90, 1, 1, 0);
      const down = await shows(180, 0.5, 0, -0.5);
      const left = await shows(270, 0.75, -0.75, 0);
      const diag = await shows(45, 0.8, 0.8 * Math.SQRT1_2, 0.8 * Math.SQRT1_2);
      const centre = await shows(135, 0, 0, 0);
      check(
        'values written elsewhere move the dot, the needle and both fields: 90° curl 1 is the rim’s right edge, 180° curl 0.5 halfway down, 270° curl 0.75 three quarters out to the left, 45° curl 0.8 up and to the right — and at curl 0 the dot is on the centre while the needle still shows 135°',
        right && down && left && diag && centre
      );
    }

    // -- the pointer → the values --
    await tap(1, 0);
    const pRight = store.angle === 90 && store.flowAmount === 1 && dotIs(1, 0) && field('angle').value === '90' && field('flowAmount').value === '1.00';
    await tap(0, -0.5);
    const pDown = store.angle === 180 && store.flowAmount === 0.5 && dotIs(0, -0.5);
    await tap(-0.6, 0.6);
    const pUpLeft = store.angle === 315 && store.flowAmount === 0.85 && needle() === 'rotate(315deg)';
    await tap(0, 1);
    const pTop = store.angle === 0 && store.flowAmount === 1;
    check(
      `a press sets both: the right of the rim is 90° curl 1, halfway down is 180° curl 0.5, up-left at 0.85 of the radius is 315° curl 0.85, the top of the rim 0° curl 1 (${store.angle}, ${store.flowAmount})`,
      pRight && pDown && pUpLeft && pTop
    );
    await tap(1.5, 1.5);
    const outDiag = store.angle === 45 && store.flowAmount === 1 && dotIs(Math.SQRT1_2, Math.SQRT1_2);
    await tap(-3, 0);
    check(
      `outside the rim the radius stops at the rim (curl 1, all current) and the direction still follows the pointer: far up-right is 45°, far left 270°, the dot on the rim (${store.angle}, ${store.flowAmount})`,
      outDiag && store.angle === 270 && store.flowAmount === 1 && dotIs(-1, 0)
    );
    // The dead centre: inside 4% of the radius (and never less than a pixel
    // and a half: the strip's smaller pad is checked in tier 3) the pointer
    // cannot say which way it points, so the direction stays and curl is 0
    // (it was 1 until the radius turned outward, 2026-12-12).
    await tap(-0.6, 0.6); // 315°
    await tap(0, 0);
    const dead0 = store.angle === 315 && store.flowAmount === 0 && dotIs(0, 0) && needle() === 'rotate(315deg)';
    await tap(0.02, 0);
    const deadRight = store.angle === 315 && store.flowAmount === 0;
    await tap(0, -0.03);
    const deadDown = store.angle === 315 && store.flowAmount === 0;
    await tap(0.1, 0);
    check(
      `at the dead centre the direction is kept and there is no curl: a press on the centre, 2% to its right or 3% below it leaves 315° and sets curl 0; 10% to the right is outside it — 90°, curl 0.1 (${store.angle}, ${store.flowAmount})`,
      dead0 && deadRight && deadDown && store.angle === 90 && store.flowAmount === 0.1
    );
    pointer(pad, 'pointerdown', at(0, 0.5));
    await sleep(60);
    const d0 = store.angle === 0 && store.flowAmount === 0.5;
    pointer(pad, 'pointermove', at(0, 0.02));
    await sleep(60);
    const d1 = store.angle === 0 && store.flowAmount === 0;
    pointer(pad, 'pointermove', at(0, -0.02));
    await sleep(60);
    const d2 = store.angle === 0 && store.flowAmount === 0;
    pointer(pad, 'pointermove', at(0, -0.5));
    await sleep(60);
    const d3 = store.angle === 180 && store.flowAmount === 0.5 && dotIs(0, -0.5);
    pointer(pad, 'pointerup', at(0, -0.5));
    pointer(pad, 'pointermove', at(1, 0));
    await sleep(60);
    check(
      'a drag follows the pointer and the direction does not flicker through the middle: down from halfway up (0°, 0.5), across the centre (still 0°, curl 0 on both sides of it), out below (180°, 0.5) — and it stops at release',
      d0 && d1 && d2 && d3 && store.angle === 180 && store.flowAmount === 0.5
    );

    // -- the arrows follow the surface: ←/→ turn, ↑ out, ↓ in (and since
    // the radius reads outward, 2026-12-12, out is more curl: ↑ raises it,
    // as on a Cartesian pad) --
    press(type('angle', '359'), 'Enter');
    press(type('flowAmount', '0.5'), 'Enter');
    await sleep(60);
    pad.focus();
    press(pad, 'ArrowRight');
    await sleep(60);
    const kWrapUp = store.angle === 0 && store.flowAmount === 0.5;
    press(pad, 'ArrowLeft');
    await sleep(60);
    const kWrapDown = store.angle === 359;
    press(pad, 'ArrowRight', { shiftKey: true });
    await sleep(60);
    const kShift = store.angle === 9;
    const before = dotAt();
    press(pad, 'ArrowUp');
    await sleep(60);
    const kOut = store.flowAmount === 0.51 && store.angle === 9 && Math.hypot(dotAt().x, dotAt().y) > Math.hypot(before.x, before.y);
    const mid = dotAt();
    press(pad, 'ArrowDown', { shiftKey: true });
    await sleep(60);
    const kIn = store.flowAmount === 0.41 && store.angle === 9 && Math.hypot(dotAt().x, dotAt().y) < Math.hypot(mid.x, mid.y);
    check(
      `on the focused pad ←/→ turn the direction one degree and wrap (359 → 0 → 359; shift+→ from 359 is 9) and leave curl alone; ↑ moves the dot OUTWARD and RAISES curl, 0.50 → 0.51, and shift+↓ brings it in ten steps, 0.41 (${store.angle}, ${store.flowAmount})`,
      kWrapUp && kWrapDown && kShift && kOut && kIn
    );
    press(type('flowAmount', '1'), 'Enter');
    await sleep(60);
    pad.focus();
    press(pad, 'ArrowUp');
    await sleep(60);
    const stopRim = store.flowAmount === 1;
    press(type('flowAmount', '0'), 'Enter');
    await sleep(60);
    pad.focus();
    press(pad, 'ArrowDown');
    await sleep(60);
    check('the arrows stop at the rim and at the centre: ↑ at curl 1 (the rim) stays 1, ↓ at curl 0 (the centre) stays 0', stopRim && store.flowAmount === 0);
    pad.blur();

    // -- the typed fields: the angle wraps, curl clamps --
    await sleep(600); // let earlier flashes finish
    press(type('angle', '450'), 'Enter');
    await sleep(60);
    check(
      `a typed 450 wraps to 90 rather than clamping, the row flashes, and the needle follows (${store.angle})`,
      store.angle === 90 && field('angle').value === '90' && padRow.classList.contains('flash') && needle() === 'rotate(90deg)'
    );
    press(type('angle', '-30'), 'Enter');
    await sleep(60);
    const neg = store.angle === 330 && field('angle').value === '330';
    press(type('angle', '359'), 'ArrowUp');
    await sleep(60);
    check(`a typed −30 wraps to 330, and the typed field’s ↑ wraps too: 359 → 0 (${store.angle})`, neg && store.angle === 0 && field('angle').value === '0');
    field('angle').blur();
    press(type('flowAmount', '9'), 'Enter');
    await sleep(60);
    const clampHi = store.flowAmount === 1 && field('flowAmount').value === '1.00' && dotIs(0, 1);
    press(type('flowAmount', '0.25'), 'Enter');
    await sleep(60);
    check(
      'a typed curl clamps (9 → 1.00, the dot on the rim, straight up) and a typed 0.25 puts the dot a quarter of the way out; the direction stays',
      clampHi && store.flowAmount === 0.25 && store.angle === 0 && dotIs(0, 0.25)
    );
    field('flowAmount').blur();

    // -- double-click: both keys back to the marked preset --
    press(type('angle', '200'), 'Enter');
    await sleep(600);
    fire(padRow.querySelector('label'), 'dblclick');
    await sleep(90);
    const byName = store.angle === DEFAULTS.angle && store.flowAmount === DEFAULTS.flowAmount && dotIs(0, 0.5) && padRow.classList.contains('flash');
    press(type('angle', '200'), 'Enter');
    press(type('flowAmount', '0.9'), 'Enter');
    field('flowAmount').blur();
    await sleep(60);
    fire(field('angle'), 'dblclick');
    await sleep(60);
    const fieldKept = store.angle === 200 && store.flowAmount === 0.9;
    fire(pad, 'dblclick');
    await sleep(90);
    check(
      'double-clicking the name, or the pad, puts BOTH back (0°, curl 0.5) and the dot goes home; double-clicking a field keeps its text selectable (no reset)',
      byName && fieldKept && store.angle === 0 && store.flowAmount === 0.5 && dotIs(0, 0.5) && field('angle').value === '0'
    );

    // -- the centre is curl 0 (the rim until 2026-12-12): the flow's size
    // and pace wait for curl, as ever --
    const gated = (k) => row(k).hidden && row(k).dataset.gate === 'flow' && slider(k).disabled;
    const live = (k) => !row(k).hidden && !('gate' in row(k).dataset) && !slider(k).disabled;
    await tap(0, 0); // the dead centre: the bearing stays 0° (the double-click put it there)
    // Flow mode ends the column (round 11, later still: John, "And move
    // 'flow mode' below 'flow speed'"), ungated, so it stays at the centre
    // whatever the direction: shown, live, and — with scale and speed
    // hidden — the row right under the pad; inside, the row under flow
    // speed. The pad heads the column, so nothing above it moves.
    const modeLive = () => shown(row('flowMode')) && !row('flowMode').hidden && !('gate' in row('flowMode').dataset) && !row('flowMode').querySelector('select').disabled;
    const shownAfter = (el) => {
      let n = el.nextElementSibling;
      while (n && n.hidden) n = n.nextElementSibling;
      return n;
    };
    const padTop0 = padRow.getBoundingClientRect().top;
    const centreUp = store.flowAmount === 0 && store.angle === 0 && gated('flowScale') && gated('flowSpeed') && modeLive() && shown(padRow) &&
      dotIs(0, 0) && shownAfter(padRow) === row('flowMode') && row('flowMode').getBoundingClientRect().top >= padRow.getBoundingClientRect().bottom - 1 &&
      Math.abs(padRow.getBoundingClientRect().top - padTop0) < 0.5;
    await tap(1, 0); // turn to 90° (at the rim, curl 1), then back to the centre, keeping 90°
    const rimAllCurrent = store.flowAmount === 1 && store.angle === 90 && live('flowScale') && live('flowSpeed');
    await tap(0, 0);
    const centreRight = store.flowAmount === 0 && store.angle === 90 && gated('flowScale') && gated('flowSpeed') && modeLive() &&
      shownAfter(padRow) === row('flowMode');
    await tap(0.5, 0);
    const inside = store.flowAmount === 0.5 && live('flowScale') && live('flowSpeed') && shown(row('flowScale')) && shown(row('flowSpeed')) &&
      padRow.nextElementSibling === row('flowScale') && modeLive() && shownAfter(row('flowSpeed')) === row('flowMode') &&
      row('flowMode').getBoundingClientRect().top >= row('flowSpeed').getBoundingClientRect().bottom - 1 &&
      Math.abs(padRow.getBoundingClientRect().top - padTop0) < 0.5;
    check(
      'brought to the centre (curl 0) the scale · speed pad (flow scale and flow speed) hides right under the pad, gated "flow", and the pad stays put; flow mode, live and ungated at 0° and turned alike (90°, kept through the centre), is then the row right under the pad; at the rim (curl 1) and halfway out, the scale · speed pad is live between them and flow mode sits under it, the pad still where it was',
      centreUp && rimAllCurrent && centreRight && inside
    );

    // Leave 135° and the resting curl for the presets below to capture.
    fire(padRow.querySelector('label'), 'dblclick');
    press(type('angle', '135'), 'Enter');
    field('angle').blur();
    await sleep(60);
  }

  // -- the scale · speed pad (round 11, later still; John, 2026-12-07, after
  // the ribbons · passes pad: "Might as well continue the theme and combine
  // flow scale and flow speed into an XY pad"): flowScale across on a LOG
  // axis (John plays it low; the middle is √12 ≈ 3.46, on the grid 3.5),
  // flowSpeed up, linear. Under the aim pad and above flow mode, in the two
  // cells the rows had; gated on curl as the rows were. --
  {
    const padRow = row('flowScale');
    const pad = padRow.querySelector('.pad');
    const dot = pad.querySelector('.pad-dot');
    const sc = byKey.flowScale;
    const sp = byKey.flowSpeed;
    const aimRow = row('angle');
    const modeRow = row('flowMode');
    const frac = (def, v) => (def.curve === 'log' ? logFrac(def, v) : (v - def.min) / (def.max - def.min));
    const dotF = () => {
      const r = pad.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      return {
        fx: (d.left + d.width / 2 - r.left - pad.clientLeft) / pad.clientWidth,
        fy: 1 - (d.top + d.height / 2 - r.top - pad.clientTop) / pad.clientHeight,
      };
    };
    const dotIs = (scale, speed) => {
      const { fx, fy } = dotF();
      const tol = 1.5 / pad.clientWidth;
      return Math.abs(fx - frac(sc, scale)) <= tol && Math.abs(fy - frac(sp, speed)) <= tol;
    };
    const at = (fx, fy) => {
      const r = pad.getBoundingClientRect();
      return {
        clientX: r.left + pad.clientLeft + fx * pad.clientWidth,
        clientY: r.top + pad.clientTop + (1 - fy) * pad.clientHeight,
      };
    };
    const tapAt = async (fx, fy) => {
      pointer(pad, 'pointerdown', at(fx, fy));
      pointer(pad, 'pointerup', at(fx, fy));
      await sleep(60);
    };
    const group = doc.querySelector('#controls .group[data-section="video"][data-group="flow"]');
    const caps = [...padRow.querySelectorAll('.pad-field')];
    const lab = padRow.querySelector('label');
    check(
      'flowScale and flowSpeed render as ONE row, labelled scale · speed, in the flow column between the direction · curl pad and flow mode (the pad · the pad · flow mode); a square pad, not a polar one, its fields captioned sc above sp and named flow scale and flow speed, each carrying its own def’s tip, the label uncut',
      padRow === row('flowSpeed') && padRow.classList.contains('pad-row') && padRow.dataset.pad === 'swirl' &&
        padRow.dataset.keys === 'flowScale flowSpeed' && text(lab) === 'scale · speed' && padRow.closest('.group') === group &&
        [...group.querySelectorAll('.row')].map((r) => r.dataset.pad ?? r.dataset.key).join() === 'aim,swirl,flowMode' &&
        padRow.previousElementSibling === aimRow && padRow.nextElementSibling === modeRow &&
        doc.querySelectorAll('.row[data-key="flowSpeed"]').length === 0 && doc.querySelectorAll('#controls .row[data-keys~="flowScale"]').length === 1 &&
        !pad.classList.contains('polar') && !pad.querySelector('.pad-spoke') &&
        caps.map((f) => `${f.dataset.axis}:${f.dataset.cap}`).join() === 'x:sc,y:sp' &&
        caps.map((f) => win.getComputedStyle(f, '::before').content).join() === '"sc","sp"' &&
        field('flowScale').getBoundingClientRect().bottom <= field('flowSpeed').getBoundingClientRect().top + 0.5 &&
        field('flowScale').getAttribute('aria-label') === 'flow scale' && field('flowSpeed').getAttribute('aria-label') === 'flow speed' &&
        field('flowScale').dataset.tip === sc.tip && field('flowSpeed').dataset.tip === sp.tip && pad.dataset.tip === PADS.swirl.tip &&
        slider('flowScale').dataset.for === 'flowScale' && slider('flowSpeed').dataset.for === 'flowSpeed' &&
        lab.scrollWidth <= lab.clientWidth + 1
    );
    {
      // John's rest (the typed checks above put both back to it).
      const v = win.getComputedStyle(pad, '::before');
      const h = win.getComputedStyle(pad, '::after');
      const { fx, fy } = dotF();
      check(
        `at John’s rest (flow scale 2.5, flow speed 0.045) the dot sits in the lower left — ${fx.toFixed(3)} across by ratio (a linear axis would put it at 0.136), ${fy.toFixed(3)} up — the fields read 2.5 and 0.045, and the cross is the bottom-left corner (scale 1, speed 0)`,
        store.flowScale === 2.5 && store.flowSpeed === 0.045 && dotIs(2.5, 0.045) && fx < 0.5 && fy < 0.5 &&
          Math.abs(fx - Math.log(2.5) / Math.log(12)) <= 1.5 / pad.clientWidth &&
          field('flowScale').value === '2.5' && field('flowSpeed').value === '0.045' &&
          win.getComputedStyle(pad).getPropertyValue('--zx').trim() === '0%' && win.getComputedStyle(pad).getPropertyValue('--zy').trim() === '100%' &&
          parseFloat(v.left) === 0 && Math.abs(parseFloat(h.top) - (pad.clientHeight - 1)) < 0.5
      );
    }
    await tapAt(0.5, 0.5);
    const centre = store.flowScale === 3.5 && store.flowSpeed === 0.1 && dotIs(3.5, 0.1) && field('flowScale').value === '3.5' && field('flowSpeed').value === '0.100';
    const r = pad.getBoundingClientRect();
    pointer(pad, 'pointerdown', { clientX: r.left + 0.5, clientY: r.bottom - 0.5 });
    pointer(pad, 'pointerup', { clientX: r.left + 0.5, clientY: r.bottom - 0.5 });
    await sleep(60);
    const floor = store.flowScale === 1 && store.flowSpeed === 0 && dotIs(1, 0);
    pointer(pad, 'pointerdown', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    await sleep(60);
    const corner = store.flowScale === 12 && store.flowSpeed === 0.2;
    pointer(pad, 'pointermove', at(0.25, 0.75));
    await sleep(60);
    pointer(pad, 'pointerup', at(0.25, 0.75));
    await sleep(60);
    // A quarter across by ratio is 12^¼ ≈ 1.86, on the grid 2; three quarters up 0.15.
    check(
      `right is a tighter current on a log axis and up a faster one on a linear axis: the centre stores flow scale 3.5 (√12 ≈ 3.46 on the 0.5 grid, not the linear 6.5) and flow speed 0.1; the bottom-left corner 1 and 0 (frozen); the top-right 12 and 0.2; a drag to a quarter across, three quarters up is 2 and 0.15 (${store.flowScale}, ${store.flowSpeed})`,
      centre && floor && corner && store.flowScale === 2 && store.flowSpeed === 0.15 && dotIs(2, 0.15)
    );
    {
      const tol = 1.5 / pad.clientWidth;
      const xs = [];
      for (const v of [1, 2, 3.5, 6, 12]) {
        win.chrome.storage.local.set({ flowScale: v });
        await sleep(40);
        xs.push(dotF().fx);
      }
      check(
        `the dot sits by ratio: flow scale 1 at the left edge, 2 at ${frac(sc, 2).toFixed(3)}, 3.5 at ${frac(sc, 3.5).toFixed(3)}, 6 at ${frac(sc, 6).toFixed(3)}, 12 at the right edge (${xs.map((x) => x.toFixed(3)).join(', ')})`,
        [1, 2, 3.5, 6, 12].every((v, i) => Math.abs(xs[i] - frac(sc, v)) <= tol)
      );
    }
    // Arrows: the log axis moves 1% of the travel (shift 10%) or one grid
    // step, whichever moves. On the 0.5 grid from 1 to 12, 1% of the travel
    // (a ratio of 12^0.01 ≈ 1.025) never reaches the next half until the top
    // and then rounds to exactly one step, so every plain press is one grid
    // step: 22 presses end to end. Shift is 10% (a ratio of about 1.28),
    // several steps at a time. Speed steps 0.005 (shift 0.05).
    {
      const hx = slider('flowScale');
      const hy = slider('flowSpeed');
      const onGrid = (v, step) => Math.abs(v / step - Math.round(v / step)) < 1e-9;
      const walk = (hold, key, lo, hi, step, shiftKey) => {
        let presses = 0;
        let ok = true;
        const upKey = key === 'ArrowRight' || key === 'ArrowUp';
        for (let i = 0; i < 400; i++) {
          const before = Number(hold.value);
          if ((upKey && before >= hi) || (!upKey && before <= lo)) break;
          press(pad, key, { shiftKey });
          const after = Number(hold.value);
          presses++;
          if (!(upKey ? after > before : after < before) || after < lo || after > hi || !onGrid(after, step)) ok = false;
        }
        return { presses, ok, end: Number(hold.value) };
      };
      win.chrome.storage.local.set({ flowScale: 1, flowSpeed: 0 });
      await sleep(60);
      pad.focus();
      press(pad, 'ArrowRight');
      const firstRight = Number(hx.value);
      press(pad, 'ArrowLeft');
      const backLeft = Number(hx.value);
      press(pad, 'ArrowLeft');
      const stayLeft = Number(hx.value);
      press(pad, 'ArrowDown');
      const stayDown = Number(hy.value);
      const right1 = walk(hx, 'ArrowRight', 1, 12, 0.5, false);
      press(pad, 'ArrowRight');
      const stayRight = Number(hx.value);
      press(pad, 'ArrowLeft');
      const nearTop = Number(hx.value);
      press(pad, 'ArrowRight');
      const left1 = walk(hx, 'ArrowLeft', 1, 12, 0.5, false);
      const right10 = walk(hx, 'ArrowRight', 1, 12, 0.5, true);
      const left10 = walk(hx, 'ArrowLeft', 1, 12, 0.5, true);
      const up1 = walk(hy, 'ArrowUp', 0, 0.2, 0.005, false);
      press(pad, 'ArrowUp');
      const stayUp = Number(hy.value);
      const down10 = walk(hy, 'ArrowDown', 0, 0.2, 0.005, true);
      press(pad, 'ArrowDown');
      const stayFloor = Number(hy.value);
      await sleep(60);
      pad.blur();
      check(
        `every arrow press moves and none leaves the ranges: → from flow scale 1 steps to ${firstRight}, ← there is 1 and ← again stays 1; → walks 1 to 12 in ${right1.presses} presses and stays at 12, ← from 12 lands on ${nearTop}, ← walks back in ${left1.presses}; shift walks it in ${right10.presses} and ${left10.presses}; speed ↑ walks 0 to 0.2 in ${up1.presses} and stays, shift+↓ back in ${down10.presses}, ↓ at 0 stays 0; every value on its grid`,
        firstRight === 1.5 && backLeft === 1 && stayLeft === 1 && stayDown === 0 &&
          right1.ok && right1.end === 12 && right1.presses === 22 && stayRight === 12 && nearTop === 11.5 &&
          left1.ok && left1.end === 1 && left1.presses === 22 &&
          right10.ok && right10.end === 12 && right10.presses >= 8 && right10.presses <= 12 &&
          left10.ok && left10.end === 1 && left10.presses >= 8 && left10.presses <= 12 &&
          up1.ok && up1.end === 0.2 && up1.presses === 40 && stayUp === 0.2 &&
          down10.ok && down10.end === 0 && down10.presses === 4 && stayFloor === 0 &&
          store.flowScale === 1 && store.flowSpeed === 0
      );
    }
    // The typed fields: plain numbers that clamp and snap to their grids.
    press(type('flowScale', '99'), 'Enter');
    await sleep(60);
    const hi = store.flowScale === 12 && field('flowScale').value === '12.0';
    press(type('flowScale', '0'), 'Enter');
    await sleep(60);
    const lo = store.flowScale === 1 && field('flowScale').value === '1.0';
    press(type('flowScale', '3.3'), 'Enter');
    await sleep(60);
    const snapped = store.flowScale === 3.5 && field('flowScale').value === '3.5' && dotIs(3.5, 0);
    field('flowScale').blur();
    press(type('flowSpeed', '1'), 'Enter');
    await sleep(60);
    const shi = store.flowSpeed === 0.2 && field('flowSpeed').value === '0.200';
    press(type('flowSpeed', '-1'), 'Enter');
    await sleep(60);
    const slo = store.flowSpeed === 0 && field('flowSpeed').value === '0.000';
    press(type('flowSpeed', '0.0437'), 'Enter');
    await sleep(60);
    const ssnap = store.flowSpeed === 0.045 && field('flowSpeed').value === '0.045' && dotIs(3.5, 0.045);
    field('flowSpeed').blur();
    check(
      'typed values clamp and snap: flow scale 99 → 12.0, 0 → 1.0, 3.3 → 3.5 (the dot by ratio); flow speed 1 → 0.200, −1 → 0.000, 0.0437 → 0.045; each stored under its own key',
      hi && lo && snapped && shi && slo && ssnap
    );
    // Double-click the name: both back to the marked preset, John's rest.
    await sleep(600);
    fire(lab, 'dblclick');
    await sleep(90);
    const byName = store.flowScale === 2.5 && store.flowSpeed === 0.045 && dotIs(2.5, 0.045) && padRow.classList.contains('flash') &&
      field('flowScale').value === '2.5' && field('flowSpeed').value === '0.045';
    await tapAt(0.9, 0.9);
    await sleep(600);
    fire(pad, 'dblclick');
    await sleep(90);
    check(
      'double-clicking the name, or the pad, puts BOTH back (2.5, 0.045) and the dot goes home to the lower left; the row flashes',
      byName && store.flowScale === 2.5 && store.flowSpeed === 0.045 && dotIs(2.5, 0.045) && padRow.classList.contains('flash')
    );
    // Gating: curl, as the rows were. At curl 0 the pad hides whole and flow
    // mode rises to sit right under the direction · curl pad, which does not
    // move; above 0 the pad comes back between them.
    const aimTop = aimRow.getBoundingClientRect().top;
    const shownAfter = (el) => {
      let n = el.nextElementSibling;
      while (n && n.hidden) n = n.nextElementSibling;
      return n;
    };
    press(type('flowAmount', '0'), 'Enter');
    field('flowAmount').blur();
    await sleep(60);
    const rim = store.flowAmount === 0 && padRow.hidden && !shown(padRow) && padRow.dataset.gate === 'flow' &&
      slider('flowScale').disabled && slider('flowSpeed').disabled && field('flowScale').disabled && field('flowSpeed').disabled &&
      shownAfter(aimRow) === modeRow && shown(modeRow) && !modeRow.hidden &&
      modeRow.getBoundingClientRect().top >= aimRow.getBoundingClientRect().bottom - 1 &&
      Math.abs(aimRow.getBoundingClientRect().top - aimTop) < 0.5 && shown(aimRow) && !aimRow.hidden;
    press(type('flowAmount', '0.3'), 'Enter');
    field('flowAmount').blur();
    await sleep(60);
    const back = store.flowAmount === 0.3 && !padRow.hidden && shown(padRow) && !('gate' in padRow.dataset) &&
      !slider('flowScale').disabled && !slider('flowSpeed').disabled && !field('flowScale').disabled && !field('flowSpeed').disabled &&
      shownAfter(aimRow) === padRow && shownAfter(padRow) === modeRow &&
      padRow.getBoundingClientRect().top >= aimRow.getBoundingClientRect().bottom - 1 &&
      modeRow.getBoundingClientRect().top >= padRow.getBoundingClientRect().bottom - 1 &&
      Math.abs(aimRow.getBoundingClientRect().top - aimTop) < 0.5 && dotIs(2.5, 0.045);
    check(
      'at curl 0 the scale · speed pad hides whole, gated "flow", both holders and fields disabled, and flow mode is the row right under the direction · curl pad; curl back above 0 and it returns between them, live, the dot where it was; the direction · curl pad never moves',
      rim && back
    );
    // And it answers to the mediums: both off, it hides whole.
    chip('video').querySelector('.chip-toggle').click();
    chip('images').querySelector('.chip-toggle').click();
    await sleep(60);
    const gone = padRow.hidden && padRow.dataset.gate === 'video or images' && slider('flowScale').disabled && slider('flowSpeed').disabled &&
      field('flowScale').disabled && field('flowSpeed').disabled;
    chip('images').querySelector('.chip-toggle').click();
    chip('video').querySelector('.chip-toggle').click();
    await sleep(60);
    check(
      'with both mediums off the scale · speed pad hides whole, gated "video or images", both holders and fields disabled; both back on it returns, live',
      gone && !padRow.hidden && !('gate' in padRow.dataset) && !slider('flowScale').disabled && !field('flowSpeed').disabled &&
        store.video === true && store.images === true
    );
    // Leave flow scale 6 and flow speed 0.1, and curl back at its rest, for
    // the presets below to capture.
    press(type('flowAmount', '0.5'), 'Enter');
    field('flowAmount').blur();
    press(type('flowScale', '6'), 'Enter');
    field('flowScale').blur();
    press(type('flowSpeed', '0.1'), 'Enter');
    field('flowSpeed').blur();
    await sleep(60);
  }

  // -- the dry · wash pad (round 11): audioDirect × audioFbReturn, an
  // ordinary pad whose ranges start at 0, so its origin is the bottom-left
  // corner — the body alone. Mix stays a slider above it. --
  {
    const padRow = row('audioDirect');
    const pad = padRow.querySelector('.pad');
    const dot = pad.querySelector('.pad-dot');
    const dotAt = () => {
      const r = pad.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      return {
        fx: (d.left + d.width / 2 - r.left - pad.clientLeft) / pad.clientWidth,
        fy: 1 - (d.top + d.height / 2 - r.top - pad.clientTop) / pad.clientHeight,
      };
    };
    // Both ranges are 0–1, so the value IS the fraction: x from the left, y
    // from the bottom.
    const dotIs = (dry, wash) => {
      const { fx, fy } = dotAt();
      const tol = 1.5 / pad.clientWidth;
      return Math.abs(fx - dry) <= tol && Math.abs(fy - wash) <= tol;
    };
    const at = (fx, fy) => {
      const r = pad.getBoundingClientRect();
      return {
        clientX: r.left + pad.clientLeft + fx * pad.clientWidth,
        clientY: r.top + pad.clientTop + (1 - fy) * pad.clientHeight,
      };
    };
    const caps = [...padRow.querySelectorAll('.pad-field')];
    check(
      'audioDirect and audioFbReturn render as ONE row, labelled dry · wash, right under the mix slider and above the wobble pad; a square pad, not a polar one, its fields captioned d above w and named dry and level',
      padRow === row('audioFbReturn') && padRow.classList.contains('pad-row') && padRow.dataset.pad === 'voice' &&
        padRow.dataset.keys === 'audioDirect audioFbReturn' && text(padRow.querySelector('label')) === 'dry · wash' &&
        padRow.previousElementSibling === row('audioMix') && padRow.nextElementSibling === row('audioFbWobble') &&
        !pad.classList.contains('polar') && !pad.querySelector('.pad-spoke') && win.getComputedStyle(pad).borderTopLeftRadius !== '50%' &&
        Math.abs(pad.getBoundingClientRect().width - 72) < 1 && Math.abs(pad.getBoundingClientRect().height - 72) < 1 &&
        caps.map((f) => `${f.dataset.axis}:${f.dataset.cap}`).join() === 'x:d,y:w' &&
        caps.map((f) => win.getComputedStyle(f, '::before').content).join() === '"d","w"' &&
        field('audioDirect').getBoundingClientRect().bottom <= field('audioFbReturn').getBoundingClientRect().top + 0.5 &&
        field('audioDirect').getAttribute('aria-label') === 'dry' && field('audioFbReturn').getAttribute('aria-label') === 'level'
    );
    {
      const v = win.getComputedStyle(pad, '::before');
      const h = win.getComputedStyle(pad, '::after');
      check(
        'at rest (dry 0, level 0.75) the dot sits on the left edge three quarters of the way up, and the cross is the bottom-left corner — zero on both axes — its two lines lying along the left and bottom edges, inside the pad; nothing stored',
        !('audioDirect' in store) && !('audioFbReturn' in store) && dotIs(0, 0.75) &&
          field('audioDirect').value === '0.00' && field('audioFbReturn').value === '0.75' &&
          win.getComputedStyle(pad).getPropertyValue('--zx').trim() === '0%' && win.getComputedStyle(pad).getPropertyValue('--zy').trim() === '100%' &&
          parseFloat(v.left) === 0 && Math.abs(parseFloat(h.top) - (pad.clientHeight - 1)) < 0.5
      );
    }
    const r = pad.getBoundingClientRect();
    pointer(pad, 'pointerdown', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    pointer(pad, 'pointerup', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    await sleep(90);
    const topRight = store.audioDirect === 1 && store.audioFbReturn === 1 && dotIs(1, 1) &&
      field('audioDirect').value === '1.00' && field('audioFbReturn').value === '1.00';
    pointer(pad, 'pointerdown', { clientX: r.left + 0.5, clientY: r.bottom - 0.5 });
    pointer(pad, 'pointerup', { clientX: r.left + 0.5, clientY: r.bottom - 0.5 });
    await sleep(90);
    check(
      'right is more of the source and up is the wash louder, neither played mirrored: the top-right corner stores audioDirect 1 and audioFbReturn 1, the bottom-left corner 0 and 0 (the body alone); the dot and both fields follow, and mix is not touched',
      topRight && store.audioDirect === 0 && store.audioFbReturn === 0 && dotIs(0, 0) && !('audioMix' in store) &&
        toView(byKey.audioDirect, 0.3) === 0.3 && toView(byKey.audioFbReturn, 0.3) === 0.3
    );
    pointer(pad, 'pointerdown', at(0.5, 0.5));
    await sleep(60);
    const mid = store.audioDirect === 0.5 && store.audioFbReturn === 0.5;
    pointer(pad, 'pointermove', at(0.75, 0.25));
    await sleep(60);
    const dragged = store.audioDirect === 0.75 && store.audioFbReturn === 0.25 && dotIs(0.75, 0.25);
    pointer(pad, 'pointerup', at(0.75, 0.25));
    pointer(pad, 'pointermove', at(0.1, 0.9));
    await sleep(60);
    check(
      'a drag plays both at once (the middle = 0.5, 0.5; right and down = dry 0.75, wash 0.25) and stops at release',
      mid && dragged && store.audioDirect === 0.75 && store.audioFbReturn === 0.25
    );
    pad.focus();
    press(pad, 'ArrowRight');
    await sleep(60);
    const right = store.audioDirect === 0.76 && store.audioFbReturn === 0.25;
    press(pad, 'ArrowUp', { shiftKey: true });
    await sleep(60);
    pad.blur();
    check('arrows nudge one step on their own axis (→ dry +0.01; shift+↑ wash +0.10)', right && store.audioDirect === 0.76 && store.audioFbReturn === 0.35 && dotIs(0.76, 0.35));
    type('audioDirect', '9');
    await sleep(60);
    press(field('audioDirect'), 'Enter');
    await sleep(60);
    check('a typed dry clamps to its range (9 → 1.00); the wash stays', store.audioDirect === 1 && store.audioFbReturn === 0.35 && field('audioDirect').value === '1.00' && dotIs(1, 0.35));
    field('audioDirect').blur();

    // -- the smear's switch gates the wash and not dry: the pad stays, and
    // plays dry alone --
    const smear = row('audioFeedback').querySelector('input');
    const setSmear = async (on) => {
      smear.checked = on;
      smear.dispatchEvent(new win.Event('input', { bubbles: true }));
      await sleep(60);
    };
    await setSmear(false);
    const washCell = field('audioFbReturn').closest('.pad-field');
    const stays = shown(padRow) && !padRow.hidden && !('gate' in padRow.dataset) && shown(pad) &&
      !slider('audioDirect').disabled && !field('audioDirect').disabled && shown(field('audioDirect'));
    const folded = slider('audioFbReturn').disabled && field('audioFbReturn').disabled && washCell.hidden && washCell.dataset.gate === 'smear' &&
      !shown(field('audioFbReturn')) && pad.dataset.locked === 'y' && win.getComputedStyle(pad).cursor === 'ew-resize';
    const floor = dotIs(1, 0) && store.audioFbReturn === 0.35;
    check(
      'smear off: the pad stays, because dry still works — its row shown and ungated, dry’s holder and field live — while the wash axis folds away: its field hidden (gated "smear", not greyed), its holder disabled, the pad marked locked on y; the dot rests on the floor (no wash is heard) and the stored level is untouched',
      stays && folded && floor
    );
    pointer(pad, 'pointerdown', at(0.25, 0.9));
    pointer(pad, 'pointerup', at(0.25, 0.9));
    await sleep(60);
    const dryOnly = store.audioDirect === 0.25 && store.audioFbReturn === 0.35 && dotIs(0.25, 0);
    pad.focus();
    press(pad, 'ArrowUp', { shiftKey: true });
    press(pad, 'ArrowRight');
    await sleep(60);
    pad.blur();
    const keysDry = store.audioDirect === 0.26 && store.audioFbReturn === 0.35;
    fire(pad, 'dblclick');
    await sleep(90);
    check(
      'smear off: a press high on the pad moves dry only (0.25) and writes no level; ↑ does nothing while → still nudges dry; a double-click puts dry back and leaves the level it cannot show alone',
      dryOnly && keysDry && store.audioDirect === DEFAULTS.audioDirect && store.audioFbReturn === 0.35
    );
    await setSmear(true);
    check(
      'smear on: the wash axis returns — its field shown and live at the stored 0.35, the dot back up at that level, the lock gone',
      !washCell.hidden && !('gate' in washCell.dataset) && shown(field('audioFbReturn')) && !field('audioFbReturn').disabled && !slider('audioFbReturn').disabled &&
        field('audioFbReturn').value === '0.35' && dotIs(0, 0.35) && !('locked' in pad.dataset) && win.getComputedStyle(pad).cursor === 'crosshair'
    );
    await sleep(600); // let any flash finish
    fire(padRow.querySelector('label'), 'dblclick');
    await sleep(90);
    check(
      'double-clicking the name puts BOTH back to the marked preset (dry 0, level 0.75), the dot home on the left edge, and the row flashes',
      store.audioDirect === DEFAULTS.audioDirect && store.audioFbReturn === DEFAULTS.audioFbReturn && dotIs(0, 0.75) && padRow.classList.contains('flash')
    );
  }

  // -- the wobble pad (round 11): the tape warble's rate × depth —
  // audioFbWobbleRate (new, 0.1–8 Hz) across on a LOG axis (its def's
  // `curve: 'log'`: the middle is √0.8 ≈ 0.89 Hz), audioFbWobble up,
  // linear. --
  {
    const padRow = row('audioFbWobbleRate');
    const pad = padRow.querySelector('.pad');
    const dot = pad.querySelector('.pad-dot');
    const rt = byKey.audioFbWobbleRate;
    const dp = byKey.audioFbWobble;
    const frac = (def, v) => (def.curve === 'log' ? logFrac(def, v) : (v - def.min) / (def.max - def.min));
    const dotIs = (rate, depth) => {
      const r = pad.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      const fx = (d.left + d.width / 2 - r.left - pad.clientLeft) / pad.clientWidth;
      const fy = 1 - (d.top + d.height / 2 - r.top - pad.clientTop) / pad.clientHeight;
      const tol = 1.5 / pad.clientWidth;
      return Math.abs(fx - frac(rt, rate)) <= tol && Math.abs(fy - frac(dp, depth)) <= tol;
    };
    const at = (fx, fy) => {
      const r = pad.getBoundingClientRect();
      return {
        clientX: r.left + pad.clientLeft + fx * pad.clientWidth,
        clientY: r.top + pad.clientTop + (1 - fy) * pad.clientHeight,
      };
    };
    const caps = [...padRow.querySelectorAll('.pad-field')];
    check(
      'audioFbWobbleRate and audioFbWobble render as ONE row, labelled wobble, the last of Audio’s handles (the engine follows); its fields captioned r above d and named wobble rate and wobble',
      padRow === row('audioFbWobble') && padRow.classList.contains('pad-row') && padRow.dataset.pad === 'warble' &&
        padRow.dataset.keys === 'audioFbWobbleRate audioFbWobble' && text(padRow.querySelector('label')) === 'wobble' &&
        padRow.previousElementSibling === row('audioDirect') && padRow.nextElementSibling?.dataset.group === 'engine' &&
        !pad.classList.contains('polar') &&
        caps.map((f) => `${f.dataset.axis}:${f.dataset.cap}`).join() === 'x:r,y:d' &&
        field('audioFbWobbleRate').getBoundingClientRect().bottom <= field('audioFbWobble').getBoundingClientRect().top + 0.5 &&
        field('audioFbWobbleRate').getAttribute('aria-label') === 'wobble rate' && field('audioFbWobble').getAttribute('aria-label') === 'wobble' &&
        slider('audioFbWobbleRate').dataset.for === 'audioFbWobbleRate' && field('audioFbWobbleRate').dataset.param === 'audioFbWobbleRate'
    );
    check(
      'at rest the wobble is slow and slight: rate 0.1 on the left edge, depth 0.010 a hair above the floor, the origin in the bottom-left corner; nothing stored',
      !('audioFbWobbleRate' in store) && !('audioFbWobble' in store) && dotIs(0.1, 0.01) &&
        field('audioFbWobbleRate').value === '0.10' && field('audioFbWobble').value === '0.010' &&
        win.getComputedStyle(pad).getPropertyValue('--zx').trim() === '0%' && win.getComputedStyle(pad).getPropertyValue('--zy').trim() === '100%'
    );
    const r = pad.getBoundingClientRect();
    pointer(pad, 'pointerdown', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    pointer(pad, 'pointerup', { clientX: r.right - 0.5, clientY: r.top + 0.5 });
    await sleep(90);
    const topRight = store.audioFbWobbleRate === 8 && store.audioFbWobble === 0.4 && dotIs(8, 0.4) &&
      field('audioFbWobbleRate').value === '8.00' && field('audioFbWobble').value === '0.400';
    pointer(pad, 'pointerdown', at(0.5, 0.5));
    await sleep(60);
    const middle = store.audioFbWobbleRate === 0.89 && store.audioFbWobble === 0.2 && dotIs(0.89, 0.2) &&
      field('audioFbWobbleRate').value === '0.89';
    pointer(pad, 'pointermove', at(0.25, 0.5));
    await sleep(60);
    const quarter = store.audioFbWobbleRate === 0.3 && store.audioFbWobble === 0.2 && dotIs(0.3, 0.2);
    pointer(pad, 'pointermove', at(0, 0));
    await sleep(60);
    pointer(pad, 'pointerup', at(0, 0));
    check(
      `right is faster on a log axis and up is deeper on a linear one: the top-right corner stores rate 8 and depth 0.4; the middle of the pad is rate 0.89 (√0.8 on its 0.01 grid, not the linear 4.05) and depth 0.2; a quarter across is 0.30 (0.1 · 80^¼); dragged to the bottom-left corner it is the slowest, 0.1, and steady, 0 (${store.audioFbWobbleRate}, ${store.audioFbWobble})`,
      topRight && middle && quarter && store.audioFbWobbleRate === 0.1 && store.audioFbWobble === 0 && dotIs(0.1, 0)
    );
    // The dot lands where the log axis puts known values: 0.1 on the left
    // edge, √0.8 Hz in the middle, 8 on the right edge.
    {
      const dotFx = () => {
        const r = pad.getBoundingClientRect();
        const d = dot.getBoundingClientRect();
        return (d.left + d.width / 2 - r.left - pad.clientLeft) / pad.clientWidth;
      };
      const tol = 1.5 / pad.clientWidth;
      const xs = [];
      for (const v of [0.1, Math.sqrt(0.8), 8]) {
        win.chrome.storage.local.set({ audioFbWobbleRate: v });
        await sleep(40);
        xs.push(dotFx());
      }
      win.chrome.storage.local.set({ audioFbWobbleRate: 0.1 });
      await sleep(40);
      check(
        `the dot sits by ratio: rate 0.1 at the left edge, √0.8 ≈ 0.89 Hz at the middle, 8 at the right edge (${xs.map((x) => x.toFixed(3)).join(', ')})`,
        Math.abs(xs[0]) <= tol && Math.abs(xs[1] - 0.5) <= tol && Math.abs(xs[2] - 1) <= tol
      );
    }
    pad.focus();
    press(pad, 'ArrowRight');
    await sleep(60);
    const right = store.audioFbWobbleRate === 0.11 && store.audioFbWobble === 0;
    press(pad, 'ArrowUp');
    await sleep(60);
    const upOne = store.audioFbWobble === 0.005 && store.audioFbWobbleRate === 0.11;
    press(pad, 'ArrowUp', { shiftKey: true });
    await sleep(60);
    const up = store.audioFbWobble === 0.055 && store.audioFbWobbleRate === 0.11;
    press(pad, 'ArrowLeft', { shiftKey: true });
    await sleep(60);
    const floor = store.audioFbWobbleRate === 0.1;
    press(pad, 'ArrowLeft');
    await sleep(60);
    check(
      'arrows on the log axis move by travel: → from the floor steps one grid step (1% of travel would snap back to 0.10) to 0.11; ↑ and shift+↑ still step the depth by 0.005 and 0.050; shift+← from 0.11 stops at the floor, 0.1, and ← there stays, never under it',
      right && upOne && up && floor && store.audioFbWobbleRate === 0.1 && dotIs(0.1, 0.055)
    );
    // Every press moves, the whole way across and back, and never leaves
    // the range (read off the holder, which is synchronous).
    {
      const hold = slider('audioFbWobbleRate');
      const walk = (key, shiftKey) => {
        let presses = 0;
        let ok = true;
        for (let i = 0; i < 400; i++) {
          const before = Number(hold.value);
          if ((key === 'ArrowRight' && before >= 8) || (key === 'ArrowLeft' && before <= 0.1)) break;
          press(pad, key, { shiftKey });
          const after = Number(hold.value);
          presses++;
          if (!(key === 'ArrowRight' ? after > before : after < before) || after < 0.1 || after > 8) ok = false;
        }
        return { presses, ok, end: Number(hold.value) };
      };
      const up1 = walk('ArrowRight', false);
      const nearTop = (() => {
        press(pad, 'ArrowLeft');
        return Number(hold.value);
      })();
      const down1 = walk('ArrowLeft', false);
      const up10 = walk('ArrowRight', true);
      const down10 = walk('ArrowLeft', true);
      await sleep(60);
      pad.blur();
      check(
        `every arrow press moves the rate and none leaves 0.1–8: → walks the floor to 8 in ${up1.presses} presses, ← from 8 lands on ${nearTop} (1% of travel), ← walks back to 0.1 in ${down1.presses}; shift walks it in ${up10.presses} and ${down10.presses}`,
        up1.ok && up1.end === 8 && nearTop === 7.66 && down1.ok && down1.end === 0.1 &&
          up10.ok && up10.end === 8 && down10.ok && down10.end === 0.1 &&
          up1.presses >= 90 && up1.presses <= 110 && up10.presses >= 9 && up10.presses <= 12 &&
          store.audioFbWobbleRate === 0.1
      );
    }
    type('audioFbWobbleRate', '99');
    await sleep(60);
    press(field('audioFbWobbleRate'), 'Enter');
    await sleep(60);
    const hi = store.audioFbWobbleRate === 8 && field('audioFbWobbleRate').value === '8.00';
    type('audioFbWobbleRate', '2.5');
    await sleep(60);
    press(field('audioFbWobbleRate'), 'Enter');
    await sleep(60);
    const plain = store.audioFbWobbleRate === 2.5 && field('audioFbWobbleRate').value === '2.50' && dotIs(2.5, 0.055);
    type('audioFbWobbleRate', '0');
    await sleep(60);
    press(field('audioFbWobbleRate'), 'Enter');
    await sleep(60);
    check(
      'a typed rate is plain Hz (2.5 stores 2.5, shows 2.50, the dot by ratio) and clamps to 0.1–8 (99 → 8.00, 0 → 0.10), stored as audioFbWobbleRate; the depth stays',
      hi && plain && store.audioFbWobbleRate === 0.1 && field('audioFbWobbleRate').value === '0.10' && store.audioFbWobble === 0.055
    );
    field('audioFbWobbleRate').blur();
    win.chrome.storage.local.set({ audioFbWobbleRate: 4, audioFbWobble: 0.3 });
    await sleep(60);
    check('a wobble written elsewhere (the other window) moves the dot and both fields', dotIs(4, 0.3) && field('audioFbWobbleRate').value === '4.00' && field('audioFbWobble').value === '0.300');

    const smear = row('audioFeedback').querySelector('input');
    smear.checked = false;
    smear.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    const gone = !shown(padRow) && padRow.hidden && padRow.dataset.gate === 'smear' &&
      slider('audioFbWobbleRate').disabled && slider('audioFbWobble').disabled && field('audioFbWobbleRate').disabled && field('audioFbWobble').disabled;
    smear.checked = true;
    smear.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'smear off hides the wobble pad whole — both its keys are the smear’s, the new rate gated exactly as the depth is — and smear on brings it back, live, both fields shown',
      gone && shown(padRow) && !padRow.hidden && !('gate' in padRow.dataset) && !slider('audioFbWobbleRate').disabled && !field('audioFbWobble').disabled &&
        shown(field('audioFbWobbleRate')) && shown(field('audioFbWobble'))
    );
    await sleep(600); // let any flash finish
    fire(padRow.querySelector('label'), 'dblclick');
    await sleep(90);
    check(
      'double-clicking the name puts BOTH back to the marked preset (rate 0.1, depth 0.01), the dot home by the corner',
      store.audioFbWobbleRate === DEFAULTS.audioFbWobbleRate && store.audioFbWobble === DEFAULTS.audioFbWobble && dotIs(0.1, 0.01) && padRow.classList.contains('flash')
    );
  }

  // -- presets --
  const btnDefault = $('#preset-default');
  const slot = (x) => $(`#presets .slot[data-slot="${x}"]`);
  const btnSave = $('#preset-save');
  const btnCancel = $('#preset-cancel');
  const btnUndo = $('#preset-undo');

  type('threshold', '0.42');
  type('passes', '30');
  field('passes').blur();
  await sleep(90);

  check('every slot starts empty and looks it', PRESET_SLOTS.every((x) => slot(x).classList.contains('empty')));
  slot('A').click();
  await sleep(60);
  check(
    'clicking an empty slot does nothing but say so',
    store.threshold === 0.58 && text(slot('A')) === 'empty' && btnUndo.hidden
  );
  await sleep(900);

  btnSave.click();
  await sleep(30);
  check(
    'save… puts the row in a visible save mode (empty slots read "save → A")',
    $('#presets').classList.contains('saving') &&
      text(slot('A')) === 'save → A' &&
      text(slot('C')) === 'save → C' &&
      !btnCancel.hidden &&
      btnSave.hidden
  );
  press(doc.body, 'Escape');
  await sleep(30);
  check(
    'Escape cancels save mode, and the save button flashes "cancelled"',
    !$('#presets').classList.contains('saving') && text(slot('A')) === 'A' && !btnSave.hidden && text(btnSave) === 'cancelled'
  );
  await sleep(950);
  check('the "cancelled" flash clears itself', text(btnSave) === 'save…');

  btnSave.click();
  await sleep(30);
  pointer($('#controls'), 'pointerdown');
  await sleep(30);
  check(
    'a click elsewhere cancels save mode, also flashing "cancelled"',
    !$('#presets').classList.contains('saving') && text(btnSave) === 'cancelled'
  );
  await sleep(950);

  btnSave.click();
  await sleep(30);
  btnCancel.click();
  await sleep(30);
  check('Cancel cancels save mode, and nothing was written', !$('#presets').classList.contains('saving') && !store.presets);

  btnSave.click();
  await sleep(30);
  slot('A').click();
  await sleep(60);
  check(
    'save mode then a slot writes presets.A with every parameter but the A/B (both keys of the ribbons · passes and scale · speed pads among them; drift in the stored sense: the pad left view x −0.0025, so driftX +0.0025, not the view)',
    !!store.presets?.A &&
      store.presets.A.threshold === 0.58 &&
      store.presets.A.passes === 30 &&
      store.presets.A.streak === 64 &&
      store.presets.A.flowScale === 6 &&
      store.presets.A.flowSpeed === 0.1 &&
      !('enabled' in store.presets.A) &&
      !('keyframe' in store.presets.A) &&
      store.presets.A.driftX === 0.0025 &&
      store.presets.A.driftY === 0.0025 &&
      store.presets.A.sortKey === 'hue' &&
      store.presets.A.angle === 135 &&
      Object.keys(store.presets.A).length === DEFS.length - PRESET_EXCLUDED.length &&
      store.presets.B === null
  );
  check(
    'presets capture the three levels (red left at 0.5 above; green and blue at 1)',
    store.presets.A.gainR === 0.5 && store.presets.A.gainG === 1 && store.presets.A.gainB === 1
  );
  check(
    'a preset stores threshold in the stored sense, never an amount key',
    !('amount' in store.presets.A) && store.presets.A.threshold === fromView(byKey.threshold, Number(slider('threshold').value))
  );
  check(
    'the slot flashes "saved to A" and the row is back in load mode',
    text(slot('A')) === 'saved to A' && !$('#presets').classList.contains('saving') && !btnSave.hidden
  );
  check(
    'saving marks the slot as the base (and saving to an empty slot offers no undo)',
    store.presetBase === 'A' && slot('A').classList.contains('base') && !btnDefault.classList.contains('base') && btnUndo.hidden
  );
  await sleep(900);
  check('a saved slot no longer looks empty', !slot('A').classList.contains('empty'));

  // Saving over a filled slot: "replace A", and undo gives the old A back.
  type('threshold', '0.55');
  field('threshold').blur();
  await sleep(60);
  btnSave.click();
  await sleep(30);
  check(
    'in save mode a filled slot reads "replace A", an empty one "save → B"',
    text(slot('A')) === 'replace A' && text(slot('B')) === 'save → B' && /replace/i.test(slot('A').dataset.tip)
  );
  check(
    'save-mode labels fit their buttons, and the row does not overflow',
    [...$('#presets').children].filter((b) => !b.hidden).every((b) => b.scrollWidth <= b.clientWidth + 1) &&
      $('#presets').scrollWidth <= $('#presets').clientWidth + 1
  );
  slot('A').click();
  await sleep(60);
  check(
    'saving over A writes the new values and offers undo',
    store.presets.A.threshold === 0.45 && !btnUndo.hidden && /before you saved over it/.test(btnUndo.dataset.tip)
  );
  btnUndo.click();
  await sleep(90);
  check(
    'undo after a save-over puts A’s old contents back and leaves the knobs alone',
    store.presets.A.threshold === 0.58 && store.presets.A.passes === 30 && store.threshold === 0.45 &&
      Number(slider('threshold').value) === 0.55 && btnUndo.hidden && store.presetBase === 'A'
  );
  await sleep(900);

  // default: every row back to DEFAULTS, the A/B left where it is
  type('threshold', '0.7');
  field('threshold').blur();
  ab.click();
  await sleep(90);
  btnDefault.click();
  await sleep(90);
  const notRestored = DEFS.filter(
    (d) => !PRESET_EXCLUDED.includes(d.key) && store[d.key] !== DEFAULTS[d.key]
  ).map((d) => d.key);
  check(
    `"default" restores every row to the compiled defaults (${notRestored.join(', ') || 'all'})`,
    notRestored.length === 0 &&
      Number(slider('threshold').value) === toView(byKey.threshold, DEFAULTS.threshold) &&
      field('passes').value === fmtNumber(byKey.passes, DEFAULTS.passes)
  );
  check('"default" leaves the A/B alone', store.enabled === false);
  check('"default" leaves the clear-buffer counter alone (it is an event, not part of a look)', store.keyframe === 41);
  check('"default" flashes "restored" and offers undo', text(btnDefault) === 'restored' && !btnUndo.hidden);
  check(
    'with the piece OFF, the A/B face says "switch ON to see it", then lets go of it',
    await (async () => {
      const said = text(ab).includes('switch ON to see it') && ab.classList.contains('nudge');
      await sleep(1600);
      return said && !text(ab).includes('switch ON') && text(ab).includes('page untouched');
    })()
  );
  check('the base is default, and it is marked', store.presetBase === 'default' && btnDefault.classList.contains('base'));
  ab.click();
  await sleep(90);
  check('with the piece ON, a load leaves the A/B face alone', !text(ab).includes('switch ON'));
  // (the undo window is still open: 10 s from the restore)

  btnUndo.click();
  await sleep(90);
  check(
    'undo after a restore reinstates the values and the base from before it',
    store.threshold === 0.3 && store.passes === 30 && Number(slider('threshold').value) === 0.7 && btnUndo.hidden &&
      store.presetBase === 'A'
  );

  btnDefault.click();
  await sleep(90);
  type('threshold', '0.7');
  field('threshold').blur();
  await sleep(60);
  slot('A').click();
  await sleep(90);
  check(
    'loading A restores its values, flashes "loaded", offers undo',
    store.threshold === 0.58 && store.passes === 30 && text(slot('A')) === 'loaded' && !btnUndo.hidden
  );
  check(
    'the base follows the load, and A is marked as the base',
    store.presetBase === 'A' && slot('A').classList.contains('base') && !btnDefault.classList.contains('base')
  );
  check('A’s tooltip says it is the base', /base/i.test(slot('A').dataset.hint));
  btnUndo.click();
  await sleep(90);
  check(
    'undo after a load reinstates the previous values and the previous base',
    store.threshold === 0.3 && store.presetBase === 'default' && btnDefault.classList.contains('base')
  );
  {
    // A preset that does carry a counter (hand-edited, or from another
    // build) still never fires or winds it back.
    const kBefore = store.keyframe;
    win.chrome.storage.local.set({ presets: { ...store.presets, C: { ...store.presets.A, keyframe: 3 } } });
    await sleep(40);
    slot('C').click();
    await sleep(90);
    const keptOnLoad = store.keyframe === kBefore && store.threshold === store.presets.C.threshold;
    btnUndo.click();
    await sleep(90);
    win.chrome.storage.local.set({ presets: { ...store.presets, C: null } });
    await sleep(40);
    check(
      'loading a preset never touches the clear-buffer counter, even one that carries it; undo leaves it too',
      keptOnLoad && store.keyframe === kBefore && store.presetBase === 'default'
    );
  }

  slot('A').click();
  await sleep(90);
  type('threshold', '0.9');
  field('threshold').blur();
  await sleep(90);
  fire(row('threshold'), 'dblclick');
  await sleep(90);
  check('a row double-click returns to the base preset (A)', store.threshold === 0.58 && field('threshold').value === '0.42');

  btnDefault.click();
  await sleep(90);
  type('threshold', '0.9');
  field('threshold').blur();
  await sleep(90);
  fire(row('threshold'), 'dblclick');
  await sleep(90);
  check('with default as the base, a double-click returns to the code default', store.threshold === DEFAULTS.threshold);

  slot('A').click(); // a fresh undo window, then let it lapse
  await sleep(90);
  const undoShown = !btnUndo.hidden;
  await sleep(10200);
  check('undo is offered for ten seconds, then withdrawn', undoShown && btnUndo.hidden);
  btnDefault.click();
  await sleep(90);

  // -- values stored before the feedback column left the face cannot leave
  // the trail off or short: the panel reads the defaults for FIXED keys --
  {
    const seed = { feedbackVideo: false, decay: 0.81, feedbackBlend: 'add', feedbackMix: 0.2 };
    const f = await bootFrame(`./panel-frame.html?seed=${encodeURIComponent(JSON.stringify(seed))}`);
    const w = f.contentWindow;
    const wd = w.document;
    const vis = (el) => !!el && el.getClientRects().length > 0;
    const first = { pads: vis(wd.querySelector('.row[data-key="driftX"]')), fbCol: vis(wd.querySelector('.group[data-section="video"][data-group="feedback"]')) };
    w.chrome.storage.local.set({ feedbackVideo: false });
    await sleep(80);
    check(
      'stored feedback off and a short trail (from before 2026-12-12) are ignored: the transform pads show on boot and stay when feedback off is written again, and the feedback column never appears',
      first.pads && !first.fbCol && vis(wd.querySelector('.row[data-key="driftX"]')) &&
        !vis(wd.querySelector('.group[data-section="video"][data-group="feedback"]'))
    );
    f.remove();
  }

  // -- a base stored before the rename ("original") reads as default --
  {
    const seed = { presetBase: 'original', presets: { A: { threshold: 0.3 }, B: null, C: null } };
    const f = await bootFrame(`./panel-frame.html?seed=${encodeURIComponent(JSON.stringify(seed))}`);
    const wd = f.contentWindow.document;
    check(
      'a stored presetBase of "original" (from before the rename) marks default as the base',
      wd.getElementById('preset-default').classList.contains('base') &&
        !wd.querySelector('.slot[data-slot="A"]').classList.contains('base')
    );
    f.remove();
  }

  // -- migration: a legacy userDefaults becomes slot A and the base --
  {
    const legacy = { ...DEFAULTS, threshold: 0.33, passes: 12 };
    const seed = {
      userDefaults: legacy,
      threshold: 0.6,
      presets: { A: null, B: { threshold: 0.21 }, C: null },
      engineOpen: { audio: true },
    };
    const f = await bootFrame(`./panel-frame.html?seed=${encodeURIComponent(JSON.stringify(seed))}`);
    const w = f.contentWindow;
    const s2 = w.__store;
    check(
      'a legacy userDefaults migrates into slot A on boot, and becomes the base',
      s2.presets?.A?.threshold === 0.33 && s2.presets.A.passes === 12 && s2.presetBase === 'A'
    );
    check('the legacy key is removed', !('userDefaults' in s2));
    check('the migration leaves other slots alone', s2.presets.B?.threshold === 0.21);
    check(
      'a stored engineOpen is honoured on boot (audio open, video still folded)',
      w.document.querySelector('.group[data-section="audio"][data-group="engine"] .group-rows').hidden === false &&
        w.document.querySelector('.group[data-section="video"][data-group="engine"] .group-rows').hidden === true
    );
    check(
      'migration loads nothing: the live values stay as stored (threshold 0.6, shown as amount 0.4)',
      s2.threshold === 0.6 &&
        w.document.querySelector('.row[data-key="threshold"] input[type=range]').value === '0.4'
    );
    const r2 = w.document.querySelector('.row[data-key="threshold"]');
    r2.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true }));
    await sleep(90);
    check(
      'after migration a double-click returns to the old saved value',
      s2.threshold === 0.33 && w.document.querySelector('.slot[data-slot="A"]').classList.contains('base')
    );
    f.remove();
  }

  // -- tooltips: a bubble beside the hovered control (2026-10-11), nothing at rest --
  const tip = $('#tooltip');
  const sc = $('#scroll');
  $('#scroll').scrollTo(0, 0);
  fire($('#controls'), 'mouseover');
  await sleep(300);
  check(
    'at rest no help shows: the bubble is hidden and the scroller runs to the panel’s bottom edge',
    tip.hidden && Math.abs(sc.getBoundingClientRect().bottom - win.innerHeight) <= 0.5 && !$('.tips-off')
  );
  const geometry = () => ({
    sh: sc.scrollHeight,
    ch: sc.clientHeight,
    st: sc.scrollTop,
    tops: [...doc.querySelectorAll('.row')].map((r) => r.offsetTop).join(),
  });
  const restGeom = geometry();
  const inside = (r) => r.left >= 0 && r.top >= 0 && r.right <= win.innerWidth + 0.5 && r.bottom <= win.innerHeight + 0.5;
  const beside = (bubble, host) => bubble.bottom <= host.top + 1 || bubble.top >= host.bottom - 1;

  fire(row('threshold'), 'mouseover');
  await sleep(520);
  check(
    'hovering a row shows that row’s explanation',
    !tip.hidden && tip.textContent.includes(byKey.threshold.tip.slice(0, 40))
  );
  check(
    'the tooltip names the gesture the row cannot show',
    tip.textContent.toLowerCase().includes('double-click')
  );
  check(
    'the tip’s last line is the internal key, muted',
    tip.lastElementChild?.classList.contains('key') && text(tip.lastElementChild) === 'key: threshold'
  );
  check(
    'the bubble sits beside the hovered row — above or below it, never over it — inside the panel, at most 340 px wide',
    (() => {
      const b = tip.getBoundingClientRect();
      const r = row('threshold').getBoundingClientRect();
      return win.getComputedStyle(tip).position === 'fixed' && inside(b) && beside(b, r) && b.width <= 340.5 &&
        tip.scrollHeight <= tip.clientHeight + 1;
    })()
  );
  {
    const g = geometry();
    check(
      'the bubble is an overlay: the scroller’s scrollHeight, height, scroll position and every row’s offsetTop are unchanged',
      g.sh === restGeom.sh && g.ch === restGeom.ch && g.st === restGeom.st && g.tops === restGeom.tops
    );
  }
  check(
    'the bubble ignores the pointer, so appearing beside the hovered row cannot steal its hover',
    win.getComputedStyle(tip).pointerEvents === 'none'
  );
  {
    // Every tip has to fit a bubble that can stand beside a row in the
    // shortest home (the strip, ~200 px): render each one into the bubble
    // exactly as the panel does (tip, hint, key) and measure it.
    const clip = tipsThatClip(doc);
    check(`every tip fits the bubble’s budget, 340 × ${TIP_MAX_H} (${clip.join(', ') || 'all fit'})`, clip.length === 0);
  }

  fire($('#controls'), 'mouseover');
  await sleep(300);
  check('leaving the row hides the bubble: nothing at rest', tip.hidden);

  fire(field('passes'), 'mouseover');
  await sleep(420);
  check(
    'the value field explains that typed values clamp',
    !tip.hidden && tip.textContent.toLowerCase().includes('clamp')
  );
  fire($('#controls'), 'mouseover');
  await sleep(300);

  const toggle = $('#tooltips');
  check('tooltips default to on', toggle.checked);
  toggle.checked = false;
  toggle.dispatchEvent(new win.Event('change', { bubbles: true }));
  await sleep(60);
  fire($('#controls'), 'mouseover');
  fire(row('decay'), 'mouseover');
  await sleep(420);
  check('turning tooltips off suppresses the next one', tip.hidden);
  check('the tooltip preference persists', store.tooltips === false);
  toggle.checked = true;
  toggle.dispatchEvent(new win.Event('change', { bubbles: true }));
  await sleep(60);
  fire($('#controls'), 'mouseover');
  await sleep(300);

  // -- everything explains itself --
  const bare = [];
  for (const el of doc.querySelectorAll(
    'h1, .lede, .keys, .ab, .chip-name, .chip-toggle, #persist-note, .section, .row, .row input.value.num, .pad, .btn, .group-head, #audio-status'
  )) {
    if (el.hidden) continue;
    if (!el.dataset.tip || el.dataset.tip.length < 20) bare.push(el.className || el.tagName);
  }
  check(`every control in the panel carries hover copy (${bare.join(', ') || 'all covered'})`, bare.length === 0);

  // -- gating survived the rebuild --
  const setChip = async (k, on) => {
    if (chip(k).classList.contains('on') !== on) chip(k).querySelector('.chip-toggle').click();
    await sleep(60);
  };
  const groupShown = (sec, gid) => shown(doc.querySelector(`#controls .group[data-section="${sec}"][data-group="${gid}"]`));
  const offNote = (sec) => doc.querySelector(`#section-${sec} .off-note`);
  await setChip('audioEnabled', false);
  check(
    'audio off: the section hides its handles — mix and both pads, each recording "audio" — and its engine, disables the fields, and says which chip brings it back',
    LAYOUT.audio.loose.every((k) => !shown(row(k)) && row(k).hidden && row(k).dataset.gate === 'audio') &&
      !shown(row('audioSustain')) && !shown(row('audioDrive')) &&
      slider('audioSustain').disabled && field('audioSustain').disabled &&
      slider('audioMix').disabled && field('audioMix').disabled &&
      !groupShown('audio', 'engine') &&
      shown(offNote('audio')) && text(offNote('audio')) === 'off — switch audio on above' &&
      shown($('#section-audio h2'))
  );
  await setChip('audioEnabled', true);
  check(
    'audio on: mix, both pads (every field of theirs live) and the engine (unfolded here) return and the note goes',
    LAYOUT.audio.loose.every((k) => shown(row(k)) && !row(k).hidden && !field(k).disabled && shown(field(k))) &&
      shown(row('audioSustain')) && !field('audioSustain').disabled &&
      groupShown('audio', 'engine') && !shown(offNote('audio'))
  );

  // -- gated rows are hidden, not greyed (2026-10-11); the gating switch stays as the header --
  const gateSays = (k, words) =>
    !shown(row(k)) && row(k).hidden && row(k).dataset.gate === words && row(k).querySelector('input, select').disabled;
  const setToggle = async (k, on) => {
    const el = row(k).querySelector('input');
    el.checked = on;
    el.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
  };
  check(
    'at rest, the clear timings (clear off) are out of sight, each recording its gate',
    gateSays('audioFbClearS', 'clear') && gateSays('audioFbClearMinS', 'clear') && gateSays('audioFbClearMaxS', 'clear')
  );
  check('a live row is shown, enabled and carries no gate', shown(row('temperature')) && !row('temperature').hidden && !('gate' in row('temperature').dataset) && !slider('temperature').disabled);
  // A row the fold may hide but no gate does (engine rows are checked this way).
  const ungated = (k) => !row(k).hidden && !('gate' in row(k).dataset) && !row(k).querySelector('input, select').disabled;
  await setToggle('feedbackVideo', false);
  check(
    'feedback off (driven through its hidden switch): every feedback knob hides and records its gate, and the feedback column stays off the face',
    ['decay', 'driftX', 'driftY', 'resetMinS', 'resetMaxS', 'feedbackBlend', 'feedbackMix'].every((k) => gateSays(k, 'feedback')) &&
      !groupShown('video', 'feedback')
  );
  // Round 9: the two gates sit in sort (edges in the engine since
  // 2026-12-12, after sort by, so it is read ungated). Edges reads the
  // frame, so it stays;
  // follow motion stays too since round 11 (2026-12-07; John: "Yes,
  // decouple it."): every video frame carries the motion trail, feedback
  // on or off, so its only gate is the video chip. The clear-buffer button
  // (in the engine since round 11) goes with the switch, while sort by (in
  // the engine too) stays: it answers to the mediums.
  check(
    'feedback off: in sort, follow motion stays (live, ungated: it no longer reads the feedback trail) as does the rest; the where group is gone; clear buffer hides with the feedback knobs, sort by and edges (in the engine) stay',
    shown(row('motionGate')) && ungated('motionGate') && ['threshold', 'temperature', 'streak'].every((k) => shown(row(k)) && !row(k).hidden) &&
      ungated('sortKey') && ungated('edgeGate') &&
      groupShown('video', 'sort') && !doc.querySelector('#controls .group[data-group="gate"]') &&
      row('keyframe').hidden && row('keyframe').dataset.gate === 'feedback'
  );
  await setToggle('feedbackVideo', true);
  // The clear timings live in the engine: gated by feedback all the same,
  // and handed back (ungated) when it returns, however the engine folds.
  check(
    'feedback on: the transform pads come back, the hidden column’s knobs are ungated, and the clear timings in the engine are handed back',
    ['driftX', 'motionGate'].every((k) => shown(row(k))) && ['decay', 'feedbackBlend', 'feedbackMix', 'resetMinS', 'resetMaxS'].every(ungated) &&
      !groupShown('video', 'feedback')
  );
  // Curl is the aim pad's radius since round 11; typed here, with the
  // direction put to 0 for the moment (until round 11, later, that was the
  // one place flow mode hid; now it stays, at the column's foot), and both put back by their
  // fields after.
  const aimWas = { angle: field('angle').value, curl: field('flowAmount').value };
  press(type('angle', '0'), 'Enter');
  press(type('flowAmount', '0'), 'Enter');
  await sleep(60);
  check(
    'curl at 0 and direction 0: the scale · speed pad (flow scale and flow speed) hides right under the direction · curl pad; flow mode, last in the column, stays shown and ungated; the direction · curl pad stays, both its fields live, and the flow group with it',
    ['flowScale', 'flowSpeed'].every((k) => gateSays(k, 'flow')) && row('flowScale') === row('flowSpeed') && shown(row('flowMode')) && ungated('flowMode') &&
      row('angle').nextElementSibling === row('flowScale') && row('flowSpeed').nextElementSibling === row('flowMode') &&
      shown(row('flowAmount')) && row('flowAmount') === row('angle') &&
      !row('angle').hidden && !field('angle').disabled && !field('flowAmount').disabled && groupShown('video', 'flow')
  );
  press(type('flowAmount', aimWas.curl), 'Enter');
  press(type('angle', aimWas.angle), 'Enter');
  await sleep(60);
  check(
    'curl back up: the scale · speed pad is back in view beneath the direction · curl pad, and flow mode is still there under it',
    Number(aimWas.curl) > 0 && ['flowScale', 'flowSpeed'].every((k) => shown(row(k)) && ungated(k)) && shown(row('flowMode')) && ungated('flowMode') &&
      row('flowAmount').nextElementSibling === row('flowScale') && row('flowScale') === row('flowSpeed') &&
      row('flowSpeed').nextElementSibling === row('flowMode')
  );
  // The output fold (round 10): mirror angle answers to the mirrors — with
  // none there is nothing to turn — and neither answers to feedback. (Left
  // at 8 mirrors through the medium checks below, then put back.)
  check(
    'mirrors at 0 (the rest): the mirrors row is live and mirror angle is hidden right under it, gated "mirrors"',
    Number(slider('mirror').value) === 0 && shown(row('mirror')) && !('gate' in row('mirror').dataset) &&
      gateSays('mirrorAngle', 'mirrors') && row('mirror').nextElementSibling === row('mirrorAngle')
  );
  type('mirror', '1');
  field('mirror').blur();
  await sleep(60);
  check(
    'mirrors at 1: mirror angle appears beneath it — a knob, 0–359, wrapping, like the direction',
    store.mirror === 1 && shown(row('mirrorAngle')) && ungated('mirrorAngle') &&
      !!row('mirrorAngle').querySelector('.dial') && byKey.mirrorAngle.type === 'knob' && byKey.mirrorAngle.wrap === true &&
      byKey.mirrorAngle.min === 0 && byKey.mirrorAngle.max === 359 && !field('mirrorAngle').disabled
  );
  type('mirrorAngle', '450');
  field('mirrorAngle').blur();
  await sleep(60);
  check('a typed mirror angle wraps (450 → 90) and stores as mirrorAngle', store.mirrorAngle === 90 && field('mirrorAngle').value === '90');
  type('mirror', '99');
  field('mirror').blur();
  await sleep(60);
  check(
    'mirrors clamps at 8 and counts in whole numbers from 0',
    store.mirror === 8 && field('mirror').value === '8' && byKey.mirror.step === 1 && byKey.mirror.max === 8 && byKey.mirror.min === 0 && DEFAULTS.mirror === 0 && DEFAULTS.mirrorAngle === 0
  );
  await setToggle('feedbackVideo', false);
  check(
    'feedback off: the mirrors and their angle stay (the fold is not a feedback effect) while the two pads above them hide, and the transform group stays with them',
    shown(row('mirror')) && shown(row('mirrorAngle')) && gateSays('driftX', 'feedback') && gateSays('feedbackZoom', 'feedback') && groupShown('video', 'transform')
  );
  await setToggle('feedbackVideo', true);
  await setToggle('audioFeedback', false);
  // Level shares its row with dry since round 11 (the dry · wash pad), and
  // dry is not a smear key: the row stays and only the wash's own field and
  // holder go (the pad's block above checks what the pad then does).
  check(
    'smear off (its switch is in the engine, tail beneath it): tail, the wobble pad (rate and depth) and smear clear hide; of the dry · wash pad only the wash goes — its field hidden and its holder disabled, gated "smear" — while the pad, dry and mix stay; the smear switch stays',
    ['audioFbDecay', 'audioFbWobbleRate', 'audioFbWobble', 'audioFbClear'].every((k) => gateSays(k, 'smear')) &&
      slider('audioFbReturn').disabled && field('audioFbReturn').disabled && !shown(field('audioFbReturn')) &&
      field('audioFbReturn').closest('.pad-field').dataset.gate === 'smear' &&
      shown(row('audioFbReturn')) && !row('audioFbReturn').hidden && !('gate' in row('audioFbReturn').dataset) &&
      shown(row('audioMix')) && shown(row('audioDirect')) && !slider('audioDirect').disabled && shown(field('audioDirect')) &&
      shown(row('audioFeedback')) && row('audioFeedback').closest('.group.engine') !== null &&
      row('audioFeedback').nextElementSibling === row('audioFbDecay')
  );
  await setToggle('audioFeedback', true);
  await setToggle('audioFbClear', true);
  check('smear clear on: the clear timings appear', shown(row('audioFbClearS')) && shown(row('audioFbClearMinS')) && shown(row('audioFbClearMaxS')));
  await setChip('audioEnabled', false);
  check(
    'audio off: the outermost switch is the one recorded ("audio"), on the pads’ rows too',
    gateSays('audioFbClearS', 'audio') && gateSays('audioFbClearMaxS', 'audio') && gateSays('audioSustain', 'audio') &&
      gateSays('audioFbReturn', 'audio') && gateSays('audioFbWobbleRate', 'audio')
  );
  await setChip('audioEnabled', true);
  await setToggle('audioFbClear', false);

  // Round 3, item 7: the Video rows name the medium switch that would wake them.
  // The handles in their columns, and the keys of theirs filed in the engine.
  // (Round 9: SORT is the sort and flow groups' medium-gated rows — edges
  // among them — and ribbons joined flow mode in the engine; follow motion
  // sits in sort but answers to the video chip alone, checked on its own
  // below. Round 11: sort by joined them; later in round 11 ribbons and
  // sort passes came back to the sort column and flow mode to the flow
  // column, so sort by is the one engine row left that a medium gates —
  // until 2026-12-12, when edges joined it there: "Edges to the engine".)
  const SORT = ['threshold', 'temperature', 'streak', 'passes', 'flowMode', 'angle', 'flowAmount', 'flowScale', 'flowSpeed'];
  const SORT_ENGINE = ['sortKey', 'edgeGate'];
  const FEEDBACK = ['feedbackVideo', 'decay', 'driftX', 'driftY', 'feedbackBlend', 'feedbackMix'];
  // The clear-buffer button is a feedback key too (an engine row since
  // round 11), but a trigger has no input for gateSays to read, so it is
  // asserted on its own.
  const clearGate = (words) => row('keyframe').hidden && row('keyframe').dataset.gate === words && row('keyframe').querySelector('button').disabled;
  const FEEDBACK_ENGINE = ['resetMinS', 'resetMaxS'];
  chip('video').querySelector('.chip-toggle').click();
  await sleep(60);
  check(
    'video off: the whole feedback group hides, its switch included, and the clear timings in the engine; sort still serves images and the Video header stays',
    [...FEEDBACK, ...FEEDBACK_ENGINE].every((k) => gateSays(k, 'video')) && clearGate('video') && !groupShown('video', 'feedback') &&
      SORT.every((k) => shown(row(k))) && SORT_ENGINE.every(ungated) &&
      groupShown('video', 'sort') && groupShown('video', 'flow') && !shown(offNote('video'))
  );
  check(
    'video off (images on): the sort and flow columns stay for the stills — amount shown, follow motion hidden by the video gate; edges, in the folded engine, stays ungated',
    groupShown('video', 'sort') && shown(row('threshold')) && ungated('edgeGate') && gateSays('motionGate', 'video')
  );
  check(
    'video off (images on): the transform column stays for the mirrors, which fold stills too — mirrors and mirror angle shown, both pads hidden by the video gate',
    groupShown('video', 'transform') && shown(row('mirror')) && shown(row('mirrorAngle')) && gateSays('driftX', 'video') && gateSays('feedbackTwist', 'video')
  );
  check(
    'video off (images on): the colour column stays whole for the stills — the split and the three levels shown, live and ungated',
    groupShown('video', 'colour') && shown(row('splitX')) && ungated('splitX') && ungated('splitY') &&
      ['gainR', 'gainG', 'gainB'].every((k) => shown(row(k)) && ungated(k))
  );
  chip('images').querySelector('.chip-toggle').click();
  await sleep(60);
  check(
    'video and images both off: every Video group hides and the section says which chips bring it back',
    [...SORT, ...SORT_ENGINE, 'mirror', 'mirrorAngle', 'splitX', 'splitY', 'gainR', 'gainG', 'gainB'].every((k) => gateSays(k, 'video or images')) && gateSays('motionGate', 'video') &&
      ['sort', 'flow', 'feedback', 'transform', 'colour', 'engine'].every((g) => !groupShown('video', g)) &&
      shown(offNote('video')) && text(offNote('video')) === 'off — switch video or images on above' &&
      shown($('#section-video h2'))
  );
  chip('video').querySelector('.chip-toggle').click();
  await sleep(60);
  check(
    'video back on (images still off): sort and the transform pads return, the feedback knobs are ungated (their column stays off the face), the note goes',
    [...SORT, 'driftX', 'driftY'].every((k) => shown(row(k))) && [...SORT_ENGINE, ...FEEDBACK, ...FEEDBACK_ENGINE].every(ungated) &&
      !groupShown('video', 'feedback') &&
      !row('keyframe').hidden && !('gate' in row('keyframe').dataset) && !row('keyframe').querySelector('button').disabled &&
      !shown(offNote('video'))
  );
  chip('images').querySelector('.chip-toggle').click();
  await sleep(60);
  check(
    'the medium gates hand every row back, the colour column with them',
    store.video === true && store.images === true && shown(row('threshold')) && !row('threshold').hidden &&
      groupShown('video', 'colour') && ungated('splitX') && ungated('gainR')
  );
  // Put the mirrors back to rest (angle first, while its row is in reach).
  fire(row('mirrorAngle'), 'dblclick');
  fire(row('mirror'), 'dblclick');
  await sleep(60);
  check(
    'double-click puts the mirrors and their angle back to 0, and the angle folds away again',
    store.mirror === 0 && store.mirrorAngle === 0 && gateSays('mirrorAngle', 'mirrors')
  );

  // -- the panel never invents parameters --
  const strays = Object.keys(store).filter(
    (k) => !(k in DEFAULTS) && !PANEL_ONLY.includes(k)
  );
  check(`the panel writes no key the content scripts do not know (${strays.join(', ') || 'none'})`, strays.length === 0);
}

// --- Tier 3: the other homes' layouts (design review M9) --------------------
// The same shipped panel in the shapes the homes give it: the strip
// unfolded (panel.html?layout=strip, STRIP_HEIGHT tall) and at rest (the
// rail, RAIL_HEIGHT tall), each at 1280–1920 px, the window dragged wide and tall (the layout follows
// the shape, round 4b) and Chrome's side panel at its narrowest (~320 px).

// Render every tip into the bubble exactly as the panel does (tip, hint,
// key) and list the ones that exceed the bubble's budget: 340 px wide (the
// stylesheet's cap) by TIP_MAX_H tall, the most that can stand beside a row
// in the shortest home.
const TIP_MAX_H = 150;
function tipsThatClip(d) {
  const tip = d.getElementById('tooltip');
  const saved = [...tip.childNodes];
  const savedHidden = tip.hidden;
  const savedClass = tip.className;
  tip.hidden = false;
  tip.className = '';
  const overflow = [];
  for (const host of d.querySelectorAll('[data-tip]')) {
    tip.textContent = '';
    const body = d.createElement('div');
    body.textContent = host.dataset.tip;
    tip.appendChild(body);
    for (const [cls, t] of [['hint', host.dataset.hint], ['key', host.dataset.param && `key: ${host.dataset.param}`]]) {
      if (!t) continue;
      const p = d.createElement('p');
      p.className = cls;
      p.textContent = t;
      tip.appendChild(p);
    }
    const r = tip.getBoundingClientRect();
    if (r.width > 340.5 || r.height > TIP_MAX_H || tip.scrollHeight > tip.clientHeight + 1) {
      overflow.push(`${host.dataset.param || host.dataset.pref || host.id || host.className || host.tagName} ${Math.round(r.height)}px`);
    }
  }
  tip.replaceChildren(...saved);
  tip.className = savedClass;
  tip.hidden = savedHidden;
  return overflow;
}

// Every element in the mixer's left cluster (everything in #scroll but the
// lane and the fold button) that has a box and reaches past the lane's left
// edge. The containers alone are not enough: their content can overflow
// them (the prefs select did).
function clusterCrossing(d) {
  const laneLeft = d.getElementById('controls').getBoundingClientRect().left;
  const sel = '#scroll > :not(#controls):not(#strip-fold)';
  return [...d.querySelectorAll(`${sel}, ${sel} *`)]
    .filter((el) => el.getClientRects().length && el.getBoundingClientRect().width > 0)
    .filter((el) => el.getBoundingClientRect().right > laneLeft + 0.5)
    .map((el) => `${el.id || el.className || el.tagName} ${Math.round(el.getBoundingClientRect().right - laneLeft)}px`);
}

// Laptop to desktop: the strip is checked at each.
const WIDTHS = [1280, 1440, 1512, 1728, 1920];
// The six effect columns since round 10: sort · flow · feedback ·
// transform · colour under Video, each headed by its group caption, and
// Audio's one column — its handles with no group (round 9; tail left for
// the engine in round 11, and the other four became mix and two pads),
// headed by the
// section header itself. At the 204 px minimum the six need 1634 px,
// measured (the lane wants 6 × 204 + 5 × 14 + the fold button's 40 = 1334
// and gets the frame's width less 300), so of the
// tested widths they are all in view with no sideways scroll at 1728 and
// 1920, and at 1280, 1440 and 1512 the lane scrolls sideways (round 9's
// four fitted 1280 at 220; the five of rounds 8 and 10 fitted 1440).
// 2026-12-12: the feedback column left the face (its keys are FIXED in
// params.js), so five effect columns: 5 × 204 + 4 × 14 + 40 = 1116 px of
// lane, which the frame gives from 1440 px.
const VIDEO_COLUMNS = ['sort', 'flow', 'transform', 'colour'];
const FITS_FROM = 1440;
const COLUMN_NAMES = [...VIDEO_COLUMNS, 'audio'];
// Audio's rows by the key each carries as data-key: mix, then the two pads
// (a pad row is keyed by its x: dry · wash by audioDirect, the wobble by
// audioFbWobbleRate).
const AUDIO_HANDLES = ['audioMix', 'audioDirect', 'audioFbWobbleRate'];

async function tier3() {
  tier('tier 3 — the strip and side-panel layouts (M9)');

  // -- the strip, unfolded: panel.html?layout=strip, STRIP_HEIGHT tall, at
  // laptop-to-desktop widths. The layout checks run at every width; the
  // behaviour checks (bubble, chip jump, engine, gates) once, at 1280. --
  const sortWidth = {};
  for (const width of WIDTHS) {
    const first = width === WIDTHS[0];
    const f = await bootFrame('./panel-frame.html?layout=strip', width, STRIP_HEIGHT);
    const w = f.contentWindow;
    const d = w.document;
    const q = (s) => d.querySelector(s);
    const rect = (el) => el.getBoundingClientRect();
    const vis = (el) => !!el && el.getClientRects().length > 0;
    check(`the frame really is ${width} × ${STRIP_HEIGHT}`, w.innerWidth === width && w.innerHeight === STRIP_HEIGHT);
    check(`at ${width} px the strip’s frame (?layout=strip) is the mixer`, d.documentElement.dataset.layout === 'mixer');
    const heads = SECTIONS.map((s) => d.getElementById(`section-${s.id}`));
    const hr = heads.map(rect);
    check(
      `at ${width} px the sections sit side by side: same top, each one right of the last`,
      hr.every((r, i) => i === 0 || (r.left >= hr[i - 1].right && Math.abs(r.top - hr[0].top) < 2))
    );
    check(
      `at ${width} px nothing overflows the strip: the page neither scrolls nor clips`,
      d.documentElement.scrollWidth <= w.innerWidth &&
        d.documentElement.scrollHeight <= w.innerHeight &&
        q('#scroll').scrollWidth <= q('#scroll').clientWidth &&
        q('#scroll').scrollHeight <= q('#scroll').clientHeight
    );
    const c = q('#controls');
    const cr = rect(c);
    const groupHead = (sec, g) => q(`#controls .group[data-section="${sec}"][data-group="${g}"] .group-head`);
    // In the strip a folded engine's disclosure lives in the section header.
    const engineBtn = (sec) => q(`#section-${sec} .group-head.disclosure`);
    if (first) {
      check(
        'a folded engine costs no column: its disclosure sits in the section header line, beside the title',
        ['video', 'audio'].every((sec) => vis(engineBtn(sec)) && Math.abs(rect(engineBtn(sec)).top - rect(q(`#section-${sec} h2`)).top) < 6)
      );
    }
    // What heads each effect column: the three Video captions, then the
    // Audio header (its column has no caption of its own).
    const colHead = (name) => (name === 'audio' ? q('#section-audio') : groupHead('video', name));
    if (width >= FITS_FROM) {
      check(
        `at ${width} px the five effect columns — sort · flow · transform · colour · audio — are all in view with no sideways scroll (${c.scrollWidth} in ${c.clientWidth} px)`,
        c.scrollWidth <= c.clientWidth + 1 && c.scrollLeft === 0 &&
          COLUMN_NAMES.every((name) => {
            const r = rect(colHead(name));
            return vis(colHead(name)) && r.left >= cr.left - 1 && r.right <= cr.right + 1;
          }) &&
          // …and the last column's rows clear the fold button's corner.
          AUDIO_HANDLES.every((k) => rect(q(`.row[data-key="${k}"]`)).right <= cr.right + 1)
      );
    } else {
      // Under 1634 the six do not all fit: they are laid out at their
      // 204 px minimum and the LANE scrolls sideways to reach the last —
      // the page and the strip themselves never do (checked above).
      const widths = COLUMN_NAMES.map((name) => rect(q(name === 'audio' ? `.row[data-key="${AUDIO_HANDLES[0]}"]` : `#controls .group[data-group="${name}"] .row`)).width);
      // (instant: the lane's own scroll-behavior is smooth)
      c.scrollTo({ left: c.scrollWidth, behavior: 'instant' });
      const lastSeen = AUDIO_HANDLES.every((k) => rect(q(`.row[data-key="${k}"]`)).right <= rect(c).right + 1);
      c.scrollTo({ left: 0, behavior: 'instant' });
      check(
        `at ${width} px the five effect columns are all laid out, each at the 204 px minimum (${widths.map(Math.round).join(', ')}), and the lane scrolls sideways to bring the last into view (${c.scrollWidth} in ${c.clientWidth} px)`,
        c.scrollWidth > c.clientWidth + 1 && COLUMN_NAMES.every((name) => vis(colHead(name))) &&
          widths.every((cw) => Math.abs(cw - 204) <= 9) && lastSeen &&
          rect(colHead('sort')).left >= cr.left - 1 && rect(colHead('flow')).right <= cr.right + 1
      );
    }
    check(
      `at ${width} px each effect column stands alone, in order — sort · flow · transform · colour · audio — each right of the last, and no feedback, where, body or smear column`,
      COLUMN_NAMES.every((name, i) => i === 0 || rect(colHead(name)).left > rect(colHead(COLUMN_NAMES[i - 1])).right) &&
        !vis(groupHead('video', 'feedback')) &&
        !q('#controls .group[data-group="gate"]') && !q('#controls .group[data-group="body"]') && !q('#controls .group[data-group="smear"]')
    );
    check(
      `at ${width} px the lane never scrolls vertically, and every visible row fits its height (no row cut off)`,
      c.scrollHeight <= c.clientHeight + 1 &&
        [...c.querySelectorAll('.section, .row, .group-head')].filter(vis).every((el) => rect(el).top >= cr.top - 1 && rect(el).bottom <= cr.bottom + 1)
    );
    {
      // The feedback column is off the face since 2026-12-12 (John: "hide
      // the entire feedback column"; its four keys are FIXED in params.js):
      // neither its caption nor any of its rows is laid out, and transform
      // follows flow directly.
      const keys = ['feedbackVideo', 'decay', 'feedbackBlend', 'feedbackMix'];
      check(
        `at ${width} px the feedback column is off the face: its caption and its four rows (feedback · trail · blend · blend amount) are not laid out`,
        !vis(groupHead('video', 'feedback')) && keys.every((k) => !vis(q(`.row[data-key="${k}"]`)))
      );
      // The transform column (round 10): its caption, then two pads, drift
      // above zoom · twist, each spanning two lane rows with a 50 px square
      // — five of the eight cells; the mirrors take the sixth and, while
      // there are any, their angle the seventh (checked just below).
      const pads = [...q('#controls .group[data-section="video"][data-group="transform"]').querySelectorAll('.row.pad-row')];
      const tcap = groupHead('video', 'transform');
      const [pd, ps] = pads.map(rect);
      const squares = pads.map((el) => rect(el.querySelector('.pad')));
      const inRow = pads.every((el) => {
        const rr = rect(el);
        return [...el.querySelectorAll('*')].filter(vis).every((x) => rect(x).left >= rr.left - 0.5 && rect(x).right <= rr.right + 0.5);
      });
      check(
        `at ${width} px the transform column is its caption and two pads, drift above zoom · twist, each spanning two lane rows (${pads.map((el) => Math.round(rect(el).height)).join(', ')} px, squares ${squares.map((r) => Math.round(r.width)).join(', ')} px), every part of each inside its row, the label uncut`,
        pads.length === 2 && tcap.textContent === 'transform' && pads.every(vis) &&
          pads[0].dataset.key === 'driftX' && pads[1].dataset.key === 'feedbackTwist' &&
          pads.every((el) => Math.abs(rect(el).height - 56) < 1 && Math.abs(rect(el).left + 4 - rect(tcap).left) <= 6) &&
          squares.every((r, i) => Math.abs(r.width - 50) < 1 && Math.abs(r.height - 50) < 1 && r.top >= rect(pads[i]).top - 0.5 && r.bottom <= rect(pads[i]).bottom + 0.5) &&
          rect(tcap).bottom <= pd.top + 1 && ps.top >= pd.bottom - 1 && ps.bottom <= cr.bottom + 1 && inRow &&
          pads.every((el) => {
            const l = el.querySelector('label');
            return l.scrollWidth <= l.clientWidth + 1 && rect(l).top >= rect(el).top - 0.5 && rect(l).bottom <= rect(el).bottom + 0.5;
          }) &&
          rect(tcap).left > rect(groupHead('video', 'flow')).right
      );
      // Every effect column fits its eight lane cells: had one spilled, its
      // last rows would sit in the next column. So each group's visible rows
      // share its caption's column.
      const spilled = COLUMN_NAMES
        .filter((name) => {
          const left = rect(colHead(name)).left;
          const rows = (name === 'audio'
            ? AUDIO_HANDLES.map((k) => q(`.row[data-key="${k}"]`))
            : [...q(`#controls .group[data-section="video"][data-group="${name}"]`).querySelectorAll('.row')]
          ).filter(vis);
          return !rows.length || rows.some((r) => Math.abs(rect(r).left + 4 - left) > 6);
        });
      check(
        `at ${width} px each effect column fits its eight lane cells: no row spills into the next column (${spilled.join(', ') || 'none spill'})`,
        spilled.length === 0
      );
      // The mirrors under the pads (round 10): one row at rest, and with
      // mirrors up a second — the angle knob — seven of the column's eight
      // cells, so nothing spills and the lane grows no wider.
      const mr = q('.row[data-key="mirror"]');
      const ma = q('.row[data-key="mirrorAngle"]');
      const inCol = (el) => Math.abs(rect(el).left + 4 - rect(tcap).left) <= 6;
      const atRest = vis(mr) && !vis(ma) && inCol(mr) && rect(mr).top >= ps.bottom - 1 && rect(mr).bottom <= cr.bottom + 1;
      const laneWas = c.scrollWidth;
      w.chrome.storage.local.set({ mirror: 3 });
      await sleep(80);
      const dial = ma.querySelector('.dial');
      check(
        `at ${width} px the mirrors sit under the two pads in the transform column — one row at rest (mirror angle folded away), two with mirrors up (the angle a ${vis(dial) ? Math.round(rect(dial).width) : 0} px knob beneath) — the column’s seventh cell of eight, nothing spilled, the lane no wider (${c.scrollWidth} px, ${laneWas} at rest)`,
        atRest && vis(ma) && inCol(ma) && rect(ma).top >= rect(mr).bottom - 1 && rect(ma).bottom <= cr.bottom + 1 &&
          vis(dial) && rect(dial).top >= rect(ma).top - 0.5 && rect(dial).bottom <= rect(ma).bottom + 0.5 &&
          c.scrollWidth === laneWas && c.scrollHeight <= c.clientHeight + 1 &&
          [mr, ma].every((el) => {
            const l = el.querySelector('label');
            return l.scrollWidth <= l.clientWidth + 1;
          })
      );
      w.chrome.storage.local.set({ mirror: 0 });
      await sleep(80);
      // The colour column (round 10): its caption and one pad, the split,
      // two lane rows with a 50 px square, then (round 11) the red, green and
      // blue levels, a row each: six of the eight cells, right of transform,
      // left of Audio. (The hue's dial stood between caption and pad until
      // round 11.)
      const ccap = groupHead('video', 'colour');
      const sr = q('.row[data-key="splitX"]');
      const ssq = rect(sr.querySelector('.pad'));
      const inC = (el) => Math.abs(rect(el).left + 4 - rect(ccap).left) <= 6;
      const lv = ['gainR', 'gainG', 'gainB'].map((k) => q(`.row[data-key="${k}"]`));
      check(
        `at ${width} px the colour column is its caption, then straight under it the split pad (${Math.round(rect(sr).height)} px, square ${Math.round(ssq.width)} px, ${Math.round(rect(sr).top - rect(ccap).bottom)} px below the caption), in one column between transform and Audio, every part of the pad inside its row`,
        vis(ccap) && ccap.textContent === 'colour' && vis(sr) && inC(sr) &&
          rect(sr).top >= rect(ccap).bottom - 1 && rect(sr).top - rect(ccap).bottom < 28 && rect(sr).bottom <= cr.bottom + 1 &&
          Math.abs(rect(sr).height - 56) < 1 && Math.abs(ssq.width - 50) < 1 && Math.abs(ssq.height - 50) < 1 &&
          [...sr.querySelectorAll('*')].filter(vis).every((x) => rect(x).left >= rect(sr).left - 0.5 && rect(x).right <= rect(sr).right + 0.5) &&
          rect(ccap).left > rect(tcap).right && rect(q('#section-audio')).left > rect(ccap).right &&
          sr.dataset.pad === 'split' && [...q('#controls .group[data-section="video"][data-group="colour"]').querySelectorAll('.row')].filter(vis).length === 4
      );
      check(
        `at ${width} px the three levels sit under the split pad in the colour column, red · green · blue top to bottom, inside the lane, each label whole and each slider inside its row (${lv.map((el) => Math.round(rect(el).bottom)).join(', ')} ≤ ${Math.round(cr.bottom)})`,
        lv.every((el) => vis(el) && inC(el) && rect(el).bottom <= cr.bottom + 1) &&
          rect(lv[0]).top >= rect(sr).bottom - 1 && rect(lv[1]).top >= rect(lv[0]).bottom - 1 && rect(lv[2]).top >= rect(lv[1]).bottom - 1 &&
          lv.every((el) => {
            const l = el.querySelector('label');
            const s = rect(el.querySelector('input[type=range]'));
            return l.scrollWidth <= l.clientWidth + 1 && s.left >= rect(el).left - 0.5 && s.right <= rect(el).right + 0.5;
          })
      );
    }
    {
      // The sort column since round 11 (later; John, 2026-12-07, after
      // trying the panel): the Video header, the sort caption, four rows —
      // amount · edges · follow motion · jitter — and then (John, the same
      // day: "Can you put ribbons and sort passes together on an XY pad?")
      // the ribbons · passes pad in the two cells ribbons and sort passes
      // had: all eight of the lane's cells, top to bottom in one column, the
      // last inside the lane. The pad's label wraps like direction · curl's.
      // Since 2026-12-12 (John: "Edges to the engine") three rows — amount ·
      // follow motion · jitter — and the pad: seven of the eight cells, the
      // last one free.
      const sortRows = ['threshold', 'motionGate', 'temperature'].map((k) => q(`.row[data-key="${k}"]`));
      const wr = q('.row[data-keys~="streak"]');
      const all = [...sortRows, wr];
      const cap = groupHead('video', 'sort');
      const vh = rect(q('#section-video'));
      const tops = all.map((el) => rect(el).top);
      const sq = rect(wr.querySelector('.pad'));
      const wl = wr.querySelector('label');
      const fields = [...wr.querySelectorAll('.pad-field')].map(rect);
      check(
        `at ${width} px the sort column is the Video header, the caption, three rows (amount · follow motion · jitter) and the ribbons · passes pad (${Math.round(rect(wr).height)} px, square ${Math.round(sq.width)} px), seven of the eight cells, in one column inside the lane with the last cell free (the pad ends ${Math.round(rect(wr).bottom)}, a cell above ${Math.round(cr.bottom)}); edges is not in it; every part of the pad inside its row, its label (${Math.round(rect(wl).height)} px tall) clear of the square and uncut`,
        cap.textContent === 'sort' && all.every(vis) && !q('#controls .group[data-group="sort"] .row[data-key="sortKey"]') &&
          !q('#controls .group[data-group="sort"] .row[data-key="edgeGate"]') &&
          all.every((el) => Math.abs(rect(el).left + 4 - rect(cap).left) <= 6) &&
          Math.abs(vh.left - rect(cap).left + 8) <= 10 && vh.top < rect(cap).top &&
          tops.every((t, i) => i === 0 || t >= rect(all[i - 1]).bottom - 1) && rect(cap).bottom <= tops[0] + 1 &&
          sortRows.every((el) => Math.abs(rect(el).height - 28) < 1) &&
          wr.dataset.pad === 'weave' && wr.classList.contains('pad-row') && Math.abs(rect(wr).height - 56) < 1 &&
          Math.abs(sq.width - 50) < 1 && Math.abs(sq.height - 50) < 1 && sq.top >= rect(wr).top - 0.5 && sq.bottom <= rect(wr).bottom + 0.5 &&
          [...q('#controls .group[data-section="video"][data-group="sort"]').querySelectorAll('.row')].filter(vis).length === 4 &&
          rect(wr).bottom <= cr.bottom - 28 + 1 &&
          rect(wl).right <= sq.left + 0.5 && rect(wl).top >= rect(wr).top - 0.5 && rect(wl).bottom <= rect(wr).bottom + 0.5 &&
          wl.scrollWidth <= wl.clientWidth + 1 && fields.every((f) => f.left >= sq.right - 0.5 && f.right <= rect(wr).right + 0.5) &&
          all.every((el) => {
            const l = el.querySelector('label');
            return l.scrollWidth <= l.clientWidth + 1 && [...el.querySelectorAll('*')].filter(vis).every((x) => rect(x).left >= rect(el).left - 0.5 && rect(x).right <= rect(el).right + 0.5);
          })
      );
    }
    {
      // The flow column since round 11: its caption, then the aim pad —
      // direction · curl, round, two lane rows with a 50 px circle, like
      // the square pads — then flow scale and flow speed, then (later in
      // round 11, out of the engine; first at the top, then — John: "And
      // move 'flow mode' below 'flow speed'" — at the foot) flow mode: six
      // of the eight cells, top to bottom in one column. Later still (John:
      // "Might as well continue the theme and combine flow scale and flow
      // speed into an XY pad") scale and speed are the scale · speed pad, a
      // square, in the same two cells: two pads stacked, the round one and
      // the square one, then flow mode.
      const ar = q('.row[data-key="angle"]');
      const mr = q('.row[data-key="flowMode"]');
      const sw = q('.row[data-keys~="flowSpeed"]');
      const rows = [ar, sw, mr];
      const cap = groupHead('video', 'flow');
      const tops = rows.map((el) => rect(el).top);
      const surface = ar.querySelector('.pad');
      const sq = rect(surface);
      const dot = rect(surface.querySelector('.pad-dot'));
      // The dot, in radii from the pad's centre (x right, y up).
      const R = surface.clientWidth / 2;
      const dotX = (dot.left + dot.width / 2 - (sq.left + surface.clientLeft + R)) / R;
      const dotY = (sq.top + surface.clientTop + surface.clientHeight / 2 - (dot.top + dot.height / 2)) / R;
      const inRow = [...ar.querySelectorAll('*')].filter(vis).every((x) => rect(x).left >= rect(ar).left - 0.5 && rect(x).right <= rect(ar).right + 0.5);
      const al = ar.querySelector('label');
      const ssurf = sw.querySelector('.pad');
      const ssq = rect(ssurf);
      const sl = sw.querySelector('label');
      const sfields = [...sw.querySelectorAll('.pad-field')];
      // The swirl's dot at rest (2.5, 0.045): by ratio across, linear up.
      const sd = rect(ssurf.querySelector('.pad-dot'));
      const sfx = (sd.left + sd.width / 2 - ssq.left - ssurf.clientLeft) / ssurf.clientWidth;
      const sfy = 1 - (sd.top + sd.height / 2 - ssq.top - ssurf.clientTop) / ssurf.clientHeight;
      // A caption (sc, sp) sits left of its field, in the gap after the square.
      const capBox = (f) => {
        const cs = w.getComputedStyle(f, '::before');
        const fr = rect(f);
        const ctx = d.createElement('canvas').getContext('2d');
        ctx.font = `${cs.fontSize} ${cs.fontFamily}`;
        const width = ctx.measureText(cs.content.replace(/"/g, '')).width;
        return { left: fr.left - 4 - width, right: fr.left - 4 };
      };
      const capsClear = sfields.every((f) => capBox(f).left >= ssq.right - 0.5);
      check(
        `at ${width} px the flow column is its caption, the aim pad (${Math.round(rect(ar).height)} px, a ${Math.round(sq.width)} px circle, the dot at ${dotX.toFixed(2)}, ${dotY.toFixed(2)} radii), the scale · speed pad (${Math.round(rect(sw).height)} px, a ${Math.round(ssq.width)} px square, its label ${Math.round(rect(sl).height)} px tall) and flow mode, a one-cell select under it, in one column; every part of both pads inside its row, both labels uncut, at rest the aim dot halfway up and the swirl dot in the lower left (${sfx.toFixed(2)}, ${sfy.toFixed(2)}), the sc and sp captions clear of the square`,
        vis(cap) && cap.textContent === 'flow' && rows.every(vis) && ar.dataset.pad === 'aim' && ar === q('.row[data-keys~="flowAmount"]') &&
          sw.dataset.pad === 'swirl' && sw === q('.row[data-keys~="flowScale"]') && sw.classList.contains('pad-row') &&
          !q('#controls .group[data-group="flow"] .dial') &&
          [...q('#controls .group[data-section="video"][data-group="flow"]').querySelectorAll('.row')].filter(vis).length === 3 &&
          mr.classList.contains('select-row') && Math.abs(rect(mr).height - 28) < 1 && rect(mr).top >= rect(sw).bottom - 1 &&
          Math.abs(rect(sw).height - 56) < 1 && Math.abs(ssq.width - 50) < 1 && Math.abs(ssq.height - 50) < 1 &&
          ssq.top >= rect(sw).top - 0.5 && ssq.bottom <= rect(sw).bottom + 0.5 && w.getComputedStyle(ssurf).borderTopLeftRadius !== '50%' &&
          !ssurf.classList.contains('polar') && ssq.top >= sq.bottom - 0.5 &&
          [...sw.querySelectorAll('*')].filter(vis).every((x) => rect(x).left >= rect(sw).left - 0.5 && rect(x).right <= rect(sw).right + 0.5) &&
          sl.scrollWidth <= sl.clientWidth + 1 && rect(sl).right <= ssq.left + 0.5 && rect(sl).top >= rect(sw).top - 0.5 && rect(sl).bottom <= rect(sw).bottom + 0.5 &&
          sfields.every((f) => rect(f).left >= ssq.right - 0.5 && rect(f).right <= rect(sw).right + 0.5) && capsClear &&
          sfx > 0.3 && sfx < 0.45 && sfy > 0.15 && sfy < 0.3 &&
          rows.every((el) => Math.abs(rect(el).left + 4 - rect(cap).left) <= 6) &&
          rect(cap).bottom <= tops[0] + 1 && tops.every((t, i) => i === 0 || t >= rect(rows[i - 1]).bottom - 1) &&
          rect(rows[rows.length - 1]).bottom <= cr.bottom + 1 &&
          Math.abs(rect(ar).height - 56) < 1 && Math.abs(sq.width - 50) < 1 && Math.abs(sq.height - 50) < 1 &&
          sq.top >= rect(ar).top - 0.5 && sq.bottom <= rect(ar).bottom + 0.5 && w.getComputedStyle(surface).borderTopLeftRadius === '50%' &&
          inRow && al.scrollWidth <= al.clientWidth + 1 && rect(al).top >= rect(ar).top - 0.5 && rect(al).bottom <= rect(ar).bottom + 0.5 &&
          Math.abs(dotX) <= 1.5 / R && Math.abs(dotY - 0.5) <= 1.5 / R
      );
      {
        // Flow mode's dropdown is the row's only word for its choice (the
        // value cell stays blank): the longest option shows whole, inside
        // the row, at every width.
        const sel = mr.querySelector('select');
        const probe = d.createElement('span');
        probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${w.getComputedStyle(sel).font}`;
        probe.textContent = [...sel.options].map((o) => o.textContent).sort((a, b) => b.length - a.length)[0];
        d.body.appendChild(probe);
        const need = probe.getBoundingClientRect().width;
        probe.remove();
        check(
          `at ${width} px flow mode’s dropdown shows its longest word whole (${Math.round(rect(sel).width)} px for ${Math.round(need)}), inside its row, with nothing written beside it`,
          vis(sel) && rect(sel).width >= need + 14 && rect(sel).right <= rect(mr).right + 0.5 && rect(sel).bottom <= rect(mr).bottom + 0.5 &&
            mr.querySelector('.value').textContent === '' && mr.querySelector('label').scrollWidth <= mr.querySelector('label').clientWidth + 1
        );
      }
      if (first) {
        // The pad is played here, in the strip, at 50 px: a radius of 24 px,
        // where 4% is under a pixel. The dead centre is never less than a
        // pixel and a half, so "no curl" (the centre since 2026-12-12; "all
        // current" until then) is the centre pixel and the eight around it
        // rather than one pixel.
        const cx = sq.left + surface.clientLeft + R;
        const cy = sq.top + surface.clientTop + surface.clientHeight / 2;
        const tap = async (x, y) => {
          for (const t of ['pointerdown', 'pointerup']) {
            surface.dispatchEvent(new w.PointerEvent(t, { bubbles: true, pointerId: 1, button: 0, isPrimary: true, clientX: cx + x, clientY: cy + y }));
          }
          await sleep(60);
        };
        const padTop = rect(ar).top;
        await tap(R, 0); // the rim's right edge: all current
        const rim = w.__store.angle === 90 && w.__store.flowAmount === 1 && vis(sw) && !('gate' in sw.dataset);
        await tap(1, 0); // one pixel right of the centre: the dead centre
        const onePx = w.__store.angle === 90 && w.__store.flowAmount === 0 && !vis(sw) && sw.dataset.gate === 'flow';
        // Flow mode, ungated at the column's foot, rises into the cell right
        // under the pad; the pad itself does not move.
        const modeUnder = vis(mr) && Math.abs(rect(ar).top - padTop) < 0.5 && Math.abs(rect(mr).top - rect(ar).bottom) <= 2 &&
          Math.abs(rect(mr).left + 4 - rect(cap).left) <= 6;
        await tap(-1, 1);
        const diagPx = w.__store.angle === 90 && w.__store.flowAmount === 0;
        await tap(0, 6);
        const out = w.__store.angle === 180 && w.__store.flowAmount === 0.25 && vis(sw);
        const modeFoot = vis(mr) && Math.abs(rect(ar).top - padTop) < 0.5 && rect(sw).top >= rect(ar).bottom - 1 && rect(mr).top >= rect(sw).bottom - 1;
        w.chrome.storage.local.set({ angle: 0, flowAmount: 0.5 });
        await sleep(80);
        check(
          `in the strip the round pad plays at ${Math.round(sq.width)} px: the rim’s right edge is 90° with curl 1 (the scale · speed pad live beneath it); one pixel from the centre, straight or diagonal, is still the dead centre — 90° kept, curl 0 (the scale · speed pad folds away beneath it, flow mode rises to sit right under the round pad, and the round pad stays put) — and six pixels below it is 180° at curl 0.25, the scale · speed pad back and flow mode under it again`,
          rim && modeUnder && onePx && diagPx && out && modeFoot
        );
      }
    }
    {
      // A lane label is one line: the label column is sized to the widest
      // ("follow motion"), so nothing wraps under its neighbours. A pad's
      // label is the exception (round 10): its row is two cells tall, so
      // "zoom · twist" takes two lines in a narrower label column, which
      // is what fits the square and the fields into a 204 px column.
      const labels = [...c.querySelectorAll('.row > label')].filter(vis);
      const wrapped = labels
        .filter((l) => !l.closest('.pad-row'))
        .filter((l) => l.scrollWidth > l.clientWidth + 0.5 || rect(l).height > 18)
        .map((l) => l.textContent);
      const padLabels = labels.filter((l) => l.closest('.pad-row'));
      const padCut = padLabels
        .filter((l) => l.scrollWidth > l.clientWidth + 0.5 || rect(l).height > 34)
        .map((l) => l.textContent);
      check(
        `at ${width} px every lane label sits on one line, and a pad’s on at most two inside its two-cell row (${[...wrapped, ...padCut].join(', ') || 'all do'}; pad labels ${padLabels.map((l) => `${l.textContent} ${Math.round(rect(l).height)} px`).join(', ')})`,
        wrapped.length === 0 && padCut.length === 0 && padLabels.length === 8 &&
          padLabels.map((l) => l.textContent).join() === 'ribbons · passes,direction · curl,scale · speed,drift,zoom · twist,split,dry · wash,wobble'
      );
    }
    {
      // The Audio column (round 9): one effect, no caption. The header and
      // its status line take the first two lane cells; since round 11 the
      // handles beneath it are three rows — mix (one cell), the dry · wash
      // pad and the wobble pad (two cells each, a 50 px square) — cells
      // three to seven of eight, in the header's own column.
      const rows = AUDIO_HANDLES.map((k) => q(`.row[data-key="${k}"]`));
      const [mixRow, voiceRow, warbleRow] = rows;
      const ah = rect(q('#section-audio'));
      const tops = rows.map((el) => rect(el).top);
      const pads = [voiceRow, warbleRow];
      const squares = pads.map((el) => rect(el.querySelector('.pad')));
      const inRow = pads.every((el) => {
        const rr = rect(el);
        return [...el.querySelectorAll('*')].filter(vis).every((x) => rect(x).left >= rr.left - 0.5 && rect(x).right <= rr.right + 0.5);
      });
      check(
        `at ${width} px the Audio column is its header (two cells, with the status line), then mix and two pads — dry · wash above wobble, each spanning two lane rows (${pads.map((el) => Math.round(rect(el).height)).join(', ')} px, squares ${squares.map((r) => Math.round(r.width)).join(', ')} px) — straight beneath it, with no caption and no collision, every part of each pad inside its row`,
        rows.every(vis) && rows.every((el) => !el.closest('.group')) &&
          voiceRow.dataset.pad === 'voice' && warbleRow.dataset.pad === 'warble' && !mixRow.classList.contains('pad-row') &&
          rows.every((el) => Math.abs(rect(el).left + 4 - ah.left) <= 6) &&
          tops[0] >= ah.bottom - 1 && Math.abs(tops[0] - cr.top - 56) <= 3 &&
          Math.abs(rect(mixRow).height - 28) < 1 && Math.abs(tops[1] - tops[0] - 28) <= 1 && Math.abs(tops[2] - tops[1] - 56) <= 1 &&
          pads.every((el) => Math.abs(rect(el).height - 56) < 1) &&
          squares.every((r, i) => Math.abs(r.width - 50) < 1 && Math.abs(r.height - 50) < 1 && r.top >= rect(pads[i]).top - 0.5 && r.bottom <= rect(pads[i]).bottom + 0.5) &&
          inRow && rect(warbleRow).bottom <= cr.bottom + 1 &&
          pads.every((el) => {
            const l = el.querySelector('label');
            return l.scrollWidth <= l.clientWidth + 1 && rect(l).top >= rect(el).top - 0.5 && rect(l).bottom <= rect(el).bottom + 0.5;
          }) &&
          !q('#controls .group[data-section="audio"]:not(.engine)')
      );
    }
    check(
      `at ${width} px the global block is a cluster at the left: A/B, the mediums, the presets and the prefs, all in view`,
      ['#ab', '.chips', '#presets', '#prefs'].every((s) => {
        const r = rect(q(s));
        return r.width > 0 && r.right <= cr.left && r.top >= 0 && r.bottom <= w.innerHeight;
      }) && !!q('#panelHome') && rect(q('#panelHome')).width > 0
    );
    // The guard the prefs overlap escaped (John's screenshot, 2026-10-12):
    // not only the cluster's containers but everything inside them must
    // stay left of the lane.
    const crossing = clusterCrossing(d);
    check(
      `at ${width} px nothing in the cluster crosses into the lane (${crossing.join(', ') || 'nothing'})`,
      crossing.length === 0
    );
    sortWidth[width] = rect(q('.row[data-key="threshold"]')).width;
    if (!first) {
      f.remove();
      continue;
    }
    const fold = q('#strip-fold');
    check(
      'the fold button shows in the strip’s top-right corner, offering to fold (▾)',
      vis(fold) && fold.textContent === '▾' && rect(fold).right <= w.innerWidth && rect(fold).top < 30 && rect(fold).left > w.innerWidth - 60
    );
    check('no help column: the bubble is hidden at rest in the strip too', q('#tooltip').hidden);
    // Hovering a row in the strip puts the bubble beside it, inside the frame.
    q('.row[data-key="decay"]').dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true }));
    await sleep(420);
    {
      const tipR = rect(q('#tooltip'));
      const rowR = rect(q('.row[data-key="decay"]'));
      check(
        'in the strip a hovered row’s bubble stays inside the frame and beside the row',
        !q('#tooltip').hidden && tipR.top >= 0 && tipR.bottom <= w.innerHeight + 0.5 && tipR.left >= 0 && tipR.right <= w.innerWidth + 0.5 &&
          (tipR.bottom <= rowR.top + 1 || tipR.top >= rowR.bottom - 1)
      );
    }
    c.dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true }));
    await sleep(320);
    // The chip captions still jump. With four columns the Audio header is
    // already in the lane's view at 1280, so the jump flashes it in place
    // (and would scroll the lane to it, were an engine unfolded before it).
    d.querySelector('.chip[data-key="audioEnabled"] .chip-name').click();
    let flashed = false;
    for (let i = 0; i < 60 && !flashed; i++) {
      await sleep(30);
      flashed = d.getElementById('section-audio').classList.contains('flash');
    }
    {
      const ah = rect(q('#section-audio'));
      check(
        `the audio chip’s caption lands on Audio: its header in the lane’s view (lane scrolled ${Math.round(c.scrollLeft)} px), flashing`,
        flashed && ah.left >= cr.left - 1 && ah.right <= cr.right + 1 && d.documentElement.scrollLeft === 0
      );
    }
    c.scrollLeft = 0;
    await sleep(60);
    engineBtn('video').click();
    await sleep(60);
    check(
      'an unfolded engine adds a captioned column, not height',
      c.scrollHeight <= c.clientHeight + 1 &&
        d.documentElement.scrollHeight <= w.innerHeight &&
        vis(q('#controls .group.engine[data-section="video"] .group-cap')) &&
        ['maxRes', 'maxVideos'].every((k) => {
          const r = d.querySelector(`.row[data-key="${k}"]`).getBoundingClientRect();
          return r.height > 0 && r.bottom <= cr.bottom + 1;
        })
    );
    {
      // Round 11, later: with ribbons, sort passes and flow mode out of it,
      // the Video engine is six rows under its caption — seven of eight
      // cells, ONE column, every row in the caption's column and inside the
      // lane (it took two columns while it held nine). Since 2026-12-12
      // (John: "Edges to the engine") seven rows, edges second, right under
      // sort by: with the caption, all eight cells, still ONE column.
      const ecap = q('#controls .group.engine[data-section="video"] .group-cap');
      const erows = ['sortKey', 'edgeGate', 'maxRes', 'maxVideos', 'keyframe', 'resetMinS', 'resetMaxS'].map((k) => q(`.row[data-key="${k}"]`));
      const evis = [...q('#controls .group.engine[data-section="video"]').querySelectorAll('.row')].filter(vis);
      check(
        `the open Video engine is one column: its caption and seven rows, edges second right under sort by, all in the caption’s column and inside the lane, nothing spilled (${erows.map((el) => Math.round(rect(el).left - rect(ecap).left)).join(', ')} px from the caption; the last ends ${Math.round(rect(erows[erows.length - 1]).bottom)} ≤ ${Math.round(cr.bottom)})`,
        erows.every(vis) && evis.length === 7 && evis.every((el, i) => el === erows[i]) &&
          erows.every((el) => Math.abs(rect(el).left + 4 - rect(ecap).left) <= 6) &&
          erows.every((el, i) => i === 0 || rect(el).top >= rect(erows[i - 1]).bottom - 1) &&
          Math.abs(rect(erows[1]).top - rect(erows[0]).bottom) <= 2 &&
          rect(ecap).bottom <= rect(erows[0]).top + 1 && rect(erows[erows.length - 1]).bottom <= cr.bottom + 1 &&
          c.scrollHeight <= c.clientHeight + 1
      );
    }
    engineBtn('video').click();
    await sleep(60);
    // Gates hide rows in the strip too, and the column closes up.
    const fbToggle = d.querySelector('.row[data-key="feedbackVideo"] input');
    fbToggle.checked = false;
    fbToggle.dispatchEvent(new w.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'feedback off in the strip (through its hidden switch): the transform pads fold away, the feedback column stays off the face',
      !vis(d.querySelector('.row[data-key="feedbackVideo"]')) && !vis(d.querySelector('.row[data-key="decay"]')) &&
        !vis(d.querySelector('.row[data-key="driftX"]')) && c.scrollHeight <= c.clientHeight + 1
    );
    fbToggle.checked = true;
    fbToggle.dispatchEvent(new w.Event('input', { bubbles: true }));
    await sleep(60);
    f.remove();
  }
  check(
    `the effect columns spread with the width: the sort column is wider at 1920 px than at 1280 (${WIDTHS.map((x) => Math.round(sortWidth[x])).join(' · ')} px)`,
    sortWidth[1920] > sortWidth[1280] + 40 && WIDTHS.every((x, i) => i === 0 || sortWidth[x] >= sortWidth[WIDTHS[i - 1]] - 0.5)
  );

  // -- the strip at rest: the rail, RAIL_HEIGHT tall, at laptop-to-desktop widths --
  for (const width of WIDTHS) {
    const first = width === WIDTHS[0];
    const f = await bootFrame('./panel-frame.html?layout=strip', width, RAIL_HEIGHT);
    const w = f.contentWindow;
    const d = w.document;
    const q = (s) => d.querySelector(s);
    const rect = (el) => el.getBoundingClientRect();
    const vis = (el) => !!el && el.getClientRects().length > 0;
    check(`the frame really is ${width} × ${RAIL_HEIGHT}`, w.innerWidth === width && w.innerHeight === RAIL_HEIGHT);
    const targets = [
      '#ab',
      ...['video', 'images', 'textScramble', 'audioEnabled'].map((k) => `.chip[data-key="${k}"] .chip-toggle`),
      '#preset-default',
      ...['A', 'B', 'C'].map((k) => `.btn.slot[data-slot="${k}"]`),
      '#preset-save',
      '#strip-fold',
    ];
    const missing = targets.filter((s) => !q(s));
    check(`at ${width} px the rail's targets all exist (${missing.join(', ') || 'all'})`, missing.length === 0);
    const present = targets.filter((s) => q(s));
    check(
      `at ${width} px the rail is one line: the A/B, the four chips, the presets and the fold button, all in view and vertically aligned`,
      present.every((s) => vis(q(s)) && rect(q(s)).top >= -0.5 && rect(q(s)).bottom <= w.innerHeight + 0.5) &&
        (() => {
          const mids = present.map((s) => (rect(q(s)).top + rect(q(s)).bottom) / 2);
          return Math.max(...mids) - Math.min(...mids) <= 4;
        })()
    );
    const small = present.filter((s) => rect(q(s)).height < 26 - 0.5).map((s) => `${s} ${Math.round(rect(q(s)).height)}px`);
    check(`at ${width} px every target on the rail is at least 26 px tall (${small.join(', ') || 'all are'})`, small.length === 0);
    const sc = q('#scroll');
    const spill = [...sc.querySelectorAll('*')]
      .filter((el) => el.getClientRects().length && rect(el).width > 0)
      .filter((el) => rect(el).right > w.innerWidth + 0.5 || rect(el).bottom > w.innerHeight + 0.5 || rect(el).top < -0.5)
      .map((el) => el.id || el.className || el.tagName);
    check(
      `at ${width} px nothing overflows the rail (${spill.slice(0, 4).join(', ') || 'nothing'})`,
      spill.length === 0 && d.documentElement.scrollWidth <= w.innerWidth && d.documentElement.scrollHeight <= w.innerHeight
    );
    check(
      `at ${width} px the fold button (26 × 26) offers to unfold (▴) at the rail’s right end`,
      q('#strip-fold').textContent === '▴' && rect(q('#strip-fold')).left > w.innerWidth - 60 &&
        Math.abs(rect(q('#strip-fold')).width - 26) < 1 && Math.abs(rect(q('#strip-fold')).height - 26) < 1
    );
    if (!first) {
      f.remove();
      continue;
    }
    check(
      'the rail hides the sections, the prefs and the A/B’s caption',
      !vis(q('#controls')) && !vis(q('#prefs')) && !vis(q('.ab .ab-say'))
    );
    check('the rail’s empty space says it can be pressed (pointer cursor, a title on the masthead)', w.getComputedStyle(q('#scroll')).cursor === 'pointer' && /unfold/.test(q('.masthead').title));
    // Click anywhere that is not a control: the panel asks the strip to unfold.
    const toggles = [];
    const onMsg = (e) => {
      if (e.source === w && e.data?.type === 'deflection:strip' && e.data.op === 'toggle') toggles.push(1);
    };
    window.addEventListener('message', onMsg);
    const clickOn = async (el) => {
      const n = toggles.length;
      el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
      await sleep(60);
      return toggles.length - n;
    };
    check('a click on the rail’s background asks the strip to unfold (one toggle)', (await clickOn(q('#scroll'))) === 1);
    check('a click on the title counts as empty: it unfolds too', (await clickOn(q('h1'))) === 1);
    check('a click on a chip pill does not unfold (the chip does its own work)', (await clickOn(q('.chip[data-key="images"] .chip-toggle'))) === 0);
    await clickOn(q('.chip[data-key="images"] .chip-toggle')); // put it back
    check('a click on a chip name does not unfold either', (await clickOn(q('.chip[data-key="video"] .chip-name'))) === 0);
    q('#preset-save').click();
    await sleep(40);
    q('#scroll').dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, isPrimary: true }));
    const savedClicks = await clickOn(q('#scroll'));
    check(
      'in save mode a press on the background only cancels the save; it does not also unfold',
      savedClicks === 0 && !q('#presets').classList.contains('saving')
    );
    check('the fold button asks once (its own click, not the background’s too)', (await clickOn(q('#strip-fold'))) === 1);
    window.removeEventListener('message', onMsg);
    q('#ab').dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true }));
    await sleep(420);
    check('no hover help in the rail: there is no room for a bubble', q('#tooltip').hidden);
    // The A/B still works on the rail.
    q('#ab').click();
    await sleep(90);
    check('the rail’s A/B latches', w.__store.enabled === false && !q('#ab').classList.contains('on'));
    q('#ab').click();
    await sleep(90);
    f.remove();
  }

  // -- the window: the layout follows its shape (round 4b) --
  // No ?layout param: wide (≥ 900 px, ≥ 2:1) is the mixer, anything else
  // the column, and a resize repaints it live — the engine disclosure moves
  // up into the section header and back down into its group.
  {
    const layoutOf = (f) => f.contentWindow.document.documentElement.dataset.layout;
    const where = (f) => {
      const d = f.contentWindow.document;
      const inHead = !!d.querySelector('#section-video .group-head.disclosure');
      const inGroup = !!d.querySelector('.group.engine[data-section="video"] > .group-head.disclosure');
      return inHead && !inGroup ? 'head' : inGroup && !inHead ? 'group' : 'both/neither';
    };
    const wide = await bootFrame('./panel-frame.html', 1000, 320);
    check(
      'a window booted wide (1000 × 320) is the mixer, its engine disclosure in the section header',
      layoutOf(wide) === 'mixer' && where(wide) === 'head'
    );
    wide.remove();
    const f = await bootFrame('./panel-frame.html', 700, 700);
    check(
      'a window booted square (700 × 700) is the column, its engine disclosure heading its group',
      layoutOf(f) === undefined && where(f) === 'group'
    );
    // The media query's change event lands a frame or two after the resize,
    // later under load: poll for the expected state instead of sleeping.
    const resize = async (w, h, settled) => {
      f.style.width = `${w}px`;
      f.style.height = `${h}px`;
      const deadline = Date.now() + 2000;
      while (!settled() && Date.now() < deadline) await sleep(40);
    };
    await resize(1000, 320, () => layoutOf(f) === 'mixer' && where(f) === 'head');
    check(
      'dragged wide (700 × 700 → 1000 × 320), the same page turns mixer and the disclosure moves up',
      layoutOf(f) === 'mixer' && where(f) === 'head'
    );
    await resize(700, 700, () => layoutOf(f) === undefined && where(f) === 'group');
    check(
      'dragged back (→ 700 × 700), it is the column again and the disclosure returns to its group',
      layoutOf(f) === undefined && where(f) === 'group'
    );
    // The disclosure still works wherever it lives: unfold, fold, nothing lost.
    const disc = f.contentWindow.document.getElementById('group-video-engine');
    disc.click();
    await sleep(60);
    const opened = f.contentWindow.__store.engineOpen?.video === true;
    disc.click();
    await sleep(60);
    check(
      'after the round trip the disclosure still folds and unfolds its engine',
      opened && f.contentWindow.__store.engineOpen?.video === false
    );
    f.remove();
  }

  // -- the side panel at its narrowest: 320 px --
  for (const width of [320, 360, 420]) {
    const f = await bootFrame('./panel-frame.html', width, 720);
    const w = f.contentWindow;
    const d = w.document;
    const sc = d.getElementById('scroll');
    const fits = () =>
      d.documentElement.scrollWidth <= w.innerWidth &&
      sc.scrollWidth <= sc.clientWidth &&
      [...sc.querySelectorAll('*')].every((el) => {
        if (!el.getClientRects().length) return true;
        const r = el.getBoundingClientRect();
        return r.right <= sc.getBoundingClientRect().right + 0.5;
      });
    const atRest = fits();
    d.getElementById('preset-default').click(); // brings out undo
    await sleep(60);
    d.getElementById('preset-save').click(); // save mode: the widest preset row
    await sleep(60);
    const saving = fits();
    d.getElementById('preset-cancel').click();
    await sleep(40);
    const withUndo = fits() && !d.getElementById('preset-undo').hidden;
    check(`at ${width} px nothing overflows: at rest, in save mode, with undo showing`, atRest && saving && withUndo);
    const clip = tipsThatClip(d);
    check(`at ${width} px every tip fits the bubble’s budget (${clip.join(', ') || 'all fit'})`, clip.length === 0);
    f.remove();
  }
}

// --- run --------------------------------------------------------------------

(async () => {
  status.innerHTML = '';
  try {
    tier1();
  } catch (e) {
    check(`tier 1 crashed (${e.message})`, false);
  }
  try {
    await new Promise((resolve, reject) => {
      const deadline = Date.now() + 8000;
      const poll = () => {
        try {
          if (frame.contentWindow?.__panelReady) return resolve();
        } catch (e) {
          return reject(e);
        }
        if (Date.now() > deadline) return reject(new Error('panel frame never booted'));
        setTimeout(poll, 50);
      };
      poll();
    });
    win = frame.contentWindow;
    doc = win.document;
    store = win.__store;
    await tier2();
  } catch (e) {
    check(`tier 2 crashed (${e.message})`, false);
  }
  try {
    await tier3();
  } catch (e) {
    check(`tier 3 crashed (${e.message})`, false);
  }
  const done = document.createElement('div');
  done.id = 'done';
  done.textContent = `COMPLETE: ${passCount} passed, ${failCount} failed`;
  done.className = failCount === 0 ? 'pass' : 'fail';
  status.appendChild(done);
})();
