// Control panel. chrome.storage.local is the single source of truth: the
// panel writes (throttled), every content script subscribes via onChanged.
// Outside the extension (dev preview, panel harness) a local shim stands in
// for storage so the UI is testable in a plain tab.
//
// Seven storage keys live OUTSIDE params.js DEFAULTS on purpose, so the
// content scripts (which filter on `key in DEFAULTS`) never see them:
// `presets` (slots A/B/C), `presetBase` (the last-loaded or
// last-saved preset, which a row double-click returns to), `tooltips`,
// `engineOpen` ({video, audio}: whether each section's engine group is
// unfolded), `panelHome` ('window' | 'strip' | 'side': where the panel
// opens, design review M9; the strip by default), `stripOpen` (whether the bottom strip is
// expanded; written by the strip in the page, never by this file) and
// `panelBounds` ({width, height, left, top}: where the panel window was
// last left; written by the service worker, never by this file). A legacy
// `userDefaults` (the old "set defaults" snapshot) migrates into slot A on
// boot and is removed.

import { DEFAULTS, FIXED, pinFixed } from '../content/params.js';
import {
  SECTIONS,
  GROUPS,
  DEFS,
  PADS,
  ROW_HINT,
  TRIGGER_HINT,
  NUM_HINT,
  quantize,
  settle,
  fmtValue,
  fmtNumber,
  toView,
  fromView,
  logValue,
  logFrac,
  defaultFor,
  PRESET_SLOTS,
  PRESET_EXCLUDED,
  PANEL_HOME,
  PANEL_HOMES,
} from './defs.js';

// Layout (design review M9; round 4b): the layout follows the shape of the
// page, not where it lives. The same markup serves three homes — the popup
// window, Chrome's side panel and the in-page strip — and two layouts: the
// default column, and the MIXER (data-layout='mixer'), which panel.css lays
// out horizontally: the global block as a left cluster, the effect groups
// as columns that scroll sideways. paintLayout() below picks between them.
//
// HOSTED: the strip's iframe (`panel.html?layout=strip`). Always the mixer;
// it alone shows the fold button and posts `toggle`/`ready` up to the strip.
const HOSTED = new URLSearchParams(location.search).get('layout') === 'strip';
// Every other home is the mixer only while it is wide: at least 900 px and
// twice as wide as tall. The side panel (narrow) and the window at its
// opening 400 × 720 get the column; a window dragged wide gets the mixer.
const MIXER = window.matchMedia('(min-width: 900px) and (min-aspect-ratio: 2/1)');
// The strip's rail: the same page in a frame too short for anything but one
// line (panel.css lays it out as a row; hover help is suppressed). Only
// meaningful when HOSTED.
const RAIL = window.matchMedia('(max-height: 60px)');

const defByKey = Object.fromEntries(DEFS.map((d) => [d.key, d]));
const isNumeric = (def) => def.type !== 'toggle' && def.type !== 'select' && def.type !== 'trigger';
// A numeric input holds the VIEW (defs.js toView: an inverted def shows
// max − (v − min)); this reads it back in the stored sense.
const storedOf = (key) => fromView(defByKey[key], Number(inputs[key].value));

// The feedback shaping knobs are live only while video feedback is on
// (images are one-shot stills; there is no image feedback).
// motionGate left in round 11 (2026-12-07; John: "Yes, decouple it."):
// every video frame carries the motion trail now, feedback on or off, so
// it answers to the video chip alone (VIDEO_KEYS). temperature is NOT here: it
// bites in straight sort too. The clear timings (resetMinS/resetMaxS) sit
// in the engine since the handles round but still answer to the feedback
// switch, as do the blend and its amount (design review M5): they shape
// only the composite. So does the clear-buffer trigger (`keyframe`, round
// 8; the feedback group's last row in round 9, in the engine beside the
// clear rhythm since round 11): it clears a trail that does not exist while
// feedback is off.
// And the loop transform (round 10): drift, zoom and twist move a trail
// that only a composite carries — the transform group's two pads.
const FEEDBACK_SHARED = ['decay', 'driftX', 'driftY', 'feedbackZoom', 'feedbackTwist', 'resetMinS', 'resetMaxS', 'feedbackBlend', 'feedbackMix', 'keyframe'];

// Audio rows hide when the audio master toggle is off; the smear rows
// additionally require their own toggles. Since round 9 the handles carry
// no group and sit under the section header (mix · dry · level · wobble
// since round 11, when tail went to the engine under the smear's switch):
// tail, level and wobble still answer to that switch wherever they live.
// Round 11's pads put dry and level on one surface (dry · wash) and the
// wobble's rate and depth on another. The wobble pad's two keys are both
// smear keys, so it hides whole; of the dry · wash pad's two only level is,
// so with the smear off that pad stays and plays dry alone (setGated).
const AUDIO_ONLY = [
  'audioMix',
  'audioDirect',
  'audioBodyMix',
  'audioFeedback',
  'audioFbDecay',
  'audioFbReturn',
  'audioFbWobbleRate',
  'audioFbWobble',
  'audioFbClear',
  'audioFbClearS',
  'audioFbClearMinS',
  'audioFbClearMaxS',
  'audioMaxTaps',
  'audioSustain',
  'audioDrive',
];
const AUDIO_FB_ONLY = [
  'audioFbDecay',
  'audioFbReturn',
  'audioFbWobbleRate',
  'audioFbWobble',
  'audioFbClear',
  'audioFbClearS',
  'audioFbClearMinS',
  'audioFbClearMaxS',
];
// These need fb clear on too.
const AUDIO_FB_CLEAR_ONLY = ['audioFbClearS', 'audioFbClearMinS', 'audioFbClearMaxS'];
const AUDIO_TRIGGERS = ['audioEnabled', 'audioFeedback', 'audioFbClear'];

// The sort knobs shape video and images alike; with both mediums off they
// have nothing to act on. The feedback group is video only (round 3, item 7).
// These gate by key, not by group: the sort and flow groups' rows (round
// 11, after John tried the panel on 2026-12-07: sort = amount · edges ·
// jitter · ribbons · sort passes, flow = direction · curl · flow scale ·
// flow speed · flow mode; since then two pairs are pads, ribbons · passes
// and scale · speed; edges left the sort column for the engine on
// 2026-12-12) and two engine rows, `sortKey` (sort by) and `edgeGate`
// (edges), each answer to the medium (and the flow's size and pace to curl, FLOW_ONLY).
// Sort passes joined the list when it came back from the engine with
// ribbons: in the engine it was not gated row by row, since the engine
// group hides with the mediums, and in the sort column it answers to them
// as its neighbours do. The other engine rows (max res, max videos) are
// still not gated row by row. follow motion sits in the sort group but is
// video only (VIDEO_KEYS): stills have no motion to follow.
const SORT_KEYS = ['threshold', 'sortKey', 'temperature', 'edgeGate', 'angle', 'flowAmount', 'flowScale', 'flowSpeed', 'streak', 'passes', 'flowMode'];
const FEEDBACK_KEYS = ['feedbackVideo', ...FEEDBACK_SHARED];
// Video only, feedback or not (round 11): follow motion.
const VIDEO_KEYS = ['motionGate'];
// (`angle` left this list in round 11, 2026-12-07: with flow mode no
// longer gated on the direction, turning it changes no row's gate.)
const MEDIUM_TRIGGERS = ['video', 'images', 'feedbackVideo', 'flowAmount', 'mirror'];

// The output fold (round 10): mirrors · mirror angle, in the transform
// group under the two pads. Not feedback keys — the fold is applied on the
// way to the canvas, to videos and stills alike — so they answer to the
// mediums as the sort keys do, and the angle to the mirrors themselves
// (data-gate="mirrors": with none there is nothing to turn).
const MIRROR_KEYS = ['mirror', 'mirrorAngle'];
const MIRRORS_ONLY = ['mirrorAngle'];

// The colour column (round 10): split · (round 11) red, green, blue, the
// levels (the hue knob that stood first went in round 11). At output like the mirrors —
// not feedback keys, and stills take them — so they answer to the mediums
// and to nothing else: no gate of their own.
const COLOUR_KEYS = ['splitX', 'splitY', 'gainR', 'gainG', 'gainB'];

// The flow shape knobs only mean anything while curl (`flowAmount`) is
// above zero (data-gate="flow": the gate keeps the group's name). Scale and
// speed sit in the flow group, right under the curl row that gates them
// (round 9; curl is the radius of the aim pad since round 11, so "curl at
// 0" is the point at the centre). Flow mode was gated here too while it sat in
// the folded engine — hidden at curl 0 unless the direction was off 0
// (ANGLE_TOO: it is also the direction's quantizer, facets turning the sort
// in 45° steps, paths gliding). Since round 11 (John, 2026-12-07: "Bring
// 'flow mode' out of the engine back to the flow column at the top of it")
// it headed the flow column, ABOVE the pad that sets curl and direction,
// where a row that came and went would have shifted the pad under the
// player's hand, so it answered to the mediums alone, like the direction,
// and ANGLE_TOO went. Later the same day (John: "And move 'flow mode' below
// 'flow speed'") it went to the column's foot, under scale and speed. It
// stays ungated there: it is reachable at every pad position (at curl 0 it
// still picks the direction's 45° steps or the glide), and scale and speed
// hiding above it never move the pad — flow mode just rises to sit right
// under it. Its tip says when it changes nothing. Later still (John: "Might
// as well continue the theme and combine flow scale and flow speed into an
// XY pad") scale and speed are one pad, the swirl; both its keys are gated
// here, so at curl 0 the whole pad hides (setGated: a pad row hides when
// both keys are gated) and flow mode sits right under the aim pad.
const FLOW_ONLY = ['flowScale', 'flowSpeed'];

// A gated row is HIDDEN, not greyed (John, 2026-10-11: "if controls are
// greyed out contingent on a different toggle being on, then those controls
// shouldn't be visible at all until the toggle is on"). The switch that
// gates a group stays in view as its header, so switching it on unfolds the
// knobs beneath it — progressive disclosure, the gesture the engine folds
// already use. When a whole section's medium is off, the section keeps its
// header and says, in one line, which chip brings it back. The strings
// below are those section notes; the per-row "needs …" captions of finding
// 9 went with the greying.
const GATE = {
  video: 'video',
  medium: 'video or images',
  feedback: 'feedback',
  flow: 'flow',
  mirrors: 'mirrors',
  audio: 'audio',
  smear: 'smear',
  clear: 'clear',
};
const SECTION_OFF = {
  medium: 'off — switch video or images on above',
  audio: 'off — switch audio on above',
};

const hasChrome = typeof chrome !== 'undefined' && !!chrome.storage?.local;
const shim = { data: { ...DEFAULTS }, listeners: [] };

const store = {
  async get(defaults) {
    if (hasChrome) return chrome.storage.local.get(defaults);
    const out = { ...defaults };
    for (const k of Object.keys(defaults)) {
      if (k in shim.data) out[k] = shim.data[k];
    }
    return out;
  },
  set(values) {
    if (hasChrome) return chrome.storage.local.set(values);
    const changes = {};
    for (const [k, v] of Object.entries(values)) {
      shim.data[k] = v;
      changes[k] = { newValue: v };
    }
    for (const fn of shim.listeners) fn(changes);
  },
  async remove(key) {
    if (hasChrome) {
      if (chrome.storage.local.remove) return chrome.storage.local.remove(key);
      return chrome.storage.local.set({ [key]: null });
    }
    delete shim.data[key];
    for (const fn of shim.listeners) fn({ [key]: { newValue: undefined } });
  },
  onChanged(fn) {
    if (hasChrome) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local') fn(changes);
      });
    } else {
      shim.listeners.push(fn);
    }
  },
};

// --- Build the UI ---

const controls = document.getElementById('controls');
// The global block above the first divider (redesigned 2026-10-12, design
// review M1/M2/M3/M7): the A/B, the four medium chips, then the presets.
const globals = document.getElementById('globals');
// `inputs[key]` holds each parameter's state: a real <input>/<select> for a
// section row, a plain { checked } holder for the global toggles that have
// no row (enabled, video, images). Extra views of the same key — the A/B
// face, the chips — register a renderer and are redrawn on every setUI.
const inputs = {};
const valueEls = {};
const rowEls = {};
const sectionEls = {}; // section id → { head, note }
const groupEls = {}; // `${section}.${group}` → { wrap, head }
const renderers = {};
const onRender = (key, fn) => (renderers[key] ??= []).push(fn);

function buildRow(def) {
  if (def.type === 'trigger') return buildTriggerRow(def);
  if (def.type === 'knob') return buildKnobRow(def);
  const row = document.createElement('div');
  row.className = 'row';
  row.dataset.key = def.key;
  row.dataset.tip = def.tip;
  row.dataset.hint = ROW_HINT;
  row.dataset.param = def.key; // the tooltip's last line: the key, for John

  const label = document.createElement('label');
  label.textContent = def.label;

  let input;
  if (def.type === 'toggle') {
    input = document.createElement('input');
    input.type = 'checkbox';
  } else if (def.type === 'select') {
    row.classList.add('select-row');
    input = document.createElement('select');
    for (const opt of def.options) {
      const o = document.createElement('option');
      o.value = opt;
      o.textContent = opt;
      input.appendChild(o);
    }
  } else {
    input = document.createElement('input');
    input.type = 'range';
    input.min = def.min;
    input.max = def.max;
    input.step = def.step;
  }
  // The control cell is the input itself. (Threshold used to carry
  // "more · less" captions at its slider ends; John removed them 2026-10-12:
  // confusing for anyone who knows what a threshold is.)
  const knob = input;
  knob.classList.add('knob');
  input.addEventListener('input', () => {
    const v =
      def.type === 'toggle'
        ? input.checked
        : def.type === 'select'
          ? input.value
          : quantize(def, fromView(def, Number(input.value)));
    queueWrite(def.key, v);
    writeValueCell(def, v);
    for (const fn of renderers[def.key] ?? []) fn(v); // e.g. the medium chip
    syncFor(def.key);
  });

  // The value cell is a real field for anything numeric: type a number and
  // the knob follows it, out-of-range clamps to the limit (John, 2026-08-20).
  let value;
  if (isNumeric(def)) {
    value = document.createElement('input');
    value.type = 'text';
    value.className = 'value num';
    value.inputMode = 'decimal';
    value.spellcheck = false;
    value.dataset.tip = def.tip;
    value.dataset.hint = NUM_HINT;
    value.dataset.param = def.key;
    attachNumberField(def, value, input);
  } else {
    value = document.createElement('span');
    value.className = 'value';
  }

  // Double-click the row to restore this one parameter — the alternative to
  // all-or-nothing (John, 2026-08-20). The number field is excluded so that
  // double-clicking inside it still selects the text, and the slider is
  // excluded so two quick nudges of its thumb never reset the row (finding 8).
  row.addEventListener('dblclick', (e) => {
    if (e.target === value && isNumeric(def)) return;
    if (e.target === input && input.type === 'range') return;
    resetParam(def.key);
  });

  row.append(label, knob, value);
  row.addEventListener('animationend', () => row.classList.remove('flash'));
  inputs[def.key] = input;
  valueEls[def.key] = value;
  rowEls[def.key] = row;
  return row;
}

// --- Triggers (round 8): a button that fires, not a value that is set ---
// The key stores a counter; a click writes counter + 1, and every content
// script that sees it larger than the last one it answered acts once (`keyframe`: every video job wipes its trail on
// its next tick). The knob cell is the button, the value cell stays empty,
// and inputs[key] is a plain holder ({ value, button }) that setUI keeps
// level with storage, so the next click counts from the stored value even
// when another panel fired last. Presets neither capture nor load it
// (PRESET_EXCLUDED) and a double-click does nothing: there is nothing to
// put back.
function buildTriggerRow(def) {
  const row = document.createElement('div');
  row.className = 'row trigger-row';
  row.dataset.key = def.key;
  row.dataset.tip = def.tip;
  row.dataset.hint = TRIGGER_HINT;
  row.dataset.param = def.key;

  const label = document.createElement('label');
  label.textContent = def.label;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn knob trigger';
  button.textContent = 'clear';
  button.dataset.tip = def.tip;
  button.dataset.hint = TRIGGER_HINT;
  button.dataset.param = def.key;
  button.addEventListener('click', () => fireTrigger(def.key));

  const value = document.createElement('span');
  value.className = 'value';

  row.append(label, button, value);
  row.addEventListener('animationend', () => row.classList.remove('flash'));
  inputs[def.key] = { value: 0, button };
  valueEls[def.key] = value;
  rowEls[def.key] = row;
  return row;
}

function fireTrigger(key) {
  const n = (Number(inputs[key].value) || 0) + 1;
  queueWrite(key, n);
  setUI(key, n);
  flashRow(key); // the only sign it fired: the trail itself is on the page
}

// --- Knobs (round 8 part 2): one value played as a rotary ---
// An angle is something to point, not an amount to push, so its knob cell
// is a dial (the mirror angle — the hue had one until round 11; the direction was the first, and
// since round 11 is the bearing of the polar aim pad instead): a ring with a tick at 0 (the top) and a pointer
// at the value, clockwise. Like the pad, the state lives in a hidden range
// input (inputs[key]), so setUI, currentValues, presets, resetParam,
// setGated and attachNumberField treat it exactly as a slider; the value
// cell is the usual typed field (degrees). A drag turns it — vertical travel, up = clockwise, 1° per 2 px, shift ×0.25 —
// and a def with `wrap: true` comes round past 359/0 (settle in defs.js)
// rather than stopping. Focused, the arrows turn it ±1 (shift ±10).
const KNOB_HINT =
  'Drag up or down to turn it (up = clockwise, shift = fine); arrows step it (shift ×10). Double-click to put it back to the marked preset.';
const KNOB_PX_PER_STEP = 2;
const KNOB_FINE = 0.25;
const SVG_NS = 'http://www.w3.org/2000/svg';

function buildKnobRow(def) {
  const row = document.createElement('div');
  row.className = 'row knob-row';
  row.dataset.key = def.key;
  row.dataset.tip = def.tip;
  row.dataset.hint = ROW_HINT;
  row.dataset.param = def.key;

  const label = document.createElement('label');
  label.textContent = def.label;

  const dial = document.createElement('div');
  dial.className = 'dial knob';
  dial.tabIndex = 0;
  dial.setAttribute('role', 'slider');
  dial.setAttribute('aria-label', def.label);
  dial.setAttribute('aria-valuemin', String(def.min));
  dial.setAttribute('aria-valuemax', String(def.max));
  dial.dataset.tip = def.tip;
  dial.dataset.hint = KNOB_HINT;
  dial.dataset.param = def.key;

  // Drawn in a 40-unit box and scaled by CSS (40 px in the column, 24 px
  // in a mixer row): the ring, the zero tick above it, the pointer.
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('class', 'dial-face');
  svg.setAttribute('aria-hidden', 'true');
  const el = (name, attrs) => {
    const n = document.createElementNS(SVG_NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  svg.append(
    el('circle', { class: 'dial-ring', cx: 20, cy: 20, r: 15 }),
    el('line', { class: 'dial-zero', x1: 20, y1: 0.5, x2: 20, y2: 4 })
  );
  const pointer = el('g', { class: 'dial-pointer' });
  pointer.append(
    el('line', { x1: 20, y1: 20, x2: 20, y2: 8 }),
    el('circle', { cx: 20, cy: 20, r: 2.5 })
  );
  svg.appendChild(pointer);

  const holder = document.createElement('input');
  holder.type = 'range';
  holder.hidden = true;
  holder.tabIndex = -1;
  holder.min = def.min;
  holder.max = def.max;
  holder.step = def.step;
  holder.dataset.for = def.key;
  dial.append(svg, holder);
  inputs[def.key] = holder;

  const value = document.createElement('input');
  value.type = 'text';
  value.className = 'value num';
  value.inputMode = 'decimal';
  value.spellcheck = false;
  value.dataset.tip = def.tip;
  value.dataset.hint = NUM_HINT;
  value.dataset.param = def.key;
  attachNumberField(def, value, holder);

  // The pointer turns clockwise from the top: 0 up, 90 right — the way the
  // sort climbs on the picture.
  const turnOf = (v) => ((v - def.min) / (def.max - def.min + (Number(def.step) || 1))) * 360;
  const paint = () => {
    const v = Number(holder.value);
    pointer.setAttribute('transform', `rotate(${turnOf(v)} 20 20)`);
    dial.setAttribute('aria-valuenow', String(v));
  };
  onRender(def.key, paint);

  const put = (n) => {
    const v = settle(def, n);
    queueWrite(def.key, v);
    setUI(def.key, v);
  };

  // A drag is relative: each move turns by its own vertical travel, so a
  // shift pressed or released mid-drag changes the rate from there on.
  // `pos` keeps the unrounded position, so a fine drag still accumulates.
  let drag = null;
  dial.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag !== null) return;
    drag = { id: e.pointerId, y: e.clientY, pos: Number(holder.value) };
    try {
      dial.setPointerCapture(e.pointerId);
    } catch {
      // a synthetic or already-gone pointer: the moves still reach the dial
    }
    dial.focus({ preventScroll: true });
  });
  dial.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = drag.y - e.clientY;
    if (dy === 0) return;
    drag.y = e.clientY;
    drag.pos += (dy / KNOB_PX_PER_STEP) * (Number(def.step) || 1) * (e.shiftKey ? KNOB_FINE : 1);
    put(drag.pos);
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    try {
      dial.releasePointerCapture(e.pointerId);
    } catch {
      // never captured
    }
  };
  dial.addEventListener('pointerup', release);
  dial.addEventListener('pointercancel', release);

  const TURN = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };
  dial.addEventListener('keydown', (e) => {
    const sign = TURN[e.key];
    if (!sign) return;
    e.preventDefault();
    const step = (Number(def.step) || 1) * (e.shiftKey ? 10 : 1);
    put(Number(holder.value) + sign * step);
  });

  // Double-click the name or the dial: back to the marked preset. The typed
  // field keeps double-click for selecting its text.
  row.addEventListener('dblclick', (e) => {
    if (e.target.closest('input.value.num')) return;
    resetParam(def.key);
  });

  row.append(label, dial, value);
  row.addEventListener('animationend', () => row.classList.remove('flash'));
  valueEls[def.key] = value;
  rowEls[def.key] = row;
  return row;
}

// --- Pads (handles round, 2026-10-12): two keys played as one 2-D surface ---
// One row stands in for both keys' rows. Each key keeps a hidden range
// input as its state holder (inputs[key], holding the view like any
// slider), and the row element is registered as rowEls for both, so setUI,
// currentValues, presets, resetParam, setGated and the storage
// subscriber treat the pair exactly as two sliders. The value cell holds
// one small typed field per key (x above y).
// The dot repaints from the holders whenever either key renders.
//
// Two forms (round 11). The Cartesian pad reads the point across and up:
// x left → right, y bottom → top, a faint cross at zero. The POLAR pad
// (`polar: true` in PADS; the aim pad, direction · curl) is round and reads
// the point by bearing and distance: x is the key on the bearing, clockwise
// from up, wrapping; y the key on the radius, read outward — the centre is
// its min, the rim its max (John, 2026-12-12: "radius=0 should be curl = 0";
// it read inward until then). Only the geometry and the arrows differ; the
// holders, the fields, the gates, presets and reset are the same code.
const PAD_HINT =
  'Drag the point; focused, arrows nudge it (shift ×10). Double-click the name or the pad to put both back to the marked preset.';
const POLAR_HINT =
  'Drag the point; ←/→ turn it, ↑/↓ move it out and in (shift ×10). Double-click puts both back.';
// The polar pad's dead centre: inside it the pointer cannot say which way
// it points, so the bearing stays as it was (no flicker passing through the
// middle) and the radius key is simply at the centre's value. 4% of the
// radius, and never less than a pixel and a half — on the mixer's 50 px pad
// 4% is under one pixel, which would leave "no curl" a one-pixel target;
// 1.5 px makes it the centre pixel and the eight around it.
const POLAR_DEAD = 0.04;
const POLAR_DEAD_PX = 1.5;
// key → the function that redraws its pad (the dot, and which axis is
// locked), for setGated: a gate changes what the pad shows without any
// value changing.
const padPaint = {};

function buildPadRow(pad) {
  const dx = defByKey[pad.x];
  const dy = defByKey[pad.y];
  const polar = !!pad.polar;
  const axes = [
    ['x', dx],
    ['y', dy],
  ];
  // The typed fields: x above y unless the pad orders them, captioned "x"
  // and "y" unless the pad names them (PADS: `fields`, `caps`).
  const fieldAxes = (pad.fields ?? ['x', 'y']).map((axis) => axes.find(([a]) => a === axis));
  const row = document.createElement('div');
  row.className = 'row pad-row';
  row.dataset.pad = dx.pad;
  row.dataset.key = dx.key; // the gate and the first key
  row.dataset.keys = `${dx.key} ${dy.key}`;
  row.dataset.tip = pad.tip;
  row.dataset.hint = ROW_HINT;
  row.dataset.param = `${dx.key} · ${dy.key}`;

  const label = document.createElement('label');
  label.textContent = pad.label;

  const surface = document.createElement('div');
  surface.className = polar ? 'pad knob polar' : 'pad knob';
  surface.setAttribute('role', 'group');
  surface.setAttribute('aria-label', pad.label);
  surface.tabIndex = 0;
  surface.dataset.tip = pad.tip;
  surface.dataset.hint = polar ? POLAR_HINT : PAD_HINT;
  surface.dataset.param = row.dataset.param;
  // The polar pad's needle: a faint line from the centre to the rim along
  // the bearing, so the direction still reads when the dot sits on the
  // centre. The dot rides it.
  let spoke = null;
  if (polar) {
    spoke = document.createElement('span');
    spoke.className = 'pad-spoke';
    surface.appendChild(spoke);
  }
  const dot = document.createElement('span');
  dot.className = 'pad-dot';
  surface.appendChild(dot);

  // Where each axis is in its range, 0..1, from a view value, and back. A
  // def with `curve: 'log'` (ribbons, flow scale, the wobble rate) is laid
  // out by ratio, not by difference (logFrac / logValue in defs.js); every
  // other axis is linear.
  const isLog = (def) => def.curve === 'log';
  const frac = (def, view) =>
    isLog(def) ? logFrac(def, view) : (view - def.min) / (def.max - def.min);
  const along = (def, f) => (isLog(def) ? logValue(def, f) : def.min + f * (def.max - def.min));
  const clamp01 = (n) => Math.min(1, Math.max(0, n));
  // The cross marks zero on each axis: the middle of a symmetric range, the
  // near edge of a range that starts at zero or never reaches it (dry ·
  // wash, the wobble, ribbons · passes and scale · speed have their origin
  // in the bottom-left corner).
  const zero = (def) => frac(def, toView(def, Math.min(def.max, Math.max(def.min, 0))));
  if (!polar) {
    surface.style.setProperty('--zx', `${zero(dx) * 100}%`);
    surface.style.setProperty('--zy', `${(1 - zero(dy)) * 100}%`);
  }

  const holders = {};
  for (const [, def] of axes) {
    const h = document.createElement('input');
    h.type = 'range';
    h.hidden = true;
    h.tabIndex = -1;
    h.min = def.min;
    h.max = def.max;
    h.step = def.step;
    h.dataset.for = def.key;
    surface.appendChild(h);
    holders[def.key] = h;
    inputs[def.key] = h;
  }
  // An axis whose key is gated while the other is not (the wash, with the
  // smear off) is LOCKED: the pad stays for the live axis, the locked one
  // takes no pointer, arrow or reset, and its dot rests at that axis's
  // zero — what is heard — until the gate lifts and the stored value shows
  // again. (setGated disables the holder; with both gated the row hides.)
  const locked = (def) => holders[def.key].disabled;

  const fields = document.createElement('div');
  fields.className = 'value pad-fields';
  for (const [axis, def] of fieldAxes) {
    const wrap = document.createElement('span');
    wrap.className = 'pad-field';
    wrap.dataset.axis = axis;
    wrap.dataset.cap = pad.caps?.[axis] ?? axis;
    const f = document.createElement('input');
    f.type = 'text';
    f.className = 'value num';
    f.inputMode = 'decimal';
    f.spellcheck = false;
    f.setAttribute('aria-label', pad.caps ? def.label : `${pad.label} ${axis}`);
    f.dataset.tip = def.tip;
    f.dataset.hint = NUM_HINT;
    f.dataset.param = def.key;
    attachNumberField(def, f, holders[def.key]);
    wrap.appendChild(f);
    fields.appendChild(wrap);
    valueEls[def.key] = f;
  }

  // Polar geometry. The bearing is the x key as a fraction of its circle
  // (0–359 by 1 is 360 steps: the span includes the step, as settle's
  // does), clockwise from up; the reach is how far out the dot sits, 0 at
  // the centre and 1 at the rim — the y key read outward, so its min is the
  // centre.
  const circle = dx.max - dx.min + (Number(dx.step) || 1);
  const degreesOf = (view) => ((view - dx.min) * 360) / circle; // exact for whole degrees
  const reachOf = (view) => clamp01(frac(dy, view));

  const paint = polar
    ? () => {
        const deg = degreesOf(Number(holders[dx.key].value));
        const a = (deg * Math.PI) / 180;
        const r = reachOf(Number(holders[dy.key].value));
        dot.style.left = `${50 + Math.sin(a) * r * 50}%`;
        dot.style.top = `${50 - Math.cos(a) * r * 50}%`;
        spoke.style.transform = `rotate(${deg}deg)`;
      }
    : () => {
        const fx = locked(dx) ? zero(dx) : clamp01(frac(dx, Number(holders[dx.key].value)));
        const fy = locked(dy) ? zero(dy) : clamp01(frac(dy, Number(holders[dy.key].value)));
        dot.style.left = `${fx * 100}%`;
        dot.style.top = `${(1 - fy) * 100}%`;
        const lock = locked(dx) ? 'x' : locked(dy) ? 'y' : '';
        if (lock) surface.dataset.locked = lock;
        else delete surface.dataset.locked;
      };
  onRender(dx.key, paint);
  onRender(dy.key, paint);
  padPaint[dx.key] = paint;
  padPaint[dy.key] = paint;

  // A view value onto one axis: settled on the stored grid (snapped, and
  // brought round if the def wraps), written, shown.
  const put = (def, view) => {
    if (locked(def)) return;
    const v = settle(def, fromView(def, view));
    queueWrite(def.key, v);
    setUI(def.key, v);
  };

  // Measured inside the border, where the dot travels. Cartesian: x left →
  // right is min → max; y bottom → top, so up is up. Polar: the pointer's
  // bearing from the centre is the direction and its distance the reach;
  // past the rim the reach stops at 1 while the bearing still follows, and
  // inside the dead centre the bearing is left alone.
  const fromPointer = polar
    ? (e) => {
        const r = surface.getBoundingClientRect();
        const rx = surface.clientWidth / 2;
        const ry = surface.clientHeight / 2;
        if (!rx || !ry) return; // not laid out: nothing to measure against
        const px = (e.clientX - r.left - surface.clientLeft - rx) / rx;
        const py = (e.clientY - r.top - surface.clientTop - ry) / ry;
        const reach = Math.hypot(px, py);
        if (reach < Math.max(POLAR_DEAD, POLAR_DEAD_PX / rx)) {
          put(dy, dy.min);
          return;
        }
        put(dx, dx.min + (Math.atan2(px, -py) / (2 * Math.PI)) * circle);
        put(dy, dy.min + Math.min(1, reach) * (dy.max - dy.min));
      }
    : (e) => {
        const r = surface.getBoundingClientRect();
        const fx = clamp01((e.clientX - r.left - surface.clientLeft) / surface.clientWidth);
        const fy = clamp01(1 - (e.clientY - r.top - surface.clientTop) / surface.clientHeight);
        put(dx, along(dx, fx));
        put(dy, along(dy, fy));
      };
  let dragging = null;
  surface.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || dragging !== null) return;
    dragging = e.pointerId;
    try {
      surface.setPointerCapture(e.pointerId);
    } catch {
      // a synthetic or already-gone pointer: the moves still reach the pad
    }
    surface.focus({ preventScroll: true });
    fromPointer(e);
  });
  surface.addEventListener('pointermove', (e) => {
    if (e.pointerId === dragging) fromPointer(e);
  });
  const release = (e) => {
    if (e.pointerId !== dragging) return;
    dragging = null;
    try {
      surface.releasePointerCapture(e.pointerId);
    } catch {
      // never captured
    }
  };
  surface.addEventListener('pointerup', release);
  surface.addEventListener('pointercancel', release);

  // Arrows nudge one step (shift ×10), and they follow the surface, not the
  // number. Cartesian: each on its own axis. Polar: ←/→ turn the bearing
  // (wrapping), ↑ moves the dot outward and ↓ inward — and since the radius
  // reads outward (2026-12-12) ↑ raises the radius key, as on a Cartesian
  // pad, so one table serves both.
  const NUDGE = {
    ArrowLeft: [dx, -1],
    ArrowRight: [dx, 1],
    ArrowDown: [dy, -1],
    ArrowUp: [dy, 1],
  };
  surface.addEventListener('keydown', (e) => {
    const nudge = NUDGE[e.key];
    if (!nudge) return;
    e.preventDefault();
    const [def, sign] = nudge;
    const step = (Number(def.step) || 1) * (e.shiftKey ? 10 : 1);
    const now = Number(holders[def.key].value);
    if (!polar && isLog(def)) {
      // A log axis steps by travel, not by value: 1% of the pad (shift
      // 10%), snapped to the stored grid. Where the grid is coarser than 1%
      // (the slow end), a move that snaps back to where it was takes one
      // grid step that way instead, so a press always moves.
      let v = settle(def, along(def, clamp01(frac(def, now) + sign * (e.shiftKey ? 0.1 : 0.01))));
      if (v === settle(def, now)) v = settle(def, now + sign * (Number(def.step) || 1));
      put(def, v);
      return;
    }
    put(def, now + sign * step);
  });

  // Double-click the name or the pad: both keys back to the marked preset
  // (a locked axis is out of reach, like a hidden row, and stays).
  // The typed fields keep double-click for selecting their text.
  row.addEventListener('dblclick', (e) => {
    if (e.target.closest('input.value.num')) return;
    for (const [, def] of axes) if (!locked(def)) resetParam(def.key);
  });

  row.append(label, surface, fields);
  row.addEventListener('animationend', () => row.classList.remove('flash'));
  rowEls[dx.key] = row;
  rowEls[dy.key] = row;
  return row;
}

// The row a def renders as: its own, or — for a pad's keys — the pad's,
// built once where the pad's first key sits; the second key gets null.
const builtPads = new Set();
function rowFor(def) {
  if (!def.pad) return buildRow(def);
  const pad = PADS[def.pad];
  if (!pad || (pad.x !== def.key && pad.y !== def.key)) {
    console.warn('[panel] unknown pad', def.pad, def.key);
    return buildRow(def); // never lose a row to a typo
  }
  if (builtPads.has(def.pad)) return null;
  builtPads.add(def.pad);
  return buildPadRow(pad);
}

function buildSection(section) {
  const head = document.createElement('div');
  head.className = 'section';
  head.id = `section-${section.id}`; // jump target for the medium chips
  head.tabIndex = -1;
  head.dataset.section = section.id;
  head.dataset.tip = section.tip;
  head.addEventListener('animationend', () => head.classList.remove('flash'));
  const title = document.createElement('h2');
  title.textContent = section.title;
  head.appendChild(title);
  // One line, shown only while this section's medium is switched off: which
  // chip brings it back. Its rows are hidden meanwhile.
  const note = document.createElement('p');
  note.className = 'off-note';
  note.hidden = true;
  note.dataset.tip = `This section’s knobs are out of sight while its medium is off. Switch it on with the chip above and they return.`;
  head.appendChild(note);
  sectionEls[section.id] = { head, note };
  if (section.id === 'audio') {
    // What is passing through the body in the tab being looked at (finding
    // 7): silence should never be a mystery. Filled by the stats plumbing
    // below; empty wherever that plumbing is unavailable.
    const status = document.createElement('p');
    status.className = 'status';
    status.id = 'audio-status';
    status.dataset.tip =
      'What the sound process is doing in the tab you are looking at: how many sources are passing through the body right now. Paused sources, and ones the browser will not let the piece reach, play untouched.';
    head.appendChild(status);
  }
  return head;
}

// A group inside a section: a small caption, then its rows. An engine group
// folds away behind a disclosure; its rows stay in the DOM (hidden), so
// presets and storage reach them exactly as before.
const engineGroups = {}; // section id → { head, rows }

function buildGroup(group, defs) {
  const wrap = document.createElement('div');
  wrap.className = 'group';
  wrap.dataset.group = group.id;
  wrap.dataset.section = group.section;

  let head;
  if (group.collapsible) {
    head = document.createElement('button');
    head.type = 'button';
    head.className = 'group-head disclosure';
    head.setAttribute('aria-expanded', 'false');
    head.addEventListener('click', () => {
      setEngineOpen(group.section, head.getAttribute('aria-expanded') !== 'true', true);
    });
  } else {
    head = document.createElement('div');
    head.className = 'group-head';
    head.textContent = group.title;
  }
  head.id = `group-${group.section}-${group.id}`; // jump target (images → sort)
  if (!group.collapsible) head.tabIndex = -1; // focusable by the jump, not by Tab
  head.addEventListener('animationend', () => head.classList.remove('flash'));
  head.dataset.tip = group.tip;

  const rows = document.createElement('div');
  rows.className = 'group-rows';
  if (group.collapsible) {
    // In the mixer the disclosure moves up into the section header (so a
    // folded engine costs no column; paintLayout), and this caption heads
    // the rows' own column when they are unfolded. Hidden in the column.
    const cap = document.createElement('div');
    cap.className = 'group-cap';
    cap.textContent = group.title;
    cap.dataset.tip = group.tip;
    rows.appendChild(cap);
  }
  for (const def of defs) {
    const r = rowFor(def);
    if (r) rows.appendChild(r);
  }
  wrap.append(head, rows);
  wrap.classList.toggle('engine', !!group.collapsible);
  groupEls[`${group.section}.${group.id}`] = { wrap, head };

  if (group.collapsible) {
    engineGroups[group.section] = { head, rows, title: group.title };
    paintEngine(group.section, false);
  }
  return wrap;
}

function paintEngine(sectionId, open) {
  const g = engineGroups[sectionId];
  if (!g) return;
  g.head.textContent = `${g.title} ${open ? '▾' : '▸'}`;
  g.head.setAttribute('aria-expanded', String(open));
  g.head.dataset.hint = open ? 'Click to fold the engine away.' : 'Click to unfold the engine.';
  g.rows.hidden = !open;
}

// The tooltips switch is panel furniture rather than a parameter of the
// piece. It sat in the global block until the 2026-10-12 redesign gave that
// block to the A/B, the mediums and the presets; it now lives at the bottom,
// as a small row.
function buildTooltipRow() {
  const row = document.createElement('div');
  row.className = 'row pref';
  row.dataset.tip =
    'Show these explanations in a bubble when you hover a control. Off silences them entirely.';
  row.dataset.hint =
    'A panel preference, not a parameter of the piece — it never reaches the page.';

  const label = document.createElement('label');
  label.textContent = 'tooltips';
  label.htmlFor = 'tooltips';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = 'tooltips';
  input.className = 'knob';

  const value = document.createElement('span');
  value.className = 'value';
  value.id = 'tooltips-value';

  row.append(label, input, value);
  return row;
}

// Where the panel lives (M9): the second panel preference, beside tooltips.
// It writes `panelHome` and nothing else; the service worker and the content
// script act on it the next time the panel is opened.
function buildPanelHomeRow() {
  const row = document.createElement('div');
  row.className = 'row pref';
  row.dataset.pref = PANEL_HOME.key;
  row.dataset.tip = PANEL_HOME.tip;
  row.dataset.hint = PANEL_HOME.hint;

  const label = document.createElement('label');
  label.textContent = PANEL_HOME.label;
  label.htmlFor = PANEL_HOME.key;

  const input = document.createElement('select');
  input.id = PANEL_HOME.key;
  input.className = 'knob';
  for (const [value, text] of PANEL_HOME.options) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = text;
    input.appendChild(o);
  }
  input.value = PANEL_HOME.default;

  row.append(label, input, document.createElement('span'));
  return row;
}

// --- The A/B (M1): one large button bound to `enabled` ---
// Round 3 (all three reviewers): a press shorter than LATCH_MS latches, so a
// slow, deliberate click never ends where it started. Only a press held past
// LATCH_MS is a momentary compare: the face says "holding", and release
// returns to exactly where the press began (as do pointer-leave and cancel).
// The flip itself shows under the finger at HOLD_MS, so a compare does not
// wait the full LATCH_MS to be seen; a release between the two keeps it, and
// that is the latch. Keyboard Space/Enter latch (they arrive as a click with
// detail 0; mouse clicks are handled by the pointer path).
const HOLD_MS = 250;
const LATCH_MS = 600;
const NUDGE_MS = 1500;
// Set by buildAB: a short message on the A/B's face (round 3, item 5d).
let nudgeAB = () => {};

function buildAB(def) {
  const wrap = document.createElement('div');
  wrap.className = 'ab-row';

  const ab = document.createElement('button');
  ab.className = 'ab';
  ab.id = 'ab';
  ab.dataset.key = def.key;
  ab.dataset.tip = def.tip;
  const state = document.createElement('span');
  state.className = 'ab-state';
  const say = document.createElement('span');
  say.className = 'ab-say';
  ab.append(state, say);

  inputs[def.key] = { checked: true };
  rowEls[def.key] = ab;

  let held = false; // past LATCH_MS: the "holding" face
  let nudge = null; // a transient line on the face
  let nudgeTimer = 0;
  const paint = (on) => {
    ab.classList.toggle('on', on);
    ab.classList.toggle('held', held);
    ab.classList.toggle('nudge', !!nudge && !held);
    ab.setAttribute('aria-pressed', String(on));
    state.textContent = on ? 'ON' : 'OFF';
    say.textContent = held
      ? on
        ? '— holding: bending · let go to return'
        : '— holding: page untouched · let go to return'
      : nudge
        ? `— ${nudge}`
        : on
          ? '— bending the page'
          : '— page untouched';
    globals.classList.toggle('master-off', !on);
  };
  onRender(def.key, paint);
  nudgeAB = (text) => {
    clearTimeout(nudgeTimer);
    nudge = text;
    paint(inputs[def.key].checked);
    nudgeTimer = setTimeout(() => {
      nudge = null;
      paint(inputs[def.key].checked);
    }, NUDGE_MS);
  };

  const setEnabled = (v) => {
    queueWrite(def.key, v);
    setUI(def.key, v);
  };

  let flipTimer = 0;
  let holdTimer = 0;
  let pointer = null;
  let downAt = 0;
  let from = null; // the state the press began in
  let flipped = false;
  const clearTimers = () => {
    clearTimeout(flipTimer);
    clearTimeout(holdTimer);
    flipTimer = holdTimer = 0;
  };
  ab.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pointer !== null) return;
    pointer = e.pointerId;
    downAt = performance.now();
    from = inputs[def.key].checked;
    flipped = false;
    flipTimer = setTimeout(() => {
      flipTimer = 0;
      flipped = true;
      setEnabled(!from);
    }, HOLD_MS);
    holdTimer = setTimeout(() => {
      holdTimer = 0;
      held = true;
      paint(inputs[def.key].checked);
    }, LATCH_MS);
  });
  ab.addEventListener('pointerup', (e) => {
    if (pointer === null || e.pointerId !== pointer) return;
    pointer = null;
    clearTimers();
    const wasHeld = held || performance.now() - downAt >= LATCH_MS;
    held = false;
    if (wasHeld) setEnabled(from); // a compare: back to exactly where it began
    else setEnabled(!from); // a press, however slow: latch
  });
  const abandon = (e) => {
    if (pointer === null || e.pointerId !== pointer) return;
    pointer = null;
    clearTimers();
    const wasFlipped = flipped || held;
    held = false;
    if (wasFlipped) setEnabled(from); // dragged off or cancelled: nothing changes
  };
  ab.addEventListener('pointercancel', abandon);
  ab.addEventListener('pointerleave', abandon);
  ab.addEventListener('click', (e) => {
    if (e.detail === 0) setEnabled(!inputs[def.key].checked); // keyboard
  });
  ab.addEventListener('contextmenu', (e) => e.preventDefault()); // long-press on touch

  wrap.append(ab);
  return wrap;
}

// --- The four medium chips (M7): video · images · text · audio ---
// The pill toggles its key; the caption above it jumps to the section that
// shapes that medium. Since 2026-10-11 the chips are the ONLY face of all
// four keys: text has no knobs (an on/off effect, its slider retired), so
// its caption is a plain label and there is no Text section; audio's
// master row went the same way, the chip being the master.
// `target` overrides the landing: images land on the SORT caption (the only
// knobs that shape them), with `say` in the help strip (round 3, item 6).
const CHIPS = [
  { key: 'video', label: 'video', section: 'video' },
  { key: 'images', label: 'images', section: 'video', target: 'group-video-sort', say: 'images are shaped by SORT' },
  { key: 'textScramble', label: 'text' },
  { key: 'audioEnabled', label: 'audio', section: 'audio' },
];

function buildChips() {
  const strip = document.createElement('div');
  strip.className = 'chips';
  for (const chip of CHIPS) {
    const def = defByKey[chip.key];
    const cell = document.createElement('div');
    cell.className = 'chip';
    cell.dataset.key = chip.key;

    // A medium with knobs gets a caption that jumps to them; one without
    // (text) gets a plain label — nothing to jump to.
    let name;
    if (chip.section) {
      name = document.createElement('button');
      name.textContent = `${chip.label} ↓`;
      const sectionTitle = SECTIONS.find((s) => s.id === chip.section)?.title ?? chip.section;
      name.dataset.tip = chip.target
        ? `Jump to the sort knobs in the ${sectionTitle} section: they are what shape ${chip.label}.`
        : `Jump to the ${sectionTitle} section, where ${chip.label} is shaped.`;
      name.addEventListener('click', () => {
        const head = document.getElementById(chip.target ?? `section-${chip.section}`);
        if (!head) return;
        head.scrollIntoView({ block: 'start', behavior: 'smooth' });
        head.focus({ preventScroll: true });
        whenLanded(() => flashEl(head));
        if (chip.say) say(chip.say, name);
      });
    } else {
      name = document.createElement('span');
      name.textContent = chip.label;
      name.dataset.tip = `${chip.label[0].toUpperCase()}${chip.label.slice(1)} has no knobs: the switch below is the whole control.`;
    }
    name.className = 'chip-name';

    const pill = document.createElement('button');
    pill.className = 'chip-toggle';
    pill.dataset.tip = def.tip;
    pill.dataset.hint = 'Click to switch this medium on or off. The big switch above still governs all four.';
    pill.addEventListener('click', () => {
      const v = !inputs[chip.key].checked;
      queueWrite(chip.key, v);
      setUI(chip.key, v);
      // The switch works while the piece is off, but shows nothing: say so.
      if (!inputs.enabled.checked) say('switch ON to see it', pill);
    });

    // The chip is its key's only face (no row anywhere), so it holds the
    // state for that key.
    inputs[chip.key] = { checked: true };
    rowEls[chip.key] = cell;
    onRender(chip.key, (on) => {
      cell.classList.toggle('on', on);
      pill.setAttribute('aria-pressed', String(on));
      pill.textContent = on ? 'on' : 'off';
    });

    cell.append(name, pill);
    strip.appendChild(cell);
  }
  return strip;
}

// A jump has landed when the scroller stops (scrollend), or at once if
// there was nothing to scroll; the timeout covers both.
function whenLanded(fn) {
  const scroller = document.getElementById('scroll');
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    scroller.removeEventListener('scrollend', go);
    fn();
  };
  scroller.addEventListener('scrollend', go);
  setTimeout(go, 900);
}

// The landed header acknowledges the jump with the row flash.
function flashEl(el) {
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}

{
  const bySection = new Map(SECTIONS.map((s) => [s.id, []]));
  const loose = [];
  for (const def of DEFS) {
    const bucket = def.section ? bySection.get(def.section) : null;
    if (def.section && !bucket) console.warn('[panel] unknown section', def.section, def.key);
    (bucket ?? loose).push(def);
  }
  // Sectionless keys are the global block's: the A/B plus the four chips.
  // Any other sectionless key would have no face, so it is flagged loudly.
  const chipKeys = new Set(CHIPS.map((c) => c.key));
  for (const def of loose) {
    if (def.key !== 'enabled' && !chipKeys.has(def.key)) {
      console.warn('[panel] sectionless param with no global control', def.key);
    }
  }
  globals.appendChild(buildAB(defByKey.enabled));
  for (const section of SECTIONS) {
    controls.appendChild(buildSection(section));
    const defs = bySection.get(section.id);
    // Ungrouped rows (Audio's handles, round 9) come first, straight
    // under the section header, then each group in GROUPS order with its
    // rows in DEFS order.
    for (const def of defs.filter((d) => !d.group)) {
      const r = rowFor(def);
      if (r) controls.appendChild(r);
    }
    for (const group of GROUPS.filter((g) => g.section === section.id)) {
      const members = defs.filter((d) => d.group === group.id);
      if (members.length) controls.appendChild(buildGroup(group, members));
    }
    for (const def of defs.filter(
      (d) => d.group && !GROUPS.some((g) => g.section === section.id && g.id === d.group)
    )) {
      console.warn('[panel] unknown group', def.group, def.key);
      const r = rowFor(def); // never lose a row to a typo
      if (r) controls.appendChild(r);
    }
  }
  globals.appendChild(buildChips());
  document.getElementById('prefs').append(buildTooltipRow(), buildPanelHomeRow());
}

// Column or mixer, painted now and again whenever the page changes shape (a
// window dragged wide or tall). Besides the attribute panel.css keys on, the
// one structural difference: in the mixer each engine's disclosure sits in
// its section header after the h2, so a folded engine costs no column; in
// the column it heads its own group again. setGroupShown hides the head
// wherever it lives, so the move needs nothing else.
function paintLayout() {
  const mixer = HOSTED || MIXER.matches;
  if (mixer) document.documentElement.dataset.layout = 'mixer';
  else delete document.documentElement.dataset.layout;
  for (const [id, g] of Object.entries(engineGroups)) {
    if (mixer) sectionEls[id]?.head.querySelector('h2')?.after(g.head);
    else groupEls[`${id}.engine`]?.wrap.prepend(g.head);
  }
}
paintLayout();
MIXER.addEventListener('change', paintLayout);

function writeValueCell(def, v) {
  const el = valueEls[def.key];
  if (!el) return; // a global toggle with no value cell — its renderer draws it
  if (!isNumeric(def)) {
    // A select names its own choice: its value cell stays empty, as blank
    // space beside it (John, 2026-12-07: "the label for the selected item
    // in the dropdown does not need to stand next to the dropdown since it
    // already is its own label").
    el.textContent = def.type === 'select' ? '' : fmtValue(def, v);
    return;
  }
  // Don't reformat a half-typed number under the caret — but a value that
  // arrived from somewhere else (restore, the other panel window) is
  // news, and a focused field must not sit there showing the old one. `v`
  // is stored; the field holds the view, so the typed text is compared in
  // the stored sense.
  const typed = parseFloat(el.value);
  const mine = Number.isFinite(typed) && settle(def, fromView(def, typed)) === v;
  if (document.activeElement === el && mine) return;
  el.value = fmtNumber(def, toView(def, v));
}

// The field speaks the view (what the player reads); storage the stored
// sense. `slider` is the input holding this key's view — the row's range,
// or a pad's hidden one. commit takes a typed view number, returns the view
// it settled on.
function attachNumberField(def, el, slider) {
  const commit = (n) => {
    const v = settle(def, fromView(def, n));
    // A value that had to clamp — or, on a wrapping knob, come round — says
    // so (finding 8): the row flashes. The view spans the same min..max as
    // the stored sense.
    if (n < Number(def.min) || n > Number(def.max)) flashRow(def.key);
    slider.value = toView(def, v);
    queueWrite(def.key, v);
    for (const fn of renderers[def.key] ?? []) fn(v); // e.g. the drift pad's dot
    syncFor(def.key);
    return toView(def, v);
  };
  const normalise = () => {
    const n = parseFloat(el.value);
    el.value = fmtNumber(def, Number.isFinite(n) ? commit(n) : Number(slider.value));
  };
  el.addEventListener('input', () => {
    const n = parseFloat(el.value);
    if (Number.isFinite(n)) commit(n); // the knob follows the typing, live
  });
  el.addEventListener('change', normalise); // blur or Enter: settle the text
  el.addEventListener('focus', () => el.select());
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      normalise();
      el.blur();
    } else if (e.key === 'Escape') {
      el.value = fmtNumber(def, Number(slider.value));
      el.blur();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const step = (Number(def.step) || 1) * (e.shiftKey ? 10 : 1);
      const typed = parseFloat(el.value);
      const base = Number.isFinite(typed) ? typed : Number(slider.value);
      el.value = fmtNumber(def, commit(base + (e.key === 'ArrowUp' ? step : -step)));
    }
  });
}

function setUI(key, v) {
  const def = defByKey[key];
  if (def === undefined || v === undefined) return;
  if (def.type === 'trigger') {
    inputs[key].value = Number(v) || 0; // the counter; nothing to paint
    return;
  }
  if (def.type === 'toggle') {
    inputs[key].checked = !!v;
  } else if (def.type === 'select') {
    inputs[key].value = v;
  } else {
    // Snap to the slider's own grid so field, knob and storage agree; the
    // knob shows the view.
    v = quantize(def, Number(v));
    inputs[key].value = toView(def, v);
  }
  writeValueCell(def, v);
  for (const fn of renderers[key] ?? []) fn(def.type === 'toggle' ? !!v : v);
  syncFor(key);
}

function syncFor(key) {
  if (MEDIUM_TRIGGERS.includes(key)) syncVideoUI();
  else if (AUDIO_TRIGGERS.includes(key)) syncAudioUI();
}

// `gate` is null for a live row, or the GATE name of the switch that is
// off. A gated row is hidden (and disabled, so nothing can reach it by
// keyboard either); `data-gate` records why, for the harness and for anyone
// reading the DOM.
//
// A pad's row stands for two keys, and they need not share a gate (round
// 11: dry is live with the smear off, the wash is not). So a pad row hides
// only when BOTH its keys are gated, recording the first key's gate; when
// one is, the pad stays for the live axis and the gated one folds away on
// its own — its typed field hidden (hidden, not greyed, like a row), its
// holder disabled, which the pad reads as a locked axis.
const gates = {}; // key → the GATE name hiding it, or null
function setGated(key, gate) {
  const gated = !!gate;
  gates[key] = gate || null;
  inputs[key].disabled = gated;
  if (inputs[key].button) inputs[key].button.disabled = gated; // a trigger's face
  const value = valueEls[key];
  if (value.tagName === 'INPUT') value.disabled = gated;
  const row = rowEls[key];
  let rowGate = gate || null;
  const padKeys = row.dataset.keys?.split(' ');
  if (padKeys) {
    const cell = value.closest('.pad-field');
    cell.hidden = gated;
    if (gated) cell.dataset.gate = gate;
    else delete cell.dataset.gate;
    rowGate = padKeys.every((k) => gates[k]) ? gates[padKeys[0]] : null;
    padPaint[key]?.();
  }
  row.hidden = !!rowGate;
  if (rowGate) row.dataset.gate = rowGate;
  else delete row.dataset.gate;
}

// A group whose every row is gated hides its caption too; a section whose
// medium is off hides its groups and shows the one-line note instead.
function setGroupShown(sectionId, groupId, shown) {
  const g = groupEls[`${sectionId}.${groupId}`];
  if (!g) return;
  // A group retired from the face (`hidden` in GROUPS) never shows.
  if (GROUPS.some((d) => d.section === sectionId && d.id === groupId && d.hidden)) shown = false;
  g.wrap.hidden = !shown;
  g.head.hidden = !shown; // the disclosure may live in the section header (strip)
}

function setSectionOff(sectionId, note) {
  const s = sectionEls[sectionId];
  if (!s) return;
  s.note.textContent = note || '';
  s.note.hidden = !note;
  s.head.classList.toggle('off', !!note);
}

// The Video section's gating, outermost switch first: the mediums (the
// `video`/`images` chips), then feedback, then curl.
function syncVideoUI() {
  const video = inputs.video.checked;
  const anyMedium = video || inputs.images.checked;
  const fbOn = inputs.feedbackVideo.checked;
  const flowOn = storedOf('flowAmount') > 0;
  for (const key of SORT_KEYS) {
    setGated(key, !anyMedium ? GATE.medium : FLOW_ONLY.includes(key) && !flowOn ? GATE.flow : null);
  }
  for (const key of FEEDBACK_KEYS) {
    setGated(key, !video ? GATE.video : key !== 'feedbackVideo' && !fbOn ? GATE.feedback : null);
  }
  for (const key of VIDEO_KEYS) setGated(key, !video ? GATE.video : null);
  const mirrored = storedOf('mirror') > 0;
  for (const key of MIRROR_KEYS) {
    setGated(key, !anyMedium ? GATE.medium : MIRRORS_ONLY.includes(key) && !mirrored ? GATE.mirrors : null);
  }
  for (const key of COLOUR_KEYS) setGated(key, !anyMedium ? GATE.medium : null);
  // sort holds follow motion too (video only, hidden row by row); the
  // group itself shows whenever either medium is on, as does flow.
  setGroupShown('video', 'sort', anyMedium);
  setGroupShown('video', 'flow', anyMedium);
  setGroupShown('video', 'feedback', video);
  // transform is the two pads (feedback keys, hidden row by row) and the
  // mirrors, which shape stills too: the group shows whenever either
  // medium is on, like sort.
  setGroupShown('video', 'transform', anyMedium);
  // colour is at output and has no gate of its own: whole or gone.
  setGroupShown('video', 'colour', anyMedium);
  setGroupShown('video', 'engine', anyMedium);
  setSectionOff('video', anyMedium ? null : SECTION_OFF.medium);
}

function syncAudioUI() {
  const on = inputs.audioEnabled.checked;
  const fbOn = inputs.audioFeedback.checked;
  const clearOn = inputs.audioFbClear.checked;
  for (const key of AUDIO_ONLY) {
    // The outermost switch that is off is the one recorded.
    setGated(
      key,
      !on
        ? GATE.audio
        : AUDIO_FB_ONLY.includes(key) && !fbOn
          ? GATE.smear
          : AUDIO_FB_CLEAR_ONLY.includes(key) && !clearOn
            ? GATE.clear
            : null,
    );
  }
  // The handles are group-less rows, hidden one by one above; the
  // engine is Audio's only group.
  setGroupShown('audio', 'engine', on);
  setSectionOff('audio', on ? null : SECTION_OFF.audio);
}

// --- Throttled writes (~30 Hz) so knob sweeps don't flood storage ---

const pending = {};
let flushTimer = 0;

function queueWrite(key, value) {
  pending[key] = value;
  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = 0;
      const batch = { ...pending };
      for (const k of Object.keys(pending)) delete pending[k];
      store.set(batch);
    }, 33);
  }
}

// --- Presets (M2): default, slots A·B·C, save mode, undo ---
// "default" is the compiled DEFAULTS and nothing can redefine it (it was
// labelled "original" until round 3; a stored presetBase of "original" still
// reads as default). The slots are snapshots; clicking one LOADS it. Saving
// is a visible, one-shot mode (save… then a slot), so the room slip —
// meaning to load, pressing save — cannot happen. Every load, every restore
// and every save over a filled slot offers undo for ten seconds. The base —
// the last-loaded or last-saved preset — is where a row double-click returns.

const UNDO_MS = 10000;
const presetRow = document.getElementById('presets');
const btnDefault = document.getElementById('preset-default');
const btnSave = document.getElementById('preset-save');
const btnCancel = document.getElementById('preset-cancel');
const btnUndo = document.getElementById('preset-undo');
const slotEls = Object.fromEntries(
  [...presetRow.querySelectorAll('.slot')].map((el) => [el.dataset.slot, el])
);

const emptyPresets = () => Object.fromEntries(PRESET_SLOTS.map((s) => [s, null]));
const BASE_DEFAULT = 'default';
// A stored base from before the rename ("original") is the same thing.
const readBase = (name) =>
  PRESET_SLOTS.includes(name) ? name : BASE_DEFAULT;

function normalisePresets(p) {
  const out = emptyPresets();
  if (p && typeof p === 'object') {
    for (const s of PRESET_SLOTS) {
      if (p[s] && typeof p[s] === 'object') out[s] = p[s];
    }
  }
  return out;
}

let presets = emptyPresets();
let presetBase = BASE_DEFAULT;
let saveMode = false;
// { kind: 'values', values, base } after a load or restore;
// { kind: 'slot', slot, prev, base } after saving over a filled slot.
let undoSnap = null;
let undoTimer = 0;
const flashing = new Map(); // button → transient label

{
  const stored = await store.get({ presets: null, presetBase: BASE_DEFAULT, userDefaults: null });
  presets = normalisePresets(stored.presets);
  presetBase = readBase(stored.presetBase);
  // Migration: the old single "set defaults" snapshot becomes slot A and the
  // base, so John's room settings are still what a double-click returns to.
  const legacy = stored.userDefaults;
  if (legacy && typeof legacy === 'object') {
    if (!presets.A) {
      presets.A = { ...legacy };
      presetBase = 'A';
      await store.set({ presets, presetBase });
      await store.remove('userDefaults');
    } else {
      console.warn('[panel] legacy userDefaults kept: slot A is already taken');
    }
  }
}

const slotFilled = (s) => !!presets[s];
const baseValues = () =>
  presetBase !== BASE_DEFAULT && slotFilled(presetBase) ? presets[presetBase] : null;

function currentValues() {
  const out = {};
  for (const def of DEFS) {
    const input = inputs[def.key];
    out[def.key] =
      def.type === 'toggle'
        ? input.checked
        : def.type === 'select' || def.type === 'trigger'
          ? input.value
          : storedOf(def.key);
  }
  return out;
}

// What a preset holds: every parameter except the A/B (PRESET_EXCLUDED).
function presetValues() {
  const out = currentValues();
  for (const k of PRESET_EXCLUDED) delete out[k];
  return out;
}

function applyValues(values) {
  const out = {};
  for (const def of DEFS) {
    if (PRESET_EXCLUDED.includes(def.key) || !(def.key in values)) continue;
    out[def.key] = values[def.key];
    delete pending[def.key]; // a queued knob write must not land on top
  }
  store.set(out);
  for (const [k, v] of Object.entries(out)) setUI(k, v);
}

function resetParam(key) {
  if (defByKey[key]?.type === 'trigger') return; // nothing to put back
  const v = defaultFor(key, baseValues());
  if (v === undefined) return;
  queueWrite(key, v);
  setUI(key, v);
  flashRow(key);
}

// The row acknowledges something it did on its own: a restore, a clamp.
function flashRow(key) {
  const row = rowEls[key];
  if (!row) return;
  row.classList.remove('flash');
  void row.offsetWidth; // restart the animation on a repeat
  row.classList.add('flash');
}

function flash(button, text) {
  clearTimeout(button._flashTimer);
  flashing.set(button, text);
  button.classList.add('done');
  renderPresets();
  button._flashTimer = setTimeout(() => {
    flashing.delete(button);
    button.classList.remove('done');
    renderPresets();
  }, 900);
}

const BASE_HINT = 'Marked as the base: double-clicking any row puts it back to this preset’s value.';

const DEFAULT_HINT = 'It can never be overwritten, so this way back always exists. Leaves the on/off switch where it is.';

function renderPresets() {
  presetRow.classList.toggle('saving', saveMode);
  btnDefault.textContent = flashing.get(btnDefault) ?? 'default';
  btnDefault.classList.toggle('base', presetBase === BASE_DEFAULT);
  btnDefault.disabled = saveMode;
  btnDefault.dataset.hint = presetBase === BASE_DEFAULT ? `${BASE_HINT} ${DEFAULT_HINT}` : DEFAULT_HINT;

  for (const s of PRESET_SLOTS) {
    const el = slotEls[s];
    const filled = slotFilled(s);
    el.textContent = flashing.get(el) ?? (saveMode ? (filled ? `replace ${s}` : `save → ${s}`) : s);
    el.classList.toggle('empty', !filled && !saveMode);
    el.classList.toggle('base', presetBase === s && filled);
    if (saveMode) {
      el.dataset.tip = filled
        ? `Replace what ${s} holds with the current settings. Undo puts the old ${s} back for ten seconds.`
        : `Save the current settings into the empty slot ${s}.`;
      el.dataset.hint = 'Saving marks the slot as the base. Escape or a click elsewhere cancels.';
    } else if (filled) {
      el.dataset.tip = `Load preset ${s}: every setting jumps to what was saved here (the on/off switch stays put).`;
      el.dataset.hint =
        presetBase === s ? `${BASE_HINT} Undo appears for ten seconds after a load.` : 'Undo appears for ten seconds afterwards.';
    } else {
      el.dataset.tip = `Slot ${s} is empty. Click save…, then ${s}, to keep the current settings here.`;
      el.dataset.hint = 'Nothing happens when an empty slot is clicked.';
    }
  }
  btnSave.textContent = flashing.get(btnSave) ?? 'save…';
  btnSave.hidden = saveMode;
  btnCancel.hidden = !saveMode;
  btnUndo.hidden = !undoSnap || saveMode;
  btnUndo.dataset.tip =
    undoSnap?.kind === 'slot'
      ? `Put back what ${undoSnap.slot} held before you saved over it — for ten seconds after the save.`
      : 'Put back the settings you had just before that load — for ten seconds after it.';
}

function setSaveMode(on) {
  saveMode = on;
  renderPresets();
}

// Escape or a click elsewhere: leave save mode, and say nothing was saved.
function cancelSave() {
  setSaveMode(false);
  flash(btnSave, 'cancelled');
}

function offerUndo(snap) {
  undoSnap = snap;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    undoSnap = null;
    renderPresets();
  }, UNDO_MS);
  renderPresets();
}

function setBase(name) {
  presetBase = name;
  store.set({ presetBase });
}

function loadPreset(name) {
  const isDefault = name === BASE_DEFAULT;
  const button = isDefault ? btnDefault : slotEls[name];
  if (!isDefault && !slotFilled(name)) {
    flash(button, 'empty');
    return;
  }
  const snap = { kind: 'values', values: presetValues(), base: presetBase };
  const source = isDefault ? null : presets[name];
  const values = {};
  for (const def of DEFS) values[def.key] = defaultFor(def.key, source);
  applyValues(values);
  setBase(name);
  offerUndo(snap);
  flash(button, isDefault ? 'restored' : 'loaded');
  // The load landed, but with the piece off there is nothing to see yet.
  if (!inputs.enabled.checked) nudgeAB('switch ON to see it');
}

function saveTo(slot) {
  const prev = presets[slot];
  const base = presetBase;
  presets = { ...presets, [slot]: presetValues() };
  store.set({ presets });
  setBase(slot); // what you just saved is what a double-click returns to
  setSaveMode(false);
  if (prev) offerUndo({ kind: 'slot', slot, prev, base });
  flash(slotEls[slot], `saved to ${slot}`);
}

btnDefault.addEventListener('click', () => {
  if (!saveMode) loadPreset(BASE_DEFAULT);
});
for (const [s, el] of Object.entries(slotEls)) {
  el.addEventListener('click', () => (saveMode ? saveTo(s) : loadPreset(s)));
}
btnSave.addEventListener('click', () => setSaveMode(true));
btnCancel.addEventListener('click', () => setSaveMode(false));
btnUndo.addEventListener('click', () => {
  if (!undoSnap) return;
  const snap = undoSnap;
  undoSnap = null;
  clearTimeout(undoTimer);
  if (snap.kind === 'slot') {
    // Undo a save-over: the slot gets its old contents back; the knobs stay.
    presets = { ...presets, [snap.slot]: snap.prev };
    store.set({ presets });
  } else {
    applyValues(snap.values);
  }
  setBase(snap.base);
  renderPresets();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && saveMode) cancelSave();
});
document.addEventListener(
  'pointerdown',
  (e) => {
    if (saveMode && !presetRow.contains(e.target)) cancelSave();
  },
  true
);

// --- The shortcuts line: the real bindings when Chrome will say ---
// chrome.commands.getAll() reports what the user actually has (they can
// rebind at chrome://extensions/shortcuts); outside the extension the
// manifest's suggested keys stand in; failing both, the hardcoded line in
// panel.html stays.
(async () => {
  const keysEl = document.getElementById('keys');
  const keys = {};
  try {
    if (typeof chrome !== 'undefined' && chrome.commands?.getAll) {
      for (const c of await chrome.commands.getAll()) keys[c.name] = c.shortcut || 'no key set';
    } else {
      const m = await (await fetch(new URL('../manifest.json', import.meta.url))).json();
      for (const [name, c] of Object.entries(m.commands ?? {})) {
        if (c.suggested_key?.default) keys[name] = c.suggested_key.default;
      }
    }
  } catch {
    return;
  }
  if (keys['toggle-effect'] && keys['open-panel']) {
    keysEl.textContent = `${keys['toggle-effect']}  on/off   ·   ${keys['open-panel']}  this panel`;
  }
})();

// --- Tooltips (John, 2026-08-20: everything explains itself on hover) ---
// The copy is a bubble beside the hovered control (2026-10-11, John: the
// help strip and its column took real estate and stayed even with tooltips
// off; in an ideal panel they would be unnecessary). Nothing shows at rest.
// The bubble sits above the control when there is room, else below, and
// is clamped to the viewport; it ignores the pointer so appearing beside
// the hovered row cannot steal the hover. A one-line message (`say`) uses
// the same bubble for a moment, anchored to what was clicked.

const tipEl = document.getElementById('tooltip');
const tipToggle = document.getElementById('tooltips');
const tipToggleValue = document.getElementById('tooltips-value');
const TIP_GAP = 6; // px between the bubble and its anchor
const TIP_MARGIN = 4; // px kept from the viewport's edges
const SAY_MS = 1800;
let tooltipsOn = (await store.get({ tooltips: true })).tooltips !== false;
let tipTimer = 0;
let tipHost = null; // under the pointer
let tipShown = null; // whose tip the bubble is showing (after the delay)
let tipSay = null; // a transient one-line message
let sayAnchor = null; // what the message is about
let sayTimer = 0;

function tipLine(text) {
  const p = document.createElement('div');
  p.textContent = text;
  return p;
}

// Place the bubble beside `anchor`: above if it fits, else below, else
// wherever it fits in the viewport; never off the edges.
function placeTip(anchor) {
  const r = anchor.getBoundingClientRect();
  const w = tipEl.offsetWidth;
  const h = tipEl.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  let top = r.top - h - TIP_GAP;
  if (top < TIP_MARGIN) top = r.bottom + TIP_GAP;
  if (top + h > vh - TIP_MARGIN) top = Math.max(TIP_MARGIN, vh - h - TIP_MARGIN);
  let left = r.left;
  if (left + w > vw - TIP_MARGIN) left = vw - w - TIP_MARGIN;
  if (left < TIP_MARGIN) left = TIP_MARGIN;
  tipEl.style.left = `${Math.round(left)}px`;
  tipEl.style.top = `${Math.round(top)}px`;
}

function renderTip() {
  const anchor = tipSay ? sayAnchor : tipShown;
  // No bubble in the rail: there is no room beside a 22 px control.
  const show = tooltipsOn && !!anchor && anchor.isConnected && !(HOSTED && RAIL.matches);
  tipEl.hidden = !show;
  if (!show) return;
  tipEl.textContent = '';
  tipEl.classList.toggle('say', !!tipSay);
  if (tipSay) {
    tipEl.appendChild(tipLine(tipSay));
  } else {
    tipEl.appendChild(tipLine(tipShown.dataset.tip));
    if (tipShown.dataset.hint) {
      const hint = document.createElement('p');
      hint.className = 'hint';
      hint.textContent = tipShown.dataset.hint;
      tipEl.appendChild(hint);
    }
    if (tipShown.dataset.param) {
      const key = document.createElement('p');
      key.className = 'key';
      key.textContent = `key: ${tipShown.dataset.param}`;
      tipEl.appendChild(key);
    }
  }
  placeTip(anchor);
}

function hideTip() {
  clearTimeout(tipTimer);
  tipTimer = 0;
  if (!tipShown) return;
  tipShown = null;
  renderTip();
}

// A short line beside `anchor`: what a click did that the panel cannot
// show. With tooltips off the bubble is gone, so the message goes nowhere.
function say(text, anchor) {
  clearTimeout(sayTimer);
  tipSay = text;
  sayAnchor = anchor ?? sayAnchor;
  renderTip();
  sayTimer = setTimeout(() => {
    tipSay = null;
    renderTip();
  }, SAY_MS);
}

function setTooltips(on) {
  tooltipsOn = on;
  tipToggle.checked = on;
  tipToggleValue.textContent = on ? 'on' : 'off';
  clearTimeout(tipTimer);
  tipShown = null;
  renderTip();
}

document.addEventListener('mouseover', (e) => {
  const host = e.target?.closest?.('[data-tip]') ?? null;
  if (host === tipHost) return;
  tipHost = host;
  hideTip();
  if (!tooltipsOn || !host) return;
  tipTimer = setTimeout(() => {
    tipShown = host;
    renderTip();
  }, 280);
});
document.addEventListener('mouseout', (e) => {
  if (e.relatedTarget) return; // still inside the panel
  tipHost = null;
  hideTip();
});
document.addEventListener('mousedown', hideTip);
document.addEventListener('keydown', hideTip);
document.addEventListener('wheel', hideTip, { passive: true });
window.addEventListener('blur', hideTip);

tipToggle.addEventListener('change', () => {
  setTooltips(tipToggle.checked);
  store.set({ tooltips: tooltipsOn });
});

// --- The engine disclosures (M4/M8): folded by default, remembered ---
// One storage key, `engineOpen` = {video, audio}; panel furniture like
// `tooltips`, outside DEFAULTS.

let engineOpen = { video: false, audio: false };

function normaliseEngineOpen(v) {
  const o = v && typeof v === 'object' ? v : {};
  return { video: o.video === true, audio: o.audio === true };
}

function setEngineOpen(sectionId, open, persist) {
  engineOpen = { ...engineOpen, [sectionId]: open };
  paintEngine(sectionId, open);
  if (persist) store.set({ engineOpen });
}

engineOpen = normaliseEngineOpen((await store.get({ engineOpen: null })).engineOpen);
for (const id of Object.keys(engineGroups)) paintEngine(id, engineOpen[id]);

// --- Where the panel lives (M9) ---
// Read and written here; acted on by the service worker (toolbar icon,
// Ctrl+Shift+P) and the content script (the strip) on the next open.

const homeSelect = document.getElementById(PANEL_HOME.key);
const normaliseHome = (v) => (PANEL_HOMES.includes(v) ? v : PANEL_HOME.default);

homeSelect.value = normaliseHome((await store.get({ [PANEL_HOME.key]: PANEL_HOME.default }))[PANEL_HOME.key]);
homeSelect.addEventListener('change', () => {
  store.set({ [PANEL_HOME.key]: normaliseHome(homeSelect.value) });
});

// In the strip the panel is an iframe inside the page. It tells the strip
// when it has booted (so a strip whose iframe never loads can take itself
// down and leave the page as it was), asks it to grow or fold when the fold
// button is pressed — or, on the rail, when a click lands anywhere that is
// not a control (the title and the gaps count as empty), so the whole bar
// is a target — and passes Ctrl+Shift+P up when the keystroke lands inside
// the panel and no Chrome command claimed it first. Whether the frame is
// the rail or the mixer is read from its own height (RAIL), so no state has
// to travel down.
const foldBtn = document.getElementById('strip-fold');
if (HOSTED) {
  const tell = (op) => {
    try {
      if (window.parent !== window) window.parent.postMessage({ type: 'deflection:strip', op }, '*');
    } catch {
      // no parent to tell: the strip's own timeout covers it
    }
  };
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && e.code === 'KeyP') {
      e.preventDefault();
      tell('toggle');
    }
  });
  // A press that only cancels save mode (see above) does just that. Window
  // capture runs before the document's, so this sees saveMode as it was.
  let cancelling = false;
  window.addEventListener('pointerdown', () => (cancelling = saveMode), true);
  document.addEventListener('click', (e) => {
    const cancelled = cancelling;
    cancelling = false;
    if (RAIL.matches && !cancelled && !e.target.closest('button, input, select, label, .chip, a')) tell('toggle');
  });
  foldBtn.hidden = false;
  // The rail suppresses the hover bubble, so its empty space says what a
  // click does with a plain title instead (only the masthead carries it:
  // the controls keep their own meaning under the pointer).
  const masthead = document.querySelector('.masthead');
  const paintFold = () => {
    const rail = RAIL.matches;
    foldBtn.textContent = rail ? '▴' : '▾';
    foldBtn.setAttribute('aria-expanded', String(!rail));
    foldBtn.dataset.hint = rail ? 'Unfold the mixer.' : 'Fold back to one line.';
    if (rail) masthead.title = 'Click the rail to unfold the mixer (Ctrl+Shift+P)';
    else masthead.removeAttribute('title');
  };
  RAIL.addEventListener('change', paintFold);
  paintFold();
  foldBtn.addEventListener('click', () => tell('toggle'));
  queueMicrotask(() => tell('ready'));
}

// --- Hydrate, subscribe ---

const current = pinFixed(await store.get(DEFAULTS)); // FIXED keys show their defaults
for (const def of DEFS) setUI(def.key, current[def.key]);
renderPresets();
setTooltips(tooltipsOn);

store.onChanged((changes) => {
  for (const [key, { newValue }] of Object.entries(changes)) {
    if (key === 'presets') {
      presets = normalisePresets(newValue);
      renderPresets();
    } else if (key === 'presetBase') {
      presetBase = readBase(newValue);
      renderPresets();
    } else if (key === 'tooltips') {
      setTooltips(newValue !== false);
    } else if (key === PANEL_HOME.key) {
      homeSelect.value = normaliseHome(newValue);
    } else if (key === 'engineOpen') {
      engineOpen = normaliseEngineOpen(newValue);
      for (const id of Object.keys(engineGroups)) paintEngine(id, engineOpen[id]);
    } else if (FIXED.includes(key)) {
      // not optional: a stored value never reaches the panel (params.js)
    } else if (key in inputs) {
      setUI(key, newValue);
    }
  }
});

// --- Audio status line (finding 7): what the active tab is processing ---
// Content scripts post `{type: 'deflection:stats', op: 'put', audio}` to the
// service worker, which keeps the latest per tab (summed over frames). The
// panel asks for the active tab's on open and every 2 s (`op: 'get'`), and
// takes the worker's pushes (`op: 'push'`) between asks. Outside the
// extension — the dev preview, the panel harness — there is no runtime, and
// the line stays empty.

const STATS_TYPE = 'deflection:stats';
const audioStatusEl = document.getElementById('audio-status');
const runtime = typeof chrome !== 'undefined' ? chrome.runtime : undefined;
const canAskStats = !!(runtime?.id && runtime.sendMessage && runtime.onMessage);
let statsTabId = null;
let statsAudio = null;
let statsKnown = false;

function renderAudioStatus() {
  if (!audioStatusEl) return;
  if (!canAskStats || !statsKnown) {
    audioStatusEl.textContent = '';
    return;
  }
  const plural = (n, one, many) => (n === 1 ? one : many);
  let text;
  if (!inputs.enabled.checked) text = 'piece off — sound plays untouched';
  else if (!inputs.audioEnabled.checked) text = 'audio off — sound plays untouched';
  else if (!statsAudio || !statsAudio.taps) text = 'nothing on this page to tap';
  else if (statsAudio.engaged > 0) {
    const n = statsAudio.engaged;
    text = `${n} ${plural(n, 'source', 'sources')} through the body`;
  } else {
    const n = statsAudio.taps;
    text = `${n} ${plural(n, 'source', 'sources')} on this page, ${plural(n, 'not', 'none')} reaching the body`;
  }
  audioStatusEl.textContent = text;
}

onRender('enabled', renderAudioStatus);
onRender('audioEnabled', renderAudioStatus);

if (canAskStats) {
  const ask = () => {
    try {
      Promise.resolve(runtime.sendMessage({ type: STATS_TYPE, op: 'get' }))
        .then((reply) => {
          if (!reply || reply.type !== STATS_TYPE) return;
          statsTabId = reply.tabId ?? null;
          statsAudio = reply.audio ?? null;
          statsKnown = true;
          renderAudioStatus();
        })
        .catch(() => {});
    } catch {
      // the extension was reloaded under this window: stay quiet
    }
  };
  try {
    runtime.onMessage.addListener((msg) => {
      if (msg?.type !== STATS_TYPE || msg.op !== 'push') return;
      if (statsTabId === null || msg.tabId !== statsTabId) return;
      statsAudio = msg.audio ?? null;
      statsKnown = true;
      renderAudioStatus();
    });
  } catch {
    // no listener: the 2 s ask still keeps the line current
  }
  ask();
  setInterval(ask, 2000);
}
renderAudioStatus();
