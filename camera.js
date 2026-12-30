// "Use my camera": your own head moves the demos, as in Loom. The camera opens only when asked, runs in a sealed frame
// (tracker/camera.html) and goes off with the same button, or by itself once neither demo is on screen. Off removes the
// frame, which also stops a camera that was still starting. Demos hear it as a "loom-eye" event, in millimetres.
(() => {
  const keys = [...document.querySelectorAll('[data-camera]')], says = [...document.querySelectorAll('.camera-say')];
  if (!keys.length) return;
  const IDLE = 'Your camera stays off until you press this, and its pictures never leave this page.';
  let frame = null, waiting = 0;
  const say = (t) => { for (const s of says) if (s.textContent !== t) s.textContent = t; };
  const eye = (detail) => dispatchEvent(new CustomEvent('loom-eye', { detail }));
  function face(state) { for (const k of keys) { k.textContent = state; k.setAttribute('aria-pressed', String(!!frame)); } }
  function off(why) {
    clearTimeout(waiting); if (frame) { frame.remove(); frame = null; eye(null); }
    face('Use my camera'); say(why || IDLE);
  }
  function start() {
    frame = document.createElement('iframe');
    frame.allow = 'camera'; frame.title = "Loom's camera"; frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;border:0;opacity:.01;pointer-events:none';
    frame.src = 'tracker/camera.html'; document.body.append(frame);
    face('Cancel'); say('Your browser will ask for the camera.');
  }
  addEventListener('message', (e) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || !e.data || !e.data.loom) return;
    const m = e.data.loom;
    if (m.state === 'eye') { clearTimeout(waiting); waiting = 0; face('Turn camera off'); say('Camera on. Lean left, lean right, lean in.'); eye({ x: m.x, y: m.y, z: m.z }); }
    else if (m.state === 'loading') { face('Turn camera off'); say('Camera on. Fetching the part that finds your eyes (about 18 MB, once)…'); }
    else if (m.state === 'lost') { clearTimeout(waiting); waiting = setTimeout(() => say("Camera on, but it can't see your eyes. Face the screen, with some light on you."), 900); }
    else if (m.state === 'failed') off(m.why === 'NotAllowedError' ? "The camera wasn't allowed. Your pointer still works as your eye." : m.why === 'NotFoundError' ? 'No camera here. Your pointer still works as your eye.' : "The camera couldn't start. Your pointer still works as your eye.");
  });
  for (const k of keys) k.addEventListener('click', () => (frame ? off() : start()));
  const shown = new Set();
  const watch = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? shown.add(e.target) : shown.delete(e.target); if (frame && !shown.size) off('The camera went off when you scrolled away.'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && frame) off('The camera went off when you left the page.'); });
  for (const k of keys) watch.observe(k.closest('figure'));
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) for (const k of keys) k.hidden = true; else off();
})();
