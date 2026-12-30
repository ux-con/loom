// The peephole (Loom's own, 2026-12-24): a room behind the glass, drawn in true perspective from where the pointer is,
// the way Loom draws your desktop from where your eye is. The pointer stands in for your eye, as it does in Loom until
// the camera is allowed. Nothing moves by itself (Loom's rule): it draws only when the eye moves, and eases back to
// the middle when the pointer leaves. Under Reduce Motion the eye jumps there instead of easing.
(() => {
  const glass = document.querySelector('.peephole-glass');
  if (!glass) return;
  const canvas = glass.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() || '#f5f3eb';
  const magenta = '#ff5cdc';   // Loom's colour on ink (the family's dark accent for Loom)

  // In cm: the glass 48 × 27 (16:9) with its middle at 0, x right, y up, z out toward you; you 60 cm away; the room
  // 36 cm deep behind the glass. Targets as in Loom's: rings on rods from the back wall, at different depths.
  let SEAT = 60, camera = false;
  const W = 48, H = 27, DEPTH = 36, STEP = 6;
  const targets = [
    { x: -13, y: 5, z: -29, r: 3.4 }, { x: 13, y: -5.5, z: -21, r: 2.8 }, { x: -5, y: -7.5, z: -13, r: 2.3 },
    { x: 16, y: 6.5, z: -8, r: 1.9 }, { x: 3, y: 3.5, z: -4, r: 1.5 },
  ];
  const eye = { x: 0, y: 0 }, goal = { x: 0, y: 0 };
  let raf = 0, last = 0, cw = 0, ch = 0, dpr = 1;

  // Where a point behind the glass lands on it, seen from the eye: the line from the eye to the point, met with z = 0.
  const at = (x, y, z) => {
    const t = SEAT / (SEAT - z);
    return [((eye.x + (x - eye.x) * t) / W + 0.5) * cw, (0.5 - (eye.y + (y - eye.y) * t) / H) * ch, t];
  };
  const line = (a, b) => { const p = at(...a), q = at(...b); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };

  function draw() {
    ctx.clearRect(0, 0, cw, ch);
    const x0 = -W / 2, x1 = W / 2, y0 = -H / 2, y1 = H / 2;
    ctx.lineCap = 'round';
    // The room: a frame at every depth, lines running back along the floor, ceiling and walls, and the corners.
    ctx.strokeStyle = paper;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = dpr;
    ctx.beginPath();
    for (let z = -STEP; z >= -DEPTH; z -= STEP) {
      line([x0, y0, z], [x1, y0, z]); line([x1, y0, z], [x1, y1, z]); line([x1, y1, z], [x0, y1, z]); line([x0, y1, z], [x0, y0, z]);
    }
    for (let x = x0 + STEP; x < x1; x += STEP) { line([x, y0, 0], [x, y0, -DEPTH]); line([x, y1, 0], [x, y1, -DEPTH]); }
    for (let y = y0 + STEP * 0.75; y < y1; y += STEP * 0.75) { line([x0, y, 0], [x0, y, -DEPTH]); line([x1, y, 0], [x1, y, -DEPTH]); }
    ctx.stroke();
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) line([x, y, 0], [x, y, -DEPTH]);
    ctx.stroke();
    // The targets, far to near: each rod back to the wall, then its disc, ring and middle.
    for (const g of targets) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = paper;
      ctx.lineWidth = dpr;
      ctx.beginPath(); line([g.x, g.y, g.z], [g.x, g.y, -DEPTH]); ctx.stroke();
      const [cx, cy, t] = at(g.x, g.y, g.z);
      const r = (g.r * t / W) * cw;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#161614';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = magenta;
      ctx.lineWidth = Math.max(1, r * 0.16);
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = Math.max(1, r * 0.1);
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = magenta;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    const k = 1 - Math.exp(-dt * 10);
    eye.x += (goal.x - eye.x) * k;
    eye.y += (goal.y - eye.y) * k;
    draw();
    if (Math.hypot(goal.x - eye.x, goal.y - eye.y) > 0.02) raf = requestAnimationFrame(frame);
    else { eye.x = goal.x; eye.y = goal.y; draw(); raf = 0; last = 0; }
  }
  function move() {
    if (still.matches) { eye.x = goal.x; eye.y = goal.y; draw(); return; }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  // The pointer over the glass is your eye in front of it: its edges reach a little past the glass's own.
  glass.addEventListener('pointermove', (e) => {
    if (camera) return;
    const b = glass.getBoundingClientRect();
    goal.x = ((e.clientX - b.left) / b.width - 0.5) * W * 1.4;
    goal.y = (0.5 - (e.clientY - b.top) / b.height) * H * 1.4;
    move();
  });
  // Your own head, when the camera's on (camera.js), in millimetres.
  addEventListener('loom-eye', (e) => {
    camera = !!e.detail; SEAT = camera ? Math.min(120, Math.max(25, e.detail.z / 10)) : 60;
    goal.x = camera ? e.detail.x / 10 : 0; goal.y = camera ? -e.detail.y / 10 : 0; move();
  });
  glass.addEventListener('pointerleave', () => {
    if (camera) return; goal.x = 0; goal.y = 0; move(); });

  function size() {
    dpr = window.devicePixelRatio || 1;
    cw = Math.round(glass.clientWidth * dpr);
    ch = Math.round(glass.clientHeight * dpr);
    canvas.width = cw;
    canvas.height = ch;
    draw();
  }
  new ResizeObserver(size).observe(glass);
  size();
})();
