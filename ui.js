// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// Hands and eyes: keyboard, DualSense and touch folded into one input record each step, the
// race HUD, and every menu screen. All of it is drawn on the 2D canvas over the 3D view.
'use strict';

// ---- Input ------------------------------------------------------------------------------
const IN = { steer: 0, accel: 0, brake: 0, drift: false, boost: false, item: false, ab: false, oc: false, look: false, reset: false, pause: false, analog: false, up: false, down: false, left: false, right: false, ok: false, back: false, tabL: false, tabR: false, digit: null, device: 'key' };
const PAD = { prev: [], navCd: 0, sx: 0, sy: 0 };
const TOUCH = { seen: false, steerId: null, x0: 0, y0: 0, x: 0, steer: 0, ids: {}, drift: false, boost: false, brake: false, oc: false, itemTap: false, abTap: false, pauseTap: false };
const UI = { focus: {}, tap: null, tab: 0, page: {}, code: '', codeMsg: '', codeOk: false, setup: { mode: 'gp', cls: 0, cup: 0, track: 0 }, erase: false, toast: null, t: 0 };

function touchActive() { return SAVE.opts.touch === 'on' || (SAVE.opts.touch === 'auto' && TOUCH.seen); }
function touchLayout() { return { drift: { x: W - 112, y: H - 128, r: 66 }, boost: { x: W - 252, y: H - 86, r: 48 }, item: { x: W - 234, y: H - 208, r: 46 }, brake: { x: W - 96, y: H - 270, r: 42 }, ab: { x: W - 352, y: H - 196, r: 40 }, oc: { x: W - 214, y: H - 330, r: 38 }, pause: { x: 20, y: 146, w: 62, h: 46 } }; }

// Split screen: player 1 has the left of the keyboard (WASD, Space drift, Left Shift boost, E item, C ability,
// V overclock, Q look, R reset), player 2 the right (arrows, Right Ctrl or / drift, Right Shift boost, Enter or
// . item, ; ability, L overclock, , look, ' reset). Two controllers: one each. One controller: player 2's, player 1 keeps the keyboard.
const IN1 = { steer: 0, accel: 0, brake: 0, drift: false, boost: false, item: false, ab: false, oc: false, look: false, reset: false, analog: false }, IN2 = Object.assign({}, IN1);
const PADS2 = [{ prev: [] }, { prev: [] }];
function padHands(gp, st) {
  const b = i => { const q = gp.buttons[i]; return q ? Math.max(q.value || 0, q.pressed ? 1 : 0) : 0; }, edge = i => b(i) > 0.5 && !(st.prev[i] > 0.5);
  const raw = gp.axes[0] || 0, ax = Math.abs(raw) < 0.14 ? 0 : Math.sign(raw) * Math.pow((Math.abs(raw) - 0.14) / 0.86, 1.3), dx = (b(15) > 0.5 ? 1 : 0) - (b(14) > 0.5 ? 1 : 0);
  const o = { steer: clamp(ax + dx, -1, 1), analog: !!ax && !dx, accel: b(7), brake: b(6), drift: b(5) > 0.5 || b(0) > 0.5, boost: b(1) > 0.5, item: edge(2), ab: edge(4), oc: b(3) > 0.5, look: b(11) > 0.5, reset: edge(8) };
  for (let i = 0; i < 17; i++) st.prev[i] = b(i); return o;
}
function readSplit() {
  const kd = c => down.has(c), kp = c => hit.has(c);
  const k1 = { steer: (kd('KeyD') ? 1 : 0) - (kd('KeyA') ? 1 : 0), accel: kd('KeyW') ? 1 : 0, brake: kd('KeyS') ? 1 : 0, drift: kd('Space'), boost: kd('ShiftLeft') || kd('KeyX'), item: kp('KeyE') || kp('KeyF'), ab: kp('KeyC'), oc: kd('KeyV'), look: kd('KeyQ'), reset: kp('KeyR'), analog: false };
  const k2 = { steer: (kd('ArrowRight') ? 1 : 0) - (kd('ArrowLeft') ? 1 : 0), accel: kd('ArrowUp') ? 1 : 0, brake: kd('ArrowDown') ? 1 : 0, drift: kd('ControlRight') || kd('Slash') || kd('Numpad0'), boost: kd('ShiftRight') || kd('Numpad1'), ab: kp('Semicolon') || kp('Numpad2'), oc: kd('KeyL') || kd('Numpad3'), item: kp('Enter') || kp('NumpadEnter') || kp('Period') || kp('Numpad2'), look: kd('Comma'), reset: kp('Quote') || kp('Numpad3'), analog: false };
  let pads = []; try { pads = Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(p => p && p.connected && p.buttons.length >= 16); } catch (e) { pads = []; }
  const merge = (k, g) => { if (!g) return k; return { steer: g.steer || k.steer, analog: g.steer ? g.analog : false, accel: Math.max(k.accel, g.accel), brake: Math.max(k.brake, g.brake), drift: k.drift || g.drift, boost: k.boost || g.boost, ab: k.ab || g.ab, oc: k.oc || g.oc, item: k.item || g.item, look: k.look || g.look, reset: k.reset || g.reset }; };
  const g1 = pads.length >= 2 ? padHands(pads[0], PADS2[0]) : null, g2 = pads.length >= 2 ? padHands(pads[1], PADS2[1]) : pads.length === 1 ? padHands(pads[0], PADS2[1]) : null;
  Object.assign(IN1, merge(k1, g1)); Object.assign(IN2, merge(k2, g2));
}

// Boost is Shift or X: Windows offers Sticky Keys after five taps of Shift, which can take the keys mid-race.
function readInput(dt) {
  const kd = c => down.has(c), kp = c => hit.has(c);
  let steer = ((kd('ArrowRight') || kd('KeyD')) ? 1 : 0) - ((kd('ArrowLeft') || kd('KeyA')) ? 1 : 0);
  let accel = (kd('ArrowUp') || kd('KeyW')) ? 1 : 0, brake = (kd('ArrowDown') || kd('KeyS')) ? 1 : 0;
  let drift = kd('Space'), boost = kd('ShiftLeft') || kd('ShiftRight') || kd('KeyX'), item = kp('KeyE') || kp('KeyF') || kp('ControlLeft'), ab = kp('KeyC'), oc = kd('KeyV'), look = kd('KeyQ'), reset = kp('KeyR'), pause = kp('Escape') || kp('KeyP');
  let up = kp('ArrowUp') || kp('KeyW'), dn = kp('ArrowDown') || kp('KeyS'), lf = kp('ArrowLeft') || kp('KeyA'), rt = kp('ArrowRight') || kp('KeyD');
  let ok = kp('Enter') || kp('Space') || kp('NumpadEnter'), back = kp('Escape') || kp('Backspace'), tabL = kp('KeyQ'), tabR = kp('KeyE'), digit = null, analog = false;
  for (let d = 0; d <= 9; d++) if (kp('Digit' + d) || kp('Numpad' + d)) digit = d;
  if (hit.size) IN.device = 'key';

  // A controller: the standard mapping a DualSense reports in every current browser.
  let gp = null; try { const pads = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of pads) if (p && p.connected && p.buttons.length >= 16) { gp = p; break; } } catch (e) { gp = null; }
  if (gp) {
    const b = i => { const q = gp.buttons[i]; return q ? Math.max(q.value || 0, q.pressed ? 1 : 0) : 0; }, edge = i => b(i) > 0.5 && !(PAD.prev[i] > 0.5);
    const raw = gp.axes[0] || 0, ay = gp.axes[1] || 0, ax = Math.abs(raw) < 0.14 ? 0 : Math.sign(raw) * Math.pow((Math.abs(raw) - 0.14) / 0.86, 1.3), dx = (b(15) > 0.5 ? 1 : 0) - (b(14) > 0.5 ? 1 : 0);
    if (ax || dx) { steer = clamp(ax + dx, -1, 1); analog = !dx; IN.device = 'pad'; }
    accel = Math.max(accel, b(7)); brake = Math.max(brake, b(6)); drift = drift || b(5) > 0.5 || b(0) > 0.5; boost = boost || b(1) > 0.5;
    // L1: ability, triangle: overclock, R3: look back.
    item = item || edge(2); ab = ab || edge(4); oc = oc || b(3) > 0.5; look = look || b(11) > 0.5; pause = pause || edge(9); reset = reset || edge(8);
    ok = ok || edge(0); back = back || edge(1); tabL = tabL || edge(4); tabR = tabR || edge(5);
    up = up || edge(12); dn = dn || edge(13); lf = lf || edge(14); rt = rt || edge(15);
    const sx = Math.abs(raw) > 0.6 ? Math.sign(raw) : 0, sy = Math.abs(ay) > 0.6 ? Math.sign(ay) : 0; PAD.navCd -= dt;
    if ((sx || sy) && (PAD.navCd <= 0 || sx !== PAD.sx || sy !== PAD.sy)) { if (sy < 0) up = true; else if (sy > 0) dn = true; else if (sx < 0) lf = true; else rt = true; PAD.navCd = 0.24; }
    if (!sx && !sy) PAD.navCd = 0; PAD.sx = sx; PAD.sy = sy;
    for (let i = 0; i < 17; i++) { if (b(i) > 0.5 && !(PAD.prev[i] > 0.5)) IN.device = 'pad'; PAD.prev[i] = b(i); }
  }
  // Touch: the throttle is always down; the left thumb steers, the right thumb does the rest.
  if (touchActive() && (TOUCH.steerId != null || TOUCH.drift || TOUCH.boost || TOUCH.brake || IN.device === 'touch')) {
    if (IN.device === 'touch') { accel = TOUCH.brake ? 0 : 1; }
    if (TOUCH.steerId != null) { steer = TOUCH.steer; analog = true; }
    brake = Math.max(brake, TOUCH.brake ? 1 : 0); drift = drift || TOUCH.drift; boost = boost || TOUCH.boost; oc = oc || TOUCH.oc;
  }
  if (TOUCH.itemTap) { item = true; TOUCH.itemTap = false; } if (TOUCH.abTap) { ab = true; TOUCH.abTap = false; } if (TOUCH.pauseTap) { pause = true; TOUCH.pauseTap = false; }
  IN.steer = steer; IN.accel = accel; IN.brake = brake; IN.drift = drift; IN.boost = boost; IN.item = item; IN.ab = ab; IN.oc = oc; IN.look = look; IN.reset = reset; IN.pause = pause; IN.analog = analog;
  IN.up = up; IN.down = dn; IN.left = lf; IN.right = rt; IN.ok = ok; IN.back = back; IN.tabL = tabL; IN.tabR = tabR; IN.digit = digit;
  UI.t += dt; if (UI.toast) { UI.toast.t -= dt; if (UI.toast.t <= 0) UI.toast = null; }
  if (R && R.split) readSplit();
}

function logical(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
addEventListener('pointerdown', e => {
  const p = logical(e); if (e.pointerType === 'touch') { TOUCH.seen = true; IN.device = 'touch'; }
  if (scene === 'play' && touchActive()) {
    const L = touchLayout(); let name = null;
    for (const n of ['drift', 'boost', 'item', 'brake', 'ab', 'oc']) if (Math.hypot(p.x - L[n].x, p.y - L[n].y) < L[n].r + 12) name = n;
    if (p.x >= L.pause.x && p.x <= L.pause.x + L.pause.w && p.y >= L.pause.y && p.y <= L.pause.y + L.pause.h) name = 'pause';
    if (name) { IN.device = 'touch'; TOUCH.ids[e.pointerId] = name; if (name === 'item') TOUCH.itemTap = true; else if (name === 'ab') TOUCH.abTap = true; else if (name === 'pause') TOUCH.pauseTap = true; else TOUCH[name] = true; }
    else if (p.x < W * 0.55 && TOUCH.steerId == null) { IN.device = 'touch'; TOUCH.steerId = e.pointerId; TOUCH.x0 = p.x; TOUCH.y0 = p.y; TOUCH.x = p.x; TOUCH.steer = 0; }
    e.preventDefault(); return;
  }
  UI.tap = p;
}, { passive: false });
addEventListener('pointermove', e => { if (e.pointerId === TOUCH.steerId) { const p = logical(e); TOUCH.x = p.x; TOUCH.steer = clamp((p.x - TOUCH.x0) / 72, -1, 1); } });
function pointerEnd(e) { if (e.pointerId === TOUCH.steerId) { TOUCH.steerId = null; TOUCH.steer = 0; } const n = TOUCH.ids[e.pointerId]; if (n) { delete TOUCH.ids[e.pointerId]; if (n === 'drift' || n === 'boost' || n === 'brake' || n === 'oc') TOUCH[n] = false; } }
addEventListener('pointerup', pointerEnd); addEventListener('pointercancel', pointerEnd);
addEventListener('contextmenu', e => e.preventDefault());

// ---- Drawing helpers --------------------------------------------------------------------
const COL = { cyan: '#19e3ff', mag: '#ff2bd6', amber: '#ffb020', text: '#eaf2ff', dim: '#a9b8d8', panel: 'rgba(6,8,20,0.86)', green: '#7dff5a', red: '#ff6b85' };
function label(s, x, y, size, color, align, weight, glow) {
  ctx.font = `${weight || '600'} ${size}px ${FONT}`; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 16; } ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.shadowBlur = 0;
}
function cutPath(x, y, w, h, c) { ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - c); ctx.lineTo(x + w - c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + c); ctx.closePath(); }
function panel(x, y, w, h, stroke, fill) { cutPath(x, y, w, h, 12); ctx.fillStyle = fill || COL.panel; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = stroke || 'rgba(120,160,230,0.55)'; ctx.stroke(); }
function dim(a) { ctx.fillStyle = `rgba(3,4,12,${a})`; ctx.fillRect(0, 0, W, H); }
function tri(x, y, s, dir, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + dir * s, y); ctx.lineTo(x - dir * s * 0.7, y - s); ctx.lineTo(x - dir * s * 0.7, y + s); ctx.closePath(); ctx.fill(); }
function bar(x, y, w, h, frac, color, segs) {
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  if (segs) { ctx.fillStyle = 'rgba(3,4,12,0.9)'; for (let i = 1; i < segs; i++) ctx.fillRect(x + w * i / segs - 1, y, 2, h); }
}
function chipIcon(x, y, r) { ctx.fillStyle = '#ffc23d'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.fillStyle = '#7a4a00'; ctx.fillRect(x - r * 0.12, y - r * 0.5, r * 0.24, r); }
function wallet(x, y) { // credits and wins, right-aligned at x
  panel(x - 330, y, 330, 50); chipIcon(x - 304, y + 25, 12); label(String(SAVE.credits), x - 284, y + 26, 24, '#ffd98a', 'left', '700');
  label('WINS ' + SAVE.wins, x - 20, y + 26, 22, COL.text, 'right', '700');
}
function heading(s) { label(s, 200, 50, 38, COL.text, 'left', 'italic 800', COL.cyan); }
function toast(text, bad) { UI.toast = { text, t: 2.2, bad }; }
function drawToast() { if (!UI.toast) return; const w = Math.min(W - 80, 60 + UI.toast.text.length * 15); panel(W / 2 - w / 2, H - 92, w, 52, UI.toast.bad ? COL.red : COL.green); label(UI.toast.text, W / 2, H - 65, 22, UI.toast.bad ? '#ffc2cc' : '#d8ffcc', 'center', '700'); }

// Item icons, drawn. Each is its own shape so the slot reads at a glance.
function itemIcon(id, x, y, s) {
  const c = ITEM_BY_ID[id].color; ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40); ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.shadowColor = c; ctx.shadowBlur = 10;
  if (id === 'nitro') { ctx.strokeRect(-16, -26, 32, 52); ctx.fillRect(-7, -33, 14, 7); ctx.beginPath(); ctx.moveTo(5, -18); ctx.lineTo(-10, 4); ctx.lineTo(0, 4); ctx.lineTo(-5, 20); ctx.lineTo(11, -4); ctx.lineTo(1, -4); ctx.closePath(); ctx.fill(); }
  else if (id === 'seeker') { ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(12, 6); ctx.lineTo(28, 20); ctx.lineTo(8, 16); ctx.lineTo(0, 28); ctx.lineTo(-8, 16); ctx.lineTo(-28, 20); ctx.lineTo(-12, 6); ctx.closePath(); ctx.fill(); }
  else if (id === 'slug') { ctx.beginPath(); ctx.ellipse(6, -6, 9, 22, Math.PI / 4, 0, TAU); ctx.fill(); for (const o of [-14, 0, 14]) { ctx.beginPath(); ctx.moveTo(-26 + o * 0.4, 12 + o); ctx.lineTo(-12 + o * 0.4, -2 + o); ctx.stroke(); } }
  else if (id === 'mine') { ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.stroke(); } }
  else if (id === 'slick') { ctx.beginPath(); ctx.ellipse(0, 16, 30, 11, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -30); ctx.bezierCurveTo(16, -8, 12, 2, 0, 2); ctx.bezierCurveTo(-12, 2, -16, -8, 0, -30); ctx.fill(); }
  else if (id === 'firewall') { ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(26, -18); ctx.lineTo(22, 12); ctx.lineTo(0, 30); ctx.lineTo(-22, 12); ctx.lineTo(-26, -18); ctx.closePath(); ctx.stroke(); ctx.fillRect(-10, -8, 20, 6); ctx.fillRect(-10, 4, 20, 6); }
  else if (id === 'emp') { for (const r of [10, 20, 30]) { ctx.beginPath(); ctx.arc(0, 0, r, -0.6, 2.2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r, 2.8, 5.3); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); }
  else if (id === 'grapple') { ctx.beginPath(); ctx.moveTo(-26, 26); ctx.lineTo(14, -14); ctx.stroke(); ctx.beginPath(); ctx.moveTo(14, -28); ctx.lineTo(14, -14); ctx.lineTo(28, -14); ctx.stroke(); ctx.beginPath(); ctx.arc(14, -14, 8, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke(); ctx.fillRect(-30, 22, 8, 8); }
  else if (id === 'smoke') { for (const q of [[-12, 6, 13], [8, 2, 15], [0, -12, 12], [16, 14, 10], [-16, -8, 9]]) { ctx.beginPath(); ctx.arc(q[0], q[1], q[2], 0, TAU); ctx.fill(); } }
  else if (id === 'decoy') { ctx.strokeRect(-22, -22, 44, 44); ctx.font = '900 34px ' + UI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 2); ctx.beginPath(); ctx.moveTo(18, -30); ctx.lineTo(30, -18); ctx.stroke(); }
  else if (id === 'magnet') { ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, -2, 17, Math.PI, 0); ctx.stroke(); ctx.lineWidth = 4; ctx.fillRect(-21, -2, 9, 18); ctx.fillRect(12, -2, 9, 18); ctx.fillStyle = '#ffffff'; ctx.fillRect(-21, 14, 9, 6); ctx.fillRect(12, 14, 9, 6); }
  else if (id === 'chain') { ctx.beginPath(); ctx.moveTo(-28, -24); ctx.lineTo(-6, -6); ctx.lineTo(-14, 2); ctx.lineTo(8, 14); ctx.lineTo(0, 20); ctx.lineTo(28, 28); ctx.stroke(); for (const q of [[-28, -24], [-14, 2], [0, 20]]) { ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, TAU); ctx.fill(); } }
  else if (id === 'hardlight') { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 9 : 32; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
  else { ctx.fillRect(-5, -34, 10, 44); ctx.beginPath(); ctx.ellipse(0, 20, 28, 10, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(0, 4); ctx.lineTo(14, -12); ctx.stroke(); }
  ctx.restore();
}

function trophy(x, y, s, rank) { // a cup with two handles on a plinth, in gold, silver or bronze
  const c = ['#ffd24a', '#d5dde8', '#d98a4a'][rank - 1], d = ['#a8770a', '#7d8794', '#8a4a1c'][rank - 1];
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.shadowColor = c; ctx.shadowBlur = 30; ctx.fillStyle = c;
  ctx.beginPath(); ctx.moveTo(-50, -90); ctx.lineTo(50, -90); ctx.bezierCurveTo(50, -10, 22, 10, 10, 18); ctx.lineTo(10, 46); ctx.lineTo(34, 56); ctx.lineTo(34, 68); ctx.lineTo(-34, 68); ctx.lineTo(-34, 56); ctx.lineTo(-10, 46); ctx.lineTo(-10, 18); ctx.bezierCurveTo(-22, 10, -50, -10, -50, -90); ctx.fill();
  ctx.shadowBlur = 0; ctx.lineWidth = 9; ctx.strokeStyle = c; for (const q of [-1, 1]) { ctx.beginPath(); ctx.moveTo(q * 50, -76); ctx.bezierCurveTo(q * 86, -76, q * 84, -22, q * 40, -16); ctx.stroke(); }
  ctx.fillStyle = d; ctx.fillRect(-44, 68, 88, 22); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-36, -82, 14, 60);
  ctx.restore();
}

function logo(cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `italic 900 118px ${FONT}`;
  ctx.fillStyle = 'rgba(255,43,214,0.85)'; ctx.fillText('OVERCLOCK', -5, 3); ctx.fillStyle = 'rgba(25,227,255,0.85)'; ctx.fillText('OVERCLOCK', 5, -3);
  ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 24; ctx.fillStyle = '#f6f9ff'; ctx.fillText('OVERCLOCK', 0, 0); ctx.shadowBlur = 0;
  ctx.fillStyle = COL.amber; cutPath(-74, 70, 148, 74, 14); ctx.fill(); ctx.fillStyle = '#140a00'; ctx.font = `italic 900 64px ${FONT}`; ctx.fillText('GP', 0, 110);
  ctx.strokeStyle = COL.cyan; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-420, 107); ctx.lineTo(-92, 107); ctx.stroke(); ctx.strokeStyle = COL.mag; ctx.beginPath(); ctx.moveTo(92, 107); ctx.lineTo(420, 107); ctx.stroke();
  ctx.restore();
}

const MINI = {};
function miniTrack(idx) { if (!MINI[idx]) { const T = sampleTrack(TRACKS[idx], tune.road_half_width, tune.shoulder); MINI[idx] = { pts: T.pts.filter((p, i) => i % 3 === 0).map(p => [(p.x - T.mini.x0) * T.mini.sc, (p.z - T.mini.z0) * T.mini.sc]), w: T.mini.w, h: T.mini.h, L: T.L }; } return MINI[idx]; }
function drawMini(idx, x, y, size, karts) {
  const m = miniTrack(idx), ox = x + (size - m.w * size) / 2, oy = y + (size - m.h * size) / 2, th = TRACKS[idx].theme;
  const path = () => { ctx.beginPath(); m.pts.forEach((p, i) => { const px = ox + p[0] * size, py = oy + p[1] * size; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath(); };
  ctx.lineJoin = 'round'; path(); ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(3,4,12,0.9)'; ctx.stroke(); path(); ctx.lineWidth = 4.5; ctx.strokeStyle = hexCss(th.neonR); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(ox + m.pts[0][0] * size - 2, oy + m.pts[0][1] * size - 6, 4, 12);
  if (karts) {
    const T = R.T, dot = (k, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(ox + (k.x - T.mini.x0) * T.mini.sc * size, oy + (k.z - T.mini.z0) * T.mini.sc * size, r, 0, TAU); ctx.fill(); };
    for (const k of karts) if (!k.isPlayer) dot(k, 4, hexCss(k.def.paint));
    const p = karts.find(k => k.isPlayer); if (p) { dot(p, 7.5, '#05060d'); dot(p, 5.5, '#ffffff'); }
  }
}
function statBars(def, x, y, w) {
  const rows = [['SPEED', def.speed, COL.mag], ['ACCEL', def.accel, COL.cyan], ['HANDLING', def.handling, COL.green], ['WEIGHT', def.weight, COL.amber]];
  rows.forEach((r, i) => { label(r[0], x, y + i * 26, 16, COL.dim, 'left', '700'); bar(x + 104, y + i * 26 - 6, w - 104, 12, r[1] / 10, r[2], 10); }); // stats run 1 to 10
}

// ---- Menu plumbing: a list of boxes, one focused, steered by keys, pad or taps ---------------
function nav(items, f, dx, dy) {
  const a = items[f], ax = a.x + a.w / 2, ay = a.y + a.h / 2; let best = f, bs = 1e9;
  items.forEach((b, i) => { if (i === f) return; const bx = b.x + b.w / 2 - ax, by = b.y + b.h / 2 - ay, along = bx * dx + by * dy, perp = Math.abs(bx * dy) + Math.abs(by * dx); if (along > 6) { const s = along + perp * 2.2; if (s < bs) { bs = s; best = i; } } });
  return best;
}
function menuUpdate(sid, items, onBack) {
  let f = clamp(UI.focus[sid] == null ? 0 : UI.focus[sid], 0, items.length - 1); const start = f;
  if (UI.tap) {
    const t = UI.tap; UI.tap = null; const i = items.findIndex(it => t.x >= it.x && t.x <= it.x + it.w && t.y >= it.y && t.y <= it.y + it.h);
    if (i >= 0) { const it = items[i]; UI.focus[sid] = i; if (it.left && t.x < it.x + it.w / 2) { it.left(); sfx('move'); } else if (it.right) { it.right(); sfx('move'); } else if (it.ok) it.ok(); }
    return;
  }
  const it = items[f];
  if (IN.up) f = nav(items, f, 0, -1); else if (IN.down) f = nav(items, f, 0, 1);
  else if (IN.left) { if (it.left) { it.left(); sfx('move'); } else f = nav(items, f, -1, 0); }
  else if (IN.right) { if (it.right) { it.right(); sfx('move'); } else f = nav(items, f, 1, 0); }
  if (f !== start) sfx('move'); UI.focus[sid] = f;
  if (IN.ok && items[f].ok) items[f].ok(); else if (IN.back && onBack) { sfx('back'); onBack(); }
}
function drawItem(it, f) {
  const { x, y, w, h } = it; cutPath(x, y, w, h, 10);
  ctx.fillStyle = f ? (it.primary ? 'rgba(255,176,32,0.3)' : 'rgba(18,70,110,0.92)') : COL.panel; ctx.fill();
  ctx.lineWidth = f ? 3 : 1.4; ctx.strokeStyle = f ? (it.primary ? COL.amber : COL.cyan) : it.locked ? 'rgba(120,130,160,0.45)' : 'rgba(120,160,230,0.5)'; ctx.stroke();
  if (f) { ctx.fillStyle = it.primary ? COL.amber : COL.cyan; ctx.fillRect(x, y + 10, 5, h - 10); }
  const col = it.locked ? '#9aa4c0' : COL.text, my = y + h / 2 + 1;
  if (it.swatch) { ctx.fillStyle = it.swatch; ctx.fillRect(x + 14, y + 10, 26, h - 20); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(x + 14, y + 10, 26, h - 20); }
  if (it.value != null) {
    label(it.label, x + 20, my, 19, COL.dim, 'left', '700'); const vx = x + w * 0.64;
    label(it.value, vx, my, it.size || 23, col, 'center', '800'); if (it.left) { tri(x + w * 0.36, my, 9, -1, f ? COL.cyan : '#7c8bb0'); tri(x + w - 24, my, 9, 1, f ? COL.cyan : '#7c8bb0'); }
  } else { if (it.icon != null) modeIcon(it.icon, x + 34, y + h / 2, f ? COL.cyan : '#c2cde6'); label(it.label, it.center ? x + w / 2 : x + (it.swatch ? 52 : it.icon != null ? 66 : 20), my, it.size || 23, col, it.center ? 'center' : 'left', '800'); }
  if (it.note) label(it.note, x + w - 16, my, it.noteSize || 17, it.noteColor || COL.dim, 'right', '700');
  if (it.pips != null) for (let i = 0; i < 5; i++) { ctx.fillStyle = i < it.pips ? COL.cyan : 'rgba(255,255,255,0.14)'; ctx.fillRect(x + 20 + i * 30, y + h - 22, 24, 9); }
}
function menuDraw(sid, items) { const f = clamp(UI.focus[sid] == null ? 0 : UI.focus[sid], 0, items.length - 1); items.forEach((it, i) => (it.draw || drawItem)(it, i === f)); }
const backItem = fn => ({ x: 56, y: 26, w: 124, h: 48, label: 'BACK', center: true, size: 20, ok: () => { sfx('back'); fn(); } });
function hintLine() {
  const s = IN.device === 'pad' ? 'D-PAD OR STICK: MOVE    CROSS: SELECT    CIRCLE: BACK' : IN.device === 'touch' ? 'TAP TO SELECT' : 'ARROWS: MOVE    ENTER: SELECT    ESC: BACK    M: MUTE';
  label(s, W / 2, H - 22, 16, COL.dim, 'center', '600');
}

// ---- The race HUD -------------------------------------------------------------------------
// Split screen: the whole HUD drawn at half size in each half, as if each half were a full screen twice
// as wide; a bar between them names the players.
function drawSplitHUD() {
  const keepW = W, keepP = R.player;
  for (const [p, y] of [[R.player, 0], [R.player2, H / 2]]) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, y, keepW, H / 2); ctx.clip(); ctx.translate(0, y); ctx.scale(0.5, 0.5);
    W = keepW * 2; R.player = p; try { drawHUD(); } finally { W = keepW; R.player = keepP; ctx.restore(); }
  }
  ctx.fillStyle = 'rgba(4,5,12,0.92)'; ctx.fillRect(0, H / 2 - 3, W, 6); ctx.fillStyle = COL.cyan; ctx.fillRect(0, H / 2 - 1, W, 2);
  for (const [t, x, c] of [['P1  ▲', W / 2 - 260, COL.cyan], ['▼  P2', W / 2 + 260, '#ff2bd6']]) { ctx.fillStyle = 'rgba(4,5,12,0.95)'; ctx.fillRect(x - 38, H / 2 - 10, 76, 20); label(t, x, H / 2 + 1, 14, c, 'center', 'italic 900'); }
}
function drawHUD() {
  const p = R.player, T = R.T; if (!p) return;
  const boosted = p.boostT > 0 || p.burning || p.hardT > 0;
  if (boosted && !REDUCED_MOTION && R.phase === 'race') { // speed lines at the edges of the view
    ctx.strokeStyle = 'rgba(210,235,255,0.28)'; ctx.lineWidth = 2;
    for (let i = 0; i < 22; i++) { const a = vr() * TAU, r0 = 330 + vr() * 260, r1 = r0 + 60 + vr() * 160; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r0 * (W / 1280), H / 2 + Math.sin(a) * r0 * 0.62); ctx.lineTo(W / 2 + Math.cos(a) * r1 * (W / 1280), H / 2 + Math.sin(a) * r1 * 0.62); ctx.stroke(); }
  }
  if (R.flash > 0) { ctx.fillStyle = `rgba(255,50,80,${R.flash * 0.4})`; ctx.fillRect(0, 0, W, H); }
  if (p.smokeT > 0) { ctx.fillStyle = `rgba(150,158,176,${Math.min(0.82, p.smokeT * 0.95)})`; ctx.fillRect(0, 0, W, H); } // inside a smoke screen: you cannot see

  // Place, lap, time.
  panel(20, 16, 268, 116);
  if (R.tt) { label('TIME', 38, 52, 40, COL.cyan, 'left', 'italic 900'); label('TRIAL', 38, 96, 40, COL.cyan, 'left', 'italic 900'); }
  else { label(String(p.place), 38, 74, 92, p.place === 1 ? '#ffd24a' : COL.text, 'left', 'italic 900', p.place === 1 ? '#ffb020' : COL.cyan); label(ordinal(p.place).slice(-2), 98, 48, 28, COL.text, 'left', 'italic 800'); label('OF ' + R.karts.length, 98, 98, 17, COL.dim, 'left', '700'); }
  if (R.sections) { label('SEC ' + p.sec + '/' + R.sections, 274, 44, 24, COL.text, 'right', '800'); label(fmtTime(R.t), 274, 80, 22, '#d8e6ff', 'right', '700'); const bx = 168, bw = 106, fr = p.finished ? 1 : p.lap < 1 ? 0 : clamp(p.dist / R.T.L, 0, 1); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(bx, 104, bw, 7); ctx.fillStyle = COL.amber; ctx.fillRect(bx, 104, bw * fr, 7); ctx.fillStyle = '#05060d'; for (let q = 1; q < R.sections; q++) ctx.fillRect(bx + bw * q / R.sections - 1, 104, 2, 7); }
  else { label('LAP ' + clamp(p.lap, 1, R.laps) + '/' + R.laps, 274, 50, 24, COL.text, 'right', '800'); label(fmtTime(R.t), 274, 96, 24, '#d8e6ff', 'right', '700'); }

  // Item slot.
  const ix = W / 2, iy = 66; panel(ix - 50, 16, 100, 100, p.item || p.roulT > 0 ? COL.amber : null);
  if (p.roulT > 0) itemIcon(ITEMS[Math.floor(R.clock * 15) % ITEMS.length].id, ix, iy, 44);
  else if (p.item) { itemIcon(p.item, ix, iy, 50); label(ITEM_BY_ID[p.item].name + (p.itemN > 1 ? '  x' + p.itemN : ''), ix, 134, 17, '#ffe2a8', 'center', '800'); }

  // Minimap.
  panel(W - 200, 16, 180, 180); drawMini(TRACKS.indexOf(R.def), W - 190, 26, 160, R.karts);

  if (R.duel && R.phase !== 'done') { const boss = R.karts.find(k => k.boss), gap = Math.round(boss.prog - p.prog); panel(W - 200, 204, 180, 58, '#ff2b4d'); label(R.duel.name, W - 110, 222, 14, '#ff8a9c', 'center', '800'); label(Math.abs(gap) + ' M ' + (gap > 0 ? 'AHEAD' : 'BEHIND'), W - 110, 244, 17, gap > 0 ? '#ffc2cc' : COL.green, 'center', '800'); }

  // Battery, speed, credits.
  const bw = 380, bx = W / 2 - bw / 2, by = H - 46;
  panel(bx - 262, by - 46, bw + 412, 80);
  bar(bx, by - 4, bw, 14, p.battery, p.burning ? '#fff3c4' : p.battery >= tune.battery_min_start ? COL.cyan : '#4a7fa8', 10);
  const hc = p.hotT > 0 ? (Math.floor(R.clock * 6) % 2 ? '#ff2a40' : '#7a1020') : p.heat > tune.oc_redline ? '#ff4a3a' : p.heat > 0.5 ? '#ffb35a' : '#ffe9b0';
  bar(bx, by + 15, bw, 7, p.heat, hc); ctx.fillStyle = 'rgba(255,74,58,0.9)'; ctx.fillRect(bx + bw * tune.oc_redline - 1, by + 13, 2, 11); // the redline
  label('BATTERY', bx, by - 20, 16, COL.dim, 'left', '700');
  if (p.hotT > 0) label('OVERHEAT', bx + bw / 2, by - 20, 17, '#ff4a66', 'center', '900', '#ff0030');
  else if (p.ocOn) label(p.heat > tune.oc_redline ? 'REDLINE' : 'OVERCLOCK', bx + bw / 2, by - 20, 17, p.heat > tune.oc_redline ? '#ff6a4a' : '#ffd98a', 'center', '900', '#ff8a30');
  else if (p.heat > 0.02) label('HEAT', bx + bw / 2, by - 20, 14, COL.dim, 'center', '700');
  abilityChip(p, bx - 222, by - 6, 30);
  if (p.drift) { // the drift: its charge as a bar that fills through three colours
    const c = ['#c8d0e0', COL.cyan, '#ffd24a', COL.mag][p.tier], gx = W / 2 - 150, gy = H - 118; label(p.tier ? 'DRIFT CHARGE ' + p.tier : 'DRIFT', bx + bw, by - 20, 17, c, 'right', '800', c);
    ctx.fillStyle = 'rgba(6,8,20,0.8)'; ctx.fillRect(gx - 4, gy - 4, 308, 20); bar(gx, gy, 300, 12, p.charge / tune.drift_tier3, c); ctx.fillStyle = '#05060d'; for (const t of [tune.drift_tier1, tune.drift_tier2]) ctx.fillRect(gx + 300 * t / tune.drift_tier3 - 1.5, gy, 3, 12);
  }
  else if (p.slipOn) label('SLIPSTREAM', bx + bw, by - 20, 17, COL.green, 'right', '800');
  label(String(Math.max(0, Math.round(p.v * 3.6))), bx + bw + 96, by - 2, 38, COL.text, 'right', 'italic 900'); label('KM/H', bx + bw + 102, by + 6, 15, COL.dim, 'left', '700');
  chipIcon(bx - 154, by + 2, 12); label(String(p.credits), bx - 134, by + 3, 26, '#ffd98a', 'left', '800');

  // Messages.
  R.msgs.filter(m => !m.owner || m.owner === R.player).forEach((m, i) => { ctx.globalAlpha = clamp(m.t * 3, 0, 1); label(m.text, W / 2, 196 + i * 40, 30, m.color, 'center', 'italic 900', m.color); ctx.globalAlpha = 1; });
  if (p.wrongT > 1 && Math.floor(R.clock * 4) % 2 === 0) label('WRONG WAY', W / 2, 330, 54, '#ff4a66', 'center', 'italic 900', '#ff0030');
  if (R.phase === 'intro') { panel(W / 2 - 330, H - 250, 660, 112, hexCss(R.def.theme.neonL)); label(R.def.name, W / 2, H - 212, 48, COL.text, 'center', 'italic 900', hexCss(R.def.theme.neonL)); label(R.def.tag, W / 2, H - 166, 19, COL.dim, 'center', '600'); if (R.weather !== 'auto') label(WEATHERS[R.weather].name, W / 2 + 312, H - 226, 16, '#bcd0ff', 'right', '900'); }
  if (R.phase === 'count') { const n = 3 - Math.floor(R.phaseT), f = R.phaseT % 1; ctx.globalAlpha = 1 - f * 0.6; label(String(Math.max(1, n)), W / 2, 300, 170 + f * 60, n === 1 ? COL.amber : COL.text, 'center', 'italic 900', COL.mag); ctx.globalAlpha = 1; }
  if (R.phase === 'race' && R.phaseT < 0.9 && R.t < 1) label('GO', W / 2, 300, 190, COL.green, 'center', 'italic 900', COL.green);
  if (R.phase === 'intro' || R.phase === 'count') {
    const s = IN.device === 'pad' ? 'R2: GO   L2: BRAKE   R1 OR CROSS: DRIFT   CIRCLE: BOOST   SQUARE: ITEM   L1: ABILITY   TRIANGLE: OVERCLOCK' : IN.device === 'touch' ? 'LEFT THUMB: STEER   DRIFT, BOOST, ITEM, ABILITY, OC AND BRAKE ON THE RIGHT' : 'ARROWS OR WASD: DRIVE   SPACE: DRIFT   SHIFT: BOOST   E: ITEM   C: ABILITY   V: OVERCLOCK   R: RESET';
    label(s, W / 2, H - 112, 18, '#d8e6ff', 'center', '700');
    if (R.phase === 'count') label('TIP: HIT THE THROTTLE JUST AS THE COUNT ENDS FOR A START BOOST', W / 2, H - 138, 17, '#ffd98a', 'center', '700');
  }
  if (R.phase === 'done') label(R.tt ? 'FINISH' : ordinal(p.place) + ' PLACE', W / 2, 290, 96, COL.amber, 'center', 'italic 900', COL.amber);
  if (touchActive()) drawTouch();
}
// The ability chip: its maker's colour, a ring that fills as it charges, its key below.
function abilityChip(p, x, y, r) {
  const B = BRANDS[p.def.maker], ready = p.ab >= 1, pulse = ready ? 0.5 + 0.5 * Math.sin(R.clock * 7) : 0;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = ready ? 'rgba(20,28,48,0.95)' : 'rgba(6,8,20,0.9)'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(x, y, r - 3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = B.color; ctx.beginPath(); ctx.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(p.ab, 0, 1)); ctx.stroke();
  if (ready) { ctx.globalAlpha = 0.35 + pulse * 0.5; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 4 + pulse * 3, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  label(B.short, x, y + 1, 14, ready ? B.color : '#8a96b8', 'center', '900', ready ? B.color : null);
  const keyName = IN.device === 'pad' ? 'L1' : IN.device === 'touch' ? '' : R.split ? (p.p2 ? ';' : 'C') : 'C';
  if (keyName) label(keyName, x + r - 2, y + r - 4, 12, COL.text, 'center', '800');
}
function drawTouch() {
  const L = touchLayout(), btn = (b, name, on, c) => { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fillStyle = on ? c : 'rgba(6,8,20,0.55)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = c; ctx.stroke(); label(name, b.x, b.y + 1, b.r > 50 ? 22 : 17, on ? '#05060d' : '#f2f6ff', 'center', '800'); };
  btn(L.drift, 'DRIFT', TOUCH.drift, COL.mag); btn(L.boost, 'BOOST', TOUCH.boost, COL.cyan); btn(L.item, 'ITEM', false, COL.amber); btn(L.brake, 'BRAKE', TOUCH.brake, COL.red); const pB = R.player && BRANDS[R.player.def.maker]; if (pB) btn(L.ab, R.player.ab >= 1 ? pB.short : Math.floor(R.player.ab * 100) + '%', R.player.ab >= 1, pB.color); btn(L.oc, 'OC', TOUCH.oc, '#ffb35a');
  panel(L.pause.x, L.pause.y, L.pause.w, L.pause.h); ctx.fillStyle = COL.text; ctx.fillRect(L.pause.x + 21, L.pause.y + 12, 7, 22); ctx.fillRect(L.pause.x + 35, L.pause.y + 12, 7, 22);
  const sx = TOUCH.steerId != null ? TOUCH.x0 : 150, sy = TOUCH.steerId != null ? TOUCH.y0 : H - 130;
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(25,227,255,0.6)'; ctx.beginPath(); ctx.arc(sx, sy, 78, 0, TAU); ctx.stroke(); tri(sx - 100, sy, 12, -1, 'rgba(25,227,255,0.8)'); tri(sx + 100, sy, 12, 1, 'rgba(25,227,255,0.8)');
  ctx.fillStyle = 'rgba(25,227,255,0.75)'; ctx.beginPath(); ctx.arc(sx + TOUCH.steer * 72, sy, 30, 0, TAU); ctx.fill();
}

// ---- Drivers, rarity tiles and cards ---------------------------------------------------------
// A driver's portrait: the helmet from the front, its visor, and the crest that sets it apart.
function heroPortrait(look, x, y, r, ring) {
  const hm = hexCss(look.helmet), vz = hexCss(look.visor), c = look.crest, gold = '#ffc83d';
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (ring) { ctx.strokeStyle = ring; ctx.lineWidth = Math.max(2, r * 0.12); ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, TAU); ctx.stroke(); }
  const triUp = (px, py, w, h, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px - w / 2, py); ctx.lineTo(px + w / 2, py); ctx.lineTo(px, py - h); ctx.closePath(); ctx.fill(); };
  if (c === 'fin') { ctx.fillStyle = vz; ctx.fillRect(-r * 0.09, -r * 1.42, r * 0.18, r * 0.6); }
  else if (c === 'horns') { ctx.fillStyle = gold; for (const sd of [1, -1]) { ctx.beginPath(); ctx.moveTo(sd * r * 0.45, -r * 0.8); ctx.lineTo(sd * r * 0.85, -r * 0.6); ctx.lineTo(sd * r * 1.05, -r * 1.45); ctx.closePath(); ctx.fill(); } }
  else if (c === 'antenna') { ctx.strokeStyle = '#d4dbe6'; ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.beginPath(); ctx.moveTo(r * 0.45, -r * 0.8); ctx.lineTo(r * 0.6, -r * 1.5); ctx.stroke(); ctx.fillStyle = vz; ctx.beginPath(); ctx.arc(r * 0.6, -r * 1.5, r * 0.13, 0, TAU); ctx.fill(); }
  else if (c === 'halo') { ctx.strokeStyle = vz; ctx.lineWidth = Math.max(2, r * 0.1); ctx.beginPath(); ctx.ellipse(0, -r * 1.22, r * 0.7, r * 0.2, 0, 0, TAU); ctx.stroke(); }
  else if (c === 'spikes') for (const o of [-0.45, 0, 0.45]) triUp(o * r, -r * 0.82, r * 0.3, r * 0.55, '#d4dbe6');
  else if (c === 'ears') for (const sd of [1, -1]) triUp(sd * r * 0.55, -r * 0.6, r * 0.6, r * 0.7, hm);
  else if (c === 'crown') { ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.7); for (let q = 0; q <= 4; q++) { ctx.lineTo(-r * 0.8 + q * r * 0.4, -r * 1.4); if (q < 4) ctx.lineTo(-r * 0.6 + q * r * 0.4, -r * 0.95); } ctx.lineTo(r * 0.8, -r * 0.7); ctx.closePath(); ctx.fill(); }
  else if (c === 'plume') { ctx.fillStyle = vz; for (let q = 0; q < 3; q++) { ctx.save(); ctx.translate(r * (0.1 + q * 0.3), -r * (1.05 - q * 0.12)); ctx.rotate(0.5 + q * 0.25); ctx.fillRect(-r * 0.1, -r * 0.3, r * 0.2, r * 0.6); ctx.restore(); } }
  else if (c === 'wings') for (const sd of [1, -1]) { ctx.fillStyle = '#d4dbe6'; ctx.beginPath(); ctx.moveTo(sd * r * 0.7, -r * 0.5); ctx.lineTo(sd * r * 1.55, -r * 1.35); ctx.lineTo(sd * r * 1.1, -r * 0.2); ctx.closePath(); ctx.fill(); ctx.fillStyle = vz; ctx.beginPath(); ctx.moveTo(sd * r * 0.8, -r * 0.7); ctx.lineTo(sd * r * 1.3, -r * 1.5); ctx.lineTo(sd * r * 1.05, -r * 0.6); ctx.closePath(); ctx.fill(); }
  else if (c === 'dish') { ctx.strokeStyle = '#d4dbe6'; ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.lineTo(0, -r * 1.25); ctx.stroke(); ctx.fillStyle = '#d4dbe6'; ctx.beginPath(); ctx.ellipse(0, -r * 1.5, r * 0.55, r * 0.3, -0.35, 0, Math.PI); ctx.fill(); ctx.fillStyle = vz; ctx.beginPath(); ctx.arc(r * 0.12, -r * 1.62, r * 0.1, 0, TAU); ctx.fill(); }
  else if (c === 'mohawk') { ctx.fillStyle = vz; for (let q = 0; q < 5; q++) ctx.fillRect(r * (-0.52 + q * 0.22), -r * (1.5 - Math.abs(q - 2) * 0.12), r * 0.16, r * 0.75); }
  ctx.fillStyle = hm; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = vz; cutPath(-r * 0.82, -r * 0.2, r * 1.64, r * 0.5, r * 0.14); ctx.fill();
  if (c === 'jaw') { ctx.fillStyle = '#d4dbe6'; ctx.fillRect(-r * 0.5, r * 0.42, r, r * 0.42); }
  else if (c === 'tusks') for (const sd of [1, -1]) { ctx.fillStyle = '#e8e0c8'; ctx.beginPath(); ctx.moveTo(sd * r * 0.3, r * 0.5); ctx.lineTo(sd * r * 0.62, r * 0.5); ctx.lineTo(sd * r * 0.72, r * 1.2); ctx.closePath(); ctx.fill(); }
  else if (c === 'goggles') { ctx.fillStyle = '#05060d'; for (const sd of [1, -1]) { ctx.beginPath(); ctx.arc(sd * r * 0.38, r * 0.05, r * 0.3, 0, TAU); ctx.fill(); } ctx.fillStyle = vz; for (const sd of [1, -1]) { ctx.beginPath(); ctx.arc(sd * r * 0.38, r * 0.05, r * 0.2, 0, TAU); ctx.fill(); } }
  ctx.restore();
}
// A driver's painted portrait in a cut-corner frame; the drawn helmet stands in until it loads.
function heroFace(key, look, x, y, sz, ring) { // key: 'hero:<id>' or 'boss:<id>'
  const set = HAS_ART ? (key.slice(0, 4) === 'boss' ? ART.boss : ART.hero) : null, im = set ? artImage(set[key.slice(5)]) : null;
  if (im && im.complete && im.naturalWidth) {
    ctx.save(); cutPath(x, y, sz, sz, sz * 0.14); ctx.clip(); ctx.drawImage(im, x, y, sz, sz); ctx.restore();
    cutPath(x, y, sz, sz, sz * 0.14); ctx.lineWidth = Math.max(2, sz * 0.04); ctx.strokeStyle = ring || 'rgba(255,255,255,0.45)'; ctx.stroke();
  } else heroPortrait(look, x + sz / 2, y + sz * 0.56, sz * 0.3, ring);
}
function modeIcon(k, x, y, col) { // the small mark on each home-screen button
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (k === 0) { ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(10, -12); ctx.lineTo(6, 2); ctx.lineTo(2, 5); ctx.lineTo(2, 9); ctx.lineTo(8, 12); ctx.lineTo(-8, 12); ctx.lineTo(-2, 9); ctx.lineTo(-2, 5); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill(); }
  else if (k === 1) { ctx.fillRect(-12, -13, 3, 26); for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) if ((r + c) % 2 === 0) ctx.fillRect(-8 + c * 7, -12 + r * 7, 7, 7); ctx.lineWidth = 1.5; ctx.strokeRect(-8, -12, 21, 14); }
  else if (k === 2) { ctx.beginPath(); ctx.arc(0, 2, 10, 0, TAU); ctx.stroke(); ctx.fillRect(-2, -14, 4, 5); ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(5, -4); ctx.stroke(); }
  else if (k === 3) { ctx.beginPath(); ctx.arc(0, 3, 9, 0, TAU); ctx.fill(); for (const sd of [1, -1]) { ctx.beginPath(); ctx.moveTo(sd * 5, -3); ctx.lineTo(sd * 10, -2); ctx.lineTo(sd * 13, -13); ctx.closePath(); ctx.fill(); } ctx.fillStyle = '#05060d'; ctx.fillRect(-7, 1, 14, 4); }
  else if (k === 4) { for (let q = 0; q < 8; q++) { ctx.save(); ctx.rotate(q * Math.PI / 4); ctx.fillRect(-2.5, -13, 5, 6); ctx.restore(); } ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#05060d'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, TAU); ctx.fill(); }
  else if (k === 5) { ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(11, -4); ctx.lineTo(9, 12); ctx.lineTo(-9, 12); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, -4, 6, Math.PI, 0); ctx.stroke(); }
  else { for (const q of [[-8, 4], [0, -5], [8, 2]]) { ctx.fillRect(-12, q[0] - 1.5, 24, 3); ctx.fillRect(q[1] - 3, q[0] - 5, 6, 10); } }
  ctx.restore();
}
function kindGlyph(kind, x, y, s, col) { // a small mark for a car or a part on a lottery card
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  if (kind === 'kart') { ctx.beginPath(); ctx.moveTo(-36, 8); ctx.lineTo(-30, -6); ctx.lineTo(-10, -8); ctx.lineTo(0, -22); ctx.lineTo(20, -22); ctx.lineTo(24, -8); ctx.lineTo(38, -2); ctx.lineTo(38, 8); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#05060d'; for (const wx of [-20, 22]) { ctx.beginPath(); ctx.arc(wx, 10, 10, 0, TAU); ctx.fill(); } ctx.fillStyle = col; for (const wx of [-20, 22]) { ctx.beginPath(); ctx.arc(wx, 10, 4.5, 0, TAU); ctx.fill(); } }
  else { for (let q = 0; q < 8; q++) { ctx.save(); ctx.rotate(q * Math.PI / 4); ctx.fillRect(-6, -30, 12, 14); ctx.restore(); } ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill(); ctx.fillStyle = '#05060d'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); }
  ctx.restore();
}
const inUse = (kind, d) => kind === 'kart' ? SAVE.kart === d.id : kind === 'hero' ? SAVE.hero === d.id : equipOf(SAVE.kart)[d.slot] === d.id;
function drawTile(it, f) { // one car, driver or part in a garage grid
  const { x, y, w, h, kind, def: d } = it, R0 = RAR[d.rarity], own = owned(kind, d.id), use = own && inUse(kind, d), cx = x + w / 2;
  cutPath(x, y, w, h, 8); ctx.fillStyle = f ? 'rgba(18,70,110,0.95)' : own ? COL.panel : 'rgba(4,5,12,0.92)'; ctx.fill();
  ctx.lineWidth = f ? 3.5 : 1.6; ctx.strokeStyle = R0.color; if (f) { ctx.shadowColor = R0.color; ctx.shadowBlur = 14; } ctx.stroke(); ctx.shadowBlur = 0;
  ctx.fillStyle = R0.color; ctx.fillRect(x + 8, y + 5, w - 16, 3);
  if (kind === 'hero') { heroFace('hero:' + d.id, d.look, cx - 21, y + 12, 42, R0.color); label(d.name, cx, y + 65, 13, own ? COL.text : '#c2cde6', 'center', '800'); }
  else { label(d.name, cx, y + 28, d.name.length > 10 ? 12 : d.name.length > 7 ? 13 : 15, own ? COL.text : '#c2cde6', 'center', '800'); label(kind === 'part' ? R0.name + '  WT ' + d.weight : R0.name, cx, y + 48, 12, R0.color, 'center', '700'); }
  const sy = y + h - 18;
  if (use) label('IN USE', cx, sy, 13, COL.green, 'center', '800');
  else if (own) label('OWNED', cx, sy, 13, COL.dim, 'center', '700');
  else if (d.duel) label('NIGHTMARE', cx, sy, 12, '#ff8a9c', 'center', '800');
  else if (d.rarity === 'normal' && d.price != null) label(price(d.price) + ' CR', cx, sy, 13, '#ffd98a', 'center', '800');
  else { const n = fragsOf(kind, d.id); bar(x + 12, sy - 12, w - 24, 5, n / R0.need, R0.color); label(n + '/' + R0.need + ' FRAGMENTS', cx, sy + 2, 12, '#c2cde6', 'center', '700'); }
}
function fxPanel(fx, x, y, size, lh) { fxLines(fx).forEach((t, i) => label(t, x, y + i * lh, size, COL.green, 'left', '700')); }

// ---- Screens ------------------------------------------------------------------------------
const heroOf = id => HEROES.find(h => h.id === id) || HEROES[0];
function garageFocus() { const items = garageItems(); return items[clamp(UI.focus.garage || 0, 0, items.length - 1)]; }
function showOpts() { // what the showroom car wears: the garage previews whatever is focused
  let kart = SAVE.kart, look = heroOf(SAVE.hero).look, parts = Object.assign({}, equipOf(SAVE.kart)), paint = paintHex();
  if (scene === 'garage' || (scene === 'shop' && LOT.tab === 0)) { const f = scene === 'garage' ? garageFocus() : shopFocus(); if (f && f.kind === 'kart') { kart = f.def.id; parts = Object.assign({}, equipOf(kart)); } else if (f && f.kind === 'hero') look = f.def.look; else if (f && f.kind === 'part') parts[f.def.slot] = f.def.id; else if (f && f.paintIdx != null) paint = PAINTS[f.paintIdx].hex; }
  return { kart, paint, opts: { look, parts } };
}

function openSetup(mode) { UI.setup.mode = mode; if (mode === 'gp') { UI.focus.setup = 5; sfx('ok'); scene = 'setup'; } else openMaps('menu'); } // one race: pick the map first
function setupBack() { if (UI.setup.mode === 'gp') toMenu(); else { UI.mapsFrom = 'menu'; UI.focus.maps = 1 + UI.setup.track; scene = 'maps'; } }
function cyc(key, d, n) { UI.setup[key] = (UI.setup[key] + d + n) % n; }
function cycOwned(kind, d) { const own = POOL[kind].filter(q => owned(kind, q.id)), key = kind === 'kart' ? 'kart' : 'hero', i = own.findIndex(q => q.id === SAVE[key]); SAVE[key] = own[(i + d + own.length) % own.length].id; storeSave(); }
function cycP2(kind, d) { const own = POOL[kind].filter(q => owned(kind, q.id)), cur = p2Pick()[kind === 'kart' ? 'kartId' : 'heroId'], i = own.findIndex(q => q.id === cur); SAVE[kind === 'kart' ? 'p2kart' : 'p2hero'] = own[(i + d + own.length) % own.length].id; storeSave(); }
function setupLock() { const s = UI.setup; if (!classOpen(s.cls)) return CLASSES[s.cls].name + ' CLASS OPENS AT ' + CLASSES[s.cls].needWins + ' WINS'; if (s.mode === 'gp') return cupOpen(s.cup) ? '' : cupLockText(CUPS[s.cup]); return trackLock(s.track); }
function setupItems() {
  const s = UI.setup, x = 56, w = 500, lock = setupLock(), kd = defOf('kart', SAVE.kart), hd = heroOf(SAVE.hero), wi = WEATHER_ORDER.indexOf(s.weather || 'auto'), wset = d => { s.weather = WEATHER_ORDER[(wi + d + WEATHER_ORDER.length) % WEATHER_ORDER.length]; };
  return [backItem(setupBack),
    { x, y: 126, w, h: 54, label: 'CLASS', value: CLASSES[s.cls].name, locked: !classOpen(s.cls), left: () => cyc('cls', -1, CLASSES.length), right: () => cyc('cls', 1, CLASSES.length) },
    s.mode === 'gp' ? { x, y: 188, w, h: 54, label: 'CUP', value: CUPS[s.cup].name, locked: !cupOpen(s.cup), left: () => cyc('cup', -1, CUPS.length), right: () => cyc('cup', 1, CUPS.length) }
      : { x, y: 188, w, h: 54, label: 'MAP', value: TRACKS[s.track].name, size: 20, locked: !trackOpen(s.track), left: () => cyc('track', -1, TRACKS.length), right: () => cyc('track', 1, TRACKS.length), ok: () => openMaps('setup') },
    { x, y: 250, w, h: 54, label: s.mode === 'versus' ? 'P1 CAR' : 'CAR', value: kd.name, left: () => cycOwned('kart', -1), right: () => cycOwned('kart', 1) },
    { x, y: 312, w, h: 54, label: s.mode === 'versus' ? 'P1 DRIVER' : 'DRIVER', value: hd.name, left: () => cycOwned('hero', -1), right: () => cycOwned('hero', 1) },
    ...(s.mode === 'versus' ? [{ x, y: 374, w, h: 54, label: 'P2 CAR', value: defOf('kart', p2Pick().kartId).name, left: () => cycP2('kart', -1), right: () => cycP2('kart', 1) }, { x, y: 436, w, h: 54, label: 'P2 DRIVER', value: heroOf(p2Pick().heroId).name, left: () => cycP2('hero', -1), right: () => cycP2('hero', 1) }] : []),
    { x, y: 520, w, h: 66, label: lock ? 'LOCKED' : 'START', center: true, size: 32, primary: true, locked: !!lock, ok: () => { if (lock) { sfx('deny'); toast(lock, true); } else { sfx('ok'); startRace(s.mode, s.cls, s.mode === 'gp' ? s.cup : s.track); } } },
    { x: W - 356, y: H - 384, w: 316, h: 52, label: 'WEATHER', value: s.weather && s.weather !== 'auto' ? WEATHERS[s.weather].name : s.mode === 'gp' ? 'AUTO: EACH RACE ROLLS' : 'AUTO: THE MAP\'S OWN', size: s.weather && s.weather !== 'auto' ? 20 : 13, left: () => wset(-1), right: () => wset(1) }];
}

// ---- Map select: every map as a card, with what is on it -----------------------------------
function mapFacts(t) { const d = TRACKS[t], m = miniTrack(t); return { km: (m.L / 1000).toFixed(1) + ' KM', cup: CUPS.find(c => c.tracks.includes(t)), tags: [d.mega ? 'MEGA MAP' : null, (d.splits || []).length ? 'SPLIT ROAD' : null, (d.ramps || []).length ? d.ramps.length + (d.ramps.length > 1 ? ' JUMPS' : ' JUMP') : null, (d.tunnels || []).length ? 'TUNNEL' : null, d.theme.decor === 'jungle' || d.jungleZone ? 'RAINFOREST' : null, d.theme.lava ? 'LAVA' : null, (d.gaps || []).length ? 'GAP JUMPS' : null, d.theme.decor === 'sky' ? 'FLOATING ISLANDS' : null, d.theme.falls ? 'WATERFALLS' : null].filter(Boolean) }; }
function cupLockText(c) { const need = CUPS.find(q => q.id === c.needTop3); return 'OPENS WITH A TOP 3 IN THE ' + (need ? need.name : 'NEON CUP') + ', OR ' + c.needWins + ' WINS'; }
function trackLock(t) { const c = CUPS.find(q => q.tracks.includes(t)); return trackOpen(t) || !c ? '' : cupLockText(c); }
function openMaps(from) { UI.mapsFrom = from; UI.focus.maps = 1 + UI.setup.track; sfx('ok'); scene = 'maps'; }
function mapsBack() { if (UI.mapsFrom === 'setup') scene = 'setup'; else toMenu(); }
function pickMap(t) { const lock = trackLock(t); if (lock) { sfx('deny'); toast(lock, true); return; } UI.setup.track = t; if (UI.setup.mode === 'gp') UI.setup.mode = 'quick'; UI.focus.setup = 5; sfx('ok'); scene = 'setup'; }
function drawMapCard(it, f) {
  const { x, y, w, h, t } = it, d = TRACKS[t], open = trackOpen(t), fa = mapFacts(t), small = w < 200;
  cutPath(x, y, w, h, 10); ctx.fillStyle = f ? 'rgba(18,70,110,0.95)' : open ? COL.panel : 'rgba(4,5,12,0.92)'; ctx.fill();
  ctx.lineWidth = f ? 3.5 : 1.6; ctx.strokeStyle = f ? COL.cyan : d.mega ? COL.amber : 'rgba(120,160,230,0.5)'; if (f) { ctx.shadowColor = COL.cyan; ctx.shadowBlur = 14; } ctx.stroke(); ctx.shadowBlur = 0;
  const ms = Math.min(w - 44, h - 78); ctx.globalAlpha = open ? 1 : 0.3; drawMini(t, x + (w - ms) / 2, y + 12, ms); ctx.globalAlpha = 1;
  label(String(t + 1), x + 14, y + 22, 16, COL.dim, 'left', '800');
  if (d.mega) { cutPath(x + w - 64, y + 10, 54, 22, 5); ctx.fillStyle = COL.amber; ctx.fill(); label('MEGA', x + w - 37, y + 22, 13, '#1a0f00', 'center', '900'); }
  label(d.name, x + w / 2, y + h - 44, d.name.length > 14 ? (small ? 12 : 16) : (small ? 15 : 18), open ? COL.text : '#9aa4c0', 'center', 'italic 900');
  label(open ? fa.km + '   ' + (d.mega ? d.sections + ' SECTIONS' : tune.laps + ' LAPS') : 'LOCKED', x + w / 2, y + h - 20, small ? 12 : 13, open ? hexCss(d.theme.neonR) : COL.red, 'center', '700');
}
function mapItems() {
  const items = [backItem(mapsBack)], cols = TRACKS.length > 10 ? 6 : 5, gap = 14, x0 = 56, w = (W - x0 * 2 - gap * (cols - 1)) / cols, h = 196;
  TRACKS.forEach((d, t) => items.push({ x: x0 + (t % cols) * (w + gap), y: 92 + Math.floor(t / cols) * (h + 12), w, h, t, draw: drawMapCard, ok: () => pickMap(t) }));
  return items;
}

const TABS = ['CARS', 'DRIVERS', 'PARTS', 'UPGRADES', 'PAINT', 'CODE'];
function takeMsg(kind, d) {
  const r = take(kind, d.id), R0 = RAR[d.rarity];
  if (r === 'equip' || r === 'on') { sfx('ok'); if (r === 'on') toast(d.name + ' FITTED'); }
  else if (r === 'off') sfx('back');
  else if (r === 'buy') { sfx('buy'); toast(d.name + ' BOUGHT'); }
  else { sfx('deny'); toast(r === 'poor' ? 'NOT ENOUGH CREDITS' : r === 'heavy' ? 'TOO HEAVY: ' + defOf('kart', SAVE.kart).name + ' CARRIES ' + defOf('kart', SAVE.kart).load : r === 'duel' ? 'BEAT ' + DUELS.find(q => q.id === d.duel).name + ' TO WIN IT' : R0.name + ': ROLL FOR FRAGMENTS IN THE SHOP, OR WATCH THE DAILY DEALS (' + fragsOf(kind, d.id) + '/' + R0.need + ')', true); }
}
function garagePages(tab) { return tab === 0 ? Math.ceil(KARTS.length / 20) : tab === 1 ? Math.ceil(HEROES.length / 20) : tab === 2 ? Math.ceil(Math.max.apply(null, SLOTS.map(sl => PARTS.filter(p => p.slot === sl).length)) / 4) : 1; }
function garageItems() {
  const items = [backItem(toMenu)];
  TABS.forEach((t, i) => items.push({ x: 56 + i * 96, y: 92, w: 90, h: 44, label: t, center: true, size: 15, tab: i, primary: UI.tab === i, ok: () => { UI.tab = i; } }));
  const x = 56, w = 560;
  const pages = garagePages(UI.tab), pg = Math.min(UI.page[UI.tab] || 0, pages - 1); // a tab with more than fits turns its pages
  if (UI.tab === 0) KARTS.slice(pg * 20, pg * 20 + 20).forEach((k, i) => items.push({ x: x + (i % 5) * 116, y: 150 + (i / 5 | 0) * 100, w: 110, h: 94, kind: 'kart', def: k, draw: drawTile, ok: () => takeMsg('kart', k) }));
  else if (UI.tab === 1) HEROES.slice(pg * 20, pg * 20 + 20).forEach((k, i) => items.push({ x: x + (i % 5) * 116, y: 150 + (i / 5 | 0) * 100, w: 110, h: 94, kind: 'hero', def: k, draw: drawTile, ok: () => takeMsg('hero', k) }));
  else if (UI.tab === 2) SLOTS.forEach((sl, c) => PARTS.filter(p => p.slot === sl).slice(pg * 4, pg * 4 + 4).forEach((p, r) => items.push({ x: x + c * 146, y: 178 + r * 94, w: 140, h: 88, kind: 'part', def: p, draw: drawTile, ok: () => takeMsg('part', p) })));
  if (pages > 1) { const turn = d => { UI.page[UI.tab] = (pg + d + pages) % pages; sfx('move'); };
    items.push({ x, y: 560, w: 150, h: 44, label: 'PREV PAGE', center: true, size: 16, pager: true, ok: () => turn(-1) }, { x: x + 160, y: 560, w: 150, h: 44, label: 'NEXT PAGE', center: true, size: 16, pager: true, ok: () => turn(1) }); }
  else if (UI.tab === 3) UPGRADES.forEach((u, i) => {
    const lv = SAVE.up[u.id], max = lv >= UPGRADE_PRICES.length;
    items.push({ x, y: 156 + i * 92, w, h: 78, label: u.name, upId: u.id, pips: lv, note: max ? 'MAX' : price(UPGRADE_PRICES[lv]) + ' CR', noteColor: max ? COL.green : '#ffd98a',
      ok: () => { const r = buyUpgrade(u.id); if (r === 'buy') { sfx('buy'); toast(u.name + ' LEVEL ' + SAVE.up[u.id]); } else { sfx('deny'); toast(r === 'max' ? u.name + ' IS AT ITS LIMIT' : 'NOT ENOUGH CREDITS', true); } } });
  });
  else if (UI.tab === 4) PAINTS.forEach((p, i) => {
    const own = SAVE.paints.includes(i), eq = SAVE.paint === i;
    items.push({ x: x + (i % 2) * 284, y: 152 + (i / 2 | 0) * 58, w: 276, h: 50, label: p.name, size: 18, paintIdx: i, swatch: p.hex == null ? '#5a6078' : hexCss(p.hex), note: eq ? 'ON' : own ? '' : price(p.price) + ' CR', noteColor: eq ? COL.green : '#ffd98a',
      ok: () => { const r = buyPaint(i); if (r === 'buy') { sfx('buy'); toast(p.name + ' PAINT BOUGHT'); } else if (r === 'equip') sfx('ok'); else { sfx('deny'); toast('NOT ENOUGH CREDITS', true); } } });
  });
  else ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'DEL', '0', 'OK'].forEach((d, i) => items.push({ x: x + (i % 3) * 124, y: 268 + (i / 3 | 0) * 70, w: 116, h: 62, label: d, center: true, size: 26, primary: d === 'OK', ok: () => codeKey(d) }));
  return items;
}
function codeKey(d) {
  if (d === 'DEL') { UI.code = UI.code.slice(0, -1); sfx('back'); }
  else if (d === 'OK') { if (tryCode(UI.code)) { UI.codeMsg = 'ALL UNLOCKED: EVERY CAR, DRIVER, PART, PAINT, UPGRADE, CLASS, CUP AND DUEL'; UI.codeOk = true; sfx('unlock'); toast('CODE ACCEPTED'); } else { UI.codeMsg = 'CODE NOT RECOGNISED'; UI.codeOk = false; sfx('deny'); } UI.code = ''; }
  else if (UI.code.length < 4) { UI.code += d; sfx('move'); }
}

function optionItems() {
  const o = SAVE.opts, x = W / 2 - 300, w = 600, pct = v => Math.round(v * 100) + '%', step = (k, d) => { o[k] = clamp(Math.round((o[k] + d) * 10) / 10, 0, 1); storeSave(); applyOpts(); };
  const flip = (k, list, d) => { const i = list.indexOf(o[k]); o[k] = list[(i + d + list.length) % list.length]; storeSave(); applyOpts(); };
  return [backItem(toMenu),
    { x, y: 130, w, h: 58, label: 'MUSIC', value: pct(o.music), left: () => step('music', -0.1), right: () => step('music', 0.1) },
    { x, y: 198, w, h: 58, label: 'SOUND', value: pct(o.sfx), left: () => step('sfx', -0.1), right: () => step('sfx', 0.1) },
    { x, y: 266, w, h: 58, label: 'GRAPHICS', value: gfxSummary(), size: 20, ok: () => { sfx('ok'); UI.focus.graphics = 1; scene = 'graphics'; } },
    { x, y: 334, w, h: 58, label: 'RUMBLE', value: o.rumble ? 'ON' : 'OFF', left: () => { o.rumble = !o.rumble; storeSave(); }, right: () => { o.rumble = !o.rumble; storeSave(); if (o.rumble) rumble(0.6, 200); } },
    { x, y: 402, w, h: 58, label: 'TOUCH PADS', value: o.touch.toUpperCase(), left: () => flip('touch', ['auto', 'on', 'off'], -1), right: () => flip('touch', ['auto', 'on', 'off'], 1) },
    { x, y: 484, w, h: 58, label: UI.erase ? 'PRESS AGAIN TO ERASE EVERYTHING' : 'ERASE PROGRESS', center: true, size: 20, locked: true, ok: () => { if (UI.erase) { const keep = SAVE.opts; SAVE = defaultSave(); SAVE.opts = keep; storeSave(); UI.erase = false; sfx('back'); toast('PROGRESS ERASED'); } else { UI.erase = true; sfx('deny'); } } }];
}

// The graphics screen: a preset, or each option on its own (which makes the set CUSTOM).
const GFX_PRESET_ORDER = ['auto', 'low', 'medium', 'high', 'ultra', 'custom'];
const GFX_OPT = { // each option's steps, and how a step reads
  res: { steps: [0.5, 0.6, 0.67, 0.75, 0.85, 1], show: v => Math.round(v * 100) + '%' },
  bloom: { steps: [false, true], show: v => v ? 'ON' : 'OFF' },
  lamps: { steps: [0, 0.5, 1, 1.67], show: v => v ? Math.round(tune.lamp_lights * v) + ' LIGHTS' : 'OFF' },
  road: { steps: [0.4, 0.7, 1, 1.5], show: v => ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'][[0.4, 0.7, 1, 1.5].indexOf(v)] || 'HIGH' },
  scenery: { steps: [0.5, 0.8, 1, 1.25], show: v => ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'][[0.5, 0.8, 1, 1.25].indexOf(v)] || 'HIGH' },
  dist: { steps: [0.6, 0.8, 1, 1.5], show: v => ['NEAR', 'MEDIUM', 'FAR', 'FARTHEST'][[0.6, 0.8, 1, 1.5].indexOf(v)] || 'FAR' },
  rain: { steps: [false, true], show: v => v ? 'ON' : 'OFF' },
};
function gfxSummary() { const g = SAVE.opts.g; return g.preset === 'auto' ? 'AUTO (NOW ' + Math.round(GS.res * GS.dyn * 100) + '%)' : g.preset.toUpperCase(); }
function gfxSet(g) { SAVE.opts.g = g; storeSave(); applyOpts(); }
function graphicsItems() {
  const g = SAVE.opts.g, v = gfxValues(g), x = W / 2 - 320, w = 640, h = 48, y0 = 104, dy = 54;
  const preset = d => { const i = GFX_PRESET_ORDER.indexOf(g.preset), list = GFX_PRESET_ORDER.filter(p => p !== 'custom' || g.preset === 'custom'); const j = (list.indexOf(GFX_PRESET_ORDER[i]) + d + list.length) % list.length; gfxSet({ preset: list[j], fps: g.fps }); };
  const opt = (k, d) => { const st = GFX_OPT[k].steps, i = Math.max(0, st.indexOf(v[k])), n = Object.assign({ preset: 'custom', fps: g.fps }, v); n[k] = st[(i + d + st.length) % st.length]; gfxSet(n); };
  const row = (k, label, i, note) => ({ x, y: y0 + dy * i, w, h, label, value: GFX_OPT[k].show(v[k]) + (note ? '  ' + note : ''), size: 20, left: () => opt(k, -1), right: () => opt(k, 1) });
  return [backItem(() => { UI.focus.options = 3; scene = 'options'; }),
    { x, y: y0, w, h, label: 'PRESET', value: g.preset === 'auto' ? 'AUTO: KEEPS IT SMOOTH' : g.preset.toUpperCase(), size: 20, left: () => preset(-1), right: () => preset(1) },
    row('res', 'RESOLUTION', 1, g.preset === 'auto' ? '(NOW ' + Math.round(v.res * GS.dyn * 100) + '%)' : null), row('bloom', 'GLOW (BLOOM)', 2), row('lamps', 'LAMP LIGHTS', 3), row('road', 'ROAD DETAIL', 4),
    row('scenery', 'SCENERY', 5), row('dist', 'DRAW DISTANCE', 6), row('rain', 'RAIN AND SPARKS', 7),
    { x, y: y0 + dy * 8, w, h, label: 'FPS COUNTER', value: g.fps ? 'ON' : 'OFF', size: 20, left: () => gfxSet(Object.assign({}, g, { fps: !g.fps })), right: () => gfxSet(Object.assign({}, g, { fps: !g.fps })) }];
}

// The career ladder: every event in order, each opening when the one before is won.
function careerItems() {
  const items = [backItem(toMenu)], L = careerList();
  L.forEach((q, i) => items.push({ x: 56, y: 92 + i * 44, w: 600, h: 40, cq: q, ok: () => { if (careerOpen(q.ti, q.ei)) { sfx('ok'); startCareer(q.ti, q.ei); } else { sfx('deny'); toast('WIN THE EVENT BEFORE IT FIRST', true); } },
    draw(it, f) {
      const open = careerOpen(q.ti, q.ei), done = !!SAVE.career.done[q.key], ev = q.ev, T0 = TRACKS[ev.track];
      cutPath(it.x, it.y, it.w, it.h, 8); ctx.fillStyle = f ? 'rgba(18,70,110,0.95)' : COL.panel; ctx.fill(); ctx.lineWidth = f ? 2.5 : 1.2; ctx.strokeStyle = f ? COL.cyan : done ? 'rgba(125,255,90,0.6)' : 'rgba(120,160,230,0.45)'; ctx.stroke();
      label(q.ei === 0 ? q.t.name : '', it.x + 14, it.y + 21, 13, COL.amber, 'left', '900'); label(String(i + 1), it.x + 118, it.y + 21, 18, open ? COL.text : '#7c8bb0', 'right', 'italic 900');
      label(T0.name, it.x + 132, it.y + 21, 17, open ? COL.text : '#7c8bb0', 'left', '800'); label(ev.type === 'ta' ? 'TIME ATTACK' : ev.type === 'rival' ? 'RIVAL: ' + ev.rivals.map(id => RIVALS[id].name).join(' ') : ev.type === 'boss' ? 'THE FINAL' : 'RACE', it.x + 340, it.y + 21, 14, ev.type === 'boss' ? '#ffd24a' : ev.type === 'rival' ? RIVALS[ev.rivals[0]].color : COL.dim, 'left', '800');
      label(done ? 'WON' : open ? 'OPEN' : 'LOCKED', it.x + it.w - 14, it.y + 21, 14, done ? COL.green : open ? '#ffd98a' : '#7c8bb0', 'right', '800');
    } }));
  return items;
}
function drawCareerSide(q) { // the event in focus: its map, its goal, its rival and the score between you
  const px = 690, pw = W - px - 40, ev = q.ev; panel(px, 92, pw, 560);
  label(q.t.name + '  ' + CLASSES[q.t.cls].name, px + 24, 122, 16, COL.amber, 'left', '900'); label(TRACKS[ev.track].name, px + 24, 156, 30, COL.text, 'left', 'italic 900');
  drawMini(ev.track, px + pw - 150, 104, 120); label(careerGoal(ev), px + 24, 198, 18, COL.cyan, 'left', '800');
  label('REWARD  ' + Math.round(ev.reward * tune.payout_scale) + ' CR' + (SAVE.career.done[q.key] ? '  (WON)' : ''), px + 24, 228, 16, '#ffd98a', 'left', '800');
  const rv = ev.rivals ? RIVALS[ev.rivals[ev.rivals.length - 1]] : null;
  if (rv) { const rec = SAVE.career.rec[rv.id] || [0, 0], hd = HEROES.find(h => h.id === rv.heroId) || HEROES[0];
    heroFace('hero:' + hd.id, hd.look, px + 24, 262, 84, rv.color); label(rv.name, px + 124, 282, 26, rv.color, 'left', 'italic 900', rv.color); label(defOf('kart', rv.car).name, px + 124, 312, 15, COL.dim, 'left', '800');
    label('YOU ' + rec[0] + '  :  ' + rec[1] + ' ' + rv.name, px + 124, 338, 18, COL.text, 'left', '800'); wrapText('"' + rivalLine(rv) + '"', px + 24, 382, pw - 48, 18, '#e8d8ff', 24); }
  else wrapText(ev.type === 'ta' ? 'No rivals: three Nitro Cells and the clock. Set one lap under the target.' : 'Seven bots and items. Finish high enough.', px + 24, 290, pw - 48, 17, COL.dim, 22);
  const t = q.t, pr = t.prize, won = t.events.every((e, i) => SAVE.career.done[q.ti + '.' + i]);
  label('TIER PRIZE: ' + (pr.id ? defOf(pr.kind, pr.id).name + ' (DRIVER)' : 'A ' + pr.rarity.toUpperCase() + ' ' + (pr.kind === 'kart' ? 'CAR' : 'DRIVER')) + (won ? '  WON' : ''), px + 24, 618, 15, won ? COL.green : COL.text, 'left', '800');
}

// The shop: daily deals bought outright, and the three lotteries.
const LOT = { kind: 'kart', reveal: null, tab: 0 };
const LOT_KINDS = ['kart', 'hero', 'part'], SHOP_TABS = ['DAILY DEALS', 'CAR ROLLS', 'DRIVER ROLLS', 'PART ROLLS'], KIND_NAME = { kart: 'CAR', hero: 'DRIVER', part: 'PART' };
function doRoll(n) {
  const res = roll(LOT.kind, n); if (!res) { sfx('deny'); toast('NOT ENOUGH CREDITS: ' + rollCost(n) + ' NEEDED', true); return; }
  LOT.reveal = { res, t: 0 }; sfx(res.some(r => RAR[r.rarity].rank >= 2) ? 'unlock' : 'cube');
}
function dealDraw(it, f) { // one of the day's six deals
  const d = it.def, R0 = RAR[d.rarity], own = owned(it.kind, d.id), x = it.x, y = it.y, w = it.w, h = it.h;
  cutPath(x, y, w, h, 12); ctx.fillStyle = f ? 'rgba(18,70,110,0.96)' : COL.panel; ctx.fill(); ctx.lineWidth = f ? 3.5 : 1.8; ctx.strokeStyle = R0.color; if (f) { ctx.shadowColor = R0.color; ctx.shadowBlur = 16; } ctx.stroke(); ctx.shadowBlur = 0;
  ctx.fillStyle = R0.color; ctx.globalAlpha = 0.13; ctx.fillRect(x + 3, y + 3, w - 6, 100); ctx.globalAlpha = 1;
  label(KIND_NAME[it.kind] + (it.kind === 'part' ? '  ' + d.slot.toUpperCase() : ''), x + 16, y + 20, 13, COL.dim, 'left', '800'); label(R0.name, x + w - 16, y + 20, 13, R0.color, 'right', '800');
  if (it.kind === 'hero') heroFace('hero:' + d.id, d.look, x + 16, y + 34, 62, R0.color); else kindGlyph(it.kind, x + 47, y + 66, 38, R0.color);
  label(d.name, x + 92, y + 64, d.name.length > 12 ? 15 : d.name.length > 9 ? 17 : 20, COL.text, 'left', '800');
  label(it.kind === 'kart' ? 'SPD ' + d.speed + '   ACC ' + d.accel + '   HND ' + d.handling + '   LOAD ' + d.load : fxLines(d.fx)[0] + (it.kind === 'part' ? '   WT ' + d.weight : ''), x + 16, y + 118, 13, COL.green, 'left', '700');
  wrapText(d.blurb, x + 16, y + 140, w - 32, 12, '#c2cde6', 16);
  cutPath(x + 12, y + h - 42, w - 24, 32, 8); ctx.fillStyle = own ? 'rgba(120,130,160,0.25)' : 'rgba(255,176,32,0.22)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = own ? 'rgba(160,170,200,0.6)' : COL.amber; ctx.stroke();
  label(own ? 'OWNED' : 'BUY   ' + price(it.price) + ' CR', x + w / 2, y + h - 25, 16, own ? COL.dim : '#ffd98a', 'center', '800');
}
function shopItems() {
  const items = [backItem(toMenu)];
  SHOP_TABS.forEach((t, i) => items.push({ x: 56 + i * 160, y: 92, w: 152, h: 46, label: t, center: true, size: 16, primary: LOT.tab === i, shopTab: i, ok: () => { LOT.tab = i; if (i) LOT.kind = LOT_KINDS[i - 1]; } }));
  if (LOT.tab === 0) dailyStock().items.forEach((it, i) => { const d = defOf(it.kind, it.id); items.push({ x: 56 + (i % 3) * 262, y: 154 + (i / 3 | 0) * 216, w: 250, h: 206, kind: it.kind, def: d, price: it.price, draw: dealDraw,
    ok: () => { const r = buyDaily(i); if (r === 'buy') { sfx('buy'); toast(d.name + ' BOUGHT'); } else { sfx('deny'); toast(r === 'owned' ? 'YOU ALREADY OWN ' + d.name : 'NOT ENOUGH CREDITS: ' + price(it.price) + ' NEEDED', true); } } }); });
  else {
    items.push({ x: 56, y: H - 130, w: 250, h: 68, label: 'ROLL x1', size: 24, note: rollCost(1) + ' CR', noteColor: '#ffd98a', noteSize: 19, primary: true, ok: () => doRoll(1) });
    items.push({ x: 320, y: H - 130, w: 250, h: 68, label: 'ROLL x10', size: 24, note: rollCost(10) + ' CR', noteColor: '#ffd98a', noteSize: 19, primary: true, ok: () => doRoll(10) });
  }
  return items;
}
function shopFocus() { const items = shopItems(); return items[clamp(UI.focus.shop || 0, 0, items.length - 1)]; }
function drawCard(r, x, y, w, h, t) { // one roll's result, flipping in
  const R0 = RAR[r.rarity], sc = clamp(t / 0.22, 0, 1); if (sc <= 0) return;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(0.2 + 0.8 * sc, 1); ctx.translate(-w / 2, -h / 2);
  cutPath(0, 0, w, h, 12); ctx.fillStyle = 'rgba(6,8,20,0.97)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = R0.color; if (R0.rank >= 2) { ctx.shadowColor = R0.color; ctx.shadowBlur = 26; } ctx.stroke(); ctx.shadowBlur = 0;
  ctx.fillStyle = R0.color; ctx.globalAlpha = 0.16; ctx.fillRect(4, 4, w - 8, h * 0.5); ctx.globalAlpha = 1;
  const big = w > 220, gy = h * 0.33;
  label(R0.name, w / 2, big ? 34 : 22, big ? 24 : 14, R0.color, 'center', '800');
  if (r.kind === 'hero') { const fs2 = big ? 136 : 64; heroFace('hero:' + r.def.id, r.def.look, w / 2 - fs2 / 2, gy - fs2 / 2 + (big ? 20 : 10), fs2, R0.color); } else kindGlyph(r.kind, w / 2, gy + (big ? 8 : 2), big ? 110 : 52, R0.color);
  label(r.def.name, w / 2, h * (big ? 0.62 : 0.64), big ? 32 : (r.def.name.length > 10 ? 13 : 16), COL.text, 'center', '800');
  if (r.unlocked) label('UNLOCKED', w / 2, h * 0.78, big ? 28 : 16, COL.green, 'center', '900', COL.green);
  else if (r.dupe) { label('ALREADY OWNED', w / 2, h * 0.75, big ? 18 : 12, COL.dim, 'center', '700'); label('+' + r.dupe + ' CR', w / 2, h * 0.87, big ? 26 : 16, '#ffd98a', 'center', '800'); }
  else { label('+' + r.got + ' FRAGMENTS', w / 2, h * 0.75, big ? 22 : 13, COL.text, 'center', '800'); bar(16, h * 0.84, w - 32, big ? 10 : 6, r.have / r.need, R0.color); label(r.have + '/' + r.need, w / 2, h * 0.93, big ? 18 : 12, '#c2cde6', 'center', '700'); }
  ctx.restore();
}

const MODES = [
  ['GRAND PRIX', 'Three races for points against seven bots. Finish on the podium for a trophy and a bonus.', () => openSetup('gp')],
  ['CAREER', 'Thirteen events across all eleven maps: races, time attacks, three rivals who keep score, and a final.', () => openCareer()],
  ['QUICK RACE', 'Pick any open map from the map select and race it once, with items and all seven bots.', () => openSetup('quick')],
  ['2 PLAYERS', 'Split screen: two of you on one screen, keyboard halves or two controllers, against six bots.', () => openSetup('versus')],
  ['TIME TRIAL', 'Pick a map. No rivals: three Nitro Cells, the clock, and the ghost of your best lap.', () => openSetup('tt')],
  ['NIGHTMARE', 'One-on-one duels with the Nightmare drivers. Beat one and its legendary car is yours.', () => { UI.focus.nightmare = 1; sfx('ok'); scene = 'nightmare'; }],
  ['GARAGE', 'Your cars, drivers and parts. Upgrades, paint and codes are in here too.', () => { UI.focus.garage = 1; UI.tab = 0; sfx('ok'); scene = 'garage'; }],
  ['SHOP', 'Daily deals you can buy outright, and rolls for car, driver and part fragments.', () => openShop(0)],
  ['OPTIONS', 'Sound, graphics, rumble and touch pads.', () => { UI.focus.options = 1; UI.erase = false; sfx('ok'); scene = 'options'; }],
];
function openShop(tab) { LOT.tab = tab; if (tab) LOT.kind = LOT_KINDS[tab - 1]; UI.focus.shop = 5; sfx('ok'); scene = 'shop'; }
function dealsStrip(it, f) { // the home screen's window onto today's deals
  const x = it.x, y = it.y, w = it.w, h = it.h, n = w > 700 ? 4 : 3, cw = (w - 36 - (n - 1) * 10) / n;
  cutPath(x, y, w, h, 12); ctx.fillStyle = f ? 'rgba(70,46,6,0.95)' : COL.panel; ctx.fill(); ctx.lineWidth = f ? 3 : 1.5; ctx.strokeStyle = f ? COL.amber : 'rgba(255,176,32,0.55)'; ctx.stroke();
  label('TODAY IN THE SHOP', x + 18, y + 20, 15, COL.amber, 'left', '800'); label('NEW STOCK IN ' + dailyClock(), x + w - 18, y + 20, 14, COL.dim, 'right', '700');
  dailyStock().items.slice(0, n).forEach((q, i) => { const d = defOf(q.kind, q.id), cx = x + 18 + i * (cw + 10), R0 = RAR[d.rarity];
    cutPath(cx, y + 36, cw, 50, 6); ctx.fillStyle = 'rgba(4,5,12,0.9)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = R0.color; ctx.stroke();
    label(d.name, cx + 10, y + 52, d.name.length > 12 ? 12 : 14, COL.text, 'left', '800'); label(owned(q.kind, q.id) ? 'OWNED' : price(q.price) + ' CR', cx + 10, y + 72, 13, '#ffd98a', 'left', '700'); label(KIND_NAME[q.kind], cx + cw - 8, y + 72, 12, R0.color, 'right', '700'); });
}
function menuItems() {
  const icons = { 'GRAND PRIX': 0, 'QUICK RACE': 1, '2 PLAYERS': 1, 'TIME TRIAL': 2, CAREER: 0, NIGHTMARE: 3, GARAGE: 4, SHOP: 5, OPTIONS: 6 }, step = MODES.length > 7 ? 54 : 62;
  const items = MODES.map((m, i) => ({ x: 56, y: 116 + i * step, w: 350, h: step - 7, label: m[0], size: 22, icon: icons[m[0]] != null ? icons[m[0]] : 6, ok: m[2] }));
  items.push({ x: 430, y: H - 134, w: W - 430 - 56, h: 98, deals: true, draw: dealsStrip, ok: () => openShop(0) });
  return items;
}
function nightmareItems() {
  const items = [backItem(toMenu)];
  DUELS.forEach((d, i) => items.push({ x: 56, y: 92 + i * 84, w: 600, h: 78, duel: d, ok: () => { if (duelOpen(d)) { sfx('ok'); startDuel(i); } else { sfx('deny'); toast('LOCKED: ' + d.blurb.toUpperCase(), true); } },
    draw(it, f) {
      const open = duelOpen(d), won = !!SAVE.duels[d.id], car = defOf('kart', d.car);
      cutPath(it.x, it.y, it.w, it.h, 12); ctx.fillStyle = f ? 'rgba(90,10,24,0.95)' : COL.panel; ctx.fill(); ctx.lineWidth = f ? 3.5 : 1.6; ctx.strokeStyle = open ? '#ff2b4d' : 'rgba(140,150,180,0.5)'; ctx.stroke();
      heroFace('boss:' + d.id, d.look, it.x + 9, it.y + 8, 62, '#ff2b4d');
      label(d.name, it.x + 84, it.y + 22, 22, open ? '#ff5a72' : '#aab4cc', 'left', 'italic 900', open ? '#ff0030' : null);
      label(TRACKS[d.track].name + '   ' + CLASSES[d.cls].name + ' CLASS   ' + (TRACKS[d.track].mega ? TRACKS[d.track].sections + ' SECTIONS' : tune.laps + ' LAPS'), it.x + 84, it.y + 46, 14, COL.text, 'left', '700');
      label('PRIZE: ' + car.name, it.x + 84, it.y + 66, 14, RAR.legendary.color, 'left', '800');
      label(won ? 'DEFEATED' : open ? 'CHALLENGE' : 'LOCKED', it.x + it.w - 18, it.y + 22, 16, won ? COL.green : open ? '#ffd98a' : '#aab4cc', 'right', '800');
    } }));
  return items;
}

const SCREENS = {
  figures: {
    update(dt) { state.t += dt; },
    draw() { GFX.drawFigures(); label('FIGURES: EVERY CAR AND HAZARD', W / 2, 30, 24, COL.text, 'center', '800'); GFX.figLabels.forEach(l => { label(l.name, l.x * W, l.y * H, 15, '#ffffff', 'center', '800'); }); },
  },
  title: { // the key art, the logo, how to play
    update() { if (IN.ok || UI.tap) { UI.tap = null; sfx('ok'); UI.focus.menu = 0; scene = 'menu'; } },
    draw() {
      const im = HAS_ART ? artImage(ART.keyart) : null;
      if (im && im.complete && im.naturalWidth) { const k = Math.max(W / im.width, H / im.height) * (1.05 + Math.sin(UI.t * 0.2) * 0.02); ctx.drawImage(im, W / 2 - im.width * k / 2 + Math.sin(UI.t * 0.13) * 8, H / 2 - im.height * k / 2, im.width * k, im.height * k); } else clear('#05060d');
      let gr = ctx.createLinearGradient(0, 0, 0, 330); gr.addColorStop(0, 'rgba(3,4,12,0.88)'); gr.addColorStop(1, 'rgba(3,4,12,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 330);
      gr = ctx.createLinearGradient(0, H - 300, 0, H); gr.addColorStop(0, 'rgba(3,4,12,0)'); gr.addColorStop(1, 'rgba(3,4,12,0.94)'); ctx.fillStyle = gr; ctx.fillRect(0, H - 300, W, 300);
      logo(W / 2, 118, Math.min(0.9, W / 1200));
      label('NEON KART RACING IN A CITY THAT NEVER DRIES', W / 2, 266, 20, '#d8e6ff', 'center', '700');
      if (Math.floor(UI.t * 2) % 2 === 0) label('PRESS ENTER,  TAP,  OR PRESS CROSS', W / 2, H - 196, 30, COL.amber, 'center', 'italic 900', COL.amber);
      panel(W / 2 - 470, H - 160, 940, 118);
      label('KEYBOARD', W / 2 - 440, H - 134, 16, COL.cyan, 'left', '800'); label('ARROWS OR WASD: DRIVE    SPACE: DRIFT    SHIFT OR X: BOOST    E: ITEM    Q: LOOK BACK    R: RESET', W / 2 - 300, H - 134, 15, COL.text, 'left', '600');
      label('DUALSENSE', W / 2 - 440, H - 102, 16, COL.mag, 'left', '800'); label('STICK: STEER    R2: GO    L2: BRAKE    R1 OR CROSS: DRIFT    CIRCLE: BOOST    SQUARE: ITEM', W / 2 - 300, H - 102, 15, COL.text, 'left', '600');
      label('PHONE', W / 2 - 440, H - 70, 16, COL.amber, 'left', '800'); label('AUTO THROTTLE    LEFT THUMB: STEER    RIGHT THUMB: DRIFT, BOOST, ITEM, BRAKE', W / 2 - 300, H - 70, 15, COL.text, 'left', '600');
      label('ESC OR OPTIONS: PAUSE      M: MUTE', W / 2, H - 22, 15, COL.dim, 'center', '600');
    },
  },
  menu: { // home: your car on the garage floor, your driver, the modes, today's deals
    update() { menuUpdate('menu', menuItems(), () => { scene = 'title'; }); },
    draw() {
      const so = showOpts(), kd = defOf('kart', SAVE.kart), hd = heroOf(SAVE.hero), items = menuItems(), f = clamp(UI.focus.menu || 0, 0, items.length - 1);
      GFX.drawShow(so.kart, so.paint, UI.t, -0.7, so.opts);
      const gr = ctx.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, 'rgba(3,4,12,0.92)'); gr.addColorStop(1, 'rgba(3,4,12,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 120);
      logo(176, 42, 0.3);
      heroFace('hero:' + hd.id, hd.look, 372, 16, 72, RAR[hd.rarity].color); label(hd.name, 456, 36, 26, RAR[hd.rarity].color, 'left', 'italic 900'); label(RAR[hd.rarity].name + ' DRIVER', 456, 62, 13, COL.dim, 'left', '700'); label(fxLines(hd.fx)[0], 456, 82, 13, COL.green, 'left', '700');
      wallet(W - 40, 26); menuDraw('menu', items);
      const px = W - 372; panel(px, 124, 316, 138);
      label(f < MODES.length ? MODES[f][0] : 'DAILY DEALS', px + 20, 154, 24, COL.cyan, 'left', 'italic 900'); wrapText(f < MODES.length ? MODES[f][1] : 'Six things for sale outright, new every day. Nothing above epic.', px + 20, 188, 276, 15, COL.text, 20);
      panel(px, 274, 316, 152); label('TROPHY CASE', px + 20, 296, 14, COL.dim, 'left', '800');
      CLASSES.forEach((cl, j) => label(cl.name, px + 166 + j * 52, 296, 12, COL.dim, 'center', '700'));
      CUPS.forEach((c, i) => { const y = 322 + i * 24; label(c.name, px + 20, y, 15, cupOpen(i) ? COL.text : '#8791ad', 'left', '800'); CLASSES.forEach((cl, j) => { const x = px + 166 + j * 52, r = SAVE.trophies[c.id + ':' + cl.id]; if (r) trophy(x, y - 1, 0.15, r); else { ctx.strokeStyle = 'rgba(160,180,220,0.4)'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 7, y - 10, 14, 19); } }); });
      panel(px, 438, 316, 44); const cnt = kind => SAVE[OWN[kind]].length + '/' + POOL[kind].length;
      label('CARS ' + cnt('kart'), px + 18, 461, 14, COL.text, 'left', '800'); label('DRIVERS ' + cnt('hero'), px + 158, 461, 14, COL.text, 'center', '800'); label('PARTS ' + cnt('part'), px + 298, 461, 14, COL.text, 'right', '800');
      panel(430, H - 198, 300, 52, RAR[kd.rarity].color); label(kd.name, 448, H - 171, 24, RAR[kd.rarity].color, 'left', 'italic 900'); label('LOAD ' + loadOf(kd.id) + '/' + kd.load, 714, H - 171, 14, COL.dim, 'right', '700');
      hintLine(); drawToast();
    },
  },
  maps: {
    update() { menuUpdate('maps', mapItems(), mapsBack); },
    draw() {
      const items = mapItems(), f = clamp(UI.focus.maps == null ? 1 : UI.focus.maps, 0, items.length - 1), s = UI.setup, t = f > 0 ? items[f].t : s.track, d = TRACKS[t], fa = mapFacts(t), so = showOpts(), key = d.id + ':' + s.cls, lock = trackLock(t);
      GFX.drawShow(so.kart, so.paint, UI.t, -2.3, so.opts); ctx.fillStyle = 'rgba(3,4,12,0.78)'; ctx.fillRect(0, 0, W, H);
      heading('MAP SELECT'); label(s.mode === 'tt' ? 'TIME TRIAL' : s.mode === 'versus' ? '2 PLAYERS' : 'QUICK RACE', 470, 52, 18, COL.cyan, 'left', '800'); wallet(W - 40, 30);
      menuDraw('maps', items);
      panel(56, 508, W - 112, 160, d.mega ? COL.amber : null);
      label(d.name, 80, 540, 30, COL.text, 'left', 'italic 900', hexCss(d.theme.neonR)); label((fa.cup ? fa.cup.name + '     ' : '') + fa.km + '     ' + (d.mega ? d.sections + ' SECTIONS, ONE WAY' : tune.laps + ' LAPS'), 80, 572, 15, COL.amber, 'left', '800');
      wrapText(d.tag, 80, 598, Math.min(620, W * 0.5), 16, COL.text, 21);
      label(d.mega && d.sectionNames ? d.sectionNames.join('  >  ') : fa.tags.join('   |   '), 80, 650, 14, COL.cyan, 'left', '800'); if (d.mega && d.sectionNames) label(fa.tags.join('   |   '), 80 + Math.min(620, W * 0.5) + 30, 650, 13, COL.dim, 'left', '700');
      const rx = W - 80; label(CLASSES[s.cls].name + ' CLASS', rx, 540, 15, COL.dim, 'right', '800');
      label('BEST RACE  ' + fmtTime(SAVE.bestRace[key]), rx, 568, 18, COL.text, 'right', '700'); label((d.mega ? 'BEST RUN  ' : 'BEST LAP  ') + fmtTime(SAVE.bestLap[key]), rx, 596, 18, COL.text, 'right', '700');
      if (lock) label(lock, rx, 626, 14, '#ffc2cc', 'right', '700');
      hintLine(); drawToast();
    },
  },
  setup: {
    update() { menuUpdate('setup', setupItems(), setupBack); },
    draw() {
      const s = UI.setup, kd = defOf('kart', SAVE.kart), hd = heroOf(SAVE.hero), so = showOpts();
      GFX.drawShow(so.kart, so.paint, UI.t, -2.3, so.opts); heading(s.mode === 'gp' ? 'GRAND PRIX' : s.mode === 'tt' ? 'TIME TRIAL' : s.mode === 'versus' ? '2 PLAYERS' : 'QUICK RACE'); wallet(W - 40, 30);
      menuDraw('setup', setupItems());
      if (s.mode === 'versus') { // the rows below DRIVER are player 2's; the controls go under START instead of the stats
        label('P1: WASD   SPACE DRIFT   LEFT SHIFT BOOST   E ITEM', 306, 612, 15, COL.cyan, 'center', '700'); label('P2: ARROWS   RIGHT CTRL DRIFT   RIGHT SHIFT BOOST   ENTER ITEM', 306, 636, 15, '#ff7ae0', 'center', '700'); label('TWO CONTROLLERS: ONE EACH.  ONE CONTROLLER: PLAYER 2', 306, 660, 13, COL.dim, 'center', '700');
      } else {
      panel(56, 376, 500, 132); statBars(kd, 76, 398, 250); label('LOAD ' + loadOf(kd.id) + '/' + kd.load, 76, 494, 14, COL.dim, 'left', '700');
      heroFace('hero:' + hd.id, hd.look, 350, 386, 38, RAR[hd.rarity].color); label(hd.name, 398, 404, 17, RAR[hd.rarity].color, 'left', '800'); fxPanel(hd.fx, 352, 436, 13, 19);
      }
      const lock = setupLock(); if (lock) label(lock, 306, 606, 16, '#ffc2cc', 'center', '700');
      const px = W - 356; panel(px, H - 318, 316, 264);
      if (s.mode === 'gp') { label(CUPS[s.cup].name, px + 22, H - 288, 24, COL.amber, 'left', 'italic 900'); CUPS[s.cup].tracks.forEach((t, i) => { label((i + 1) + '  ' + TRACKS[t].name, px + 22, H - 244 + i * 34, 19, COL.text, 'left', '700'); }); wrapText(CUPS[s.cup].blurb, px + 22, H - 132, 272, 17, COL.dim, 22); const tr = SAVE.trophies[CUPS[s.cup].id + ':' + CLASSES[s.cls].id]; if (tr) trophy(px + 262, H - 110, 0.36, tr); }
      else { const key = TRACKS[s.track].id + ':' + s.cls; drawMini(s.track, px + 78, H - 306, 160); label(s.mode === 'tt' ? (TRACKS[s.track].mega ? 'BEST RUN  ' : 'BEST LAP  ') + fmtTime(SAVE.bestLap[key]) : 'BEST RACE  ' + fmtTime(SAVE.bestRace[key]), px + 158, H - 122, 18, COL.text, 'center', '700'); wrapText(TRACKS[s.track].tag, px + 22, H - 94, 272, 16, COL.dim, 20); }
      hintLine(); drawToast();
    },
  },
  garage: {
    update() {
      const first = TABS.length + 1;
      if (IN.tabL) { UI.tab = (UI.tab + TABS.length - 1) % TABS.length; UI.focus.garage = first; sfx('move'); } else if (IN.tabR) { UI.tab = (UI.tab + 1) % TABS.length; UI.focus.garage = first; sfx('move'); }
      if (UI.tab === 5 && IN.digit != null) codeKey(String(IN.digit));
      const before = UI.tab; menuUpdate('garage', garageItems(), toMenu);
      if (scene !== 'garage') return;
      const f = garageFocus(); if (f && f.tab != null && f.tab !== UI.tab && before === UI.tab) UI.tab = f.tab; // tabs open as the focus crosses them
    },
    draw() {
      const so = showOpts(), items = garageItems(), f = garageFocus(), kd = defOf('kart', so.kart);
      GFX.drawShow(so.kart, so.paint, UI.t, -3.0, so.opts); heading('GARAGE'); wallet(W - 40, 30); menuDraw('garage', items);
      if (UI.tab === 2) SLOTS.forEach((sl, c) => label(sl.toUpperCase(), 56 + c * 146 + 70, 160, 15, COL.dim, 'center', '800'));
      { const pages = garagePages(UI.tab); if (pages > 1) { const pg = Math.min(UI.page[UI.tab] || 0, pages - 1), all = UI.tab === 0 ? KARTS : UI.tab === 1 ? HEROES : PARTS, kind = UI.tab === 0 ? 'kart' : UI.tab === 1 ? 'hero' : 'part'; label('PAGE ' + (pg + 1) + ' OF ' + pages, 392, 583, 17, COL.text, 'left', '800'); label(all.filter(d => owned(kind, d.id)).length + ' OF ' + all.length + ' OWNED', 392, 603, 13, COL.dim, 'left', '700'); } }
      const px = W - 396, py = H - 262; panel(px, f && (f.kind === 'hero' || f.kind === 'part') || UI.tab === 3 || UI.tab === 5 ? py : py - 52, 356, f && (f.kind === 'hero' || f.kind === 'part') || UI.tab === 3 || UI.tab === 5 ? 208 : 260);
      if (f && f.kind === 'hero') { const d = f.def; heroFace('hero:' + d.id, d.look, px + 16, py + 12, 66, RAR[d.rarity].color); label(d.name, px + 96, py + 34, 26, RAR[d.rarity].color, 'left', 'italic 900'); label(RAR[d.rarity].name + ' DRIVER', px + 96, py + 60, 14, COL.dim, 'left', '700'); wrapText(d.blurb, px + 22, py + 92, 312, 16, COL.text, 20); fxPanel(d.fx, px + 22, py + 138, 15, 21); }
      else if (f && f.kind === 'part') { const d = f.def, cur = defOf('kart', SAVE.kart); label(d.name, px + 22, py + 30, 24, RAR[d.rarity].color, 'left', 'italic 900'); label(RAR[d.rarity].name + '  ' + d.slot.toUpperCase() + '  WEIGHT ' + d.weight, px + 22, py + 56, 14, COL.dim, 'left', '700'); wrapText(d.blurb, px + 22, py + 84, 312, 16, COL.text, 20); fxPanel(d.fx, px + 22, py + 116, 15, 21); label(cur.name + ' LOAD ' + loadOf(cur.id) + '/' + cur.load, px + 22, py + 188, 15, loadOf(cur.id) >= cur.load ? '#ffc2cc' : COL.text, 'left', '800'); }
      else if (UI.tab === 3 && f && f.upId) { const u = UPGRADES.find(q => q.id === f.upId); label(u.name, px + 22, py + 34, 26, COL.cyan, 'left', 'italic 900'); wrapText(u.blurb + ' Five levels. Upgrades fit every car you own.', px + 22, py + 74, 312, 18, COL.text, 24); label('LEVEL ' + SAVE.up[u.id] + ' OF 5', px + 22, py + 176, 18, COL.dim, 'left', '700'); }
      else if (UI.tab === 5) { label('UNLOCK CODES', px + 22, py + 34, 26, COL.cyan, 'left', 'italic 900'); wrapText('Type a four-digit code on the pad, or with the number keys, then OK.', px + 22, py + 74, 312, 18, COL.text, 24); }
      else { label(kd.name, px + 22, py + 30, 26, RAR[kd.rarity].color, 'left', 'italic 900'); label(RAR[kd.rarity].name + ' CAR   CARRIES ' + kd.load, px + 22, py + 56, 14, COL.dim, 'left', '700'); wrapText(kd.blurb, px + 22, py + 82, 312, 15, COL.text, 19); statBars(kd, px + 22, py + 126, 312); const KB = BRANDS[kd.maker]; label(KB.name + '  ' + KB.abName, px + 22, py - 30, 17, KB.color, 'left', 'italic 900'); label(KB.blurb, px + 22, py - 8, 14, '#d8e6ff', 'left', '700'); }
      if (UI.tab === 5) {
        panel(56, 156, 364, 96, UI.codeOk ? COL.green : COL.amber);
        for (let i = 0; i < 4; i++) { ctx.strokeStyle = 'rgba(200,220,255,0.7)'; ctx.lineWidth = 2; ctx.strokeRect(84 + i * 60, 172, 48, 56); if (UI.code[i]) label(UI.code[i], 108 + i * 60, 201, 40, COL.text, 'center', '900'); }
        label('CODE', 344, 201, 20, COL.dim, 'left', '800');
        if (UI.codeMsg) wrapText(UI.codeMsg, 440, 180, Math.max(200, px - 470), 19, UI.codeOk ? '#d8ffcc' : '#ffc2cc', 25);
      }
      label(IN.device === 'pad' ? 'L1 / R1: SWITCH TAB    CROSS: BUY, USE OR FIT    CIRCLE: BACK' : IN.device === 'touch' ? 'TAP A TAB, THEN TAP TO BUY, USE OR FIT' : 'Q / E: SWITCH TAB    ENTER: BUY, USE OR FIT    ESC: BACK', W / 2, H - 22, 16, COL.dim, 'center', '600');
      drawToast();
    },
  },
  shop: {
    update(dt) {
      if (LOT.reveal) { const rv = LOT.reveal, full = rv.res.length * 0.12 + 0.3; rv.t += dt; if (IN.ok || IN.back || UI.tap) { UI.tap = null; if (rv.t < full) rv.t = full; else { LOT.reveal = null; sfx('ok'); } } return; }
      if (IN.tabL || IN.tabR) { LOT.tab = (LOT.tab + (IN.tabR ? 1 : SHOP_TABS.length - 1)) % SHOP_TABS.length; if (LOT.tab) LOT.kind = LOT_KINDS[LOT.tab - 1]; UI.focus.shop = 5; sfx('move'); }
      const before = LOT.tab; menuUpdate('shop', shopItems(), toMenu);
      if (scene !== 'shop') return;
      const f = shopFocus(); if (f && f.shopTab != null && f.shopTab !== LOT.tab && before === LOT.tab) { LOT.tab = f.shopTab; if (LOT.tab) LOT.kind = LOT_KINDS[LOT.tab - 1]; } // tabs open as the focus crosses them
    },
    draw() {
      const base = showOpts(); let kart = base.kart, paint = base.paint, opts = base.opts, feat = null;
      if (LOT.tab > 0) { // a lottery tab shows off one of its top prizes
        const b0 = BANNERS[LOT.kind], tops = POOL[LOT.kind].filter(d => !d.duel && d.rarity === b0.top); feat = tops[Math.floor(UI.t / 4) % tops.length];
        opts = { look: LOT.kind === 'hero' ? feat.look : base.opts.look, parts: Object.assign({}, base.opts.parts) }; if (LOT.kind === 'part') opts.parts[feat.slot] = feat.id; if (LOT.kind === 'kart') { kart = feat.id; paint = null; opts.parts = {}; }
      }
      GFX.drawShow(kart, paint, UI.t, -3.4, opts); heading('SHOP'); wallet(W - 40, 30); menuDraw('shop', shopItems());
      if (LOT.tab === 0) {
        label('NEW STOCK IN ' + dailyClock(), W - 40, 112, 17, COL.amber, 'right', '800');
        label('Bought outright with credits. New stock every day. Nothing above epic is sold here.', 56, H - 106, 15, COL.dim, 'left', '600');
      } else {
        const b = BANNERS[LOT.kind], pool = POOL[LOT.kind].filter(d => !d.duel);
        panel(56, 152, 514, H - 152 - 144); label(b.name, 80, 184, 28, COL.amber, 'left', 'italic 900'); label('CHANCE ON EACH ROLL', 80, 218, 15, COL.dim, 'left', '700'); label('OWNED', 546, 218, 15, COL.dim, 'right', '700');
        RARITIES.slice().reverse().filter(r => b.odds[r.id]).forEach((r, i) => { const y = 252 + i * 34, all = pool.filter(d => d.rarity === r.id); ctx.fillStyle = r.color; ctx.fillRect(80, y - 9, 18, 18); label(r.name, 110, y, 20, r.color, 'left', '800'); label(b.odds[r.id] + '%', 372, y, 20, COL.text, 'right', '800'); label(all.filter(d => owned(LOT.kind, d.id)).length + '/' + all.length, 546, y, 18, COL.text, 'right', '700'); });
        const py = 252 + Object.keys(b.odds).length * 34 + 8;
        label('EPIC OR BETTER WITHIN ' + Math.max(1, 10 - SAVE.dry[LOT.kind]) + ' ROLLS', 80, py, 15, RAR.epic.color, 'left', '700');
        label(RAR[b.top].name + ' GUARANTEED WITHIN ' + Math.max(1, b.pity - SAVE.pity[LOT.kind]) + ' ROLLS', 80, py + 22, 15, RAR[b.top].color, 'left', '700');
        wrapText('Each roll pays ' + tune.lottery_fragments + ' fragments of one thing. Fill its bar to unlock it. A roll on something you own pays credits back.' + (LOT.kind === 'kart' ? ' Legendary cars are won from Nightmare drivers.' : ''), 80, py + 50, 466, 15, COL.dim, 19);
        panel(W - 396, H - 130, 356, 76); label('ON SHOW: ' + feat.name, W - 374, H - 106, 19, RAR[feat.rarity].color, 'left', '800'); label(RAR[feat.rarity].name + (feat.fx ? '   ' + fxLines(feat.fx)[0] : ''), W - 374, H - 78, 14, COL.text, 'left', '700');
      }
      label(IN.device === 'pad' ? 'L1 / R1: SWITCH TAB    CROSS: BUY OR ROLL    CIRCLE: BACK' : IN.device === 'touch' ? 'TAP A TAB, THEN TAP TO BUY OR ROLL' : 'Q / E: SWITCH TAB    ENTER: BUY OR ROLL    ESC: BACK', W / 2, H - 22, 16, COL.dim, 'center', '600');
      drawToast();
      if (LOT.reveal) { // the cards
        const rv = LOT.reveal, n = rv.res.length; dim(0.84);
        if (n === 1) drawCard(rv.res[0], W / 2 - 160, 150, 320, 400, rv.t);
        else rv.res.forEach((r, i) => { const cw = Math.min(190, (W - 120) / 5 - 14), x0 = W / 2 - (cw * 5 + 56) / 2; drawCard(r, x0 + (i % 5) * (cw + 14), 110 + (i / 5 | 0) * 256, cw, 240, rv.t - i * 0.12); });
        if (rv.t > n * 0.12 + 0.3) label(IN.device === 'touch' ? 'TAP TO CONTINUE' : IN.device === 'pad' ? 'CROSS: CONTINUE' : 'ENTER: CONTINUE', W / 2, H - 50, 22, COL.amber, 'center', '800');
      }
    },
  },
  nightmare: {
    update() { menuUpdate('nightmare', nightmareItems(), toMenu); },
    draw() {
      const items = nightmareItems(), f = items[clamp(UI.focus.nightmare || 0, 0, items.length - 1)], d = (f && f.duel) || DUELS[0], car = defOf('kart', d.car);
      GFX.drawShow(car.id, null, UI.t, -3.0, { look: d.look, parts: { front: 'spikeram', rear: 'afterburner', top: 'crown' } }); heading('NIGHTMARE'); wallet(W - 40, 30); menuDraw('nightmare', items);
      const px = W - 396, py = H - 250; panel(px, py, 356, 196, '#ff2b4d'); label(car.name, px + 22, py + 32, 26, RAR.legendary.color, 'left', 'italic 900'); label('LEGENDARY CAR', px + 22, py + 58, 14, COL.dim, 'left', '700');
      wrapText(d.blurb, px + 22, py + 86, 312, 15, COL.text, 19); statBars(car, px + 22, py + 132, 312);
      label('ONE-ON-ONE. FINISH FIRST TO TAKE THE CAR.', 440, 52, 15, COL.dim, 'left', '700');
      hintLine(); drawToast();
    },
  },
  career: {
    update() { menuUpdate('career', careerItems(), toMenu); },
    draw() { const so = showOpts(); GFX.drawShow(so.kart, so.paint, UI.t, 0, so.opts); dim(0.72); heading('CAREER'); wallet(W - 40, 30); const items = careerItems(); menuDraw('career', items); const f = items[clamp(UI.focus.career || 1, 1, items.length - 1)]; if (f.cq) drawCareerSide(f.cq); hintLine(); drawToast(); },
  },
  replay: { update(dt) { replayUpdate(dt); }, draw() { replayDraw(); drawToast(); } },
  photo: { update(dt) { photoUpdate(dt); }, draw() { photoDraw(); drawToast(); } },
  graphics: {
    update() { menuUpdate('graphics', graphicsItems(), () => { UI.focus.options = 3; scene = 'options'; }); },
    draw() { const so = showOpts(); GFX.drawShow(so.kart, so.paint, UI.t, 0, so.opts); dim(0.66); heading('GRAPHICS'); menuDraw('graphics', graphicsItems()); label(GS.preset === 'auto' ? 'AUTO LOWERS THE RESOLUTION WHEN A RACE RUNS SLOW, AND RAISES IT AGAIN' : 'SCENERY, ROAD DETAIL, LAMPS, DISTANCE AND RAIN TAKE EFFECT ON THE NEXT MAP', W / 2, 600, 16, COL.dim, 'center', '600'); hintLine(); },
  },
  options: {
    update() { menuUpdate('options', optionItems(), toMenu); },
    draw() { const so = showOpts(); GFX.drawShow(so.kart, so.paint, UI.t, 0, so.opts); dim(0.66); heading('OPTIONS'); menuDraw('options', optionItems()); label('PROGRESS IS SAVED IN THIS BROWSER ONLY', W / 2, 580, 17, COL.dim, 'center', '600'); hintLine(); drawToast(); },
  },
  play: {
    update(dt) { if (IN.pause && R.phase !== 'done') { UI.focus.pause = 0; sfx('back'); scene = 'pause'; return; } raceStep(dt); },
    draw() { GFX.drawRace(R, ALPHA, R.clock); if (R.split) drawSplitHUD(); else drawHUD(); },
  },
  pause: {
    items() { const x = W / 2 - 210; return [{ x, y: 250, w: 420, h: 58, label: 'RESUME', center: true, ok: () => { sfx('ok'); scene = 'play'; } }, { x, y: 316, w: 420, h: 58, label: 'PHOTO MODE', center: true, ok: () => openPhoto('pause') }, { x, y: 382, w: 420, h: 58, label: 'RESTART RACE', center: true, ok: () => { sfx('ok'); newRace(R.cfg); scene = 'play'; } }, { x, y: 448, w: 420, h: 58, label: 'QUIT TO MENU', center: true, ok: () => { sfx('back'); toMenu(); } }]; },
    update() { if (IN.pause) { sfx('ok'); scene = 'play'; return; } menuUpdate('pause', SCREENS.pause.items(), null); },
    draw() { GFX.drawRace(R, 1, R.clock); dim(0.6); label('PAUSED', W / 2, 190, 76, COL.text, 'center', 'italic 900', COL.cyan); menuDraw('pause', SCREENS.pause.items()); hintLine(); },
  },
  results: {
    items() { const b = SCREENS.results.itemsBase(); return replayReady() ? b.concat([{ x: 56, y: H - 94, w: 280, h: 54, label: 'WATCH REPLAY', center: true, size: 20, ok: () => openReplay() }]) : b; }, // the race again, from the trackside
    itemsBase() { const x = W - 396; if (GP) return [{ x, y: H - 130, w: 340, h: 66, label: GP.done ? 'TO THE PODIUM' : 'NEXT RACE', center: true, primary: true, ok: () => { sfx('ok'); resultsContinue(false); } }]; if (R.cfg.career) return [{ x, y: H - 200, w: 340, h: 62, label: R.results && R.results.career && R.results.career.passed ? 'RACE AGAIN' : 'TRY AGAIN', center: true, primary: !(R.results && R.results.career && R.results.career.passed), ok: () => { sfx('ok'); resultsContinue(true); } }, { x, y: H - 126, w: 340, h: 62, label: 'CAREER', center: true, primary: !!(R.results && R.results.career && R.results.career.passed), ok: () => { sfx('ok'); resultsContinue(false); } }];
      return [{ x, y: H - 200, w: 340, h: 62, label: R.duel ? 'DUEL AGAIN' : 'RACE AGAIN', center: true, primary: true, ok: () => { sfx('ok'); resultsContinue(true); } }, { x, y: H - 126, w: 340, h: 62, label: 'MENU', center: true, ok: () => { sfx('back'); resultsContinue(false); } }]; },
    update(dt) { raceStep(dt); menuUpdate('results', SCREENS.results.items(), null); },
    draw() {
      GFX.drawRace(R, ALPHA, R.clock); dim(0.66); const res = R.results; if (!res) return;
      heading(R.duel ? R.duel.name + '  DUEL' : R.def.name + (R.tt ? '  TIME TRIAL' : '  RESULTS'));
      const tx = 56, tw = Math.min(620, W - 520);
      if (R.tt) { panel(tx, 104, tw, 60 + res.lapTimes.length * 50); res.lapTimes.forEach((t, i) => { label((R.sections ? 'SECTION ' : 'LAP ') + (i + 1), tx + 30, 146 + i * 50, 24, COL.dim, 'left', '700'); label(fmtTime(t), tx + tw - 30, 146 + i * 50, 28, t === res.bestLap ? COL.green : COL.text, 'right', '800'); }); }
      else res.rows.forEach((r, i) => {
        const y = 104 + i * 58; cutPath(tx, y, tw, 50, 8); ctx.fillStyle = r.isPlayer ? 'rgba(20,80,120,0.94)' : COL.panel; ctx.fill(); ctx.strokeStyle = r.isPlayer ? COL.cyan : 'rgba(120,160,230,0.4)'; ctx.lineWidth = r.isPlayer ? 2.5 : 1.2; ctx.stroke();
        label(String(r.place), tx + 24, y + 26, 28, r.place === 1 ? '#ffd24a' : COL.text, 'left', 'italic 900'); ctx.fillStyle = r.color; ctx.fillRect(tx + 62, y + 12, 6, 26);
        label(r.name, tx + 82, y + 26, r.name.length > 12 ? 18 : 22, COL.text, 'left', '800'); label(r.kart, tx + tw * 0.52, y + 26, 16, COL.dim, 'left', '700'); label(fmtTime(r.time), tx + tw - (GP ? 86 : 20), y + 26, 20, '#d8e6ff', 'right', '700');
        if (GP) label('+' + r.points, tx + tw - 18, y + 26, 22, COL.amber, 'right', '800');
      });
      if (res.prizeCar) { panel(tx, 250, tw, 120, RAR.legendary.color); label('LEGENDARY CAR WON', tx + tw / 2, 286, 26, RAR.legendary.color, 'center', 'italic 900', RAR.legendary.color); label(res.prizeCar + ' IS IN YOUR GARAGE', tx + tw / 2, 332, 24, COL.text, 'center', '800'); }
      else if (R.duel) { panel(tx, 250, tw, 90, res.won ? COL.green : '#ff2b4d'); label(res.won ? 'NIGHTMARE DEFEATED AGAIN' : 'THE NIGHTMARE HOLDS. TRY A FASTER CAR, DRIVER OR PARTS.', tx + tw / 2, 295, res.won ? 24 : 17, COL.text, 'center', '800'); }
      const px = W - 420; panel(px, 104, 388, GP ? 380 : 320);
      if (res.place2) { label(res.place < res.place2 ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS', px + 24, 134, 34, res.place < res.place2 ? COL.cyan : '#ff2bd6', 'left', 'italic 900'); label('P1 ' + ordinal(res.place) + '   P2 ' + ordinal(res.place2), px + 24, 166, 18, COL.dim, 'left', '800'); } // split screen: the head-to-head first
      else label(R.tt ? 'TIME TRIAL' : ordinal(res.place) + ' PLACE', px + 24, 144, 40, res.place === 1 && !R.tt ? '#ffd24a' : COL.text, 'left', 'italic 900');
      const line = (k, v, y, c) => { label(k, px + 24, y, 19, COL.dim, 'left', '700'); label(v, px + 364, y, 22, c || COL.text, 'right', '800'); };
      line('RACE TIME', fmtTime(res.time), 196); line(R.sections ? 'FASTEST SECTION' : 'BEST LAP', fmtTime(R.sections ? (res.lapTimes.length ? Math.min.apply(null, res.lapTimes) : 0) : res.bestLap), 232); line(R.tt ? 'RUN BONUS' : 'PRIZE', res.prize + ' CR', 276, '#ffd98a'); line('CHIPS COLLECTED', res.chips + ' CR', 312, '#ffd98a'); line('TOTAL', '+' + res.total + ' CR', 356, COL.green);
      if (res.bonus > 0) label('DRIVER AND PARTS: +' + res.bonus + '% CREDITS', px + 24, 388, 14, COL.green, 'left', '700');
      if (res.career) { const c = res.career, cy = 432; panel(px, cy, 388, 76, c.passed ? COL.green : '#ff2b4d'); // the career verdict, and what the rival made of it
        label(c.passed ? (c.first ? 'EVENT WON  +' + c.prize + ' CR' : 'EVENT WON AGAIN') : 'NOT THIS TIME: ' + c.goal, px + 194, cy + 22, c.passed ? 20 : 14, c.passed ? COL.green : '#ffc2cc', 'center', '900');
        if (c.unlock) label('TIER PRIZE: ' + c.unlock, px + 194, cy + 52, 17, '#ffd24a', 'center', '800'); else if (c.who) label(c.who.name + ': "' + c.line + '"', px + 194, cy + 52, c.line.length > 34 ? 12 : 14, c.who.color, 'center', '700'); }
      if (res.unlocks && res.unlocks.length) wrapText('NOW OPEN: ' + res.unlocks.join(', '), px + 24, GP ? 420 : 410, 340, 15, '#d8ffcc', 19);
      menuDraw('results', SCREENS.results.items()); hintLine();
    },
  },
  cup: {
    items() { return [{ x: W - 396, y: H - 130, w: 340, h: 66, label: 'CONTINUE', center: true, primary: true, ok: () => { sfx('ok'); toMenu(); } }]; },
    update(dt) { raceStep(dt); menuUpdate('cup', SCREENS.cup.items(), null); },
    draw() {
      GFX.drawRace(R, ALPHA, R.clock); dim(0.7); const d = GP && GP.done; if (!d) return;
      heading(CUPS[GP.cup].name + '  ' + CLASSES[GP.cls].name + '  FINAL STANDINGS'); const tx = 56, tw = Math.min(600, W - 520);
      d.table.forEach((r, i) => { const y = 104 + i * 58; cutPath(tx, y, tw, 50, 8); ctx.fillStyle = r.isPlayer ? 'rgba(20,80,120,0.94)' : COL.panel; ctx.fill(); ctx.strokeStyle = r.isPlayer ? COL.cyan : 'rgba(120,160,230,0.4)'; ctx.lineWidth = r.isPlayer ? 2.5 : 1.2; ctx.stroke();
        label(String(i + 1), tx + 24, y + 26, 28, i === 0 ? '#ffd24a' : COL.text, 'left', 'italic 900'); ctx.fillStyle = r.color; ctx.fillRect(tx + 62, y + 12, 6, 26); label(r.name, tx + 82, y + 26, r.name.length > 12 ? 18 : 22, COL.text, 'left', '800'); label(r.kart, tx + tw * 0.52, y + 26, 16, COL.dim, 'left', '700'); label(r.points + ' PTS', tx + tw - 20, y + 26, 22, COL.amber, 'right', '800'); });
      const px = W - 420; panel(px, 104, 388, 400);
      if (d.rank <= 3) { trophy(px + 194, 246, 1.25, d.rank); label(['GOLD', 'SILVER', 'BRONZE'][d.rank - 1] + ' TROPHY', px + 194, 392, 30, COL.text, 'center', 'italic 900'); label('BONUS  +' + d.bonus + ' CR', px + 194, 432, 22, '#ffd98a', 'center', '800'); }
      else { label(ordinal(d.rank), px + 194, 230, 96, COL.text, 'center', 'italic 900'); label('NO TROPHY THIS TIME', px + 194, 330, 24, COL.dim, 'center', '800'); label('THE PODIUM IS THE TOP THREE', px + 194, 370, 18, COL.dim, 'center', '700'); }
      if (d.champion) label('APEX CHAMPION: BOTH CUPS IN GOLD', px + 194, 474, 19, COL.green, 'center', '800');
      else if (d.unlocks.length) wrapText('NOW OPEN: ' + d.unlocks.join(', '), px + 24, 466, 340, 16, '#d8ffcc', 20);
      menuDraw('cup', SCREENS.cup.items()); hintLine();
    },
  },
};

function wrapText(s, x, y, w, size, color, lh) {
  ctx.font = `600 ${size}px ${FONT}`; const words = s.split(' '); let line = '', yy = y;
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > w && line) { label(line, x, yy, size, color, 'left', '600'); line = wd; yy += lh; } else line = t; }
  if (line) label(line, x, yy, size, color, 'left', '600');
}
