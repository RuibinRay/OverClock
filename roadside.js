// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-12
// Map phases 4 and 5: the road itself and the light on it. Barriers pulled along the road from a
// cross-section, raised kerbs, cracks, patches, manholes, drains, tyre marks and puddles on the asphalt,
// the trackside kit from Blender (tunnel ribs and jet fans, tyre walls, crash cushions), shade baked where
// light cannot reach, and real lamp light handed to the lamps nearest the camera.
// Called from buildTrackWorld (track.js) with that function's helpers in ctx.
const RS = {};
RS.set = (k, lowDetail) => typeof GS !== 'undefined' && !CHEAP ? GS[k] : (lowDetail ? 0.5 : 1); // the player's graphics setting, or half for a cheap draw

// ---- Textures ----------------------------------------------------------------------------------------
RS.concreteTex = (rnd, stone) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = stone ? '#9a958c' : '#b9b8b3'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const s = rnd(); g.fillStyle = `rgba(${s < 0.5 ? 0 : 255},${s < 0.5 ? 0 : 255},${s < 0.5 ? 0 : 255},${0.04 + rnd() * 0.08})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
  if (stone) { // dressed blocks in courses, mortar between them
    const rows = 6, rh = h / rows; g.strokeStyle = 'rgba(30,28,24,0.7)'; g.lineWidth = 4;
    for (let r = 0; r < rows; r++) { g.beginPath(); g.moveTo(r * rh, 0); g.lineTo(r * rh, h); g.stroke(); let y = (r % 2) * 40 - 40; while (y < h) { g.beginPath(); g.moveTo(r * rh, y); g.lineTo(r * rh + rh, y); g.stroke(); y += 70 + rnd() * 30; } }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.1})`; g.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 30, 6 + rnd() * 20); }
  } else { // cast panels: a joint every panel, rain streaks running down the face
    g.fillStyle = 'rgba(20,20,22,0.75)'; g.fillRect(0, 0, w, 3);
    for (let i = 0; i < 30; i++) { const y = rnd() * h, len = 20 + rnd() * 90; const q = g.createLinearGradient(0, y, len, y); q.addColorStop(0, 'rgba(30,28,26,0.28)'); q.addColorStop(1, 'rgba(30,28,26,0)'); g.fillStyle = q; g.fillRect(0, y, len, 2 + rnd() * 5); }
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(70,55,40,${0.08 + rnd() * 0.1})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 30, 6 + rnd() * 16, rnd() * 3, 0, TAU); g.fill(); }
  }
});
RS.tileTex = rnd => canvasTex(256, 256, (g, w, h) => { // tunnel lining: glazed tiles, a little grime
  g.fillStyle = '#2a2d33'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < 8; x++) for (let y = 0; y < 16; y++) { const v = 150 + rnd() * 30; g.fillStyle = `rgb(${v},${v + 4},${v + 10})`; g.fillRect(x * 32 + 2, y * 16 + 2, 28, 12); }
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(20,18,16,${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 8 + rnd() * 50, 4 + rnd() * 30); }
});
RS.fadeTex = () => canvasTex(64, 4, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,0.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }, { clamp: true });
// The decal sheet, 4 x 4 cells: 0-3 cracks, 4-5 patches, 6 oil, 7 manhole, 8 drain, 9 tyre mark, 10 arrow,
// 11 SLOW, 12-13 puddle shapes (read as an alpha map), 14 leaves, 15 drifted dirt.
RS.decalTex = rnd => canvasTex(1024, 1024, (g) => {
  g.clearRect(0, 0, 1024, 1024);
  const cell = (c, fn) => { g.save(); g.translate((c % 4) * 256, (c / 4 | 0) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); fn(); g.restore(); };
  const crack = (x, y, a, len, wdt, depth) => { // a worn, pale edge either side of a dark split, so it reads on black asphalt
    const pts = [[x, y]]; let px = x, py = y; for (let s = 0; s < len; s += 8) { a += (rnd() - 0.5) * 0.7; px += Math.cos(a) * 8; py += Math.sin(a) * 8; pts.push([px, py]); if (depth > 0 && rnd() < 0.08) crack(px, py, a + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd()), len * 0.4, wdt * 0.6, depth - 1); }
    for (const [col, lw] of [['rgba(160,166,186,0.5)', wdt * 2.6 + 8], ['rgba(4,4,6,0.95)', wdt]]) { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); pts.forEach((q, k) => k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); } };
  for (let c = 0; c < 4; c++) cell(c, () => { if (c === 3) { for (let k = 0; k < 9; k++) crack(30 + rnd() * 196, 30 + rnd() * 196, rnd() * TAU, 60 + rnd() * 50, 4, 1); } else crack(128 + (rnd() - 0.5) * 40, 6, Math.PI / 2 + (rnd() - 0.5) * 0.4, 250, 7 + rnd() * 3, 3); }); // long cracks, and an alligator patch
  for (const c of [4, 5]) cell(c, () => { const x0 = 20 + rnd() * 20, y0 = 20 + rnd() * 20, x1 = 236 - rnd() * 20, y1 = 236 - rnd() * 20; g.fillStyle = 'rgba(82,84,98,0.85)'; g.fillRect(x0, y0, x1 - x0, y1 - y0); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '20,20,24' : '150,155,170'},${rnd() * 0.25})`; g.fillRect(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 2, 2); } g.strokeStyle = 'rgba(4,4,6,0.9)'; g.lineWidth = 3; g.strokeRect(x0, y0, x1 - x0, y1 - y0); });
  cell(6, () => { for (let k = 0; k < 4; k++) { const x = 128 + (rnd() - 0.5) * 60, y = 128 + (rnd() - 0.5) * 60, r = 30 + rnd() * 60, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(4,3,6,0.7)'); q.addColorStop(0.7, 'rgba(10,8,14,0.35)'); q.addColorStop(1, 'rgba(10,8,14,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); } });
  cell(7, () => { g.fillStyle = 'rgba(40,42,48,1)'; g.beginPath(); g.arc(128, 128, 110, 0, TAU); g.fill(); g.strokeStyle = 'rgba(10,10,12,1)'; g.lineWidth = 10; g.stroke(); g.strokeStyle = 'rgba(95,100,110,1)'; g.lineWidth = 5; for (let k = -90; k <= 90; k += 22) { g.beginPath(); const s = Math.sqrt(100 * 100 - k * k); g.moveTo(128 + k, 128 - s); g.lineTo(128 + k, 128 + s); g.stroke(); g.beginPath(); g.moveTo(128 - s, 128 + k); g.lineTo(128 + s, 128 + k); g.stroke(); } });
  cell(8, () => { g.fillStyle = 'rgba(30,32,36,1)'; g.fillRect(28, 8, 200, 240); g.fillStyle = 'rgba(2,2,3,1)'; for (let y = 22; y < 236; y += 22) g.fillRect(44, y, 168, 10); g.strokeStyle = 'rgba(90,95,104,1)'; g.lineWidth = 6; g.strokeRect(28, 8, 200, 240); });
  cell(9, () => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.2, 'rgba(0,0,0,1)'); q.addColorStop(0.8, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.globalAlpha = 0.55; g.fillRect(70, 0, 116, 256); g.globalAlpha = 0.3; for (let x = 70; x < 186; x += 9) g.fillRect(x, 0, 3, 256); g.globalAlpha = 1; });
  cell(10, () => { g.fillStyle = 'rgba(225,230,240,0.85)'; g.beginPath(); g.moveTo(128, 6); g.lineTo(210, 96); g.lineTo(158, 96); g.lineTo(158, 250); g.lineTo(98, 250); g.lineTo(98, 96); g.lineTo(46, 96); g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.6})`; g.fillRect(rnd() * 256, rnd() * 256, 3 + rnd() * 6, 2 + rnd() * 5); } g.globalCompositeOperation = 'source-over'; });
  cell(11, () => { g.save(); g.translate(128, 128); g.rotate(Math.PI); g.scale(1, 2.2); g.fillStyle = 'rgba(225,230,240,0.85)'; g.font = `900 92px ${UI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SLOW', 0, 0); g.restore(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.6})`; g.fillRect(rnd() * 256, rnd() * 256, 3 + rnd() * 6, 2 + rnd() * 5); } g.globalCompositeOperation = 'source-over'; });
  for (const c of [12, 13]) cell(c, () => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 7; k++) { const x = 128 + (rnd() - 0.5) * 110, y = 128 + (rnd() - 0.5) * 110, r = 34 + rnd() * 50, q = g.createRadialGradient(x, y, r * 0.5, x, y, r); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r * (0.8 + rnd() * 0.6), r, rnd() * 3, 0, TAU); g.fill(); } });
  cell(14, () => { for (let k = 0; k < 40; k++) { g.save(); g.translate(rnd() * 256, rnd() * 256); g.rotate(rnd() * TAU); const v = rnd(); g.fillStyle = `rgba(${60 + v * 70 | 0},${70 + v * 40 | 0},${20 + v * 10 | 0},0.85)`; g.beginPath(); g.ellipse(0, 0, 4 + rnd() * 5, 10 + rnd() * 9, 0, 0, TAU); g.fill(); g.restore(); } });
  cell(15, () => { for (let k = 0; k < 9; k++) { const x = rnd() * 256, y = rnd() * 256, r = 40 + rnd() * 70, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(70,58,40,0.55)'); q.addColorStop(1, 'rgba(70,58,40,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); } });
}, { clamp: true });

// ---- Extrusion: a cross-section pulled along the road -----------------------------------------------
// prof: [lat, up, shade] from the road side round to the back; lat is metres outward of the wall line.
// Each face of the section gets its own vertices, so its corners stay sharp.
RS.extrude = (T, sd, prof, shadeAt, uLen) => {
  const n = T.n, S = prof.length - 1, pos = [], uv = [], col = [], idx = [];
  let vacc = [0]; for (let k = 0; k < S; k++) vacc.push(vacc[k] + Math.hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]));
  for (let k = 0; k < S; k++) {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const p = T.pts[i % n], u = (i === n ? T.L : p.d) / uLen, sh = shadeAt(i % n);
      for (const kk of [k, k + 1]) { const lat = sd * (p.wall + prof[kk][0]); pos.push(p.x + p.rx * lat, p.y + prof[kk][1], p.z + p.rz * lat); uv.push(u, vacc[kk] / 1.6); const c = prof[kk][2] * sh; col.push(c, c, c); }
      if (i < n && !(p.gap || T.pts[(i + 1) % n].gap)) { const a = base + i * 2; if (sd > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
};

// ---- Barriers: cast concrete in town, dressed stone in the forest and the sky ----------------------------
RS.barriers = c => {
  const { T, th, rnd, group, track, kill, under, JG, SKY } = c, stone = JG || SKY;
  const prof = stone ? [[-0.28, -0.02, 0.45], [-0.34, 0.45, 0.72], [-0.26, 0.88, 0.95], [-0.1, 1.08, 1], [0.12, 1.08, 1], [0.28, 0.88, 0.9], [0.34, 0.3, 0.7], [0.34, -1.1, 0.45]]
    : [[-0.3, -0.02, 0.5], [-0.3, 0.1, 0.6], [-0.16, 0.34, 0.8], [-0.05, 1.0, 1], [0.02, 1.07, 1], [0.16, 1.07, 1], [0.22, 1.0, 0.9], [0.22, -1.1, 0.45]]; // an F-shape: a low lip, a kick, a tall face
  const shadeAt = i => under(i) ? tune.bridge_shade_wall : T.inTunnel(i) ? 0.8 : 1;
  const tex = RS.concreteTex(rnd, stone); tex.anisotropy = c.aniso; kill.push(tex);
  const base = JG ? (th.lava ? 0x9a7f70 : 0x8f9a80) : SKY ? 0xa0a6b4 : 0x8c8e96;
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: base, vertexColors: true, roughness: stone ? 0.92 : 0.8, metalness: 0.02, side: THREE.DoubleSide, emissive: new THREE.Color(base).multiplyScalar(0.08) });
  for (const sd of [-1, 1]) { const g = track(RS.extrude(T, sd, prof, shadeAt, stone ? 3 : 4)); group.add(new THREE.Mesh(g, mat)); }
  if (JG) { // moss on the top of the forest walls: a second, thin skin
    const mp = [[-0.12, 1.085, 1], [0.14, 1.085, 1]], mm = new THREE.MeshStandardMaterial({ color: 0x3f6a2a, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
    for (const sd of [-1, 1]) group.add(new THREE.Mesh(track(RS.extrude(T, sd, mp, () => 1, 3)), mm));
  }
};

// ---- Kerbs: raised, ridged blocks in two colours on the bends ---------------------------------------------
RS.kerbs = c => {
  const { T, B, V, hw, cA } = c, white = new THREE.Color(0xe8ecf4).multiplyScalar(0.85), red = cA.clone().multiplyScalar(0.95);
  const pt = (f, lat, up) => { const i = Math.floor(f), w = f - i, a = T.pts[((i % T.n) + T.n) % T.n], b = T.pts[((i + 1) % T.n + T.n) % T.n]; return V(lerp(a.x, b.x, w) + lerp(a.rx, b.rx, w) * lat, lerp(a.y, b.y, w) + up, lerp(a.z, b.z, w) + lerp(a.rz, b.rz, w) * lat); };
  const H = tune.kerb_height, uv = [0, 0, 1, 0, 1, 1, 0, 1];
  for (let i = 0; i < T.n; i++) {
    const kk = T.pts[i].k; if (Math.abs(kk) < 1 / 95 || T.inSplit(i) || T.inGap(i) || T.inGap(i + 1)) continue; const ins = kk > 0 ? -1 : 1;
    for (const sd of Math.abs(kk) > 1 / 50 ? [ins, -ins] : [ins]) for (const h of [0, 0.5]) {
      const f0 = i + h, f1 = i + h + 0.5, col = (i * 2 + h * 2) % 2 ? white : red, inner = sd > 0 ? hw - 1.0 : -hw + 1.0, outer = sd > 0 ? hw : -hw, lo = Math.min(inner, outer), hi = Math.max(inner, outer);
      const y = lat => lat === inner ? 0.025 : H;
      B.paint.quad(pt(f0, lo, y(lo)), pt(f0, hi, y(hi)), pt(f1, hi, y(hi)), pt(f1, lo, y(lo)), col, uv); // the sloped top
      if (sd > 0) B.paint.quad(pt(f0, outer, 0), pt(f1, outer, 0), pt(f1, outer, H), pt(f0, outer, H), col.clone().multiplyScalar(0.6), uv); // the outer step
      else B.paint.quad(pt(f1, outer, 0), pt(f0, outer, 0), pt(f0, outer, H), pt(f1, outer, H), col.clone().multiplyScalar(0.6), uv);
    }
  }
};

// ---- The asphalt: decals, puddles, tyre marks, and shade where the light does not reach ----------------
RS.surface = c => {
  const { T, th, rnd, rr, group, kill, track, hw, wl, JG, SKY, under, lowDetail } = c, city = !JG && !SKY;
  const atlas = RS.decalTex(rnd); atlas.anisotropy = c.aniso; kill.push(atlas);
  const dec = new GeoBatch(), pud = new GeoBatch(), V = c.V, one = new THREE.Color(1, 1, 1);
  const cellUV = (cell, flip) => { const u0 = (cell % 4) / 4, v1 = 1 - (cell / 4 | 0) / 4, v0 = v1 - 0.25; return flip ? [u0 + 0.25, v0, u0, v0, u0, v1, u0 + 0.25, v1] : [u0, v0, u0 + 0.25, v0, u0 + 0.25, v1, u0, v1]; };
  const lay = (batch, d, lat, len, wid, cell, flip, lift) => { // a decal lying on the road, len along it, wid across, bending with it
    const y = lift || 0.022, a = trackAt(T, d - len / 2, lat - wid / 2), b = trackAt(T, d - len / 2, lat + wid / 2), e = trackAt(T, d + len / 2, lat + wid / 2), f = trackAt(T, d + len / 2, lat - wid / 2);
    if (T.inGap(a.i) || T.inGap(e.i)) return;
    batch.quad(V(a.x, a.y + y, a.z), V(b.x, b.y + y, b.z), V(e.x, e.y + y, e.z), V(f.x, f.y + y, f.z), one, cellUV(cell, flip));
  };
  const dens = tune.road_decals * RS.set('road', lowDetail), latIn = m => rr(-hw + m, hw - m), sp = T.sp;
  for (let i = 0; i < T.n; i++) {
    const p = T.pts[i], d = p.d; if (p.gap) continue;
    if (rnd() < 0.07 * dens) lay(dec, d, latIn(1.5), rr(3, 6), rr(1.2, 2.4), rnd() * 4 | 0, rnd() < 0.5); // cracks
    if (!JG && rnd() < 0.03 * dens) lay(dec, d, latIn(2.5), rr(3, 7), rr(2, 4), 4 + (rnd() * 2 | 0), rnd() < 0.5); // patched asphalt
    if (city && rnd() < 0.02 * dens) lay(dec, d, latIn(2), rr(2, 3.5), rr(2, 3.5), 6, rnd() < 0.5); // oil
    if (city && i % 31 === 7 && !T.inSplit(i)) lay(dec, d, (i % 2 ? 1 : -1) * hw * 0.45, 1.2, 1.2, 7, false); // a manhole cover in a lane
    if (city && i % 9 === 4) for (const sd of [-1, 1]) lay(dec, d + sd * 3, sd * (hw - 0.45), 1.1, 0.55, 8, false); // drains at the kerb
    if (JG && rnd() < 0.25 * dens) lay(dec, d, latIn(0.5), rr(2, 4), rr(2, 4), 14, rnd() < 0.5); // fallen leaves
    if ((JG || SKY) && rnd() < 0.12 * dens) { const sd = rnd() < 0.5 ? -1 : 1; lay(dec, d, sd * (hw - rr(0.5, 2)), rr(3, 6), rr(2, 3.5), 15, rnd() < 0.5); } // dirt drifted to the edges
  }
  if (city) { // lane arrows on the straights, SLOW before the sharp bends
    let lastArrow = -999;
    for (let i = 0; i < T.n; i++) {
      const p = T.pts[i], ahead = curveAhead(T, i, 40);
      if (Math.abs(ahead) > 1 / 38 && Math.abs(p.k) < 1 / 120 && i - lastArrow > 40 && !T.inSplit(i) && !T.inGap(i)) { lay(dec, p.d, 0, 4.6, 3.2, 11, false, 0.024); lastArrow = i; }
      else if (Math.abs(ahead) < 1 / 200 && i - lastArrow > 70 && !T.inSplit(i) && !T.inGap(i)) { for (const s of [-1, 1]) lay(dec, p.d, s * hw * 0.5, 4.2, 1.5, 10, false, 0.024); lastArrow = i; }
    }
  }
  // Tyre marks through each bend: out, in to the apex, out again, a pair of lines per car that left them.
  if (tune.tyre_marks > 0) {
    let a = -1;
    for (let i = 0; i <= T.n; i++) {
      const bend = i < T.n && Math.abs(T.pts[i].k) > 1 / 70;
      if (bend && a < 0) a = i;
      if (!bend && a >= 0) {
        const b = i, len = b - a; if (len > 4) {
          const ins = T.pts[(a + b) >> 1].k > 0 ? -1 : 1, e0 = Math.max(0, a - 4), e1 = b + 4, sets = Math.max(1, Math.round(tune.tyre_marks * 2 * Math.min(1, RS.set('road', false))));
          for (let s = 0; s < sets; s++) { const off = rr(-1.4, 1.4), amp = hw * rr(0.45, 0.65);
            for (const w of [-0.78, 0.78]) for (let q = e0; q < e1; q++) {
              const t0 = (q - e0) / (e1 - e0), t1 = (q + 1 - e0) / (e1 - e0), l0 = ins * amp * -Math.cos(t0 * TAU) + off + w, l1 = ins * amp * -Math.cos(t1 * TAU) + off + w;
              const pA = T.pts[q % T.n], pB = T.pts[(q + 1) % T.n]; if (pA.gap || pB.gap || T.inSplit(q)) continue;
              const u0 = 0.25 + 70 / 1024, u1 = 0.25 + 186 / 1024, v0 = 0.25 + 0.25 * t0, v1 = 0.25 + 0.25 * t1, y = 0.02;
              dec.quad(V(pA.x + pA.rx * (l0 - 0.17), pA.y + y, pA.z + pA.rz * (l0 - 0.17)), V(pA.x + pA.rx * (l0 + 0.17), pA.y + y, pA.z + pA.rz * (l0 + 0.17)), V(pB.x + pB.rx * (l1 + 0.17), pB.y + y, pB.z + pB.rz * (l1 + 0.17)), V(pB.x + pB.rx * (l1 - 0.17), pB.y + y, pB.z + pB.rz * (l1 - 0.17)), one, [u0, v0, u1, v0, u1, v1, u0, v1]);
            } }
        }
        a = -1;
      }
    }
  }
  if (dec.count) {
    const m = dec.build(new THREE.MeshStandardMaterial({ map: atlas, transparent: true, depthWrite: false, roughness: 0.85, metalness: 0.1, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: JG ? 0.06 : 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.renderOrder = 1; kill.push(m.geometry); group.add(m);
  }
  // Puddles: still water that mirrors the district (its environment map), in town after rain and on forest mud.
  const wet = city ? th.rain > 0 : JG || th.rain > 1; // a storm or a wet race puddles even the sky road
  if (wet && tune.puddles > 0) {
    const N = Math.round(T.L / 30 * tune.puddles * RS.set('road', lowDetail));
    for (let q = 0; q < N; q++) { const d = rnd() * T.L, lat = rnd() < 0.6 ? (rnd() < 0.5 ? -1 : 1) * rr(hw - 3, hw - 0.6) : latIn(2); lay(pud, d, lat, rr(2.5, 6), rr(1.6, 3.6), 12 + (rnd() * 2 | 0), rnd() < 0.5, 0.026); }
    if (pud.count) {
      // water: a dielectric, so it mirrors most at a low angle, as a driver sees it
      const pm = new THREE.MeshStandardMaterial({ color: JG ? 0x1a120a : 0x05070b, metalness: 0, roughness: 0.03, envMapIntensity: JG ? 1.6 : 3, alphaMap: atlas, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const m = pud.build(pm); m.renderOrder = 1; kill.push(m.geometry); group.add(m);
    }
  }
  // A warning before each moving hazard: three amber bars across the road, then the thing itself.
  const amber = new THREE.Color(0xffb020); for (const h of T.hazards) if (h.type === 'crosser') for (const o of [30, 26, 22]) { const q = trackAt(T, h.d - o, 0); if (!T.inGap(q.i)) c.flat(c.B.neon, q, Math.sin(q.th), Math.cos(q.th), 0.85, hw * 2 - 1.5, amber, q.y + 0.035); }
  // Baked shade: dark at the foot of each wall, in tunnels, and under bridges.
  const fade = RS.fadeTex(); kill.push(fade);
  const shadeMat = op => new THREE.MeshBasicMaterial({ color: 0x000000, map: fade, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const footM = shadeMat(tune.edge_shade);
  for (const sd of [-1, 1]) { const g = track(ribbonGeo(T, p => sd * (p.wall - 0.28), p => sd * (p.wall - 2.6), 0.014, 0.014, 0, 1, 1)); const m = new THREE.Mesh(g, footM); m.renderOrder = 1; group.add(m); }
  const flatM = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const runs = (test, op) => { let a = -1; const m2 = flatM.clone(); m2.opacity = op; for (let i = 0; i <= T.n; i++) { const on = i < T.n && test(i); if (on && a < 0) a = i; if (!on && a >= 0) { if (i - a > 1) { const g = c.stripGeo(a, i, p => -p.wall, p => p.wall, 0.016, 0.016), mm = new THREE.Mesh(g, m2); mm.renderOrder = 1; group.add(mm); } a = -1; } } kill.push(m2); };
  runs(i => T.inTunnel(i), tune.tunnel_shade); runs(i => under(i), tune.bridge_shade); kill.push(flatM);
};

// ---- The Blender trackside kit: tyre walls, crash cushions, tunnel ribs and fans ----------------------------
RS.trackside = c => {
  const { T, at, kitPut, wl, JG, cA, cL, cR, rnd, TH, spots, B, flat, V } = c;
  if (!c.kit('rd_rib')) return;
  const white = new THREE.Color(0xe8ecf4);
  if (!JG) { // tyre walls on the outside of the sharp bends
    for (let i = 0; i < T.n; i += 2) {
      const p = T.pts[i]; if (!p.tyre) continue;
      const out = p.tyre, b = at(i, out * (p.wall - 0.42)); kitPut('rd_tyres', b.x, p.y, b.z, Math.atan2(-out * p.rx, -out * p.rz), (i / 2 | 0) % 2 ? cA : white);
    }
  }
  T.splitRanges.forEach(sr => { const i = sr[0] + 3, p = T.pts[i % T.n], b = at(i, 0); kitPut('rd_barrels', b.x, p.y + 0.7, b.z, Math.atan2(-p.tx, -p.tz), cA, cA); }); // the nose of each island
  T.tunnels.forEach(tn => {
    const a = tn[0], b = tn[1], sx = wl / 11.56;
    for (const sd of [-1, 1]) { const i = a - 2, p = T.pts[((i % T.n) + T.n) % T.n], q = at(i, sd * (wl - 1.3)); kitPut('rd_barrels', q.x, p.y, q.z, Math.atan2(-p.tx, -p.tz), cA, cA); } // cushions before the mouth
    for (let i = a + 1; i < b; i += 5) { const p = T.pts[i % T.n], q = at(i, 0); kitPut('rd_rib', q.x, p.y, q.z, p.th, null, ((i / 5 | 0) % 2 ? cL : cR), [sx, 1, 1]); }
    for (let i = a + 6; i < b - 3; i += 20) { const p = T.pts[i % T.n]; for (const sd of [-1, 1]) { const q = at(i, sd * 4.2); kitPut('rd_fan', q.x, p.y + TH - 0.6, q.z, p.th, null, new THREE.Color(0x40ff90)); } }
    for (let i = a + 2; i < b; i += 4) { const p = T.pts[i % T.n], q = at(i, 0, TH - 0.6); spots.push({ x: q.x, y: q.y, z: q.z, c: ((i / 4 | 0) % 2 ? cL : cR).clone().lerp(white, 0.55) }); flat(B.pool, at(i, 0), p.tx, p.tz, 7, wl * 1.5, ((i / 4 | 0) % 2 ? cL : cR), p.y + 0.05); } // the tunnel's own lamps light the road below
  });
};
RS.tunnelMat = c => { const t = RS.tileTex(c.rnd); t.anisotropy = c.aniso; c.kill.push(t); return new THREE.MeshStandardMaterial({ map: t, color: 0xaab0bc, roughness: 0.32, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x15171c }); };

// ---- Real light from the lamps nearest the camera -------------------------------------------------------
// A handful of point lights, always the same number so no shader is rebuilt, moved each frame to the
// lamps closest to the camera and faded in and out with distance, so cars brighten as they pass under.
RS.lights = c => {
  const { group, spots, lowDetail } = c, N = Math.max(0, Math.round(tune.lamp_lights * RS.set('lamps', lowDetail)));
  if (!N || !spots.length) return () => {};
  const L = []; for (let q = 0; q < N; q++) { const l = new THREE.PointLight(0xffffff, 0, tune.lamp_light_reach, 2); group.add(l); L.push(l); }
  const order = spots.map((s, k) => k), d2 = new Float32Array(spots.length), far = tune.lamp_light_reach * 3.2;
  return (time, cam) => {
    for (let k = 0; k < spots.length; k++) { const s = spots[k]; d2[k] = (s.x - cam.x) ** 2 + (s.y - cam.y) ** 2 + (s.z - cam.z) ** 2; }
    order.sort((a, b) => d2[a] - d2[b]);
    for (let q = 0; q < N; q++) {
      const l = L[q], k = order[q], s = spots[k]; if (k === undefined) { l.intensity = 0; continue; }
      const d = Math.sqrt(d2[k]), f = clamp(1 - (d - far * 0.55) / (far * 0.45), 0, 1);
      l.position.set(s.x, s.y, s.z); l.color.copy(s.c); l.intensity = tune.lamp_light_power * f;
    }
  };
};
