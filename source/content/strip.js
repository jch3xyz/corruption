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
//   - the lift (round 9): where the document itself scrolls, the page's END
//     is padded clear of the strip and scrolling-into-view lands above it
//     (createLift, below — measured in test/harness/lift.html).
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
//     already overflows), the root gets bottom padding the height of the
//     strip, so the END of the page can be scrolled clear of it, and
//     scroll-padding-bottom, so anchors, focus and scrollIntoView land
//     above it. On such a page that is all a shorter viewport would change;
//   - it is verified by its effect — the document must grow by exactly the
//     strip's height — and taken back at once if it did not (a root pinned
//     at height:100% with overflowing content takes the padding without
//     growing);
//   - app shells, fixed footers and bottom-sticky bars are NOT lifted: the
//     strip covers them, exactly as before. Nothing of theirs is touched.
//
// Two inline declarations on <html>, nothing else, written through the
// CSSOM. Taken out the same way, each only while it is still ours — a
// declaration the page has written since is the page's — and where nobody
// has written the attribute since, the page's own text is put back byte
// for byte.
export function createLift(doc) {
  const root = doc.documentElement;
  const win = doc.defaultView;
  let ours = null; // { attrBefore, attrAfter, props: [prop, prev, prio, mine] }
  let applied = 0; // the height the page is lifted by now
  let refused = ''; // the layout a lift was last taken back on

  const clear = () => {
    if (!ours) return;
    const { attrBefore, attrAfter, props } = ours;
    ours = null;
    applied = 0;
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

  // Lift by `height` px where the page allows it; returns whether it is
  // lifted. Safe to call on every resize: it only writes on a change.
  const sync = (height) => {
    try {
      const h = Math.max(0, Math.round(Number(height)) || 0);
      const scrolls = doc.scrollingElement === root && root.scrollHeight - applied > root.clientHeight + 1;
      if (!h || !scrolls) {
        clear();
        return false;
      }
      if (ours && applied === h) return true;
      clear();
      const before = root.scrollHeight;
      const sig = `${before}x${root.clientHeight}x${h}`;
      if (sig === refused) return false;
      const cs = win.getComputedStyle(root);
      const pad = parseFloat(cs.paddingBottom) || 0;
      const scrollPad = cs.scrollPaddingBottom;
      const attrBefore = root.getAttribute('style');
      const props = [];
      const put = (prop, value) => {
        const prev = root.style.getPropertyValue(prop);
        const prio = root.style.getPropertyPriority(prop);
        root.style.setProperty(prop, value, 'important');
        props.push([prop, prev, prio, root.style.getPropertyValue(prop)]);
      };
      put('padding-bottom', `${pad + h}px`);
      // The page's own scroll padding, if it has one, stays the page's.
      if (scrollPad === 'auto' || parseFloat(scrollPad) === 0) put('scroll-padding-bottom', `${h}px`);
      ours = { attrBefore, attrAfter: root.getAttribute('style'), props };
      applied = h;
      if (Math.abs(root.scrollHeight - before - h) > 1) {
        clear();
        refused = sig;
        return false;
      }
      refused = '';
      return true;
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
    const syncLift = () => {
      if (!lifter) return;
      if (dead || fullscreenEl()) lifter.clear();
      else lifter.sync(isOpen ? STRIP_HEIGHT : RAIL_HEIGHT);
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
        lifter?.clear();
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
