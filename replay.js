// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-18
// Photo mode and replays. A race records every car 30 times a second (race.js calls recordFrame); the
// replay plays it back through trackside TV cameras, a chase camera or a helicopter, and photo mode flies
// a free camera through any paused moment and saves the view as a picture.

// ---- Recording ------------------------------------------------------------------------------------
const REC_FIELDS = 10; // x, y, z, heading, speed, slip, steer, air, flags (1 boost, 2 drift, 4 spin), spin angle
function recordStart() { R.rec = { k: R.karts.map(() => []), n: 0 }; }
function recordFrame() {
  const rc = R.rec; if (!rc || rc.n >= tune.replay_max_seconds * 30) return;
  R.karts.forEach((k, i) => rc.k[i].push(k.x, k.y, k.z, k.h, k.v, k.slip, k.sv || 0, k.air, (k.boostT > 0 || k.burning || k.hardT > 0 ? 1 : 0) | (k.drift ? 2 : 0) | (k.spinT > 0 ? 4 : 0), k.spinA)); rc.n++;
}

// ---- Replay ----------------------------------------------------------------------------------------
const RP = { t: 0, speed: 1, paused: false, focus: 0, mode: 0, keep: null, cams: null, cam: -1, last: 0 };
const RP_SPEEDS = [0.25, 0.5, 1, 2, 4], RP_MODES = ['TV CAMERAS', 'CHASE', 'HELICOPTER'];
function replayReady() { return !!(R && R.rec && R.rec.n > 30); }
function openReplay() {
  if (!replayReady()) return;
  RP.keep = { karts: R.karts.map(k => Object.assign({}, k)), cam: Object.assign({}, R.cam), split: R.split };
  RP.t = 0; RP.speed = 1; RP.paused = false; RP.mode = 0; RP.cam = -1; RP.focus = Math.max(0, R.karts.indexOf(R.player));
  const T = R.T, step = Math.max(12, Math.round(tune.replay_tv_spacing / T.sp)); RP.cams = [];
  for (let i = 0; i < T.n; i += step) { const p = T.pts[i], sd = (i / step | 0) % 2 ? 1 : -1, lat = sd * (p.wall - 1); RP.cams.push({ i, x: p.x + p.rx * lat, y: p.y + 5.5, z: p.z + p.rz * lat, d: p.d }); }
  sfx('ok'); scene = 'replay';
}
function closeReplay() { R.karts.forEach((k, i) => Object.assign(k, RP.keep.karts[i])); Object.assign(R.cam, RP.keep.cam); R.split = RP.keep.split; scene = 'results'; }
function replayApply() { // the recorded state at RP.t, eased between two samples, written onto the cars
  const rc = R.rec, f = clamp(RP.t * 30, 0, rc.n - 1.001), i = Math.floor(f), w = f - i, T = R.T;
  R.karts.forEach((k, j) => {
    const a = rc.k[j], o = i * REC_FIELDS, q = o + REC_FIELDS, L = (m) => lerp(a[o + m], a[q + m], w);
    k.x = k.px = L(0); k.y = k.py = L(1); k.z = k.pz = L(2); k.h = k.ph = a[o + 3] + angDiff(a[q + 3], a[o + 3]) * w; k.v = L(4); k.slip = L(5); k.sv = L(6); k.air = L(7);
    const fl = a[o + 8]; k.boostT = fl & 1 ? 0.1 : 0; k.burning = false; k.hardT = 0; k.drift = fl & 2 ? 1 : 0; k.tier = k.drift ? 2 : 0; k.spinT = fl & 4 ? 0.1 : 0; k.spinA = a[o + 9];
    k.invT = 0; k.shieldT = 0; k.slickT = 0; k.flying = k.air > 0.3; k.vy = 0; k.onRamp = false; k.trick = false; k.braking = false; k.thr = 1; k.accVis = 0;
    k.wheelA += k.v * (RP.paused ? 0 : RP.dt || 0); k.seg = trackNearest(T, k.x, k.z, k.seg);
  });
}
function replayCamera() { // where the replay looks from
  const k = R.karts[RP.focus], c = R.cam, T = R.T; let x, y, z, lx = k.x, ly = k.y + 0.8, lz = k.z, fov = 50;
  if (RP.mode === 0) { // the nearest TV camera ahead of the car, held until the car is well past it
    const cur = RP.cams[RP.cam], dk = d => dAhead(T, k.dist === undefined ? 0 : k.dist, d);
    k.dist = T.pts[k.seg].d;
    if (!cur || dk(cur.d) < -26 || (cur.x - k.x) ** 2 + (cur.z - k.z) ** 2 > 140 ** 2) { let best = -1, bd = 1e9; RP.cams.forEach((q, n) => { const da = dk(q.d); if (da > -10 && da < bd) { bd = da; best = n; } }); RP.cam = best; }
    const q = RP.cams[RP.cam] || RP.cams[0]; x = q.x; y = q.y; z = q.z; const d = Math.hypot(k.x - x, k.y - y, k.z - z); fov = clamp(2 * Math.atan(5 / Math.max(1, d)) * 180 / Math.PI, 12, 55);
  } else if (RP.mode === 1) { x = k.x - Math.sin(k.h) * 7.5; y = k.y + 2.8; z = k.z - Math.cos(k.h) * 7.5; lx = k.x + Math.sin(k.h) * 6; lz = k.z + Math.cos(k.h) * 6; ly = k.y + 1; fov = 62; }
  else { const a = RP.t * 0.25; x = k.x + Math.sin(a) * 16; y = k.y + 24; z = k.z + Math.cos(a) * 16; fov = 48; }
  Object.assign(c, { x, y, z, px: x, py: y, pz: z, lx, ly, lz, plx: lx, ply: ly, plz: lz, fov, pfov: fov, shake: 0 });
  R.focus = k;
}
function replayUpdate(dt) {
  if (IN.back || IN.pause) { sfx('back'); closeReplay(); return; }
  if (IN.ok) { RP.paused = !RP.paused; sfx('move'); }
  if (IN.left || IN.right) { RP.focus = (RP.focus + (IN.right ? 1 : -1) + R.karts.length) % R.karts.length; RP.cam = -1; sfx('move'); }
  if (IN.up || IN.down) { const i = RP_SPEEDS.indexOf(RP.speed); RP.speed = RP_SPEEDS[clamp(i + (IN.up ? 1 : -1), 0, RP_SPEEDS.length - 1)]; sfx('move'); }
  if (hit.has('KeyC') || IN.tabR) { RP.mode = (RP.mode + 1) % RP_MODES.length; RP.cam = -1; sfx('move'); }
  if (hit.has('KeyP') || IN.tabL) { openPhoto('replay'); return; }
  RP.dt = dt * RP.speed; if (!RP.paused) RP.t = Math.min(RP.t + RP.dt, (R.rec.n - 1) / 30);
}
function replayDraw() {
  replayApply(); replayCamera(); const sp = R.split; R.split = false; GFX.drawRace(R, 1, R.clock + RP.t); R.split = sp;
  const k = R.karts[RP.focus], total = (R.rec.n - 1) / 30;
  ctx.fillStyle = 'rgba(4,5,12,0.8)'; ctx.fillRect(0, 0, W, 54); label('REPLAY', 28, 28, 26, '#ff3355', 'left', 'italic 900'); ctx.fillStyle = Math.floor(UI.t * 2) % 2 ? '#ff3355' : 'rgba(255,51,85,0.3)'; ctx.beginPath(); ctx.arc(150, 28, 7, 0, TAU); ctx.fill();
  label('◀  ' + k.name + '  ▶', W / 2, 28, 22, COL.text, 'center', '800'); label(RP_MODES[RP.mode] + '   ×' + RP.speed + (RP.paused ? '   PAUSED' : ''), W - 28, 28, 17, COL.cyan, 'right', '800');
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(40, H - 60, W - 80, 6); ctx.fillStyle = '#ff3355'; ctx.fillRect(40, H - 60, (W - 80) * RP.t / Math.max(0.01, total), 6);
  label(fmtTime(RP.t) + ' / ' + fmtTime(total), W - 40, H - 78, 15, COL.dim, 'right', '700');
  label('LEFT / RIGHT: CAR    UP / DOWN: SPEED    ENTER: PAUSE    C: CAMERA    P: PHOTO    ESC: BACK', W / 2, H - 24, 15, COL.dim, 'center', '700');
}

// ---- Photo mode ---------------------------------------------------------------------------------------
const PH = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 55, from: 'pause', keep: null, hint: true, flash: 0 };
function openPhoto(from) {
  const c = R.cam; PH.from = from; PH.keep = Object.assign({}, c); PH.x = c.x; PH.y = c.y; PH.z = c.z; PH.fov = c.fov || 55; PH.hint = true; PH.flash = 0;
  PH.yaw = Math.atan2(c.lx - c.x, c.lz - c.z); PH.pitch = Math.atan2(c.ly - c.y, Math.hypot(c.lx - c.x, c.lz - c.z)); sfx('ok'); scene = 'photo';
}
function photoUpdate(dt) {
  const kd = c => down.has(c), kp = c => hit.has(c);
  if (IN.back || (IN.pause && PH.from === 'pause')) { Object.assign(R.cam, PH.keep); sfx('back'); scene = PH.from === 'replay' ? 'replay' : 'pause'; return; }
  let pad = null; try { pad = Array.from(navigator.getGamepads ? navigator.getGamepads() : []).find(p => p && p.connected && p.buttons.length >= 16) || null; } catch (e) { pad = null; }
  const ax = i => pad && Math.abs(pad.axes[i] || 0) > 0.15 ? pad.axes[i] : 0, bt = i => pad && pad.buttons[i] ? pad.buttons[i].value || (pad.buttons[i].pressed ? 1 : 0) : 0;
  const turn = 1.4 * dt, move = (kd('ShiftLeft') || kd('ShiftRight') ? 28 : 9) * dt;
  PH.yaw += ((kd('ArrowLeft') ? 1 : 0) - (kd('ArrowRight') ? 1 : 0) - ax(2)) * turn; PH.pitch = clamp(PH.pitch + ((kd('ArrowUp') ? 1 : 0) - (kd('ArrowDown') ? 1 : 0) - ax(3)) * turn, -1.45, 1.45);
  const fx = Math.sin(PH.yaw) * Math.cos(PH.pitch), fy = Math.sin(PH.pitch), fz = Math.cos(PH.yaw) * Math.cos(PH.pitch), sx = Math.cos(PH.yaw), sz = -Math.sin(PH.yaw);
  const fwd = (kd('KeyW') ? 1 : 0) - (kd('KeyS') ? 1 : 0) - ax(1), side = (kd('KeyA') ? 1 : 0) - (kd('KeyD') ? 1 : 0) - ax(0), up = (kd('KeyR') ? 1 : 0) - (kd('KeyF') ? 1 : 0) + bt(7) - bt(6);
  PH.x += (fx * fwd + sx * side) * move; PH.y += (fy * fwd + up) * move; PH.z += (fz * fwd + sz * side) * move;
  const f = R.focus || R.player, d = Math.hypot(PH.x - f.x, PH.z - f.z), lim = tune.photo_range; if (d > lim) { PH.x = f.x + (PH.x - f.x) * lim / d; PH.z = f.z + (PH.z - f.z) * lim / d; } // stay near the race
  PH.y = clamp(PH.y, f.y - 6, f.y + 80);
  PH.fov = clamp(PH.fov + ((kd('KeyX') ? 1 : 0) - (kd('KeyZ') ? 1 : 0) + bt(5) - bt(4)) * 30 * dt, 8, 100);
  if (kp('KeyH') || (pad && bt(3) > 0.5 && !PH.yHeld)) PH.hint = !PH.hint; PH.yHeld = pad && bt(3) > 0.5;
  PH.flash = Math.max(0, PH.flash - dt * 2);
  if (kp('Enter') || kp('Space') || kp('NumpadEnter') || (pad && bt(0) > 0.5 && !PH.aHeld)) PH.shoot = true; PH.aHeld = pad && bt(0) > 0.5;
}
function photoDraw() {
  const c = R.cam, lx = PH.x + Math.sin(PH.yaw) * Math.cos(PH.pitch) * 10, ly = PH.y + Math.sin(PH.pitch) * 10, lz = PH.z + Math.cos(PH.yaw) * Math.cos(PH.pitch) * 10;
  Object.assign(c, { x: PH.x, y: PH.y, z: PH.z, px: PH.x, py: PH.y, pz: PH.z, lx, ly, lz, plx: lx, ply: ly, plz: lz, fov: PH.fov, pfov: PH.fov, shake: 0 });
  if (PH.from === 'replay') replayApply();
  const sp = R.split; R.split = false; GFX.drawRace(R, 1, R.clock + (PH.from === 'replay' ? RP.t : 0)); R.split = sp;
  if (PH.shoot) { PH.shoot = false; savePhoto(); PH.flash = 1; }
  if (PH.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + PH.flash * 0.6 + ')'; ctx.fillRect(0, 0, W, H); }
  if (PH.hint) { ctx.fillStyle = 'rgba(4,5,12,0.75)'; ctx.fillRect(0, H - 64, W, 64); label('PHOTO MODE', 28, H - 42, 20, COL.cyan, 'left', 'italic 900'); label('FOV ' + Math.round(PH.fov), W - 28, H - 42, 16, COL.dim, 'right', '800');
    label('WASD: MOVE    R / F: UP, DOWN    ARROWS: LOOK    Z / X: ZOOM    SHIFT: FAST    ENTER: SAVE PICTURE    H: HIDE THIS    ESC: BACK', W / 2, H - 18, 14, COL.dim, 'center', '700'); }
}
function savePhoto() { // the 3D view as a PNG, with the game's name in the corner, saved by the browser
  try {
    const src = GFX.renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
    const s = c.height / 720; g.font = 'italic 900 ' + Math.round(26 * s) + 'px ' + UI_FONT; g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,0.85)'; g.shadowColor = '#19e3ff'; g.shadowBlur = 12 * s; g.fillText('OVERCLOCK GP', c.width - 24 * s, c.height - 22 * s);
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'overclock-gp-' + R.def.id + '-' + Date.now() + '.png'; a.click(); sfx('ok'); toast('PICTURE SAVED');
  } catch (e) { toast('THIS BROWSER WOULD NOT SAVE THE PICTURE', true); }
}
