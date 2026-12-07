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
// Run: python3 test/serve.py  →  http://localhost:8437/test/harness/panel.html

import { DEFAULTS } from '../../source/content/params.js';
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
// flow · feedback · engine, and Audio is one effect — five handles with no
// group, then the engine; round 10: transform, the two pads that move the
// trail and the mirrors that fold the output, then colour, the hue and the
// channel split, between feedback and the engine), in render order: rows
// that sit above the groups,
// then each group's rows. Key → the player's label.
const LAYOUT = {
  video: {
    loose: [],
    groups: [
      ['sort', ['threshold', 'sortKey', 'temperature', 'edgeGate', 'motionGate']],
      ['flow', ['angle', 'flowAmount', 'flowScale', 'flowSpeed']],
      ['feedback', ['feedbackVideo', 'decay', 'feedbackBlend', 'feedbackMix', 'keyframe']],
      ['transform', ['driftX', 'driftY', 'feedbackTwist', 'feedbackZoom', 'mirror', 'mirrorAngle']],
      ['colour', ['hueShift', 'splitX', 'splitY']],
      ['engine', ['streak', 'passes', 'maxRes', 'maxVideos', 'flowMode', 'resetMinS', 'resetMaxS']],
    ],
  },
  audio: {
    loose: ['audioMix', 'audioDirect', 'audioFbDecay', 'audioFbReturn', 'audioFbWobble'],
    groups: [
      ['grain', ['audioGrain', 'audioGrainSize', 'audioGrainScatter', 'audioGrainPitch', 'audioGrainHold']],
      [
        'engine',
        [
          'audioFeedback', 'audioBodyMix', 'audioSustain', 'audioDrive', 'audioMaxTaps',
          'audioFbClear', 'audioFbClearS', 'audioFbClearMinS', 'audioFbClearMaxS',
        ],
      ],
    ],
  },
};
const LABELS = {
  threshold: 'amount', sortKey: 'sort by', angle: 'direction', flowAmount: 'flow', temperature: 'jitter', streak: 'ribbons',
  feedbackVideo: 'feedback', decay: 'trail', driftX: 'drift', driftY: 'drift', motionGate: 'follow motion',
  feedbackBlend: 'blend', feedbackMix: 'blend amount',
  edgeGate: 'edges', mirror: 'mirrors', mirrorAngle: 'mirror angle',
  hueShift: 'hue', splitX: 'split', splitY: 'split',
  keyframe: 'clear buffer', passes: 'sort passes', maxRes: 'max res', maxVideos: 'max videos',
  flowMode: 'flow mode', flowScale: 'flow scale', flowSpeed: 'flow speed',
  resetMinS: 'clear min s', resetMaxS: 'clear max s',
  audioMix: 'mix', audioBodyMix: 'body amount', audioSustain: 'ring time', audioDrive: 'drive',
  audioFeedback: 'smear', audioFbDecay: 'tail', audioFbReturn: 'level', audioFbWobble: 'wobble',
  audioDirect: 'dry', audioMaxTaps: 'max sources', audioFbClear: 'smear clear', audioFbClearS: 'clear fade s',
  audioFbClearMinS: 'clear min s', audioFbClearMaxS: 'clear max s',
  audioGrain: 'grain', audioGrainSize: 'size', audioGrainScatter: 'scatter', audioGrainPitch: 'pitch', audioGrainHold: 'hold',
};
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
  // reader to the engine to find it.
  check(
    'dry reads as a played control (no "kept for comparison", no "defeats the piece"), and mix points to it as the next knob, not under engine',
    !/comparison|defeats/.test(byKey.audioDirect.tip) && !/under engine/.test(byKey.audioMix.tip) && /dry, the next knob down/.test(byKey.audioMix.tip)
  );
  // The handles round renamed five rows for the result; each tip's first
  // sentence says that result before anything about the machine.
  check(
    'the renamed handles lead with what you see or hear (ribbons, trail, follow motion, level; amount above)',
    byKey.streak.tip.startsWith('How far the ribbons run: the distance a pixel can travel in one frame.') &&
      byKey.decay.tip.startsWith('How long the trail lingers.') &&
      byKey.motionGate.tip.startsWith('How closely the sort follows motion. 0 = the whole picture sorts; 1 = only what moves.') &&
      byKey.audioFbReturn.tip.startsWith('How loud the wash sits under the sound.')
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
  // Sort by (round 8 part 2): the comparison key as a select, luma at rest
  // (the classic, bit for bit), right after amount in the sort column.
  check(
    'sort by: a select over luma · hue · saturation · red · green · blue (the shader’s order), luma at rest, right after amount, tip leading with what you see',
    byKey.sortKey?.type === 'select' && byKey.sortKey.label === 'sort by' &&
      byKey.sortKey.options.join() === 'luma,hue,saturation,red,green,blue' &&
      DEFAULTS.sortKey === 'luma' && byKey.sortKey.group === 'sort' &&
      DEFS.indexOf(byKey.sortKey) === DEFS.indexOf(byKey.threshold) + 1 &&
      byKey.sortKey.tip.startsWith('What decides which pixel climbs. luma = the bright rises; hue = colours stratify into bands;') &&
      /dark barrier still holds/.test(byKey.sortKey.tip) && /Shapes images too/.test(byKey.sortKey.tip)
  );
  // Direction (round 8 part 2): the panel's first knob — an angle in whole
  // degrees that wraps (0–359), 0 at rest. Since round 9 it heads the flow
  // group, right above flow.
  check(
    'direction: a wrapping knob, 0–359 in whole degrees, 0 at rest, first in the flow group with flow right after it, tip naming the four quarters',
    byKey.angle?.type === 'knob' && byKey.angle.wrap === true && byKey.angle.label === 'direction' &&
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
  // hold setup plus everything demoted, and nothing else.
  check(
    'the engines hold exactly their setup plus the demoted keys, in order (ribbons first, flow mode and the clear rhythm; the smear switch first, then the body, sources and the smear clears)',
    DEFS.filter((d) => d.section === 'video' && d.group === 'engine').map((d) => d.key).join() ===
      'streak,passes,maxRes,maxVideos,flowMode,resetMinS,resetMaxS' &&
      DEFS.filter((d) => d.section === 'audio' && d.group === 'engine').map((d) => d.key).join() ===
        'audioFeedback,audioBodyMix,audioSustain,audioDrive,audioMaxTaps,audioFbClear,audioFbClearS,audioFbClearMinS,audioFbClearMaxS'
  );
  // Round 9: the flow's size and pace are handles (John: "impactful enough
  // to be in the main controls"), right under the flow row that gates them.
  check(
    'flow scale and flow speed are handles in the flow group, directly under flow',
    byKey.flowScale.group === 'flow' && byKey.flowSpeed.group === 'flow' &&
      DEFS.indexOf(byKey.flowScale) === DEFS.indexOf(byKey.flowAmount) + 1 &&
      DEFS.indexOf(byKey.flowSpeed) === DEFS.indexOf(byKey.flowScale) + 1
  );
  // Round 9: John's gallery settings are the resting state of the sound.
  check(
    'the audio defaults are John’s gallery settings: body amount 2, dry 0, level 0.75, wobble 0.01, with ring time 12, drive 1 and the smear on at tail 0.999',
    DEFAULTS.audioBodyMix === 2 && DEFAULTS.audioDirect === 0 && DEFAULTS.audioFbReturn === 0.75 && DEFAULTS.audioFbWobble === 0.01 &&
      DEFAULTS.audioSustain === 12 && DEFAULTS.audioDrive === 1 && DEFAULTS.audioFeedback === true && DEFAULTS.audioFbDecay === 0.999
  );
  // -- pads: two numeric keys played as one 2-D surface --
  {
    const padKeys = DEFS.filter((d) => d.pad);
    const pad = PADS.drift;
    check(
      'the drift pad is declared: driftX and driftY both carry pad "drift", PADS.drift names them x and y, labelled drift',
      padKeys.map((d) => `${d.key}:${d.pad}`).join() === 'driftX:drift,driftY:drift,feedbackTwist:spin,feedbackZoom:spin,splitX:split,splitY:split' &&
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
      // The hue: a knob like the direction and the mirror angle, first in
      // the colour group; it stands in for a channel mixer and there is no
      // invert row (John, 2026-12-06: "forget the invert").
      const h = byKey.hueShift;
      check(
        'the hue is declared: a wrapping knob, 0–359 by 1, 0 at rest, first in the colour group, its tip naming the exact swaps at 120 and 240 and what never moves; and there is no invert control',
        h?.type === 'knob' && h.wrap === true && h.min === 0 && h.max === 359 && h.step === 1 && DEFAULTS.hueShift === 0 &&
          h.group === 'colour' && h.label === 'hue' && DEFS.indexOf(x) === DEFS.indexOf(h) + 1 &&
          /120/.test(h.tip) && /240/.test(h.tip) && /red becomes green/.test(h.tip) && /Grey, black and white never move/.test(h.tip) &&
          /images/.test(h.tip) && !DEFS.some((d) => /invert/i.test(d.label) || /invert/i.test(d.key)) &&
          GROUPS.some((g) => g.id === 'colour' && g.section === 'video' && g.title === 'colour') &&
          GROUPS.map((g) => `${g.section}.${g.id}`).join() === 'video.sort,video.flow,video.feedback,video.transform,video.colour,video.engine,audio.grain,audio.engine'
      );
    }
    check(
      'a pad’s two keys are numeric, each a range symmetric about 0 (so the cross is the pad’s centre), and sit next to each other in DEFS, x then y; the drift’s two share one range and step',
      Object.values(PADS).every((p) => {
        const [a, b] = [byKey[p.x], byKey[p.y]];
        const i = DEFS.indexOf(a);
        return (
          numeric.includes(a) && numeric.includes(b) && a.min === -a.max && b.min === -b.max &&
          DEFS[i + 1] === b && a.pad === b.pad && PADS[a.pad] === p
        );
      }) && byKey.driftX.min === byKey.driftY.min && byKey.driftX.max === byKey.driftY.max && byKey.driftX.step === byKey.driftY.step
    );
    check(
      'every pad leads with what you see, carries no changelog, and its keys keep their own tips (they feed the two fields)',
      Object.values(PADS).every(
        (p) => p.tip.length > 20 && !CHANGELOG.test(p.tip) && byKey[p.x].tip !== p.tip && byKey[p.y].tip !== p.tip
      ) && PADS.drift.tip.startsWith('Which way the trail slides') && /up on the picture/i.test(PADS.drift.tip) &&
        PADS.spin.tip.startsWith('The trail grows and turns about the centre') && /clockwise/.test(PADS.spin.tip) &&
        PADS.split.tip.startsWith('Pulls the colours apart') && /red goes the way you push/.test(PADS.split.tip) && /green stays/.test(PADS.split.tip)
    );
  }
  // The clear-buffer trigger (round 8): a counter at 0, a trigger row, never
  // in a preset. Since round 9 it is the feedback group's last row (where
  // John first asked for it), and the feedback switch points down to it.
  check(
    'clear buffer: keyframe is a trigger (a counter resting at 0), the last row of the feedback group, labelled clear buffer, tip leading with what you see',
    DEFAULTS.keyframe === 0 && byKey.keyframe?.type === 'trigger' && byKey.keyframe.label === 'clear buffer' &&
      byKey.keyframe.section === 'video' && byKey.keyframe.group === 'feedback' &&
      DEFS.filter((d) => d.section === 'video' && d.group === 'feedback').at(-1) === byKey.keyframe &&
      byKey.keyframe.tip.startsWith('Wipe the trail to a clean frame right now, on every video.') &&
      byKey.keyframe.tip.endsWith('The random keyframe clock still runs.') && /at once with clear buffer, below/.test(byKey.feedbackVideo.tip) &&
      !/clear buffer, under engine/.test(byKey.feedbackVideo.tip) &&
      fmtValue(byKey.keyframe, 3) === '' && !numeric.includes(byKey.keyframe)
  );
  check('presets never capture or load the clear-buffer counter', PRESET_EXCLUDED.includes('keyframe'));
  {
    // Round 10: the grain layer — Audio's second effect, a captioned group
    // after the five handles. Five stored keys, grain first (it gates the
    // other four), hold a toggle that presets leave alone.
    const g = ['audioGrain', 'audioGrainSize', 'audioGrainScatter', 'audioGrainPitch', 'audioGrainHold'].map((k) => byKey[k]);
    const [amt, size, sc, pt, hold] = g;
    check(
      'the grain layer is declared: grain · size · scatter · pitch · hold, in that order, in Audio’s grain group; grain 0–1 and 0 at rest; size 10–500 ms by 5, 120 at rest; scatter and pitch 0–1; hold a toggle, off at rest',
      g.every((d) => d && d.section === 'audio' && d.group === 'grain') &&
        g.every((d, i) => i === 0 || DEFS.indexOf(d) === DEFS.indexOf(g[i - 1]) + 1) &&
        g.map((d) => d.label).join() === 'grain,size,scatter,pitch,hold' &&
        amt.min === 0 && amt.max === 1 && amt.step === 0.01 && DEFAULTS.audioGrain === 0 &&
        size.min === 10 && size.max === 500 && size.step === 5 && DEFAULTS.audioGrainSize === 120 &&
        sc.min === 0 && sc.max === 1 && pt.min === 0 && pt.max === 1 && DEFAULTS.audioGrainPitch === 0 &&
        DEFAULTS.audioGrainScatter > 0 && DEFAULTS.audioGrainScatter < 0.5 &&
        hold.type === 'toggle' && DEFAULTS.audioGrainHold === false &&
        GROUPS.some((gr) => gr.id === 'grain' && gr.section === 'audio' && gr.title === 'grain' && !gr.collapsible)
    );
    check(
      'the grain tips lead with what you hear: grain says 0 is off and that its grains are made of the finished sound, body and wash (it moved after everything on John’s hearing it, 2026-12-07 — no tip still says the grains reach, feed or strike the body, or that dry passes them raw); scatter names the latest slice and the last three seconds; pitch names the octaves and the fifth; hold says it freezes, stutters, and that presets leave it alone',
      /0 = off/.test(amt.tip) && /finished sound, body and wash/.test(amt.tip) && /milliseconds/.test(size.tip) &&
        /finished sound, body and wash/.test(GROUPS.find((gr) => gr.id === 'grain' && gr.section === 'audio').tip) &&
        ![amt, size, sc, pt, hold, GROUPS.find((gr) => gr.id === 'grain'), SECTIONS.find((se) => se.id === 'audio')].some((d) =>
          /before it reaches the body|feeds? the body|strikes? the body|grains raw|into grains first/i.test(d.tip)
        ) &&
        /latest slice/.test(sc.tip) && /last three seconds/.test(sc.tip) &&
        /octave down/.test(pt.tip) && /octave up/.test(pt.tip) && /fifth/.test(pt.tip) &&
        /Freezes/.test(hold.tip) && /stutters/.test(hold.tip) && /presets leave it alone/.test(hold.tip)
    );
    check(
      'presets never capture or load the grain hold (a gesture, not a look), and nothing else of the grain layer is excluded',
      PRESET_EXCLUDED.join() === 'enabled,keyframe,audioGrainHold'
    );
  }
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
    'the A/B dominates: taller than any other one-line control in the panel, and bigger than the drift pad and the direction dial',
    (() => {
      const r = ab.getBoundingClientRect();
      const p = $('.pad').getBoundingClientRect();
      const k = $('.dial').getBoundingClientRect();
      return (
        [...doc.querySelectorAll('.btn, .chip-toggle, .row:not(.pad-row):not(.knob-row)')].every(
          (el) => el.getBoundingClientRect().height * 1.6 < r.height
        ) && r.width * r.height > 3 * p.width * p.height && r.width * r.height > 3 * k.width * k.height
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
    'each group shows a small caption: sort · flow · feedback · transform · colour · engine in Video; grain · engine in Audio, after its five caption-less handles',
    [...doc.querySelectorAll('#controls .group-head')].map((h) => text(h).replace(/\s*[▸▾]$/, '')).join() ===
      'sort,flow,feedback,transform,colour,engine,grain,engine'
  );
  {
    const engineRows = (sec) =>
      [...doc.querySelectorAll(`#controls .group.engine[data-section="${sec}"] .group-rows > .row`)].flatMap(keysOf);
    check(
      'the rendered engines hold exactly the setup and the demoted keys, in order, beneath their caption',
      engineRows('video').join() === 'streak,passes,maxRes,maxVideos,flowMode,resetMinS,resetMaxS' &&
        engineRows('audio').join() ===
          'audioFeedback,audioBodyMix,audioSustain,audioDrive,audioMaxTaps,audioFbClear,audioFbClearS,audioFbClearMinS,audioFbClearMaxS' &&
        ['video', 'audio'].every(
          (sec) => doc.querySelector(`#controls .group.engine[data-section="${sec}"] .group-rows`).firstElementChild.classList.contains('group-cap')
        )
    );
  }
  check(
    'the rendered labels are the player’s',
    Object.entries(LABELS).every(([k, l]) => text(row(k).querySelector('label')) === l)
  );
  check(
    'no section carries a master row: the chips are the masters, and Audio’s five handles follow its header directly — mix first, no caption between, then grain (its own captioned group) after wobble, then the engine',
    !row('audioEnabled') && !row('textScramble') && !$('#section-text') &&
      $('#section-audio').nextElementSibling === row('audioMix') &&
      LAYOUT.audio.loose.every((k, i, a) => i === 0 || row(k).previousElementSibling === row(a[i - 1])) &&
      LAYOUT.audio.loose.every((k) => row(k).parentElement === $('#controls') && row(k).getClientRects().length > 0) &&
      row('audioFbWobble').nextElementSibling?.dataset.group === 'grain' &&
      row('audioFbWobble').nextElementSibling?.nextElementSibling?.dataset.group === 'engine'
  );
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
  {
    const kr = row('keyframe');
    const kb = kr?.querySelector('button.knob');
    const lastFeedbackRow = [...doc.querySelectorAll('#controls .group[data-section="video"][data-group="feedback"] .group-rows > .row')].at(-1);
    check(
      'the clear-buffer row ends the feedback group, in view with the engines folded, and its knob cell is a "clear" button: no slider, no number field, an empty value cell',
      lastFeedbackRow === kr && !kr.closest('.group.engine') && text(kr.querySelector('label')) === 'clear buffer' &&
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
  fire(row('flowScale'), 'dblclick');
  fire(row('flowSpeed'), 'dblclick');
  await sleep(60);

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
        doc.querySelectorAll('#controls .row.pad-row').length === 3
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

  // -- the colour column (round 10): the hue's knob and the split's pad --
  {
    const group = doc.querySelector('#controls .group[data-section="video"][data-group="colour"]');
    const hueRow = row('hueShift');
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
      'the colour group renders after transform and before the engine: its caption, then the hue — a dial — then splitX and splitY as ONE pad row labelled split, and nothing else',
      !!group && group.previousElementSibling === doc.querySelector('#controls .group[data-section="video"][data-group="transform"]') &&
        group.nextElementSibling?.classList.contains('engine') && text(group.querySelector('.group-head')) === 'colour' &&
        [...group.querySelectorAll('.row')].length === 2 && group.querySelectorAll('.row')[0] === hueRow && group.querySelectorAll('.row')[1] === padRow &&
        !!hueRow.querySelector('.dial') && padRow === row('splitY') && padRow.classList.contains('pad-row') && padRow.dataset.pad === 'split' &&
        text(padRow.querySelector('label')) === 'split' && hueRow.nextElementSibling === padRow
    );
    check(
      'at rest the colour is untouched: hue 0, the split’s dot on the cross at the pad’s centre, fields 0.000 and 0.000, nothing stored',
      !('hueShift' in store) && !('splitX' in store) && !('splitY' in store) && field('hueShift').value === '0' && dotIs(0, 0) &&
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
    type('hueShift', '480');
    field('hueShift').blur();
    await sleep(90);
    const wrapped = store.hueShift === 120 && field('hueShift').value === '120';
    const fb = row('feedbackVideo').querySelector('input');
    fb.checked = false;
    fb.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'a typed hue wraps (480 → 120) and stores as hueShift; with feedback off the colour column stays whole — it is not a feedback effect — its knob and pad live',
      wrapped && shown(group) && shown(group.querySelector('.group-head')) && shown(hueRow) && shown(padRow) && !padRow.hidden &&
        !('gate' in hueRow.dataset) && !('gate' in padRow.dataset) && !field('hueShift').disabled && !field('splitX').disabled
    );
    fb.checked = true;
    fb.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    fire(padRow.querySelector('label'), 'dblclick');
    fire(hueRow, 'dblclick');
    await sleep(90);
    check(
      'double-click puts the split (both axes) and the hue back to 0, the dot home on the cross',
      store.splitX === 0 && store.splitY === 0 && store.hueShift === 0 && dotIs(0, 0) && field('hueShift').value === '0'
    );
  }

  // -- sort by (round 8 part 2): the comparison key, a select after amount --
  {
    const r = row('sortKey');
    const sel = r.querySelector('select');
    check(
      'the sort by row is a select right after amount in the sort group, showing luma at rest',
      !!sel && r.previousElementSibling === row('threshold') && r.closest('.group')?.dataset.group === 'sort' &&
        [...sel.options].map((o) => o.value).join() === 'luma,hue,saturation,red,green,blue' &&
        sel.value === 'luma' && text(r.querySelector('.value')) === 'luma' && !('sortKey' in store)
    );
    sel.value = 'hue';
    sel.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
    check('choosing hue stores sortKey "hue" and the value cell follows', store.sortKey === 'hue' && text(r.querySelector('.value')) === 'hue');
    fire(r.querySelector('label'), 'dblclick');
    await sleep(60);
    check('double-clicking sort by puts luma back', store.sortKey === 'luma' && sel.value === 'luma');
    win.chrome.storage.local.set({ sortKey: 'saturation' });
    await sleep(60);
    check('a sortKey written elsewhere is followed', sel.value === 'saturation' && text(r.querySelector('.value')) === 'saturation');
    // Leave hue for the presets below to capture.
    sel.value = 'hue';
    sel.dispatchEvent(new win.Event('input', { bubbles: true }));
    await sleep(60);
  }

  // -- direction (round 8 part 2): the knob, a rotary over a hidden holder --
  {
    const r = row('angle');
    const dial = r.querySelector('.dial');
    const holder = r.querySelector('input[type=range]');
    const turn = () => dial.querySelector('.dial-pointer').getAttribute('transform');
    check(
      'the direction row is a knob heading the flow group, right above flow: a focusable dial (role slider) over a hidden range holder, one typed field',
      r.classList.contains('knob-row') && text(r.querySelector('label')) === 'direction' &&
        r.previousElementSibling === null && r.closest('.group')?.dataset.group === 'flow' && r.nextElementSibling === row('flowAmount') &&
        dial?.getAttribute('role') === 'slider' && dial.tabIndex === 0 && shown(dial) &&
        holder?.hidden && holder.dataset.for === 'angle' && slider('angle') === holder &&
        !!field('angle') && r.children.length === 3 &&
        !!dial.querySelector('.dial-zero') && !!dial.querySelector('.dial-ring')
    );
    const dr = dial.getBoundingClientRect();
    const rr = r.getBoundingClientRect();
    check(
      `in the column the dial is a ~40 px circle inside its row (${Math.round(dr.width)} × ${Math.round(dr.height)} px)`,
      Math.abs(dr.width - 40) < 1 && Math.abs(dr.height - 40) < 1 && dr.top >= rr.top - 0.5 && dr.bottom <= rr.bottom + 0.5
    );
    check(
      'at rest it reads 0: the field shows 0, the pointer stands at the top, nothing stored',
      field('angle').value === '0' && /^rotate\(0 20 20\)$/.test(turn()) && dial.getAttribute('aria-valuenow') === '0' &&
        !('angle' in store)
    );
    // A drag: vertical travel, up = clockwise, 1° per 2 px.
    const drag = async (dy, opts = {}) => {
      const b = dial.getBoundingClientRect();
      const x = b.left + b.width / 2;
      const y = b.top + b.height / 2;
      pointer(dial, 'pointerdown', { clientX: x, clientY: y, ...opts });
      for (let i = 1; i <= 4; i++) pointer(dial, 'pointermove', { clientX: x, clientY: y - (dy * i) / 4, ...opts });
      pointer(dial, 'pointerup', { clientX: x, clientY: y - dy, ...opts });
      await sleep(60);
    };
    await drag(100);
    check(
      `dragging 100 px up turns it 50° clockwise: stored, shown and drawn (${store.angle})`,
      store.angle === 50 && field('angle').value === '50' && /^rotate\(50 20 20\)$/.test(turn())
    );
    await drag(40, { shiftKey: true });
    check(`shift is fine: 40 px up with shift adds 5° (${store.angle})`, store.angle === 55);
    await drag(-120);
    check(`dragging down turns it back, and past 0 it comes round: 55 − 60 → 355 (${store.angle})`, store.angle === 355);
    type('angle', '359');
    field('angle').blur();
    await sleep(60);
    await drag(4);
    check(`and past 359 it comes round the other way: 359 + 2 → 1 (${store.angle})`, store.angle === 1);
    const typed = type('angle', '450');
    press(typed, 'Enter');
    await sleep(60);
    check(
      `a typed 450 wraps to 90 rather than clamping, and the row flashes (${store.angle})`,
      store.angle === 90 && field('angle').value === '90' && r.classList.contains('flash') && /^rotate\(90 20 20\)$/.test(turn())
    );
    press(type('angle', '-30'), 'Enter');
    await sleep(60);
    check(`a typed −30 wraps to 330 (${store.angle})`, store.angle === 330 && field('angle').value === '330');
    press(type('angle', '359'), 'Enter');
    await sleep(60);
    dial.focus();
    press(dial, 'ArrowUp');
    await sleep(60);
    const upWrap = store.angle === 0;
    press(dial, 'ArrowDown');
    await sleep(60);
    const downWrap = store.angle === 359;
    press(dial, 'ArrowRight', { shiftKey: true });
    await sleep(60);
    const shifted = store.angle === 9;
    dial.blur();
    check(
      'on the focused dial the arrows turn it and wrap: ↑ from 359 → 0, ↓ from 0 → 359, shift+→ from 359 → 9',
      upWrap && downWrap && shifted
    );
    press(type('angle', '359'), 'ArrowUp');
    await sleep(60);
    check(`the typed field’s ↑ wraps too: 359 → 0 (${store.angle})`, store.angle === 0 && field('angle').value === '0');
    field('angle').blur();
    press(type('angle', '200'), 'Enter');
    await sleep(60);
    fire(r.querySelector('label'), 'dblclick');
    await sleep(60);
    const byName = store.angle === 0 && r.classList.contains('flash');
    press(type('angle', '200'), 'Enter');
    await sleep(60);
    fire(dial, 'dblclick');
    await sleep(60);
    check('double-clicking the name, or the dial, puts it back to 0', byName && store.angle === 0 && field('angle').value === '0');
    win.chrome.storage.local.set({ angle: 270 });
    await sleep(60);
    check('an angle written elsewhere is followed: field and pointer', field('angle').value === '270' && /^rotate\(270 20 20\)$/.test(turn()));

    // Flow mode is also the direction's quantizer, so it stays in reach
    // while the direction is off 0 even with flow at 0; the rest of the
    // flow's shape still waits for flow.
    const flowWas = store.flowAmount ?? DEFAULTS.flowAmount;
    press(type('flowAmount', '0'), 'Enter');
    await sleep(60);
    const turnedOpen = !row('flowMode').dataset.gate && row('flowScale').dataset.gate === 'flow';
    press(type('angle', '0'), 'Enter');
    await sleep(60);
    const restClosed = row('flowMode').dataset.gate === 'flow' && row('flowScale').dataset.gate === 'flow';
    check(
      'with flow at 0, flow mode stays live while the direction is turned (it picks 45° steps or the glide) and gates again at 0; flow scale waits for flow',
      turnedOpen && restClosed
    );
    press(type('flowAmount', String(flowWas)), 'Enter');
    await sleep(60);
    field('flowAmount').blur();
    // Leave 135 for the presets below to capture.
    press(type('angle', '135'), 'Enter');
    field('angle').blur();
    await sleep(60);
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
    'save mode then a slot writes presets.A with every parameter but the A/B (drift in the stored sense: the pad left view x −0.0025, so driftX +0.0025, not the view)',
    !!store.presets?.A &&
      store.presets.A.threshold === 0.58 &&
      store.presets.A.passes === 30 &&
      !('enabled' in store.presets.A) &&
      !('keyframe' in store.presets.A) &&
      !('audioGrainHold' in store.presets.A) &&
      store.presets.A.audioGrain === DEFAULTS.audioGrain &&
      store.presets.A.driftX === 0.0025 &&
      store.presets.A.driftY === 0.0025 &&
      store.presets.A.sortKey === 'hue' &&
      store.presets.A.angle === 135 &&
      Object.keys(store.presets.A).length === DEFS.length - PRESET_EXCLUDED.length &&
      store.presets.B === null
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
  {
    // The grain hold is a gesture too (round 10): a held sound must survive
    // a preset load and "default", and a preset that carries a hold
    // (hand-edited) must not freeze anything.
    win.chrome.storage.local.set({ audioGrainHold: true, presets: { ...store.presets, C: { ...store.presets.A, audioGrainHold: false, audioGrain: 0.4 } } });
    await sleep(40);
    slot('C').click();
    await sleep(90);
    const heldThroughLoad = store.audioGrainHold === true && store.audioGrain === 0.4;
    btnDefault.click();
    await sleep(90);
    const heldThroughDefault = store.audioGrainHold === true && store.audioGrain === DEFAULTS.audioGrain;
    win.chrome.storage.local.set({ audioGrainHold: false, presets: { ...store.presets, C: { ...store.presets.A, audioGrainHold: true } } });
    await sleep(40);
    slot('C').click();
    await sleep(90);
    const notFrozenByLoad = store.audioGrainHold === false;
    btnDefault.click();
    await sleep(90);
    win.chrome.storage.local.set({ presets: { ...store.presets, C: null } });
    await sleep(40);
    check(
      'the grain hold is left alone by presets: a held sound stays held through a load and through "default" (the rest of the grain layer loads), and a preset that carries a hold does not freeze anything',
      heldThroughLoad && heldThroughDefault && notFrozenByLoad && store.presetBase === 'default'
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
    'audio off: the section hides its five handles and its engine, disables the fields, and says which chip brings it back',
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
    'audio on: the five handles and the engine (unfolded here) return and the note goes',
    LAYOUT.audio.loose.every((k) => shown(row(k)) && !row(k).hidden && !field(k).disabled) &&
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
  check('a live row is shown, enabled and carries no gate', shown(row('decay')) && !row('decay').hidden && !('gate' in row('decay').dataset) && !slider('decay').disabled);
  await setToggle('feedbackVideo', false);
  check(
    'feedback off: every feedback knob hides, motion gate and the blend included, and the feedback switch stays as the header',
    ['motionGate', 'decay', 'driftX', 'driftY', 'resetMinS', 'resetMaxS', 'feedbackBlend', 'feedbackMix'].every((k) => gateSays(k, 'feedback')) &&
      shown(row('feedbackVideo')) && groupShown('video', 'feedback')
  );
  // Round 9: the two gates sit in sort. Follow motion still reads the trail,
  // so it hides with feedback; edges reads the frame, so it stays — and the
  // clear-buffer button, the feedback group's last row, goes with its switch.
  check(
    'feedback off: in sort, follow motion hides (its gate is still feedback) while edges and the rest stay; the where group is gone; clear buffer hides with its group’s knobs',
    gateSays('motionGate', 'feedback') && ['threshold', 'sortKey', 'temperature', 'edgeGate'].every((k) => shown(row(k)) && !row(k).hidden) &&
      groupShown('video', 'sort') && !doc.querySelector('#controls .group[data-group="gate"]') &&
      row('keyframe').hidden && row('keyframe').dataset.gate === 'feedback'
  );
  await setToggle('feedbackVideo', true);
  // The clear timings live in the engine: gated by feedback all the same,
  // and handed back (ungated) when it returns, however the engine folds.
  const ungated = (k) => !row(k).hidden && !('gate' in row(k).dataset) && !row(k).querySelector('input, select').disabled;
  check(
    'feedback on: the knobs unfold beneath the switch, and the clear timings in the engine are handed back',
    ['decay', 'driftX', 'motionGate', 'feedbackBlend', 'feedbackMix'].every((k) => shown(row(k))) && ['resetMinS', 'resetMaxS'].every(ungated)
  );
  type('flowAmount', '0');
  field('flowAmount').blur();
  await sleep(60);
  check(
    'flow at 0: flow scale and flow speed hide right under it, flow mode in the engine; flow and the direction stay, and the flow group with them',
    ['flowMode', 'flowScale', 'flowSpeed'].every((k) => gateSays(k, 'flow')) && shown(row('flowAmount')) && shown(row('angle')) && groupShown('video', 'flow')
  );
  fire(row('flowAmount'), 'dblclick');
  await sleep(60);
  check(
    'flow back up: scale and speed are back in view beneath it, and flow mode is ungated again (in the engine, where the fold decides whether it shows)',
    ['flowScale', 'flowSpeed'].every((k) => shown(row(k)) && ungated(k)) && ungated('flowMode') &&
      row('flowAmount').nextElementSibling === row('flowScale') && row('flowScale').nextElementSibling === row('flowSpeed')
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
  check(
    'smear off (its switch is in the engine): tail, level, wobble and smear clear hide; mix and dry stay; the smear switch stays',
    ['audioFbDecay', 'audioFbReturn', 'audioFbWobble', 'audioFbClear'].every((k) => gateSays(k, 'smear')) &&
      shown(row('audioMix')) && shown(row('audioDirect')) && shown(row('audioFeedback')) && row('audioFeedback').closest('.group.engine') !== null
  );
  await setToggle('audioFeedback', true);
  await setToggle('audioFbClear', true);
  check('smear clear on: the clear timings appear', shown(row('audioFbClearS')) && shown(row('audioFbClearMinS')) && shown(row('audioFbClearMaxS')));
  await setChip('audioEnabled', false);
  check('audio off: the outermost switch is the one recorded ("audio")', gateSays('audioFbClearS', 'audio') && gateSays('audioFbClearMaxS', 'audio') && gateSays('audioSustain', 'audio'));
  await setChip('audioEnabled', true);
  await setToggle('audioFbClear', false);

  // The grain layer (round 10): size, scatter, pitch and hold answer to the
  // grain knob itself — at 0 the layer does not run, so there is nothing
  // for them to shape — and sit right under it. (Put back to 0 below.)
  const GRAIN_SHAPE = ['audioGrainSize', 'audioGrainScatter', 'audioGrainPitch', 'audioGrainHold'];
  check(
    'grain at 0 (the rest): the grain row is live and its four shaping rows are hidden beneath it, each gated "grain"',
    Number(slider('audioGrain').value) === 0 && shown(row('audioGrain')) && !('gate' in row('audioGrain').dataset) &&
      GRAIN_SHAPE.every((k) => gateSays(k, 'grain')) && row('audioGrain').nextElementSibling === row('audioGrainSize') &&
      groupShown('audio', 'grain')
  );
  type('audioGrain', '0.5');
  field('audioGrain').blur();
  await sleep(60);
  check(
    'grain above 0: size · scatter · pitch · hold appear beneath it, in that order, live',
    store.audioGrain === 0.5 && GRAIN_SHAPE.every((k) => shown(row(k)) && ungated(k)) &&
      GRAIN_SHAPE.every((k, i) => row(k).previousElementSibling === row(i === 0 ? 'audioGrain' : GRAIN_SHAPE[i - 1])) &&
      !field('audioGrainSize').disabled && row('audioGrainHold').querySelector('input').type === 'checkbox'
  );
  type('audioGrainSize', '9999');
  field('audioGrainSize').blur();
  await sleep(60);
  check('a typed grain size clamps to 500 ms and stores as audioGrainSize', store.audioGrainSize === 500 && field('audioGrainSize').value === '500');
  await setToggle('audioGrainHold', true);
  check('the hold switch stores audioGrainHold', store.audioGrainHold === true);
  await setChip('audioEnabled', false);
  check(
    'audio off: the grain group goes with the rest of the section, its rows recording the outermost switch ("audio")',
    !groupShown('audio', 'grain') && gateSays('audioGrain', 'audio') && GRAIN_SHAPE.every((k) => gateSays(k, 'audio'))
  );
  await setChip('audioEnabled', true);
  await setToggle('audioGrainHold', false);
  type('audioGrainSize', String(DEFAULTS.audioGrainSize));
  field('audioGrainSize').blur();
  type('audioGrain', '0');
  field('audioGrain').blur();
  await sleep(60);
  check('grain back to 0: the four fold away again', GRAIN_SHAPE.every((k) => gateSays(k, 'grain')) && store.audioGrain === 0);

  // Round 3, item 7: the Video rows name the medium switch that would wake them.
  // The handles in their columns, and the keys of theirs filed in the engine.
  // (Round 9: SORT is the sort and flow groups' medium-gated rows — edges
  // among them — and ribbons joined flow mode in the engine; follow motion
  // sits in sort but is a feedback key.)
  const SORT = ['threshold', 'sortKey', 'temperature', 'edgeGate', 'angle', 'flowAmount', 'flowScale', 'flowSpeed'];
  const SORT_ENGINE = ['streak', 'flowMode'];
  const FEEDBACK = ['feedbackVideo', 'decay', 'driftX', 'driftY', 'motionGate', 'feedbackBlend', 'feedbackMix'];
  // The clear-buffer button is a feedback row too, but a trigger has no
  // input for gateSays to read, so it is asserted on its own.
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
    'video off (images on): the sort and flow columns stay for the stills — edges shown, follow motion hidden by the video gate',
    groupShown('video', 'sort') && shown(row('edgeGate')) && gateSays('motionGate', 'video')
  );
  check(
    'video off (images on): the transform column stays for the mirrors, which fold stills too — mirrors and mirror angle shown, both pads hidden by the video gate',
    groupShown('video', 'transform') && shown(row('mirror')) && shown(row('mirrorAngle')) && gateSays('driftX', 'video') && gateSays('feedbackTwist', 'video')
  );
  check(
    'video off (images on): the colour column stays whole for the stills — the hue and the split shown, live and ungated',
    groupShown('video', 'colour') && shown(row('hueShift')) && shown(row('splitX')) && ungated('hueShift') && ungated('splitX') && ungated('splitY')
  );
  chip('images').querySelector('.chip-toggle').click();
  await sleep(60);
  check(
    'video and images both off: every Video group hides and the section says which chips bring it back',
    [...SORT, ...SORT_ENGINE, 'mirror', 'mirrorAngle', 'hueShift', 'splitX', 'splitY'].every((k) => gateSays(k, 'video or images')) && gateSays('motionGate', 'video') &&
      ['sort', 'flow', 'feedback', 'transform', 'colour', 'engine'].every((g) => !groupShown('video', g)) &&
      shown(offNote('video')) && text(offNote('video')) === 'off — switch video or images on above' &&
      shown($('#section-video h2'))
  );
  chip('video').querySelector('.chip-toggle').click();
  await sleep(60);
  check(
    'video back on (images still off): sort and feedback return, the note goes',
    [...SORT, ...FEEDBACK, 'keyframe'].every((k) => shown(row(k))) && [...SORT_ENGINE, ...FEEDBACK_ENGINE].every(ungated) &&
      !shown(offNote('video'))
  );
  chip('images').querySelector('.chip-toggle').click();
  await sleep(60);
  check(
    'the medium gates hand every row back, the colour column with them',
    store.video === true && store.images === true && shown(row('threshold')) && !row('threshold').hidden &&
      groupShown('video', 'colour') && ungated('hueShift') && ungated('splitX')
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
// The seven effect columns since round 10: sort · flow · feedback ·
// transform · colour under Video, each headed by its group caption; Audio's
// own column — five handles with no group (round 9), headed by the section
// header itself; and grain, Audio's captioned group (the grain layer). At
// the 204 px minimum the seven need 1852 px, measured (the lane wants
// 7 × 204 + 6 × 14 + the fold button's 40 = 1552 and gets the frame's width
// less 300), so of the tested widths they are all in view with no sideways
// scroll only at 1920, and at 1280, 1440, 1512 and 1728 the lane scrolls
// sideways (round 9's four fitted 1280 at 220; five fitted 1440; six 1634).
const VIDEO_COLUMNS = ['sort', 'flow', 'feedback', 'transform', 'colour'];
const FITS_FROM = 1920;
const COLUMN_NAMES = [...VIDEO_COLUMNS, 'audio', 'grain'];
const COLUMNS_SAID = 'sort · flow · feedback · transform · colour · audio · grain';
const AUDIO_HANDLES = ['audioMix', 'audioDirect', 'audioFbDecay', 'audioFbReturn', 'audioFbWobble'];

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
    const colHead = (name) =>
      name === 'audio' ? q('#section-audio') : name === 'grain' ? groupHead('audio', 'grain') : groupHead('video', name);
    // A column's rows: Audio's are its five group-less handles.
    const colRows = (name) =>
      name === 'audio'
        ? AUDIO_HANDLES.map((k) => q(`.row[data-key="${k}"]`))
        : [...q(`#controls .group[data-group="${name}"]`).querySelectorAll('.row')];
    if (width >= FITS_FROM) {
      check(
        `at ${width} px the seven effect columns — ${COLUMNS_SAID} — are all in view with no sideways scroll (${c.scrollWidth} in ${c.clientWidth} px)`,
        c.scrollWidth <= c.clientWidth + 1 && c.scrollLeft === 0 &&
          COLUMN_NAMES.every((name) => {
            const r = rect(colHead(name));
            return vis(colHead(name)) && r.left >= cr.left - 1 && r.right <= cr.right + 1;
          }) &&
          // …and the last column's rows clear the fold button's corner.
          colRows('grain').filter(vis).every((r) => rect(r).right <= cr.right + 1)
      );
    } else {
      // Under 1852 the seven do not all fit: they are laid out at their
      // 204 px minimum and the LANE scrolls sideways to reach the last —
      // the page and the strip themselves never do (checked above).
      const widths = COLUMN_NAMES.map((name) => rect(colRows(name)[0]).width);
      // (instant: the lane's own scroll-behavior is smooth)
      c.scrollTo({ left: c.scrollWidth, behavior: 'instant' });
      const lastSeen = colRows('grain').filter(vis).every((r) => rect(r).right <= rect(c).right + 1);
      c.scrollTo({ left: 0, behavior: 'instant' });
      check(
        `at ${width} px the seven effect columns are all laid out, each at the 204 px minimum (${widths.map(Math.round).join(', ')}), and the lane scrolls sideways to bring the last into view (${c.scrollWidth} in ${c.clientWidth} px)`,
        c.scrollWidth > c.clientWidth + 1 && COLUMN_NAMES.every((name) => vis(colHead(name))) &&
          widths.every((cw) => Math.abs(cw - 204) <= 9) && lastSeen &&
          rect(colHead('sort')).left >= cr.left - 1 && rect(colHead('feedback')).right <= cr.right + 1
      );
    }
    check(
      `at ${width} px each effect column stands alone, in order — ${COLUMNS_SAID} — each right of the last, and no where, body or smear column`,
      COLUMN_NAMES.every((name, i) => i === 0 || rect(colHead(name)).left > rect(colHead(COLUMN_NAMES[i - 1])).right) &&
        !q('#controls .group[data-group="gate"]') && !q('#controls .group[data-group="body"]') && !q('#controls .group[data-group="smear"]')
    );
    check(
      `at ${width} px the lane never scrolls vertically, and every visible row fits its height (no row cut off)`,
      c.scrollHeight <= c.clientHeight + 1 &&
        [...c.querySelectorAll('.section, .row, .group-head')].filter(vis).every((el) => rect(el).top >= cr.top - 1 && rect(el).bottom <= cr.bottom + 1)
    );
    {
      // The feedback column since round 10: its caption, the switch, trail,
      // blend, blend amount and the clear-buffer button — six of the eight
      // cells, top to bottom in one column (the drift pad left for
      // transform, so blend follows trail).
      const keys = ['feedbackVideo', 'decay', 'feedbackBlend', 'feedbackMix', 'keyframe'];
      const rows = keys.map((k) => q(`.row[data-key="${k}"]`));
      const cap = groupHead('video', 'feedback');
      const tops = rows.map((el) => rect(el).top);
      check(
        `at ${width} px the feedback column is its caption and five rows (feedback · trail · blend · blend amount · clear buffer), in one column inside the lane, the clear button last`,
        cap.textContent === 'feedback' && rows.every(vis) && rows.every((el) => Math.abs(rect(el).left + 4 - rect(cap).left) <= 6) &&
          tops.every((t, i) => i === 0 || t > tops[i - 1]) && rect(cap).bottom <= tops[0] + 1 &&
          rect(rows[rows.length - 1]).bottom <= cr.bottom + 1 && vis(rows[rows.length - 1].querySelector('button.trigger'))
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
          rect(tcap).left > rect(groupHead('video', 'feedback')).right
      );
      // Every effect column fits its eight lane cells: had one spilled, its
      // last rows would sit in the next column. So each group's visible rows
      // share its caption's column.
      const spilled = COLUMN_NAMES
        .filter((name) => {
          const left = rect(colHead(name)).left;
          const rows = colRows(name).filter(vis);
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
      // The colour column (round 10): its caption, the hue — a 24 px dial in
      // its 28 px row — and one pad, the split, two lane rows with a 50 px
      // square: four of the eight cells, right of transform, left of Audio.
      const ccap = groupHead('video', 'colour');
      const hr = q('.row[data-key="hueShift"]');
      const sr = q('.row[data-key="splitX"]');
      const hdial = hr.querySelector('.dial');
      const ssq = rect(sr.querySelector('.pad'));
      const inC = (el) => Math.abs(rect(el).left + 4 - rect(ccap).left) <= 6;
      check(
        `at ${width} px the colour column is its caption, the hue (a ${vis(hdial) ? Math.round(rect(hdial).width) : 0} px knob) and the split pad (${Math.round(rect(sr).height)} px, square ${Math.round(ssq.width)} px), in one column between transform and Audio, every part of the pad inside its row`,
        vis(ccap) && ccap.textContent === 'colour' && vis(hr) && vis(sr) && inC(hr) && inC(sr) &&
          rect(ccap).bottom <= rect(hr).top + 1 && rect(sr).top >= rect(hr).bottom - 1 && rect(sr).bottom <= cr.bottom + 1 &&
          Math.abs(rect(hdial).width - 24) < 1 && rect(hdial).top >= rect(hr).top - 0.5 && rect(hdial).bottom <= rect(hr).bottom + 0.5 &&
          Math.abs(rect(sr).height - 56) < 1 && Math.abs(ssq.width - 50) < 1 && Math.abs(ssq.height - 50) < 1 &&
          [...sr.querySelectorAll('*')].filter(vis).every((x) => rect(x).left >= rect(sr).left - 0.5 && rect(x).right <= rect(sr).right + 0.5) &&
          rect(ccap).left > rect(tcap).right && rect(q('#section-audio')).left > rect(ccap).right &&
          sr.dataset.pad === 'split' && [...q('#controls .group[data-section="video"][data-group="colour"]').querySelectorAll('.row')].filter(vis).length === 2
      );
    }
    {
      // The sort column since round 9: the Video header, the sort caption
      // and five rows — amount · sort by · jitter · edges · follow motion —
      // seven of the eight lane cells, top to bottom in one column.
      const sortRows = ['threshold', 'sortKey', 'temperature', 'edgeGate', 'motionGate'].map((k) => q(`.row[data-key="${k}"]`));
      const cap = groupHead('video', 'sort');
      const vh = rect(q('#section-video'));
      const tops = sortRows.map((el) => rect(el).top);
      check(
        `at ${width} px the sort column is the Video header, the caption and five rows (amount · sort by · jitter · edges · follow motion), in one column inside the lane`,
        cap.textContent === 'sort' && sortRows.every(vis) && sortRows.every((el) => Math.abs(rect(el).left + 4 - rect(cap).left) <= 6) &&
          Math.abs(vh.left - rect(cap).left + 8) <= 10 && vh.top < rect(cap).top &&
          tops.every((t, i) => i === 0 || t > tops[i - 1]) && rect(cap).bottom <= tops[0] + 1 &&
          rect(sortRows[sortRows.length - 1]).bottom <= cr.bottom + 1
      );
    }
    {
      // The flow column (round 9): its caption, then direction (the dial, a
      // 24 px circle inside its 28 px row) · flow · flow scale · flow speed,
      // top to bottom in one column — five of the eight cells.
      const keys = ['angle', 'flowAmount', 'flowScale', 'flowSpeed'];
      const rows = keys.map((k) => q(`.row[data-key="${k}"]`));
      const cap = groupHead('video', 'flow');
      const tops = rows.map((el) => rect(el).top);
      const dial = rect(q('.row[data-key="angle"] .dial'));
      const ar = rect(q('.row[data-key="angle"]'));
      check(
        `at ${width} px the flow column is its caption and four rows (direction · flow · flow scale · flow speed), in one column, the dial ${Math.round(dial.width)} px inside its ${Math.round(ar.height)} px row`,
        vis(cap) && cap.textContent === 'flow' && rows.every(vis) &&
          rows.every((el) => Math.abs(rect(el).left + 4 - rect(cap).left) <= 6) &&
          rect(cap).bottom <= tops[0] + 1 && tops.every((t, i) => i === 0 || t > tops[i - 1]) &&
          rect(rows[rows.length - 1]).bottom <= cr.bottom + 1 &&
          Math.abs(dial.width - 24) < 1 && Math.abs(dial.height - 24) < 1 && dial.top >= ar.top - 0.5 && dial.bottom <= ar.bottom + 0.5
      );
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
        wrapped.length === 0 && padCut.length === 0 && padLabels.length === 3
      );
    }
    {
      // The Audio column (round 9): one effect, no caption. The header and
      // its status line take the first two lane cells; the five handles —
      // mix · dry · tail · level · wobble — fall straight beneath it, cells
      // three to seven, in the header's own column.
      const rows = AUDIO_HANDLES.map((k) => q(`.row[data-key="${k}"]`));
      const ah = rect(q('#section-audio'));
      const tops = rows.map((el) => rect(el).top);
      check(
        `at ${width} px the Audio column is its header (two cells, with the status line) and five rows (mix · dry · tail · level · wobble) straight beneath it, with no caption and no collision`,
        rows.every(vis) && rows.every((el) => !el.closest('.group')) &&
          rows.every((el) => Math.abs(rect(el).left + 4 - ah.left) <= 6) &&
          tops[0] >= ah.bottom - 1 && Math.abs(tops[0] - cr.top - 56) <= 3 &&
          tops.every((t, i) => i === 0 || Math.abs(t - tops[i - 1] - 28) <= 1) &&
          rect(rows[rows.length - 1]).bottom <= cr.bottom + 1 &&
          [...d.querySelectorAll('#controls .group[data-section="audio"]:not(.engine)')].map((g) => g.dataset.group).join() === 'grain'
      );
      // The grain column (round 10): Audio's second effect, so it has a
      // caption — on the lane's first cell, like every Video caption — and
      // at rest one row beneath it, the grain knob; its four shaping rows
      // are hidden until grain comes up (checked at 1920, below).
      const gh = groupHead('audio', 'grain');
      const gRows = colRows('grain');
      check(
        `at ${width} px the grain column is its caption on the first cell and, at rest, the grain row alone beneath it, right of Audio’s own column`,
        vis(gh) && gh.textContent.trim() === 'grain' && Math.abs(rect(gh).bottom - cr.top - 28) <= 6 &&
          gRows.filter(vis).map((r) => r.dataset.key).join() === 'audioGrain' &&
          Math.abs(rect(gRows[0]).top - cr.top - 28) <= 3 && Math.abs(rect(gRows[0]).left + 4 - rect(gh).left) <= 6 &&
          rect(gh).left > rect(rows[0]).right - 5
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
        ['passes', 'maxVideos'].every((k) => {
          const r = d.querySelector(`.row[data-key="${k}"]`).getBoundingClientRect();
          return r.height > 0 && r.bottom <= cr.bottom + 1;
        })
    );
    engineBtn('video').click();
    await sleep(60);
    // Gates hide rows in the strip too, and the column closes up.
    const fbToggle = d.querySelector('.row[data-key="feedbackVideo"] input');
    fbToggle.checked = false;
    fbToggle.dispatchEvent(new w.Event('input', { bubbles: true }));
    await sleep(60);
    check(
      'feedback off in the strip: its column is the switch alone',
      vis(d.querySelector('.row[data-key="feedbackVideo"]')) && !vis(d.querySelector('.row[data-key="decay"]')) &&
        c.scrollHeight <= c.clientHeight + 1
    );
    fbToggle.checked = true;
    fbToggle.dispatchEvent(new w.Event('input', { bubbles: true }));
    await sleep(60);
    f.remove();
  }
  {
    // Seven columns only come into view at 1852, so up to 1920 a column has
    // barely left its 204 px floor; the spread to the 340 px cap is checked
    // on one frame wide enough to reach it.
    const f = await bootFrame('./panel-frame.html?layout=strip', 3000, STRIP_HEIGHT);
    const wide = f.contentWindow.document.querySelector('.row[data-key="threshold"]').getBoundingClientRect().width;
    const c3 = f.contentWindow.document.querySelector('#controls');
    const fits3 = c3.scrollWidth <= c3.clientWidth + 1;
    f.remove();
    check(
      `the effect columns spread with the width: never narrower as the frame grows (${WIDTHS.map((x) => Math.round(sortWidth[x])).join(' · ')} px at ${WIDTHS.join(' · ')}), at their floor while the lane scrolls, wider at 1920 than at 1280, and at the 340 px cap on a 3000 px frame (${Math.round(wide)} px)`,
      sortWidth[1920] > sortWidth[1280] + 5 && WIDTHS.every((x, i) => i === 0 || sortWidth[x] >= sortWidth[WIDTHS[i - 1]] - 0.5) &&
        Math.abs(wide - 348) <= 2 && fits3
    );
  }

  {
    // The grain column with grain up (round 10): its caption and five rows
    // — six of the eight lane cells — in one column, and the lane no wider
    // for it: at 1920 the seven columns are still all in view.
    const f = await bootFrame(`./panel-frame.html?layout=strip&seed=${encodeURIComponent(JSON.stringify({ audioGrain: 0.5 }))}`, 1920, STRIP_HEIGHT);
    const d = f.contentWindow.document;
    const c = d.querySelector('#controls');
    const rect = (el) => el.getBoundingClientRect();
    const rows = [...d.querySelectorAll('#controls .group[data-group="grain"] .row')];
    const seen = rows.filter((el) => el.getClientRects().length > 0);
    const tops = seen.map((el) => rect(el).top);
    const ok =
      seen.map((el) => el.dataset.key).join() === 'audioGrain,audioGrainSize,audioGrainScatter,audioGrainPitch,audioGrainHold' &&
      seen.every((el) => Math.abs(rect(el).left - rect(seen[0]).left) < 1) &&
      tops.every((t, i) => i === 0 || Math.abs(t - tops[i - 1] - 28) <= 1) &&
      rect(seen[seen.length - 1]).bottom <= rect(c).bottom + 1 && seen.every((el) => rect(el).right <= rect(c).right + 1) &&
      c.scrollWidth <= c.clientWidth + 1 && c.scrollHeight <= c.clientHeight + 1;
    f.remove();
    check(
      'at 1920 px with grain up the grain column is its caption and five rows (grain · size · scatter · pitch · hold) in one column, six of its eight cells, and the lane is no wider',
      ok
    );
  }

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
