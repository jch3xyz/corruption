// The bottom strip (design review M9; John's pick and the default home —
// first 2026-10-11, again since 2026-12-06): the panel as a mixer strip along the bottom of the
// page. At rest it is a TRANSPORT LINE — one 40 px rail carrying the A/B,
// the four medium chips and the presets at sizes a stranger can hit, so the
// key gesture is always one click away. A click anywhere on the rail that is
// not a control (the panel relays it), the fold button at its right end, the
// CORRUPTION tab standing on its top edge, Ctrl+Shift+P or the toolbar icon
// grows it to the full mixer.
//
// The strip does not re-implement the panel. It hosts the shipped
// panel.html in an iframe with `?layout=strip` (panel.css lays that out
// horizontally, and as the rail when the frame is short), so there is one
// source of truth for every control, tip and gesture. What lives here is
// only the housing:
//
//   - a <deflection-strip> host, fixed to the bottom of the viewport above
//     everything, its geometry set inline with !important so page CSS cannot
//     move it, and a closed shadow root so page CSS cannot reach inside and
//     nothing inside can reach the page;
//   - the two heights (rail and open), toggled by the panel (its fold
//     button, or a click on the rail's empty space: a postMessage up), by
//     the tab, by Ctrl+Shift+P — the Chrome command when it is bound, a page
//     keydown when it is not — and by the service worker;
//   - the tab: a small CORRUPTION ▴/▾ label above the rail's right end, so
//     the strip stands out from the page's own chrome and says what it is.
//     It is pressed, never focused, and is not in the page's tab order;
//   - the iframe is out of the page's tab order and nothing here ever takes
//     focus, so the page's keyboard focus is never stolen; the frame is
//     dropped while the tab is hidden, so only the visible tab runs a panel;
//   - hiding while anything is fullscreen;
//   - a failure path: if the panel never says it booted, or anything here
//     throws, the host is removed and the page is exactly as it was.
//
//   - the lift (round 9; its second way round 11): where the document
//     itself scrolls, the page is made longer by the strip's height, so its
//     END scrolls clear of the strip, and scrolling-into-view lands above
//     it (createLift, below — measured in test/harness/lift.html).
//
// Known cost, accepted: the rail covers the bottom 40 px of the viewport
// (and the tab a small corner above it), the open mixer 240 px. A page that
// scrolls as a document can always scroll its content clear; fixed footers,
// bottom-sticky bars and app shells that fill the viewport stay covered —
// no in-page technique moves them without breaking pages (John asked for a
// real try, 2026-12-06; the matrix is the answer, and before it the call was
// "keep covering", 2026-10-12). No hover-to-open, on purpose: the rail sits
// where a player's scrubber often is and the pointer crosses it constantly.
//
// mountStrip() is pure DOM (the strip harness drives it with no extension
// around it); initStrip() is the chrome.* glue the content script calls.

const MSG = 'deflection:strip';
export const RAIL_HEIGHT = 40;
const TAB_HEIGHT = 20;
export const STRIP_HEIGHT = 240;
const READY_TIMEOUT_MS = 8000;
// How often the lift is re-judged where no resize can announce a change
// (the spacer's layouts: a 0 px root never resizes). The registry's sweep
// runs at the same pace.
const LIFT_POLL_MS = 2000;
const SPACER_TAG = 'deflection-lift';
// The spacer's fixed geometry (top and height are written per placement).
// Inline and !important, like the host's: page CSS cannot move it.
const SPACER_CSS = [
  ['all', 'initial'],
  ['position', 'absolute'],
  ['left', '0'],
  ['width', '1px'],
  ['margin', '0'],
  ['padding', '0'],
  ['border', '0'],
  ['display', 'block'],
  ['visibility', 'hidden'],
  ['pointer-events', 'none'],
];

const HOST_CSS = [
  ['all', 'initial'],
  ['position', 'fixed'],
  ['left', '0'],
  ['right', '0'],
  ['bottom', '0'],
  ['top', 'auto'],
  ['width', 'auto'],
  ['height', '0'],
  ['margin', '0'],
  ['padding', '0'],
  ['border', '0'],
  ['transform', 'none'],
  ['z-index', '2147483647'],
  ['pointer-events', 'none'],
  ['display', 'block'],
  ['visibility', 'visible'],
  ['opacity', '1'],
];

const SHADOW_CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; }
  .wrap {
    position: absolute; left: 0; right: 0; bottom: 0;
    height: ${RAIL_HEIGHT}px;
    font: 10px ui-monospace, 'SF Mono', Menlo, monospace;
  }
  .wrap.open { height: ${STRIP_HEIGHT}px; }
  .bar {
    pointer-events: auto;
    position: absolute; inset: 0;
    background: #131316;
    border-top: 1px solid #34343c;
    box-shadow: 0 -6px 18px rgba(0, 0, 0, 0.45);
  }
  /* The tab stands on the rail's top edge (over its border line, so the two
     read as one piece) at the right end, above the fold button. */
  .tab {
    pointer-events: auto;
    position: absolute; right: 18px; bottom: calc(100% - 1px);
    height: ${TAB_HEIGHT}px; margin: 0; padding: 0 10px;
    background: #131316; color: #e8e864;
    border: 1px solid #34343c; border-bottom: none; border-radius: 5px 5px 0 0;
    font: 600 11px ui-monospace, 'SF Mono', Menlo, monospace;
    letter-spacing: 0.2em; line-height: ${TAB_HEIGHT - 1}px;
    cursor: pointer; outline: none;
  }
  .tab:hover { border-color: #8a8a40; }
  iframe { display: block; width: 100%; height: 100%; border: 0; background: #131316; }
`;

// --- The lift (round 9, John 2026-12-06: "would be nice if the entire page
// was lifted by the panel instead of the panel covering the page") ----------
//
// What an in-page strip can and cannot do was measured, not argued: the
// matrix is test/harness/lift.html. Three things define the bottom of a
// page — where `position: fixed` hangs, what 100vh measures, and where the
// scrollport ends — and all three come from the viewport, which no content
// script can resize. Every trick that fakes a shorter viewport breaks the
// page somewhere: a transform or containment on <html> makes fixed headers
// scroll away; moving the scroll into <body> zeroes window.scrollY and
// silences every window scroll listener; shrinking <html> shifts layouts
// built on the height:100% chain. So the lift is the one part that is
// harmless everywhere it applies:
//
//   - only where the document itself scrolls (the root is the scroller and
//     already overflows), the document is made longer by the height of the
//     strip, so the END of the page can be scrolled clear of it, and the
//     root gets scroll-padding-bottom, so anchors, focus and scrollIntoView
//     land above it. On such a page that is all a shorter viewport would
//     change;
//   - it is verified by its effect — the document must grow by exactly the
//     strip's height — and taken back at once if it did not;
//   - app shells, fixed footers and bottom-sticky bars are NOT lifted: the
//     strip covers them, exactly as before. Nothing of theirs is touched.
//
// Two ways to make the document longer, tried in this order:
//
//   1. PAD — bottom padding on <html>. Two inline declarations on the root,
//      nothing else, written through the CSSOM. Taken out the same way,
//      each only while it is still ours — a declaration the page has
//      written since is the page's — and where nobody has written the
//      attribute since, the page's own text is put back byte for byte.
//   2. SPACER (round 11, 2026-12-07; John: "it's still not lifting the
//      page" — on YouTube) — where padding does not lengthen the page. A
//      root's padding only counts if the root's own box reaches the end of
//      the content, and on YouTube it does not: <html> and <body> are 0 px
//      tall and the whole app is one absolutely positioned child, so the
//      scroll extent is the app's overflow and the padding sits unseen at
//      the top (measured: +0 px). A root pinned at height:100% under
//      overflowing content is the same case. There the lift is one empty,
//      invisible <deflection-lift> element, a child of <html> like the
//      strip itself, absolutely positioned just past the document's end:
//      scrollable overflow is what it adds, and nothing of the page's is
//      styled (only scroll-padding-bottom, as in 1). It is verified the
//      same way. It cannot hear the page change length — a 0 px root never
//      resizes — so the strip re-judges it on a slow clock (sync is cheap).
export function createLift(doc) {
  const root = doc.documentElement;
  const win = doc.defaultView;
  let ours = null; // the root's declarations: { attrBefore, attrAfter, props: [prop, prev, prio, mine] }
  let spacer = null; // the second way: the element past the document's end
  let base = 0; // spacer only: where the page's own content ends (the spacer's top)
  let applied = 0; // the height the page is lifted by now
  let refused = ''; // the layout a lift was last taken back on

  // The root's declarations, put back.
  const takeBack = () => {
    if (!ours) return;
    const { attrBefore, attrAfter, props } = ours;
    ours = null;
    try {
      const untouched = root.getAttribute('style') === attrAfter;
      for (const [prop, prev, prio, mine] of props) {
        // The page has written this one since: it is the page's now.
        if (root.style.getPropertyValue(prop) !== mine || root.style.getPropertyPriority(prop) !== 'important') continue;
        if (prev) root.style.setProperty(prop, prev, prio);
        else root.style.removeProperty(prop);
      }
      const now = root.getAttribute('style');
      if (attrBefore === null) {
        if (now === '') root.removeAttribute('style');
      } else if (untouched && now !== attrBefore) {
        // Same declarations, the page's own spelling: put its text back.
        // Only here is the attribute written as text (the CSSOM writes
        // above are what a strict style-src always allows).
        root.setAttribute('style', attrBefore);
      }
    } catch {
      // a document being torn down: nothing left to put back
    }
  };

  const clear = () => {
    applied = 0;
    base = 0;
    const el = spacer;
    spacer = null;
    try {
      el?.remove();
    } catch {
      // a document being torn down
    }
    takeBack();
  };

  // Write declarations on the root, remembering what each replaced.
  const write = (decls) => {
    const attrBefore = root.getAttribute('style');
    const props = [];
    for (const [prop, value] of decls) {
      const prev = root.style.getPropertyValue(prop);
      const prio = root.style.getPropertyPriority(prop);
      root.style.setProperty(prop, value, 'important');
      props.push([prop, prev, prio, root.style.getPropertyValue(prop)]);
    }
    if (props.length) ours = { attrBefore, attrAfter: root.getAttribute('style'), props };
  };
  // The page's own scroll padding, if it has one, stays the page's.
  const scrollPadFor = (cs, h) => {
    const own = cs.scrollPaddingBottom;
    return own === 'auto' || parseFloat(own) === 0 ? [['scroll-padding-bottom', `${h}px`]] : [];
  };
  const grewBy = (before, h) => Math.abs(root.scrollHeight - before - h) <= 1;

  // 1. Bottom padding on the root.
  const pad = (before, h) => {
    const cs = win.getComputedStyle(root);
    const own = parseFloat(cs.paddingBottom) || 0;
    write([['padding-bottom', `${own + h}px`], ...scrollPadFor(cs, h)]);
    if (grewBy(before, h)) return true;
    takeBack();
    return false;
  };

  // 2. An element past the document's end.
  const place = (el, top, h) => {
    el.style.setProperty('top', `${top}px`, 'important');
    el.style.setProperty('height', `${h}px`, 'important');
  };
  const space = (before, h) => {
    const el = doc.createElement(SPACER_TAG);
    for (const [k, v] of SPACER_CSS) el.style.setProperty(k, v, 'important');
    place(el, before, h);
    el.setAttribute('aria-hidden', 'true');
    root.appendChild(el);
    // Wherever `top` was measured from (a positioned or transformed root
    // moves it), the document must now be exactly h longer, or it goes.
    if (!grewBy(before, h)) {
      el.remove();
      return false;
    }
    spacer = el;
    base = before;
    write(scrollPadFor(win.getComputedStyle(root), h));
    return true;
  };

  // The spacer, kept at the end of a page that changes length. True while
  // it still stands where it should.
  const follow = (h) => {
    if (spacer.parentNode !== root) return false; // the page threw it out
    const sh = root.scrollHeight;
    if (sh > base + h + 1) {
      // The page grew past it: the document's end is the content's end.
      base = sh;
      place(spacer, base, h);
      return grewBy(base, h);
    }
    // Shorter, or longer by less than the spacer hides? That can only be
    // read with the spacer out of the way, which shortens the document for
    // a moment — and a layout in that moment pulls a reader who is at the
    // very end back up. So it is read only while the view is clear of it.
    if (root.scrollTop + root.clientHeight > base) return true;
    spacer.style.setProperty('display', 'none', 'important');
    const end = root.scrollHeight;
    spacer.style.setProperty('display', 'block', 'important');
    if (end === base) return true;
    if (end <= root.clientHeight + 1) return false; // it no longer scrolls
    base = end;
    place(spacer, base, h);
    return grewBy(base, h);
  };

  // Lift by `height` px where the page allows it; returns whether it is
  // lifted. Safe to call on every resize and on a clock: it only writes on
  // a change.
  const sync = (height) => {
    try {
      const h = Math.max(0, Math.round(Number(height)) || 0);
      const overflows = () => doc.scrollingElement === root && root.scrollHeight - applied > root.clientHeight + 1;
      if (!h || !overflows()) {
        clear();
        return false;
      }
      if (applied === h && (spacer ? follow(h) : !!ours)) return true;
      clear();
      if (!overflows()) return false;
      const before = root.scrollHeight;
      const sig = `${before}x${root.clientHeight}x${h}`;
      if (sig === refused) return false;
      if (pad(before, h) || space(before, h)) {
        applied = h;
        refused = '';
        return true;
      }
      clear();
      refused = sig;
      return false;
    } catch {
      clear();
      return false;
    }
  };

  return {
    sync,
    clear,
    get height() {
      return applied;
    },
    // Which way the page is lifted now: 'pad', 'spacer', or '' (covered).
    get mode() {
      return !applied ? '' : spacer ? 'spacer' : 'pad';
    },
  };
}

// The ONE live strip per document.
let live = null;

// Mount the strip. `src` is the panel URL (…/panel.html?layout=strip).
// Returns a controller, or null if the strip could not be built — in which
// case nothing of it remains in the page.
export function mountStrip({
  src,
  open = false,
  doc = document,
  lift = true,
  liftPollMs = LIFT_POLL_MS,
  readyTimeoutMs = READY_TIMEOUT_MS,
  onOpenChange = () => {},
  onFail = () => {},
} = {}) {
  if (live && live.host.isConnected) return live;
  let host = null;
  try {
    host = doc.createElement('deflection-strip');
    for (const [k, v] of HOST_CSS) host.style.setProperty(k, v, 'important');
    const root = host.attachShadow({ mode: 'closed' });
    const style = doc.createElement('style');
    style.textContent = SHADOW_CSS;
    const wrap = doc.createElement('div');
    wrap.className = 'wrap';
    const bar = doc.createElement('div');
    bar.className = 'bar';
    const tab = doc.createElement('button');
    tab.className = 'tab';
    tab.type = 'button';
    tab.tabIndex = -1; // never in the page's tab order
    // After the bar, so the bar's shadow does not fall across it.
    wrap.append(bar, tab);
    root.append(style, wrap);

    let isOpen = false;
    let frame = null;
    let ready = false;
    let readyTimer = 0;
    let dead = false;

    const win = doc.defaultView;
    const lifter = lift ? createLift(doc) : null;

    const fail = (why) => {
      if (dead) return;
      console.warn('[DEFLECTION] strip removed:', why);
      ctl.destroy();
      try {
        onFail(why);
      } catch {
        // the caller's problem, not the page's
      }
    };

    // The iframe exists while the tab is visible — rail and open alike, the
    // rail being the panel at RAIL_HEIGHT — and is dropped while the tab is
    // hidden, so no second panel runs. tabindex -1 keeps it, and everything
    // inside it, out of the page's sequential focus order.
    const syncFrame = () => {
      const want = doc.visibilityState !== 'hidden';
      if (want && !frame) {
        frame = doc.createElement('iframe');
        frame.src = src;
        frame.title = 'CORRUPTION controls';
        frame.tabIndex = -1;
        bar.appendChild(frame);
        if (!ready) {
          clearTimeout(readyTimer);
          readyTimer = setTimeout(() => {
            if (!ready) fail('panel did not boot');
          }, readyTimeoutMs);
        }
      } else if (!want && frame) {
        frame.remove();
        frame = null;
      }
    };

    const paint = () => {
      wrap.classList.toggle('open', isOpen);
      tab.textContent = isOpen ? 'CORRUPTION ▾' : 'CORRUPTION ▴';
      tab.title = isOpen ? 'Fold the controls back to one line (Ctrl+Shift+P)' : 'Unfold the controls (Ctrl+Shift+P)';
      tab.setAttribute('aria-expanded', String(isOpen));
      syncFrame();
      syncLift();
    };

    const fullscreenEl = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;
    // The lift follows the strip's height (rail or mixer), is taken back
    // while the strip is hidden for fullscreen, and is re-judged whenever
    // the window or the document changes size — a page that grows past the
    // viewport gains it, one that shrinks under it gives it back.
    //
    // Resize events and the ResizeObserver below cover every page whose
    // root has a size of its own. They are deaf on the spacer's layouts (a
    // 0 px <html> and <body> never resize, whatever the app inside them
    // does), so unless the lift stands on padding it is also re-judged on a
    // slow clock: a page that was short at mount and grew, one that changed
    // length under the spacer. A sync that changes nothing reads two
    // numbers and writes none.
    let liftClock = 0;
    const syncLift = () => {
      if (!lifter) return;
      if (dead || fullscreenEl()) lifter.clear();
      else lifter.sync(isOpen ? STRIP_HEIGHT : RAIL_HEIGHT);
      const tick = !dead && lifter.mode !== 'pad' && liftPollMs > 0;
      if (tick && !liftClock) liftClock = win.setInterval(syncLift, liftPollMs);
      else if (!tick && liftClock) {
        win.clearInterval(liftClock);
        liftClock = 0;
      }
    };
    const syncFullscreen = () => {
      // Hidden, not destroyed: leaving fullscreen brings the strip back as
      // it was, with no reboot of the panel inside it.
      host.style.setProperty('display', fullscreenEl() ? 'none' : 'block', 'important');
      syncLift();
    };
    let sizeWatch = null;

    const onMessage = (e) => {
      if (!frame || e.source !== frame.contentWindow) return;
      const msg = e.data;
      if (!msg || msg.type !== MSG) return;
      if (msg.op === 'ready') {
        ready = true;
        clearTimeout(readyTimer);
      } else if (msg.op === 'toggle') {
        ctl.toggle();
      }
    };

    // Ctrl+Shift+P from the page itself. Chrome's command takes the key
    // first when it is bound (the default), so this only answers when the
    // player has unbound it — and only while the strip is on the page.
    const onKey = (e) => {
      if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && e.code === 'KeyP') {
        e.preventDefault();
        e.stopPropagation();
        ctl.toggle();
      }
    };

    // The tab is pressed, never focused: whatever had focus keeps it.
    tab.addEventListener('mousedown', (e) => e.preventDefault());
    tab.addEventListener('click', () => ctl.toggle());

    const ctl = {
      host,
      root,
      get open() {
        return isOpen;
      },
      get frame() {
        return frame;
      },
      get ready() {
        return ready;
      },
      // How far the page is lifted right now, in px (0 = covered).
      get lifted() {
        return lifter ? lifter.height : 0;
      },
      // How: 'pad' (the root's bottom padding), 'spacer' (an element past
      // the document's end), or '' (covered).
      get liftMode() {
        return lifter ? lifter.mode : '';
      },
      setOpen(next, notify = true) {
        if (dead) return;
        next = !!next;
        if (next === isOpen) return;
        isOpen = next;
        paint();
        if (notify) {
          try {
            onOpenChange(isOpen);
          } catch {
            // storage gone (extension reloaded): the strip still works here
          }
        }
      },
      toggle() {
        ctl.setOpen(!isOpen);
      },
      syncFullscreen,
      destroy() {
        if (dead) return;
        dead = true;
        clearTimeout(readyTimer);
        win.removeEventListener('message', onMessage);
        win.removeEventListener('keydown', onKey, true);
        doc.removeEventListener('fullscreenchange', syncFullscreen);
        doc.removeEventListener('webkitfullscreenchange', syncFullscreen);
        doc.removeEventListener('visibilitychange', syncFrame);
        win.removeEventListener('resize', syncLift);
        sizeWatch?.disconnect();
        syncLift(); // dead: takes the lift back and stops its clock
        host.remove();
        if (live === ctl) live = null;
      },
    };

    win.addEventListener('message', onMessage);
    win.addEventListener('keydown', onKey, true);
    doc.addEventListener('fullscreenchange', syncFullscreen);
    doc.addEventListener('webkitfullscreenchange', syncFullscreen);
    doc.addEventListener('visibilitychange', syncFrame);
    if (lifter) {
      win.addEventListener('resize', syncLift);
      if (win.ResizeObserver) {
        sizeWatch = new win.ResizeObserver(() => syncLift());
        sizeWatch.observe(doc.documentElement);
        if (doc.body) sizeWatch.observe(doc.body);
      }
    }

    // documentElement, not body: survives frameworks that replace <body>.
    doc.documentElement.appendChild(host);
    isOpen = !!open;
    paint();
    syncFullscreen();
    live = ctl;
    return ctl;
  } catch (err) {
    console.warn('[DEFLECTION] strip failed to mount', err);
    try {
      host?.remove();
    } catch {
      // nothing left to undo
    }
    return null;
  }
}

// --- Extension glue (top frame only) ---------------------------------------
// The strip appears on page load when `panelHome` is 'strip'; it opens or
// folds with `stripOpen`, which every tab follows. The service worker sends
// {type: MSG, op: 'toggle'} for the toolbar icon and Ctrl+Shift+P, and gets
// {ok: false} back if the strip cannot be shown here — then it opens the
// window instead, so the panel is always reachable.

export async function initStrip() {
  const chromeApi = globalThis.chrome;
  const runtime = chromeApi?.runtime;
  const storage = chromeApi?.storage?.local;
  if (!runtime?.id || !storage) return;

  let state;
  try {
    state = await storage.get({ panelHome: 'strip', stripOpen: false }); // the strip is the default home
  } catch {
    return;
  }

  let strip = null;
  let failed = false;
  const ensure = () => {
    if (failed) return null;
    if (strip) return strip;
    strip = mountStrip({
      src: runtime.getURL('panel/panel.html?layout=strip'),
      open: state.stripOpen === true,
      onOpenChange: (open) => {
        storage.set({ stripOpen: open })?.catch?.(() => {});
      },
      onFail: () => {
        failed = true;
        strip = null;
      },
    });
    if (!strip) failed = true;
    return strip;
  };

  if (state.panelHome === 'strip') ensure();

  runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg?.type !== MSG) return;
    try {
      const s = ensure();
      if (!s) {
        sendResponse({ ok: false });
        return;
      }
      if (msg.op === 'open') s.setOpen(true);
      else s.toggle();
      sendResponse({ ok: true, open: s.open });
    } catch {
      sendResponse({ ok: false });
    }
  });

  chromeApi.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !('stripOpen' in changes) || !strip) return;
    strip.setOpen(changes.stripOpen.newValue === true, false);
  });
}
