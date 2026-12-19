// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// Drawing: the WebGL renderer, the track world, the showroom, the figures line-up, particles
// and the per-frame sync from race state to meshes. Nothing here changes the race.
'use strict';

const vr = mulberry(90210); // look-only randomness: shake, flicker

const FX = { // one pool of additive sparks
  n: 900, head: 0, pos: null, col: null, vel: null, life: null, max: null, rgb: null, points: null,
  init(world) {
    const n = this.n; this.pos = new Float32Array(n * 3).fill(-9999); this.col = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.rgb = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.6, map: softDot(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false }));
    this.points.frustumCulled = false; this.points.renderOrder = 4; world.add(this.points);
  },
  emit(x, y, z, vx, vy, vz, life, r, g, b) {
    if (!this.pos) return; const i = this.head; this.head = (i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = life; this.max[i] = life; this.rgb[i * 3] = r; this.rgb[i * 3 + 1] = g; this.rgb[i * 3 + 2] = b;
  },
  burst(x, y, z, count, r, g, b, speed) { for (let i = 0; i < count; i++) { const a = vr() * TAU, u = vr() * 2 - 1, s = speed * (0.4 + vr() * 0.6), q = Math.sqrt(1 - u * u); this.emit(x, y, z, Math.cos(a) * q * s, Math.abs(u) * s * 0.8 + 1, Math.sin(a) * q * s, 0.35 + vr() * 0.4, r, g, b); } },
  step(dt) {
    SKID.step(dt); if (!this.pos) return;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; continue; }
      this.vel[i * 3 + 1] -= 9 * dt; this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = this.life[i] / this.max[i]; this.col[i * 3] = this.rgb[i * 3] * f; this.col[i * 3 + 1] = this.rgb[i * 3 + 1] * f; this.col[i * 3 + 2] = this.rgb[i * 3 + 2] * f;
    }
  },
  sync() { SKID.sync(); if (this.points) { this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true; } },
  clear() { if (this.pos) { this.life.fill(0); for (let i = 0; i < this.n; i++) this.pos[i * 3 + 1] = -9999; } },
};

const SKID = {
  n: 700, head: 0, pos: null, col: null, life: null, rgb: null, mesh: null, LIFE: 2.4,
  init(world) {
    const n = this.n; this.pos = new Float32Array(n * 12); this.col = new Float32Array(n * 12); this.life = new Float32Array(n); this.rgb = new Float32Array(n * 3);
    const idx = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; world.add(this.mesh);
  },
  add(ax, ay, az, bx, by, bz, w, r, g, b) {
    if (!this.pos) return; const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < 0.01) return;
    const px = -dz / l * w, pz = dx / l * w, i = this.head, o = i * 12; this.head = (i + 1) % this.n;
    const P = this.pos; P[o] = ax - px; P[o + 1] = ay; P[o + 2] = az - pz; P[o + 3] = ax + px; P[o + 4] = ay; P[o + 5] = az + pz; P[o + 6] = bx + px; P[o + 7] = by; P[o + 8] = bz + pz; P[o + 9] = bx - px; P[o + 10] = by; P[o + 11] = bz - pz;
    this.life[i] = this.LIFE; this.rgb[i * 3] = r; this.rgb[i * 3 + 1] = g; this.rgb[i * 3 + 2] = b;
  },
  step(dt) {
    if (!this.pos) return;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt; const f = Math.max(0, this.life[i] / this.LIFE) * 0.75, o = i * 12;
      for (let v = 0; v < 4; v++) { this.col[o + v * 3] = this.rgb[i * 3] * f; this.col[o + v * 3 + 1] = this.rgb[i * 3 + 1] * f; this.col[o + v * 3 + 2] = this.rgb[i * 3 + 2] * f; }
    }
  },
  sync() { if (this.mesh) { this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true; } },
  clear() { if (this.pos) { this.life.fill(0); this.col.fill(0); } },
};

// ---- Graphics settings ---------------------------------------------------------------------
// A preset sets every option; changing one option makes the set CUSTOM. res: share of the screen's own
// pixels drawn (cap: the most pixels per CSS pixel); lamps, road and scenery multiply the amounts the
// tuning in config.js asks for; dist multiplies how far scenery is drawn.
const GFX_PRESETS = {
  low:    { res: 0.67, cap: 1.25, bloom: false, lamps: 0,    road: 0.4, scenery: 0.5,  dist: 0.6, rain: false },
  medium: { res: 0.85, cap: 1.5,  bloom: true,  lamps: 0.5,  road: 0.7, scenery: 0.8,  dist: 0.8, rain: true },
  high:   { res: 1,    cap: 1.75, bloom: true,  lamps: 1,    road: 1,   scenery: 1,    dist: 1,   rain: true },
  ultra:  { res: 1,    cap: 2,    bloom: true,  lamps: 1.67, road: 1.5, scenery: 1.25, dist: 1.5, rain: true },
};
const GFX_KEYS = ['res', 'cap', 'bloom', 'lamps', 'road', 'scenery', 'dist', 'rain'], GFX_WORLD = ['lamps', 'road', 'scenery', 'dist', 'rain']; // the second list is built into a map: a change rebuilds it
const GS = Object.assign({ preset: 'auto', auto: true, fps: false, dyn: 1, bloomOff: false }, GFX_PRESETS.high); // what the drawing reads; dyn: auto's resolution
function gfxValues(g) { // the options a saved setting stands for
  const base = GFX_PRESETS[g.preset === 'auto' || g.preset === 'custom' || !GFX_PRESETS[g.preset] ? 'high' : g.preset], o = {};
  for (const k of GFX_KEYS) o[k] = g.preset === 'custom' && g[k] != null ? g[k] : base[k];
  return o;
}
function gfxPixelRatio() { return Math.max(0.5, Math.min(devicePixelRatio || 1, GS.cap) * GS.res * (GS.auto ? GS.dyn : 1)); }

const TRAIL_RED = new THREE.Color(1, 0.12, 0.2);
const GFX = {
  ok: false, renderer: null, world: null, camera: null, composer: null, renderPass: null, bloom: null,
  tw: null, trackIdx: -1, T: null, objs: null, show: null, fig: null, w: 1, h: 1, light: null, figLabels: [],

  init(glCanvas) {
    try { this.renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: !CHEAP, powerPreference: 'high-performance' }); }
    catch (e) { this.ok = false; return false; }
    const r = this.renderer; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = false;
    this.world = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.3, 3200);
    this.light = new THREE.PointLight(0xffffff, 0, 10, 1.6); this.world.add(this.light);
    FX.init(this.world); SKID.init(this.world); this.ok = true;
    return true;
  },
  applySettings(g) { // from the options: set what the drawing reads; a change to the world rebuilds the map next time it loads
    const v = gfxValues(g), key = JSON.stringify([g.preset, v, !!g.fps]); if (key === this._gkey) return; this._gkey = key;
    const world = GFX_WORLD.map(k => GS[k]).join();
    Object.assign(GS, v, { preset: g.preset, auto: g.preset === 'auto', fps: !!g.fps }); if (!GS.auto) { GS.dyn = 1; GS.bloomOff = false; }
    if (GFX_WORLD.map(k => GS[k]).join() !== world) this.trackIdx = -1;
    this.composer = null; this.resize(this.w, this.h);
  },
  // AUTO: once a second, a slow frame rate takes the resolution down a step; a steady fast one brings it back up.
  // At the lowest step and still slow, bloom goes. Only in a race, where it matters.
  autoTick(ms, racing) {
    if (!this.ok || !GS.auto || CHEAP) return;
    const a = this._auto || (this._auto = { ema: 16.7, t: 0, since: 0, slow: 0 });
    if (!racing || ms > 250) return; // a stall (a map loading) says nothing about the frame rate
    a.ema += (ms - a.ema) * 0.08; a.t += ms / 1000; a.since += ms / 1000; if (a.t < 1) return; a.t = 0;
    const slowMs = 1000 / tune.auto_fps_low, fastMs = 1000 / tune.auto_fps_high;
    if (a.ema > slowMs) { if (GS.dyn > tune.auto_res_min + 1e-3) { GS.dyn = Math.max(tune.auto_res_min, GS.dyn - 0.1); a.since = 0; this.resize(this.w, this.h); } else if (++a.slow >= 5 && !GS.bloomOff && GS.bloom) { GS.bloomOff = true; this.composer = null; this.resize(this.w, this.h); } }
    else { a.slow = 0; if (a.ema < fastMs && a.since > 6 && GS.dyn < 1) { GS.dyn = Math.min(1, GS.dyn + 0.05); a.since = 3; this.resize(this.w, this.h); } }
  },
  resize(w, h) {
    this.w = w; this.h = h; if (!this.ok) return;
    const pr = CHEAP ? 0.5 : gfxPixelRatio();
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (!CHEAP && GS.bloom && !GS.bloomOff) {
      if (!this.composer) {
        this.composer = new THREE.EffectComposer(this.renderer); this.renderPass = new THREE.RenderPass(this.world, this.camera);
        this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.45, 0.8);
        this.lens = new THREE.ShaderPass({
          uniforms: { tDiffuse: { value: null }, amount: { value: 1 } },
          vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform sampler2D tDiffuse; uniform float amount; varying vec2 vUv; void main() { vec2 d = vUv - 0.5; float r2 = dot(d, d); vec2 o = d * r2 * 0.014 * amount; vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b); c *= 1.0 - r2 * 1.55 * amount; gl_FragColor = vec4(c, 1.0); }',
        });
        this.composer.addPass(this.renderPass); this.composer.addPass(this.bloom); this.composer.addPass(this.lens); this.composer.addPass(new THREE.OutputPass());
      }
      this.composer.setPixelRatio(pr); this.composer.setSize(w, h);
    } else this.composer = null;
  },
  render(scene, camera) {
    if (!this.ok) return;
    if (this.composer) { this.renderPass.scene = scene; this.renderPass.camera = camera; this.composer.render(); }
    else this.renderer.render(scene, camera);
  },

  // ---- Tracks ----
  loadTrack(idx, weather) {
    const def = TRACKS[idx], wx = weather || 'auto';
    if (this.trackIdx === idx && this.T && this.wx === wx) return this.T;
    const T = sampleTrack(def, tune.road_half_width, tune.shoulder); this.T = T; this.trackIdx = idx; this.wx = wx; T.theme = weatherTheme(def.theme, wx); // the map's look under this race's weather
    if (!this.ok) return T;
    if (this.tw) { this.world.remove(this.tw.group); this.tw.dispose(); }
    this.tw = buildTrackWorld(T, this.renderer, CHEAP || GS.scenery < 0.75);
    this.world.add(this.tw.group); this.world.fog = this.tw.fog; this.world.background = this.tw.bg; this.world.environment = this.tw.env;
    return T;
  },
  skid(k, side, x, y, z, r, g, b) { // one more length of trail behind a drifting wheel
    const p = k.skid[side]; if (p && (p.x - x) ** 2 + (p.z - z) ** 2 < 9) SKID.add(p.x, p.y, p.z, x, y, z, 0.16, r, g, b);
    k.skid[side] = { x, y, z };
  },
  raceBuilt(R) {
    FX.clear(); SKID.clear(); if (!this.ok) return;
    if (GS.auto && GS.bloomOff) { GS.bloomOff = false; this.composer = null; this.resize(this.w, this.h); } // AUTO tries the glow again each race
    const o = { cubes: [], hz: [], chips: null, list: [] }, th = R.def.theme;
    R.cubes.forEach(c => { const m = makeItemMesh('cube'); m.position.set(c.x, c.y, c.z); this.world.add(m); o.cubes.push(m); o.list.push(m); });
    R.hz.forEach(h => { const m = makeHazard(h.look, th.accent); this.world.add(m); o.hz.push(m); o.list.push(m); });
    if (R.chips.length) {
      const g = new THREE.CylinderGeometry(0.52, 0.52, 0.14, 6); g.rotateX(Math.PI / 2);
      o.chips = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffc23d, toneMapped: false }), R.chips.length); o.chips.frustumCulled = false; this.world.add(o.chips);
    }
    this.light.color.set(R.focus.def.accent); this.light.intensity = 7;
    for (const k of R.karts) { // light trails: two ribbons from the tail lights, drawn when the car is quick
      const N = tune.trail_len, g = new THREE.BufferGeometry(), pos = new Float32Array(2 * N * 2 * 3), col = new Float32Array(2 * N * 2 * 3), idx = [];
      for (let r = 0; r < 2; r++) for (let i = 0; i < N - 1; i++) { const a = (r * N + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); mesh.frustumCulled = false; mesh.renderOrder = 3;
      this.world.add(mesh); o.list.push(mesh); k.trail = { mesh, pts: [[], []], acc: new THREE.Color(k.def.accent) };
    }
    this.objs = o;
  },
  trailStep(k, x, y, z, h, kmh, boosted) { // add the tail lights' new place, drop the oldest, rebuild the ribbons
    const tr = k.trail, tp = k.mesh.tailPts, N = tune.trail_len, c = Math.cos(h), s = Math.sin(h), on = Math.abs(k.v) > tune.trail_min_speed && !k.fallT;
    for (let r = 0; r < 2; r++) { const L = tr.pts[r], lx = tp[r][0], ly = tp[r][1], lz = tp[r][2], px = x + c * lx + s * lz, pz = z - s * lx + c * lz, py = y + ly;
      if (on) { const last = L[0]; if (!last || (last[0] - px) ** 2 + (last[2] - pz) ** 2 > 0.16) { L.unshift([px, py, pz]); if (L.length > N) L.pop(); } else { last[0] = px; last[1] = py; last[2] = pz; } } else if (L.length) L.pop(); }
    const pos = tr.mesh.geometry.attributes.position, col = tr.mesh.geometry.attributes.color, base = boosted ? tr.acc : TRAIL_RED;
    for (let r = 0; r < 2; r++) { const L = tr.pts[r];
      for (let i = 0; i < N; i++) { const a = (r * N + i) * 2, P = L[Math.min(i, L.length - 1)] || [x, y, z], Q = L[Math.min(i + 1, L.length - 1)] || P, dx = P[0] - Q[0], dz = P[2] - Q[2], dl = Math.hypot(dx, dz) || 1, wx = -dz / dl * 0.07, wz = dx / dl * 0.07, f = i < L.length ? Math.pow(1 - i / N, 1.6) : 0;
        pos.setXYZ(a, P[0] + wx, P[1], P[2] + wz); pos.setXYZ(a + 1, P[0] - wx, P[1], P[2] - wz); col.setXYZ(a, base.r * f, base.g * f, base.b * f); col.setXYZ(a + 1, base.r * f, base.g * f, base.b * f); } }
    pos.needsUpdate = true; col.needsUpdate = true;
  },
  raceCleared() {
    if (!this.ok || !this.objs) return;
    this.objs.list.forEach(m => { this.world.remove(m); m.traverse(q => { if (q.geometry && !(q.geometry.userData && q.geometry.userData.shared)) q.geometry.dispose(); (Array.isArray(q.material) ? q.material : q.material ? [q.material] : []).forEach(t => t.dispose && t.dispose()); }); });
    if (this.objs.chips) { this.world.remove(this.objs.chips); this.objs.chips.geometry.dispose(); this.objs.chips.material.dispose(); }
    this.objs = null; this.light.intensity = 0;
  },
  makeGhost(kartId) {
    const def = KARTS.find(k => k.id === kartId), m = makeKart(kartId, def.paint, def.accent, {});
    const mat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false });
    m.group.traverse(q => { if (q.isMesh) q.material = mat; }); m.shield.visible = false; m.aura.visible = false; m.flames.forEach(f => { f.visible = false; });
    if (this.ok) this.world.add(m.group);
    return m;
  },

  // ---- A frame of the race ----
  drawRace(R, alpha, time) {
    if (!this.ok) return;
    const T = R.T, M = this._m || (this._m = new THREE.Matrix4()), Q = this._q || (this._q = new THREE.Quaternion()), E = this._e || (this._e = new THREE.Euler()), V = this._v || (this._v = new THREE.Vector3()), S = this._s || (this._s = new THREE.Vector3());
    const racing = R.phase === 'race' || R.phase === 'done';
    for (const k of R.karts) { // each car: where it is, and every moving part of it
      const m = k.mesh, x = lerp(k.px, k.x, alpha), y = lerp(k.py, k.y, alpha), z = lerp(k.pz, k.z, alpha), h = k.ph + angDiff(k.h, k.ph) * alpha, p = T.pts[k.seg];
      const spd = clamp(Math.abs(k.v) / 30, 0, 1.5), boosted = k.boostT > 0 || k.burning || k.hardT > 0, sv = k.sv || 0;
      m.group.position.set(x, y, z); m.group.rotation.y = h;
      m.tilt.rotation.x = -Math.atan(p.slope * Math.cos(angDiff(k.h, p.th)));
      const hop = k.hopT > 0 ? Math.sin(Math.PI * (1 - k.hopT / 0.22)) * 0.36 : 0, pop = k.spinT > 0 ? Math.sin(Math.PI * clamp(k.spinT / tune.spin_time, 0, 1)) * 0.45 : 0;
      const bob = m.hover ? 0.14 + Math.sin(time * 5 + k.idx) * 0.05 : Math.sin(k.wheelA * 2.1 + k.idx) * 0.012 * spd + (k.offroad ? Math.sin(k.wheelA * 6) * 0.03 : 0); // suspension, and the grate's rattle
      m.body.position.y = hop + bob + pop + k.air + (!racing && k.rev > 0.5 ? Math.sin(time * 60 + k.idx) * 0.012 : 0); // k.air: up a ramp, or off its lip
      m.body.rotation.y = -k.slip + k.spinA + (k.slickT > 0 ? Math.sin(time * 28) * 0.3 : 0);                 // the slide angle
      m.body.rotation.z = -sv * (m.hover ? 0.2 : 0.1) * clamp(k.v / 20, 0, 1) - k.slip * 0.14;                 // roll into the bend
      m.body.rotation.x = clamp(-k.accVis * 0.0045, -0.07, 0.09) + (boosted ? -0.045 : 0) + (k.flying ? clamp(-k.vy * 0.03, -0.3, 0.32) : k.onRamp ? -0.2 : 0) + (k.trick && k.flying ? Math.sin(time * 14) * 0.25 : 0);                     // squat under power, dive under brakes
      for (const w of m.wheels) { w.spin.rotation.x = k.wheelA / w.r; if (w.front) w.pivot.rotation.y = -sv * 0.42 + k.slip * 0.5; } // front wheels counter-steer in a slide
      m.driver.rotation.z = -sv * 0.2; m.driver.rotation.y = -sv * 0.3 - k.slip * 0.4; if (m.steer) m.steer.rotation.z = sv * 1.7 - k.slip * 1.2; // hands turn the wheel                         // the driver leans and looks into the bend
      for (const q of m.spin3) q.o.rotation[q.axis] = time * q.rate;
      m.mats.tail.color.setRGB(k.braking ? 1 : 0.42, k.braking ? 0.16 : 0.04, k.braking ? 0.2 : 0.06);         // brake lights
      const fl = boosted ? 1.5 + Math.sin(time * 40 + k.idx) * 0.3 : k.ocOn ? 0.95 + Math.sin(time * 60 + k.idx) * 0.15 : (racing && k.thr > 0.3 ? 0.34 + Math.sin(time * 50 + k.idx) * 0.08 : 0), fw = boosted ? 1.5 : k.ocOn ? 1 : 0.8;
      for (const f of m.flames) { f.visible = fl > 0; if (fl > 0) { f.scale.set(fw, fl, fw); f.position.z = f.userData.z - fl * 0.5; } }
      m.mats.flame.color.setHex(k.burning ? 0x40d0ff : boosted ? 0xffa040 : k.ocOn ? (k.heat > tune.oc_redline ? 0xff2a2a : 0xd8f2ff) : 0xff6a30); // overclocked: a white-hot flame, red past the redline
      m.shield.visible = k.shieldT > 0 || k.bulT > 0; m.shield.material.color.setHex(k.bulT > 0 ? 0xffb35a : 0x6ba8ff); if (m.shield.visible) m.shield.rotation.y = time * 1.6;
      m.aura.visible = k.hardT > 0 || k.phaseT > 0; if (k.hardT > 0) m.aura.material.color.setHSL((time * 1.4) % 1, 1, 0.62); else if (k.phaseT > 0) m.aura.material.color.setHex(0x9ff8ff);
      m.glowMat.opacity = 0.26 + (boosted ? 0.4 : 0) + (k.drift ? 0.12 * k.tier : 0);
      const lv = m.mats.paint.userData.liv; if (lv) { lv.uLivGlow.value = tune.livery_glow + (boosted ? tune.livery_boost_glow : 0) + (k.drift ? 0.25 * k.tier : 0) + (k.ocOn ? 0.6 + k.heat : 0) + (k.hotT > 0 ? 1.5 * (Math.sin(time * 18) > 0 ? 1 : 0) : 0); lv.uLivTime.value = time; } // the livery's lines burn brighter on boost
      if (m.plate) m.plate.material.opacity = 0.62 + 0.18 * Math.sin(time * 9 + k.idx) - (Math.sin(time * 31 + k.idx * 3) > 0.97 ? 0.4 : 0); // the hologram flickers
      if (k.trail) this.trailStep(k, x, y + m.body.position.y, z, h, spd * 30, boosted);
      m.group.visible = k._vis = !(k.invT > 0 && k.spinT <= 0 && Math.floor(time * 18) % 2 === 0) && !(k.phaseT > 0 && Math.floor(time * 24 + k.idx) % 3 === 0); // phased: a flickering hologram
      if (k !== R.focus && !R.demo && (x - lerp(R.cam.px, R.cam.x, alpha)) ** 2 + (z - lerp(R.cam.pz, R.cam.z, alpha)) ** 2 < 14) m.group.visible = false; // a rival sitting on the camera would block the view
    }
    if (R.ghost) {
      const g = R.ghost, p = R.player, f = Math.max(0, (R.t - p.lapStart) / (STEP * 6)), i = Math.floor(f), n = g.data.length / 4;
      if (i + 1 < n && R.phase === 'race' && p.lap >= 1) {
        const a = i * 4, b = a + 4, w = f - i; g.mesh.group.visible = true;
        g.mesh.group.position.set(lerp(g.data[a], g.data[b], w) / 10, lerp(g.data[a + 1], g.data[b + 1], w) / 10, lerp(g.data[a + 2], g.data[b + 2], w) / 10);
        g.mesh.group.rotation.y = g.data[a + 3] / 100 + angDiff(g.data[b + 3] / 100, g.data[a + 3] / 100) * w;
      } else g.mesh.group.visible = false;
    }
    for (const e of R.ents) {
      const m = e.mesh; m.position.set(e.x, e.y, e.z);
      if (e.type === 'seeker' || e.type === 'slug') m.rotation.y = e.h;
      else if (e.type === 'mine') { m.rotation.y = time * 2; m.userData.blink.visible = Math.floor(time * 6) % 2 === 0; }
      else if (e.type === 'slick') m.scale.set(tune.slick_radius, 1, tune.slick_radius);
      else if (e.type === 'lance') { const r = tune.lance_radius * (e.struck ? 1 : 0.4 + 0.6 * clamp(e.t / tune.lance_delay, 0, 1)); m.userData.ring.scale.set(r, r, 1); m.userData.ring.rotation.z = time * 3; m.userData.beam.visible = !!e.struck; m.userData.beam.scale.set(tune.lance_radius * 0.45 * (1 - clamp((e.t - tune.lance_delay) / 0.5, 0, 1)), 1, tune.lance_radius * 0.45 * (1 - clamp((e.t - tune.lance_delay) / 0.5, 0, 1))); }
      else if (e.type === 'emp') { const r = (e.r || tune.emp_radius) * clamp(e.t / 0.6, 0.02, 1); m.scale.set(r, r * 0.5, r); }
      else if (e.type === 'grapple' && e.target) { const o = e.owner, tg = e.target; m.position.set(o.x, o.y + 0.9, o.z); m.scale.set(1, 1, Math.max(0.1, Math.hypot(tg.x - o.x, tg.y - o.y, tg.z - o.z))); m.lookAt(tg.x, tg.y + 0.9, tg.z); }
      else if (e.type === 'smoke') { m.scale.setScalar(Math.min(1, e.t * 2) * tune.smoke_radius / 7); m.rotation.y = time * 0.15; m.userData.mat.opacity = 0.55 * clamp((tune.smoke_life - e.t) / 1.5, 0, 1); }
      else if (e.type === 'decoy') { m.rotation.set(time * 0.9, time * 1.3, 0); m.position.y = e.y + Math.sin(time * 2.2) * 0.15; }
      else if (e.type === 'chain') { if (!m.userData.built) { m.userData.built = true; const P = []; e.pts.forEach((a, i) => { if (!i) return; const b = e.pts[i - 1]; for (let q = 0; q < 8; q++) { const u0 = q / 8, u1 = (q + 1) / 8, j = (u, n) => (u > 0 && u < 1 ? Math.sin(n * 12.9898 + u * 78.233) * 0.9 : 0); for (const u of [u0, u1]) P.push(lerp(b[0], a[0], u) + j(u, i) - e.x, lerp(b[1], a[1], u) + j(u, i + 3) * 0.6 - e.y, lerp(b[2], a[2], u) + j(u, i + 7) - e.z); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.add(new THREE.LineSegments(g, m.userData.mat)); }
        m.userData.mat.opacity = clamp(1 - e.t / 0.45, 0, 1); }
    }
    const o = this.objs;
    if (o) {
      R.cubes.forEach((c, i) => { const m = o.cubes[i]; m.visible = c.t <= 0; m.rotation.set(time * 0.9, time * 1.3 + i, 0); m.position.y = c.y + Math.sin(time * 2.2 + i) * 0.15; });
      if (o.chips) {
        R.chips.forEach((c, i) => { const s = c.t > 0 ? 0.0001 : 1; M.compose(V.set(c.x, c.y + Math.sin(time * 3 + i * 0.7) * 0.08, c.z), Q.setFromEuler(E.set(0, time * 3.2 + i * 0.5, 0)), S.set(s, s, s)); o.chips.setMatrixAt(i, M); });
        o.chips.instanceMatrix.needsUpdate = true;
      }
      R.hz.forEach((h, i) => {
        const m = o.hz[i], sp = m.userData.spin; m.position.set(h.x, h.y + (h.look === 'drone' || h.look === 'orb' ? Math.sin(time * 2.4 + i) * 0.18 : 0), h.z); m.rotation.y = h.th || 0;
        if (h.look === 'barrel' || h.look === 'boulder') sp[0].rotation[h.look === 'barrel' ? 'y' : 'z'] = h.latNow / 1.15;
        else if (h.look === 'raptor') { const u = m.userData, dl = h.latNow - (u.pl === undefined ? h.latNow : u.pl); u.pl = h.latNow; if (dl) u.dir = dl > 0 ? 1 : -1; m.rotation.y = (h.th || 0) - (u.dir || 1) * Math.PI / 2; sp.forEach((q, n) => { q.rotation.x = Math.sin(time * 15 + n * Math.PI) * 0.6; }); m.position.y += Math.abs(Math.sin(time * 15)) * 0.12; } // it runs the way it faces
        else if (h.look === 'rock') { /* still */ }
        else if (h.look === 'orb') { sp[0].rotation.z = time * 2.4; sp[1].rotation.y = time * 1.7; }
        else sp.forEach((s, q) => { s.rotation.y = time * (22 + q) * (h.look === 'sentry' ? 0.3 : 1); });
      });
    }
    const setView = (c, f, cam, aspect) => { // one camera: where it is, what it looks at, and the scene around it
      const sh = c.shake * (REDUCED_MOTION ? 0.2 : 1);
      cam.position.set(lerp(c.px, c.x, alpha) + (vr() - 0.5) * sh, lerp(c.py, c.y, alpha) + (vr() - 0.5) * sh, lerp(c.pz, c.z, alpha) + (vr() - 0.5) * sh);
      cam.lookAt(lerp(c.plx, c.lx, alpha), lerp(c.ply, c.ly, alpha), lerp(c.plz, c.lz, alpha));
      const fov = lerp(c.pfov, c.fov, alpha); if (Math.abs(fov - cam.fov) > 0.01 || Math.abs(cam.aspect - aspect) > 1e-4) { cam.fov = fov; cam.aspect = aspect; cam.updateProjectionMatrix(); }
      this.light.position.set(lerp(f.px, f.x, alpha), f.y + 0.45, lerp(f.pz, f.z, alpha));
      if (this.tw) this.tw.update(time, cam.position, { phase: R.phase, phaseT: R.phaseT, tunnel: T.inTunnel(f.seg), demo: R.demo });
    };
    FX.sync();
    if (!R.split) { setView(R.cam, R.focus, this.camera, this.w / this.h); this.render(this.world, this.camera); return; }
    // Two players: the top half follows player 1, the bottom half player 2. No glow pass: it works on the whole frame.
    const r = this.renderer, w = this.w, hh = this.h / 2, cam2 = this.camera2 || (this.camera2 = new THREE.PerspectiveCamera(62, 1, 0.3, 3200));
    r.setScissorTest(true);
    for (const [c, f, cam, y] of [[R.cam, R.player, this.camera, hh], [R.cam2, R.player2, cam2, 0]]) {
      const cx = lerp(c.px, c.x, alpha), cz = lerp(c.pz, c.z, alpha);
      for (const k of R.karts) k.mesh.group.visible = k._vis !== false && !(k !== f && (lerp(k.px, k.x, alpha) - cx) ** 2 + (lerp(k.pz, k.z, alpha) - cz) ** 2 < 14); // a car on this camera would block the view
      setView(c, f, cam, w / hh); r.setViewport(0, y, w, hh); r.setScissor(0, y, w, hh); r.render(this.world, cam);
    }
    r.setScissorTest(false); r.setViewport(0, 0, w, this.h);
    if (Math.abs(this.camera.aspect - w / this.h) > 1e-4) { this.camera.aspect = w / this.h; this.camera.updateProjectionMatrix(); }
  },

  // ---- The showroom: one kart on a turntable ----
  buildShow() {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x05060d); let bg = null;
    if (HAS_ART) { bg = artTex(ART.garage, { clamp: true }); s.background = bg; s.backgroundIntensity = 0.62; } else s.fog = new THREE.FogExp2(0x05060d, 0.03); // the painted garage stands behind the turntable
    const env = new THREE.Scene(); env.background = new THREE.Color(0x080a14);
    const panel = (hex, k, x, y, z, w, h, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; env.add(m); };
    panel(0xff2bd6, 0.9, -20, 6, 0, 40, 5, Math.PI / 2); panel(0x19e3ff, 0.9, 20, 6, 0, 40, 5, Math.PI / 2); panel(0xffffff, 0.9, 0, 12, -20, 30, 5, 0); panel(0xffb020, 0.6, 0, 3, 20, 40, 3, 0);
    const pm = new THREE.PMREMGenerator(this.renderer); s.environment = pm.fromScene(env, 0.04).texture;
    if (HAS_ART) whenArt(artImage(ART.garage), () => { const t = artTex(ART.garage, { clamp: true }); t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; const p2 = new THREE.PMREMGenerator(this.renderer); s.environment = p2.fromEquirectangular(t).texture; p2.dispose(); t.dispose(); }); // the garage itself in the paint
    pm.dispose();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: 0x0a0c14, metalness: 0.6, roughness: 0.5, envMapIntensity: 0.6 })); floor.rotation.x = -Math.PI / 2; if (!HAS_ART) s.add(floor);
    if (HAS_ART) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: softDot(), color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.005; s.add(sh); }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.22, 48), new THREE.MeshStandardMaterial({ color: 0x161a26, metalness: 0.9, roughness: 0.3 })); disc.position.y = 0.11; s.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.42, 0.05, 6, 64), new THREE.MeshBasicMaterial({ color: 0x19e3ff, toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.23; s.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.04, 6, 64), new THREE.MeshBasicMaterial({ color: 0xff2bd6, toneMapped: false })); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.03; s.add(ring2);
    for (let i = 0; i < (HAS_ART ? 0 : 7); i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 9, 0.14), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff2bd6 : 0x19e3ff, toneMapped: false })); const a = -1.3 + i * 0.43; b.position.set(Math.sin(a) * 13, 4.5, -Math.cos(a) * 13); s.add(b); }
    s.add(new THREE.HemisphereLight(0x8fa8ff, 0x10121c, 1.4)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(4, 8, 6); s.add(d);
    const d2 = new THREE.DirectionalLight(0xff2bd6, 0.5); d2.position.set(-6, 6, -4); s.add(d2);
    const cam = new THREE.PerspectiveCamera(36, this.w / this.h, 0.2, 200);
    this.show = { scene: s, cam, kart: null, key: '', spin: new THREE.Group(), bg }; s.add(this.show.spin); this.show.spin.position.y = 0.22;
  },
  drawShow(kartId, paintHex, time, shift, opts) {
    if (!this.ok) return; if (!this.show) this.buildShow();
    const sh = this.show, def = KARTS.find(k => k.id === kartId), hex = paintHex != null ? paintHex : def.paint, key = kartId + ':' + hex + ':' + JSON.stringify(opts || {});
    if (sh.key !== key) { if (sh.kart) { sh.spin.remove(sh.kart.group); sh.kart.dispose(); } sh.kart = makeKart(kartId, hex, def.accent, opts || {}); sh.spin.add(sh.kart.group); sh.key = key; }
    sh.spin.rotation.y = time * 0.5 + 0.6; if (sh.kart.hover) sh.kart.body.position.y = 0.14 + Math.sin(time * 3) * 0.05;
    for (const q of sh.kart.spin3) q.o.rotation[q.axis] = time * q.rate; for (const w of sh.kart.wheels) w.spin.rotation.x = time * 1.5;
    if (sh.bg) { const ia = 2048 / 878, va = this.w / this.h; if (va < ia) { sh.bg.repeat.set(va / ia, 1); sh.bg.offset.set((1 - va / ia) / 2, 0); } else { sh.bg.repeat.set(1, ia / va); sh.bg.offset.set(0, (1 - ia / va) / 2); } } // cover the view, whatever its shape
    const far = shift < -2.5 ? 1.32 : 1; // beside a wide panel the car sits further back, up and to the right
    sh.cam.aspect = this.w / this.h; sh.cam.position.set(6.6 * far, 3.0 * far, 8.2 * far); sh.cam.lookAt(shift || 0, far > 1 ? -0.7 : 0.7, 0); sh.cam.updateProjectionMatrix();
    this.render(sh.scene, sh.cam);
  },

  // ---- The figures line-up: every kart and hazard side by side, named ----
  buildFig() {
    if (!this.show) this.buildShow();
    const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0c16); s.environment = this.show.scene.environment;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.MeshStandardMaterial({ color: 0x1a1e2c, metalness: 0.5, roughness: 0.5 })); floor.rotation.x = -Math.PI / 2; if (!HAS_ART) s.add(floor);
    if (HAS_ART) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: softDot(), color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.005; s.add(sh); }
    s.add(new THREE.HemisphereLight(0xffffff, 0x30344a, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(6, 14, 10); s.add(d);
    const cam = new THREE.PerspectiveCamera(30, this.w / this.h, 0.5, 300); const labels = [];
    KARTS.forEach((k, i) => { // all forty cars, each with a different driver and one part bolted on
      const part = PARTS[i % PARTS.length], parts = {}; parts[part.slot] = part.id;
      const m = makeKart(k.id, k.paint, k.accent, { look: HEROES[i % HEROES.length].look, parts }), x = (i % 8 - 3.5) * 6.2, z = -30 + Math.floor(i / 8) * 7.2;
      m.group.position.set(x, 0, z); m.group.rotation.y = 0.95; m.glowMat.opacity = 0.18; m.beam.visible = false; s.add(m.group); labels.push({ name: k.name, p: new THREE.Vector3(x, 0, z + 3.4) });
    });
    ['drone', 'crate', 'orb', 'barrel', 'sentry', 'bollard', 'raptor', 'boulder', 'rock'].forEach((look, i) => { const m = makeHazard(look, 0xff3b5c), x = (i - 4) * 5.2, z = 15.5; m.position.set(x, 0, z); m.rotation.y = 0.5; s.add(m); labels.push({ name: look.toUpperCase(), p: new THREE.Vector3(x, 0, z + 3.2) }); });
    this.fig = { scene: s, cam, labels };
  },
  drawFigures() {
    if (!this.ok) return; if (!this.fig) this.buildFig();
    const f = this.fig; f.cam.aspect = this.w / this.h; f.cam.fov = 34; f.cam.position.set(0, 58, 54); f.cam.lookAt(0, 0, -5.5); f.cam.updateProjectionMatrix(); f.cam.updateMatrixWorld();
    this.figLabels = f.labels.map(l => { const v = l.p.clone().project(f.cam); return { name: l.name, x: (v.x * 0.5 + 0.5), y: (-v.y * 0.5 + 0.5) }; });
    this.render(f.scene, f.cam);
  },
};
