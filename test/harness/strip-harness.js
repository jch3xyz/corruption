// Strip harness (design review M9; the default home — first 2026-10-11,
// again since 2026-12-06).
// Mounts the in-page strip from source/content/strip.js on a mock video
// page with hostile CSS, with no extension around it: the strip's iframe
// loads the shipped source/panel/panel.html?layout=strip, which runs on
// panel.js's own storage shim. Checks the housing — the rail at rest
// (RAIL_HEIGHT) with the CORRUPTION tab on its top edge, the mixer when open
// (STRIP_HEIGHT), isolation from page CSS, fold/unfold by the panel's
// button, by a click on the rail's empty space, by the tab, keyboard and
// message, focus, fullscreen, tab visibility —
// the failure path: a panel that never boots takes the strip down and
// leaves the page exactly as it was — and the lift (round 9, tier 6): what
// the strip does to the page it sits on, on the layouts in
// test/fixtures/lift/ (the reasoning is the matrix in lift.html).
//
// Run: python3 test/serve.py  →  http://localhost:8437/test/harness/strip.html

import { mountStrip, RAIL_HEIGHT, STRIP_HEIGHT } from '../../source/content/strip.js';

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
const SRC = '../../source/panel/panel.html?layout=strip';

async function until(fn, ms = 8000) {
  const deadline = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > deadline) return false;
    await sleep(40);
  }
  return true;
}

// What "the page" is, for the untouched checks: everything but the strip.
function pageSnapshot() {
  return JSON.stringify({
    html: document.documentElement.getAttribute('style'),
    body: document.body.getAttribute('style'),
    bodyKids: document.body.children.length,
    htmlKids: [...document.documentElement.children].filter((e) => e.tagName !== 'DEFLECTION-STRIP').length,
    scroll: [scrollX, scrollY],
  });
}

function keyP(target = window) {
  const e = new KeyboardEvent('keydown', {
    key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true,
  });
  target.dispatchEvent(e);
  return e;
}

function setFullscreen(el) {
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => el });
  document.dispatchEvent(new Event('fullscreenchange'));
}

function setVisibility(state) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

// --- tier 6: the lift (round 9) ---------------------------------------------
// John asked for the page to be lifted instead of covered. What an in-page
// strip can do about that was measured in lift.html; these checks pin what
// shipped: a document that scrolls gets its END padded clear of the strip
// and scroll-into-view lands above it; everything else — shells, fixed
// footers — stays covered and UNTOUCHED; and every way out puts the page's
// root back byte for byte. Since round 11 a scrolling document that padding
// cannot lengthen (YouTube's 0 px root; a root pinned at height:100%) is
// lifted the second way, by a spacer past its end. Each fixture
// (test/fixtures/lift/) loads in a same-origin frame and takes the real
// mountStrip on its own document.
const LIFT_VIEW = 600;

async function liftStage(url) {
  let frame = document.getElementById('lift-stage');
  if (!frame) {
    frame = document.createElement('iframe');
    frame.id = 'lift-stage';
    // Inline !important: this page's hostile CSS hides every iframe.
    frame.setAttribute(
      'style',
      `display:block !important;border:0 !important;position:fixed;left:-2000px;top:0;width:900px;height:${LIFT_VIEW}px;`
    );
    document.documentElement.appendChild(frame);
  }
  await new Promise((res) => {
    frame.addEventListener('load', res, { once: true });
    frame.src = `../fixtures/lift/${url}${url.includes('?') ? '&' : '?'}t=${Math.random()}`;
  });
  await sleep(60);
  return frame.contentWindow;
}

const rootState = (w) =>
  JSON.stringify([
    w.document.documentElement.getAttribute('style'),
    w.document.body.getAttribute('style'),
    w.document.documentElement.scrollHeight,
    getComputedStyle(w.document.documentElement).paddingBottom,
  ]);

async function tierLift() {
  tier('tier 6 — the lift: a scrolling document ends above the strip; nothing else is touched');
  // A panel that never boots, with a timeout that never comes: the housing
  // is what is under test here.
  const mount = (w, opts = {}) => mountStrip({ src: 'about:blank', doc: w.document, readyTimeoutMs: 600000, ...opts });
  const bottomOf = (w, id) => w.document.getElementById(id).getBoundingClientRect().bottom;
  const toEnd = async (w) => {
    w.scrollTo(0, 1e7);
    await sleep(60);
  };

  {
    const w = await liftStage('flow.html');
    const root = w.document.documentElement;
    const before = rootState(w);
    await toEnd(w);
    const coveredEnd = bottomOf(w, 'end');
    w.scrollTo(0, 0);
    const strip = mount(w);
    await sleep(60);
    check(
      `a flow document under the rail is lifted by ${RAIL_HEIGHT} px: two declarations on <html>, the document exactly that much taller`,
      strip.lifted === RAIL_HEIGHT &&
        root.style.getPropertyValue('padding-bottom') === `${RAIL_HEIGHT}px` &&
        root.style.getPropertyValue('scroll-padding-bottom') === `${RAIL_HEIGHT}px` &&
        root.style.length === 2 &&
        root.scrollHeight === JSON.parse(before)[2] + RAIL_HEIGHT
    );
    await toEnd(w);
    check(
      `its last line ends above the rail (bottom ${Math.round(bottomOf(w, 'end'))} ≤ ${LIFT_VIEW - RAIL_HEIGHT}; covered, it stopped at ${Math.round(coveredEnd)})`,
      bottomOf(w, 'end') <= LIFT_VIEW - RAIL_HEIGHT + 0.5 && coveredEnd > LIFT_VIEW - RAIL_HEIGHT
    );
    w.scrollTo(0, 0);
    w.document.getElementById('mid').scrollIntoView({ block: 'end' });
    await sleep(60);
    check('scrollIntoView lands above the rail, not under it', bottomOf(w, 'mid') <= LIFT_VIEW - RAIL_HEIGHT + 0.5);
    strip.setOpen(true, false);
    await toEnd(w);
    check(
      `unfolded, the lift follows the mixer (${STRIP_HEIGHT} px) and the last line clears it`,
      strip.lifted === STRIP_HEIGHT && bottomOf(w, 'end') <= LIFT_VIEW - STRIP_HEIGHT + 0.5
    );
    strip.setOpen(false, false);
    await sleep(60);
    check('folded, it comes back to the rail', strip.lifted === RAIL_HEIGHT && root.style.getPropertyValue('padding-bottom') === `${RAIL_HEIGHT}px`);
    w.scrollTo(0, 0);
    Object.defineProperty(w.document, 'fullscreenElement', { configurable: true, get: () => w.document.body });
    w.document.dispatchEvent(new w.Event('fullscreenchange'));
    check('fullscreen takes the lift back with the strip (the root is as it was)', strip.lifted === 0 && rootState(w) === before);
    delete w.document.fullscreenElement;
    w.document.dispatchEvent(new w.Event('fullscreenchange'));
    check('and leaving fullscreen lifts again', strip.lifted === RAIL_HEIGHT);
    strip.destroy();
    check('destroy puts the root back exactly (no style attribute, same height)', rootState(w) === before && !root.hasAttribute('style'));
    const plain = mount(w, { lift: false });
    check('mounted with lift off, the strip touches nothing', plain.lifted === 0 && rootState(w) === before);
    plain.destroy();
  }

  {
    const w = await liftStage('flow.html?fixed=1');
    const strip = mount(w);
    await sleep(60);
    w.scrollTo(0, 200);
    await sleep(60);
    const hdr = w.document.getElementById('hdr').getBoundingClientRect();
    const ftr = w.document.getElementById('ftr').getBoundingClientRect();
    check(
      'with fixed bars the document is lifted, window.scrollY still drives it, the fixed header stays at the top — and the fixed footer stays under the strip (not lifted: nothing of the page’s is moved)',
      strip.lifted === RAIL_HEIGHT && w.scrollY === 200 && Math.abs(hdr.top) < 0.5 && Math.abs(ftr.bottom - LIFT_VIEW) < 0.5
    );
    strip.destroy();
  }

  for (const [name, url] of [
    ['an app shell in 100dvh with the root locked', 'shell.html'],
    ['an app shell whose root merely does not scroll', 'shell.html?open=1'],
    ['an app shell on the height:100% chain', 'shell.html?pct=1'],
    ['a page shorter than the viewport', 'flow.html?short=1'],
  ]) {
    const w = await liftStage(url);
    const before = rootState(w);
    const strip = mount(w);
    await sleep(60);
    strip.setOpen(true, false);
    await sleep(60);
    w.scrollTo(0, 50);
    check(
      `${name} is covered, not lifted: the root untouched, still no scroll`,
      strip.lifted === 0 && rootState(w) === before && w.scrollY === 0
    );
    strip.destroy();
  }

  // --- the second way: the spacer (round 11) -------------------------------
  // John, 2026-12-07, on YouTube: "it's still not lifting the page". Measured
  // on the live watch page: <html> and <body> are 0 px tall, the app is one
  // absolutely positioned child, and the root's padding lengthens nothing.
  const spacers = (w) => [...w.document.documentElement.children].filter((e) => e.tagName === 'DEFLECTION-LIFT');
  {
    const w = await liftStage('abs.html');
    const root = w.document.documentElement;
    const before = rootState(w);
    const height = root.scrollHeight;
    await toEnd(w);
    const coveredEnd = bottomOf(w, 'end');
    w.scrollTo(0, 0);
    // The premise, pinned: padding cannot lengthen this page.
    root.style.setProperty('padding-bottom', '40px', 'important');
    const padGrew = root.scrollHeight - height;
    root.style.removeProperty('padding-bottom');
    // Read before removing: Chrome serialises the style attribute lazily,
    // and removing it unread leaves an empty one behind.
    if (root.getAttribute('style') === '') root.removeAttribute('style');
    check(
      `the YouTube layout (0 px root, an absolutely positioned app) scrolls, and bottom padding on its root lengthens it by ${padGrew} px: the first way cannot lift it`,
      root.clientHeight === LIFT_VIEW && height > LIFT_VIEW && w.getComputedStyle(root).height === '0px' && padGrew === 0 && rootState(w) === before
    );
    const strip = mount(w, { liftPollMs: 80 });
    await sleep(60);
    const sp = spacers(w)[0];
    check(
      `it is lifted the second way: one invisible element past the document's end, the document exactly ${RAIL_HEIGHT} px longer, and the root carries scroll padding only`,
      strip.lifted === RAIL_HEIGHT &&
        strip.liftMode === 'spacer' &&
        spacers(w).length === 1 &&
        sp.style.getPropertyValue('top') === `${height}px` &&
        w.getComputedStyle(sp).visibility === 'hidden' &&
        w.getComputedStyle(sp).pointerEvents === 'none' &&
        root.scrollHeight === height + RAIL_HEIGHT &&
        root.style.length === 1 &&
        root.style.getPropertyValue('scroll-padding-bottom') === `${RAIL_HEIGHT}px`
    );
    await toEnd(w);
    check(
      `its last line ends above the rail (bottom ${Math.round(bottomOf(w, 'end'))} ≤ ${LIFT_VIEW - RAIL_HEIGHT}; covered, it stopped at ${Math.round(coveredEnd)})`,
      bottomOf(w, 'end') <= LIFT_VIEW - RAIL_HEIGHT + 0.5 && coveredEnd > LIFT_VIEW - RAIL_HEIGHT
    );
    w.scrollTo(0, 300);
    await sleep(60);
    check(
      'window.scrollY still drives the page and the fixed header stays at the top',
      w.scrollY === 300 && Math.abs(w.document.getElementById('hdr').getBoundingClientRect().top) < 0.5
    );
    w.scrollTo(0, 0);
    w.document.getElementById('mid').scrollIntoView({ block: 'end' });
    await sleep(60);
    check('scrollIntoView lands above the rail there too', bottomOf(w, 'mid') <= LIFT_VIEW - RAIL_HEIGHT + 0.5);
    strip.setOpen(true, false);
    await toEnd(w);
    check(
      `unfolded, the spacer follows the mixer (${STRIP_HEIGHT} px) and the last line clears it`,
      strip.lifted === STRIP_HEIGHT && spacers(w).length === 1 && root.scrollHeight === height + STRIP_HEIGHT && bottomOf(w, 'end') <= LIFT_VIEW - STRIP_HEIGHT + 0.5
    );
    strip.setOpen(false, false);
    w.scrollTo(0, 0);
    await sleep(60);

    // The page changes length under the spacer. Nothing announces it (a
    // 0 px root never resizes): the strip's slow clock finds it.
    const app = w.document.getElementById('app');
    const more = w.document.createElement('div');
    more.style.height = '700px';
    app.appendChild(more);
    const grew = await until(() => root.scrollHeight === height + 700 + RAIL_HEIGHT, 3000);
    check(
      `the page grows by 700 px (more comments load) and the spacer moves to the new end: ${root.scrollHeight} = ${height} + 700 + ${RAIL_HEIGHT}`,
      grew && spacers(w).length === 1 && spacers(w)[0].style.getPropertyValue('top') === `${height + 700}px`
    );
    more.remove();
    const shrank = await until(() => root.scrollHeight === height + RAIL_HEIGHT, 3000);
    check(
      'it shrinks back and the spacer comes back with it: no blank scroll is left under a shorter page',
      shrank && spacers(w)[0]?.style.getPropertyValue('top') === `${height}px`
    );

    // A reader at the very end is never pulled back up by the re-measure.
    await toEnd(w);
    const atEnd = w.scrollY;
    let moved = 0;
    const onScroll = () => moved++;
    w.addEventListener('scroll', onScroll);
    await sleep(400); // five ticks of the clock
    w.removeEventListener('scroll', onScroll);
    check(
      `resting at the very end, the clock leaves the scroll alone (scrollY ${w.scrollY}, ${moved} scroll events)`,
      w.scrollY === atEnd && moved === 0 && atEnd === height + RAIL_HEIGHT - LIFT_VIEW
    );
    w.scrollTo(0, 0);

    // The page throws the element out (a framework re-rendering <html>'s
    // children): the lift is rebuilt, not left half-standing.
    spacers(w)[0].remove();
    const rebuilt = await until(() => spacers(w).length === 1 && root.scrollHeight === height + RAIL_HEIGHT, 3000);
    check('a spacer the page removes is put back on the next tick, once', rebuilt && strip.lifted === RAIL_HEIGHT);

    Object.defineProperty(w.document, 'fullscreenElement', { configurable: true, get: () => w.document.body });
    w.document.dispatchEvent(new w.Event('fullscreenchange'));
    check('fullscreen takes the spacer away with the strip (the page is as it was)', strip.lifted === 0 && spacers(w).length === 0 && rootState(w) === before);
    delete w.document.fullscreenElement;
    w.document.dispatchEvent(new w.Event('fullscreenchange'));
    check('and leaving fullscreen lifts again', strip.lifted === RAIL_HEIGHT && spacers(w).length === 1);
    strip.destroy();
    await sleep(200); // past two ticks: the clock died with the strip
    check(
      'destroy removes the spacer and puts the root back exactly; the clock is gone with it',
      spacers(w).length === 0 && rootState(w) === before && !root.hasAttribute('style') && w.document.querySelectorAll('deflection-strip').length === 0
    );
  }

  {
    // The same layout, shorter than the viewport when the strip mounts —
    // YouTube before its app has rendered. No resize will ever announce the
    // growth, so the clock has to.
    const w = await liftStage('abs.html?short=1');
    const root = w.document.documentElement;
    const before = rootState(w);
    const strip = mount(w, { liftPollMs: 80 });
    await sleep(60);
    const covered = strip.lifted === 0 && spacers(w).length === 0 && rootState(w) === before;
    const more = w.document.createElement('div');
    more.style.height = '900px';
    w.document.getElementById('app').appendChild(more);
    const lifted = await until(() => strip.lifted === RAIL_HEIGHT && strip.liftMode === 'spacer', 3000);
    more.remove();
    const back = await until(() => strip.lifted === 0 && spacers(w).length === 0, 3000);
    check(
      'a 0 px-root page that is short at mount is left alone, gains the lift when its app grows past the viewport, and gives it back when it shrinks (page as it was)',
      covered && lifted && back && rootState(w) === before
    );
    strip.destroy();
  }

  {
    const w = await liftStage('flow.html?pct=1');
    const root = w.document.documentElement;
    const before = rootState(w);
    const height = root.scrollHeight;
    const strip = mount(w);
    await sleep(60);
    await toEnd(w);
    check(
      'a root pinned at height:100% with overflowing content cannot be lifted by padding: that try is taken back and the spacer lifts it instead (no padding of ours on the root, the last line above the rail)',
      strip.lifted === RAIL_HEIGHT &&
        strip.liftMode === 'spacer' &&
        root.style.getPropertyValue('padding-bottom') === '' &&
        root.scrollHeight === height + RAIL_HEIGHT &&
        bottomOf(w, 'end') <= LIFT_VIEW - RAIL_HEIGHT + 0.5
    );
    w.scrollTo(0, 0);
    strip.destroy();
    check('and destroy leaves that root exactly as it was', rootState(w) === before && spacers(w).length === 0);
  }

  {
    const w = await liftStage('flow.html?short=1');
    const before = rootState(w);
    const strip = mount(w);
    await sleep(60);
    const grow = w.document.createElement('div');
    grow.style.height = '900px';
    w.document.body.appendChild(grow);
    const lifted = await until(() => strip.lifted === RAIL_HEIGHT, 3000);
    grow.remove();
    const back = await until(() => strip.lifted === 0, 3000);
    check(
      'the lift follows the page: content that grows past the viewport gains it, content that shrinks back gives it up (root as it was)',
      lifted && back && rootState(w) === before
    );
    strip.destroy();
  }

  {
    const w = await liftStage('sticky.html');
    const strip = mount(w);
    await sleep(60);
    for (let i = 0; i < 8; i++) {
      w.scrollTo(0, 1e7);
      await sleep(50);
    }
    check(
      'sticky bars and a window scroll listener work as before under the lift (the infinite scroll loaded its three pages; scrollY is what the listener read)',
      strip.lifted === RAIL_HEIGHT &&
        Math.abs(w.document.getElementById('sticky').getBoundingClientRect().top) < 0.5 &&
        w.__loads === 3 &&
        w.__lastY === w.scrollY
    );
    strip.destroy();
  }

  {
    // The page owns inline styles on its root, in its own spelling.
    const w = await liftStage('inline.html');
    const root = w.document.documentElement;
    const raw = root.getAttribute('style');
    const before = rootState(w);
    let strip = mount(w);
    await sleep(60);
    check(
      'a page that pads its own root keeps its padding under ours (12 + 40)',
      strip.lifted === RAIL_HEIGHT && w.getComputedStyle(root).paddingBottom === `${12 + RAIL_HEIGHT}px`
    );
    strip.destroy();
    check(
      `and gets its attribute back byte for byte, in its own spelling (${JSON.stringify(raw)})`,
      root.getAttribute('style') === raw && rootState(w) === before
    );
    strip = mount(w);
    await sleep(60);
    w.__rewrite();
    const pageWrote = root.getAttribute('style');
    strip.destroy();
    check(
      'a page that rewrites its root’s style while lifted keeps exactly what it wrote: nothing stale is put back over it',
      root.getAttribute('style') === pageWrote && !/padding-bottom/.test(pageWrote)
    );
    strip = mount(w);
    await sleep(60);
    w.__setPad('80px');
    strip.destroy();
    check(
      'a page that sets its own padding over ours keeps it after the strip goes',
      root.style.getPropertyValue('padding-bottom') === '80px' && root.style.getPropertyPriority('padding-bottom') === ''
    );
    root.style.setProperty('scroll-padding-bottom', '10px');
    strip = mount(w);
    await sleep(60);
    check(
      'a page with scroll padding of its own keeps it: only the padding is ours there',
      strip.lifted === RAIL_HEIGHT && root.style.getPropertyValue('scroll-padding-bottom') === '10px' && root.style.getPropertyPriority('scroll-padding-bottom') === ''
    );
    strip.destroy();
  }

  {
    const w = await liftStage('flow.html');
    const before = rootState(w);
    let why = null;
    const broken = mount(w, { src: './no-such-panel.html', readyTimeoutMs: 300, onFail: (x) => (why = x) });
    await sleep(60);
    const wasLifted = broken.lifted === RAIL_HEIGHT;
    await until(() => why !== null, 3000);
    check(
      'the failure path takes the lift down with the strip: a panel that never boots leaves the root exactly as it was',
      wasLifted && /did not boot/.test(why ?? '') && w.document.querySelectorAll('deflection-strip').length === 0 && rootState(w) === before
    );
  }

  document.getElementById('lift-stage')?.remove();
}

async function run() {
  status.innerHTML = '';
  const before = pageSnapshot();
  const input = document.getElementById('search');
  input.focus();

  tier('tier 1 — the housing, at rest: the rail');
  const opened = [];
  const strip = mountStrip({ src: SRC, open: false, onOpenChange: (o) => opened.push(o) });
  check('the strip mounts', !!strip);
  const host = strip.host;
  const bar = strip.root.querySelector('.bar');
  check(
    'one <deflection-strip> host, on <html> (not <body>), behind a closed shadow root',
    document.querySelectorAll('deflection-strip').length === 1 &&
      host.parentElement === document.documentElement &&
      host.shadowRoot === null
  );
  check('mounting again hands back the same strip', mountStrip({ src: SRC }) === strip);
  const tab = strip.root.querySelector('.tab');
  check(
    'one tab, named, out of the page’s tab order, offering to unfold (▴) with the shortcut in its title',
    strip.root.querySelectorAll('.tab').length === 1 &&
      tab.textContent === 'CORRUPTION ▴' &&
      tab.getAttribute('aria-expanded') === 'false' &&
      tab.tabIndex === -1 &&
      /Ctrl\+Shift\+P/.test(tab.title)
  );
  const hs = getComputedStyle(host);
  check(
    'hostile page CSS cannot move or hide the host (fixed, bottom 0, full width, top of the stack)',
    hs.position === 'fixed' &&
      hs.display === 'block' &&
      hs.opacity === '1' &&
      hs.transform === 'none' &&
      Math.abs(host.getBoundingClientRect().bottom - innerHeight) < 1 &&
      Math.abs(host.getBoundingClientRect().width - document.documentElement.clientWidth) < 1 &&
      hs.zIndex === '2147483647'
  );
  check(`at rest the strip is not open, and the iframe is already there (the rail is the panel at ${RAIL_HEIGHT} px)`, !strip.open && !!strip.frame);
  if (!strip.frame) throw new Error('no iframe: the page reports itself hidden (a background or hidden tab) — run in a visible tab or node test/headless.mjs strip');
  const rr = bar.getBoundingClientRect();
  check(
    `at rest it is one rail, ${RAIL_HEIGHT} px tall, full width, at the bottom edge`,
    Math.abs(rr.height - RAIL_HEIGHT) < 1 &&
      Math.abs(rr.bottom - innerHeight) < 1 &&
      Math.abs(rr.width - document.documentElement.clientWidth) < 1 &&
      getComputedStyle(strip.frame).display === 'block'
  );
  check(
    'above the rail, the page under the strip’s footprint is still the page',
    document.elementFromPoint(innerWidth / 2, innerHeight - RAIL_HEIGHT - 20) !== host &&
      document.elementFromPoint(40, innerHeight - RAIL_HEIGHT - 4) !== host
  );
  check('on the rail, the strip is on top of the page (and its fixed footer)', document.elementFromPoint(innerWidth / 2, innerHeight - 10) === host);
  {
    const tr = tab.getBoundingClientRect();
    check(
      'the tab stands on the rail’s top edge at its right end, and takes the pointer there',
      tr.height > 0 &&
        Math.abs(tr.bottom - rr.top) <= 1.5 &&
        tr.right <= innerWidth && tr.right > innerWidth - 60 &&
        document.elementFromPoint((tr.left + tr.right) / 2, (tr.top + tr.bottom) / 2) === host
    );
    const md = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    tab.dispatchEvent(md);
    check('pressing the tab never takes focus (mousedown default prevented)', md.defaultPrevented && document.activeElement === input);
  }
  check('the iframe is the shipped panel in strip layout, asks for no permissions, out of the page’s tab order', strip.frame.getAttribute('src') === SRC && !strip.frame.hasAttribute('allow') && strip.frame.tabIndex === -1);
  check('mounting did not take the page’s focus', document.activeElement === input);
  check('the panel inside boots and says so', await until(() => strip.ready));
  const pd = () => strip.frame.contentDocument;
  await until(() => pd()?.getElementById('strip-fold') && pd().getElementById('ab'), 4000);
  {
    const d = pd();
    const fold = d.getElementById('strip-fold');
    const inView = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= -0.5 && r.bottom <= strip.frame.clientHeight + 0.5;
    };
    check(
      'the rail shows the A/B, the four chips, the presets and the fold button, and hides the sections',
      inView(d.getElementById('ab')) && inView(d.querySelector('.chips')) && inView(d.getElementById('presets')) &&
        inView(fold) && d.getElementById('controls').getClientRects().length === 0
    );
    check('the fold button offers to unfold (▴)', fold.textContent === '▴' && fold.getAttribute('aria-expanded') === 'false');
    check('nothing inside the rail overflows it', d.documentElement.scrollHeight <= strip.frame.clientHeight && d.documentElement.scrollWidth <= strip.frame.clientWidth);
  }

  tier('tier 2 — unfolded: the mixer');
  pd().getElementById('strip-fold').click();
  check('the panel’s fold button unfolds the strip and reports the change', await until(() => strip.open, 1500) && opened.join() === 'true');
  const br = bar.getBoundingClientRect();
  check(
    `unfolded, the strip is full width, ${STRIP_HEIGHT} px tall, at the bottom`,
    Math.abs(br.height - STRIP_HEIGHT) < 1 &&
      Math.abs(br.bottom - innerHeight) < 1 &&
      Math.abs(br.width - document.documentElement.clientWidth) < 1
  );
  check('the same iframe serves both heights (no reload)', !!strip.frame && strip.ready && pd().getElementById('ab') !== null);
  check('unfolding did not move the page’s focus', document.activeElement === input);
  await sleep(150);
  {
    const d = pd();
    await until(() => d.querySelectorAll('#controls .section').length >= 2, 3000);
    const heads = [...d.querySelectorAll('#controls .section')].map((h) => h.getBoundingClientRect());
    check(
      'inside, the panel is the mixer: sections side by side',
      d.documentElement.dataset.layout === 'mixer' &&
        heads.length >= 2 && // Video and Audio (Text went with its slider, 2026-10-11)
        heads.every((r, i) => i === 0 || (r.left > heads[i - 1].right && Math.abs(r.top - heads[0].top) < 2))
    );
    check('the fold button now offers to fold (▾)', await until(() => d.getElementById('strip-fold').textContent === '▾', 1500));
    check(
      'inside, nothing overflows the strip',
      d.documentElement.scrollWidth <= strip.frame.clientWidth &&
        d.documentElement.scrollHeight <= strip.frame.clientHeight
    );
  }

  tier('tier 3 — folding');
  const e1 = keyP();
  check('Ctrl+Shift+P on the page folds it to the rail (and the page never sees the key)', !strip.open && !!strip.frame && e1.defaultPrevented && Math.abs(bar.getBoundingClientRect().height - RAIL_HEIGHT) < 1);
  check('folded, the page keeps its focus', document.activeElement === input);
  keyP();
  check('Ctrl+Shift+P again unfolds it', strip.open && !!strip.frame);
  await sleep(200);
  // Ctrl+Shift+P inside the panel (no Chrome command bound) is passed up.
  const inner = strip.frame.contentWindow;
  inner.document.dispatchEvent(
    new inner.KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })
  );
  check('Ctrl+Shift+P inside the panel folds it too', await until(() => !strip.open, 1500));
  keyP();
  await until(() => strip.open);
  window.postMessage({ type: 'deflection:strip', op: 'toggle' }, '*');
  await sleep(120);
  check('a lookalike message from the page itself is ignored', strip.open);
  check('every fold and unfold was reported for storage', opened.join() === 'true,false,true,false,true');

  // The tab: a click folds, a second unfolds, the label follows.
  tab.click();
  check(
    'the tab folds the open strip, reports it, and turns to ▴',
    !strip.open && Math.abs(bar.getBoundingClientRect().height - RAIL_HEIGHT) < 1 && tab.textContent === 'CORRUPTION ▴' && opened.at(-1) === false
  );
  {
    const tr = tab.getBoundingClientRect();
    check('folded, the tab rides the rail’s top edge', Math.abs(tr.bottom - bar.getBoundingClientRect().top) <= 1.5);
  }
  tab.click();
  check(
    'a second tab click unfolds it, reports it, and turns to ▾',
    strip.open && Math.abs(bar.getBoundingClientRect().height - STRIP_HEIGHT) < 1 && tab.textContent === 'CORRUPTION ▾' &&
      tab.getAttribute('aria-expanded') === 'true' && opened.at(-1) === true
  );
  {
    const tr = tab.getBoundingClientRect();
    check('open, the tab rides the mixer’s top edge', Math.abs(tr.bottom - bar.getBoundingClientRect().top) <= 1.5);
  }
  check('the tab never took the page’s focus', document.activeElement === input);

  // The rail's empty space: a click on the panel's background unfolds it; a
  // click on a control does what the control does and nothing more.
  tab.click();
  const railed = () => strip.frame.contentWindow.matchMedia('(max-height: 60px)').matches;
  check('folded again, the panel inside sees itself as the rail', !strip.open && (await until(railed, 1500)));
  {
    const d = pd();
    const iw = strip.frame.contentWindow;
    const n = opened.length;
    d.getElementById('scroll').dispatchEvent(new iw.MouseEvent('click', { bubbles: true }));
    check('a click on the rail’s background (not a control) unfolds the strip', (await until(() => strip.open, 1500)) && opened.length === n + 1);
    strip.setOpen(false);
    await until(railed, 1500);
    const chipEl = d.querySelector('.chip[data-key="video"]');
    const wasOn = chipEl.classList.contains('on');
    chipEl.querySelector('.chip-toggle').click();
    await sleep(250);
    check(
      'a click on a chip pill on the rail switches the chip and does not unfold',
      chipEl.classList.contains('on') !== wasOn && !strip.open
    );
    chipEl.querySelector('.chip-toggle').click();
    await sleep(120);
    check('(and a second click puts the chip back, still folded)', chipEl.classList.contains('on') === wasOn && !strip.open);
  }
  strip.setOpen(true);

  tier('tier 4 — fullscreen and tab visibility');
  setFullscreen(document.getElementById('vid'));
  check('while anything is fullscreen the strip is hidden', getComputedStyle(host).display === 'none');
  check('hidden, not torn down: the panel keeps running under the video', !!strip.frame && strip.open);
  setFullscreen(null);
  check('leaving fullscreen brings it back', getComputedStyle(host).display === 'block');
  setVisibility('hidden');
  check('a hidden tab runs no panel (the iframe is dropped, the strip stays as it was)', !strip.frame && strip.open);
  setVisibility('visible');
  check('the tab coming back rebuilds it', !!strip.frame);
  strip.setOpen(false);
  setVisibility('hidden');
  check('the rail too: a hidden tab drops its frame', !strip.frame && !strip.open);
  setVisibility('visible');
  check('and gets it back', !!strip.frame);
  strip.setOpen(true);
  delete document.fullscreenElement;
  delete document.visibilityState;

  tier('tier 5 — never break the page');
  strip.destroy();
  check('destroy leaves no trace', document.querySelectorAll('deflection-strip').length === 0);
  check('and the page is as it was before the strip came', pageSnapshot() === before);

  let failedWhy = null;
  const broken = mountStrip({ src: './no-such-panel.html', open: true, readyTimeoutMs: 700, onFail: (w) => (failedWhy = w) });
  check('a strip whose panel never boots mounts at first', !!broken && document.querySelectorAll('deflection-strip').length === 1);
  await sleep(1100);
  check('then takes itself down and says why', document.querySelectorAll('deflection-strip').length === 0 && /did not boot/.test(failedWhy ?? ''));
  check('leaving the page untouched', pageSnapshot() === before);
  check('the page’s focus survived all of it', document.activeElement === input);

  await tierLift();

  // Leave a live strip for poking at (and for the screenshots).
  input.blur();
  const show = mountStrip({ src: SRC, open: new URLSearchParams(location.search).get('collapsed') !== '1' });
  window.__strip = show;
}

(async () => {
  try {
    await run();
  } catch (e) {
    check(`strip harness crashed (${e.message})`, false);
  }
  const done = document.createElement('div');
  done.id = 'done';
  done.textContent = `COMPLETE: ${passCount} passed, ${failCount} failed`;
  done.className = failCount === 0 ? 'pass' : 'fail';
  status.appendChild(done);
})();
