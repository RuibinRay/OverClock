// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// Every figure in the game, built from code: the forty cars (each its own silhouette), the
// drivers' helmets, the bolt-on parts, the hazards that patrol the tracks, and the items.
// Forward is +z, the ground is y = 0.
'use strict';

let _dotTex = null;
let _rectTex = null;
function softRect() { // a soft-edged rectangle: the shadow of a car's body on the road
  if (!_rectTex) _rectTex = canvasTex(64, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.filter = 'blur(7px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect ? g.roundRect(12, 12, w - 24, h - 24, 10) : g.rect(12, 12, w - 24, h - 24); g.fill(); g.filter = 'none'; }, { clamp: true });
  return _rectTex;
}
function softDot() {
  if (!_dotTex) _dotTex = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,0.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, { clamp: true });
  return _dotTex;
}

// Surface textures shared by every car, made once: metal flake under the clear coat, and a carbon twill.
let _flake = null, _carbon = null;
function flakeTex() {
  if (!_flake) { _flake = canvasTex(128, 128, (g, w, h) => { const r = mulberry(31), im = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const a = r() * TAU, k = r() < 0.5 ? 0.35 * r() : 0; im.data[i * 4] = 128 + Math.cos(a) * k * 127; im.data[i * 4 + 1] = 128 + Math.sin(a) * k * 127; im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }, { data: true }); _flake.repeat.set(3, 3); }
  return _flake;
}
function carbonTex() {
  if (!_carbon) { _carbon = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#16181e'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const on = ((x + y) / 8) % 2 === 0, gr = g.createLinearGradient(x, y, x + (on ? 8 : 0), y + (on ? 0 : 8)); gr.addColorStop(0, '#20232a'); gr.addColorStop(0.5, '#2e323b'); gr.addColorStop(1, '#1c1e24'); g.fillStyle = gr; g.fillRect(x + 0.5, y + 0.5, 7, 7); } }); _carbon.repeat.set(6, 6); }
  return _carbon;
}
// A part modelled in Blender (assets/models.js) as geometry with material groups. Shared between
// cars, so a car's dispose leaves it alone. mirror: flipped across x, for the left-hand wheels.
const _MODEL = {};
function modelGeo(name, mirror) {
  const key = name + (mirror ? ':m' : ''); if (_MODEL[key]) return _MODEL[key];
  const M = typeof window !== 'undefined' && window.MODELS && window.MODELS[name]; if (!M) return null;
  const dec = (b64, T) => { const s2 = atob(b64), u = new Uint8Array(s2.length); for (let i = 0; i < s2.length; i++) u[i] = s2.charCodeAt(i); return new T(u.buffer); };
  const pos = dec(M.pos, Float32Array), nor = dec(M.nor, Float32Array), uv = dec(M.uv, Float32Array), idx = dec(M.idx, Uint32Array);
  if (mirror) { for (let i = 0; i < pos.length; i += 3) { pos[i] = -pos[i]; nor[i] = -nor[i]; } for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  if (M.col) g.setAttribute('color', new THREE.BufferAttribute(dec(M.col, Uint8Array), 3, true)); // occlusion baked in Blender
  M.groups.forEach((q, i) => g.addGroup(q.start, q.count, i)); g.computeBoundingSphere(); g.userData = { shared: true, mats: M.groups.map(q => q.mat), meta: M };
  return (_MODEL[key] = g);
}
// The textures of a car modelled by image-to-3D, decoded once and shared by every copy of it.
const _HTEX = {};
function hyperTex(id) {
  if (_HTEX[id]) return _HTEX[id];
  const t = (window.MODELS[id] && window.MODELS[id].tex) || {}, o = {};
  for (const k of ['map', 'orm']) if (t[k]) { const im = new Image(); im.src = t[k]; const tx = new THREE.Texture(im); tx.colorSpace = k === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace; tx.anisotropy = 8; whenArt(im, () => { tx.needsUpdate = true; }); o[k] = tx; }
  return (_HTEX[id] = o);
}
function modelMesh(name, mirror, matFor) { const g = modelGeo(name, mirror); return g ? new THREE.Mesh(g, g.userData.mats.map(matFor)) : null; }
// A car is built from dozens of small parts; drawn one by one they cost a draw call each. The parts
// that never move are merged here into one mesh per material. Anything in skip, anything with
// children, anything see-through or hidden, stays as it is.
function bakeStatic(root, skip) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), buckets = new Map(), used = []; let units = 0;
  for (const o of root.children) { // every part, and every material of a part modelled in Blender, is one unit
    if (!o.isMesh || o.isInstancedMesh || skip.has(o) || o.children.length || !o.visible) continue;
    const g = o.geometry, multi = Array.isArray(o.material), mats = multi ? o.material : [o.material];
    if (mats.some(m => !m || m.transparent)) continue;
    const ranges = multi ? g.groups.map(q => ({ start: q.start, count: q.count, m: mats[q.materialIndex] })) : [{ start: 0, count: g.index ? g.index.count : g.attributes.position.count, m: mats[0] }];
    if (!ranges.length || ranges.some(r => !r.m)) continue;
    used.push(o);
    for (const r of ranges) { const key = r.m.uuid + (g.attributes.color ? ':c' : ''); if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push({ o, start: r.start, count: r.count, m: r.m }); units++; }
  }
  if (buckets.size >= units) return 0; // nothing would be saved
  const M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const list of buckets.values()) {
    const col = !!list[0].o.geometry.attributes.color, P = [], Nn = [], U = [], C = [];
    for (const u of list) {
      const geo = u.o.geometry, ix = geo.index, pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv, ca = geo.attributes.color;
      M.multiplyMatrices(inv, u.o.matrixWorld); N.getNormalMatrix(M); const flip = M.determinant() < 0;
      for (let t = u.start; t < u.start + u.count; t += 3) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { // a mirrored part turns its triangles round
        const i = ix ? ix.getX(t + k) : t + k; v.fromBufferAttribute(pa, i).applyMatrix4(M); P.push(v.x, v.y, v.z);
        if (na) { v.fromBufferAttribute(na, i).applyMatrix3(N).normalize(); Nn.push(v.x, v.y, v.z); } else Nn.push(0, 1, 0);
        U.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0); if (col) C.push(ca.getX(i), ca.getY(i), ca.getZ(i));
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.computeBoundingSphere(); root.add(new THREE.Mesh(g, list[0].m));
  }
  for (const o of used) { if (!(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose(); root.remove(o); }
  return units - buckets.size;
}
// A box with rounded edges: a row of vertices sits a radius in from each edge and the edge rows are
// pulled onto the rounding, so panels catch light along their edges the way pressed metal does.
function roundBoxGeo(w, h, d) {
  const r = Math.min(0.07, Math.min(w, h, d) * 0.24); if (r < 0.008) return new THREE.BoxGeometry(w, h, d);
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = [0, 0, 0], inner = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
    for (let a = 0; a < 3; a++) { if (Math.abs(v[a]) > 1e-6 && Math.abs(v[a]) < half[a] * 0.99) v[a] = Math.sign(v[a]) * (half[a] - r); inner[a] = clamp(v[a], -(half[a] - r), half[a] - r); }
    const dx = v[0] - inner[0], dy = v[1] - inner[1], dz = v[2] - inner[2], L = Math.hypot(dx, dy, dz);
    if (L > 1e-6) { p.setXYZ(i, inner[0] + dx / L * r, inner[1] + dy / L * r, inner[2] + dz / L * r); n.setXYZ(i, dx / L, dy / L, dz / L); } else p.setXYZ(i, v[0], v[1], v[2]);
  }
  return g;
}

function kartMats(paintHex, accentHex) {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: 0.6, roughness: 0.4, normalMap: flakeTex(), normalScale: new THREE.Vector2(0.18, 0.18), clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.35 }),
    carbon: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: carbonTex(), metalness: 0.35, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.08 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd4dbe6, metalness: 1, roughness: 0.1, envMapIntensity: 1.8 }),
    alloy: new THREE.MeshStandardMaterial({ color: 0xc4c9d2, metalness: 1, roughness: 0.26, envMapIntensity: 1.5 }),
    disc: new THREE.MeshStandardMaterial({ color: 0x8a8d93, metalness: 1, roughness: 0.42 }),
    caliper: new THREE.MeshPhysicalMaterial({ color: accentHex, metalness: 0.2, roughness: 0.35, clearcoat: 1, emissive: accentHex, emissiveIntensity: 0.12 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 1, roughness: 0.22, envMapIntensity: 1.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0a1420, metalness: 0.2, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0, roughness: 0.88 }),
    glow: new THREE.MeshBasicMaterial({ color: accentHex, toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: 0xff2030, toneMapped: false }),
    head: new THREE.MeshBasicMaterial({ color: 0xf4f8ff, toneMapped: false }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    phase: new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  };
}

// ---- Livery: drawn by the paint itself, from where each point sits on the car -------------------
// The cars are built from many parts, so a painted texture cannot run across them. The paint shader works
// out a pattern from each point's place in the car's own box: stripes, a split, chevrons, a band, hexes,
// circuit traces, glitch blocks or two tones, with panel seams, glowing lines, an LED bar at the nose and a
// tail bar, and the maker's mark and race number projected onto the sides and the hood.
const MAKERS = ['NEXA', 'KIRO', 'VOLT', 'SYNTH', 'ORBIT', 'HEXA'];
function kartHash(id) { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; }
function kartLivery(id) { const h = kartHash(id), i = KARTS.findIndex(k => k.id === id); return { pattern: h % 8, maker: MAKERS[(h >>> 3) % MAKERS.length], number: String(i + 1).padStart(2, '0') }; }
const _livTex = {};
function liveryTex(id, accentHex) { // the side mark (top half) and the hood mark (bottom half)
  const key = id + ':' + accentHex; if (_livTex[key]) return _livTex[key];
  const L = kartLivery(id), acc = hexCss(accentHex);
  const t = canvasTex(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512); g.textBaseline = 'middle';
    g.fillStyle = '#f4f6fb'; g.beginPath(); g.arc(118, 128, 92, 0, TAU); g.fill(); g.lineWidth = 12; g.strokeStyle = acc; g.stroke(); // the race number in its roundel
    g.fillStyle = '#0a0b12'; g.textAlign = 'center'; g.font = 'italic 900 112px ' + UI_FONT; g.fillText(L.number, 114, 134);
    g.textAlign = 'left'; g.fillStyle = acc; g.font = 'italic 900 86px ' + UI_FONT; g.fillText(L.maker, 232, 112); g.fillRect(236, 160, 250, 8);
    g.fillStyle = '#f4f6fb'; for (let x = 236, q = 0; x < 470; q++) { const w = 2 + ((kartHash(id) >> (q % 16)) & 3) * 2; g.fillRect(x, 182, w, 34); x += w + 4; } // a barcode
    g.save(); g.translate(256, 384); g.textAlign = 'center'; g.font = 'italic 900 120px ' + UI_FONT; g.lineWidth = 10; g.strokeStyle = acc; g.strokeText(L.maker, 0, -10); g.fillStyle = '#f4f6fb'; g.fillText(L.maker, 0, -10);
    g.font = '800 30px ' + UI_FONT; g.fillStyle = acc; g.fillText('OVERCLOCK GP  #' + L.number, 0, 78); g.restore();
  }, { clamp: true });
  return (_livTex[key] = t);
}
function applyLivery(mat, id, accentHex, bb) {
  const L = kartLivery(id), sz = new THREE.Vector3().subVectors(bb.max, bb.min), w = clamp(sz.z * 0.42, 0.6, 1.6), hw = clamp(sz.x * 0.62, 0.5, 1.3);
  const u = { uLivAccent: { value: new THREE.Color(accentHex) }, uLivDark: { value: new THREE.Color(0x0c0e16) }, uLivPattern: { value: L.pattern }, uLivGlow: { value: tune.livery_glow }, uLivTime: { value: 0 },
    uLivMin: { value: bb.min.clone() }, uLivMax: { value: bb.max.clone() }, uLivDecal: { value: liveryTex(id, accentHex) },
    uLivSide: { value: new THREE.Vector4(bb.min.z + sz.z * 0.42, bb.min.y + sz.y * 0.5, w, w * 0.5) }, uLivHood: { value: new THREE.Vector4((bb.min.x + bb.max.x) / 2, bb.min.z + sz.z * 0.7, hw, hw * 0.5) } };
  mat.userData.liv = u;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vLivP;\nvarying vec3 vLivN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLivP = position; vLivN = normal;');
    sh.fragmentShader = LIVERY_HEAD + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + LIVERY_BODY).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += livGlow;');
  };
  mat.customProgramCacheKey = () => 'livery1';
}
const LIVERY_HEAD = `
uniform vec3 uLivAccent; uniform vec3 uLivDark; uniform float uLivPattern; uniform float uLivGlow; uniform float uLivTime;
uniform vec3 uLivMin; uniform vec3 uLivMax; uniform sampler2D uLivDecal; uniform vec4 uLivSide; uniform vec4 uLivHood;
varying vec3 vLivP; varying vec3 vLivN;
float livHash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
float livLine(float v, float w) { return 1.0 - smoothstep(0.0, w, abs(v)); }
`;
const LIVERY_BODY = `
  vec3 livGlow = vec3(0.0);
  {
    vec3 p = vLivP, n = normalize(vLivN), sz = max(uLivMax - uLivMin, vec3(0.01)), q = (p - uLivMin) / sz;
    float side = smoothstep(0.45, 0.7, abs(n.x)), top = smoothstep(0.5, 0.8, n.y), acc = 0.0, dark = 0.0, glow = 0.0, pat = uLivPattern;
    float cx = abs(p.x - (uLivMin.x + uLivMax.x) * 0.5);
    if (pat < 0.5) { acc = top * livLine(cx - sz.x * 0.11, sz.x * 0.045); glow = top * livLine(cx - sz.x * 0.175, 0.014); }
    else if (pat < 1.5) { float d = q.z * 0.8 + (1.0 - q.y) * 0.5 - 0.5; acc = step(0.0, -d); glow = livLine(d, 0.008); }
    else if (pat < 2.5) { float ch = fract(q.z * 4.0 + abs(q.y - 0.5) * 2.5); float band = step(0.2, q.y) * step(q.y, 0.8); acc = side * step(0.62, ch) * band; glow = side * livLine(ch - 0.62, 0.02) * band; }
    else if (pat < 3.5) { float d = abs(q.y - 0.48); acc = side * (1.0 - smoothstep(0.07, 0.085, d)); glow = side * livLine(d - 0.095, 0.008); }
    else if (pat < 4.5) { vec2 h = (side > 0.5 ? p.zy : p.xz) * 6.0; vec2 r = vec2(1.0, 1.732); vec2 a = mod(h, r) - r * 0.5, b = mod(h - r * 0.5, r) - r * 0.5; vec2 g = dot(a, a) < dot(b, b) ? a : b; float e = max(abs(g.x) * 0.866 + abs(g.y) * 0.5, abs(g.y)); dark = smoothstep(0.4, 0.46, e) * 0.7; glow = smoothstep(0.44, 0.47, e) * 0.35 * step(0.82, livHash(floor(h)));}
    else if (pat < 5.5) { vec2 c = (side > 0.5 ? p.zy : p.xz) * 5.0; vec2 cell = floor(c), f = fract(c); float hs = livHash(cell); float tr = hs > 0.5 ? livLine(f.y - 0.5, 0.06) : livLine(f.x - 0.5, 0.06); tr *= step(0.35, livHash(cell + 7.0)); glow = tr; acc = tr * 0.4; dark = 0.25; }
    else if (pat < 6.5) { vec2 c = vec2(floor(p.z * 7.0), floor(p.y * 14.0)); float hs = livHash(c + floor(p.x * 2.0)); acc = step(0.78, hs); dark = step(hs, 0.08); glow = step(0.95, hs) * 0.6; }
    else { float d = q.y - 0.62; dark = step(0.0, d); glow = livLine(d, 0.012); }
    dark += side * smoothstep(0.975, 0.99, fract(p.z * 2.1)) * 0.55 + top * smoothstep(0.98, 0.995, fract(p.z * 1.7)) * 0.4; // panel seams
    vec3 col = diffuseColor.rgb;
    col = mix(col, uLivAccent, clamp(acc, 0.0, 1.0)); col = mix(col, uLivDark, clamp(dark, 0.0, 1.0));
    if (side > 0.5) { vec2 uv = vec2((p.z - uLivSide.x) / uLivSide.z + 0.5, (p.y - uLivSide.y) / uLivSide.w + 0.5); if (p.x > 0.0) uv.x = 1.0 - uv.x;
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) { vec4 d = texture2D(uLivDecal, vec2(uv.x, 0.5 + uv.y * 0.5)); col = mix(col, d.rgb, d.a); } }
    if (top > 0.5) { vec2 uv = vec2((p.x - uLivHood.x) / uLivHood.z + 0.5, (p.z - uLivHood.y) / uLivHood.w + 0.5);
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) { vec4 d = texture2D(uLivDecal, vec2(1.0 - uv.x, uv.y * 0.5)); col = mix(col, d.rgb, d.a * 0.92); } }
    diffuseColor.rgb = col;
    float front = smoothstep(0.5, 0.8, n.z) * step(0.88, q.z) * (1.0 - step(0.035, abs(p.y - uLivMin.y - sz.y * 0.36))), rear = smoothstep(0.5, 0.8, -n.z) * step(q.z, 0.12) * (1.0 - step(0.045, abs(p.y - uLivMin.y - sz.y * 0.42)));
    float pulse = 0.65 + 0.35 * sin(uLivTime * 4.0 - p.z * 3.0);
    livGlow = uLivAccent * glow * uLivGlow * pulse + vec3(0.9, 0.95, 1.0) * front * 0.95 * step(0.35, fract(q.x * 9.0)) + vec3(1.0, 0.08, 0.14) * rear * 1.1;
  }
`;

// A car. opts.look: the driver's helmet. opts.parts: { front, side, rear, top } part ids.
// Returns its group and the pieces the race animates.
function makeKart(id, paintHex, accentHex, opts) {
  opts = opts || {};
  const m = kartMats(paintHex, accentHex), group = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group(), wheels = [], spin3 = [], flames = [];
  group.add(tilt); tilt.add(body);
  const add = (geo, mat, x, y, z, rx, ry, rz, parent) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); (parent || body).add(o); return o; };
  const B = (w, h, d, x, y, z, mat, rx, ry, rz, parent) => add(roundBoxGeo(w, h, d), mat, x, y, z, rx, ry, rz, parent);
  const C = (rt, rb, h, x, y, z, mat, rx, ry, rz, seg, parent) => add(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat, x, y, z, rx, ry, rz, parent);
  const P = (pts, width, mat, x) => { // a side profile [forward, up] pulled out to a width, edges eased
    const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
    const d = Math.max(0.02, width - 0.1), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 3 }); g.translate(0, 0, -d / 2); g.rotateY(-Math.PI / 2); // a rolled edge, like a pressed panel
    return add(g, mat, x || 0, 0, 0);
  };
  const Plan = (pts, thick, mat, y) => { // a top-down outline [x, forward] given a thickness
    const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.02, thick - 0.04), bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 2 }); g.rotateX(Math.PI / 2); return add(g, mat, 0, y + 0.02, 0);
  };
  const wheelMat = n => n === 'rubber' ? m.tire : n === 'alloy' ? m.alloy : n === 'rimDark' ? m.carbon : n === 'accent' ? m.glow : n === 'disc' ? m.disc : n === 'caliper' ? m.caliper : m.chrome;
  const Wh = (r, w, x, z, front) => { // a tyre on an alloy rim, a brake disc behind it and the caliper that grips it: modelled in Blender
    const pivot = new THREE.Group(), spin = new THREE.Group(), out = Math.sign(x) || 1; pivot.position.set(x, r, z); pivot.add(spin); body.add(pivot);
    if (modelGeo('tyre')) {
      for (const nm of ['tyre', 'rim', 'disc']) { const o = modelMesh(nm, out < 0, wheelMat); o.scale.set(w, r, r); spin.add(o); }
      const cal = modelMesh('caliper', out < 0, wheelMat); cal.scale.set(w, r, r); pivot.add(cal);
      wheels.push({ pivot, spin, r, front: !!front }); return;
    }
    add(new THREE.TorusGeometry(r - w * 0.42, w * 0.42, 10, 22), m.tire, 0, 0, 0, 0, Math.PI / 2, 0, spin);
    add(new THREE.CylinderGeometry(r * 0.64, r * 0.64, w * 0.72, 14), m.carbon, 0, 0, 0, 0, 0, Math.PI / 2, spin);
    add(new THREE.TorusGeometry(r * 0.56, 0.028, 6, 20), m.glow, out * w * 0.37, 0, 0, 0, Math.PI / 2, 0, spin);
    for (let q = 0; q < 3; q++) add(new THREE.BoxGeometry(0.04, r * 1.1, 0.07), m.chrome, out * w * 0.37, 0, 0, q * Math.PI / 3, 0, 0, spin);
    wheels.push({ pivot, spin, r, front: !!front });
  };
  const driver = new THREE.Group(); body.add(driver);
  const look = opts.look || { helmet: 0xf4f4f8, visor: accentHex, crest: 'none' };
  let steerWheel = null;
  const pilot = (x, y, z) => { // the driver from the hips up, hands on the wheel; the crest sets the outline
    driver.position.set(x, y, z);
    const hm = new THREE.MeshPhysicalMaterial({ color: look.helmet, metalness: 0.35, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03 }), vz = new THREE.MeshBasicMaterial({ color: look.visor, toneMapped: false }), hy = 0.42;
    const DM = modelGeo('driver'), HS = DM ? DM.userData.meta.helmetScale : 1;
    const crest = new THREE.Group(); crest.position.set(0, hy * (1 - HS), 0); crest.scale.setScalar(HS); driver.add(crest); // crests sit on the helmet at its scale
    const D = (geo, mat, px, py, pz, rx, ry, rz) => add(geo, mat, px, py, pz, rx, ry, rz, crest);
    if (DM) {
      const suitC = new THREE.Color(look.helmet).lerp(new THREE.Color(0x1c1e26), 0.62);
      const visorM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(look.visor).multiplyScalar(0.35), metalness: 0.9, roughness: 0.04, clearcoat: 1, emissive: look.visor, emissiveIntensity: 0.45, envMapIntensity: 2.2 });
      const suit = new THREE.MeshStandardMaterial({ color: suitC, roughness: 0.72, metalness: 0.05 }), strap = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.6 }), glove = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.55 }), grip = new THREE.MeshStandardMaterial({ color: 0x0e0e11, roughness: 0.92 });
      const dmat = n => n === 'helmet' ? hm : n === 'visor' ? visorM : n === 'stripe' ? vz : n === 'suit' ? suit : n === 'carbon' ? m.carbon : n === 'strap' ? strap : n === 'glove' ? glove : n === 'grip' ? grip : n === 'accent' ? m.glow : m.chrome;
      driver.add(modelMesh('driver', false, dmat));
      const sw = new THREE.Group(), at = modelGeo('steer').userData.meta.at; sw.position.set(at[0], at[1], at[2]); sw.rotation.x = modelGeo('steer').userData.meta.tilt; driver.add(sw);
      steerWheel = modelMesh('steer', false, dmat); sw.add(steerWheel);
    } else {
      const DD = (geo, mat, px, py, pz) => add(geo, mat, px, py, pz, 0, 0, 0, driver);
      DD(new THREE.BoxGeometry(0.52, 0.42, 0.36), m.carbon, 0, 0, 0); DD(new THREE.SphereGeometry(0.25, 16, 12), hm, 0, hy, 0); DD(new THREE.BoxGeometry(0.4, 0.1, 0.16), vz, 0, hy + 0.02, 0.17);
    }
    const c = look.crest;
    if (c === 'fin') D(new THREE.BoxGeometry(0.04, 0.24, 0.4), vz, 0, hy + 0.27, -0.03);
    else if (c === 'horns') { D(new THREE.ConeGeometry(0.07, 0.36, 8), m.gold, 0.19, hy + 0.27, 0.02, 0, 0, -0.5); D(new THREE.ConeGeometry(0.07, 0.36, 8), m.gold, -0.19, hy + 0.27, 0.02, 0, 0, 0.5); }
    else if (c === 'antenna') { D(new THREE.CylinderGeometry(0.012, 0.012, 0.46, 5), m.chrome, 0.13, hy + 0.42, -0.1); D(new THREE.SphereGeometry(0.045, 6, 5), vz, 0.13, hy + 0.66, -0.1); }
    else if (c === 'halo') D(new THREE.TorusGeometry(0.2, 0.025, 6, 20), vz, 0, hy + 0.36, 0, Math.PI / 2);
    else if (c === 'spikes') for (const sz of [0.14, 0, -0.14]) D(new THREE.ConeGeometry(0.05, 0.22, 6), m.chrome, 0, hy + 0.3, sz);
    else if (c === 'ears') { D(new THREE.ConeGeometry(0.09, 0.2, 4), hm, 0.15, hy + 0.27, 0); D(new THREE.ConeGeometry(0.09, 0.2, 4), hm, -0.15, hy + 0.27, 0); }
    else if (c === 'crown') { D(new THREE.TorusGeometry(0.2, 0.03, 6, 16), m.gold, 0, hy + 0.2, 0, Math.PI / 2); for (let q = 0; q < 5; q++) { const a = q * TAU / 5; D(new THREE.ConeGeometry(0.035, 0.16, 5), m.gold, Math.cos(a) * 0.2, hy + 0.3, Math.sin(a) * 0.2); } }
    else if (c === 'plume') for (let q = 0; q < 4; q++) D(new THREE.BoxGeometry(0.05, 0.16, 0.12), vz, 0, hy + 0.3 - q * 0.03, -0.02 - q * 0.11, -0.4 - q * 0.25);
    else if (c === 'jaw') D(new THREE.BoxGeometry(0.36, 0.13, 0.2), m.chrome, 0, hy - 0.13, 0.15);
    else if (c === 'goggles') { D(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), vz, 0.1, hy + 0.05, 0.23, Math.PI / 2); D(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), vz, -0.1, hy + 0.05, 0.23, Math.PI / 2); }
    else if (c === 'wings') for (const s of [1, -1]) { D(new THREE.BoxGeometry(0.04, 0.2, 0.42), m.chrome, s * 0.27, hy + 0.14, -0.12, -0.6); D(new THREE.BoxGeometry(0.04, 0.14, 0.34), vz, s * 0.29, hy + 0.3, -0.2, -0.75); }
    else if (c === 'tusks') for (const s of [1, -1]) D(new THREE.ConeGeometry(0.05, 0.3, 6), m.chrome, s * 0.16, hy - 0.1, 0.3, 1.1, 0, -s * 0.25);
    else if (c === 'dish') { D(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 5), m.chrome, 0, hy + 0.34, -0.04); D(new THREE.SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), m.chrome, 0, hy + 0.62, -0.04, Math.PI - 0.5); D(new THREE.SphereGeometry(0.04, 6, 5), vz, 0, hy + 0.5, 0.05); }
    else if (c === 'mohawk') for (let q = 0; q < 5; q++) D(new THREE.BoxGeometry(0.05, 0.2 + (q === 1 || q === 2 ? 0.08 : 0), 0.09), vz, 0, hy + 0.3 - Math.abs(q - 1.5) * 0.03, 0.16 - q * 0.1, -0.15 - q * 0.08);
  };
  const lights = (xs, y, zf, zr) => { xs.forEach(x => { B(0.26, 0.09, 0.06, x, y, zf, m.head); B(0.3, 0.09, 0.06, x, y, zr, m.tail); }); };
  let hover = false, exhaust = [[0.3, 0.45, -1.6], [-0.3, 0.45, -1.6]];
  const mt = { deckY: 0.9, topZ: -0.95, fy: 0.42 }; // where parts bolt on; each car may move them

  if (id === 'vector') { // the wedge with a rear wing
    P([[-1.5, 0.22], [1.7, 0.22], [1.7, 0.36], [0.5, 0.6], [-0.3, 0.9], [-1.3, 0.9], [-1.5, 0.7]], 1.3, m.paint);
    B(0.34, 0.3, 1.7, 0.8, 0.42, -0.2, m.carbon); B(0.34, 0.3, 1.7, -0.8, 0.42, -0.2, m.carbon); B(0.03, 0.04, 1.7, 0.98, 0.5, -0.2, m.glow); B(0.03, 0.04, 1.7, -0.98, 0.5, -0.2, m.glow);
    B(1.0, 0.03, 0.75, 0, 0.8, 0.08, m.glass, -0.36); B(0.3, 0.05, 0.5, 0.35, 0.62, 1.0, m.carbon, 0.14); B(0.3, 0.05, 0.5, -0.35, 0.62, 1.0, m.carbon, 0.14);
    B(0.08, 0.4, 0.3, 0.6, 1.08, -1.4, m.carbon); B(0.08, 0.4, 0.3, -0.6, 1.08, -1.4, m.carbon); B(1.75, 0.06, 0.48, 0, 1.3, -1.45, m.paint); B(1.75, 0.03, 0.06, 0, 1.3, -1.7, m.glow); B(0.05, 0.22, 0.5, 0.88, 1.36, -1.45, m.carbon); B(0.05, 0.22, 0.5, -0.88, 1.36, -1.45, m.carbon);
    Wh(0.36, 0.3, 0.95, 1.05, true); Wh(0.36, 0.3, -0.95, 1.05, true); Wh(0.42, 0.36, 1.0, -1.05); Wh(0.42, 0.36, -1.0, -1.05);
    pilot(0, 0.95, -0.62); lights([0.45, -0.45], 0.33, 1.72, -1.53); B(1.2, 0.04, 0.04, 0, 0.24, 1.73, m.glow);
  } else if (id === 'wasp') { // the narrow dart with a stinger
    P([[-1.2, 0.3], [1.75, 0.26], [1.8, 0.34], [0.2, 0.6], [-0.4, 0.68], [-1.2, 0.62]], 0.7, m.paint);
    B(0.76, 0.2, 0.2, 0, 0.5, -0.75, m.carbon); B(0.76, 0.2, 0.2, 0, 0.5, -1.05, m.carbon);
    C(0, 0.14, 1.0, 0, 0.8, -1.55, m.chrome, -1.15); B(0.1, 0.1, 0.1, 0, 1.02, -2.0, m.glow);
    B(0.7, 0.05, 0.42, 0.62, 0.74, -0.7, m.glass, 0, 0, 0.5); B(0.7, 0.05, 0.42, -0.62, 0.74, -0.7, m.glass, 0, 0, -0.5);
    B(1.3, 0.06, 0.1, 0, 0.3, 1.2, m.carbon); B(1.75, 0.08, 0.12, 0, 0.44, -0.85, m.carbon); B(0.02, 0.03, 1.6, 0.36, 0.44, 0.4, m.glow); B(0.02, 0.03, 1.6, -0.36, 0.44, 0.4, m.glow);
    Wh(0.28, 0.2, 0.66, 1.2, true); Wh(0.28, 0.2, -0.66, 1.2, true); Wh(0.46, 0.3, 0.9, -0.85); Wh(0.46, 0.3, -0.9, -0.85);
    pilot(0, 0.86, -0.25); lights([0.2, -0.2], 0.36, 1.82, -1.23); B(0.5, 0.02, 0.4, 0, 0.66, 0.3, m.glass, -0.5);
    exhaust = [[0, 0.45, -1.3]]; mt.deckY = 0.66; mt.topZ = -0.9;
  } else if (id === 'brick') { // the six-wheel hauler
    B(1.7, 0.9, 2.7, 0, 0.78, -0.1, m.paint); B(1.5, 0.55, 0.95, 0, 1.5, 0.65, m.paint); B(1.4, 0.34, 0.04, 0, 1.52, 1.14, m.glass); B(1.74, 0.12, 2.74, 0, 0.36, -0.1, m.carbon);
    B(1.8, 0.3, 0.16, 0, 0.55, 1.36, m.chrome); B(1.3, 0.1, 0.12, 0, 1.84, 0.72, m.glow); B(1.74, 0.05, 2.5, 0, 1.0, -0.1, m.glow);
    C(0.09, 0.09, 1.0, 0.7, 1.75, 0.05, m.chrome); C(0.09, 0.09, 1.0, -0.7, 1.75, 0.05, m.chrome);
    B(1.5, 0.5, 1.4, 0, 1.45, -0.7, m.carbon); B(1.52, 0.06, 1.42, 0, 1.72, -0.7, m.glow);
    for (const z of [1.0, -0.05, -1.05]) { Wh(0.4, 0.34, 1.0, z, z > 0.5); Wh(0.4, 0.34, -1.0, z, z > 0.5); }
    lights([0.6, -0.6], 0.9, 1.28, -1.47); exhaust = [[0.7, 2.3, 0.05], [-0.7, 2.3, 0.05]]; mt.deckY = 1.72; mt.topZ = -0.7; mt.fy = 0.6;
  } else if (id === 'scrap') { // the junkyard pickup: cab, open bed, engine out in the air
    B(1.5, 0.5, 2.7, 0, 0.64, 0, m.paint); B(1.4, 0.62, 0.9, 0, 1.2, -0.1, m.paint); B(1.3, 0.34, 0.04, 0, 1.24, 0.36, m.glass); B(1.3, 0.3, 0.04, 0, 1.24, -0.56, m.glass);
    B(0.08, 0.32, 1.0, 0.71, 1.04, -1.0, m.carbon); B(0.08, 0.32, 1.0, -0.71, 1.04, -1.0, m.carbon); B(1.5, 0.32, 0.08, 0, 1.04, -1.5, m.carbon);
    B(0.5, 0.3, 0.5, 0.2, 1.02, -0.95, m.chrome, 0, 0.4); C(0.2, 0.2, 0.36, -0.35, 1.06, -1.1, m.tire, Math.PI / 2);
    B(0.8, 0.36, 0.6, 0, 1.06, 0.95, m.carbon); C(0.07, 0.07, 0.7, 0.3, 1.5, 0.95, m.chrome); C(0.07, 0.07, 0.7, -0.3, 1.5, 0.95, m.chrome); B(0.5, 0.08, 0.3, 0, 1.28, 0.95, m.glow);
    B(1.75, 0.2, 0.16, 0, 0.5, 1.42, m.chrome); B(0.4, 0.3, 0.06, 0.45, 0.72, 1.36, m.carbon); B(0.4, 0.3, 0.06, -0.45, 0.72, 1.36, m.carbon);
    Wh(0.44, 0.34, 0.96, 0.95, true); Wh(0.44, 0.34, -0.96, 0.95, true); Wh(0.46, 0.36, 0.98, -1.0); Wh(0.46, 0.36, -0.98, -1.0);
    lights([0.55, -0.55], 0.76, 1.37, -1.36); exhaust = [[0.3, 1.86, 0.95], [-0.3, 1.86, 0.95]]; mt.deckY = 1.52; mt.topZ = -0.1; mt.fy = 0.52;
  } else if (id === 'pod') { // the bubble runabout
    const b = add(new THREE.SphereGeometry(1, 22, 14), m.paint, 0, 0.74, 0); b.scale.set(0.95, 0.56, 1.5);
    const dome = add(new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.glass, 0, 0.98, 0.15); dome.scale.set(1, 0.85, 1.25);
    const ring = add(new THREE.TorusGeometry(1, 0.05, 6, 36), m.glow, 0, 0.66, 0, Math.PI / 2); ring.scale.set(0.97, 1.52, 1);
    B(0.06, 0.42, 0.5, 0, 1.28, -1.1, m.paint, -0.3); B(0.08, 0.38, 0.04, 0, 1.3, -1.34, m.glow, -0.3);
    Wh(0.3, 0.24, 0.86, 0.85, true); Wh(0.3, 0.24, -0.86, 0.85, true); Wh(0.3, 0.24, 0.86, -0.85); Wh(0.3, 0.24, -0.86, -0.85);
    lights([0.4, -0.4], 0.66, 1.42, -1.44); exhaust = [[0, 0.6, -1.45]]; mt.deckY = 1.2; mt.topZ = -0.5; mt.fy = 0.5;
  } else if (id === 'halo') { // the hover pod on three ring thrusters
    hover = true;
    C(0.95, 1.2, 0.34, 0, 0.62, 0, m.paint, 0, 0, 0, 24); C(1.22, 1.22, 0.06, 0, 0.47, 0, m.glow, 0, 0, 0, 24);
    add(new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.glass, 0, 0.78, 0);
    for (const q of [[0, 1.35], [1.1, -0.8], [-1.1, -0.8]]) {
      add(new THREE.TorusGeometry(0.42, 0.1, 8, 20), m.chrome, q[0], 0.34, q[1], Math.PI / 2); add(new THREE.CircleGeometry(0.36, 16), m.glow, q[0], 0.3, q[1], Math.PI / 2);
      B(0.14, 0.1, Math.hypot(q[0], q[1]) - 0.9, q[0] * 0.72, 0.52, q[1] * 0.72, m.carbon, 0, Math.atan2(q[0], q[1]));
    }
    B(0.06, 0.5, 0.6, 0, 1.0, -0.9, m.paint, -0.4); lights([0.3, -0.3], 0.62, 0.98, -1.18); exhaust = [[1.1, 0.3, -1.2], [-1.1, 0.3, -1.2]]; mt.deckY = 0.8; mt.topZ = -0.75; mt.fy = 0.6;
  } else if (id === 'kite') { // the delta trike
    Plan([[0, 1.85], [1.3, -1.25], [0.5, -0.95], [-0.5, -0.95], [-1.3, -1.25]], 0.16, m.paint, 0.56);
    P([[-1.2, 0.4], [1.5, 0.42], [1.45, 0.6], [-0.1, 0.86], [-1.2, 0.86]], 0.56, m.carbon);
    B(0.06, 0.55, 0.7, 1.24, 0.82, -1.05, m.paint, -0.35); B(0.06, 0.55, 0.7, -1.24, 0.82, -1.05, m.paint, -0.35);
    B(0.08, 0.5, 0.05, 1.24, 0.84, -1.38, m.glow, -0.35); B(0.08, 0.5, 0.05, -1.24, 0.84, -1.38, m.glow, -0.35);
    B(0.06, 0.5, 0.12, 0.2, 0.42, 1.3, m.chrome); B(0.06, 0.5, 0.12, -0.2, 0.42, 1.3, m.chrome);
    Wh(0.34, 0.24, 0, 1.3, true); Wh(0.42, 0.34, 1.02, -0.95); Wh(0.42, 0.34, -1.02, -0.95);
    pilot(0, 1.0, -0.45); lights([0.16, -0.16], 0.5, 1.52, -1.24); B(2.5, 0.03, 0.05, 0, 0.5, -1.2, m.glow);
    exhaust = [[0, 0.6, -1.25]]; mt.deckY = 0.86; mt.topZ = -1.0;
  } else if (id === 'rhino') { // the ram-nose buggy in a roll cage
    B(1.6, 0.5, 2.3, 0, 0.62, -0.15, m.paint); P([[0.9, 0.36], [1.95, 0.36], [1.95, 0.6], [0.9, 0.95]], 1.5, m.paint); B(1.7, 0.2, 0.2, 0, 0.44, 1.98, m.chrome);
    C(0, 0.17, 0.8, 0, 0.92, 1.75, m.chrome, 0.95);
    for (const x of [0.7, -0.7]) { C(0.05, 0.05, 0.85, x, 1.3, 0.15, m.chrome, 0.25); C(0.05, 0.05, 0.9, x, 1.3, -1.0, m.chrome, -0.2); B(0.09, 0.09, 1.2, x, 1.72, -0.45, m.chrome); }
    B(1.5, 0.09, 0.09, 0, 1.72, 0.05, m.chrome); B(1.5, 0.09, 0.09, 0, 1.72, -0.95, m.chrome);
    for (const x of [-0.5, -0.17, 0.17, 0.5]) B(0.2, 0.14, 0.1, x, 1.84, 0.05, m.glow);
    B(1.3, 0.6, 0.5, 0, 0.95, -1.15, m.carbon);
    Wh(0.5, 0.42, 1.08, 1.0, true); Wh(0.5, 0.42, -1.08, 1.0, true); Wh(0.52, 0.44, 1.08, -1.05); Wh(0.52, 0.44, -1.08, -1.05);
    pilot(0, 1.05, -0.4); lights([0.6, -0.6], 0.72, 1.97, -1.42); exhaust = [[0.45, 0.6, -1.45], [-0.45, 0.6, -1.45]]; mt.deckY = 1.76; mt.topZ = -0.45; mt.fy = 0.5;
  } else if (id === 'stingray') { // the flat manta deck with a tail spike
    Plan([[0, 2.0], [0.5, 1.2], [1.65, 0.1], [1.2, -0.95], [0.3, -1.25], [-0.3, -1.25], [-1.2, -0.95], [-1.65, 0.1], [-0.5, 1.2]], 0.2, m.paint, 0.6);
    P([[-1.2, 0.5], [1.5, 0.5], [1.2, 0.72], [-0.4, 0.94], [-1.2, 0.82]], 0.5, m.carbon);
    C(0.02, 0.08, 1.7, 0, 0.72, -2.0, m.chrome, -Math.PI / 2 + 0.12); B(0.1, 0.1, 0.1, 0, 0.83, -2.85, m.glow);
    B(1.3, 0.03, 0.05, 0.86, 0.62, 0.62, m.glow, 0, -0.76); B(1.3, 0.03, 0.05, -0.86, 0.62, 0.62, m.glow, 0, 0.76);
    Wh(0.3, 0.24, 1.0, 0.55, true); Wh(0.3, 0.24, -1.0, 0.55, true); Wh(0.32, 0.26, 0.85, -0.8); Wh(0.32, 0.26, -0.85, -0.8);
    pilot(0, 0.96, -0.3); lights([0.25, -0.25], 0.52, 1.52, -1.27); exhaust = [[0.3, 0.55, -1.3], [-0.3, 0.55, -1.3]]; mt.deckY = 0.84; mt.topZ = -0.95; mt.fy = 0.5;
  } else if (id === 'javelin') { // the dragster: tiny front wheels far ahead, huge rears
    P([[-1.3, 0.3], [2.7, 0.22], [2.7, 0.28], [0.3, 0.55], [-0.3, 0.8], [-1.3, 0.8]], 0.5, m.paint);
    B(1.15, 0.05, 0.05, 0, 0.22, 2.45, m.chrome); B(0.72, 0.42, 0.9, 0, 0.98, 0.2, m.carbon); B(0.5, 0.1, 0.5, 0, 1.24, 0.2, m.chrome);
    for (let q = 0; q < 4; q++) for (const s of [1, -1]) C(0.045, 0.045, 0.5, s * 0.5, 1.02, -0.1 + q * 0.2, m.chrome, 0, 0, -s * 0.9);
    B(0.06, 0.9, 0.2, 0.42, 1.25, -1.1, m.carbon); B(0.06, 0.9, 0.2, -0.42, 1.25, -1.1, m.carbon); B(1.5, 0.06, 0.5, 0, 1.72, -1.15, m.paint); B(1.5, 0.03, 0.05, 0, 1.72, -1.41, m.glow);
    Wh(0.22, 0.14, 0.58, 2.45, true); Wh(0.22, 0.14, -0.58, 2.45, true); Wh(0.62, 0.5, 1.0, -0.8); Wh(0.62, 0.5, -1.0, -0.8);
    pilot(0, 0.96, -0.72); lights([0.12, -0.12], 0.3, 2.72, -1.33); exhaust = [[0.72, 1.18, 0.2], [-0.72, 1.18, 0.2]]; mt.deckY = 0.8; mt.topZ = -1.1; mt.fy = 0.3;
  } else if (id === 'mantis') { // the needle-nose sprinter with two wings
    P([[-1.4, 0.28], [2.15, 0.24], [2.15, 0.31], [0.6, 0.5], [-0.2, 0.74], [-1.4, 0.74]], 0.62, m.paint);
    B(1.95, 0.05, 0.42, 0, 0.2, 2.0, m.carbon); B(0.05, 0.26, 0.46, 0.98, 0.3, 2.0, m.paint); B(0.05, 0.26, 0.46, -0.98, 0.3, 2.0, m.paint);
    B(1.5, 0.05, 0.46, 0, 1.22, -1.4, m.carbon); B(0.05, 0.5, 0.5, 0.76, 1.0, -1.4, m.paint); B(0.05, 0.5, 0.5, -0.76, 1.0, -1.4, m.paint); B(1.5, 0.03, 0.05, 0, 1.22, -1.64, m.glow);
    B(0.42, 0.36, 1.1, 0.58, 0.46, -0.5, m.paint); B(0.42, 0.36, 1.1, -0.58, 0.46, -0.5, m.paint); B(0.3, 0.2, 0.04, 0.58, 0.46, 0.06, m.glow); B(0.3, 0.2, 0.04, -0.58, 0.46, 0.06, m.glow);
    B(1.0, 0.04, 0.12, 0.5, 0.4, 1.0, m.chrome, 0, 0.5); B(1.0, 0.04, 0.12, -0.5, 0.4, 1.0, m.chrome, 0, -0.5);
    B(1.7, 0.05, 0.08, 0, 0.36, 1.35, m.carbon); B(1.8, 0.05, 0.08, 0, 0.44, -1.0, m.carbon);
    Wh(0.33, 0.26, 0.95, 1.35, true); Wh(0.33, 0.26, -0.95, 1.35, true); Wh(0.43, 0.4, 0.98, -1.0); Wh(0.43, 0.4, -0.98, -1.0);
    pilot(0, 0.86, -0.5); lights([0.16, -0.16], 0.34, 2.17, -1.43); exhaust = [[0, 0.5, -1.45]]; mt.deckY = 0.74; mt.topZ = -1.0; mt.fy = 0.34;
  } else if (id === 'tarantula') { // eight small wheels on eight legs around a pod
    B(1.0, 0.5, 1.5, 0, 0.84, 0.2, m.paint); const ab = add(new THREE.SphereGeometry(1, 16, 12), m.paint, 0, 0.94, -1.05); ab.scale.set(0.78, 0.6, 0.95);
    B(0.9, 0.2, 0.04, 0, 0.94, 0.96, m.glass); for (const x of [-0.3, -0.1, 0.1, 0.3]) B(0.1, 0.08, 0.05, x, 0.78, 0.97, m.glow);
    C(0.06, 0, 0.36, 0.2, 0.5, 1.0, m.chrome); C(0.06, 0, 0.36, -0.2, 0.5, 1.0, m.chrome); B(0.5, 0.05, 0.9, 0, 1.27, -1.05, m.glow);
    for (let q = 0; q < 4; q++) { const z = 0.95 - q * 0.62; for (const s of [1, -1]) { B(1.05, 0.08, 0.1, s * 0.98, 0.72, z, m.carbon, 0, 0, -s * 0.5); B(0.08, 0.3, 0.08, s * 1.46, 0.4, z, m.carbon); Wh(0.26, 0.2, s * 1.5, z, q < 2); } }
    lights([0.4, -0.4], 0.66, 0.97, -1.98); exhaust = [[0, 0.75, -2.0]]; mt.deckY = 1.1; mt.topZ = 0.1; mt.fy = 0.6;
  } else if (id === 'cobra') { // the hooded muscle car
    P([[-1.6, 0.25], [1.6, 0.25], [1.7, 0.45], [0.9, 0.62], [0.1, 0.66], [-0.4, 1.0], [-1.2, 1.0], [-1.6, 0.7]], 1.25, m.paint);
    B(0.95, 0.06, 1.15, 0.95, 0.74, 0.85, m.paint, 0, -0.3, 0.42); B(0.95, 0.06, 1.15, -0.95, 0.74, 0.85, m.paint, 0, 0.3, -0.42);
    B(0.8, 0.03, 0.1, 1.0, 0.8, 0.85, m.glow, 0, -0.3, 0.42); B(0.8, 0.03, 0.1, -1.0, 0.8, 0.85, m.glow, 0, 0.3, -0.42);
    B(1.05, 0.03, 0.62, 0, 0.85, -0.12, m.glass, -0.62); B(0.5, 0.12, 0.7, 0, 0.72, 0.9, m.carbon);
    C(0.06, 0.2, 1.3, 0, 0.62, -2.15, m.paint, Math.PI / 2); for (const z of [-1.9, -2.2, -2.5]) add(new THREE.TorusGeometry(0.16 - (-1.9 - z) * 0.12, 0.025, 6, 14), m.glow, 0, 0.62, z);
    Wh(0.4, 0.34, 0.98, 1.0, true); Wh(0.4, 0.34, -0.98, 1.0, true); Wh(0.46, 0.4, 1.0, -1.05); Wh(0.46, 0.4, -1.0, -1.05);
    lights([0.5, -0.5], 0.42, 1.72, -1.63); exhaust = [[0.55, 0.36, -1.62], [-0.55, 0.36, -1.62]]; mt.deckY = 1.02; mt.topZ = -0.8;
  } else if (id === 'monolith') { // the hovering slab
    hover = true;
    B(1.0, 1.5, 2.4, 0, 1.2, 0, m.paint); B(1.05, 0.06, 2.45, 0, 0.92, 0, m.glow); B(1.05, 0.06, 2.45, 0, 1.52, 0, m.glow); B(1.5, 0.2, 2.8, 0, 0.44, 0, m.carbon);
    B(0.84, 0.3, 0.04, 0, 1.62, 1.21, m.glass); B(0.06, 1.2, 0.06, 0, 1.2, 1.22, m.glow);
    for (const x of [0.7, -0.7]) for (const z of [1.1, -1.1]) { C(0.22, 0.28, 0.3, x, 0.28, z, m.chrome); add(new THREE.CircleGeometry(0.2, 12), m.glow, x, 0.12, z, Math.PI / 2); }
    C(0.015, 0.015, 0.7, 0.3, 2.3, -0.9, m.chrome, 0, 0, 0, 5); B(0.07, 0.07, 0.07, 0.3, 2.66, -0.9, m.glow);
    lights([0.3, -0.3], 0.6, 1.41, -1.41); exhaust = [[0.7, 0.3, -1.4], [-0.7, 0.3, -1.4]]; mt.deckY = 1.96; mt.topZ = -0.3; mt.fy = 0.5;
  } else if (id === 'specter') { // the twin-hull prototype
    for (const x of [0.78, -0.78]) { P([[-1.5, 0.3], [1.75, 0.3], [1.8, 0.4], [0.9, 0.6], [-1.5, 0.66]], 0.46, m.paint, x); B(0.05, 0.75, 0.7, x, 1.0, -1.2, m.paint, -0.32); B(0.07, 0.72, 0.05, x, 1.02, -1.55, m.glow, -0.32); B(0.03, 0.04, 2.6, x * 1.31, 0.5, 0, m.glow); }
    B(0.9, 0.3, 1.8, 0, 0.5, -0.1, m.carbon); const dome = add(new THREE.SphereGeometry(0.45, 16, 10), m.glass, 0, 0.72, -0.05); dome.scale.set(0.95, 0.7, 1.9);
    B(1.3, 0.05, 0.4, 0, 0.42, 1.45, m.paint); B(1.3, 0.03, 0.05, 0, 0.44, 1.66, m.glow); B(1.3, 0.05, 0.5, 0, 0.62, -1.2, m.carbon);
    Wh(0.36, 0.26, 1.16, 1.05, true); Wh(0.36, 0.26, -1.16, 1.05, true); Wh(0.4, 0.3, 1.18, -1.05); Wh(0.4, 0.3, -1.18, -1.05);
    lights([0.78, -0.78], 0.42, 1.83, -1.53); exhaust = [[0.78, 0.48, -1.55], [-0.78, 0.48, -1.55]]; mt.deckY = 0.66; mt.topZ = -1.1;
  } else if (id === 'seraph') { // the winged hover craft under a halo
    hover = true;
    P([[-1.3, 0.45], [1.7, 0.5], [1.5, 0.68], [0.2, 0.92], [-1.3, 0.86]], 0.6, m.paint);
    for (const s of [1, -1]) { B(1.9, 0.05, 0.9, s * 1.2, 1.08, -0.35, m.paint, 0, -s * 0.3, s * 0.45); B(1.9, 0.03, 0.05, s * 1.22, 1.1, -0.82, m.glow, 0, -s * 0.3, s * 0.45); add(new THREE.TorusGeometry(0.3, 0.07, 8, 18), m.chrome, s * 0.5, 0.3, -0.9, Math.PI / 2); add(new THREE.CircleGeometry(0.25, 14), m.glow, s * 0.5, 0.27, -0.9, Math.PI / 2); }
    add(new THREE.TorusGeometry(0.5, 0.04, 8, 28), m.glow, 0, 1.8, -0.3, Math.PI / 2); add(new THREE.TorusGeometry(0.3, 0.07, 8, 18), m.chrome, 0, 0.3, 1.1, Math.PI / 2); add(new THREE.CircleGeometry(0.25, 14), m.glow, 0, 0.27, 1.1, Math.PI / 2);
    pilot(0, 0.98, -0.25); lights([0.18, -0.18], 0.58, 1.71, -1.31); exhaust = [[0.5, 0.3, -1.25], [-0.5, 0.3, -1.25]]; mt.deckY = 0.88; mt.topZ = -1.0; mt.fy = 0.55;
  } else if (id === 'leviathan') { // the armoured eight-wheeler in three plated sections
    B(1.0, 0.5, 3.3, 0, 0.8, 0, m.carbon);
    for (const z of [1.1, 0, -1.1]) { B(1.6, 0.8, 1.0, 0, 0.86, z, m.paint); B(1.2, 0.2, 0.8, 0, 1.36, z, m.carbon); B(1.64, 0.07, 0.6, 0, 0.98, z, m.glow); }
    P([[1.55, 0.3], [2.25, 0.3], [1.55, 1.05]], 1.7, m.chrome); add(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.glass, 0, 1.44, -1.1);
    B(0.9, 0.24, 0.04, 0, 1.0, 1.62, m.glass); B(0.12, 0.12, 0.7, 0, 1.6, -0.2, m.chrome);
    for (const z of [1.35, 0.45, -0.45, -1.35]) { Wh(0.4, 0.32, 1.0, z, z > 0.4); Wh(0.4, 0.32, -1.0, z, z > 0.4); }
    lights([0.6, -0.6], 0.7, 1.62, -1.62); exhaust = [[0.5, 0.5, -1.65], [-0.5, 0.5, -1.65]]; mt.deckY = 1.46; mt.topZ = 0; mt.fy = 0.55;
  } else if (id === 'reaper') { // the black hot rod with scythe blades
    P([[-1.6, 0.25], [1.9, 0.25], [1.95, 0.5], [0.6, 0.6], [0.2, 0.62], [-0.3, 1.0], [-1.3, 1.0], [-1.6, 0.75]], 1.2, m.paint);
    B(0.72, 0.42, 0.9, 0, 0.84, 1.0, m.chrome); B(0.4, 0.16, 0.5, 0, 1.12, 1.0, m.carbon);
    for (let q = 0; q < 4; q++) for (const s of [1, -1]) { C(0.05, 0.06, 0.7, s * 0.52, 0.98, 0.7 + q * 0.2, m.chrome, 0, 0, -s * 1.0); B(0.07, 0.07, 0.07, s * 0.83, 1.17, 0.7 + q * 0.2, m.glow); }
    for (const z of [1.55, 1.75]) C(0, 0.06, 0.3, 0, 0.72, z, m.chrome);
    for (const s of [1, -1]) { B(0.05, 1.0, 0.5, s * 0.85, 1.34, -1.2, m.chrome, -0.55, 0, s * 0.3); B(0.07, 0.95, 0.05, s * 0.87, 1.42, -1.46, m.glow, -0.55, 0, s * 0.3); B(0.03, 0.04, 2.2, s * 0.62, 0.52, 0, m.glow); }
    B(1.0, 0.3, 0.05, 0, 0.44, 1.97, m.carbon); B(0.22, 0.08, 0.04, 0.3, 0.48, 2.0, m.glow, 0, 0, 0.3); B(0.22, 0.08, 0.04, -0.3, 0.48, 2.0, m.glow, 0, 0, -0.3);
    B(0.95, 0.03, 0.5, 0, 0.86, -0.1, m.glass, -0.65);
    Wh(0.38, 0.3, 0.92, 1.25, true); Wh(0.38, 0.3, -0.92, 1.25, true); Wh(0.54, 0.46, 1.0, -1.0); Wh(0.54, 0.46, -1.0, -1.0);
    lights([0.48, -0.48], 0.38, 1.98, -1.63); exhaust = [[0.86, 1.2, 0.9], [-0.86, 1.2, 0.9]]; mt.deckY = 1.02; mt.topZ = -0.8;
  } else if (id === 'oni') { // the horned demon muscle car
    B(1.7, 0.6, 2.8, 0, 0.72, -0.05, m.paint); P([[-1.0, 1.0], [0.55, 1.0], [0.2, 1.46], [-0.8, 1.46]], 1.3, m.carbon); B(1.2, 0.3, 0.04, 0, 1.22, 0.36, m.glass, -0.6);
    for (const s of [1, -1]) { C(0, 0.17, 1.0, s * 0.56, 1.42, 1.15, m.gold, 0.7, 0, -s * 0.3); B(0.3, 0.1, 0.05, s * 0.42, 0.9, 1.37, m.glow, 0, 0, s * 0.35); C(0.07, 0.07, 1.6, s * 0.92, 0.38, -0.1, m.chrome, Math.PI / 2); B(0.03, 0.04, 2.6, s * 0.87, 1.03, -0.05, m.glow); }
    for (let q = 0; q < 6; q++) C(q % 2 ? 0 : 0.06, q % 2 ? 0.06 : 0, 0.24, -0.5 + q * 0.2, q % 2 ? 0.52 : 0.66, 1.38, m.chrome);
    B(1.8, 0.08, 0.5, 0, 1.2, -1.35, m.paint, 0.2); B(1.8, 0.04, 0.05, 0, 1.25, -1.6, m.glow);
    Wh(0.46, 0.38, 1.0, 1.0, true); Wh(0.46, 0.38, -1.0, 1.0, true); Wh(0.54, 0.46, 1.02, -1.0); Wh(0.54, 0.46, -1.02, -1.0);
    lights([0.6, -0.6], 0.62, 1.37, -1.47); exhaust = [[0.92, 0.38, -0.95], [-0.92, 0.38, -0.95]]; mt.deckY = 1.48; mt.topZ = -0.3; mt.fy = 0.5;
  } else if (id === 'comet') { // a two-wheel bike under a long fairing
    P([[-1.25, 0.5], [0.2, 0.42], [1.5, 0.5], [1.62, 0.72], [0.9, 1.02], [0.3, 0.84], [-0.5, 0.86], [-1.25, 0.98]], 0.42, m.paint);
    B(0.36, 0.03, 0.5, 0, 1.06, 0.82, m.glass, -0.75); B(0.9, 0.06, 0.1, 0, 0.98, 0.62, m.chrome);
    B(0.2, 0.3, 0.9, 0, 0.34, 0, m.carbon); C(0.07, 0.07, 0.9, 0.22, 0.42, -0.9, m.chrome, Math.PI / 2);
    B(0.03, 0.04, 1.6, 0.23, 0.62, 0.1, m.glow); B(0.03, 0.04, 1.6, -0.23, 0.62, 0.1, m.glow); B(0.3, 0.3, 0.08, 0, 1.1, -1.28, m.paint, -0.3);
    Wh(0.46, 0.22, 0, 1.2, true); Wh(0.48, 0.28, 0, -1.05);
    pilot(0, 1.08, -0.25); lights([0], 0.72, 1.64, -1.3); exhaust = [[0.22, 0.42, -1.4]]; mt.deckY = 0.98; mt.topZ = -0.95; mt.fy = 0.6;
  } else if (id === 'mule') { // a delivery van with a loaded roof rack
    B(1.6, 1.25, 2.9, 0, 1.0, -0.1, m.paint); P([[1.35, 0.38], [1.9, 0.38], [1.9, 0.9], [1.35, 1.3]], 1.6, m.paint);
    B(1.44, 0.5, 0.04, 0, 1.3, 1.36, m.glass); B(0.04, 0.4, 0.8, 0.81, 1.3, 0.75, m.glass); B(0.04, 0.4, 0.8, -0.81, 1.3, 0.75, m.glass);
    B(1.64, 0.06, 2.4, 0, 0.7, -0.3, m.glow); B(1.3, 0.05, 2.0, 0, 1.74, -0.5, m.carbon); for (const x of [0.6, -0.6]) for (const z of [0.4, -1.4]) B(0.05, 0.14, 0.05, x, 1.68, z, m.chrome);
    B(0.5, 0.3, 0.6, 0.3, 1.92, -0.9, m.carbon); B(0.4, 0.24, 0.5, -0.3, 1.89, -0.5, m.chrome); B(0.52, 0.04, 0.62, 0.3, 2.08, -0.9, m.glow);
    B(1.5, 0.9, 0.04, 0, 1.0, -1.56, m.carbon); B(0.04, 0.7, 0.04, 0, 1.0, -1.58, m.glow);
    Wh(0.34, 0.28, 0.86, 1.05, true); Wh(0.34, 0.28, -0.86, 1.05, true); Wh(0.34, 0.28, 0.86, -1.05); Wh(0.34, 0.28, -0.86, -1.05);
    lights([0.6, -0.6], 0.62, 1.92, -1.58); exhaust = [[0.5, 0.36, -1.58]]; mt.deckY = 1.64; mt.topZ = 0.8; mt.fy = 0.55;
  } else if (id === 'dune') { // an open-frame buggy: tall cage, fat rear tyres, a spare on the back
    P([[-1.2, 0.4], [1.5, 0.4], [1.6, 0.55], [0.5, 0.72], [-1.2, 0.72]], 0.9, m.paint);
    for (const x of [0.5, -0.5]) { C(0.045, 0.045, 1.0, x, 1.2, -0.05, m.chrome, 0.5); C(0.045, 0.045, 0.9, x, 1.2, -0.95, m.chrome, -0.3); B(0.08, 0.08, 0.75, x, 1.62, -0.55, m.chrome); }
    B(1.08, 0.08, 0.08, 0, 1.62, -0.2, m.chrome); B(1.08, 0.08, 0.08, 0, 1.62, -0.9, m.chrome); for (const x of [-0.3, 0, 0.3]) B(0.16, 0.12, 0.08, x, 1.72, -0.2, m.glow);
    C(0.4, 0.4, 0.26, 0, 1.0, -1.42, m.tire, Math.PI / 2 - 0.25); C(0.2, 0.2, 0.28, 0, 1.0, -1.42, m.chrome, Math.PI / 2 - 0.25);
    B(0.7, 0.3, 0.5, 0, 0.62, -1.0, m.carbon); B(1.9, 0.06, 0.1, 0, 0.4, 1.25, m.carbon); B(2.1, 0.06, 0.1, 0, 0.5, -0.95, m.carbon);
    Wh(0.34, 0.26, 0.98, 1.25, true); Wh(0.34, 0.26, -0.98, 1.25, true); Wh(0.56, 0.48, 1.08, -0.95); Wh(0.56, 0.48, -1.08, -0.95);
    pilot(0, 0.98, -0.45); lights([0.3, -0.3], 0.5, 1.62, -1.2); exhaust = [[0.3, 0.7, -1.3], [-0.3, 0.7, -1.3]]; mt.deckY = 1.66; mt.topZ = -0.55; mt.fy = 0.46;
  } else if (id === 'tuk') { // a three-wheel taxi under a canopy
    P([[-1.2, 0.36], [0.5, 0.36], [1.3, 0.5], [1.25, 0.7], [0.5, 0.9], [-1.2, 0.9]], 1.2, m.paint); P([[0.6, 0.36], [1.75, 0.36], [1.7, 0.62], [0.9, 0.78]], 0.5, m.paint);
    for (const x of [0.56, -0.56]) for (const z of [0.5, -1.1]) C(0.035, 0.035, 0.95, x, 1.36, z, m.chrome);
    B(1.36, 0.08, 2.0, 0, 1.86, -0.3, m.paint); B(1.4, 0.04, 2.04, 0, 1.8, -0.3, m.glow); B(1.1, 0.6, 0.03, 0, 1.4, 0.52, m.glass);
    B(1.0, 0.36, 0.5, 0, 1.0, -0.85, m.carbon); B(0.6, 0.05, 0.1, 0, 1.1, 0.4, m.chrome);
    Wh(0.3, 0.2, 0, 1.4, true); Wh(0.34, 0.26, 0.74, -0.85); Wh(0.34, 0.26, -0.74, -0.85);
    pilot(0, 1.12, -0.15); lights([0.14, -0.14], 0.62, 1.74, -1.22); exhaust = [[0.4, 0.4, -1.24]]; mt.deckY = 1.9; mt.topZ = -0.3; mt.fy = 0.52;
  } else if (id === 'bison') { // a monster truck: a small cab high on four huge wheels
    B(1.5, 0.55, 2.5, 0, 1.75, 0, m.paint); B(1.36, 0.5, 1.0, 0, 2.25, -0.15, m.paint); B(1.26, 0.34, 0.04, 0, 2.28, 0.36, m.glass, -0.2); B(1.54, 0.06, 2.3, 0, 1.6, 0, m.glow);
    B(1.2, 0.2, 2.0, 0, 1.3, 0, m.carbon); for (const x of [0.5, -0.5]) for (const z of [1.0, -1.0]) { C(0.06, 0.06, 0.8, x * 1.4, 1.0, z, m.chrome, 0, 0, x > 0 ? -0.6 : 0.6); C(0.09, 0.09, 0.5, x, 1.15, z, m.gold); }
    B(1.6, 0.16, 0.14, 0, 1.56, 1.3, m.chrome); for (const x of [-0.45, -0.15, 0.15, 0.45]) B(0.18, 0.12, 0.08, x, 2.58, -0.15, m.glow);
    Wh(0.78, 0.6, 1.12, 1.15, true); Wh(0.78, 0.6, -1.12, 1.15, true); Wh(0.78, 0.6, 1.12, -1.15); Wh(0.78, 0.6, -1.12, -1.15);
    lights([0.5, -0.5], 1.8, 1.27, -1.27); exhaust = [[0.6, 1.3, -1.3], [-0.6, 1.3, -1.3]]; mt.deckY = 2.52; mt.topZ = -0.15; mt.fy = 1.56;
  } else if (id === 'arrow') { // an open-wheel racer: needle nose, a wing at each end, a hoop over the driver
    P([[-1.5, 0.26], [2.2, 0.2], [2.25, 0.3], [0.9, 0.46], [0.1, 0.6], [-0.3, 0.92], [-0.7, 1.12], [-1.5, 0.62]], 0.5, m.paint);
    B(0.44, 0.34, 1.4, 0.56, 0.42, -0.35, m.paint); B(0.44, 0.34, 1.4, -0.56, 0.42, -0.35, m.paint); B(0.36, 0.24, 0.04, 0.56, 0.44, 0.37, m.carbon); B(0.36, 0.24, 0.04, -0.56, 0.44, 0.37, m.carbon);
    B(1.9, 0.05, 0.5, 0, 0.2, 2.1, m.carbon); B(0.05, 0.22, 0.52, 0.94, 0.3, 2.1, m.paint); B(0.05, 0.22, 0.52, -0.94, 0.3, 2.1, m.paint); B(1.9, 0.03, 0.05, 0, 0.24, 2.36, m.glow);
    B(1.3, 0.06, 0.4, 0, 1.2, -1.55, m.paint); B(1.3, 0.05, 0.3, 0, 0.92, -1.6, m.carbon); B(0.05, 0.66, 0.5, 0.66, 0.95, -1.55, m.carbon); B(0.05, 0.66, 0.5, -0.66, 0.95, -1.55, m.carbon); B(1.3, 0.03, 0.05, 0, 1.2, -1.76, m.glow);
    for (const z of [1.45, -1.05]) B(1.9, 0.05, 0.07, 0, 0.4, z, m.chrome); add(new THREE.TorusGeometry(0.3, 0.035, 6, 18, Math.PI), m.carbon, 0, 0.92, 0.2, 0, Math.PI / 2);
    Wh(0.36, 0.32, 1.0, 1.45, true); Wh(0.36, 0.32, -1.0, 1.45, true); Wh(0.42, 0.44, 1.02, -1.05); Wh(0.42, 0.44, -1.02, -1.05);
    pilot(0, 0.8, -0.05); lights([0.12, -0.12], 0.3, 2.27, -1.52); exhaust = [[0, 0.5, -1.55]]; mt.deckY = 0.94; mt.topZ = -0.75; mt.fy = 0.3;
  } else if (id === 'glider') { // a hover board with two tail fins and a steering post
    hover = true;
    Plan([[0, 1.9], [0.62, 1.1], [0.7, -1.3], [0.3, -1.6], [-0.3, -1.6], [-0.7, -1.3], [-0.62, 1.1]], 0.16, m.paint, 0.6);
    B(0.05, 0.03, 2.4, 0.66, 0.6, -0.1, m.glow); B(0.05, 0.03, 2.4, -0.66, 0.6, -0.1, m.glow);
    for (const s of [1, -1]) { B(0.06, 0.8, 0.7, s * 0.6, 1.0, -1.25, m.paint, -0.5, 0, s * 0.35); B(0.08, 0.76, 0.05, s * 0.63, 1.1, -1.56, m.glow, -0.5, 0, s * 0.35); C(0.2, 0.26, 0.9, s * 0.86, 0.5, -0.5, m.chrome, Math.PI / 2); add(new THREE.CircleGeometry(0.19, 12), m.glow, s * 0.86, 0.5, -0.96, 0, Math.PI); }
    C(0.03, 0.03, 0.9, 0, 1.0, 0.75, m.chrome, 0.25); B(0.7, 0.06, 0.08, 0, 1.44, 0.86, m.carbon);
    add(new THREE.CircleGeometry(0.3, 14), m.glow, 0, 0.4, 0.9, Math.PI / 2); add(new THREE.CircleGeometry(0.3, 14), m.glow, 0, 0.4, -0.9, Math.PI / 2);
    pilot(0, 1.0, -0.1); lights([0.2, -0.2], 0.62, 1.5, -1.6); exhaust = [[0.86, 0.5, -1.0], [-0.86, 0.5, -1.0]]; mt.deckY = 0.62; mt.topZ = -0.75; mt.fy = 0.56;
  } else if (id === 'dozer') { // a bulldozer on tracks behind a wide blade; the rollers inside the tracks turn as it drives
    B(1.3, 0.7, 1.9, 0, 1.0, -0.2, m.paint); B(1.0, 0.7, 0.9, 0, 1.7, -0.6, m.paint); B(0.9, 0.4, 0.04, 0, 1.74, -0.14, m.glass); B(0.04, 0.4, 0.7, 0.51, 1.74, -0.6, m.glass); B(0.04, 0.4, 0.7, -0.51, 1.74, -0.6, m.glass);
    for (const s of [1, -1]) { B(0.44, 0.62, 3.0, s * 0.92, 0.42, -0.1, m.tire); B(0.46, 0.08, 2.5, s * 0.92, 0.76, -0.1, m.carbon); for (let q = 0; q < 4; q++) { const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.position.set(s * 0.92, 0.4, -1.2 + q * 0.75); pivot.add(spin); body.add(pivot); add(new THREE.CylinderGeometry(0.22, 0.22, 0.48, 10), m.chrome, 0, 0, 0, 0, 0, Math.PI / 2, spin); add(new THREE.BoxGeometry(0.5, 0.06, 0.3), m.glow, 0, 0, 0, 0, 0, 0, spin); wheels.push({ pivot, spin, r: 0.4, front: false }); } B(0.03, 0.04, 2.9, s * 1.15, 0.44, -0.1, m.glow); B(0.1, 0.12, 1.5, s * 0.72, 0.62, 1.2, m.chrome); }
    B(2.3, 0.5, 0.08, 0, 1.02, 1.93, m.chrome, 0.35); B(2.3, 0.44, 0.08, 0, 0.6, 2.02, m.chrome); B(2.3, 0.4, 0.08, 0, 0.26, 1.93, m.chrome, -0.5); B(2.3, 0.06, 0.06, 0, 0.1, 1.86, m.glow);
    C(0.08, 0.08, 0.9, 0.4, 2.2, -1.0, m.chrome); B(0.5, 0.1, 0.1, 0, 2.1, -0.3, m.glow);
    lights([0.45, -0.45], 1.2, 0.77, -1.16); exhaust = [[0.4, 2.7, -1.0]]; mt.deckY = 2.06; mt.topZ = -0.6; mt.fy = 0.6;
  } else if (id === 'sidecar') { // a bike to the left and a torpedo sidecar to the right
    P([[-1.2, 0.5], [1.35, 0.5], [1.45, 0.7], [0.8, 0.98], [0.2, 0.82], [-0.5, 0.86], [-1.2, 0.95]], 0.4, m.paint, -0.5);
    B(0.8, 0.06, 0.1, -0.5, 1.0, 0.62, m.chrome); B(0.3, 0.03, 0.4, -0.5, 1.06, 0.8, m.glass, -0.75);
    const pod = add(new THREE.SphereGeometry(1, 16, 10), m.paint, 0.55, 0.62, 0.1); pod.scale.set(0.5, 0.36, 1.25);
    B(0.6, 0.2, 0.7, 0.55, 0.86, -0.25, m.carbon); B(0.56, 0.3, 0.03, 0.55, 0.98, 0.25, m.glass, -0.5); B(0.03, 0.04, 2.0, 1.04, 0.62, 0.1, m.glow); B(1.0, 0.07, 0.1, 0.05, 0.45, 0.4, m.chrome); B(1.0, 0.07, 0.1, 0.05, 0.45, -0.5, m.chrome);
    Wh(0.44, 0.22, -0.5, 1.15, true); Wh(0.46, 0.28, -0.5, -0.95); Wh(0.36, 0.24, 1.0, -0.2);
    pilot(-0.5, 1.06, -0.2); lights([-0.5, 0.55], 0.7, 1.47, -1.22); exhaust = [[-0.3, 0.42, -1.3]]; mt.deckY = 0.98; mt.topZ = -0.9; mt.fy = 0.6;
  } else if (id === 'scorpion') { // low and clawed, its tail arched over the driver
    P([[-1.4, 0.3], [1.3, 0.3], [1.5, 0.45], [0.6, 0.66], [-1.4, 0.74]], 1.1, m.paint);
    for (let q = 0; q < 3; q++) B(1.24, 0.1, 0.5, 0, 0.72 + q * 0.03, 0.5 - q * 0.6, m.carbon);
    for (const s of [1, -1]) { B(0.16, 0.16, 1.0, s * 0.62, 0.5, 1.75, m.paint, 0, s * 0.35); B(0.34, 0.2, 0.6, s * 0.86, 0.5, 2.3, m.paint, 0, -s * 0.2); B(0.1, 0.14, 0.5, s * 0.62, 0.5, 2.38, m.chrome, 0, -s * 0.5); B(0.03, 0.04, 2.4, s * 0.57, 0.52, -0.1, m.glow); }
    for (let q = 0; q < 6; q++) { const f = (-60 + q * 40) * Math.PI / 180, w = 0.32 - q * 0.03; B(w, w, 0.66, 0, 1.5 + 0.85 * Math.sin(f), -0.9 - 0.85 * Math.cos(f), q % 2 ? m.carbon : m.paint, f - Math.PI / 2); }
    C(0, 0.12, 0.6, 0, 1.67, 0.07, m.glow, 2.45);
    Wh(0.3, 0.26, 0.86, 0.9, true); Wh(0.3, 0.26, -0.86, 0.9, true); Wh(0.36, 0.3, 0.9, -0.9); Wh(0.36, 0.3, -0.9, -0.9);
    pilot(0, 0.92, -0.3); lights([0.3, -0.3], 0.42, 1.5, -1.42); exhaust = [[0.4, 0.4, -1.42], [-0.4, 0.4, -1.42]]; mt.deckY = 0.8; mt.topZ = 0.55; mt.fy = 0.4;
  } else if (id === 'zeppelin') { // a gondola slung under a gas bag, two props turning
    hover = true;
    const bag = add(new THREE.SphereGeometry(1, 20, 14), m.paint, 0, 2.0, -0.1); bag.scale.set(0.82, 0.72, 2.0);
    for (const z of [0.9, 0, -0.9]) { const r = add(new THREE.TorusGeometry(1, 0.03, 6, 28), m.glow, 0, 2.0, z - 0.1), k = Math.sqrt(1 - (z / 2.0) ** 2); r.scale.set(0.83 * k, 0.73 * k, 1); }
    B(0.05, 0.7, 0.7, 0, 2.5, -1.75, m.paint, -0.3); B(1.3, 0.05, 0.6, 0, 2.0, -1.8, m.paint); B(0.07, 0.66, 0.05, 0, 2.56, -2.06, m.glow, -0.3);
    P([[-0.9, 0.5], [1.0, 0.5], [1.2, 0.7], [0.9, 1.0], [-0.9, 1.0]], 0.8, m.carbon); B(0.7, 0.3, 0.03, 0, 0.86, 1.08, m.glass, -0.4);
    for (const s of [1, -1]) for (const z of [0.6, -0.6]) C(0.02, 0.02, 0.5, s * 0.3, 1.2, z, m.chrome);
    for (const s of [1, -1]) { C(0.2, 0.24, 0.6, s * 0.72, 0.8, -0.5, m.chrome, Math.PI / 2); const pr = add(new THREE.BoxGeometry(0.72, 0.05, 0.08), m.glow, s * 0.72, 0.8, -0.84); spin3.push({ o: pr, axis: 'z', rate: 26 * s }); }
    add(new THREE.CircleGeometry(0.4, 14), m.glow, 0, 0.42, 0, Math.PI / 2);
    lights([0.25, -0.25], 0.66, 1.16, -0.92); exhaust = [[0.72, 0.8, -0.9], [-0.72, 0.8, -0.9]]; mt.deckY = 2.7; mt.topZ = 0.2; mt.fy = 0.7;
  } else if (id === 'sledge') { // a rocket on two skids
    hover = true;
    C(0.42, 0.42, 3.0, 0, 0.9, -0.2, m.paint, Math.PI / 2, 0, 0, 16); C(0, 0.42, 0.9, 0, 0.9, 1.75, m.chrome, Math.PI / 2, 0, 0, 16); C(0.36, 0.5, 0.5, 0, 0.9, -1.9, m.carbon, Math.PI / 2, 0, 0, 16);
    for (const z of [0.6, -0.5]) add(new THREE.TorusGeometry(0.44, 0.03, 6, 24), m.glow, 0, 0.9, z);
    B(0.05, 0.7, 0.8, 0, 1.55, -1.5, m.paint, -0.25); for (const s of [1, -1]) B(0.05, 0.7, 0.8, s * 0.56, 0.58, -1.5, m.paint, -0.25, 0, s * 2.1);
    for (const s of [1, -1]) { B(0.12, 0.08, 3.2, s * 0.7, 0.34, 0, m.chrome); B(0.12, 0.08, 0.4, s * 0.7, 0.42, 1.72, m.chrome, -0.45); for (const z of [0.9, -0.9]) B(0.06, 0.5, 0.06, s * 0.55, 0.56, z, m.carbon, 0, 0, -s * 0.5); B(0.03, 0.03, 3.0, s * 0.77, 0.36, 0, m.glow); }
    const cp = add(new THREE.SphereGeometry(1, 14, 10), m.glass, 0, 1.28, 0.55); cp.scale.set(0.28, 0.2, 0.6);
    lights([0.2, -0.2], 0.62, 1.42, -2.14); exhaust = [[0, 0.9, -2.2]]; mt.deckY = 1.34; mt.topZ = -0.6; mt.fy = 0.6;
  } else if (id === 'trident') { // three spears for a nose
    P([[-1.5, 0.3], [0.8, 0.3], [0.9, 0.5], [0.2, 0.72], [-0.4, 0.98], [-1.3, 0.98], [-1.5, 0.7]], 1.3, m.paint);
    for (const x of [0, 0.62, -0.62]) { const L2 = x ? 1.3 : 1.9; C(0, 0.12, L2, x, 0.46, 0.85 + L2 / 2, m.chrome, Math.PI / 2, 0, 0, 8); B(0.2, 0.2, 0.3, x, 0.46, 0.9, m.gold); B(0.03, 0.03, L2 * 0.7, x, 0.6, 0.9 + L2 * 0.35, m.glow); }
    B(1.5, 0.1, 0.12, 0, 0.46, 1.0, m.gold); B(1.05, 0.03, 0.6, 0, 0.9, -0.05, m.glass, -0.62);
    B(0.06, 0.6, 0.6, 0.62, 1.2, -1.25, m.paint, -0.3); B(0.06, 0.6, 0.6, -0.62, 1.2, -1.25, m.paint, -0.3); B(1.3, 0.05, 0.3, 0, 1.44, -1.4, m.carbon); B(1.3, 0.03, 0.05, 0, 1.44, -1.56, m.glow);
    Wh(0.38, 0.32, 0.98, 0.75, true); Wh(0.38, 0.32, -0.98, 0.75, true); Wh(0.44, 0.38, 1.0, -1.05); Wh(0.44, 0.38, -1.0, -1.05);
    lights([0.36, -0.36], 0.4, 0.92, -1.53); exhaust = [[0.5, 0.36, -1.52], [-0.5, 0.36, -1.52]]; mt.deckY = 1.0; mt.topZ = -0.8; mt.fy = 0.46;
  } else if (id === 'orbit') { // a pod inside one great turning ring
    hover = true;
    const pod = add(new THREE.SphereGeometry(1, 18, 12), m.paint, 0, 0.9, 0); pod.scale.set(0.62, 0.5, 1.1);
    const can = add(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.glass, 0, 1.1, 0.15); can.scale.set(0.9, 0.7, 1.3);
    const ring = new THREE.Group(); ring.position.set(0, 0.8, 0); body.add(ring); add(new THREE.TorusGeometry(1.36, 0.11, 8, 44), m.carbon, 0, 0, 0, Math.PI / 2, 0, 0, ring); add(new THREE.TorusGeometry(1.36, 0.04, 6, 44), m.glow, 0, 0.1, 0, Math.PI / 2, 0, 0, ring);
    for (let q = 0; q < 6; q++) { const a = q * TAU / 6; add(new THREE.BoxGeometry(0.16, 0.22, 0.3), m.chrome, Math.sin(a) * 1.36, 0, Math.cos(a) * 1.36, 0, a, 0, ring); } spin3.push({ o: ring, axis: 'y', rate: 1.6 });
    for (const a of [0.8, 2.34, 3.94, 5.48]) B(0.07, 0.07, 0.8, Math.sin(a) * 0.95, 0.8, Math.cos(a) * 0.95, m.chrome, 0, a);
    add(new THREE.CircleGeometry(0.5, 16), m.glow, 0, 0.36, 0, Math.PI / 2); B(0.05, 0.4, 0.5, 0, 1.4, -0.9, m.paint, -0.4);
    lights([0.2, -0.2], 0.86, 1.06, -1.08); exhaust = [[0, 0.8, -1.12]]; mt.deckY = 1.36; mt.topZ = -0.3; mt.fy = 0.8;
  } else if (id === 'phoenix') { // swept feather wings and a tail of fire
    P([[-1.3, 0.34], [1.6, 0.3], [1.9, 0.42], [0.9, 0.62], [0.1, 0.9], [-0.6, 0.98], [-1.3, 0.8]], 0.7, m.paint);
    C(0, 0.1, 0.6, 0, 0.5, 2.1, m.gold, Math.PI / 2, 0, 0, 6);
    for (const s of [1, -1]) { for (let q = 0; q < 3; q++) B(1.5 - q * 0.3, 0.04, 0.5, s * (1.0 + q * 0.12), 0.74 + q * 0.14, 0.2 - q * 0.5, q === 1 ? m.gold : m.paint, 0, s * (0.5 + q * 0.12), s * (0.18 + q * 0.1)); B(1.3, 0.03, 0.05, s * 1.12, 0.78, -0.12, m.glow, 0, s * 0.5, s * 0.18); }
    for (let q = -2; q <= 2; q++) B(0.16, 0.04, 1.3 - Math.abs(q) * 0.2, q * 0.2, 1.0 + Math.abs(q) * 0.02, -1.75 + Math.abs(q) * 0.1, q % 2 ? m.gold : m.glow, 0.25, -q * 0.16);
    Wh(0.34, 0.26, 0.8, 1.1, true); Wh(0.34, 0.26, -0.8, 1.1, true); Wh(0.4, 0.32, 0.86, -0.9); Wh(0.4, 0.32, -0.86, -0.9);
    pilot(0, 1.0, -0.35); lights([0.2, -0.2], 0.44, 1.78, -1.33); exhaust = [[0.25, 0.5, -1.35], [-0.25, 0.5, -1.35]]; mt.deckY = 1.0; mt.topZ = -0.95; mt.fy = 0.4;
  } else if (id === 'kraken') { // a dome with two great eyes, trailing six arms
    hover = true;
    const dome = add(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), m.paint, 0, 0.95, 0.5); dome.scale.set(0.95, 0.95, 1.15);
    for (const s of [1, -1]) { add(new THREE.SphereGeometry(0.2, 10, 8), m.glow, s * 0.5, 1.1, 1.35); add(new THREE.SphereGeometry(0.1, 8, 6), m.carbon, s * 0.52, 1.1, 1.52); }
    C(1.0, 0.8, 0.14, 0, 0.56, 0.5, m.carbon, 0, 0, 0, 20); C(0.82, 0.82, 0.05, 0, 0.47, 0.5, m.glow, 0, 0, 0, 20);
    for (let q = 0; q < 6; q++) { const x = (q - 2.5) * 0.34, ph = q * 1.1; for (let j = 0; j < 5; j++) { const w = 0.2 - j * 0.03; B(w, w, 0.5, x * (1 + j * 0.12), 0.56 + Math.sin(ph + j * 0.9) * 0.14, -0.55 - j * 0.46, j % 2 ? m.carbon : m.paint, Math.cos(ph + j * 0.9) * 0.3); } add(new THREE.SphereGeometry(0.07, 6, 5), m.glow, x * 1.5, 0.56 + Math.sin(ph + 3.6) * 0.14, -2.66); }
    lights([0.3, -0.3], 0.62, 1.6, -0.36); exhaust = [[0.3, 0.5, -0.5], [-0.3, 0.5, -0.5]]; mt.deckY = 1.84; mt.topZ = 0.5; mt.fy = 0.7;
  } else if (id === 'titan') { // a turret and its gun on four armoured spheres
    B(1.9, 0.6, 2.4, 0, 1.0, 0, m.paint); P([[1.2, 0.72], [1.75, 0.72], [1.2, 1.3]], 1.9, m.paint); P([[-1.75, 0.72], [-1.2, 0.72], [-1.2, 1.3]], 1.9, m.paint);
    C(0.62, 0.72, 0.5, 0, 1.55, -0.2, m.carbon, 0, 0, 0, 10); C(0.1, 0.12, 1.9, 0, 1.6, 0.95, m.chrome, Math.PI / 2); C(0.16, 0.16, 0.3, 0, 1.6, 1.85, m.carbon, Math.PI / 2); B(0.3, 0.14, 0.3, 0.3, 1.87, -0.3, m.glow);
    B(1.94, 0.07, 2.0, 0, 1.12, 0, m.glow);
    for (const s of [1, -1]) for (const z of [0.95, -0.95]) { const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.position.set(s * 0.98, 0.52, z); pivot.add(spin); body.add(pivot); add(new THREE.SphereGeometry(0.52, 14, 10), m.tire, 0, 0, 0, 0, 0, 0, spin); add(new THREE.TorusGeometry(0.53, 0.035, 6, 20), m.glow, 0, 0, 0, 0, Math.PI / 2, 0, spin); add(new THREE.TorusGeometry(0.53, 0.03, 6, 20), m.chrome, 0, 0, 0, Math.PI / 2, 0, 0, spin); wheels.push({ pivot, spin, r: 0.52, front: z > 0 }); }
    lights([0.7, -0.7], 0.95, 1.74, -1.74); exhaust = [[0.6, 1.36, -1.25], [-0.6, 1.36, -1.25]]; mt.deckY = 1.82; mt.topZ = -0.2; mt.fy = 0.8;
  } else if (id === 'mirage') { // cut from crystal: facets, see-through blades, shards that float
    const core = add(new THREE.OctahedronGeometry(1, 0), m.paint, 0, 0.72, 0.1); core.scale.set(0.82, 0.4, 2.0);
    const cab = add(new THREE.OctahedronGeometry(1, 0), m.glass, 0, 0.98, -0.2); cab.scale.set(0.46, 0.34, 0.9);
    for (const s of [1, -1]) { const sh = add(new THREE.OctahedronGeometry(1, 0), m.phase, s * 0.95, 0.74, -0.55, 0, s * 0.2); sh.scale.set(0.3, 0.2, 1.3); const sp = add(new THREE.OctahedronGeometry(1, 0), m.paint, s * 0.62, 1.1, -1.25, -0.5, 0, s * 0.3); sp.scale.set(0.12, 0.6, 0.2); B(0.02, 0.03, 2.2, s * 0.44, 0.74, 0.3, m.glow, 0, s * 0.33); }
    for (const q of [[0.3, 1.5, -0.9], [-0.25, 1.62, -0.5], [0, 1.74, -1.3]]) { const f = add(new THREE.OctahedronGeometry(0.12, 0), m.glow, q[0], q[1], q[2]); spin3.push({ o: f, axis: 'y', rate: 2 + q[1] }); }
    Wh(0.32, 0.24, 0.82, 1.05, true); Wh(0.32, 0.24, -0.82, 1.05, true); Wh(0.36, 0.28, 0.86, -1.0); Wh(0.36, 0.28, -0.86, -1.0);
    lights([0.2, -0.2], 0.62, 1.86, -1.66); exhaust = [[0, 0.6, -1.9]]; mt.deckY = 1.3; mt.topZ = -0.2; mt.fy = 0.5;
  } else if (id === 'hydra') { // three necks, three horned heads
    P([[-1.6, 0.28], [1.2, 0.28], [1.3, 0.6], [0.4, 0.8], [-0.5, 1.02], [-1.3, 1.02], [-1.6, 0.74]], 1.4, m.paint);
    for (let q = 0; q < 5; q++) C(0, 0.1, 0.36, 0, 1.14 - q * 0.02, 0.2 - q * 0.36, m.gold, 0, 0, 0, 5);
    for (const hd of [[0, 1.5, 2.3, 0], [0.75, 1.15, 2.0, 0.3], [-0.75, 1.15, 2.0, -0.3]]) {
      const x0 = hd[0] * 0.5, y0 = 0.62, z0 = 1.1;
      for (let j = 0; j < 4; j++) { const u = (j + 0.5) / 4, w = 0.3 - j * 0.03; B(w, w, 0.5, lerp(x0, hd[0], u), lerp(y0, hd[1], u * u * 0.4 + u * 0.6), lerp(z0, hd[2], u), j % 2 ? m.carbon : m.paint, -Math.atan2(hd[1] - y0, hd[2] - z0), hd[3]); }
      B(0.36, 0.3, 0.6, hd[0], hd[1] + 0.05, hd[2] + 0.2, m.paint, 0.15, hd[3]); B(0.3, 0.1, 0.5, hd[0], hd[1] - 0.14, hd[2] + 0.26, m.gold, 0.4, hd[3]);
      for (const s of [1, -1]) { C(0, 0.05, 0.3, hd[0] + s * 0.14, hd[1] + 0.3, hd[2] + 0.02, m.gold, -0.5, 0, 0, 5); add(new THREE.SphereGeometry(0.05, 6, 5), m.glow, hd[0] + s * 0.14, hd[1] + 0.1, hd[2] + 0.48); }
    }
    for (const s of [1, -1]) { B(0.03, 0.04, 2.4, s * 0.72, 0.6, -0.2, m.glow); B(0.9, 0.04, 0.7, s * 1.0, 1.0, -0.8, m.paint, 0, s * 0.4, s * 0.5); }
    C(0.04, 0.2, 1.2, 0, 0.7, -2.1, m.paint, -Math.PI / 2 + 0.2, 0, 0, 8);
    Wh(0.42, 0.36, 1.0, 0.85, true); Wh(0.42, 0.36, -1.0, 0.85, true); Wh(0.5, 0.42, 1.02, -1.05); Wh(0.5, 0.42, -1.02, -1.05);
    lights([0.5, -0.5], 0.44, 1.31, -1.63); exhaust = [[0.5, 0.4, -1.62], [-0.5, 0.4, -1.62]]; mt.deckY = 1.04; mt.topZ = -0.8; mt.fy = 0.44;
  } else if (id === 'singularity') { // a black core between two turning rings, riding a blade
    hover = true;
    add(new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, 1.1, 0); add(new THREE.SphereGeometry(0.68, 20, 14), m.phase, 0, 1.1, 0);
    const r1 = new THREE.Group(), r2 = new THREE.Group(); r1.position.set(0, 1.1, 0); r2.position.set(0, 1.1, 0); r1.rotation.z = 0.35; r2.rotation.z = -0.5; body.add(r1); body.add(r2);
    add(new THREE.TorusGeometry(1.15, 0.06, 8, 44), m.glow, 0, 0, 0, Math.PI / 2, 0, 0, r1); add(new THREE.TorusGeometry(0.92, 0.09, 8, 40), m.chrome, 0, 0, 0, Math.PI / 2, 0, 0, r2);
    spin3.push({ o: r1, axis: 'y', rate: 2.2 }, { o: r2, axis: 'y', rate: -3.1 });
    Plan([[0, 1.7], [0.5, 0.4], [0.32, -1.5], [-0.32, -1.5], [-0.5, 0.4]], 0.14, m.paint, 0.5); B(0.03, 0.04, 2.6, 0.36, 0.5, -0.2, m.glow); B(0.03, 0.04, 2.6, -0.36, 0.5, -0.2, m.glow);
    for (const q of [[0.9, 1.9, 0.3], [-0.8, 2.0, -0.4], [0.2, 2.2, -0.9], [-0.3, 2.05, 0.8]]) { const f = add(new THREE.OctahedronGeometry(0.1, 0), m.chrome, q[0], q[1], q[2]); spin3.push({ o: f, axis: 'x', rate: 3 }); }
    add(new THREE.CircleGeometry(0.5, 16), m.glow, 0, 0.3, 0, Math.PI / 2);
    lights([0.2, -0.2], 0.5, 1.3, -1.5); exhaust = [[0, 0.5, -1.55]]; mt.deckY = 1.76; mt.topZ = 0; mt.fy = 0.5;
  } else if (typeof window !== 'undefined' && window.MODELS && window.MODELS[id] && window.MODELS[id].hyper) { // made from a picture by image-to-3D, fitted in Blender (blender/fit_model.py)
    const H = window.MODELS[id], T0 = hyperTex(id), L = H.dims.l, Hh = H.dims.h;
    const mat = new THREE.MeshPhysicalMaterial({ map: T0.map || null, roughnessMap: T0.orm || null, metalnessMap: T0.orm || null, roughness: T0.orm ? 1 : 0.35, metalness: T0.orm ? 0.4 : 0.4, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3 }); // the metal map scaled down: fully metallic it read as foil. No normal map: the generated one crumpled the panels, and the mesh carries the shape
    body.add(modelMesh(id, false, () => mat));
    exhaust = [[0.4, Hh * 0.32, -L / 2], [-0.4, Hh * 0.32, -L / 2]]; mt.deckY = Hh * 0.96; mt.topZ = -L * 0.22; mt.fy = Hh * 0.3;
  } else { // eclipse: a pod slung between two ring wheels
    const pod = add(new THREE.SphereGeometry(1, 18, 12), m.paint, 0, 0.98, 0); pod.scale.set(0.6, 0.48, 1.35);
    const can = add(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.glass, 0, 1.12, 0.25); can.scale.set(0.9, 0.7, 1.4);
    for (const s of [1, -1]) {
      const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.position.set(s * 0.98, 0.98, 0); pivot.add(spin); body.add(pivot);
      add(new THREE.TorusGeometry(0.84, 0.14, 10, 36), m.tire, 0, 0, 0, 0, Math.PI / 2, 0, spin); add(new THREE.TorusGeometry(0.7, 0.035, 6, 36), m.glow, s * 0.06, 0, 0, 0, Math.PI / 2, 0, spin);
      for (let q = 0; q < 3; q++) add(new THREE.BoxGeometry(0.05, 0.1, 0.1), m.glow, s * 0.06, Math.sin(q * TAU / 3) * 0.7, Math.cos(q * TAU / 3) * 0.7, 0, 0, 0, spin);
      wheels.push({ pivot, spin, r: 0.98, front: false }); B(0.4, 0.08, 0.2, s * 0.72, 0.98, 0, m.carbon);
    }
    Wh(0.2, 0.14, 0, 1.55, true); B(0.08, 0.5, 0.1, 0, 0.55, 1.5, m.chrome, 0.3); B(0.05, 0.5, 0.6, 0, 1.42, -1.0, m.paint, -0.4); B(0.07, 0.46, 0.05, 0, 1.46, -1.3, m.glow, -0.4);
    lights([0.2, -0.2], 0.9, 1.3, -1.32); exhaust = [[0, 0.9, -1.36]]; mt.deckY = 1.4; mt.topZ = -0.5; mt.fy = 0.7;
  }

  // Where parts bolt on, measured from the finished body.
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body), fz = box.max.z, rz = box.min.z, sx = Math.min(box.max.x, 1.25), pw = Math.min(1.7, sx * 1.7), fy = mt.fy, dy = mt.deckY, tz = mt.topZ;
  const parts = opts.parts || {};
  const fwd = (x, y, z, len, r, mat) => C(0, r, len, x, y, z, mat, Math.PI / 2, 0, 0, 8); // a cone pointing forward
  if (parts.front === 'bullbar') { B(pw, 0.07, 0.07, 0, fy + 0.18, fz + 0.16, m.chrome); B(pw, 0.07, 0.07, 0, fy - 0.08, fz + 0.16, m.chrome); for (const x of [-pw / 2 + 0.1, 0, pw / 2 - 0.1]) B(0.07, 0.36, 0.07, x, fy + 0.05, fz + 0.16, m.chrome); for (const s of [1, -1]) B(0.07, 0.07, 0.24, s * (pw / 2 - 0.1), fy + 0.05, fz + 0.05, m.chrome); }
  else if (parts.front === 'spikeram') { B(pw, 0.42, 0.1, 0, fy, fz + 0.08, m.carbon); for (let q = 0; q < 5; q++) fwd((q - 2) * pw * 0.22, fy, fz + 0.4, 0.56, 0.09, m.chrome); B(pw, 0.04, 0.04, 0, fy + 0.22, fz + 0.14, m.glow); }
  else if (parts.front === 'shockprow') { B(pw + 0.3, 0.05, 0.55, 0, fy - 0.06, fz + 0.26, m.glow); B(pw + 0.2, 0.22, 0.12, 0, fy + 0.04, fz + 0.08, m.carbon); for (const s of [1, -1]) add(new THREE.SphereGeometry(0.11, 8, 6), m.glow, s * (pw / 2 + 0.12), fy + 0.08, fz + 0.14); }
  else if (parts.front === 'dragonmaw') {
    B(pw, 0.12, 0.62, 0, fy + 0.22, fz + 0.26, m.gold); B(pw * 0.94, 0.1, 0.5, 0, fy - 0.16, fz + 0.2, m.gold);
    for (let q = 0; q < 6; q++) C(0.05, 0, 0.18, (q - 2.5) * pw * 0.16, fy + 0.08, fz + 0.5, m.chrome); for (let q = 0; q < 5; q++) C(0, 0.05, 0.16, (q - 2) * pw * 0.16, fy - 0.04, fz + 0.4, m.chrome);
    for (const s of [1, -1]) B(0.2, 0.08, 0.1, s * pw * 0.28, fy + 0.31, fz + 0.36, m.tail, 0, 0, s * 0.3);
  }
  if (parts.side === 'skirts') for (const s of [1, -1]) { B(0.08, 0.2, (fz - rz) * 0.5, s * (sx + 0.03), 0.3, 0, m.carbon); B(0.02, 0.03, (fz - rz) * 0.5, s * (sx + 0.08), 0.32, 0, m.glow); }
  else if (parts.side === 'sawblades') for (const s of [1, -1]) { const d = C(0.42, 0.42, 0.04, s * (sx + 0.14), 0.44, 0.1, m.chrome, 0, 0, Math.PI / 2, 8); for (let q = 0; q < 4; q++) add(new THREE.BoxGeometry(0.12, 0.05, 0.12), m.chrome, Math.cos(q * Math.PI / 2) * 0.44, 0, Math.sin(q * Math.PI / 2) * 0.44, 0, 0, 0, d); C(0.1, 0.1, 0.07, s * (sx + 0.14), 0.44, 0.1, m.glow, 0, 0, Math.PI / 2, 8); spin3.push({ o: d, axis: 'x', rate: 18 * s }); }
  else if (parts.side === 'wingblades') for (const s of [1, -1]) { B(1.05, 0.04, 0.5, s * (sx + 0.45), 0.64, -0.2, m.chrome, 0, -s * 0.5, s * 0.2); B(1.05, 0.03, 0.04, s * (sx + 0.56), 0.67, -0.42, m.glow, 0, -s * 0.5, s * 0.2); }
  else if (parts.side === 'phasefins') for (const s of [1, -1]) { B(0.95, 0.02, 1.3, s * (sx + 0.42), 0.5, -0.1, m.phase, 0, 0, s * 0.12); B(0.06, 0.06, 1.3, s * (sx + 0.02), 0.5, -0.1, m.chrome); }
  if (parts.rear === 'sportwing') { for (const s of [1, -1]) B(0.07, 0.5, 0.26, s * 0.45, dy + 0.22, rz + 0.2, m.carbon); B(pw + 0.2, 0.06, 0.5, 0, dy + 0.5, rz + 0.16, m.paint); B(pw + 0.2, 0.03, 0.05, 0, dy + 0.5, rz - 0.1, m.glow); }
  else if (parts.rear === 'thrusters') for (const s of [1, -1]) { C(0.15, 0.21, 0.62, s * 0.36, dy + 0.06, rz + 0.1, m.chrome, Math.PI / 2); add(new THREE.CircleGeometry(0.14, 12), m.glow, s * 0.36, dy + 0.06, rz - 0.22, 0, Math.PI); exhaust.push([s * 0.36, dy + 0.06, rz - 0.25]); }
  else if (parts.rear === 'afterburner') { C(0.2, 0.32, 0.72, 0, dy + 0.12, rz + 0.1, m.chrome, Math.PI / 2); add(new THREE.TorusGeometry(0.33, 0.04, 6, 20), m.glow, 0, dy + 0.12, rz - 0.26); exhaust.push([0, dy + 0.12, rz - 0.3]); }
  else if (parts.rear === 'quantum') { const q = add(new THREE.TorusGeometry(0.55, 0.06, 8, 28), m.glow, 0, dy + 0.34, rz + 0.05); add(new THREE.SphereGeometry(0.16, 10, 8), m.glow, 0, dy + 0.34, rz + 0.05); B(0.1, 0.5, 0.1, 0, dy + 0.02, rz + 0.12, m.carbon); spin3.push({ o: q, axis: 'z', rate: 3 }); }
  if (parts.top === 'antenna') for (const q of [[0, 0.7], [0.14, 0.5], [-0.14, 0.56]]) { C(0.014, 0.014, q[1], q[0], dy + q[1] / 2, tz, m.chrome, 0, 0, 0, 5); B(0.06, 0.06, 0.06, q[0], dy + q[1], tz, m.glow); }
  else if (parts.top === 'lightbar') { for (const s of [1, -1]) B(0.05, 0.16, 0.05, s * 0.36, dy + 0.08, tz, m.carbon); B(0.96, 0.08, 0.16, 0, dy + 0.18, tz, m.carbon); for (let q = 0; q < 4; q++) B(0.18, 0.1, 0.1, (q - 1.5) * 0.23, dy + 0.2, tz + 0.06, m.glow); }
  else if (parts.top === 'emitter') { add(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.chrome, 0, dy, tz); add(new THREE.TorusGeometry(0.3, 0.03, 6, 20), m.glow, 0, dy + 0.06, tz, Math.PI / 2); add(new THREE.SphereGeometry(0.07, 8, 6), m.glow, 0, dy + 0.27, tz); }
  else if (parts.top === 'crown') { const cr = new THREE.Group(); cr.position.set(0, dy + 0.32, tz); body.add(cr); add(new THREE.TorusGeometry(0.3, 0.035, 6, 20), m.gold, 0, 0, 0, Math.PI / 2, 0, 0, cr); for (let q = 0; q < 6; q++) { const a = q * TAU / 6; add(new THREE.ConeGeometry(0.05, 0.26, 5), m.gold, Math.cos(a) * 0.3, 0.14, Math.sin(a) * 0.3, 0, 0, 0, cr); } spin3.push({ o: cr, axis: 'y', rate: 1.2 }); }

  // The second set of parts.
  if (parts.front === 'plow') { B(pw + 0.5, 0.46, 0.08, 0, fy + 0.06, fz + 0.3, m.chrome, 0.35); B(pw + 0.5, 0.22, 0.08, 0, fy - 0.24, fz + 0.36, m.chrome, -0.45); B(pw + 0.5, 0.05, 0.03, 0, fy + 0.27, fz + 0.26, m.glow); for (const s of [1, -1]) B(0.08, 0.1, 0.4, s * pw * 0.3, fy, fz + 0.08, m.carbon); }
  else if (parts.front === 'sharkgrille') { B(pw, 0.42, 0.08, 0, fy, fz + 0.06, m.carbon); for (let q = 0; q < 6; q++) { C(0.055, 0, 0.17, (q - 2.5) * pw * 0.15, fy + 0.1, fz + 0.14, m.chrome, 0, 0, 0, 5); if (q < 5) C(0, 0.055, 0.17, (q - 2) * pw * 0.15, fy - 0.1, fz + 0.14, m.chrome, 0, 0, 0, 5); } for (const s of [1, -1]) add(new THREE.SphereGeometry(0.07, 8, 6), m.glow, s * pw * 0.42, fy + 0.24, fz + 0.1); }
  else if (parts.front === 'winch') { C(0.15, 0.15, 0.56, 0, fy, fz + 0.18, m.chrome, 0, 0, Math.PI / 2); for (const s of [1, -1]) B(0.06, 0.4, 0.36, s * 0.33, fy, fz + 0.16, m.carbon); B(0.03, 0.03, 0.3, 0, fy - 0.12, fz + 0.42, m.carbon); add(new THREE.TorusGeometry(0.08, 0.025, 6, 12, Math.PI * 1.4), m.glow, 0, fy - 0.2, fz + 0.58, 0, Math.PI / 2); }
  else if (parts.front === 'lancer') { B(pw, 0.14, 0.14, 0, fy, fz + 0.06, m.carbon); for (const s of [1, -1]) { fwd(s * pw * 0.32, fy, fz + 0.8, 1.5, 0.075, m.chrome); B(0.2, 0.2, 0.16, s * pw * 0.32, fy, fz + 0.12, m.gold); add(new THREE.SphereGeometry(0.05, 6, 5), m.glow, s * pw * 0.32, fy, fz + 1.56); } }
  else if (parts.front === 'aegis') { C(0.62, 0.62, 0.05, 0, fy + 0.14, fz + 0.36, m.phase, Math.PI / 2, 0, 0, 6); add(new THREE.TorusGeometry(0.6, 0.035, 6, 6), m.glow, 0, fy + 0.14, fz + 0.36, 0, 0, Math.PI / 6); B(0.3, 0.2, 0.3, 0, fy, fz + 0.1, m.gold); add(new THREE.SphereGeometry(0.08, 8, 6), m.glow, 0, fy + 0.14, fz + 0.36); }
  if (parts.side === 'steps') for (const s of [1, -1]) { B(0.3, 0.05, (fz - rz) * 0.45, s * (sx + 0.16), 0.3, 0, m.chrome); B(0.03, 0.03, (fz - rz) * 0.45, s * (sx + 0.32), 0.32, 0, m.glow); for (const z of [0.5, -0.5]) B(0.2, 0.05, 0.06, s * (sx + 0.06), 0.3, z, m.carbon); }
  else if (parts.side === 'nitropods') for (const s of [1, -1]) { C(0.16, 0.16, 1.1, s * (sx + 0.2), 0.52, -0.2, m.chrome, Math.PI / 2); add(new THREE.SphereGeometry(0.16, 10, 8), m.glow, s * (sx + 0.2), 0.52, 0.35); B(0.34, 0.06, 0.06, s * (sx + 0.2), 0.52, -0.4, m.carbon); B(0.34, 0.06, 0.06, s * (sx + 0.2), 0.52, 0, m.carbon); C(0.03, 0.03, 0.4, s * (sx + 0.06), 0.56, -0.7, m.carbon, 0, 0, Math.PI / 2); }
  else if (parts.side === 'outriggers') for (const s of [1, -1]) { B(0.62, 0.06, 0.08, s * (sx + 0.3), 0.34, -0.6, m.carbon, 0, 0, -s * 0.2); const w = add(new THREE.TorusGeometry(0.13, 0.07, 8, 14), m.tire, s * (sx + 0.62), 0.2, -0.6, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8), m.glow, s * (sx + 0.62), 0.2, -0.6, 0, 0, Math.PI / 2); spin3.push({ o: w, axis: 'x', rate: 20 }); }
  else if (parts.side === 'tesla') for (const s of [1, -1]) { C(0.06, 0.1, 0.5, s * (sx + 0.2), 0.7, 0.2, m.chrome); for (let q = 0; q < 3; q++) add(new THREE.TorusGeometry(0.12 - q * 0.02, 0.02, 5, 14), m.glow, s * (sx + 0.2), 0.58 + q * 0.13, 0.2, Math.PI / 2); add(new THREE.SphereGeometry(0.11, 10, 8), m.glow, s * (sx + 0.2), 1.02, 0.2); B(0.3, 0.08, 0.2, s * (sx + 0.1), 0.44, 0.2, m.carbon); }
  else if (parts.side === 'angelwings') for (const s of [1, -1]) { for (let q = 0; q < 4; q++) B(1.25 - q * 0.2, 0.03, 0.34, s * (sx + 0.5 + q * 0.03), 0.9 + q * 0.2, -0.25 - q * 0.26, q % 2 ? m.gold : m.chrome, 0, s * 0.35, s * (0.35 + q * 0.17)); B(1.1, 0.03, 0.04, s * (sx + 0.56), 0.94, -0.44, m.glow, 0, s * 0.35, s * 0.35); }
  if (parts.rear === 'spare') { const y = Math.max(0.72, dy - 0.12); C(0.38, 0.38, 0.24, 0, y, rz - 0.14, m.tire, Math.PI / 2); C(0.18, 0.18, 0.26, 0, y, rz - 0.14, m.chrome, Math.PI / 2); add(new THREE.TorusGeometry(0.24, 0.025, 6, 18), m.glow, 0, y, rz - 0.28); }
  else if (parts.rear === 'ducktail') { B(pw + 0.1, 0.05, 0.42, 0, dy + 0.1, rz + 0.12, m.paint, 0.35); B(pw + 0.1, 0.03, 0.05, 0, dy + 0.18, rz - 0.08, m.glow, 0.35); }
  else if (parts.rear === 'chute') { B(0.52, 0.3, 0.3, 0, dy + 0.16, rz + 0.12, m.carbon); B(0.56, 0.05, 0.32, 0, dy + 0.2, rz + 0.12, m.glow); add(new THREE.SphereGeometry(0.16, 10, 8), m.paint, 0, dy + 0.18, rz - 0.1); B(0.06, 0.2, 0.04, 0.16, dy + 0.02, rz - 0.04, m.tail); }
  else if (parts.rear === 'turbine') { const sh = add(new THREE.CylinderGeometry(0.44, 0.44, 0.4, 18, 1, true), m.carbon, 0, dy + 0.34, rz + 0.06, Math.PI / 2); sh.material = m.carbon.clone(); sh.material.side = THREE.DoubleSide; const fan = new THREE.Group(); fan.position.set(0, dy + 0.34, rz + 0.02); body.add(fan); for (let q = 0; q < 6; q++) add(new THREE.BoxGeometry(0.78, 0.12, 0.03), m.chrome, 0, 0, 0, 0.5, 0, q * Math.PI / 6, fan); add(new THREE.SphereGeometry(0.1, 8, 6), m.glow, 0, 0, -0.04, 0, 0, 0, fan); spin3.push({ o: fan, axis: 'z', rate: 22 }); add(new THREE.TorusGeometry(0.45, 0.03, 6, 22), m.glow, 0, dy + 0.34, rz - 0.14); B(0.12, 0.3, 0.2, 0, dy + 0.02, rz + 0.1, m.carbon); exhaust.push([0, dy + 0.34, rz - 0.2]); }
  else if (parts.rear === 'comettail') for (let q = -2; q <= 2; q++) B(0.1, 0.03, 1.0 - Math.abs(q) * 0.14, q * 0.2, dy + 0.22 + Math.abs(q) * 0.03, rz - 0.36 + Math.abs(q) * 0.06, q % 2 ? m.gold : m.glow, 0.2, -q * 0.22);
  if (parts.top === 'roofrack') { for (const z of [0.3, -0.3]) B(0.9, 0.04, 0.04, 0, dy + 0.14, tz + z, m.chrome); for (const s of [1, -1]) for (const z of [0.3, -0.3]) B(0.04, 0.14, 0.04, s * 0.42, dy + 0.07, tz + z, m.chrome); B(0.4, 0.26, 0.42, 0.2, dy + 0.29, tz, m.carbon); B(0.3, 0.2, 0.34, -0.24, dy + 0.26, tz + 0.04, m.gold); B(0.42, 0.04, 0.1, 0.2, dy + 0.43, tz, m.glow); }
  else if (parts.top === 'scoop') { B(0.5, 0.26, 0.6, 0, dy + 0.13, tz, m.paint); B(0.42, 0.18, 0.04, 0, dy + 0.14, tz + 0.31, m.carbon); B(0.5, 0.03, 0.04, 0, dy + 0.27, tz + 0.3, m.glow); }
  else if (parts.top === 'dish') { C(0.03, 0.03, 0.3, 0, dy + 0.15, tz, m.chrome); const dg = new THREE.Group(); dg.position.set(0, dy + 0.34, tz); body.add(dg); add(new THREE.SphereGeometry(0.3, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), m.chrome, 0, 0.3, 0.12, Math.PI - 0.6, 0, 0, dg); add(new THREE.SphereGeometry(0.05, 6, 5), m.glow, 0, 0.2, 0.2, 0, 0, 0, dg); spin3.push({ o: dg, axis: 'y', rate: 1.5 }); }
  else if (parts.top === 'snorkel') { C(0.07, 0.07, 0.9, 0.3, dy + 0.3, tz, m.carbon); B(0.2, 0.16, 0.24, 0.3, dy + 0.8, tz + 0.06, m.chrome); add(new THREE.TorusGeometry(0.08, 0.02, 5, 12), m.glow, 0.3, dy + 0.5, tz, Math.PI / 2); B(0.14, 0.1, 0.02, 0.3, dy + 0.8, tz + 0.19, m.carbon); }
  else if (parts.top === 'orbitals') { const og = new THREE.Group(); og.position.set(0, dy + 0.42, tz); body.add(og); add(new THREE.TorusGeometry(0.5, 0.012, 5, 28), m.chrome, 0, 0, 0, Math.PI / 2, 0, 0, og); for (let q = 0; q < 3; q++) { const a = q * TAU / 3; add(new THREE.SphereGeometry(0.09, 10, 8), m.glow, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0, 0, 0, og); } C(0.02, 0.02, 0.42, 0, dy + 0.21, tz, m.chrome); spin3.push({ o: og, axis: 'y', rate: 2.6 }); }

  // Flames at each exhaust, lit by throttle and boost.
  for (const e of exhaust) { const f = add(new THREE.ConeGeometry(0.13, 1, 8), m.flame, e[0], e[1], e[2] - 0.5, -Math.PI / 2); f.userData.z = e[2]; f.visible = false; flames.push(f); }
  // Under every car: a soft shadow, its neon underglow and the pool its headlights throw.
  const bb = new THREE.Box3().setFromObject(body), bw = clamp(bb.max.x - bb.min.x, 1.6, 4.5), bd = clamp(bb.max.z - bb.min.z, 2.4, 7); // the car's own footprint
  const shMat = new THREE.MeshBasicMaterial({ map: softRect(), color: 0x000000, transparent: true, opacity: tune.kart_shadow, depthWrite: false });
  const shadow = add(new THREE.PlaneGeometry(bw * 1.12, bd * 1.08), shMat, (bb.min.x + bb.max.x) / 2, 0.03, (bb.min.z + bb.max.z) / 2, -Math.PI / 2, 0, 0, tilt);
  const dotMat = new THREE.MeshBasicMaterial({ map: softDot(), color: 0x000000, transparent: true, opacity: tune.kart_shadow * 0.7, depthWrite: false }), dotG = new THREE.PlaneGeometry(0.75, 1.1);
  const spots = wheels.map(w => w.pivot.position).filter(wp => wp.y < 1.3); // darker where each tyre meets the road, all four in one mesh
  if (spots.length) { const P = [], U = [], I = []; spots.forEach((wp, q) => { for (const [a, b] of [[-0.375, -0.55], [0.375, -0.55], [0.375, 0.55], [-0.375, 0.55]]) { P.push(wp.x + a, 0.034, wp.z + b); U.push(a > 0 ? 1 : 0, b > 0 ? 0 : 1); } I.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4, q * 4 + 3, q * 4 + 2); });
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); sg.setIndex(I); const d = new THREE.Mesh(sg, dotMat); d.renderOrder = 1; tilt.add(d); dotG.dispose(); }
  const glowMat = new THREE.MeshBasicMaterial({ map: softDot(), color: accentHex, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const under = add(new THREE.PlaneGeometry(3.6, 5.4), glowMat, 0, 0.05, 0, -Math.PI / 2, 0, 0, tilt); under.renderOrder = 2; shadow.renderOrder = 1;
  const beam = add(new THREE.PlaneGeometry(4.2, 7.5), new THREE.MeshBasicMaterial({ map: softDot(), color: 0xdfe8ff, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0.06, fz + 3.4, -Math.PI / 2, 0, 0, tilt); beam.renderOrder = 2;
  // The Firewall bubble and the Hardlight shell, hidden until used.
  const shield = add(new THREE.IcosahedronGeometry(2.4, 1), new THREE.MeshBasicMaterial({ color: 0x6ba8ff, wireframe: true, transparent: true, opacity: 0.55, toneMapped: false }), 0, 0.8, 0, 0, 0, 0, tilt); shield.visible = false;
  const aura = add(new THREE.SphereGeometry(2.3, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0.7, 0, 0, 0, 0, tilt); aura.visible = false; aura.scale.set(0.85, 0.6, 1.25);
  bakeStatic(body, new Set([...flames, ...spin3.map(q => q.o), driver, steerWheel].filter(Boolean))); // the parts that never move become one mesh per material
  for (const w of wheels) bakeStatic(w.spin, new Set()); // tyre, rim and disc turn together: one mesh per material each wheel
  bakeStatic(driver, new Set([steerWheel].filter(Boolean))); // the driver leans as one
  // The livery reads each point's place in the car, so every painted part is moved into the car's own frame.
  for (const o of body.children) if (o.isMesh && o.material === m.paint && !(o.geometry.userData && o.geometry.userData.shared)) { o.updateMatrix(); if (!o.matrix.equals(new THREE.Matrix4())) { o.geometry.applyMatrix4(o.matrix); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); } }
  const pbb = new THREE.Box3(); body.children.forEach(o => { if (o.isMesh && o.material === m.paint) { o.geometry.computeBoundingBox(); pbb.union(o.geometry.boundingBox); } });
  if (!pbb.isEmpty()) applyLivery(m.paint, id, accentHex, pbb);
  const lb = pbb.isEmpty() ? bb : pbb, hgt = lb.max.y - lb.min.y, tailPts = [[lb.max.x * 0.62, lb.min.y + hgt * 0.42, lb.min.z + 0.05], [lb.min.x * 0.62, lb.min.y + hgt * 0.42, lb.min.z + 0.05]]; // where the light trails start
  const L0 = kartLivery(id), plateTex = canvasTex(128, 32, g => { g.clearRect(0, 0, 128, 32); g.strokeStyle = '#7ff4ff'; g.lineWidth = 2; g.strokeRect(2, 2, 124, 28); g.fillStyle = '#9ff8ff'; g.font = '800 20px ' + UI_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('OC-' + L0.number + '-' + L0.maker.slice(0, 2), 64, 17); }, { clamp: true });
  const plate = add(new THREE.PlaneGeometry(0.62, 0.155), new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), (lb.min.x + lb.max.x) / 2, lb.min.y + hgt * 0.3, lb.min.z - 0.05, 0, Math.PI, 0); // a holographic plate
  plate.userData.tex = plateTex;
  return {
    group, tilt, body, driver, steer: steerWheel, wheels, spin3, flames, hover, exhaust, mats: m, glowMat, shield, aura, beam, rearZ: rz, tailPts, plate,
    dispose() { group.traverse(o => { if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose(); (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(q => q.dispose && q.dispose()); }); },
  };
}

// The things that patrol the tracks. Each look is its own outline.
function makeHazard(look, accentHex) {
  const g = new THREE.Group(), spin = [];
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1e28, metalness: 0.7, roughness: 0.4 }), warn = new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: false }), hot = new THREE.MeshBasicMaterial({ color: accentHex || 0xff3b5c, toneMapped: false });
  const add = (geo, mat, x, y, z, rx, ry, rz, parent) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); (parent || g).add(o); return o; };
  if (look === 'drone') { // a delivery drone: a box slung under four rotors
    add(new THREE.BoxGeometry(1.5, 0.9, 1.5), dark, 0, 1.5, 0); add(new THREE.BoxGeometry(1.1, 0.7, 1.1), new THREE.MeshStandardMaterial({ color: 0xc9772a, roughness: 0.7 }), 0, 0.75, 0);
    for (const q of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { add(new THREE.BoxGeometry(1.0, 0.08, 0.1), dark, q[0] * 0.9, 2.0, q[1] * 0.9, 0, q[0] * q[1] * 0.78); spin.push(add(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 12), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.45, toneMapped: false }), q[0] * 1.25, 2.1, q[1] * 1.25)); }
    add(new THREE.BoxGeometry(1.52, 0.1, 1.52), warn, 0, 1.5, 0); add(new THREE.SphereGeometry(0.16, 8, 6), hot, 0, 1.5, 0.78);
  } else if (look === 'crate') { // a cargo sled: a striped container on a low skid
    add(new THREE.BoxGeometry(2.6, 2.2, 2.6), new THREE.MeshStandardMaterial({ color: 0x2a5fb3, metalness: 0.5, roughness: 0.6 }), 0, 1.4, 0);
    add(new THREE.BoxGeometry(2.9, 0.28, 2.9), dark, 0, 0.18, 0);
    for (const y of [0.7, 1.4, 2.1]) add(new THREE.BoxGeometry(2.64, 0.12, 2.64), warn, 0, y, 0);
    add(new THREE.BoxGeometry(0.3, 0.3, 0.3), hot, 1.2, 2.66, 1.2); add(new THREE.BoxGeometry(0.3, 0.3, 0.3), hot, -1.2, 2.66, -1.2);
  } else if (look === 'orb') { // a pulse orb: a core inside two turning rings
    add(new THREE.IcosahedronGeometry(0.8, 1), hot, 0, 1.5, 0);
    spin.push(add(new THREE.TorusGeometry(1.35, 0.09, 6, 28), warn, 0, 1.5, 0, Math.PI / 2)); spin.push(add(new THREE.TorusGeometry(1.6, 0.07, 6, 28), dark, 0, 1.5, 0, 0.4, 0, 0.6));
    add(new THREE.CylinderGeometry(0.1, 0.5, 0.7, 8), dark, 0, 0.35, 0);
  } else if (look === 'barrel') { // a drum on its side, rolling
    const b = add(new THREE.CylinderGeometry(1.15, 1.15, 2.6, 16), new THREE.MeshStandardMaterial({ color: 0x5a6b1e, metalness: 0.6, roughness: 0.5 }), 0, 1.15, 0, Math.PI / 2); spin.push(b);
    for (const y of [-0.8, 0, 0.8]) add(new THREE.CylinderGeometry(1.19, 1.19, 0.16, 16), y ? warn : hot, 0, y, 0, 0, 0, 0, b);
    add(new THREE.BoxGeometry(0.5, 0.5, 0.06), hot, 0.6, 0, 0, 0, 0, 0, b);
  } else if (look === 'sentry') { // a patrol sentry: a spike with a red eye and two blades
    add(new THREE.ConeGeometry(1.0, 2.8, 4), new THREE.MeshStandardMaterial({ color: 0xe9eef5, metalness: 0.9, roughness: 0.15 }), 0, 1.6, 0, 0, Math.PI / 4);
    add(new THREE.SphereGeometry(0.3, 10, 8), hot, 0, 1.5, 0.52); add(new THREE.BoxGeometry(2.6, 0.08, 0.5), hot, 0, 0.9, 0); spin.push(add(new THREE.BoxGeometry(3.2, 0.06, 0.24), dark, 0, 2.5, 0));
    add(new THREE.CylinderGeometry(0.9, 1.1, 0.24, 8), dark, 0, 0.14, 0);
  } else if (look === 'raptor' && modelGeo('dino:raptor_body')) { // sculpted in Blender: the body, and two legs that swing from the hips
    const hideM = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.72, metalness: 0.05, emissive: 0x141810 }), mf = n => n === 'eye' ? hot : hideM;
    g.add(modelMesh('dino:raptor_body', false, mf));
    for (const nm of ['raptor_legR', 'raptor_legL']) { const geo = modelGeo('dino:' + nm), pv = geo.userData.meta.pivot, hip = new THREE.Group(); hip.position.set(pv[0], pv[1], pv[2]); hip.add(new THREE.Mesh(geo, geo.userData.mats.map(mf))); g.add(hip); spin.push(hip); }
  } else if (look === 'raptor') { // a pack hunter mid-stride: level back, long stiff tail, head low and forward
    const hide = new THREE.MeshStandardMaterial({ color: 0x3f5a34, roughness: 0.75, metalness: 0.1, flatShading: true }), belly = new THREE.MeshStandardMaterial({ color: 0xb9a96a, roughness: 0.8, flatShading: true });
    const bd = add(new THREE.IcosahedronGeometry(1, 1), hide, 0, 1.75, 0); bd.scale.set(0.5, 0.58, 1.15);
    const bl = add(new THREE.IcosahedronGeometry(1, 0), belly, 0, 1.58, 0.1); bl.scale.set(0.4, 0.42, 0.95);
    add(new THREE.CylinderGeometry(0.2, 0.3, 1.0, 6), hide, 0, 2.2, 1.15, 0.95);                       // neck
    add(new THREE.BoxGeometry(0.42, 0.44, 0.95), hide, 0, 2.62, 1.86, 0.12); add(new THREE.BoxGeometry(0.36, 0.14, 0.8), belly, 0, 2.36, 1.92, 0.3); // skull and jaw
    add(new THREE.SphereGeometry(0.07, 6, 5), hot, 0.2, 2.72, 1.78); add(new THREE.SphereGeometry(0.07, 6, 5), hot, -0.2, 2.72, 1.78);
    add(new THREE.ConeGeometry(0.34, 2.9, 6), hide, 0, 1.9, -2.3, -Math.PI / 2 - 0.08);                // tail
    for (let q = 0; q < 5; q++) add(new THREE.ConeGeometry(0.09, 0.34, 4), hot, 0, 2.36 - q * 0.02, 0.6 - q * 0.42, -0.5); // a ridge of quills in the track's colour
    for (const sd of [-1, 1]) { // each leg swings from the hip
      const hip = new THREE.Group(); hip.position.set(sd * 0.38, 1.6, -0.15); g.add(hip); spin.push(hip);
      add(new THREE.CylinderGeometry(0.24, 0.15, 0.95, 6), hide, 0, -0.42, 0.14, 0.35, 0, 0, hip); add(new THREE.CylinderGeometry(0.12, 0.09, 0.95, 6), hide, 0, -1.08, 0.05, -0.5, 0, 0, hip);
      add(new THREE.BoxGeometry(0.3, 0.12, 0.6), hide, 0, -1.52, 0.1, 0, 0, 0, hip); add(new THREE.ConeGeometry(0.07, 0.34, 4), belly, sd * -0.08, -1.36, 0.36, 0.9, 0, 0, hip);
      add(new THREE.CylinderGeometry(0.07, 0.05, 0.55, 5), hide, sd * 0.36, 1.78, 0.85, 1.0);          // small forearm
    }
  } else if (look === 'boulder') { // a mossy boulder, rolling
    const b = add(new THREE.IcosahedronGeometry(1.35, 1), new THREE.MeshStandardMaterial({ color: 0x6d6a5e, roughness: 0.95, metalness: 0.05, flatShading: true }), 0, 1.35, 0); spin.push(b);
    const moss = new THREE.MeshStandardMaterial({ color: 0x3f6a2c, roughness: 1, flatShading: true });
    for (const q of [[0.7, 0.9, 0.3], [-0.8, -0.5, 0.7], [0.1, -1.0, -0.8], [-0.3, 0.8, -1.0], [1.0, -0.2, -0.7]]) { const mm = add(new THREE.IcosahedronGeometry(0.5, 0), moss, q[0], q[1], q[2], 0, 0, 0, b); mm.scale.set(1, 0.5, 1); mm.lookAt(0, 0, 0); }
    add(new THREE.TorusGeometry(1.38, 0.05, 5, 20), hot, 0, 0, 0, 0, Math.PI / 2, 0, b);                 // one glowing vein, so it reads at speed
  } else if (look === 'rock') { // a standing stone with a glowing crack: it does not move
    const st = new THREE.MeshStandardMaterial({ color: 0x5e5b52, roughness: 0.95, flatShading: true });
    const a = add(new THREE.IcosahedronGeometry(1, 0), st, 0, 0.8, 0, 0.2, 0.4, 0.1); a.scale.set(0.95, 1.25, 0.85);
    const c = add(new THREE.IcosahedronGeometry(0.6, 0), st, 0.7, 0.35, 0.3, 0.5, 1.2, 0); c.scale.set(1, 0.8, 1);
    add(new THREE.IcosahedronGeometry(0.45, 0), new THREE.MeshStandardMaterial({ color: 0x3f6a2c, roughness: 1, flatShading: true }), -0.25, 1.75, 0.05).scale.set(1.2, 0.4, 1.1);
    add(new THREE.BoxGeometry(0.07, 1.5, 0.05), hot, 0.18, 0.95, 0.83, 0, 0, 0.25); add(new THREE.BoxGeometry(0.06, 0.7, 0.05), hot, -0.12, 0.6, 0.86, 0, 0, -0.5);
    add(new THREE.SphereGeometry(0.2, 8, 6), warn, 0, 2.15, 0);
  } else { // bollard: a squat post with a ring and a cap light
    add(new THREE.CylinderGeometry(0.7, 0.85, 1.5, 12), dark, 0, 0.75, 0); add(new THREE.CylinderGeometry(0.88, 0.88, 0.16, 12), warn, 0, 0.9, 0);
    add(new THREE.CylinderGeometry(0.88, 0.88, 0.1, 12), warn, 0, 0.4, 0); add(new THREE.SphereGeometry(0.34, 10, 8), hot, 0, 1.6, 0);
  }
  g.userData.spin = spin;
  return g;
}

// Items and pickups in the world.
function makeItemMesh(kind) {
  const g = new THREE.Group();
  const basic = (hex, o) => new THREE.MeshBasicMaterial(Object.assign({ color: hex, toneMapped: false }, o || {}));
  const add = (geo, mat, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, mat); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); g.add(o); return o; };
  if (kind === 'cube') {
    add(new THREE.BoxGeometry(1.5, 1.5, 1.5), basic(0xffb020, { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.5, 1.5, 1.5)), new THREE.LineBasicMaterial({ color: 0xffe08a, toneMapped: false })));
    add(new THREE.OctahedronGeometry(0.42), basic(0x19e3ff));
  } else if (kind === 'seeker') {
    add(new THREE.ConeGeometry(0.3, 1.2, 8), basic(0xff3b5c), 0, 0, 0.2, Math.PI / 2); add(new THREE.BoxGeometry(1.3, 0.05, 0.4), basic(0xffffff), 0, 0, -0.3); add(new THREE.BoxGeometry(0.05, 0.6, 0.4), basic(0xffffff), 0, 0.1, -0.3);
    add(new THREE.SphereGeometry(0.22, 8, 6), basic(0xffd06b), 0, 0, -0.55);
  } else if (kind === 'slug') {
    const s = add(new THREE.SphereGeometry(0.32, 10, 8), basic(0x7dff5a)); s.scale.set(1, 1, 3.2); add(new THREE.SphereGeometry(0.2, 8, 6), basic(0xffffff), 0, 0, 0.5);
  } else if (kind === 'mine') {
    add(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x20222c, metalness: 0.8, roughness: 0.3 }), 0, 0.6, 0);
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) { const c = add(new THREE.ConeGeometry(0.12, 0.5, 6), basic(0xff2bd6), d[0] * 0.7, 0.6 + d[1] * 0.7, d[2] * 0.7); c.rotation.set(d[2] * Math.PI / 2, 0, -d[0] * Math.PI / 2); }
    g.userData.blink = add(new THREE.SphereGeometry(0.2, 8, 6), basic(0xff2bd6), 0, 0.6, 0);
  } else if (kind === 'slick') {
    add(new THREE.CircleGeometry(1, 28), basic(0x19e3ff, { map: softDot(), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.06, 0, -Math.PI / 2);
    add(new THREE.RingGeometry(0.82, 0.95, 28), basic(0x9ff4ff, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }), 0, 0.07, 0, -Math.PI / 2);
  } else if (kind === 'lance') {
    g.userData.ring = add(new THREE.RingGeometry(0.8, 1, 32), basic(0xff7a1f, { transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }), 0, 0.08, 0, -Math.PI / 2);
    g.userData.beam = add(new THREE.CylinderGeometry(1, 1, 400, 12, 1, true), basic(0xffc27a, { transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 200, 0); g.userData.beam.visible = false;
  } else if (kind === 'grapple') { // a tether: stretched from the car to the one it hooked
    const mat = basic(0xffd24a); const c = add(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), mat, 0, 0, 0.5, Math.PI / 2); c.userData = {}; add(new THREE.ConeGeometry(0.22, 0.4, 6), mat, 0, 0, 1, Math.PI / 2);
  } else if (kind === 'smoke') { // a cloud of grey puffs
    const mat = basic(0x8a94a8, { transparent: true, opacity: 0.55, depthWrite: false }); g.userData.mat = mat;
    for (let q = 0; q < 9; q++) { const a = q * 2.4, r = q ? 2.2 + (q % 3) * 1.6 : 0; const p = add(new THREE.SphereGeometry(2.4 + (q % 4) * 0.5, 12, 8), mat, Math.cos(a) * r, 1 + (q % 3) * 0.8, Math.sin(a) * r); p.renderOrder = 3; }
  } else if (kind === 'decoy') { // an item box, almost: the gem inside is red, not cyan
    add(new THREE.BoxGeometry(1.5, 1.5, 1.5), basic(0xffb020, { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.5, 1.5, 1.5)), new THREE.LineBasicMaterial({ color: 0xffc070, toneMapped: false })));
    add(new THREE.OctahedronGeometry(0.42), basic(0xff3b3b));
  } else if (kind === 'chain') { g.userData.mat = new THREE.LineBasicMaterial({ color: 0x5affef, transparent: true, toneMapped: false }); // the bolts are drawn when the strike is known
  } else if (kind === 'emp') {
    add(new THREE.SphereGeometry(1, 20, 12), basic(0xc9a6ff, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    add(new THREE.TorusGeometry(1, 0.03, 6, 40), basic(0xffffff), 0, 0.2, 0, Math.PI / 2);
  }
  g.userData.dispose = () => g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map !== _dotTex && o.material.dispose) o.material.dispose(); });
  return g;
}
