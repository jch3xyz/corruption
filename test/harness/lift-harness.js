// The lift matrix (round 9 spike, 2026-12-06). John asked whether the bottom
// strip could lift the page instead of covering it. This page measures, by
// script, what each in-page candidate does to each kind of layout — the
// fixtures in test/fixtures/lift/ — with a stand-in strip at the rail and
// the mixer heights. It is a REFERENCE, not a regression suite: it asserts
// nothing, it prints the matrix (and leaves it on window.__matrix), so the
// reasoning behind "what the strip does to the page" can be re-run instead
// of re-argued. The shipped behaviour is pinned in strip-harness.js.
//
//   node test/headless.mjs lift          (or open /test/harness/lift.html)
//
// Columns (y = holds, n = fails, · = not applicable to that layout):
//   shift   nothing top-anchored moved at scroll 0
//   noscrl  a root that did not scroll still does not
//   scrollY window.scrollTo / scrollY still drive the page
//   hdr     a fixed header stays at the viewport top while scrolling
//   sticky  a sticky top bar still sticks; the scroll listener still loads
//   end     the page's last content can be brought above the strip
//   view    scrollIntoView({block:'end'}) lands above the strip
//   ftr     the fixed footer / the shell's bottom bar / a bottom-sticky bar
//           (mid-scroll) sits above the strip
//   back    undo restores the root's attributes (byte for byte), computed
//           styles and rects
//   page    (inline fixture) the page's own later write to <html> survives
//
// noscrl uses a programmatic scroll: a root locked with overflow:hidden
// cannot be wheeled, but scrollIntoView and focus can still move it, so a
// document made taller than its viewport there is a real change.

import { createLift } from '../../source/content/strip.js';

const stage = document.getElementById('stage');
const out = document.getElementById('out');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VIEW_H = 600;

const PAGES = [
  ['flow', 'flow.html'],
  ['flow, height:100% chain', 'flow.html?pct=1'],
  ['flow, shorter than viewport', 'flow.html?short=1'],
  ['flow + fixed header/footer', 'flow.html?fixed=1'],
  ['shell 100dvh, root locked', 'shell.html'],
  ['shell 100dvh, root open', 'shell.html?open=1'],
  ['shell height:100% chain', 'shell.html?pct=1'],
  ['sticky + scroll listener', 'sticky.html'],
  ['page-owned inline root styles', 'inline.html'],
  // Round 11: the YouTube watch page's layout, measured on the live site.
  ['absolute app, 0 px root (YouTube)', 'abs.html'],
];

// A technique sets inline !important declarations on the roots and returns
// an undo that puts back exactly what was there.
function styler() {
  const saved = [];
  return {
    set(el, prop, value) {
      saved.push([el, prop, el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop), el.getAttribute('style')]);
      el.style.setProperty(prop, value, 'important');
    },
    undo() {
      for (const [el, prop, v, prio, attr] of saved.reverse()) {
        if (v) el.style.setProperty(prop, v, prio);
        else el.style.removeProperty(prop);
        // Byte-exact where the page has not written since.
        if (attr === null) { if (el.getAttribute('style') === '') el.removeAttribute('style'); }
      }
    },
  };
}
const px = (el, prop) => parseFloat(el.ownerDocument.defaultView.getComputedStyle(el)[prop]) || 0;

const TECHNIQUES = [
  ['cover (today)', () => () => {}],
  ['pad <html>', (d, H) => { const s = styler(); const r = d.documentElement; s.set(r, 'padding-bottom', `${px(r, 'paddingBottom') + H}px`); return s.undo; }],
  ['pad <body>', (d, H) => { const s = styler(); s.set(d.body, 'padding-bottom', `${px(d.body, 'paddingBottom') + H}px`); return s.undo; }],
  ['scroll-padding only', (d, H) => { const s = styler(); s.set(d.documentElement, 'scroll-padding-bottom', `${H}px`); return s.undo; }],
  ['shrink <html> height', (d, H) => { const s = styler(); s.set(d.documentElement, 'height', `calc(100% - ${H}px)`); return s.undo; }],
  ['<html> absolute, bottom inset', (d, H) => { const s = styler(); const r = d.documentElement; s.set(r, 'position', 'absolute'); s.set(r, 'top', '0'); s.set(r, 'left', '0'); s.set(r, 'right', '0'); s.set(r, 'bottom', `${H}px`); return s.undo; }],
  ['<html> fixed, bottom inset', (d, H) => { const s = styler(); const r = d.documentElement; s.set(r, 'position', 'fixed'); s.set(r, 'top', '0'); s.set(r, 'left', '0'); s.set(r, 'right', '0'); s.set(r, 'bottom', `${H}px`); return s.undo; }],
  ['scroll moved into <body>', (d, H) => { const s = styler(); const r = d.documentElement; s.set(r, 'height', `calc(100vh - ${H}px)`); s.set(r, 'overflow', 'hidden'); s.set(d.body, 'height', '100%'); s.set(d.body, 'overflow', 'auto'); return s.undo; }],
  ['…plus transform on <html>', (d, H) => { const s = styler(); const r = d.documentElement; s.set(r, 'height', `calc(100vh - ${H}px)`); s.set(r, 'overflow', 'hidden'); s.set(r, 'transform', 'translateZ(0)'); s.set(d.body, 'height', '100%'); s.set(d.body, 'overflow', 'auto'); return s.undo; }],
  ['transform on <html> + pad', (d, H) => { const s = styler(); const r = d.documentElement; s.set(r, 'transform', 'translateZ(0)'); s.set(r, 'padding-bottom', `${px(r, 'paddingBottom') + H}px`); return s.undo; }],
  ['contain:layout <html> + shrink', (d, H) => { const s = styler(); const r = d.documentElement; s.set(r, 'contain', 'layout'); s.set(r, 'height', `calc(100vh - ${H}px)`); return s.undo; }],
  // Round 11: scrollable overflow added directly — an empty element just past
  // the document's end. Unguarded here (it lengthens ANY document it is
  // given, shells included); the shipped lift uses it only where the root
  // already scrolls and padding did not lengthen the page.
  ['spacer past the end, unguarded', (d, H) => { const r = d.documentElement; const e = d.createElement('deflection-lift'); e.style.cssText = `all:initial;position:absolute;left:0;top:${r.scrollHeight}px;width:1px;height:${H}px;visibility:hidden;pointer-events:none;display:block`; r.appendChild(e); return () => e.remove(); }],
  ['SHIPPED: guarded pad, else spacer, + scroll-padding', (d, H) => { const l = createLift(d); l.sync(H); return () => l.clear(); }],
];

const KEYS = ['shift', 'noscrl', 'scrollY', 'hdr', 'sticky', 'end', 'view', 'ftr', 'back', 'page'];

async function load(url) {
  await new Promise((res) => {
    stage.addEventListener('load', res, { once: true });
    stage.src = `../fixtures/lift/${url}${url.includes('?') ? '&' : '?'}t=${Math.random()}`;
  });
  const w = stage.contentWindow;
  await new Promise((r) => w.requestAnimationFrame(() => w.requestAnimationFrame(r)));
  return w;
}
const frames = (w, n = 2) => new Promise((r) => { const step = () => (n-- > 0 ? w.requestAnimationFrame(step) : r()); step(); });

const COMPUTED = ['paddingBottom', 'height', 'overflowX', 'overflowY', 'position', 'transform', 'contain', 'scrollPaddingBottom', 'bottom'];
function snapshot(w) {
  const d = w.document;
  const rect = (id) => { const e = d.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(); };
  const cs = (el) => { const c = w.getComputedStyle(el); return COMPUTED.map((k) => c[k]).join('|'); };
  return JSON.stringify({
    html: d.documentElement.getAttribute('style'),
    body: d.body.getAttribute('style'),
    chtml: cs(d.documentElement),
    cbody: cs(d.body),
    rects: ['top', 'hdr', 'ftr', 'player', 'controls', 'inner', 'sticky', 'hero'].map(rect),
    sh: d.scrollingElement.scrollHeight,
    scroll: [w.scrollX, w.scrollY],
  });
}

async function measure(url, apply, H) {
  const w = await load(url);
  const d = w.document;
  const se = d.scrollingElement;
  const $ = (id) => d.getElementById(id);
  const stripTop = VIEW_H - H;
  const res = {};
  const before = snapshot(w);
  if (w.__rewrite) {
    // The page's raw attribute, through one apply/undo round trip.
    apply(d, H)();
    res.back = snapshot(w) === before;
  }
  const topRects = ['top', 'hdr', 'player', 'sticky', 'hero'].map((id) => $(id)?.getBoundingClientRect().top ?? null).join();
  const scrolled = se.scrollHeight > se.clientHeight + 1;
  const inner = $('inner');

  // The stand-in strip: where the real host sits.
  const bar = d.createElement('div');
  bar.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${H}px;background:rgba(232,232,100,.35);z-index:2147483647;pointer-events:none`;
  d.documentElement.appendChild(bar);
  const undo = apply(d, H);
  await frames(w);

  res.shift = ['top', 'hdr', 'player', 'sticky', 'hero'].map((id) => $(id)?.getBoundingClientRect().top ?? null).join() === topRects;
  res.noscrl = scrolled ? null : !(se.scrollHeight > se.clientHeight + 1) && (w.scrollTo(0, 50), w.scrollY === 0);
  w.scrollTo(0, 0);
  if (scrolled) {
    w.scrollTo(0, 200);
    await frames(w);
    res.scrollY = w.scrollY === 200;
    if ($('hdr') && w.getComputedStyle($('hdr')).display !== 'none') res.hdr = Math.abs($('hdr').getBoundingClientRect().top) < 0.5;
    if ($('sticky')) {
      // Scroll to the end until the listener has loaded its three pages.
      for (let i = 0; i < 8; i++) { w.scrollTo(0, 1e7); (d.body.scrollTop = 1e7); await frames(w, 3); }
      res.sticky = Math.abs($('sticky').getBoundingClientRect().top) < 0.5 && w.__loads === 3 && w.__lastY === w.scrollY && w.scrollY > 0;
    }
  }
  // The end of the content, brought as far up as the page allows.
  w.scrollTo(0, 1e7);
  d.body.scrollTop = 1e7; // the scroller, for the technique that moves it
  if (inner) inner.scrollTop = 1e7;
  await frames(w);
  const end = $('end');
  if (end) res.end = end.getBoundingClientRect().bottom <= stripTop + 0.5;
  const foot = $('ftr') && w.getComputedStyle($('ftr')).display !== 'none' ? $('ftr') : $('controls');
  if (foot) res.ftr = foot.getBoundingClientRect().bottom <= stripTop + 0.5;
  if ($('stickyb')) {
    w.scrollTo(0, 300); d.body.scrollTop = 300;
    await frames(w);
    res.ftr = $('stickyb').getBoundingClientRect().bottom <= stripTop + 0.5;
  }
  const mid = $('mid');
  if (mid && scrolled) {
    w.scrollTo(0, 0); d.body.scrollTop = 0;
    mid.scrollIntoView({ block: 'end' });
    await frames(w);
    res.view = mid.getBoundingClientRect().bottom <= stripTop + 0.5;
  }
  // The page writes its own root styles while the technique is in place.
  let pageWrote = null;
  if (w.__rewrite) { w.__rewrite(); pageWrote = d.documentElement.getAttribute('style'); }
  w.scrollTo(0, 0); d.body.scrollTop = 0;
  if (inner) inner.scrollTop = 0;
  undo();
  bar.remove();
  await frames(w);
  if (pageWrote !== null) {
    res.page = d.documentElement.getAttribute('style') === pageWrote;
  } else if ($('sticky')) {
    res.back = d.documentElement.getAttribute('style') === JSON.parse(before).html && d.body.getAttribute('style') === JSON.parse(before).body;
  } else {
    res.back = snapshot(w) === before;
  }
  return res;
}

const cell = (v) => (v === true ? '<td class="y">y</td>' : v === false ? '<td class="n">n</td>' : '<td class="na">·</td>');

(async () => {
  const matrix = {};
  try {
    for (const H of [40, 240]) {
      matrix[H] = {};
      for (const [tname, apply] of TECHNIQUES) {
        matrix[H][tname] = {};
        let html = `<table><caption>${tname} — strip ${H} px</caption><tr><th>layout</th>${KEYS.map((k) => `<th>${k}</th>`).join('')}</tr>`;
        for (const [pname, url] of PAGES) {
          const r = await measure(url, apply, H);
          matrix[H][tname][pname] = r;
          html += `<tr><td>${pname}</td>${KEYS.map((k) => cell(r[k])).join('')}</tr>`;
        }
        out.insertAdjacentHTML('beforeend', `${html}</table>`);
      }
    }
    window.__matrix = matrix;
    document.getElementById('state').innerHTML = '<span id="done" class="pass">COMPLETE: 1 passed, 0 failed</span>';
  } catch (e) {
    window.__matrix = matrix;
    document.getElementById('state').innerHTML = `<span class="fail">lift matrix crashed: ${e.message}</span> <span id="done" class="fail">COMPLETE: 0 passed, 1 failed</span>`;
  }
})();
