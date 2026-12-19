// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// Tracks: the spline sampler the race drives on (pure maths, no rendering), and the builder
// that turns a sampled track and its theme into the neon district around it.
'use strict';

// ---- Small maths ------------------------------------------------------------------------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; } // a - b, wrapped
function mulberry(s) { // a look-only random stream; gameplay uses rng() from index.html
  return function () {
    s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hexCss(h) { return '#' + ('000000' + (h >>> 0).toString(16)).slice(-6); }

// ---- The sampler: control points to an even string of road samples ----------------------
function crPoint(p0, p1, p2, p3, u) { // centripetal Catmull-Rom
  const k = (a, b) => Math.max(1e-4, Math.pow(Math.hypot(b.x - a.x, b.z - a.z), 0.5));
  const t0 = 0, t1 = t0 + k(p0, p1), t2 = t1 + k(p1, p2), t3 = t2 + k(p2, p3), t = t1 + u * (t2 - t1);
  const mix = (a, b, ta, tb) => { const w = (t - ta) / (tb - ta); return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w }; };
  const a1 = mix(p0, p1, t0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3);
  const b1 = mix(a1, a2, t0, t2), b2 = mix(a2, a3, t1, t3);
  return mix(b1, b2, t1, t2);
}

function sampleTrack(def, halfWidth, shoulder) {
  const P = def.pts.map(p => ({ x: p[0], z: p[1], y: p[2] || 0 })), np = P.length;
  const dense = [];
  for (let i = 0; i < np; i++) {
    const p0 = P[(i - 1 + np) % np], p1 = P[i], p2 = P[(i + 1) % np], p3 = P[(i + 2) % np];
    const steps = Math.max(8, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / 0.8));
    for (let s = 0; s < steps; s++) dense.push(crPoint(p0, p1, p2, p3, s / steps));
  }
  for (let pass = 0; pass < 260; pass++) { // round every corner a little: no bend tighter than a kart can take
    const m = dense.length, nx = new Array(m), nz = new Array(m);
    for (let i = 0; i < m; i++) { const p = dense[(i - 1 + m) % m], q = dense[i], r = dense[(i + 1) % m]; nx[i] = (p.x + q.x * 2 + r.x) / 4; nz[i] = (p.z + q.z * 2 + r.z) / 4; }
    for (let i = 0; i < m; i++) { dense[i].x = nx[i]; dense[i].z = nz[i]; }
  }
  const cum = [0];
  for (let i = 0; i < dense.length; i++) { const a = dense[i], b = dense[(i + 1) % dense.length]; cum.push(cum[i] + Math.hypot(b.x - a.x, b.z - a.z)); }
  const L = cum[dense.length], n = Math.round(L / 2), sp = L / n;
  const pts = []; let j = 0;
  for (let i = 0; i < n; i++) {
    const d = i * sp; while (cum[j + 1] < d) j++;
    const a = dense[j], b = dense[(j + 1) % dense.length], w = (d - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    pts.push({ x: lerp(a.x, b.x, w), y: lerp(a.y, b.y, w), z: lerp(a.z, b.z, w), d });
  }
  for (let pass = 0; pass < 8; pass++) { // ease the heights so a climb has no kink
    const ys = pts.map((p, i) => (pts[(i - 1 + n) % n].y + p.y * 2 + pts[(i + 1) % n].y) / 4);
    pts.forEach((p, i) => { p.y = ys[i]; });
  }
  const base = (def.theme && def.theme.baseY) || 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
    p.tx = tx / l; p.tz = tz / l; p.rx = -p.tz; p.rz = p.tx; // right of travel
    p.th = Math.atan2(p.tx, p.tz); p.slope = (b.y - a.y) / (2 * sp); p.y += base; p.hw = halfWidth;
  }
  const raw = pts.map((p, i) => angDiff(pts[(i + 1) % n].th, pts[(i - 1 + n) % n].th) / (2 * sp));
  pts.forEach((p, i) => { let s = 0; for (let o = -2; o <= 2; o++) s += raw[(i + o + n) % n]; p.k = s / 5; }); // + is a left bend
  const T = { def, pts, n, L, sp, hw: halfWidth, wall: halfWidth + shoulder };

  // Split roads: over a stretch the road widens and parts round an island. Every sample
  // carries its own half-width (hw), wall offset (wall) and island half-width (mw, 0 when whole).
  const LANE = halfWidth * 0.6; // half the width of each lane round an island
  for (const p of pts) { p.mw = 0; p.wall = halfWidth + shoulder; }
  for (const sp2 of (def.splits || [])) for (const p of pts) {
    const a = sp2[0] * L, b = sp2[1] * L; if (p.d < a || p.d > b) continue;
    const e = Math.min(1, (p.d - a) / 36, (b - p.d) / 36), k = e * e * (3 - 2 * e);
    p.mw = sp2[2] * k; p.hw = lerp(halfWidth, sp2[2] + LANE * 2, k); p.wall = p.hw + shoulder;
  }
  T.inSplit = i => pts[((i % n) + n) % n].mw > 0.6;
  T.splitRanges = []; { let st = -1; for (let i = 0; i <= n; i++) { const on = i < n && pts[i].mw > 0.6; if (on && st < 0) st = i; if (!on && st >= 0) { T.splitRanges.push([st, i - 1]); st = -1; } } }
  const smp = d => pts[Math.floor(wrapDist(T, d) / sp) % n];
  // A side position -1..1 as metres from the centre line: across the whole road, or across
  // one lane where the road is split.
  const sideLat = (d, u) => { const p = smp(d); return p.mw > 0.6 ? (u < 0 ? -1 : 1) * lerp(p.mw + 2, p.hw - 2.2, Math.abs(u)) : u * (halfWidth - 2.2); };

  // Pickups, ramps and hazards, placed from the track's lists; all in track distance and side offset.
  T.rampH = typeof tune !== 'undefined' ? tune.ramp_height : 1.6;
  T.cubes = [];
  (def.cubes || []).forEach(f => {
    if (smp(f * L).mw > 0.6) for (const u of [-0.75, -0.3, 0.3, 0.75]) T.cubes.push({ d: f * L, lat: sideLat(f * L, u) });
    else for (let c = 0; c < 5; c++) T.cubes.push({ d: f * L, lat: (c - 2) * halfWidth * 0.36 });
  });
  T.pads = (def.pads || []).map(p => ({ d0: p[0] * L, d1: p[0] * L + 7, lat: sideLat(p[0] * L, p[1]), w: 1.9 }));
  T.ramps = (def.ramps || []).map(r => ({ d0: r[0] * L, d1: r[0] * L + 8, lat: sideLat(r[0] * L, r[1]), w: 2.8 }));
  // Gaps: the road stops a metre past a full-width ramp and starts again after the gap.
  T.gaps = (def.gaps || []).map(g => ({ d0: g[0] * L + 9, d1: g[0] * L + 9 + g[1] }));
  for (const g of def.gaps || []) T.ramps.push({ d0: g[0] * L, d1: g[0] * L + 8, lat: 0, w: halfWidth - 0.2, gap: true });
  for (const p of pts) p.gap = T.gaps.some(g => p.d >= g.d0 && p.d <= g.d1);
  T.inGap = i => pts[((i % n) + n) % n].gap;
  T.chips = [];
  (def.chips || []).forEach(c => { // [lap fraction, count, side or 'zig', arc height for a run over a jump]
    for (let q = 0; q < c[1]; q++) {
      const d = (c[0] * L + q * 5.5) % L, split = smp(d).mw > 0.6;
      const lat = c[2] === 'zig' ? (split ? sideLat(d, 0.5 + Math.sin(q * 0.9) * 0.4) : Math.sin(q * 0.9) * halfWidth * 0.55) : (split ? sideLat(d, c[2] || 0.5) : c[2] * halfWidth * 0.8);
      T.chips.push({ d, lat, up: c[3] ? Math.sin((q + 0.5) / c[1] * Math.PI) * c[3] : 0 });
    }
  });
  T.hazards = (def.hazards || []).map(h => {
    const d = h.at * L, p = smp(d), split = p.mw > 0.6;
    if (h.type === 'strip') return h.full ? { type: 'strip', d0: d, d1: d + h.len, lat: 0, w: halfWidth + shoulder, look: h.look || 'shock' }
      : { type: 'strip', d0: d, d1: d + h.len, lat: split ? sideLat(d, h.side) : h.side * halfWidth, w: split ? LANE * 0.5 : halfWidth * 0.42, look: h.look || 'shock' };
    if (h.type === 'bollard') return { type: 'bollard', d, lat: split ? sideLat(d, h.side) : h.side * halfWidth, look: h.look };
    if (split) return { type: 'crosser', d, mid: (h.side < 0 ? -1 : 1) * (p.mw + p.hw) / 2, amp: (p.hw - p.mw) / 2 - 1.6, period: h.period, look: h.look }; // keeps to one lane
    return { type: 'crosser', d, mid: 0, amp: halfWidth - 1.6, period: h.period, look: h.look };
  });

  // The minimap: the loop squeezed into a unit box.
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
  const sc = 1 / Math.max(x1 - x0, z1 - z0);
  T.mini = { x0, z0, sc, w: (x1 - x0) * sc, h: (z1 - z0) * sc }; T.cx = (x0 + x1) / 2; T.cz = (z0 + z1) / 2;
  T.tunnels = (def.tunnels || []).map(t => [Math.round(t[0] * n), Math.round(t[1] * n)]);
  T.inTunnel = i => T.tunnels.some(t => i >= t[0] && i <= t[1]);
  // Tyre walls stand on the outside of the sharp bends (not in the rainforest): p.tyre is the side, so the
  // walls drawn (roadside.js) and the walls a car hits (race.js) agree.
  const forest = def.theme && def.theme.decor === 'jungle';
  // The racing line: out wide before a bend, in to a late apex, out again. A short average of the bend
  // pulls the line inside, a long one pushes it outside on the way in and out (tuning in config.js).
  T.line = new Float32Array(n); { const avg = (i, w) => { let s = 0; for (let o = -w; o <= w; o++) s += pts[((i + o) % n + n) % n].k; return s / (2 * w + 1); };
    const g = typeof tune !== 'undefined' ? tune : { ai_line_gain: 215, ai_line_inside: 1.6, ai_line_outside: 1, ai_line_late: 3 };
    for (let i = 0; i < n; i++) T.line[i] = clamp(g.ai_line_gain * (-g.ai_line_inside * avg(i + g.ai_line_late, 5) + g.ai_line_outside * avg(i, 20)), -halfWidth * 0.62, halfWidth * 0.62); }
  for (let i = 0; i < n; i++) { const p = pts[i]; p.tyre = 0; if (!forest && Math.abs(p.k) >= 1 / 42 && !T.inTunnel(i) && !p.gap && !T.inSplit(i)) p.tyre = p.k > 0 ? 1 : -1; }
  return T;
}

function wrapDist(T, d) { d %= T.L; return d < 0 ? d + T.L : d; }
// A point on the road: distance along the lap and metres right of the centre line.
function trackAt(T, d, lat) {
  d = wrapDist(T, d);
  const f = d / T.sp, i = Math.floor(f) % T.n, w = f - Math.floor(f), a = T.pts[i], b = T.pts[(i + 1) % T.n];
  const rx = lerp(a.rx, b.rx, w), rz = lerp(a.rz, b.rz, w);
  return { x: lerp(a.x, b.x, w) + rx * lat, y: lerp(a.y, b.y, w), z: lerp(a.z, b.z, w) + rz * lat, th: a.th + angDiff(b.th, a.th) * w, i };
}
// The nearest sample to a point. With a hint it looks only nearby, so a bridge never steals
// a kart from the road beneath it.
function trackNearest(T, x, z, hint) {
  let best = -1, bd = 1e18;
  if (hint == null) { for (let i = 0; i < T.n; i++) { const p = T.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; }
  for (let o = -6; o <= 10; o++) { const i = (hint + o + T.n) % T.n, p = T.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}
// The sharpest bend in the next stretch of road, signed (+ left).
function curveAhead(T, i, metres) {
  let m = 0; const c = Math.ceil(metres / T.sp);
  for (let o = 0; o <= c; o++) { const k = T.pts[(i + o) % T.n].k; if (Math.abs(k) > Math.abs(m)) m = k; }
  return m;
}

// ---- Rendering below: needs THREE --------------------------------------------------------
class GeoBatch { // many small shapes merged into one mesh
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.idx = []; this.count = 0; }
  add(geo, matrix, color, us = 1, vs = 1, uo = 0, vo = 0) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, base = this.count;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.uv.push(uo + (uv ? uv.getX(i) : 0) * us, vo + (uv ? uv.getY(i) : 0) * vs);
      this.c.push(color.r, color.g, color.b);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(base + geo.index.getX(i));
    else for (let i = 0; i < pos.count; i++) this.idx.push(base + i);
    this.count += pos.count;
  }
  quad(a, b, c, d, color, uvs) { // corners in order around the face
    const base = this.count, n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
    [a, b, c, d].forEach((q, i) => { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.uv.push(uvs[i * 2], uvs[i * 2 + 1]); this.c.push(color.r, color.g, color.b); });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); this.count += 4;
  }
  build(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.idx);
    return new THREE.Mesh(g, material);
  }
}

// Pictures made ahead of time (assets/art.js). Each loads once; a texture built on one fills
// in the moment the picture is ready, so nothing waits on them.
const HAS_ART = typeof window !== 'undefined' && !!window.ART, _artImg = {};
function artImage(uri) { if (!uri) return null; if (!_artImg[uri]) { const im = new Image(); im.src = uri; _artImg[uri] = im; } return _artImg[uri]; }
function whenArt(im, fn) { if (!im) return; if (im.complete && im.naturalWidth) fn(); else im.addEventListener('load', fn, { once: true }); }
function artTex(uri, opts = {}) {
  const im = artImage(uri), t = new THREE.Texture(im); t.wrapS = t.wrapT = opts.mirror ? THREE.MirroredRepeatWrapping : opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = opts.aniso || 4; whenArt(im, () => { t.needsUpdate = true; }); return t;
}
function preloadArt() { if (!HAS_ART) return; const walk = v => { if (typeof v === 'string') artImage(v); else for (const k in v) walk(v[k]); }; walk(ART); } // start every picture decoding at boot
// Which facades, skyline and light tint each district wears.
const DISTRICT_ART = {
  bazaar: { facades: [0, 0, 2], pano: 'city', tint: 0xffffff, sky: 0xffffff }, harbor: { facades: [2, 0, 2], pano: 'port', tint: 0xffe2c4, sky: 0xffffff },
  skyline: { facades: [1, 0, 1], pano: 'city', tint: 0xe2d4ff, sky: 0xd8c0ff }, datacore: { facades: [2, 2, 1], pano: 'core', tint: 0x7dffc8, sky: 0xffffff },
  acid: { facades: [2, 2, 0], pano: 'port', tint: 0xeaff96, sky: 0xdcff8a }, citadel: { facades: [1, 1, 0], pano: 'city', tint: 0xffbcc6, sky: 0xff9aa8 },
  jungle: { facades: [0, 0, 0], pano: 'jungle', tint: 0xffffff, sky: 0xffffff },
  sky: { facades: [1, 2, 0], pano: 'sky', tint: 0xdfe8ff, sky: 0xffffff },
};
const PANO_H = { city: 348, port: 249, core: 512, jungle: 373, sky: 462 }; // pixel height of each skyline strip at 2048 wide

function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!opts.data) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = opts.aniso || 4;
  return t;
}

const SIGN_WORDS = ['VOLT', 'NEXA', 'KIRO', 'HEX', 'ORBIT', 'RAMEN', 'DATA', 'ZERO', 'APEX', 'NOVA', 'SYNTH', 'BYTE', 'OHM', '24H', 'ARC', 'FLUX'];
const UI_FONT = '"Bahnschrift","DIN Alternate","Segoe UI","Roboto","Helvetica Neue",Arial,sans-serif';

function makeTextures(th, rnd, aniso) {
  const L = hexCss(th.neonL), R = hexCss(th.neonR), A = hexCss(th.accent);
  const pal = [L, R, A, '#ffffff'];
  const tx = {};
  tx.road = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#0d0f17'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const s = rnd(); g.fillStyle = `rgba(${150 + s * 80 | 0},${155 + s * 80 | 0},${175 + s * 80 | 0},${0.03 + rnd() * 0.07})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 3); }
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(0,0,0,${0.15 + rnd() * 0.25})`; g.lineWidth = 3 + rnd() * 8; const x = 60 + rnd() * (w - 120); g.beginPath(); g.moveTo(x, rnd() * h); g.lineTo(x + (rnd() - 0.5) * 40, rnd() * h); g.stroke(); }
    g.fillStyle = 'rgba(214,222,240,0.85)'; g.fillRect(w / 2 - 5, 0, 10, h * 0.22); g.fillRect(w / 2 - 5, h * 0.5, 10, h * 0.22);
    g.fillStyle = 'rgba(190,200,225,0.3)'; for (const x of [w * 0.27, w * 0.73]) for (let y = 0; y < h; y += h / 8) g.fillRect(x - 2, y, 4, h / 16);
    g.fillStyle = L; g.fillRect(8, 0, 14, h); g.fillStyle = R; g.fillRect(w - 22, 0, 14, h);
  }, { aniso });
  tx.roadGlow = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    let gr = g.createLinearGradient(0, 0, 120, 0); gr.addColorStop(0, L); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.3; g.fillStyle = gr; g.fillRect(0, 0, 120, h);
    gr = g.createLinearGradient(w, 0, w - 120, 0); gr.addColorStop(0, R); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(w - 120, 0, 120, h);
    for (let i = 0; i < 16; i++) { // sign light pooled on the wet road
      const left = rnd() < 0.5, len = 120 + rnd() * 190, y = rnd() * h, hh = 16 + rnd() * 60, col = pal[rnd() * 3 | 0];
      const q = g.createLinearGradient(left ? 0 : w, 0, left ? len : w - len, 0); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.16 + rnd() * 0.2; g.fillStyle = q; g.fillRect(left ? 0 : w - len, y, len, hh);
    }
    g.globalAlpha = 1; g.fillStyle = L; g.fillRect(8, 0, 14, h); g.fillStyle = R; g.fillRect(w - 22, 0, 14, h);
    g.fillStyle = 'rgba(214,222,240,0.3)'; g.fillRect(w / 2 - 5, 0, 10, h * 0.22); g.fillRect(w / 2 - 5, h * 0.5, 10, h * 0.22);
  }, { aniso });
  tx.rough = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6c6c6c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { const x = rnd() * w, y = rnd() * h, r = 14 + rnd() * 42, q = g.createRadialGradient(x, y, 2, x, y, r); q.addColorStop(0, '#3a3a3a'); q.addColorStop(0.7, '#404040'); q.addColorStop(1, 'rgba(64,64,64,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r * (0.6 + rnd()), r, rnd() * 3, 0, TAU); g.fill(); }
  }, { data: true });
  tx.shoulder = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#12141c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#05060a'; g.lineWidth = 3; for (let i = 0; i <= w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    g.fillStyle = 'rgba(255,176,32,0.35)'; for (let i = -h; i < w; i += 64) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + 20, h); g.lineTo(i + 20 + h, 0); g.lineTo(i + h, 0); g.fill(); }
  });
  const winTex = (mode) => canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = mode === 2 ? '#0b0c12' : '#090b14'; g.fillRect(0, 0, w, h);
    if (th.decor === 'datacore') { // server stacks: columns of status lights
      for (let x = 8; x < w; x += 16) for (let y = 6; y < h; y += 8) { if (rnd() < 0.55) { g.fillStyle = th.win[rnd() * th.win.length | 0]; g.globalAlpha = 0.4 + rnd() * 0.6; g.fillRect(x, y, 6, 3); } }
      g.globalAlpha = 1; g.fillStyle = '#04130d'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 4, h);
    } else {
      const cols = 10, rows = 20, cw = w / cols, ch = h / rows;
      for (let r = 0; r < rows; r++) {
        const band = (th.decor === 'citadel' && r % 4 === 0) || rnd() < 0.08, lit = mode === 1 ? 0.3 : 0.44;
        for (let c = 0; c < cols; c++) if (band || rnd() < lit) { g.fillStyle = th.win[rnd() * th.win.length | 0]; g.globalAlpha = band ? 0.95 : 0.3 + rnd() * 0.7; g.fillRect(c * cw + 5, r * ch + 6, cw - 10, ch - 12); }
      }
      g.globalAlpha = 1;
    }
    g.fillStyle = '#05060b'; g.fillRect(0, 0, 3, 3);
  });
  tx.win = [winTex(0), winTex(1), winTex(2)];
  tx.signs = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 16; i++) {
      const cx = (i % 4) * 256, cy = (i / 4 | 0) * 256, col = pal[i % 3], col2 = pal[(i + 1) % 3], word = SIGN_WORDS[(i * 7 + (th.music.bpm | 0)) % SIGN_WORDS.length];
      g.save(); g.translate(cx, cy); g.shadowColor = col; g.shadowBlur = 18; g.strokeStyle = col; g.fillStyle = col;
      if (i < 8) { // wide signs
        g.lineWidth = 8; g.strokeRect(14, 60, 228, 136);
        g.font = `italic 800 ${word.length > 4 ? 62 : 80}px ${UI_FONT}`; g.fillText(word, 128, 122);
        g.shadowColor = col2; g.fillStyle = col2; g.fillRect(34, 170, 188, 6);
      } else { // tall signs: letters stacked in the middle third
        g.lineWidth = 6; g.strokeRect(90, 6, 76, 244);
        const letters = word.slice(0, 4), step = 232 / letters.length; g.font = `800 ${Math.min(52, step - 4)}px ${UI_FONT}`;
        for (let q = 0; q < letters.length; q++) g.fillText(letters[q], 128, 14 + step * (q + 0.5));
      }
      g.restore();
    }
  }, { clamp: true });
  tx.sky = canvasTex(64, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, th.skyTop); gr.addColorStop(0.36, th.skyTop); gr.addColorStop(0.47, th.skyMid); gr.addColorStop(0.5, th.skyLow); gr.addColorStop(0.53, th.skyMid); gr.addColorStop(0.7, th.skyTop); gr.addColorStop(1, th.skyTop);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { clamp: true });
  tx.skyline = canvasTex(2048, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let layer = 0; layer < 2; layer++) {
      let x = 0;
      while (x < w) {
        const bw = 18 + rnd() * 50, bh = (layer ? 40 : 70) + rnd() * (layer ? 110 : 170) * (rnd() < 0.15 ? 1.3 : 0.8);
        g.fillStyle = layer ? '#0a0b18' : '#06060f'; g.fillRect(x, h - bh, bw, bh);
        for (let wy = h - bh + 5; wy < h - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 6) if (rnd() < (layer ? 0.3 : 0.2)) { g.fillStyle = th.win[rnd() * th.win.length | 0]; g.globalAlpha = 0.25 + rnd() * 0.6; g.fillRect(wx, wy, 3, 3); }
        g.globalAlpha = 1;
        if (rnd() < 0.3) { g.fillStyle = pal[rnd() * 3 | 0]; g.fillRect(x + bw / 2 - 1, h - bh - 14, 2, 14); }
        x += bw + rnd() * 8;
      }
    }
  });
  tx.ground = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = th.ground; g.fillRect(0, 0, w, h);
    if (th.clouds) { // a city far below: a grid of lights
      for (let i = 0; i < 260; i++) { g.fillStyle = th.win[rnd() * th.win.length | 0]; g.globalAlpha = 0.3 + rnd() * 0.7; g.fillRect((rnd() * 32 | 0) * 8 + 2, (rnd() * 32 | 0) * 8 + 2, 3, 3); }
      g.globalAlpha = 0.5; g.fillStyle = hexCss(th.neonR); g.fillRect(0, 126, w, 3); g.fillRect(126, 0, 3, h); g.globalAlpha = 1;
    } else {
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.035})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
    }
  });
  tx.dot = canvasTex(64, 64, (g, w, h) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,0.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }, { clamp: true });
  tx.chevron = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,176,32,0.22)'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd06b';
    for (const y of [0, 32]) { g.beginPath(); g.moveTo(8, y + 28); g.lineTo(32, y + 8); g.lineTo(56, y + 28); g.lineTo(56, y + 18); g.lineTo(32, y - 2); g.lineTo(8, y + 18); g.fill(); }
  });
  tx.shock = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,60,90,0.2)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff6b85'; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) { g.beginPath(); let x = 4 + i * 16, y = 0; g.moveTo(x, y); while (y < h) { y += 8; x += (rnd() - 0.5) * 14; g.lineTo(x, y); } g.stroke(); }
  });
  tx.checker = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#f4f6ff' : '#0a0a12'; g.fillRect(x * 16, y * 16, 16, 16); } });
  tx.cloud = canvasTex(128, 128, (g, w, h) => { for (let i = 0; i < 14; i++) { const x = 30 + rnd() * 68, y = 40 + rnd() * 48, r = 14 + rnd() * 26, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,0.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } }, { clamp: true });
  return tx;
}

// A strip of quads that follows the road between two side offsets.
function ribbonGeo(T, latA, latB, yA, yB, uA, uB, vRep) {
  const n = T.n, pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = [];
  for (let i = 0; i <= n; i++) {
    const p = T.pts[i % n], v = (i / n) * vRep, o = i * 6, q = i * 4, la = typeof latA === 'function' ? latA(p) : latA, lb = typeof latB === 'function' ? latB(p) : latB;
    pos[o] = p.x + p.rx * la; pos[o + 1] = p.y + yA; pos[o + 2] = p.z + p.rz * la;
    pos[o + 3] = p.x + p.rx * lb; pos[o + 4] = p.y + yB; pos[o + 5] = p.z + p.rz * lb;
    uv[q] = uA; uv[q + 1] = v; uv[q + 2] = uB; uv[q + 3] = v;
    if (i < n && !(p.gap || T.pts[(i + 1) % n].gap)) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } // a gap in the road is a hole in every ribbon
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Builds everything you see around one track. Returns the group, an update and a dispose.
function buildTrackWorld(T, renderer, lowDetail) {
  const th = T.theme || T.def.theme, rnd = mulberry(T.def.id.length * 7919 + T.n), group = new THREE.Group(); // T.theme: the map under this race's weather
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tx = makeTextures(th, rnd, aniso), kill = [], mats = {}, DA = DISTRICT_ART[th.decor] || DISTRICT_ART.bazaar, JG = th.decor === 'jungle', SKY = th.decor === 'sky', animPre = []; let disposed = false;
  // A city track may run through rainforest for part of its lap (def.jungleZone): inJ says where.
  const zJ = T.def.jungleZone || null, fracOf = i => (((i % T.n) + T.n) % T.n) / T.n, inJ = i => JG || (!!zJ && fracOf(i) >= zJ[0] && fracOf(i) <= zJ[1]), hasJ = JG || !!zJ;
  let farH = 250;
  if (HAS_ART) { // painted facades, a painted skyline and real asphalt in place of the drawn ones
    tx.win.forEach(t => t.dispose()); tx.win = DA.facades.map(i => artTex(ART.facade[i], { mirror: true, aniso }));
    tx.skyline.dispose(); tx.skyline = artTex(ART.pano[DA.pano], { mirror: true }); const pim = artImage(ART.pano[DA.pano]); farH = 1539 * PANO_H[DA.pano] / 2048;
    const roadArt = JG ? ART.jungle.mud : ART.asphalt; // packed mud in the rainforest, asphalt in town
    whenArt(artImage(roadArt), () => {
      const c = tx.road.image, g = c.getContext('2d'), w = c.width, h = c.height, im = artImage(roadArt), L = hexCss(th.neonL), R = hexCss(th.neonR);
      g.globalAlpha = 1; for (let y = 0; y < h; y += w) g.drawImage(im, 0, y, w, w); if (JG) { g.globalCompositeOperation = 'lighter'; g.fillStyle = th.lava ? 'rgb(52,30,22)' : 'rgb(44,34,22)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; } else { g.fillStyle = 'rgba(5,7,14,0.42)'; g.fillRect(0, 0, w, h); }
      if (!JG) { g.fillStyle = 'rgba(214,222,240,0.85)'; g.fillRect(w / 2 - 5, 0, 10, h * 0.22); g.fillRect(w / 2 - 5, h * 0.5, 10, h * 0.22); }
      if (!JG) { g.fillStyle = 'rgba(190,200,225,0.3)'; for (const x of [w * 0.27, w * 0.73]) for (let y = 0; y < h; y += h / 8) g.fillRect(x - 2, y, 4, h / 16); }
      g.fillStyle = L; g.fillRect(8, 0, 14, h); g.fillStyle = R; g.fillRect(w - 22, 0, 14, h); tx.road.needsUpdate = true;
    });
  }
  const fw = HAS_ART ? 24 : 14, fh = HAS_ART ? 28 : 42; // metres one facade tile covers
  const track = o => { kill.push(o); return o; };
  const cL = new THREE.Color(th.neonL), cR = new THREE.Color(th.neonR), cA = new THREE.Color(th.accent), white = new THREE.Color(0xffffff);
  const rr = (a, b) => a + rnd() * (b - a), pick = arr => arr[rnd() * arr.length | 0];
  const hw = T.hw, wl = T.wall, gy = th.groundY, elevated = T.pts.some(p => p.y - gy > 3);

  // An environment for reflections: a dark room with neon panels in the track's colours.
  const envScene = new THREE.Scene(); envScene.background = new THREE.Color(th.fog).multiplyScalar(0.6);
  const panel = (c, x, y, z, w, h, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; envScene.add(m); return m; };
  panel(cL.clone().multiplyScalar(0.5), -30, 8, 0, 60, 6, Math.PI / 2); panel(cR.clone().multiplyScalar(0.5), 30, 8, 0, 60, 6, Math.PI / 2);
  panel(cA.clone().multiplyScalar(0.5), 0, 14, -30, 22, 5, 0); panel(new THREE.Color(th.skyLow).multiplyScalar(0.35), 0, 5, 30, 60, 4, 0);
  panel(new THREE.Color(0xffffff).multiplyScalar(0.6), 0, 30, 0, 10, 10, 0).rotation.x = Math.PI / 2;
  // Reflections from the district itself when its skyline picture is ready: the sky's gradient, the
  // skyline on the horizon, the road's neon below. Otherwise the panel room above.
  const pm = new THREE.PMREMGenerator(renderer), pim0 = HAS_ART ? artImage(ART.pano[DA.pano]) : null; let envRT, artEnv = false;
  if (pim0 && pim0.complete && pim0.naturalWidth) { artEnv = true;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, th.skyTop); gr.addColorStop(0.7, th.skyMid); gr.addColorStop(1, th.skyLow); g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
    const ph = 1024 * pim0.naturalHeight / pim0.naturalWidth; g.globalCompositeOperation = 'lighter'; g.drawImage(pim0, 0, 256 - ph * 0.9, 1024, ph); g.drawImage(pim0, 512, 256 - ph * 0.9, 1024, ph); g.drawImage(pim0, -512, 256 - ph * 0.9, 1024, ph);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = hexCss(th.fog); g.fillRect(0, 256, 1024, 256);
    g.globalAlpha = 0.55; g.fillStyle = hexCss(th.neonL); g.fillRect(0, 290, 1024, 12); g.fillStyle = hexCss(th.neonR); g.fillRect(0, 318, 1024, 9); g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, 1024, 512); // reflections a shade darker than the scene, as they are
    const et = new THREE.CanvasTexture(c); et.mapping = THREE.EquirectangularReflectionMapping; et.colorSpace = THREE.SRGBColorSpace; envRT = pm.fromEquirectangular(et); et.dispose();
  } else envRT = pm.fromScene(envScene, 0.05);
  pm.dispose();
  envScene.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });

  mats.road = new THREE.MeshStandardMaterial({ map: tx.road, emissiveMap: tx.roadGlow, emissive: 0xffffff, emissiveIntensity: 0.5, roughnessMap: tx.rough, roughness: 1, metalness: 0.32, envMapIntensity: 1.6 });
  if (artEnv) mats.road.envMapIntensity = 0.55; // the district now shows in the wet road: keep it a reflection, not a mirror
  mats.shoulder = new THREE.MeshStandardMaterial({ map: tx.shoulder, roughness: 0.75, metalness: 0.4 });
  mats.dark = new THREE.MeshStandardMaterial({ color: 0x2c3246, roughness: 0.5, metalness: 0.75, vertexColors: true, side: THREE.DoubleSide });
  mats.wall = new THREE.MeshStandardMaterial({ color: 0x1a1e2c, roughness: 0.45, metalness: 0.8, side: THREE.DoubleSide });
  mats.neon = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
  mats.sign = new THREE.MeshBasicMaterial({ map: tx.signs, side: THREE.DoubleSide, toneMapped: false });
  mats.holo = new THREE.MeshBasicMaterial({ map: tx.signs, side: THREE.DoubleSide, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  mats.pool = new THREE.MeshBasicMaterial({ map: tx.dot, vertexColors: true, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  mats.pad = new THREE.MeshBasicMaterial({ map: tx.chevron, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  mats.shock = new THREE.MeshBasicMaterial({ map: tx.shock, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  mats.bld = tx.win.map(t => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: HAS_ART ? DA.tint : 0xffffff, emissiveIntensity: HAS_ART ? 0.95 : 0.85, roughness: 0.5, metalness: 0.45, vertexColors: true }));
  mats.paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: JG ? 0.9 : zJ ? 0.75 : 0.6, metalness: JG ? 0.05 : zJ ? 0.25 : 0.5 });
  if (JG) { // forest floor on the verges, mossy stone for the walls
    if (HAS_ART) { const ft = artTex(ART.jungle.floor, { aniso }); kill.push(ft); mats.shoulder.dispose(); mats.shoulder = new THREE.MeshStandardMaterial({ map: ft, color: th.lava ? 0xc9a58f : 0xc8c8c8, roughness: 0.95, metalness: 0.02 }); }
    mats.wall.color.setHex(th.lava ? 0x2a1c16 : 0x232a1e); mats.wall.roughness = 0.92; mats.wall.metalness = 0.08;
    mats.road.metalness = 0.1; mats.road.envMapIntensity = 0.7; mats.road.emissiveIntensity = 0.38; // wet earth, not wet tarmac
  }
  if (SKY) { // moss on the verges, weathered stone for the walls
    if (HAS_ART) { const ft = artTex(ART.jungle.floor, { aniso }); kill.push(ft); mats.shoulder.dispose(); mats.shoulder = new THREE.MeshStandardMaterial({ map: ft, color: 0xb8c8c0, roughness: 0.95, metalness: 0.02 }); }
    mats.wall.color.setHex(0x2c3242); mats.wall.roughness = 0.8; mats.wall.metalness = 0.2;
  }

  // ---- The road, its grate, its walls ----
  const vRep = Math.round(T.L / 20);
  tx.road.repeat.set(1, 1); tx.rough.repeat.set(2, 1);
  const hasSplit = T.splitRanges.length > 0; // a split track draws its road as two halves that part round the islands
  if (hasSplit) { group.add(new THREE.Mesh(track(ribbonGeo(T, p => -p.hw, p => -p.mw, 0, 0, 0, 0.5, vRep)), mats.road)); group.add(new THREE.Mesh(track(ribbonGeo(T, p => p.mw, p => p.hw, 0, 0, 0.5, 1, vRep)), mats.road)); }
  else group.add(new THREE.Mesh(track(ribbonGeo(T, -hw, hw, 0, 0, 0, 1, vRep)), mats.road));
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(track(ribbonGeo(T, s < 0 ? (p => -p.wall) : (p => p.hw), s < 0 ? (p => -p.hw) : (p => p.wall), 0, 0, 0, 1, T.L / 3)), mats.shoulder); group.add(sh);
    if (typeof RS === 'undefined') group.add(new THREE.Mesh(track(ribbonGeo(T, p => s * p.wall, p => s * p.wall, -1.1, 1.05, 0, 1, 1)), mats.wall)); // roadside.js pulls a real barrier along instead
    const rail = new THREE.Mesh(track(ribbonGeo(T, p => s * p.wall, p => s * p.wall, 1.05, 1.24, 0, 1, 1)), new THREE.MeshBasicMaterial({ color: s < 0 ? cL : cR, side: THREE.DoubleSide, toneMapped: false })); group.add(rail);
    const fl = typeof RS === 'undefined' ? 0.02 : 0.35, low = new THREE.Mesh(track(ribbonGeo(T, p => s * (p.wall - fl), p => s * (p.wall - fl), 0.02, 0.12, 0, 1, 1)), rail.material); group.add(low); // a glow line at the barrier's foot
  }
  if (elevated) group.add(new THREE.Mesh(track(ribbonGeo(T, -wl - 0.3, wl + 0.3, -1.1, -1.1, 0, 1, 1)), mats.wall));

  // ---- Batches for everything standing around the road ----
  const B = { dark: new GeoBatch(), neon: new GeoBatch(), sign: new GeoBatch(), holo: new GeoBatch(), pool: new GeoBatch(), pad: new GeoBatch(), shock: new GeoBatch(), paint: new GeoBatch(), bld: [new GeoBatch(), new GeoBatch(), new GeoBatch()] };
  const unit = new THREE.BoxGeometry(1, 1, 1), cylG = new THREE.CylinderGeometry(1, 1, 1, 14), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const grey = new THREE.Color(0xffffff), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const box = (batch, x, y, z, w, h, d, ry, color) => { M.compose(V(x, y, z), Q.setFromEuler(E.set(0, ry || 0, 0)), V(w, h, d)); batch.add(unit, M, color || grey); };
  const cyl = (batch, x, y, z, r, h, color, r2) => { M.compose(V(x, y, z), Q.identity(), V(r, h, r2 || r)); batch.add(cylG, M, color || grey); };
  const at = (i, lat, up) => { const p = T.pts[((i % T.n) + T.n) % T.n]; return V(p.x + p.rx * lat, p.y + (up || 0), p.z + p.rz * lat); };
  const cellUV = (c, tall) => { const cx = (c % 4) / 4, cy = 1 - ((c / 4 | 0) + 1) / 4; return tall ? [cx + 0.085, cy, cx + 0.165, cy, cx + 0.165, cy + 0.25, cx + 0.085, cy + 0.25] : [cx, cy + 0.05, cx + 0.25, cy + 0.05, cx + 0.25, cy + 0.2, cx, cy + 0.2]; };
  // A sign: a quad standing at p, w wide along (dx,dz), h tall.
  const sign = (batch, p, dx, dz, w, h, cell, tall) => batch.quad(V(p.x - dx * w / 2, p.y, p.z - dz * w / 2), V(p.x + dx * w / 2, p.y, p.z + dz * w / 2), V(p.x + dx * w / 2, p.y + h, p.z + dz * w / 2), V(p.x - dx * w / 2, p.y + h, p.z - dz * w / 2), white, cellUV(cell, tall));
  const flat = (batch, c, fx, fz, len, wid, color, y) => { // a quad lying on the road, len along (fx,fz)
    const sx = -fz, sz = fx; batch.quad(V(c.x - fx * len / 2 - sx * wid / 2, y, c.z - fz * len / 2 - sz * wid / 2), V(c.x - fx * len / 2 + sx * wid / 2, y, c.z - fz * len / 2 + sz * wid / 2), V(c.x + fx * len / 2 + sx * wid / 2, y, c.z + fz * len / 2 + sz * wid / 2), V(c.x + fx * len / 2 - sx * wid / 2, y, c.z + fz * len / 2 - sz * wid / 2), color, [0, 0, 1, 0, 1, 1, 0, 1]);
  };
  // The city kit (assets/citykit.js, modelled in Blender): pieces collected here as placements and
  // drawn at the end as instances, one draw per piece and material.
  const KIT = typeof window !== 'undefined' && window.MODELS && window.MODELS['kit:ac'] ? {} : null, KD = tune.city_kit_density * (typeof GS !== 'undefined' && !CHEAP ? GS.scenery : lowDetail ? 0.5 : 1);
  const kitPut = (name, x, y, z, ry, tint, glow, sc) => { if (!KIT) return false; (KIT[name] || (KIT[name] = [])).push({ x, y, z, ry, tint: tint || null, glow: glow || null, s: sc || 1 }); return true; };
  const JK = !!(KIT && typeof modelGeo === 'function' && modelGeo('kit:jtree')); // the rainforest kit from Blender is loaded
  const clear = (x, z, r) => { for (let i = 0; i < T.n; i += 2) { const p = T.pts[i]; if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.wall + r) ** 2) return false; } return true; };
  const placed = [];
  const free = (x, z, r) => { for (const q of placed) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r) ** 2) return false; return true; };

  // Start line and gate.
  { const p = T.pts[0], c = at(0, 0, 0.03), sx = p.rx, sz = p.rz;
    const g = new THREE.BufferGeometry(); const a = [c.x - sx * hw - p.tx, c.y, c.z - sz * hw - p.tz, c.x + sx * hw - p.tx, c.y, c.z + sz * hw - p.tz, c.x + sx * hw + p.tx, c.y, c.z + sz * hw + p.tz, c.x - sx * hw + p.tx, c.y, c.z + sz * -hw + p.tz];
    g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    group.add(new THREE.Mesh(track(g), new THREE.MeshBasicMaterial({ map: tx.checker, side: THREE.DoubleSide, toneMapped: false }))); }
  const under = i => { const p = T.pts[i]; for (let j = 0; j < T.n; j++) { const q = T.pts[j]; if (q.y - p.y > 4 && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (wl * 2 + 4) ** 2) return true; } return false; }; // beneath a bridge: nothing tall
  const ringG = track(new THREE.TorusGeometry(1, 0.022, 6, 56));
  const gate = (i, big) => {
    if (!big && (under(i) || T.inTunnel(i) || T.inSplit(i) || T.inGap(i))) return;
    if (SKY && !big) { const p = T.pts[i], c = at(i, 0, 2.4), rr2 = wl + 2.8; for (const q of [[0, 1], [3, 0.55]]) { M.compose(at(i + q[0], 0, 2.4), Q.setFromEuler(E.set(0, T.pts[(i + q[0]) % T.n].th, 0)), V(rr2, rr2, rr2)); B.neon.add(ringG, M, ((i / 7 | 0) % 2 ? cL : cR).clone().multiplyScalar(q[1])); } return; } // a hoop of light the road runs through
    if (inJ(i) && !big) { // the ribs of something very large, arched over the road
      const bone = new THREE.Color(0xd9d2b4), f = (sd, u) => [sd * lerp(wl + 1.3, 1.1, Math.pow(u, 1.6)), Math.sin(u * Math.PI / 2) * 9.8];
      for (const o of [-2, 0, 2]) { const j = ((i + o) % T.n + T.n) % T.n, pj = T.pts[j]; for (const sd of [-1, 1]) for (let q = 0; q < 7; q++) { const a = f(sd, q / 7), b = f(sd, (q + 1) / 7), c = at(j, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), th2 = 0.56 - q * 0.05; M.compose(c, Q.setFromEuler(E.set(0, pj.th + Math.PI, Math.atan2(b[1] - a[1], b[0] - a[0]), 'YXZ')), V(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.25, th2, th2)); B.paint.add(unit, M, bone); } }
      const c = at(i, 0, 9.9); box(B.paint, c.x, c.y, c.z, 0.7, 0.6, 6.4, T.pts[i].th, bone); for (const o of [-2, 0, 2]) { const k2 = at(i + o, 0, 10.5); box(B.paint, k2.x, k2.y, k2.z, 0.3, 1.1, 0.5, T.pts[i].th, bone); }
      return;
    }
    const p = T.pts[i], l = at(i, -wl - 0.8), r = at(i, wl + 0.8), top = big ? 10.5 : 8.6, col = big ? cA : (i % 2 ? cL : cR);
    box(B.dark, l.x, l.y + top / 2, l.z, 0.9, top, 0.9, p.th); box(B.dark, r.x, r.y + top / 2, r.z, 0.9, top, 0.9, p.th);
    const c = at(i, 0, top); box(B.dark, c.x, c.y, c.z, (wl + 0.8) * 2 + 0.9, big ? 1.6 : 0.7, 0.9, p.th);
    M.compose(V(c.x, c.y - (big ? 0.95 : 0.5), c.z), Q.setFromEuler(E.set(0, p.th, 0)), V((wl + 0.8) * 2, 0.22, 0.5)); B.neon.add(unit, M, col);
    if (big) { sign(B.sign, V(c.x - p.tx * 0.5, c.y + 0.9, c.z - p.tz * 0.5), p.rx, p.rz, 9, 3.4, 0, false); M.compose(V(c.x, c.y + 0.85, c.z), Q.setFromEuler(E.set(0, p.th, 0)), V((wl + 0.8) * 2, 0.16, 0.6)); B.neon.add(unit, M, cA); }
  };
  gate(0, true);
  const gates = Math.max(4, Math.round(T.L / 190)); for (let q = 1; q < gates; q++) gate(Math.round(q * T.n / gates), false);

  // Lamps and the pools of light under them; spots keeps each lamp head for the real lights (roadside.js).
  const spots = [];
  for (let i = 6; i < T.n; i += 14) {
    if (under(i) || T.inTunnel(i) || T.inSplit(i) || T.inGap(i) || T.inGap(i + 3)) continue;
    const s = (i / 14 | 0) % 2 ? 1 : -1, p = T.pts[i], b = at(i, s * (wl + 0.5)), h = at(i, s * (wl - 2.4), 7.2), col = (i / 14 | 0) % 3 === 0 ? cA : (s < 0 ? cL : cR);
    const jl = inJ(i), LB = jl ? B.paint : B.dark, stalk = jl ? new THREE.Color(0x3a4a2a) : undefined; // a lamp post in town, a lantern plant in the forest
    if (!jl && KIT) { kitPut('lamp', b.x, p.y, b.z, Math.atan2(-s * p.rx, -s * p.rz)); const hd = at(i, s * (wl + 0.5 - 2.95), 8.06); box(B.neon, hd.x, hd.y, hd.z, 0.36, 0.05, 0.9, p.th + Math.PI / 2, col); } // a Blender street lamp with a neon strip under its head
    else box(LB, b.x, b.y + 3.7, b.z, 0.28, 7.4, 0.28, p.th, stalk), box(LB, (b.x + h.x) / 2, h.y + 0.1, (b.z + h.z) / 2, 3.1, 0.2, 0.24, p.th, stalk);
    if (!jl && KIT) {} else if (jl) { box(B.neon, h.x, h.y - 0.45, h.z, 0.55, 0.75, 0.55, p.th, col); box(B.paint, h.x, h.y - 0.02, h.z, 0.7, 0.14, 0.7, p.th, stalk); } else box(B.neon, h.x, h.y - 0.12, h.z, 1.3, 0.16, 0.5, p.th, col);
    flat(B.pool, at(i, s * (wl - 4.5)), p.tx, p.tz, 10, 7, col, p.y + 0.05); spots.push({ x: h.x, y: h.y - 0.4, z: h.z, c: col.clone().lerp(white, 0.5) });
  }

  // Pads and shock strips, painted on the road.
  T.pads.forEach(pd => { for (let d = pd.d0 + 1.75; d < pd.d1; d += 3.5) { const c = trackAt(T, d, pd.lat); flat(B.pad, c, Math.sin(c.th), Math.cos(c.th), 3.5, pd.w * 2, white, c.y + 0.045); } });
  const riverB = new GeoBatch(); let riverLook = null;
  T.hazards.forEach(hz => {
    if (hz.type !== 'strip') return;
    if (hz.look === 'water' || hz.look === 'lava') { // a ford: the stream runs across the road and out under the trees
      riverLook = hz.look; const w2 = hz.w + 7.5, n2 = 4, edge = new THREE.Color(hz.look === 'lava' ? 0xffb020 : 0x9fe8ff).multiplyScalar(0.8);
      for (let q = 0; q < n2; q++) { const d0 = lerp(hz.d0, hz.d1, q / n2), d1 = lerp(hz.d0, hz.d1, (q + 1) / n2), a = trackAt(T, d0, -w2), b = trackAt(T, d0, w2), c = trackAt(T, d1, w2), d = trackAt(T, d1, -w2); riverB.quad(V(a.x, a.y + 0.05, a.z), V(b.x, b.y + 0.05, b.z), V(c.x, c.y + 0.05, c.z), V(d.x, d.y + 0.05, d.z), white, [0, q / n2, 5, q / n2, 5, (q + 1) / n2, 0, (q + 1) / n2]); }
      for (const d of [hz.d0, hz.d1]) { const c = trackAt(T, d, 0); flat(B.neon, c, Math.sin(c.th), Math.cos(c.th), 0.22, hz.w * 2, edge, c.y + 0.06); }
    } else for (let d = hz.d0 + 2; d < hz.d1; d += 4) { const c = trackAt(T, d, hz.lat); flat(B.shock, c, Math.sin(c.th), Math.cos(c.th), 4, hz.w * 2, white, c.y + 0.045); }
  });
  if (riverB.count) {
    const lava = riverLook === 'lava', rt = canvasTex(256, 128, (g, w, h) => { g.fillStyle = lava ? '#a51c06' : '#0b4658'; g.fillRect(0, 0, w, h); for (let q = 0; q < 70; q++) { const y = rnd() * h, x = rnd() * w, len = 30 + rnd() * 90; g.strokeStyle = lava ? 'rgba(255,' + (150 + rnd() * 90 | 0) + ',40,' + (0.25 + rnd() * 0.5) + ')' : 'rgba(' + (120 + rnd() * 100 | 0) + ',230,255,' + (0.12 + rnd() * 0.3) + ')'; g.lineWidth = 1 + rnd() * (lava ? 7 : 3); for (const o of [0, -w, w]) { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + o + len / 2, y + (rnd() - 0.5) * 8, x + o + len, y); g.stroke(); } } });
    const rm = riverB.build(new THREE.MeshBasicMaterial({ map: rt, transparent: true, opacity: lava ? 0.96 : 0.86, toneMapped: false, depthWrite: false })); rm.renderOrder = 2; kill.push(rm.geometry, rt); group.add(rm); animPre.push(time => { rt.offset.x = -(time * (lava ? 0.12 : 0.3)) % 1; });
  }

  // Pillars under raised road.
  const overRoad = (x, z, y) => { for (let j = 0; j < T.n; j++) { const q = T.pts[j]; if (y - q.y > 4 && (q.x - x) ** 2 + (q.z - z) ** 2 < (wl + 1.6) ** 2) return true; } return false; }; // never stand a pillar on the road below a bridge
  if (elevated && !SKY) for (let i = 0; i < T.n; i += 12) { const p = T.pts[i], hgt = p.y - 1.1 - gy; if (hgt > 2.5) for (const s of [-0.6, 0.6]) { const c = at(i, s * hw); if (!overRoad(c.x, c.z, p.y)) box(B.dark, c.x, gy + hgt / 2, c.z, 1.7, hgt, 1.7, p.th); } }

  // ---- Tunnels: walls, a roof, and lights that strobe past ----
  const boardB0 = [];
  const stripGeo = (i0, i1, latA, latB, yA, yB) => {
    const m = i1 - i0, pos = new Float32Array((m + 1) * 6), idx = [];
    const uv = new Float32Array((m + 1) * 4);
    for (let q = 0; q <= m; q++) { const p = T.pts[(i0 + q) % T.n], o = q * 6, la = typeof latA === 'function' ? latA(p) : latA, lb = typeof latB === 'function' ? latB(p) : latB; pos[o] = p.x + p.rx * la; pos[o + 1] = p.y + yA; pos[o + 2] = p.z + p.rz * la; pos[o + 3] = p.x + p.rx * lb; pos[o + 4] = p.y + yB; pos[o + 5] = p.z + p.rz * lb; uv[q * 4] = la / 5; uv[q * 4 + 1] = q / 2.5; uv[q * 4 + 2] = lb / 5 + (yB - yA) / 5; uv[q * 4 + 3] = q / 2.5; if (q < m) { const a = q * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return track(g);
  };
  const glowMat = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false }), gL = glowMat(cL), gR = glowMat(cR), gA = glowMat(cA), TH = 7.4;
  const tunM = typeof RS !== 'undefined' ? RS.tunnelMat({ rnd, aniso, kill }) : mats.wall; // glazed tiles
  T.tunnels.forEach(tn => {
    const a = tn[0], b = tn[1];
    for (const sd of [-1, 1]) {
      group.add(new THREE.Mesh(stripGeo(a, b, sd * (wl + 0.06), sd * (wl + 0.06), 1.24, TH), tunM)); group.add(new THREE.Mesh(stripGeo(a, b, sd * (wl + 0.02), sd * (wl + 0.02), 2.3, 2.5), sd < 0 ? gL : gR));
      group.add(new THREE.Mesh(stripGeo(a, b, sd * hw * 0.55 - 0.3, sd * hw * 0.55 + 0.3, TH - 0.06, TH - 0.06), gA));
    }
    group.add(new THREE.Mesh(stripGeo(a, b, -wl - 0.06, wl + 0.06, TH, TH), mats.wall));
    for (let i = a + 2; i < b; i += 4) { const p = T.pts[i % T.n], c = at(i, 0, TH - 0.25); box(B.dark, c.x, c.y, c.z, wl * 2, 0.4, 0.5, p.th); box(B.neon, c.x, c.y - 0.22, c.z, wl * 2 - 1, 0.08, 0.18, p.th, (i / 4 | 0) % 2 ? cL : cR); }
    for (const e of [a, b]) { // a framed mouth at each end
      const p = T.pts[e % T.n];
      for (const sd of [-1, 1]) { const c = at(e, sd * (wl + 0.7)); box(B.dark, c.x, c.y + (TH + 1) / 2, c.z, 1.3, TH + 1, 1.3, p.th); box(B.neon, c.x - p.rx * sd * 0.7, c.y + TH / 2, c.z - p.rz * sd * 0.7, 0.14, TH, 0.14, p.th, cA); }
      const c = at(e, 0, TH + 0.6); box(B.dark, c.x, c.y, c.z, (wl + 0.7) * 2 + 1.3, 1.4, 1.3, p.th); box(B.neon, c.x, c.y - 0.75, c.z, wl * 2, 0.14, 0.14, p.th, cA);
    }
  });

  // ---- Islands where the road splits: a kerbed bank with a lit rail on each side ----
  T.splitRanges.forEach(sr => {
    group.add(new THREE.Mesh(stripGeo(sr[0], sr[1], p => -p.mw, p => p.mw, 0.7, 0.7), mats.shoulder));
    for (const sd of [-1, 1]) { group.add(new THREE.Mesh(stripGeo(sr[0], sr[1], p => sd * p.mw, p => sd * p.mw, -0.2, 0.7), mats.wall)); group.add(new THREE.Mesh(stripGeo(sr[0], sr[1], p => sd * p.mw, p => sd * p.mw, 0.7, 0.86), gA)); }
    { const e = sr[0] + 7, c = at(e, 0, 0.7), p = T.pts[e % T.n]; box(B.dark, c.x, c.y + 1.2, c.z, 0.3, 2.4, 0.3, p.th); boardB0.push([at(e, 0, 2.2), p]); } // a keep-left, keep-right board on the tip
  });
  // ---- Ramps: a wedge with lit edges and chevrons up its face ----
  T.ramps.forEach(r => {
    const a = trackAt(T, r.d0, r.lat - r.w), b = trackAt(T, r.d0, r.lat + r.w), c = trackAt(T, r.d1, r.lat + r.w), d = trackAt(T, r.d1, r.lat - r.w), h = T.rampH, dk = new THREE.Color(0x8a93ad);
    const A = V(a.x, a.y + 0.03, a.z), Bq = V(b.x, b.y + 0.03, b.z), C = V(c.x, c.y + h, c.z), Dq = V(d.x, d.y + h, d.z), C0 = V(c.x, c.y, c.z), D0 = V(d.x, d.y, d.z), uv = [0, 0, 1, 0, 1, 1, 0, 1];
    B.dark.quad(A, Bq, C, Dq, dk, uv); B.dark.quad(D0, C0, C, Dq, dk, uv); B.dark.quad(A, D0, Dq, Dq, dk, uv); B.dark.quad(Bq, C0, C, C, dk, uv);
    const up = V(0, 0.05, 0); B.pad.quad(A.clone().add(up), Bq.clone().add(up), C.clone().add(up), Dq.clone().add(up), white, [0, 0, 1, 0, 1, 2, 0, 2]);
    if (r.gap) { const g = T.gaps.find(q => Math.abs(q.d0 - r.d1 - 1) < 0.6); if (g) for (const d of [g.d0 - 0.7, g.d1 + 0.7]) { const c = trackAt(T, d, 0), p = T.pts[Math.floor(wrapDist(T, d) / T.sp) % T.n], fx = Math.sin(c.th), fz = Math.cos(c.th); flat(B.neon, c, fx, fz, 0.35, p.wall * 2, cA, c.y + 0.07); const l = trackAt(T, d, -p.wall), rt = trackAt(T, d, p.wall); B.dark.quad(V(l.x, l.y - 6, l.z), V(rt.x, rt.y - 6, rt.z), V(rt.x, rt.y, rt.z), V(l.x, l.y, l.z), new THREE.Color(0x5a5e6a), [0, 0, 1, 0, 1, 1, 0, 1]); } }
    for (const o of [3.5, 8.5]) { const c0 = trackAt(T, r.d0 - o, r.lat); flat(B.pad, c0, Math.sin(c0.th), Math.cos(c0.th), 3, r.w * 1.4, white, c0.y + 0.046); } // painted chevrons on the run-up
    for (const q of [[A, Dq], [Bq, C]]) { const mid = q[0].clone().add(q[1]).multiplyScalar(0.5), len = q[0].distanceTo(q[1]); M.compose(mid.add(V(0, 0.1, 0)), Q.setFromEuler(E.set(-Math.atan2(h, 8), a.th, 0, 'YXZ')), V(0.16, 0.16, len)); B.neon.add(unit, M, cA); }
  });

  // ---- Kerbs on the bends, and arrow boards on the outside wall before each one ----
  const kerbA = new THREE.Color(0xd8dde8).multiplyScalar(0.5), kerbB = cA.clone().multiplyScalar(0.65);
  if (typeof RS === 'undefined') for (let i = 0; i < T.n; i++) {
    const kk = T.pts[i].k; if (Math.abs(kk) < 1 / 95 || T.inSplit(i) || T.inGap(i) || T.inGap(i + 1)) continue; const ins = kk > 0 ? -1 : 1, col = i % 2 ? kerbA : kerbB;
    for (const sd of Math.abs(kk) > 1 / 50 ? [ins, -ins] : [ins]) { const lo = sd > 0 ? hw - 1.0 : -hw, hi = sd > 0 ? hw : -hw + 1.0; B.paint.quad(at(i, lo, 0.04), at(i, hi, 0.04), at(i + 1, hi, 0.04), at(i + 1, lo, 0.04), col, [0, 0, 1, 0, 1, 1, 0, 1]); }
  }
  const boardTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#0a0a12'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffb020'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#ffc23d'; for (let q = 0; q < 3; q++) { const x = 30 + q * 72; g.beginPath(); g.moveTo(x, 22); g.lineTo(x + 34, 22); g.lineTo(x + 66, 64); g.lineTo(x + 34, 106); g.lineTo(x, 106); g.lineTo(x + 32, 64); g.closePath(); g.fill(); } }, { clamp: true });
  const boardB = new GeoBatch(); let wasBend = false;
  for (let i = 0; i < T.n; i++) {
    const kk = T.pts[i].k, bend = Math.abs(kk) > 1 / 55;
    if (bend && !wasBend && !T.inTunnel(i) && !T.inSplit(i)) { const out = kk > 0 ? 1 : -1; for (const o of [3, 8, 13]) { const j = (i + o) % T.n, p = T.pts[j]; if (T.inTunnel(j) || under(j) || T.inGap(j)) continue; const c = at(j, out * (wl + 0.25), 1.5), w2 = 1.9;
      boardB.quad(V(c.x - p.tx * w2, c.y, c.z - p.tz * w2), V(c.x + p.tx * w2, c.y, c.z + p.tz * w2), V(c.x + p.tx * w2, c.y + 1.9, c.z + p.tz * w2), V(c.x - p.tx * w2, c.y + 1.9, c.z - p.tz * w2), white, [0, 0, 1, 0, 1, 1, 0, 1]); box(B.dark, c.x + p.rx * out * 0.15, c.y - 0.2, c.z + p.rz * out * 0.15, 0.2, 2.6, 0.2, p.th); } }
    wasBend = bend;
  }
  for (const bq of boardB0) { const c = bq[0], p = bq[1], w2 = 2.0, uvL = [1, 0, 0, 0, 0, 1, 1, 1], uvR = [0, 0, 1, 0, 1, 1, 0, 1]; // the tip of an island: arrows pointing both ways round it
    for (const sd of [-1, 1]) { const mx = c.x + p.rx * sd * w2 / 2 - p.tx * 0.2, mz = c.z + p.rz * sd * w2 / 2 - p.tz * 0.2; boardB.quad(V(mx - p.rx * w2 / 2, c.y, mz - p.rz * w2 / 2), V(mx + p.rx * w2 / 2, c.y, mz + p.rz * w2 / 2), V(mx + p.rx * w2 / 2, c.y + 1.4, mz + p.rz * w2 / 2), V(mx - p.rx * w2 / 2, c.y + 1.4, mz - p.rz * w2 / 2), white, sd < 0 ? uvL : uvR); } }
  if (boardB.count) { const bm = boardB.build(new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide, toneMapped: false })); kill.push(bm.geometry, boardTex); group.add(bm); }

  // ---- The start: grid slots painted on the road, and a stand full of people ----
  const dimWhite = new THREE.Color(0xdfe6f5).multiplyScalar(0.6);
  for (let sl = 0; sl < 8; sl++) { const c = trackAt(T, T.L - 9 - sl * 5.2 + 2.4, (sl % 2 ? 1 : -1) * 3.3), fx = Math.sin(c.th), fz = Math.cos(c.th); flat(B.neon, c, fx, fz, 0.22, 2.9, dimWhite, c.y + 0.036); for (const q of [-1.35, 1.35]) flat(B.neon, V(c.x - fz * q - fx * 0.7, 0, c.z + fx * q - fz * 0.7), fx, fz, 1.4, 0.2, dimWhite, c.y + 0.036); }
  if (!th.clouds && !lowDetail) {
    const i0 = T.n - 16, p = T.pts[i0];
    for (const sd of [1, -1]) {
      const lat = sd * (wl + 8), x = p.x + p.rx * lat, z = p.z + p.rz * lat; if (under(i0) || T.inTunnel(i0) || !clear(x, z, 6)) continue;
      placed.push({ x, z, r: 25 });
      for (let q = 0; q < 4; q++) { const c = at(i0, sd * (wl + 3.2 + q * 2.4)); box(B.dark, c.x, c.y + (1.3 + q * 1.5) / 2, c.z, 2.4, 1.3 + q * 1.5, 44, p.th); }
      const crowd = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#07080f'; g.fillRect(0, 0, w, h); for (let q = 0; q < 900; q++) { g.fillStyle = pick(th.win.concat(['#ffffff', hexCss(th.neonL), hexCss(th.neonR)])); g.globalAlpha = 0.5 + rnd() * 0.5; g.fillRect(rnd() * w, 4 + rnd() * (h - 10), 3, 4); } });
      const a = at(i0, sd * (wl + 2.0), 1.4), b2 = at(i0, sd * (wl + 11.6), 7.4), cg = new THREE.BufferGeometry(), L2 = 22;
      cg.setAttribute('position', new THREE.Float32BufferAttribute([a.x - p.tx * L2, a.y, a.z - p.tz * L2, a.x + p.tx * L2, a.y, a.z + p.tz * L2, b2.x + p.tx * L2, b2.y, b2.z + p.tz * L2, b2.x - p.tx * L2, b2.y, b2.z - p.tz * L2], 3));
      cg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); cg.setIndex([0, 1, 2, 0, 2, 3]); kill.push(cg, crowd);
      group.add(new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: crowd, side: THREE.DoubleSide, toneMapped: false })));
      const r0 = at(i0, sd * (wl + 8), 10.4); box(B.dark, r0.x, r0.y, r0.z, 11.5, 0.4, 46, p.th); box(B.neon, r0.x - p.rx * sd * 5.6, r0.y - 0.3, r0.z - p.rz * sd * 5.6, 0.2, 0.2, 46, p.th, sd > 0 ? cR : cL);
      for (const o of [-22, 0, 22]) { const c = at(i0, sd * (wl + 12.6)); box(B.dark, c.x + p.tx * o, c.y + 5.2, c.z + p.tz * o, 0.5, 10.4, 0.5, p.th); }
      break;
    }
  }

  // ---- Buildings: two rows each side. A tower may step back to a narrower top; roofs carry
  // plant, tanks, masts and billboards; some corners are edged in neon; some have a lit shopfront.
  const block = (x, z, w, h, d, ry, mi, baseY, tint) => {
    const c = Math.cos(ry), sn = Math.sin(ry), ux = w / fw, uz = d / fw, vh = h / fh, u0 = rnd(), v0 = rnd();
    const cn = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(q => V(x + q[0] * c + q[1] * sn, baseY, z - q[0] * sn + q[1] * c));
    for (let f = 0; f < 4; f++) { const a = cn[f], b = cn[(f + 1) % 4], uu = f % 2 ? uz : ux; B.bld[mi].quad(b, a, V(a.x, baseY + h, a.z), V(b.x, baseY + h, b.z), tint, [u0, v0, u0 + uu, v0, u0 + uu, v0 + vh, u0, v0 + vh]); }
    B.bld[mi].quad(V(cn[0].x, baseY + h, cn[0].z), V(cn[3].x, baseY + h, cn[3].z), V(cn[2].x, baseY + h, cn[2].z), V(cn[1].x, baseY + h, cn[1].z), tint, [0.001, 0.001, 0.002, 0.001, 0.002, 0.002, 0.001, 0.002]);
  };
  // The face of a front-row building, floor by floor: a fire escape up one column, balconies and air
  // conditioners in the bays, a pipe run, awnings over the shops and a sign standing out at the first floor.
  const awningCols = [0xb3402a, 0x2a7a8a, 0xc9a227, 0x6a2fa0, 0x2f6a4a, 0x8a2a4a].map(c => new THREE.Color(c));
  const facadeKit = (x, z, w, d, baseY, roofY, p, sd) => {
    const nx = -sd * p.rx, nz = -sd * p.rz, ry = Math.atan2(nx, nz), fx = x + nx * (w / 2 + 0.02), fz = z + nz * (w / 2 + 0.02), tx = p.tx, tz = p.tz;
    const cols = Math.max(1, Math.floor(d / 4)), colU = c => (c + 0.5) * d / cols - d / 2, street = p.y, topY = Math.min(roofY - 2, street + 34);
    const fe = cols > 1 && rnd() < 0.32 * KD ? (rnd() < 0.5 ? 0 : cols - 1) : -1, pipeU = rnd() < 0.28 * KD ? rr(-d / 2 + 0.6, d / 2 - 0.6) : null, balconies = rnd() < 0.45;
    for (let y = street + 4.4; y < topY; y += 4) for (let c = 0; c < cols; c++) {
      const u = colU(c), qx = fx + tx * u, qz = fz + tz * u, r1 = rnd();
      if (c === fe) { kitPut('fescape', qx, y - 0.4, qz, ry); continue; }
      if (balconies && r1 < 0.17 * KD) kitPut('balcony', qx, y - 0.3, qz, ry);
      else if (r1 < 0.32 * KD) { const o = rr(-1, 1); kitPut('ac', qx + tx * o, y + rr(-0.4, 0.9), qz + tz * o, ry); }
    }
    if (pipeU != null) for (let y = street; y < topY; y += 4) kitPut('pipes', fx + tx * pipeU, y, fz + tz * pipeU, ry);
    for (let c = 0; c < cols; c++) if (rnd() < 0.5 * KD) { const u = colU(c); kitPut('awning', fx + tx * u, street, fz + tz * u, ry, pick(awningCols), pick([cL, cR, cA, white])); }
    if (rnd() < 0.4 * KD) { const u = colU(rnd() * cols | 0) + rr(-1.2, 1.2); kitPut('blade', fx + tx * u, street + 4.2, fz + tz * u, ry, null, pick([cL, cR, cA])); }
  };
  const building = (x, z, w, h, d, ry, mi, baseY, road) => { // road: { p, sd } for a building in the front row
    const tint = new THREE.Color().setScalar(0.75 + rnd() * 0.5), c = Math.cos(ry), sn = Math.sin(ry), loc = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
    let top = baseY + h, tw = w, td = d; block(x, z, w, h, d, ry, mi, baseY, tint);
    if (h > 24 && rnd() < 0.55) { tw = w * rr(0.5, 0.75); td = d * rr(0.5, 0.75); const h2 = h * rr(0.25, 0.5); block(x, z, tw, h2, td, ry, mi, top, tint); box(B.neon, x, top + 0.15, z, w * 0.98, 0.2, d * 0.98, ry, pick([cL, cR, cA]).clone().multiplyScalar(0.7)); top += h2; }
    if (rnd() < 0.5) box(B.neon, x, top + 0.2, z, tw * 0.96, 0.25, td * 0.96, ry, pick([cL, cR, cA]).clone().multiplyScalar(0.8));
    if (KIT) { // the roof: air handlers, a water tank, now and then a mast
      for (let q = (tw > 7 ? 1 : 0) + (rnd() < 0.5 * KD ? 1 : 0); q > 0; q--) { const a = loc(rr(-tw * 0.28, tw * 0.28), rr(-td * 0.28, td * 0.28)); kitPut('hvac', a[0], top, a[1], ry + (rnd() < 0.5 ? 0 : Math.PI / 2)); }
      if (rnd() < 0.35 * KD && tw > 5) { const a = loc(tw * 0.25, -td * 0.25); kitPut('tank', a[0], top, a[1], rnd() * 3); }
      if (rnd() < 0.22 * KD) { const a = loc(-tw * 0.3, td * 0.3); kitPut('mast', a[0], top, a[1], rnd() * 3); }
    } else if (rnd() < 0.3) { box(B.dark, x, top + 4, z, 0.3, 8, 0.3, ry); box(B.neon, x, top + 8.2, z, 0.5, 0.5, 0.5, ry, new THREE.Color(0xff2b2b)); }
    if (!lowDetail && !KIT) {
      for (let q = 1 + (rnd() * 3 | 0); q > 0; q--) { const a = loc(rr(-tw * 0.35, tw * 0.35), rr(-td * 0.35, td * 0.35)); box(B.dark, a[0], top + 0.6, a[1], rr(1.2, 2.6), 1.2, rr(1.2, 2.6), ry); }
      if (rnd() < 0.25) { const a = loc(tw * 0.25, -td * 0.25); cyl(B.dark, a[0], top + 1.6, a[1], 1.3, 3.2); }
    }
    if (!lowDetail) {
      if (rnd() < 0.3) { const col = pick([cL, cR, cA]).clone().multiplyScalar(0.7); for (const q of [[-1, -1], [1, 1]]) { const a = loc(q[0] * w / 2, q[1] * d / 2); box(B.neon, a[0], baseY + h / 2, a[1], 0.24, h, 0.24, ry, col); } }
    }
    if (road && !T.inTunnel(road.i)) {
      const p = road.p, sd = road.sd, tx2 = -sd * p.rx, tz2 = -sd * p.rz; // toward the road
      if (KIT) facadeKit(x, z, w, d, baseY, baseY + h, p, sd);
      if (rnd() < 0.5) { M.compose(V(x + tx2 * (w / 2 + 0.08), p.y + 3.4, z + tz2 * (w / 2 + 0.08)), Q.setFromEuler(E.set(0, ry, 0)), V(0.12, 0.4, d * 0.9)); B.neon.add(unit, M, pick([cL, cR, cA]).clone().multiplyScalar(0.75)); }
      if (rnd() < 0.3 && !lowDetail) { const bw = Math.min(tw * 0.9, rr(6, 10)), bh = bw * 0.5, px = x + tx2 * (tw / 2 - 0.4), pz = z + tz2 * (tw / 2 - 0.4);
        for (const o of [-0.35, 0.35]) box(B.dark, px + p.tx * bw * o, top + 0.7, pz + p.tz * bw * o, 0.22, 1.4, 0.22, ry);
        sign(B.sign, V(px, top + 1.3, pz), -sd * p.tx, -sd * p.tz, bw, bh, rnd() * 8 | 0, false); }
    }
  };
  // ---- The landmark: one set piece per district, made from a picture by image-to-3D. Its ground is
  // claimed now so nothing else is built there; the model loads in its own file and appears when ready.
  const LMK = T.def.landmark;
  if (LMK) {
    let site = null;
    for (let o = 0; o < T.n && !site; o += 3) { const i = (Math.round(LMK.at * T.n) + o) % T.n, p = T.pts[i]; if (T.inTunnel(i) || T.inSplit(i) || Math.abs(p.k) > 1 / 120) continue;
      const lat = LMK.side * (p.wall + LMK.gap + LMK.r), x = p.x + p.rx * lat, z = p.z + p.rz * lat; if (clear(x, z, LMK.r + LMK.gap * 0.6) && free(x, z, LMK.r)) site = { x, z, p, y: th.clouds ? gy : Math.min(gy, p.y - 0.3), ry: Math.atan2(-LMK.side * p.rx, -LMK.side * p.rz) }; }
    if (site) {
      placed.push({ x: site.x, z: site.z, r: LMK.r + 3 }); flat(B.pool, V(site.x, 0, site.z), site.p.tx, site.p.tz, LMK.r * 2.6, LMK.r * 2.6, cA, site.y + 0.08); // light washing its base
      const addLM = () => { if (disposed || !window.MODELS || !window.MODELS[LMK.id]) return; const T0 = hyperTex(LMK.id);
        const mat = new THREE.MeshPhysicalMaterial({ map: T0.map || null, roughnessMap: T0.orm || null, metalnessMap: T0.orm || null, roughness: T0.orm ? 1 : 0.6, metalness: T0.orm ? 0.35 : 0.2, emissive: 0xffffff, emissiveMap: T0.map || null, emissiveIntensity: LMK.glow == null ? 0.3 : LMK.glow, envMapIntensity: 1.2 });
        const m = modelMesh(LMK.id, false, () => mat); m.position.set(site.x, site.y, site.z); m.rotation.y = site.ry; group.add(m); T.landmark = m; };
      if (typeof window !== 'undefined' && window.MODELS && window.MODELS[LMK.id]) addLM();
      else if (typeof document !== 'undefined') { const sc = document.createElement('script'); sc.src = 'assets/landmarks/' + LMK.id + '.js'; sc.onload = addLM; document.head.appendChild(sc); }
    }
  }
  const step = lowDetail ? 9 : 6;
  for (let row = 0; row < 2; row++) for (let i = 0; i < T.n; i += step) for (const s of [-1, 1]) {
    if (rnd() > th.density * (row ? 0.5 : 0.85)) continue;
    if (zJ && inJ(i)) continue; // no towers in the preserve
    const p = T.pts[i], w = rr(th.bW[0], th.bW[1]), d = rr(th.bW[0], th.bW[1]), h = lerp(th.bH[0], th.bH[1], Math.pow(rnd(), row ? 0.8 : 1.6)) * (row ? 1.35 : 1);
    const sb = row ? rr(34, 90) : rr(th.setback[0], th.setback[1]), lat = s * (wl + 1.6 + sb + d / 2), x = p.x + p.rx * lat, z = p.z + p.rz * lat, r = Math.max(w, d) * 0.62;
    if (!clear(x, z, r + 1.5) || !free(x, z, r)) continue;
    placed.push({ x, z, r });
    const baseY = th.clouds ? gy : Math.min(gy, p.y - 1), top = th.clouds ? p.y - gy + rr(10, 90) : h;
    building(x, z, w, top, d, p.th, rnd() * 3 | 0, baseY, row === 0 ? { p, sd: s, i } : null);
    if (row === 0 && rnd() < th.signs && !T.inTunnel(i)) { // a blade sign reaching toward the road, seen head-on as you drive
      const tall = rnd() < 0.6, sw = tall ? rr(1.6, 2.6) : rr(5, 9), shh = tall ? sw * 3.1 : sw * 0.6, y = p.y + rr(4, Math.max(5, Math.min(top - shh - 1, 22)));
      const edge = s * (wl + 1.6 + sb) - s * (sw / 2 + 0.2), c = V(p.x + p.rx * edge, y, p.z + p.rz * edge);
      sign(B.sign, c, p.rx, p.rz, sw, shh, (tall ? 8 : 0) + (rnd() * 8 | 0), tall);
    }
    if (row === 0 && rnd() < th.signs * 0.5) { // and one flat on the wall facing the road
      const sw = rr(5, Math.min(11, w * 0.8)), shh = sw * 0.6, y = p.y + rr(5, Math.max(6, Math.min(top - shh - 1, 28))), fl = s * (wl + 1.6 + sb - 0.2);
      sign(B.sign, V(p.x + p.rx * fl, y, p.z + p.rz * fl), -s * p.tx, -s * p.tz, sw, shh, rnd() * 8 | 0, false);
    }
  }
  // Holograms hanging in the air.
  const holos = JG ? (lowDetail ? 2 : 4) : lowDetail ? 6 : 15, adB = HAS_ART ? ART.ad.map(() => new GeoBatch()) : null;
  for (let q = 0; q < holos; q++) { const i = (q * T.n / holos + rnd() * 20) | 0, s = rnd() < 0.5 ? -1 : 1, p = T.pts[i % T.n], lat = s * (wl + rr(6, 26)), tall = rnd() < 0.5, w = tall ? rr(5, 8) : rr(14, 24), h = tall ? w * 3.1 : w * 0.6;
    if (T.inTunnel(i % T.n)) continue;
    if (adB && rnd() < 0.7) { const aw = rr(7, 12), ah = aw * 1.49, c = V(p.x + p.rx * lat, p.y + rr(8, 20), p.z + p.rz * lat), dx = p.rx * aw / 2, dz = p.rz * aw / 2; adB[rnd() * adB.length | 0].quad(V(c.x - dx, c.y, c.z - dz), V(c.x + dx, c.y, c.z + dz), V(c.x + dx, c.y + ah, c.z + dz), V(c.x - dx, c.y + ah, c.z - dz), white, [0, 0, 1, 0, 1, 1, 0, 1]); }
    else sign(B.holo, V(p.x + p.rx * lat, p.y + rr(9, 24), p.z + p.rz * lat), p.rx, p.rz, w, h, (tall ? 8 : 0) + (rnd() * 8 | 0), tall); }

  // ---- Each district's own furniture ----
  const D = th.decor;
  if (D === 'bazaar') {
    for (let i = 10; i < T.n; i += 26) { // strings of lanterns over the street
      if (T.inTunnel(i) || T.inSplit(i) || (zJ && inJ(i))) continue;
      const a = at(i, -wl, 6.4), b = at(i, wl, 6.4), p = T.pts[i];
      for (let q = 1; q < 12; q++) { const w = q / 12, sag = Math.sin(w * Math.PI) * 1.3; box(B.neon, lerp(a.x, b.x, w), a.y - sag, lerp(a.z, b.z, w), 0.42, 0.55, 0.42, p.th, q % 2 ? new THREE.Color(0xffb020) : new THREE.Color(0xff5ad0)); }
    }
    for (let i = 3; i < T.n; i += 7) for (const s of [-1, 1]) if (rnd() < 0.55) { // market stalls behind the wall
      if (zJ && inJ(i)) continue; const p = T.pts[i], lat = s * (wl + 1.9), x = p.x + p.rx * lat, z = p.z + p.rz * lat; if (!clear(x, z, 1.2) || !free(x, z, 1.6)) continue;
      box(B.dark, x, p.y + 1.5, z, 3.4, 3, 2.6, p.th); box(B.neon, x - p.rx * s * 1.2, p.y + 3.15, z - p.rz * s * 1.2, 3.6, 0.22, 0.5, p.th, pick([cL, cR, cA]));
    }
  }
  if (D === 'harbor') {
    const boxCols = [0xb3402a, 0x2a5fb3, 0x2f8f5a, 0xc9a227, 0xd8dde6, 0x7a3fa0].map(c => new THREE.Color(c));
    for (let i = 2; i < T.n; i += 5) for (const s of [-1, 1]) {
      if (rnd() > 0.6) continue; const p = T.pts[i], lat = s * (wl + rr(3, 13)), x = p.x + p.rx * lat, z = p.z + p.rz * lat;
      if (!clear(x, z, 4.5) || !free(x, z, 6.3)) continue; placed.push({ x, z, r: 6.3 });
      const n = 1 + (rnd() * 4 | 0); for (let q = 0; q < n; q++) box(B.paint, x, p.y + 1.3 + q * 2.62, z, 2.5, 2.6, 12.2, p.th + (rnd() - 0.5) * 0.06, pick(boxCols));
    }
    for (let q = 0; q < 4; q++) { // gantry cranes
      const i = (q * T.n / 4 + 30) | 0, p = T.pts[i % T.n], s = q % 2 ? 1 : -1, lat = s * (wl + 24), x = p.x + p.rx * lat, z = p.z + p.rz * lat; if (!clear(x, z, 8)) continue;
      for (const o of [-7, 7]) box(B.dark, x + p.tx * o, p.y + 19, z + p.tz * o, 1.4, 38, 1.4, p.th);
      box(B.dark, x, p.y + 38, z, 2, 2, 16, p.th); box(B.dark, x - p.rx * s * 14, p.y + 40, z - p.rz * s * 14, 44, 1.6, 2, p.th);
      box(B.neon, x - p.rx * s * 35, p.y + 41.2, z - p.rz * s * 35, 0.8, 0.8, 0.8, 0, new THREE.Color(0xff2b2b)); box(B.neon, x, p.y + 39.6, z, 1, 0.3, 16, p.th, cL);
    }
  }
  if (D === 'skyline') {
    for (let i = 0; i < T.n; i += 9) for (const s of [-1, 1]) { const c = at(i, s * (wl + 0.2), 1.9), p = T.pts[i]; box(B.dark, c.x, c.y, c.z, 0.16, 1.1, 0.16, p.th); }
    for (let q = 0; q < 9; q++) { const i = (q * T.n / 9) | 0, p = T.pts[i], lat = (q % 2 ? 1 : -1) * (wl + rr(30, 70)), x = p.x + p.rx * lat, z = p.z + p.rz * lat; if (!clear(x, z, 6)) continue;
      M.compose(V(x, gy + 90, z), Q.setFromEuler(E.set((rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3)), V(1.2, 190, 1.2)); B.neon.add(cylG, M, pick([cL, cR]).clone().multiplyScalar(0.35)); }
  }
  if (D === 'datacore') {
    for (let i = 4; i < T.n; i += 9) { if (T.inTunnel(i)) continue; const p = T.pts[i], c = at(i, 0, 15.5); box(B.dark, c.x, c.y, c.z, (wl + 7) * 2, 1.3, 2.2, p.th); box(B.neon, c.x, c.y - 0.72, c.z, (wl + 5) * 2, 0.12, 0.4, p.th, (i / 9 | 0) % 2 ? cL : cA);
      for (const s of [-1, 1]) { const q = at(i, s * (wl + 6.5), 7.8); box(B.dark, q.x, q.y, q.z, 0.9, 15.6, 0.9, p.th); } }
  }
  if (D === 'acid') {
    for (let q = 0; q < 26; q++) { const i = (rnd() * T.n) | 0, p = T.pts[i], s = rnd() < 0.5 ? -1 : 1, r = rr(4, 9), lat = s * (wl + r + rr(3, 26)), x = p.x + p.rx * lat, z = p.z + p.rz * lat;
      if (!clear(x, z, r + 1) || !free(x, z, r + 1)) continue; placed.push({ x, z, r: r + 1 }); const h = rr(7, 15);
      cyl(B.paint, x, p.y + h / 2 - 0.5, z, r, h, new THREE.Color(0x4a4d3a)); cyl(B.neon, x, p.y + h * 0.72, z, r * 1.01, 0.5, cL.clone().multiplyScalar(0.9)); cyl(B.dark, x, p.y + h + 0.2, z, r * 0.9, 0.5); }
    for (let q = 0; q < 12; q++) { const i = (rnd() * T.n) | 0, p = T.pts[i], s = rnd() < 0.5 ? -1 : 1, lat = s * (wl + rr(14, 60)), x = p.x + p.rx * lat, z = p.z + p.rz * lat; if (!clear(x, z, 3) || !free(x, z, 3)) continue; placed.push({ x, z, r: 3 });
      const h = rr(34, 70); cyl(B.dark, x, p.y + h / 2, z, 1.5, h); cyl(B.neon, x, p.y + h + 1.2, z, 1.7, 2.4, new THREE.Color(0xff7a1f)); cyl(B.neon, x, p.y + h * 0.6, z, 1.56, 0.6, new THREE.Color(0xff2b2b)); }
    for (const s of [-1, 1]) group.add(new THREE.Mesh(track(ribbonGeo(T, s * (wl + 1.1), s * (wl + 1.1), 1.7, 2.6, 0, 1, T.L / 6)), new THREE.MeshStandardMaterial({ color: s < 0 ? 0x6b6a2a : 0x7a4a22, roughness: 0.4, metalness: 0.8, side: THREE.DoubleSide })));
  }
  if (D === 'citadel') {
    for (let i = 8; i < T.n; i += 16) for (const s of [-1, 1]) { if (T.inTunnel(i)) continue; const p = T.pts[i], c = at(i, s * (wl + 2.2)); if (!clear(c.x + p.rx * s * 2, c.z + p.rz * s * 2, 0.5)) continue;
      box(B.dark, c.x, c.y + 8, c.z, 0.5, 16, 0.5, p.th); M.compose(V(c.x - p.rx * s * 0.1, c.y + 10, c.z - p.rz * s * 0.1), Q.setFromEuler(E.set(0, p.th, 0)), V(2.6, 9, 0.12)); B.neon.add(unit, M, (i / 16 | 0) % 2 ? cL : cR); }
    const c0 = at(0, 0, 26); const ring = new THREE.Mesh(track(new THREE.TorusGeometry(24, 0.32, 8, 64)), new THREE.MeshBasicMaterial({ color: th.accent, toneMapped: false })); ring.position.copy(c0); ring.rotation.y = T.pts[0].th; group.add(ring);
  }

  if (hasJ) { // ---- Rainforest: a wall of growth both sides, trees, ferns, glowing fungus, and the animals ----
    const ico0 = new THREE.IcosahedronGeometry(1, 0), ico1 = new THREE.IcosahedronGeometry(1, 1), trunkG = new THREE.CylinderGeometry(0.62, 1, 1, 10), cG = h => new THREE.Color(h);
    const warm = th.lava ? 1 : 0, bark = [0x3a2a1c, 0x44321f, 0x2e2418].map(cG), leafD = (warm ? [0x23381a, 0x2c4420, 0x1c2c16, 0x3a4a1e] : [0x16401f, 0x1d5226, 0x123619, 0x245c22]).map(cG);
    const leafL = (warm ? [0xb8c890, 0xd0b878, 0x9ab070] : [0xa8e0a0, 0xc8f0b0, 0x88d0a8, 0xe0f0a0]).map(cG), stone = [0x55524a, 0x47443d, 0x64605a].map(cG), pale = cG(0xcfd8c0);
    const blob = (x, y, z, sx, sy, sz, col, ry, g1) => { M.compose(V(x, y, z), Q.setFromEuler(E.set(0, ry || 0, 0)), V(sx, sy, sz)); B.paint.add(g1 || ico1, M, col); };
    const floorY = p => (p.y - gy > 2 ? gy : p.y - 0.12), raised = p => p.y - gy > 2;

    const stand = (frac, sd, off, r) => { // a spot beside the road at a share of the lap, or null where there is no room
      for (let o = 0; o < 40; o += 4) { const i = (Math.round((zJ ? lerp(zJ[0] + 0.02, zJ[1] - 0.03, frac) : frac) * T.n) + o) % T.n, p = T.pts[i]; if (T.inTunnel(i) || T.inSplit(i) || !inJ(i) || Math.abs(p.k) > 1 / 70) continue; const lat = sd * (p.wall + off), x = p.x + p.rx * lat, z = p.z + p.rz * lat; if (!clear(x, z, r) || !free(x, z, r)) continue; placed.push({ x, z, r }); return { x, z, sd, y: Math.min(gy, p.y - 0.2) + (raised(p) ? 0 : 0.1), ry: Math.atan2(-sd * p.rx, -sd * p.rz), p }; }
      return null; };
    // Pick where the animals and the waterfalls stand before the forest goes up: the wall of growth opens round each.
    const spotS = [[0.09, 1], [0.44, -1], [0.78, 1]].map(q => stand(q[0], q[1], 12.5, 11)), spotT = (th.lava ? [[0.33, -1], [0.9, -1]] : T.def.id === 'raptor' ? [[0.33, -1]] : zJ ? [[0.6, 1]] : []).map(q => stand(q[0], q[1], 9.5, 9)), spotF = th.falls ? [[0.14, 1], [0.36, -1], [0.58, 1], [0.93, -1]].map(q => stand(q[0], q[1], 11.5, 8)) : [];
    const spotR = []; // two stepped temples, wherever along the lap a clearing big enough turns up; chosen now so the wall of growth opens round them
    if (JK) for (const q of [[0.24, -1], [0.62, 1], [0.4, 1], [0.85, -1], [0.12, 1], [0.52, -1], [0.72, -1], [0.95, 1]]) { if (spotR.length >= 2) break; const st = stand(q[0], q[1], 13, 9); if (st) spotR.push(st); }
    // The wall of growth: two curtains of painted forest, the far one taller and dimmer. Each
    // keeps clear of the grandstand and of any other stretch of road, and tucks in on tight bends.
    const leafEdge = (g, w, h) => { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, 0); let x = 0, y = 40; g.lineTo(0, y); const r2 = mulberry(77); while (x < w) { const nx = Math.min(w, x + 8 + r2() * 26), ny = nx >= w ? 40 : 14 + r2() * 78; g.quadraticCurveTo((x + nx) / 2, Math.max(y, ny) + 22, nx, ny); x = nx; y = ny; } g.lineTo(w, 0); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; };
    const curtainTex = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#0c2414'; g.fillRect(0, 0, w, h); leafEdge(g, w, h); }, { aniso }); curtainTex.wrapS = THREE.MirroredRepeatWrapping; curtainTex.wrapT = THREE.ClampToEdgeWrapping; kill.push(curtainTex);
    if (HAS_ART) whenArt(artImage(ART.jungle.wall), () => { const c = curtainTex.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(artImage(ART.jungle.wall), 0, 0, c.width, c.height); leafEdge(g, c.width, c.height); curtainTex.needsUpdate = true; });
    const clearFar = (i, x, z, r) => { for (let j = 0; j < T.n; j += 2) { let dj = Math.abs(j - i); dj = Math.min(dj, T.n - dj); if (dj < 45) continue; const q = T.pts[j]; if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.wall + r) ** 2) return false; } return true; }; // clear of every other stretch of road; its own neighbours do not count
    const curtain = (sd, extra, hgt, tile, colour) => {
      const n = T.n, hs = new Float32Array(n), offs = new Float32Array(n), reps = Math.max(2, 2 * Math.round(T.L / tile / 2));
      for (let i = 0; i < n; i++) { const p = T.pts[i]; let off = p.wall + extra; if (p.k * sd < 0 && Math.abs(p.k) > 1e-4) off = Math.max(p.wall + 0.9, Math.min(off, 1 / Math.abs(p.k) - 2)); offs[i] = off;
        const x = p.x + p.rx * sd * off, z = p.z + p.rz * sd * off; hs[i] = inJ(i) && !T.inTunnel(i) && clearFar(i, x, z, 3) && free(x, z, 1) ? 1 : 0; }
      for (let pass = 0; pass < 4; pass++) { const c = hs.slice(); for (let i = 0; i < n; i++) hs[i] = Math.min(c[i], (c[(i + n - 1) % n] + c[i] + c[(i + 1) % n]) / 3); }
      const pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = [];
      for (let i = 0; i <= n; i++) { const j = i % n, p = T.pts[j], o = i * 6, q = i * 4, x = p.x + p.rx * sd * offs[j], z = p.z + p.rz * sd * offs[j], y0 = Math.min(gy, p.y - 1.2);
        pos[o] = x; pos[o + 1] = y0; pos[o + 2] = z; pos[o + 3] = x; pos[o + 4] = y0 + (p.y - y0 + hgt) * hs[j]; pos[o + 5] = z; uv[q] = uv[q + 2] = i / n * reps + (sd > 0 ? 0.37 : 0); uv[q + 1] = 0; uv[q + 3] = 1;
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
      group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: curtainTex, color: colour, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false })));
    };
    const tintN = cG(0xd8d8d8).lerp(cG(th.light), 0.25), tintF = cG(th.fog).lerp(cG(th.light), 0.3);
    for (const sd of [-1, 1]) { curtain(sd, 6.5, 15, 30, tintN); if (!lowDetail) curtain(sd, 15, 31, 52, tintF); }

    // Fronds: one drawn leaf, used for every fern and palm.
    const frondTex = canvasTex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.translate(w / 2, h); for (let q = 0; q < 26; q++) { const y = -6 - q * 9.4, len = Math.sin(Math.min(1, (q + 3) / 27) * Math.PI) * 58 + 4; for (const sd of [-1, 1]) { g.fillStyle = q % 2 ? '#bcbcbc' : '#ffffff'; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(sd * len * 0.6, y - 15, sd * len, y - 5); g.quadraticCurveTo(sd * len * 0.5, y + 3, 0, y + 6); g.fill(); } } g.fillStyle = '#8a8a70'; g.fillRect(-2, -h + 6, 4, h - 6); }, { clamp: true });
    const leafB = new GeoBatch();
    const frond = (bx, by, bz, ang, len, wd, rise, droop, col) => { const dx = Math.sin(ang), dz = Math.cos(ang), sx = dz * wd / 2, sz = -dx * wd / 2, mx = bx + dx * len * 0.5, my = by + rise, mz = bz + dz * len * 0.5, tx2 = bx + dx * len, ty = by + rise - droop, tz2 = bz + dz * len;
      leafB.quad(V(bx - sx * 0.5, by, bz - sz * 0.5), V(bx + sx * 0.5, by, bz + sz * 0.5), V(mx + sx, my, mz + sz), V(mx - sx, my, mz - sz), col, [0, 0, 1, 0, 1, 0.5, 0, 0.5]);
      leafB.quad(V(mx - sx, my, mz - sz), V(mx + sx, my, mz + sz), V(tx2 + sx * 0.7, ty, tz2 + sz * 0.7), V(tx2 - sx * 0.7, ty, tz2 - sz * 0.7), col, [0, 0.5, 1, 0.5, 1, 1, 0, 1]); };
    const fern = (x, y, z, sc) => { if (JK) { kitPut('jfern', x, y, z, rnd() * TAU, null, null, sc * rr(0.8, 1.1)); return; } const n = 5 + (rnd() * 3 | 0), a0 = rnd() * TAU, col = pick(leafL).clone().multiplyScalar(rr(0.5, 0.85)); for (let q = 0; q < n; q++) frond(x, y, z, a0 + q * TAU / n + rr(-0.3, 0.3), sc * rr(1.7, 2.5), sc * 1.0, sc * rr(0.7, 1.2), sc * rr(0.3, 0.7), col); };
    const palm = (x, y, z, h) => { if (JK) { kitPut('jpalm', x, y, z, rnd() * TAU, null, null, h / 9.2); return; } const lean = rr(-0.1, 0.1), la = rnd() * TAU, ex = x + Math.sin(la) * h * lean, ez = z + Math.cos(la) * h * lean, col = pick(bark);
      for (let q = 0; q < 4; q++) { const u = (q + 0.5) / 4, r = 0.44 - q * 0.05; M.compose(V(lerp(x, ex, u), y + h * u, lerp(z, ez, u)), Q.identity(), V(r, h / 4 + 0.15, r)); B.paint.add(cylG, M, col); }
      const a0 = rnd() * TAU, lc = pick(leafL).clone().multiplyScalar(rr(0.55, 0.8)); for (let q = 0; q < 9; q++) frond(ex, y + h, ez, a0 + q * TAU / 9, rr(4.4, 5.8), 2.0, rr(0.9, 2.1), rr(2.0, 3.6), lc); blob(ex, y + h - 0.2, ez, 0.6, 0.5, 0.6, col, 0, ico0); };
    const giant = (x, y, z, r, h) => { if (JK) { const tall = rnd() < 0.45, sc = h / (tall ? 30 : 22); kitPut(tall ? 'jtree2' : 'jtree', x, y, z, rnd() * TAU, null, null, sc);
        for (let q = 0; q < 3; q++) { const a = rnd() * TAU, d = rr(3, 7) * sc, vl = rr(4, 9) * sc; box(B.neon, x + Math.sin(a) * d, y + h * 0.85 - vl, z + Math.cos(a) * d, 0.3, 0.44, 0.3, 0, pick([cL, cR, cA])); } return; } // glowing pods on its vines
      const col = pick(bark);
      M.compose(V(x, y + h / 2, z), Q.identity(), V(r, h, r)); B.paint.add(trunkG, M, col);
      for (let q = 0; q < 6; q++) { const a = q * TAU / 6 + rr(-0.3, 0.3); M.compose(V(x + Math.sin(a) * r * 1.0, y + r * 0.8, z + Math.cos(a) * r * 1.0), Q.setFromEuler(E.set(0, a, 0)), V(0.45, r * 2.1, r * 1.5)); B.paint.add(ico0, M, col); } // buttress roots
      for (let q = 0; q < 5; q++) { const a = rnd() * TAU, d = q ? rr(0.6, 1.5) * r * 2 : 0; blob(x + Math.sin(a) * d, y + h + rr(-2, 3), z + Math.cos(a) * d, rr(4.5, 7.5), rr(2.6, 4), rr(4.5, 7.5), pick(leafD), rnd() * 3); }
      for (let q = 0; q < 7; q++) { const a = rnd() * TAU, d = rr(1.3, 3.4) * r, vl = rr(4, h * 0.5), vx = x + Math.sin(a) * d, vz = z + Math.cos(a) * d; box(B.paint, vx, y + h - 1 - vl / 2, vz, 0.09, vl, 0.09, 0, pick(leafD)); if (rnd() < 0.55) box(B.neon, vx, y + h - 1.2 - vl, vz, 0.3, 0.44, 0.3, 0, pick([cL, cR, cA])); } // vines; some end in a glowing pod
    };
    const shroom = (x, y, z, sc, col) => { if (JK) { kitPut('jshroom', x, y, z, rnd() * TAU, null, col, sc * 1.1); return; } cyl(B.paint, x, y + sc * 0.5, z, sc * 0.13, sc, pale); M.compose(V(x, y + sc, z), Q.identity(), V(sc * 0.6, sc * 0.3, sc * 0.6)); B.neon.add(ico1, M, col); };

    // Where the road splits: a row of giants down each island, with undergrowth round their feet.
    T.splitRanges.forEach(sr => { if (!inJ(sr[0] + 20)) return; for (let i = sr[0]; i < sr[1]; i++) { const p = T.pts[i % T.n]; if (p.mw < 2.2) continue;
      if (p.mw > 5 && (i - sr[0]) % 9 === 4) giant(p.x + p.rx * rr(-1, 1), p.y + 0.6, p.z + p.rz * rr(-1, 1), rr(1.5, 2.3), rr(17, 25));
      const lat = rr(-1, 1) * (p.mw - 1.3), x = p.x + p.rx * lat, z = p.z + p.rz * lat, r1 = rnd();
      if (r1 < 0.55) fern(x, p.y + 0.68, z, rr(0.8, 1.4)); else if (r1 < 0.7) { const col = pick([cL, cR, cA]); for (let q = 1 + (rnd() * 3 | 0); q > 0; q--) shroom(x + rr(-0.6, 0.6), p.y + 0.68, z + rr(-0.6, 0.6), rr(0.5, 1.2), col); } else if (r1 < 0.8) { if (JK) kitPut('jrock', x, p.y + 0.6, z, rnd() * TAU, null, null, rr(0.5, 0.9)); else blob(x, p.y + 0.9, z, rr(0.6, 1.3), rr(0.5, 0.9), rr(0.6, 1.3), pick(stone), rnd() * 3, ico0); } } });

    // The verges: ferns, palms, fungus and stones between the wall and the trees.
    const stp = lowDetail ? 4 : 2;
    for (let i = 0; i < T.n; i += stp) for (const sd of [-1, 1]) { const p = T.pts[i]; if (T.inTunnel(i) || !inJ(i)) continue;
      const r1 = rnd(), off = p.wall + rr(1.1, 5.4), x = p.x + p.rx * sd * off, z = p.z + p.rz * sd * off, y = floorY(p); if (!clear(x, z, 0.8) || !free(x, z, 0.6)) continue;
      if (r1 < 0.13 && free(x, z, 2.6)) { placed.push({ x, z, r: 2.6 }); palm(x, y - 0.2, z, rr(7, 12) + (raised(p) ? p.y - gy : 0)); }
      else if (raised(p)) continue; // nothing small shows beside a raised road
      else if (r1 < 0.5) fern(x, y, z, rr(0.8, 1.6));
      else if (r1 < 0.6) { const col = pick([cL, cR, cA]); for (let q = 1 + (rnd() * 3 | 0); q > 0; q--) shroom(x + rr(-0.7, 0.7), y, z + rr(-0.7, 0.7), rr(0.5, 1.4), col); const c = at(i, sd * (p.wall - 2.6)); flat(B.pool, c, p.tx, p.tz, 6, 6, col, p.y + 0.055); }
      else if (r1 < 0.67) { if (JK) kitPut('jrock', x, y - 0.1, z, rnd() * TAU, null, null, rr(0.6, 1.3)); else blob(x, y + 0.3, z, rr(0.7, 1.6), rr(0.5, 1.1), rr(0.7, 1.6), pick(stone), rnd() * 3, ico0); }
      else if (r1 < 0.71 && JK && free(x, z, 3)) { placed.push({ x, z, r: 3 }); kitPut('jlog', x, y, z, p.th + Math.PI / 2 + rr(-0.4, 0.4), null, null, rr(0.7, 1.1)); }
    }
    if (JK) { // ruins: stepped temples in clearings, broken pillars and gateways along the verges
      for (const st of spotR) kitPut('ruin_temple', st.x, st.y, st.z, st.ry + rr(-0.3, 0.3), null, null, rr(0.75, 0.95));
      for (let k = 0; k < (lowDetail ? 6 : 16); k++) { const i = (rnd() * T.n) | 0, p = T.pts[i], sd = rnd() < 0.5 ? -1 : 1; if (!inJ(i) || T.inTunnel(i) || raised(p)) continue;
        const off = p.wall + rr(2.5, 7), x = p.x + p.rx * sd * off, z = p.z + p.rz * sd * off; if (!clear(x, z, 1.6) || !free(x, z, 2.2)) continue; placed.push({ x, z, r: 2.2 });
        const arch = rnd() < 0.3; kitPut(arch ? 'ruin_arch' : 'ruin_pillar', x, floorY(p), z, arch ? p.th - Math.PI / 2 : rnd() * TAU, null, null, rr(0.8, 1.2)); }
    }
    // Vines slung across the road, with pods that glow.
    for (let i = 17; i < T.n; i += 31) { if (T.inTunnel(i) || T.inSplit(i) || under(i) || !inJ(i)) continue; const p = T.pts[i], a = at(i, -p.wall - 1, 9.5), b = at(i, p.wall + 1, 9.5), vc = pick(leafD);
      for (let q = 0; q < 16; q++) { const w0 = (q + 0.5) / 16, sag = Math.sin(w0 * Math.PI) * 2.2; box(B.paint, lerp(a.x, b.x, w0), a.y - sag, lerp(a.z, b.z, w0), (p.wall * 2 + 2) / 16 + 0.1, 0.14, 0.14, p.th, vc); if (q % 3 === 1) { box(B.paint, lerp(a.x, b.x, w0), a.y - sag - 0.6, lerp(a.z, b.z, w0), 0.06, 1.1, 0.06, p.th, vc); box(B.neon, lerp(a.x, b.x, w0), a.y - sag - 1.3, lerp(a.z, b.z, w0), 0.34, 0.5, 0.34, p.th, q % 2 ? cL : cR); } }
    }
    if (leafB.count) { const lm = leafB.build(new THREE.MeshStandardMaterial({ map: frondTex, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, emissive: 0x16301c, emissiveIntensity: 0.6 })); kill.push(lm.geometry, frondTex); group.add(lm); }

    // The big animals: built from joints, so necks and tails can sway.
    const hide = hex => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.16, roughness: 0.85, metalness: 0.05, flatShading: true });
    const markMat = new THREE.MeshBasicMaterial({ color: th.accent, toneMapped: false }), markMat2 = new THREE.MeshBasicMaterial({ color: th.neonL, toneMapped: false }); // markings that glow, so the big shapes read in the dark
    const segG = track(new THREE.CylinderGeometry(0.78, 1, 1, 8)); segG.rotateX(Math.PI / 2); segG.translate(0, 0, 0.5); // a tapered joint: base at the origin, pointing +z
    const icoG = track(new THREE.IcosahedronGeometry(1, 1)), boxG = track(new THREE.BoxGeometry(1, 1, 1)), legG = track(new THREE.CylinderGeometry(1, 0.8, 1, 8)), fangG = track(new THREE.ConeGeometry(1, 1, 5));
    const part = (parent, geo, mat, x, y, z, sx, sy, sz, rx) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); if (rx) o.rotation.x = rx; parent.add(o); return o; };
    const chain = (parent, mat, x, y, z, n, len, r0, r1, pitch0, bend, yaw, mark) => { // n joints, each bent a little more than the last
      const joints = []; let par = parent;
      for (let q = 0; q < n; q++) { const j = new THREE.Group(); j.position.set(q ? 0 : x, q ? 0 : y, q ? len : z); j.rotation.set(q ? bend : pitch0, q ? 0 : (yaw || 0), 0); par.add(j); const r = lerp(r0, r1, q / n); part(j, segG, mat, 0, 0, 0, r, r, len * 1.1); if (mark) part(j, boxG, mark, 0, r * 0.93, len * 0.5, 0.2, 0.1, len * 0.55); joints.push(j); par = j; }
      return joints; };
    const eyeMat = new THREE.MeshBasicMaterial({ color: th.accent, toneMapped: false });
    const DK = typeof modelGeo === 'function' && !!modelGeo('dino:sauro_body'); // the animals sculpted in Blender are loaded
    const dinoHide = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.72, metalness: 0.05, emissive: 0x141810 }), dinoTooth = new THREE.MeshStandardMaterial({ color: 0xf0e8d0, roughness: 0.5 });
    const dinoMat = n => n === 'eye' ? eyeMatD : n === 'tooth' ? dinoTooth : dinoHide, eyeMatD = new THREE.MeshBasicMaterial({ color: th.accent, toneMapped: false });
    const piece = (name, parent, rel) => { const geo = modelGeo('dino:' + name), pv = geo.userData.meta.pivot || [0, 0, 0], g2 = new THREE.Group(); g2.position.set(pv[0] - (rel ? rel[0] : 0), pv[1] - (rel ? rel[1] : 0), pv[2] - (rel ? rel[2] : 0)); g2.add(new THREE.Mesh(geo, geo.userData.mats.map(dinoMat))); parent.add(g2); return g2; };
    const sauropod = (x, y, z, ry, sc, ph) => { // a long-neck browsing over the road
      if (DK) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(sc); piece('sauro_body', g); const neck = piece('sauro_neck', g), tail = piece('sauro_tail', g); group.add(g);
        animPre.push(time => { neck.rotation.x = Math.sin(time * 0.35 + ph) * 0.06; neck.rotation.y = Math.sin(time * 0.27 + ph) * 0.2; tail.rotation.y = Math.sin(time * 0.8 + ph) * 0.14; }); return; }
      const g = new THREE.Group(), m = hide(pick([0x6f8f6a, 0x7f9a80, 0x8a8a62])), m2 = hide(0xb5b58a); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(sc);
      part(g, icoG, m, 0, 7.4, 0, 2.5, 2.3, 4.4); part(g, icoG, m2, 0, 6.5, 0.2, 2.1, 1.6, 3.8);
      for (const q of [[1.5, 2.6], [-1.5, 2.6], [1.5, -2.4], [-1.5, -2.4]]) part(g, legG, m, q[0], 3.1, q[1], 0.85, 6.2, 0.85);
      const neck = chain(g, m, 0, 8.6, 3.4, 8, 2.0, 1.25, 0.42, -0.78, 0.16, 0, markMat), tail = chain(g, m, 0, 7.6, -3.6, 7, 2.3, 1.5, 0.12, -0.3, -0.05, Math.PI, markMat);
      for (const sd of [-1, 1]) for (let q = 0; q < 4; q++) part(g, boxG, markMat2, sd * (2.25 - Math.abs(q - 1.5) * 0.22), 8.3 - Math.abs(q - 1.5) * 0.25, -2.4 + q * 1.6, 0.1, 1.5, 0.3);
      const head = new THREE.Group(); head.position.z = 2.0; head.rotation.x = 0.35; neck[7].add(head); part(head, boxG, m, 0, 0.05, 0.75, 0.95, 0.75, 1.7); part(head, boxG, m2, 0, -0.3, 0.9, 0.8, 0.25, 1.4);
      for (const sd of [-1, 1]) part(head, icoG, eyeMat, sd * 0.5, 0.2, 0.9, 0.1, 0.1, 0.1);
      group.add(g);
      animPre.push(time => { neck[0].rotation.x = -0.78 + Math.sin(time * 0.35 + ph) * 0.07; neck.forEach((j, q) => { if (q) j.rotation.y = Math.sin(time * 0.5 + ph + q * 0.6) * 0.045; }); tail.forEach((j, q) => { if (q) j.rotation.y = Math.sin(time * 0.8 + ph + q * 0.7) * 0.07; }); head.rotation.y = Math.sin(time * 0.27 + ph) * 0.3; });
    };
    const tyrant = (x, y, z, ry, sc, ph) => { // the big hunter, looking down over the trees with its jaw working
      if (DK) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(sc); piece('tyrant_body', g); const tail = piece('tyrant_tail', g), head = piece('tyrant_head', g), jaw = piece('tyrant_jaw', head, modelGeo('dino:tyrant_head').userData.meta.pivot); group.add(g);
        animPre.push(time => { head.rotation.y = Math.sin(time * 0.5 + ph) * 0.35; head.rotation.x = Math.sin(time * 0.9 + ph) * 0.05; jaw.rotation.x = Math.pow(Math.max(0, Math.sin(time * 0.7 + ph * 2)), 3) * 0.5; tail.rotation.y = Math.sin(time * 1.1 + ph) * 0.12; }); return; }
      const g = new THREE.Group(), m = hide(0x7a5644), m2 = hide(0xa88462), tooth = hide(0xf0e8d0); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(sc);
      const torso = new THREE.Group(); torso.position.set(0, 6.4, 0); torso.rotation.x = -0.28; g.add(torso);
      part(torso, icoG, m, 0, 0, 0, 1.7, 1.9, 3.3); part(torso, icoG, m2, 0, -0.5, 0.4, 1.4, 1.4, 2.7);
      for (const sd of [-1, 1]) { part(g, legG, m, sd * 1.2, 4.4, -0.4, 0.95, 3.6, 1.2, 0.35); part(g, legG, m, sd * 1.2, 1.5, 0.1, 0.55, 3.2, 0.6, -0.3); part(g, boxG, m, sd * 1.2, 0.25, 0.7, 1.1, 0.5, 2.2); part(torso, legG, m, sd * 1.25, -0.6, 2.4, 0.2, 1.1, 0.2, 1.1); }
      const tail = chain(torso, m, 0, 0.1, -2.8, 6, 2.0, 1.25, 0.12, 0.2, -0.04, Math.PI, markMat), neck = chain(torso, m, 0, 0.7, 2.6, 2, 1.5, 1.25, 1.0, -0.5, 0.25);
      for (const sd of [-1, 1]) for (let q = 0; q < 4; q++) part(torso, boxG, markMat, sd * (1.56 - Math.abs(q - 1.5) * 0.2), 0.7 - Math.abs(q - 1.5) * 0.2, -1.8 + q * 1.2, 0.1, 1.3, 0.26);
      const head = new THREE.Group(); head.position.z = 1.4; head.rotation.x = 0.75; neck[1].add(head);
      part(head, boxG, m, 0, 0.35, 1.5, 1.7, 1.35, 3.3); part(head, boxG, m, 0, 1.05, 0.5, 1.5, 0.5, 1.2);
      const jaw = new THREE.Group(); jaw.position.set(0, -0.3, 0.2); head.add(jaw); part(jaw, boxG, m2, 0, -0.3, 1.35, 1.5, 0.5, 2.9);
      for (let q = 0; q < 7; q++) for (const sd of [-1, 1]) { part(head, fangG, tooth, sd * 0.72, -0.46, 0.6 + q * 0.38, 0.11, 0.36, 0.11, Math.PI); part(jaw, fangG, tooth, sd * 0.62, 0.1, 0.55 + q * 0.36, 0.09, 0.28, 0.09); }
      for (const sd of [-1, 1]) part(head, icoG, eyeMat, sd * 0.86, 0.75, 1.3, 0.14, 0.14, 0.14);
      group.add(g);
      animPre.push(time => { head.rotation.y = Math.sin(time * 0.5 + ph) * 0.35; torso.rotation.x = -0.28 + Math.sin(time * 0.9 + ph) * 0.03; jaw.rotation.x = Math.pow(Math.max(0, Math.sin(time * 0.7 + ph * 2)), 3) * 0.55; tail.forEach((j, q) => { if (q) j.rotation.y = Math.sin(time * 1.1 + ph + q * 0.7) * 0.09; }); });
    };
    spotS.forEach((st, n) => { if (st) sauropod(st.x, st.y, st.z, st.ry + rr(-0.15, 0.15), raised(st.p) ? 1.5 + (st.p.y - gy) / 16 : 1.5, n * 2.1); });
    spotT.forEach((st, n) => { if (st) tyrant(st.x, st.y, st.z, st.ry + rr(-0.2, 0.2), 1.9, n * 1.7 + 0.6); });

    if (th.falls) { // water coming down the cliffs behind the trees
      const ft = canvasTex(64, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let q = 0; q < 90; q++) { const x = rnd() * w, y = rnd() * h, len = 30 + rnd() * 90; g.strokeStyle = 'rgba(' + (190 + rnd() * 65 | 0) + ',240,255,' + (0.15 + rnd() * 0.5) + ')'; g.lineWidth = 1 + rnd() * 3; for (const o of [0, -h, h]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + (rnd() - 0.5) * 3, y + o + len); g.stroke(); } } }), fb = new GeoBatch();
      spotF.forEach(st => { if (!st) return; const q = [0, st.sd], p = st.p, top = p.y + 44, w2 = 7, bx = st.x + q[1] * p.rx * 2.5, bz = st.z + q[1] * p.rz * 2.5;
        box(B.paint, bx, (st.y + top) / 2, bz, 6, top - st.y + 4, 22, p.th, pick(stone).clone().multiplyScalar(0.6)); for (let k2 = 0; k2 < 5; k2++) blob(bx + p.tx * rr(-10, 10), top + rr(0, 3), bz + p.tz * rr(-10, 10), rr(4, 7), rr(2.5, 4), rr(4, 7), pick(leafD), rnd() * 3);
        fb.quad(V(st.x - p.tx * w2, st.y, st.z - p.tz * w2), V(st.x + p.tx * w2, st.y, st.z + p.tz * w2), V(st.x + p.tx * w2, top, st.z + p.tz * w2), V(st.x - p.tx * w2, top, st.z - p.tz * w2), white, [0, 0, 2, 0, 2, 1.6, 0, 1.6]);
        const c = trackAt(T, p.d, q[1] * (p.wall - 3)); flat(B.pool, c, p.tx, p.tz, 16, 8, cL, p.y + 0.055); });
      if (fb.count) { const fm = fb.build(new THREE.MeshBasicMaterial({ map: ft, color: 0xbfe8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); fm.renderOrder = 2; kill.push(fm.geometry, ft); group.add(fm); animPre.push(time => { ft.offset.y = (time * 0.55) % 1; }); }
    }
    if (th.lava) { // the volcano on the skyline, with lava running down it
      const a0 = rnd() * TAU, vx = T.cx + Math.sin(a0) * 860, vz = T.cz + Math.cos(a0) * 860, R0 = 330, H0 = 300, rt0 = 56;
      const cone = new THREE.Mesh(track(new THREE.CylinderGeometry(rt0, R0, H0, 28, 1, true)), new THREE.MeshBasicMaterial({ color: 0x120705, fog: false })); cone.position.set(vx, gy + H0 / 2 - 6, vz); cone.renderOrder = -8; group.add(cone);
      const lb = new GeoBatch(), hot = cG(0xff6a1f);
      for (let q = 0; q < 7; q++) { let a = a0 + Math.PI + rr(-1.3, 1.3); const pt = u => { const r = lerp(rt0, R0, u) + 1.5; return V(vx + Math.sin(a) * r, gy + H0 * (1 - u) - 6, vz + Math.cos(a) * r); }, len = rr(0.35, 0.95);
        for (let k2 = 0; k2 < 8; k2++) { const u0 = k2 / 8 * len, u1 = (k2 + 1) / 8 * len, p0 = pt(u0), wd = 5 + u0 * 14; a += rr(-0.05, 0.05); const p1 = pt(u1), sx = Math.cos(a) * wd, sz = -Math.sin(a) * wd; lb.quad(V(p0.x - sx, p0.y, p0.z - sz), V(p0.x + sx, p0.y, p0.z + sz), V(p1.x + sx, p1.y, p1.z + sz), V(p1.x - sx, p1.y, p1.z - sz), hot.clone().multiplyScalar(1 - u0 * 0.6), [0, 0, 1, 0, 1, 1, 0, 1]); } }
      const lm = lb.build(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, toneMapped: false })); lm.renderOrder = -7; kill.push(lm.geometry); group.add(lm);
      const glow = new THREE.Mesh(track(new THREE.PlaneGeometry(420, 300)), new THREE.MeshBasicMaterial({ map: tx.dot, color: 0xff5a1f, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); glow.position.set(vx, gy + H0 + 20, vz); glow.renderOrder = -7.5; group.add(glow);
      animPre.push((time, cam) => { glow.lookAt(cam.x, glow.position.y, cam.z); glow.material.opacity = 0.62 + Math.sin(time * 1.7) * 0.1 + Math.sin(time * 5.3) * 0.04; lm.material.color.setScalar(0.85 + Math.sin(time * 2.1) * 0.15); });
    }
    ico0.dispose(); ico1.dispose(); trunkG.dispose();
  }
  if (D === 'sky') { // ---- Sky Land: the road rides on rock hung in the air; islands float all round, some with towns on them
    const coneG = new THREE.ConeGeometry(1, 1, 10), ico0 = new THREE.IcosahedronGeometry(1, 0), ico1 = new THREE.IcosahedronGeometry(1, 1), octG = new THREE.OctahedronGeometry(1, 0);
    const cC = h => new THREE.Color(h), rock = [0x4a4f5e, 0x565a66, 0x3e4250, 0x5e5a52].map(cC), moss = [0x2f6a3a, 0x3f7a3a, 0x2a5a40, 0x4a7a34].map(cC), leaf = [0x2f8a4a, 0x3fa060, 0x5a9a3a, 0x2a7a6a, 0x7a5aa0].map(cC), bark = cC(0x4a3a2a);
    const put = (g, x, y, z, sx, sy, sz, rx, ry, col, batch) => { M.compose(V(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, 0)), V(sx, sy, sz)); (batch || B.paint).add(g, M, col); };
    const tree = (x, y, z, h) => { if (SK) { kitPut('sky_tree', x, y, z, rnd() * TAU, null, null, h / 6.5); return; } const w = h / 6; put(cylG, x, y + h * 0.35, z, 0.22 * w, h * 0.7, 0.22 * w, 0, 0, bark); for (let q = 0; q < 3; q++) put(ico1, x + rr(-0.5, 0.5) * w, y + h * (0.68 + q * 0.13), z + rr(-0.5, 0.5) * w, h * (0.3 - q * 0.06), h * (0.22 - q * 0.04), h * (0.3 - q * 0.06), 0, rnd() * 3, pick(leaf)); };
    const SK = !!(KIT && typeof modelGeo === 'function' && modelGeo('kit:sky_island')); // the Sky Land kit from Blender is loaded
    const warm = [0xffd98a, 0xffc07a, 0xfff0c0].map(cC), roofs = [0xa0402e, 0x2e6a8a, 0x6a3a8a, 0x3a7a4a, 0x8a6a2a].map(cC);
    const crystal = (x, y, z, h) => { put(octG, x, y + h * 0.5, z, h * 0.22, h * 0.5, h * 0.22, rr(-0.2, 0.2), rnd() * 3, pick([cL, cR, cA]).clone().multiplyScalar(0.9), B.neon); };

    // The road's underside: a chain of hanging rock, one cone under every stretch, stones dropping off it.
    for (let i = 0; i < T.n; i += 5) {
      if (T.inGap(i) || T.inGap(i + 3)) continue;
      const p = T.pts[i], r = p.wall + rr(1, 3), h = rr(8, 22);
      if (SK) kitPut('sky_under', p.x + p.rx * rr(-2, 2), p.y - 1.05, p.z + p.rz * rr(-2, 2), rnd() * TAU, null, null, [r, h, r]); // layered rock, stretched to fit
      else put(coneG, p.x + p.rx * rr(-2, 2), p.y - 1.1 - h / 2, p.z + p.rz * rr(-2, 2), r, h, r, Math.PI, rnd() * 3, pick(rock));
      if (rnd() < 0.35) put(ico0, p.x + p.rx * rr(-r, r) * 0.6, p.y - h - rr(3, 8), p.z + p.rz * rr(-r, r) * 0.6, rr(0.8, 2), rr(0.8, 2), rr(0.8, 2), rnd(), rnd() * 3, pick(rock));
    }
    // The rim: moss and the odd small tree between the wall and the drop.
    for (let i = 0; i < T.n; i += 3) for (const sd of [-1, 1]) {
      if (T.inGap(i) || T.inGap(i + 2) || T.inTunnel(i)) continue; const p = T.pts[i], r1 = rnd();
      if (r1 < 0.3) put(ico1, p.x + p.rx * sd * (p.wall + 1.1), p.y - 0.85, p.z + p.rz * sd * (p.wall + 1.1), rr(0.7, 1.4), rr(0.4, 0.8), rr(0.9, 1.8), 0, p.th, pick(moss));
      else if (r1 < 0.36 && !lowDetail) tree(p.x + p.rx * sd * (p.wall + 1.8), p.y - 1, p.z + p.rz * sd * (p.wall + 1.8), rr(4, 7));
      else if (r1 < 0.39) crystal(p.x + p.rx * sd * (p.wall + 1.4), p.y - 1, p.z + p.rz * sd * (p.wall + 1.4), rr(1.2, 2.6));
      else if (r1 < 0.43 && SK) kitPut('sky_lantern', p.x + p.rx * sd * (p.wall + 1.0), p.y - 1, p.z + p.rz * sd * (p.wall + 1.0), Math.atan2(-sd * p.rx, -sd * p.rz), null, pick(warm));
    }
    // Islands: a grassy top on an upturned cone of rock, a lit band where the lift engines sit, and things on top.
    const fallTex = canvasTex(64, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let q = 0; q < 80; q++) { const x = rnd() * w, y = rnd() * h, len = 30 + rnd() * 90; g.strokeStyle = 'rgba(' + (190 + rnd() * 65 | 0) + ',240,255,' + (0.15 + rnd() * 0.5) + ')'; g.lineWidth = 1 + rnd() * 3; for (const o of [0, -h, h]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + (rnd() - 0.5) * 3, y + o + len); g.stroke(); } } }), fb = new GeoBatch();
    const island = (x, y, z, r, town) => {
      if (SK) { kitPut('sky_island', x, y, z, rnd() * TAU, null, null, r / 10); cyl(B.neon, x, y - r * 0.45, z, r * 0.86, 0.35, pick([cL, cR]).clone().multiplyScalar(0.85)); put(ico0, x, y - r * 1.82, z, 0.5 + r * 0.05, 0.9 + r * 0.08, 0.5 + r * 0.05, 0, 0, cA, B.neon); } // layered rock from Blender, the lift band, the glow at the tip
      else {
      put(cylG, x, y - 0.7, z, r, 1.4, r * rr(0.85, 1.05), 0, rnd() * 3, pick(moss));
      put(coneG, x, y - 1.4 - r * 0.9, z, r * 1.02, r * 1.8, r * 1.02, Math.PI, rnd() * 3, pick(rock));
      for (let q = 0; q < 3; q++) put(ico0, x + rr(-0.4, 0.4) * r, y - r * rr(1.9, 2.6), z + rr(-0.4, 0.4) * r, r * rr(0.12, 0.25), r * rr(0.18, 0.35), r * rr(0.12, 0.25), rnd(), rnd() * 3, pick(rock));
      cyl(B.neon, x, y - 1.4 - r * 0.45, z, r * 0.79, 0.35, pick([cL, cR]).clone().multiplyScalar(0.85));
      put(ico0, x, y - 1.4 - r * 1.8, z, 0.5 + r * 0.05, 0.9 + r * 0.08, 0.5 + r * 0.05, 0, 0, cA, B.neon); // the glow at the tip
      }
      const spot = () => { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.7; return [x + Math.sin(a) * d, z + Math.cos(a) * d]; };
      if (SK && r < 16) { // a hamlet: cottages, now and then a shrine, lanterns between them
        for (let q = town ? 2 + (rnd() * 3 | 0) : (rnd() < 0.5 ? 1 : 0); q > 0; q--) { const sp = spot(); kitPut('sky_house', sp[0], y, sp[1], rnd() * TAU, pick(roofs), pick(warm), rr(0.8, 1.1)); }
        if (r > 7 && rnd() < 0.6) { const sp = spot(); kitPut('sky_shrine', sp[0], y, sp[1], rnd() * TAU, pick(roofs), pick([cL, cR, cA]), rr(0.8, 1.1)); }
        for (let q = 1 + (rnd() * 3 | 0); q > 0; q--) { const sp = spot(); kitPut('sky_lantern', sp[0], y, sp[1], rnd() * TAU, null, pick(warm)); }
      } else if (town && !lowDetail) { const n = 1 + (rnd() * 3 | 0); for (let q = 0; q < n; q++) { const sp = spot(), bw = rr(4, Math.min(10, r * 0.6)); building(sp[0], sp[1], bw, rr(10, 34), bw * rr(0.7, 1.2), rnd() * 3, rnd() * 3 | 0, y, null); } if (SK) for (let q = 2 + (rnd() * 4 | 0); q > 0; q--) { const sp = spot(); kitPut('sky_house', sp[0], y, sp[1], rnd() * TAU, pick(roofs), pick(warm), rr(1.0, 1.4)); } }
      for (let q = town ? 2 : 2 + (rnd() * 4 | 0); q > 0; q--) { const sp = spot(); tree(sp[0], y, sp[1], rr(4, 9)); }
      if (rnd() < 0.6) for (let q = 1 + (rnd() * 2 | 0); q > 0; q--) { const sp = spot(); crystal(sp[0], y, sp[1], rr(1.5, 4)); }
      if (r > 8 && rnd() < 0.55) { const a = rnd() * TAU, ex = x + Math.sin(a) * r * 0.98, ez = z + Math.cos(a) * r * 0.98, tx = Math.cos(a), tz = -Math.sin(a), w2 = rr(1.2, 2.6), bot = y - rr(55, 90); // water over the edge, falling into the cloud
        fb.quad(V(ex - tx * w2, bot, ez - tz * w2), V(ex + tx * w2, bot, ez + tz * w2), V(ex + tx * w2, y - 0.1, ez + tz * w2), V(ex - tx * w2, y - 0.1, ez - tz * w2), white, [0, 0, 1, 0, 1, 2.4, 0, 2.4]); }
    };
    for (let q = 0; q < (lowDetail ? 16 : 30); q++) { // near islands, both sides of the road, above and below it
      const i = (rnd() * T.n) | 0, p = T.pts[i], sd = rnd() < 0.5 ? -1 : 1, r = rr(4, 13), lat = sd * (p.wall + r + rr(10, 120)), x = p.x + p.rx * lat, z = p.z + p.rz * lat;
      if (!clear(x, z, r + 6) || !free(x, z, r + 3)) continue; placed.push({ x, z, r: r + 3 }); island(x, p.y + rr(-26, 30), z, r, r > 9 && rnd() < 0.5);
    }
    for (let q = 0; q < 10; q++) { // big far islands with towns on them
      const a = q * TAU / 10 + rr(-0.2, 0.2), d = rr(330, 520), x = T.cx + Math.sin(a) * d, z = T.cz + Math.cos(a) * d, r = rr(18, 36);
      if (!clear(x, z, r + 10) || !free(x, z, r)) continue; placed.push({ x, z, r }); island(x, rr(-10, 60), z, r, true);
    }
    if (fb.count) { const fm = fb.build(new THREE.MeshBasicMaterial({ map: fallTex, color: 0xbfe8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); fm.renderOrder = 2; kill.push(fm.geometry, fallTex); group.add(fm); animPre.push(time => { fallTex.offset.y = (time * 0.5) % 1; }); }

    // Airships on slow circles, their envelopes lit along the seams.
    const shipMat = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.55, metalness: 0.3 }), shipDark = new THREE.MeshStandardMaterial({ color: 0x1a1e2c, roughness: 0.5, metalness: 0.6 });
    const AS = typeof modelGeo === 'function' && modelGeo('craft:airship');
    for (let q = 0; q < (lowDetail ? 2 : 4) && AS; q++) { // the airship modelled in Blender, its two propellers turning
      const sh = new THREE.Group(), sc = rr(1.2, 2.2), glow = new THREE.MeshBasicMaterial({ color: q % 2 ? th.neonL : th.neonR, toneMapped: false }), warmM = new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false });
      const canvasM = new THREE.MeshStandardMaterial({ color: new THREE.Color().setScalar(tune.sky_kit_light), vertexColors: true, roughness: 0.65, metalness: 0.05, side: THREE.DoubleSide, emissive: 0x15171c }), cg = tune.sky_kit_glow.toFixed(3);
      canvasM.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * ' + cg + ';'); }; canvasM.customProgramCacheKey = () => 'skyglow' + cg;
      const finM = new THREE.MeshStandardMaterial({ color: th.accent, roughness: 0.5, metalness: 0.2 });
      const mf = n => n === 'canvas' ? canvasM : n === 'glowpanel' ? (q % 2 ? glow : warmM) : n === 'paint' ? finM : n === 'bark' ? new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 0.7, vertexColors: true }) : shipDark;
      sh.add(modelMesh('craft:airship', false, mf)); const props = [];
      for (const pp of AS.userData.meta.props) { const pr = modelMesh('craft:airship_prop', false, () => shipMat); pr.position.set(pp[0], pp[1], pp[2]); sh.add(pr); props.push(pr); }
      sh.scale.setScalar(sc); group.add(sh); const R0 = rr(220, 420), y0 = rr(50, 110), ph = rnd() * TAU, sp = rr(0.012, 0.025) * (q % 2 ? 1 : -1);
      animPre.push(time => { const a = ph + time * sp; sh.position.set(T.cx + Math.sin(a) * R0, y0 + Math.sin(time * 0.3 + ph) * 2, T.cz + Math.cos(a) * R0); sh.rotation.y = a + (sp > 0 ? Math.PI / 2 : -Math.PI / 2); props.forEach((pr, k) => { pr.rotation.z = time * 9 * (k ? -1 : 1); }); });
    }
    for (let q = 0; q < (lowDetail ? 2 : 4) && !AS; q++) {
      const sh = new THREE.Group(), sc = rr(1.2, 2.2), env = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), shipMat); env.scale.set(5, 5, 16); env.position.y = 7; sh.add(env);
      const seam = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.12, 6, 32), new THREE.MeshBasicMaterial({ color: q % 2 ? th.neonL : th.neonR, toneMapped: false })); seam.position.y = 7; seam.scale.set(1, 1, 1); sh.add(seam);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 18), new THREE.MeshBasicMaterial({ color: th.accent, toneMapped: false })); strip.position.set(5, 7, 0); sh.add(strip); const strip2 = strip.clone(); strip2.position.x = -5; sh.add(strip2);
      const gon = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 7), shipDark); sh.add(gon); const win = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 6), new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false })); win.position.y = 0.1; sh.add(win);
      for (const f of [[0, 7, -15, 0], [0, 7, -15, Math.PI / 2]]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 4), shipDark); fin.position.set(f[0], f[1], f[2]); fin.rotation.z = f[3]; sh.add(fin); }
      sh.scale.setScalar(sc); group.add(sh); const R0 = rr(220, 420), y0 = rr(50, 110), ph = rnd() * TAU, sp = rr(0.012, 0.025) * (q % 2 ? 1 : -1);
      animPre.push(time => { const a = ph + time * sp; sh.position.set(T.cx + Math.sin(a) * R0, y0 + Math.sin(time * 0.3 + ph) * 2, T.cz + Math.cos(a) * R0); sh.rotation.y = a + (sp > 0 ? Math.PI / 2 : -Math.PI / 2); });
    }
    // The aurora: two bands of light slowly folding, far off over the cloud.
    const auroraTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let q = 0; q < 140; q++) { const x = rnd() * w, len = h * (0.3 + rnd() * 0.7), col = rnd() < 0.6 ? [70, 255, 170] : [150, 120, 255], gr = g.createLinearGradient(0, h, 0, h - len); gr.addColorStop(0, 'rgba(' + col + ',0)'); gr.addColorStop(0.3, 'rgba(' + col + ',' + (0.1 + rnd() * 0.25) + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = gr; for (const o of [0, -w, w]) g.fillRect(x + o, h - len, 2 + rnd() * 6, len); } });
    auroraTex.wrapT = THREE.ClampToEdgeWrapping; kill.push(auroraTex);
    for (const a0 of [0.4, 3.3]) { const am = new THREE.Mesh(track(new THREE.CylinderGeometry(860, 860, 260, 40, 1, true, a0, 1.9)), new THREE.MeshBasicMaterial({ map: auroraTex, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0.9 })); am.renderOrder = -8.5; group.add(am); animPre.push((time, cam) => { am.position.set(cam.x, 230, cam.z); }); }
    animPre.push(time => { auroraTex.offset.x = (time * 0.006) % 1; });
    // Sky lanterns drifting up past the road.
    if (!lowDetail) {
      const LN = 160, lp = new Float32Array(LN * 3), ls = []; for (let q = 0; q < LN; q++) ls.push([rnd() * 140, rnd() * 60, rnd() * 140, rr(0.6, 1.6)]);
      const lg = track(new THREE.BufferGeometry()); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
      const lm = new THREE.Points(lg, new THREE.PointsMaterial({ color: 0xffb54a, size: 0.9, map: tx.dot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); lm.frustumCulled = false; lm.renderOrder = 3; group.add(lm);
      const md = (v, m) => ((v % m) + m) % m;
      animPre.push((time, cam) => { for (let q = 0; q < LN; q++) { const f = ls[q]; lp[q * 3] = cam.x + md(f[0] + Math.sin(time * 0.2 + q) * 3 - cam.x, 140) - 70; lp[q * 3 + 1] = cam.y - 30 + md(f[1] + time * f[3], 60); lp[q * 3 + 2] = cam.z + md(f[2] - cam.z, 140) - 70; } lg.attributes.position.needsUpdate = true; });
    }
    coneG.dispose(); ico0.dispose(); ico1.dispose(); octG.dispose();
  }
  if (D !== 'jungle' && !lowDetail && !th.clouds) { // ---- Street life behind the walls: parked cars, machines, bins, wires, steam ----
    const carCols = [0xb3402a, 0x2a5fb3, 0xd8dde6, 0x30343f, 0xc9a227, 0x6a2fa0].map(c => new THREE.Color(c)), binCols = [0x2f6a4a, 0x2a4f8a, 0x6a5a2a].map(c => new THREE.Color(c)), red = new THREE.Color(0xff2b2b), lampW = new THREE.Color(0xfff2d0);
    for (let i = 4; i < T.n; i += 3) for (const sd of [-1, 1]) {
      if (rnd() > 0.4 || T.inTunnel(i) || under(i) || (zJ && inJ(i))) continue;
      const p = T.pts[i]; if (p.y - gy > 3) continue; // nothing floats beside a raised road
      const kind = rnd(), r = kind < 0.3 ? 2.7 : 1.2, off = p.wall + (kind < 0.3 ? 2.4 : 1.5), x = p.x + p.rx * sd * off, z = p.z + p.rz * sd * off;
      if (!clear(x, z, r * 0.45) || !free(x, z, r)) continue; placed.push({ x, z, r });
      if (kind < 0.3) { // a parked hover-car, nose along the street
        const col = pick(carCols), fwd = rnd() < 0.5 ? 1 : -1;
        box(B.paint, x, p.y + 0.78, z, 1.9, 0.55, 4.4, p.th, col); box(B.dark, x - p.tx * fwd * 0.3, p.y + 1.26, z - p.tz * fwd * 0.3, 1.6, 0.46, 2.2, p.th); box(B.neon, x, p.y + 0.42, z, 1.5, 0.06, 3.7, p.th, pick([cL, cR, cA]).clone().multiplyScalar(0.7));
        box(B.neon, x + p.tx * fwd * 2.21, p.y + 0.82, z + p.tz * fwd * 2.21, 1.5, 0.12, 0.06, p.th, lampW); box(B.neon, x - p.tx * fwd * 2.21, p.y + 0.86, z - p.tz * fwd * 2.21, 1.6, 0.1, 0.06, p.th, red);
      } else if (kind < 0.56) { // a vending machine, its lit face to the road
        const col = pick([cL, cR, cA]).clone().multiplyScalar(0.85);
        if (KIT) { kitPut('vending', x, p.y, z, Math.atan2(-sd * p.rx, -sd * p.rz), pick(binCols).clone().multiplyScalar(0.8), col); for (const o of [-1.1, 1.1]) kitPut('bollard', x + p.tx * o - p.rx * sd * 0.9, p.y, z + p.tz * o - p.rz * sd * 0.9, 0); }
        else { box(B.dark, x, p.y + 1.2, z, 0.9, 2.4, 1.3, p.th);
        box(B.neon, x - p.rx * sd * 0.47, p.y + 1.45, z - p.rz * sd * 0.47, 0.06, 1.5, 1.1, p.th, col); box(B.neon, x - p.rx * sd * 0.47, p.y + 0.45, z - p.rz * sd * 0.47, 0.06, 0.2, 0.7, p.th, lampW); }
      } else if (kind < 0.8) { // a bin with its lid down
        if (KIT) kitPut('dumpster', x, p.y, z, p.th + Math.PI / 2 + (rnd() - 0.5) * 0.3, pick(binCols));
        else { box(B.paint, x, p.y + 0.72, z, 1.3, 1.44, 2.2, p.th, pick(binCols)); box(B.dark, x, p.y + 1.5, z, 1.4, 0.12, 2.3, p.th); }
      } else { // drums, one with a warning ring
        for (let q = 0; q < 3; q++) { const bx = x + p.tx * (q - 1) * 0.95, bz = z + p.tz * (q - 1) * 0.95; cyl(B.paint, bx, p.y + 0.62, bz, 0.42, 1.24, pick(binCols)); if (q === 1) cyl(B.neon, bx, p.y + 0.95, bz, 0.44, 0.1, cA.clone().multiplyScalar(0.8)); }
      }
    }
    if (D !== 'bazaar') for (let i = 12; i < T.n; i += 26) { // wires across the street with signal lamps hung from them
      if (T.inTunnel(i) || under(i) || T.inSplit(i) || (zJ && inJ(i))) continue; const p = T.pts[i]; if (p.y - gy > 3) continue; const a = at(i, -wl - 1.1, 8.8), b = at(i, wl + 1.1, 8.8);
      for (const e of [a, b]) box(B.dark, e.x, e.y - 4.4, e.z, 0.22, 8.9, 0.22, p.th);
      for (let q = 0; q < 14; q++) { const w0 = (q + 0.5) / 14, sag = Math.sin(w0 * Math.PI) * 1.1; box(B.dark, lerp(a.x, b.x, w0), a.y - sag, lerp(a.z, b.z, w0), (wl * 2 + 2.2) / 14 + 0.06, 0.05, 0.05, p.th); }
      for (const w0 of [0.3, 0.5, 0.7]) { const sag = Math.sin(w0 * Math.PI) * 1.1, x = lerp(a.x, b.x, w0), z = lerp(a.z, b.z, w0); box(B.dark, x, a.y - sag - 0.4, z, 0.5, 0.62, 0.3, p.th); box(B.neon, x - p.tx * 0.16, a.y - sag - 0.4, z - p.tz * 0.16, 0.34, 0.34, 0.05, p.th, w0 === 0.5 ? cA : (i / 26 | 0) % 2 ? cL : cR); }
    }
    // Steam off the grates at the road's edge.
    const st = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let q = 0; q < 46; q++) { const x = 12 + rnd() * (w - 24), y = rnd() * h, r = 7 + rnd() * 14; for (const o of [0, -h, h]) { const gr = g.createRadialGradient(x, y + o, 1, x, y + o, r); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y + o - r, r * 2, r * 2); } } }), sb = new GeoBatch(), tiers = [0.55, 0.3, 0.1].map(v => new THREE.Color().setScalar(v));
    for (let q = 0; q < 12; q++) { const i = (q * T.n / 12 + rnd() * 16 + 5) | 0, p = T.pts[i % T.n], sd = q % 2 ? 1 : -1; if (T.inTunnel(i % T.n) || T.inSplit(i % T.n) || (zJ && inJ(i))) continue; const c = at(i, sd * (p.hw + 1.1), 0.05);
      box(B.dark, c.x, c.y, c.z, 1.3, 0.08, 1.3, p.th);
      for (const d of [[p.tx, p.tz], [p.rx, p.rz]]) for (let t = 0; t < 3; t++) { const y0 = c.y + t * 2.2, y1 = y0 + 2.2, w0 = 0.7 + t * 0.35, w1 = 0.7 + (t + 1) * 0.35; sb.quad(V(c.x - d[0] * w0, y0, c.z - d[1] * w0), V(c.x + d[0] * w0, y0, c.z + d[1] * w0), V(c.x + d[0] * w1, y1, c.z + d[1] * w1), V(c.x - d[0] * w1, y1, c.z - d[1] * w1), tiers[t], [0, t / 3, 1, t / 3, 1, (t + 1) / 3, 0, (t + 1) / 3]); } }
    if (sb.count) { const sm = sb.build(new THREE.MeshBasicMaterial({ map: st, vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); sm.renderOrder = 2; kill.push(sm.geometry, st); group.add(sm); animPre.push(time => { st.offset.y = -(time * 0.3) % 1; }); }
  }

  if (typeof RS !== 'undefined') { // map phases 4 and 5: barriers, raised kerbs, the asphalt's own marks, the trackside kit, shade and lamp light
    const ctx = { T, th, rnd, rr, group, kill, track, under, at, flat, kitPut, B, V, hw, wl, JG, SKY, cA, cL, cR, aniso, lowDetail, stripGeo, spots, TH, kit: n => !!(KIT && typeof modelGeo === 'function' && modelGeo('kit:' + n)) };
    RS.kerbs(ctx); RS.barriers(ctx); RS.surface(ctx); RS.trackside(ctx); animPre.push(RS.lights(ctx));
  }
  if (KIT && (D === 'harbor' || D === 'acid' || D === 'datacore') && !th.clouds) for (let i = 2; i < T.n; i += 2) for (const sd of [-1, 1]) { // concrete barriers along the industrial streets, in runs
    if (T.inTunnel(i) || under(i) || T.inSplit(i) || ((i / 24 | 0) + (sd > 0 ? 1 : 0)) % 3) continue; const p = T.pts[i]; if (p.y - gy > 3) continue;
    const x = p.x + p.rx * sd * (p.wall + 0.75), z = p.z + p.rz * sd * (p.wall + 0.75); if (!free(x, z, 1.2)) continue; kitPut('jersey', x, p.y, z, p.th - Math.PI / 2);
  }
  const kitChunks = []; // each kit piece split into squares of the map, so the camera skips the squares it cannot see or that are too far
  if (KIT) {
    const KM = { metal: [0xb4bac4, 0.45, 0.42], dark: [0x4a4e58, 0.4, 0.5], rust: [0x9a6a48, 0.25, 0.75], concrete: [0xa6a4a0, 0, 0.9], rubber: [0xe0e4ec, 0, 0.9], iron: [0x5a5e68, 0.55, 0.45], stripe: [0xf0b030, 0, 0.5], glass: [0x0a1018, 0.9, 0.05] }; // light enough to read at night; a little self-light stands in for the street's glow
    const kmat = {}, Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion(), Ex = new THREE.Euler(), Vx = new THREE.Vector3(), Sx = new THREE.Vector3(1, 1, 1), wc = new THREE.Color(1, 1, 1);
    const natural = { bark: 1, leaf: 1, moss: 1, stone: 1, hide: 1, stem: 1, tooth: 1, canvas: 1 }; // the rainforest pieces carry their colour in their vertices
    const skyGlow = m => { if (D !== 'sky') return m; const k = tune.sky_kit_glow.toFixed(3); // Sky Land: the baked colour also glows a little, as moonlit stone
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * ' + k + ';'); }; m.customProgramCacheKey = () => 'skyglow' + k; return m; };
    const matFor = n => kmat[n] || (kmat[n] = natural[n] ? skyGlow(new THREE.MeshStandardMaterial({ color: new THREE.Color().setScalar(D === 'sky' ? tune.sky_kit_light : 1), vertexColors: true, roughness: n === 'stone' ? 0.92 : 0.8, metalness: 0, side: n === 'leaf' ? THREE.DoubleSide : THREE.FrontSide, emissive: 0x0a120a }))
      : n === 'glowpanel' || n === 'glowcap' ? new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }) : n === 'light' ? new THREE.MeshBasicMaterial({ color: 0xfff0d0, toneMapped: false }) : n === 'beacon' ? new THREE.MeshBasicMaterial({ color: 0xff2b2b, toneMapped: false })
      : n === 'fabric' || n === 'paint' ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: n === 'fabric' ? 0.9 : 0.5, metalness: n === 'paint' ? 0.3 : 0, vertexColors: true, side: n === 'fabric' ? THREE.DoubleSide : THREE.FrontSide })
      : new THREE.MeshStandardMaterial({ color: (KM[n] || KM.metal)[0], metalness: (KM[n] || KM.metal)[1], roughness: (KM[n] || KM.metal)[2], vertexColors: true, emissive: new THREE.Color((KM[n] || KM.metal)[0]).multiplyScalar(0.14) }));
    for (const name in KIT) {
      const list = KIT[name], g = modelGeo('kit:' + name); if (!g || !list.length) continue;
      g.userData.mats.forEach((mn, gi) => {
        const key = 'kit:' + name + '#' + gi; let sub = _MODEL[key];
        if (!sub) { sub = new THREE.BufferGeometry(); for (const a in g.attributes) sub.setAttribute(a, g.attributes[a]); sub.setIndex(g.index); const gr = g.groups[gi]; sub.setDrawRange(gr.start, gr.count); sub.boundingSphere = g.boundingSphere; sub.userData = { shared: true }; _MODEL[key] = sub; }
        const tinted = mn === 'fabric' || mn === 'paint' || mn === 'glowpanel' || mn === 'glowcap', CH = tune.kit_chunk, cells = new Map();
        for (const q of list) { const ck = Math.floor(q.x / CH) + ',' + Math.floor(q.z / CH); if (!cells.has(ck)) cells.set(ck, []); cells.get(ck).push(q); }
        const sz = (g.boundingSphere ? g.boundingSphere.radius : 2) * (Array.isArray(list[0].s) ? Math.max(...list[0].s) : list[0].s), view = clamp(sz * tune.kit_view_per_metre, tune.kit_view_min, 1600) * (typeof GS !== 'undefined' ? GS.dist : 1); // small pieces vanish sooner than big ones
        for (const cl of cells.values()) {
          const im = new THREE.InstancedMesh(sub, matFor(mn), cl.length); let cx = 0, cz = 0;
          cl.forEach((q, k) => { Mx.compose(Vx.set(q.x, q.y, q.z), Qx.setFromEuler(Ex.set(0, q.ry, 0)), Array.isArray(q.s) ? Sx.set(q.s[0], q.s[1], q.s[2]) : Sx.set(q.s, q.s, q.s)); im.setMatrixAt(k, Mx); if (tinted) im.setColorAt(k, (mn === 'glowpanel' || mn === 'glowcap' ? q.glow : q.tint) || wc); cx += q.x; cz += q.z; });
          im.computeBoundingSphere(); group.add(im); const rad = im.boundingSphere ? im.boundingSphere.radius : CH; kitChunks.push({ im, x: cx / cl.length, z: cz / cl.length, d2: (view + rad) ** 2 });
        }
      });
    }
  }
  const mesh = (batch, mat) => { if (batch.count) { const m = batch.build(mat); kill.push(m.geometry); group.add(m); return m; } return null; };
  if (adB) adB.forEach((b, i) => { if (!b.count) return; const t = artTex(ART.ad[i], { clamp: true }), m = b.build(new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.renderOrder = 2; kill.push(m.geometry, t); group.add(m); }); // holographic adverts
  mesh(B.dark, mats.dark); mesh(B.neon, mats.neon); mesh(B.sign, mats.sign); mesh(B.paint, mats.paint);
  B.bld.forEach((b, i) => mesh(b, mats.bld[i]));
  const holoMesh = mesh(B.holo, mats.holo), poolMesh = mesh(B.pool, mats.pool), padMesh = mesh(B.pad, mats.pad), shockMesh = mesh(B.shock, mats.shock);
  [holoMesh, poolMesh, padMesh, shockMesh].forEach(m => { if (m) m.renderOrder = 2; });
  unit.dispose(); cylG.dispose();

  // ---- Ground, sky, far skyline, clouds ----
  if (JG && HAS_ART) { tx.ground.dispose(); tx.ground = artTex(ART.jungle.floor, { aniso }); }
  tx.ground.repeat.set(th.clouds ? 34 : JG ? 300 : 220, th.clouds ? 34 : JG ? 300 : 220);
  const groundMat = th.clouds ? new THREE.MeshBasicMaterial({ map: tx.ground, toneMapped: false })
    : JG ? new THREE.MeshStandardMaterial({ map: tx.ground, color: th.lava ? 0x9a7460 : 0x909090, roughness: 0.95, metalness: 0.03 })
    : new THREE.MeshStandardMaterial({ map: tx.ground, roughness: th.water ? 0.12 : 0.5, metalness: th.water ? 0.95 : 0.6, envMapIntensity: th.water ? 1.6 : 0.8 });
  const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(3600, 3600)), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.y = gy; group.add(ground);
  const sky = new THREE.Mesh(track(new THREE.SphereGeometry(1700, 24, 16)), new THREE.MeshBasicMaterial({ map: tx.sky, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); sky.renderOrder = -10; group.add(sky);
  tx.skyline.repeat.set(HAS_ART ? 4 : 3, 1);
  const far = new THREE.Mesh(track(new THREE.CylinderGeometry(980, 980, farH, 48, 1, true)), new THREE.MeshBasicMaterial(HAS_ART ? { map: tx.skyline, color: th.panoTint || DA.sky, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, toneMapped: false } : { map: tx.skyline, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, toneMapped: false, opacity: 0.9 })); far.renderOrder = -9; group.add(far);
  let clouds = null;
  if (th.clouds) {
    const cb = new GeoBatch(), tintA = new THREE.Color(th.skyLow).multiplyScalar(0.55), tintB = new THREE.Color(th.neonL).multiplyScalar(0.5);
    for (let q = 0; q < 46; q++) { const x = rr(-520, 520), z = rr(-520, 520), s = rr(90, 240), y = rr(-34, -12); cb.quad(V(x - s, y, z - s), V(x - s, y, z + s), V(x + s, y, z + s), V(x + s, y, z - s), rnd() < 0.5 ? tintA : tintB, [0, 0, 0, 1, 1, 1, 1, 0]); }
    clouds = cb.build(new THREE.MeshBasicMaterial({ map: tx.cloud, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.9 })); kill.push(clouds.geometry); clouds.renderOrder = 1; group.add(clouds);
  }

  // ---- Rain ----
  let rain = null;
  if (th.rain > 0 && !lowDetail && (typeof GS === 'undefined' || GS.rain)) {
    const N = 900, pos = new Float32Array(N * 6), seedPos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { seedPos[i * 3] = rnd() * 70; seedPos[i * 3 + 1] = rnd() * 34; seedPos[i * 3 + 2] = rnd() * 70; }
    const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa8c0ff, transparent: true, opacity: 0.3 * th.rain, depthWrite: false })); rain.frustumCulled = false; rain.userData = { seedPos, N }; rain.renderOrder = 3; group.add(rain);
  }

  // ---- Light ----
  const hemi = new THREE.HemisphereLight(new THREE.Color(th.skyMid).lerp(new THREE.Color(th.light), 0.5), new THREE.Color(th.ground), 1.25); group.add(hemi);
  const key = new THREE.DirectionalLight(th.light, 0.5); key.position.set(-30, 200, 20); group.add(key);
  const rim = new THREE.DirectionalLight(th.neonL, 0.28); rim.position.set(80, 30, -60); group.add(rim);
  const rim2 = new THREE.DirectionalLight(th.neonR, 0.22); rim2.position.set(-80, 24, 70); group.add(rim2);
  if (th.dawn) { hemi.intensity = 1.9; key.intensity = 1.3; key.position.set(-200, 60, 40); } // a low warm sun
  if (th.heavyFog) far.visible = false; // the far skyline is lost in it
  if (th.lightning) { // a storm: flashes, doubled, every few seconds
    const strikes = []; let t0 = 2.5; for (let q = 0; q < 120; q++) { t0 += 4 + rnd() * 7; strikes.push(t0); } const h0 = hemi.intensity, span = strikes[strikes.length - 1];
    animPre.push(time => { const tt = time % span; let f = 0; for (const st of strikes) { if (st > tt) break; const d = tt - st; if (d < 0.5) f = d < 0.07 || (d > 0.16 && d < 0.24) ? 1 : 0; } hemi.intensity = h0 + f * 3.2; sky.material.color.setScalar(1 + f * 1.4); });
  }

  // ---- Things that move: start lights, sky traffic, searchlights, a moon, a giant hologram ----
  const anim = animPre;
  { const p = T.pts[0], lamps = [];
    for (const o of [-1.7, 0, 1.7]) { const mt = new THREE.MeshBasicMaterial({ color: 0x220000, toneMapped: false }), c = at(0, o, 8.5), m = new THREE.Mesh(track(new THREE.SphereGeometry(0.5, 12, 10)), mt); m.position.set(c.x - p.tx * 0.75, c.y, c.z - p.tz * 0.75); group.add(m); lamps.push(mt); }
    anim.push((time, cam, info) => { const lit = info.phase === 'count' ? Math.min(3, Math.floor(info.phaseT) + 1) : 0, go = info.phase === 'race' && info.phaseT < 2.5 && !info.demo; lamps.forEach((mt, q) => mt.color.setHex(go ? 0x30ff60 : q < lit ? 0xff2020 : 0x240808)); }); }
  if (JG) { // wings over the canopy, and lights drifting in the air
    const pg = track(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 2.2, 0.3, 0, 0.3, -0.3, 0, 0.3, 0.3, 0, 0.3, 0, 0, -1.7, -0.3, 0, 0.3, 0.3, 0, 0.7, 5.2, 0.35, -0.5, 0.3, 0, -0.6, -0.3, 0, 0.7, -0.3, 0, -0.6, -5.2, 0.35, -0.5, 0, 0.6, 0.8, 0, 0, 1.7, 0, 0, 0.4], 3));
    const N = lowDetail ? 8 : 20, fl = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: new THREE.Color(th.fog).lerp(new THREE.Color(th.skyLow), 0.32), side: THREE.DoubleSide }), N), lanes = [], data = [];
    for (let q = 0; q < 4; q++) { const a = rnd() * TAU; lanes.push({ dx: Math.sin(a), dz: Math.cos(a), ox: T.cx + rr(-90, 90), oz: T.cz + rr(-90, 90), y: 26 + q * 9, v: rr(13, 22) * (q % 2 ? 1 : -1) }); }
    for (let q = 0; q < N; q++) data.push({ lane: q % 4, off: rnd() * 900, side: rr(-26, 26), ph: rnd() * TAU, sc: rr(0.8, 1.5) });
    fl.frustumCulled = false; group.add(fl); const Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion(), Ex = new THREE.Euler(), Vx = new THREE.Vector3(), Sx = new THREE.Vector3();
    anim.push(time => { for (let q = 0; q < N; q++) { const d = data[q], l = lanes[d.lane], u = (((d.off + time * l.v) % 900) + 900) % 900 - 450, flap = Math.sin(time * 3.2 + d.ph); Mx.compose(Vx.set(l.ox + l.dx * u + l.dz * d.side, l.y + d.side * 0.2 + flap * 0.5, l.oz + l.dz * u - l.dx * d.side), Qx.setFromEuler(Ex.set(0, Math.atan2(l.dx, l.dz) + (l.v < 0 ? Math.PI : 0), 0)), Sx.set(d.sc * (0.72 + 0.28 * Math.abs(flap)), d.sc * (1 + flap * 1.6), d.sc)); fl.setMatrixAt(q, Mx); } fl.instanceMatrix.needsUpdate = true; });
    if (!lowDetail) {
      const FN = 260, fp = new Float32Array(FN * 3), fs2 = []; for (let q = 0; q < FN; q++) fs2.push([rnd() * 64, rnd() * 9, rnd() * 64, rnd() * TAU]);
      const fg = track(new THREE.BufferGeometry()); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
      const ff = new THREE.Points(fg, new THREE.PointsMaterial({ color: th.lava ? 0xff7a2a : th.accent, size: th.lava ? 0.26 : 0.34, map: tx.dot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); ff.frustumCulled = false; ff.renderOrder = 3; group.add(ff);
      const md = (v, m) => ((v % m) + m) % m;
      anim.push((time, cam) => { for (let q = 0; q < FN; q++) { const f = fs2[q]; fp[q * 3] = cam.x + md(f[0] + Math.sin(time * 0.5 + f[3]) * 2 - cam.x, 64) - 32; fp[q * 3 + 1] = cam.y - 2.5 + md(f[1] + (th.lava ? time * 1.5 : Math.sin(time * 0.7 + f[3] * 2) * 0.8), 9); fp[q * 3 + 2] = cam.z + md(f[2] + Math.cos(time * 0.4 + f[3]) * 2 - cam.z, 64) - 32; } fg.attributes.position.needsUpdate = true; });
    }
  }
  if (!lowDetail && !JG) { // flying traffic on lanes high over the district
    const N = 64, cars = new THREE.InstancedMesh(track(new THREE.BoxGeometry(2.2, 0.6, 5)), new THREE.MeshBasicMaterial({ toneMapped: false }), N), lanes = [], data = [], top = th.clouds ? 70 : th.bH[1] * 1.5 + 24;
    for (let q = 0; q < 5; q++) { const a = rnd() * TAU; lanes.push({ dx: Math.sin(a), dz: Math.cos(a), ox: T.cx + rr(-120, 120), oz: T.cz + rr(-120, 120), y: top + q * 9, v: rr(28, 55) * (q % 2 ? 1 : -1) }); }
    for (let q = 0; q < N; q++) { data.push({ lane: q % 5, off: rnd() * 1400, side: rr(-4, 4) }); cars.setColorAt(q, new THREE.Color(pick(['#ffe9c0', '#ff4060', '#9fe8ff', hexCss(th.neonL), hexCss(th.neonR)]))); }
    cars.frustumCulled = false; group.add(cars); const Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion(), Ex = new THREE.Euler(), Vx = new THREE.Vector3(), Sx = new THREE.Vector3(1, 1, 1);
    anim.push(time => { for (let q = 0; q < N; q++) { const d = data[q], l = lanes[d.lane], u = (((d.off + time * l.v) % 1400) + 1400) % 1400 - 700; Mx.compose(Vx.set(l.ox + l.dx * u + l.dz * d.side, l.y + d.side * 0.4, l.oz + l.dz * u - l.dx * d.side), Qx.setFromEuler(Ex.set(0, Math.atan2(l.dx, l.dz), 0)), Sx); cars.setMatrixAt(q, Mx); } cars.instanceMatrix.needsUpdate = true; });
    const beamGeo = track(new THREE.CylinderGeometry(15, 0.6, 190, 14, 1, true)); beamGeo.translate(0, 95, 0); // searchlights sweeping the cloud
    for (let q = 0; q < 4; q++) { const a = q * TAU / 4 + rnd(), r = rr(150, 260), m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: q % 2 ? th.neonL : th.neonR, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.position.set(T.cx + Math.sin(a) * r, th.clouds ? gy + 40 : 20, T.cz + Math.cos(a) * r); m.renderOrder = 1; group.add(m); anim.push(time => { m.rotation.set(Math.sin(time * 0.31 + q * 1.7) * 0.5, 0, Math.cos(time * 0.23 + q * 2.3) * 0.5); }); }
    const holo = new THREE.Mesh(track(new THREE.IcosahedronGeometry(48, 1)), new THREE.MeshBasicMaterial({ color: th.accent, wireframe: true, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); const ha = rnd() * TAU; holo.position.set(T.cx + Math.sin(ha) * 300, (th.clouds ? 60 : th.bH[1]) + 80, T.cz + Math.cos(ha) * 300); group.add(holo); anim.push(time => { holo.rotation.set(time * 0.07, time * 0.11, 0); });
  }
  if (!th.indoor && !th.heavyFog) { // a moon low in the haze
    const moonTex = canvasTex(256, 256, (g, w, h) => { const q = g.createRadialGradient(110, 100, 10, 128, 128, 126); q.addColorStop(0, '#ffffff'); q.addColorStop(0.55, th.skyLow); q.addColorStop(0.97, th.skyMid); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill(); for (let c = 0; c < 14; c++) { g.fillStyle = 'rgba(0,0,0,' + (0.05 + rnd() * 0.1) + ')'; g.beginPath(); g.arc(40 + rnd() * 176, 40 + rnd() * 176, 6 + rnd() * 20, 0, TAU); g.fill(); } }, { clamp: true });
    const moon = new THREE.Mesh(track(new THREE.CircleGeometry(170, 40)), new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, opacity: 0.75, fog: false, depthWrite: false, toneMapped: false })); moon.renderOrder = -9.5; group.add(moon); kill.push(moonTex);
    const ma = rnd() * TAU; anim.push((time, cam) => { moon.position.set(cam.x + Math.sin(ma) * 1500, cam.y + 430, cam.z + Math.cos(ma) * 1500); moon.lookAt(cam.x, cam.y, cam.z); });
  }

  return {
    group, env: envRT.texture, fog: new THREE.FogExp2(th.fog, th.fogD), bg: new THREE.Color(th.fog),
    update(time, cam, info) {
      for (const f of anim) f(time, cam, info || {});
      for (const c of kitChunks) c.im.visible = (cam.x - c.x) ** 2 + (cam.z - c.z) ** 2 < c.d2;
      if (rain) rain.visible = !(info && info.tunnel);
      sky.position.copy(cam); far.position.set(cam.x, Math.max(gy, -22) - 17 + farH / 2, cam.z);
      tx.chevron.offset.y = -(time * 1.6) % 1; tx.shock.offset.y = (time * 0.9) % 1; tx.shock.offset.x = Math.sin(time * 9) * 0.04;
      mats.holo.opacity = 0.42 + Math.sin(time * 3.1) * 0.06 + (Math.sin(time * 23) > 0.96 ? -0.2 : 0);
      if (rain) {
        const a = rain.geometry.attributes.position, s = rain.userData.seedPos, N = rain.userData.N, fall = time * 46;
        for (let i = 0; i < N; i++) {
          const x = cam.x + ((s[i * 3] - cam.x) % 70 + 70) % 70 - 35, z = cam.z + ((s[i * 3 + 2] - cam.z) % 70 + 70) % 70 - 35;
          const y = cam.y + ((s[i * 3 + 1] - fall - cam.y) % 34 + 34) % 34 - 12;
          a.array[i * 6] = x; a.array[i * 6 + 1] = y; a.array[i * 6 + 2] = z; a.array[i * 6 + 3] = x + 0.12; a.array[i * 6 + 4] = y - 1.5; a.array[i * 6 + 5] = z + 0.05;
        }
        a.needsUpdate = true;
      }
    },
    dispose() {
      disposed = true; // a landmark still loading must not land in a world that is gone
      kill.forEach(o => o.dispose && o.dispose()); Object.values(tx).forEach(t => Array.isArray(t) ? t.forEach(q => q.dispose()) : t.dispose());
      group.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
      envRT.dispose();
    },
  };
}
