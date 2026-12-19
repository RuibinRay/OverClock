// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// The race: kart handling, drifting and the battery, rivals, items, pickups, hazards, laps,
// places and the chase camera. It all runs on the fixed step; drawing lives in gfx.js.
'use strict';

let R = null; // the race being run, or the demo race behind the menus
const INTRO_TIME = 1.6, COUNT_TIME = 3, DONE_TIME = 3.2;
const KART_RADIUS = 0.95;

function dAhead(T, from, to) { let d = (to - from) % T.L; if (d < 0) d += T.L; return d > T.L / 2 ? d - T.L : d; } // metres from one lap distance on to another

function kartStats(def, classIdx, up, mods) {
  const cls = CLASSES[classIdx], cm = cls.speedKey ? tune[cls.speedKey] : 1, m = mods || BASE_MODS;
  const w = def.weight / 2 + m.weight + m.load * 0.15, wn = clamp((w - 2.75) / 2.25, -1, 1); // weight against the middle of the roster: heavy is slower to pick up and turn, but carries speed
  return { wn,
    // Stats run 1 to 10: speed 10 is 13% over the old ceiling, so a legendary is the fastest thing on the road.
    vmax: tune.top_speed * cm * (tune.stat_speed_base + tune.stat_speed_per * def.speed) * (1 + tune.upgrade_speed * up.engine) * m.speed,
    acc: tune.accel * (tune.stat_accel_base + 0.05 * def.accel) * (1 + tune.upgrade_accel * up.thrust) * (0.8 + 0.2 * cm) * m.accel * Math.max(0.5, 1 - tune.part_weight_drag * m.load) * (1 - tune.weight_accel * wn),
    turn: (0.9 + 0.02 * def.handling) * (1 + tune.upgrade_grip * up.grip) * m.turn * (1 - tune.weight_turn * wn),
    offroad: m.offroad ? 1 : Math.min(0.95, tune.offroad_mult + 0.04 * up.grip),
    weight: def.weight / 2 + m.weight + m.load * 0.15, cell: (1 + tune.upgrade_cell * up.cell) * m.cell, // shove mass keeps its old 1-5 range
  };
}

// Who is on the grid. A racer: { rid, kartId, heroId, name, isPlayer, look, parts, boss }.
// Bots take other drivers' helmets and names, cars up to the class's rarity, and a few parts.
function makeField(cfg) {
  const demo = cfg.mode === 'demo', duel = cfg.mode === 'duel' ? DUELS[cfg.duel] : null;
  const me = demo ? null : { rid: 'you', kartId: cfg.kartId, heroId: cfg.heroId, name: 'YOU', isPlayer: true, look: (defOf('hero', cfg.heroId) || HEROES[0]).look, parts: Object.assign({}, equipOf(cfg.kartId)) };
  const p2 = cfg.p2 && !demo ? { rid: 'p2', kartId: cfg.p2.kartId, heroId: cfg.p2.heroId, name: 'PLAYER 2', isPlayer: true, p2: true, look: (defOf('hero', cfg.p2.heroId) || HEROES[0]).look, parts: Object.assign({}, equipOf(cfg.p2.kartId)) } : null; // split screen
  if (p2) me.name = 'PLAYER 1';
  const ev = cfg.career ? CAREER[cfg.career.ti].events[cfg.career.ei] : null, rivals = ev && ev.type !== 'ta' ? (ev.rivals || []).map(id => RIVALS[id]) : []; // career rivals start at the front
  const rivalRacers = rivals.map(rv => ({ rid: 'rival:' + rv.id, kartId: rv.car, heroId: rv.heroId, name: rv.name, isPlayer: false, look: (HEROES.find(h => h.id === rv.heroId) || HEROES[0]).look, parts: Object.assign({}, rv.parts), rival: rv, boss: rv.boss ? { skill: tune.career_boss_skill, name: rv.name } : null }));
  if (cfg.mode === 'tt') return [me];
  if (duel) return [{ rid: 'boss', kartId: duel.car, heroId: null, name: duel.name, isPlayer: false, look: duel.look, parts: { front: 'spikeram', rear: 'afterburner', top: 'crown' }, boss: duel }, me];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const maxRank = cfg.cls === 0 ? 1 : cfg.cls === 1 ? 2 : 3, n = demo ? 8 : (p2 ? 6 : 7) - rivalRacers.length, bots = [];
  const cars = shuffle(KARTS.filter(k => RAR[k.rarity].rank <= (demo ? 4 : maxRank) && (demo || (k.id !== cfg.kartId && (!p2 || k.id !== p2.kartId) && !rivals.some(rv => rv.car === k.id))))), heroes = shuffle(HEROES.filter(h => demo || (h.id !== cfg.heroId && (!p2 || h.id !== p2.heroId) && !(cfg.career && Object.values(RIVALS).some(rv => rv.heroId === h.id)))));
  for (let i = 0; i < n; i++) {
    const car = cars[i % cars.length], hero = heroes[i], parts = {};
    for (const sl of SLOTS) if (rng() < 0.3 + cfg.cls * 0.12) { const o = PARTS.filter(p => p.slot === sl && RAR[p.rarity].rank <= maxRank + 1); parts[sl] = o[Math.floor(rng() * o.length)].id; }
    bots.push({ rid: 'bot:' + hero.id, kartId: car.id, heroId: hero.id, name: 'BOT ' + hero.name, isPlayer: false, look: hero.look, parts });
  }
  return demo ? bots : rivalRacers.concat(bots, p2 ? [me, p2] : [me]);
}

// cfg: { mode: 'gp' | 'quick' | 'tt' | 'duel' | 'demo', track, cls, kartId, heroId, paint, field: [racers, pole first], duel }
function newRace(cfg) {
  if (R) endRace();
  reset();
  const wx = resolveWeather(cfg), T = GFX.loadTrack(cfg.track, wx), demo = cfg.mode === 'demo', tt = cfg.mode === 'tt', duel = cfg.mode === 'duel' ? DUELS[cfg.duel] : null;
  R = {
    cfg, T, def: T.def, demo, tt, duel, t: 0, clock: 0, phase: demo ? 'race' : 'intro', phaseT: 0, laps: demo ? 999 : T.def.mega ? 1 : tune.laps, sections: T.def.mega && !demo ? (T.def.sections || 3) : 0, // a mega map is one long lap, counted in sections
    weather: wx, wx: WEATHERS[wx] || WEATHERS.auto, gustT: 0, gustOn: 0, gustDir: 1,
    karts: [], ents: [], entId: 0, finished: [], msgs: [], flash: 0, player: null, focus: null, results: null, player2: null, split: false, waitT: 0,
    cubes: T.cubes.map(c => { const p = trackAt(T, c.d, c.lat); return { x: p.x, y: p.y + 1.25, z: p.z, t: 0 }; }),
    chips: T.chips.map(c => { const p = trackAt(T, c.d, c.lat); return { x: p.x, y: p.y + 0.85 + (c.up || 0), z: p.z, t: 0 }; }),
    hz: T.hazards.filter(h => h.type !== 'strip').map((h, i) => ({ type: h.type, d: h.d, amp: h.amp || 0, period: h.period || 1, phase: i * 1.9, look: h.look || 'bollard', mid: h.mid || 0, lat: h.lat || 0, latNow: h.lat || 0, x: 0, y: 0, z: 0 })),
    strips: T.hazards.filter(h => h.type === 'strip'),
    cam: { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: tune.fov, px: 0, py: 0, pz: 0, plx: 0, ply: 0, plz: 0, pfov: tune.fov, ch: 0, shake: 0, init: false },
    cam2: { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: tune.fov, px: 0, py: 0, pz: 0, plx: 0, ply: 0, plz: 0, pfov: tune.fov, ch: 0, shake: 0, init: false }, // player 2's view
    ghost: null, ghostRec: [], newBest: false, zapT: 0, tips: (!demo && SAVE.races < 2) ? { drift: false, item: false, boost: false } : null,
  };
  const field = cfg.field ? cfg.field.slice() : makeField(cfg);
  field.forEach((r, slot) => {
    const def = defOf('kart', r.kartId), isPlayer = !!r.isPlayer, mods = isPlayer ? playerMods(r.kartId, r.heroId) : BASE_MODS;
    const up = isPlayer ? SAVE.up : { engine: cfg.cls, thrust: cfg.cls, grip: cfg.cls, cell: cfg.cls };
    const paintHex = isPlayer && !r.p2 && PAINTS[cfg.paint] && PAINTS[cfg.paint].hex != null ? PAINTS[cfg.paint].hex : def.paint;
    const d = T.L - 9 - slot * 5.2, lat = (slot % 2 ? 1 : -1) * 3.3, p = trackAt(T, d, lat);
    const k = {
      idx: R.karts.length, racer: r, def, isPlayer, bot: !isPlayer, boss: r.boss || null, name: r.name, mods, stats: kartStats(def, cfg.cls, up, mods), up, mesh: makeKart(def.id, paintHex, def.accent, { look: r.look, parts: r.parts }),
      x: p.x, y: p.y, z: p.z, h: p.th, v: 0, px: p.x, py: p.y, pz: p.z, ph: p.th, seg: p.i, dist: wrapDist(T, d), lat, lap: 0, prog: d - T.L, place: slot + 1,
      air: 0, vy: 0, flying: false, onRamp: false, trick: false, sec: 1, t0: 0, fallT: 0,
      steer: 0, sv: 0, drift: 0, charge: 0, tier: 0, hopT: 0, slip: 0, slideV: 0, slideDir: 0, boostT: 0, burning: false, battery: tune.battery_start, boostHeld: false, accVis: 0, braking: false, thr: 0, skid: [null, null],
      item: null, itemN: 0, roulT: 0, holdT: 0, spinT: 0, spinA: 0, slickT: 0, slickDir: 0, invT: 0, shieldT: 0, hardT: 0, slowT: 0, stallT: 0, stunCd: 0,
      heat: 0, ocOn: false, hotT: 0, redOn: false, ab: tune.ab_start, abReady: false, phaseT: 0, bulT: 0,
      slipT: 0, slipOn: false, offroad: false, wrongT: 0, stuckT: 0, padCd: 0, bumpCd: 0, nearCd: 0, resetCd: 0, revT: 0, rev: 0, wheelA: 0,
      finished: false, finishTime: 0, lapStart: 0, lapTimes: [], credits: 0, aiMul: 1, hits: 0,
      ai: { lane: ((slot * 5) % 7) / 3 - 1, laneNow: lat, burn: false, inp: { steer: 0, accel: 0, brake: 0, drift: false, boost: false, item: false, reset: false, corner: false, cornerSign: 0 }, startRoll: rng() },
    };
    GFX.world.add(k.mesh.group); R.karts.push(k);
    if (isPlayer) { if (r.p2) { R.player2 = k; k.p2 = true; } else R.player = k; }
  });
  R.split = !!R.player2;
  if (!demo && typeof recordStart === 'function') recordStart(); // for the replay (replay.js)
  if (tt) { R.player.item = 'nitro'; R.player.itemN = tune.tt_nitros; const g = SAVE.ghosts[R.def.id + ':' + cfg.cls]; if (g && g.length > 8) R.ghost = { data: g, mesh: GFX.makeGhost(cfg.kartId) }; }
  R.focus = R.player || R.karts[0];
  GFX.raceBuilt(R);
  rank(); camStep(0, true); syncState();
  return R;
}

function resolveWeather(cfg) { // a cup rolls each race's weather; otherwise the one chosen, or the map's own
  let w = cfg.weather || 'auto';
  // The race seed resets every race, so a cup's roll comes from the map and how many races you have run.
  if (w === 'auto' && cfg.mode === 'gp') { const r = mulberry(1 + cfg.track * 131 + (SAVE.races || 0) * 977)(); w = r < 0.45 ? 'auto' : r < 0.6 ? 'rain' : r < 0.72 ? 'storm' : r < 0.84 ? 'fog' : 'dawn'; }
  return WEATHERS[w] ? w : 'auto';
}
function endRace() {
  if (!R) return;
  R.karts.forEach(k => { GFX.world.remove(k.mesh.group); k.mesh.dispose(); });
  R.ents.forEach(e => { if (e.mesh) { GFX.world.remove(e.mesh); e.mesh.userData.dispose(); } });
  if (R.ghost) { GFX.world.remove(R.ghost.mesh.group); R.ghost.mesh.dispose(); }
  GFX.raceCleared(); R = null;
}
addEventListener('tune', () => { if (R) R.karts.forEach(k => { k.stats = kartStats(k.def, R.cfg.cls, k.up, k.mods); }); });

function say(text, color, secs) { if (R && !R.demo) { R.msgs.push({ text, color: color || '#ffffff', t: secs || 1.6, owner: R.split && R.sayK && R.sayK.isPlayer ? R.sayK : null }); if (R.msgs.length > 4) R.msgs.shift(); } } // owner: in split screen, whose half shows it

// ---- One step of the whole race ----------------------------------------------------------
function raceStep(dt) {
  const T = R.T; R.phaseT += dt; R.clock += dt;
  if (R.phase === 'intro' && R.phaseT >= INTRO_TIME) { R.phase = 'count'; R.phaseT = 0; sfx('count'); }
  else if (R.phase === 'count') {
    const before = Math.floor(R.phaseT - dt), now = Math.floor(R.phaseT);
    if (now !== before && now < COUNT_TIME) sfx('count');
    if (R.phaseT >= COUNT_TIME) { R.phase = 'race'; R.phaseT = 0; sfx('go'); startLaunch(); }
  }
  const racing = R.phase === 'race' || R.phase === 'done';
  if (racing) R.t += dt;
  const leaderProg = R.player ? Math.max(R.player.prog, R.player2 ? R.player2.prog : -1e9) : 0; // rivals chase whichever human leads
  for (const k of R.karts) {
    k.px = k.x; k.py = k.y; k.pz = k.z; k.ph = k.h;
    const inp = (k.isPlayer && !k.bot) ? playerInput(k, dt) : aiInput(k, dt);
    if (!racing) { k.revT = inp.accel > 0.5 ? k.revT + dt : 0; k.rev = inp.accel; continue; }
    if (k.bot) { // rivals: a skill by starting slot, and a little catch-up against the player
      const cls = CLASSES[R.cfg.cls]; let m = k.boss ? k.boss.skill : tune[cls.skillKey] - tune.ai_skill_spread * (k.idx % 8) + tune.ai_cup_bonus * Math.max(0, CUPS.findIndex(c => c.tracks.includes(R.cfg.track))); // later cups: faster rivals
      if (k.racer.rival && !k.boss) m = tune[cls.skillKey] + tune.career_rival_edge; // a career rival: a cut above the field
      if (R.player && !k.isPlayer) { const gap = clamp((leaderProg - k.prog) / tune.ai_rubber_dist, -1, 1); m *= 1 + tune.ai_rubber * (k.boss ? tune.nightmare_rubber : 1) * (gap > 0 ? gap : gap * 0.5); }
      if (k.isPlayer || k.finished) m = 0.8;
      k.aiMul = m;
    }
    R.sayK = k; kartStep(k, inp, dt); R.sayK = null;
  }
  if (racing && R.wx.gusts) { // storm: a crosswind now and then, the same for everyone
    if (R.gustOn > 0) { R.gustOn -= dt; for (const k of R.karts) { if (k.fallT > 0 || k.flying) continue; const s0 = T.pts[k.seg]; k.x += s0.rx * R.gustDir * tune.gust_strength * dt; k.z += s0.rz * R.gustDir * tune.gust_strength * dt; } }
    else if ((R.gustT -= dt) <= 0) { R.gustT = tune.gust_gap * (0.6 + rng() * 0.8); R.gustOn = tune.gust_time; R.gustDir = rng() < 0.5 ? -1 : 1; say(R.gustDir > 0 ? 'CROSSWIND  \u25B6' : '\u25C0  CROSSWIND', '#bcd0ff', 1.2); }
  }
  if (racing) { collide(); pickups(dt); hazardStep(dt); entsStep(dt); rank(); if (R.rec && !R.results && Math.round(R.t / STEP) % 2 === 0) recordFrame(); }
  else hazardStep(0);
  for (const m of R.msgs) m.t -= dt; R.msgs = R.msgs.filter(m => m.t > 0);
  R.flash = Math.max(0, R.flash - dt * 2.2);
  if (R.split && R.phase === 'race' && (R.player.finished || R.player2.finished)) { R.waitT += dt; if (R.waitT > tune.split_wait) { R.phase = 'done'; R.phaseT = 0; sfx('finish'); } } // the other player gets a while to come home
  if (R.phase === 'done' && R.phaseT >= DONE_TIME && !R.results) finishRace();
  if (R.tt && R.player && R.phase === 'race' && Math.round(R.t / STEP) % 6 === 0) { const p = R.player; R.ghostRec.push(Math.round(p.x * 10), Math.round(p.y * 10), Math.round(p.z * 10), Math.round(p.h * 100)); }
  FX.step(dt); camStep(dt, false); syncState();
}

function startLaunch() {
  for (const k of R.karts) {
    let held = k.bot ? (k.ai.startRoll < 0.45 ? 0.3 : k.ai.startRoll > 0.93 ? 9 : 0) : k.revT;
    if (k.mods.start || k.boss) held = tune.start_boost_min; // a perk: the perfect start, every time
    if (held >= tune.start_boost_min && held <= tune.start_boost_max) { k.boostT = tune.start_boost_time; if (k.isPlayer) { say('PERFECT START', '#7dff5a'); sfx('boost'); } }
    else if (held >= tune.start_stall) { k.stallT = 0.9; if (k.isPlayer) say('FLOODED', '#ff6b85'); }
    if (k.mods.shield) k.shieldT = tune.firewall_time;
    if (k.mods.item && !R.tt) { k.place = 6; k.item = rollItem(k); k.itemN = 1; }
    k.lapStart = 0;
  }
  rank();
}

function syncState() {
  const p = R.player;
  state.t = R.clock; state.mode = R.cfg.mode; state.track = R.def.id; state.phase = R.phase; state.time = R.t;
  if (p) {
    state.place = p.place; state.lap = clamp(p.lap, 1, R.laps); state.laps = R.laps; state.speed = Math.round(p.v * 3.6); state.battery = Math.round(p.battery * 100) / 100; state.heat = Math.round(p.heat * 100) / 100; state.ab = Math.round(p.ab * 100) / 100;
    state.item = p.item || ''; state.credits = p.credits; state.finished = p.finished; state.x = Math.round(p.x * 10) / 10; state.z = Math.round(p.z * 10) / 10; state.score = p.credits;
    state.goal = !!(p.finished && p.place === 1);
  }
}

// ---- The player's hands -----------------------------------------------------------------
const PIN = { steer: 0, accel: 0, brake: 0, drift: false, boost: false, item: false, reset: false, ab: false, oc: false }, PIN2 = Object.assign({}, PIN);
function playerInput(k, dt) { // in split screen each player has their own half of the keyboard, or their own controller
  const I = k.p2 ? IN2 : R.split ? IN1 : IN, P = k.p2 ? PIN2 : PIN, rate = tune.steer_smooth * (I.analog ? 3 : 1) * dt;
  k.steer += clamp(I.steer - k.steer, -rate, rate);
  P.steer = k.steer; P.accel = I.accel; P.brake = I.brake; P.drift = I.drift; P.boost = I.boost; P.item = I.item; P.reset = I.reset; P.ab = !!I.ab; P.oc = !!I.oc;
  return P;
}

// ---- Rivals -----------------------------------------------------------------------------
function aiInput(k, dt) {
  const T = R.T, ai = k.ai, inp = ai.inp, sp = Math.max(0, k.v), look = 7 + sp * 0.42;
  const kNear = curveAhead(T, k.seg, 10 + sp * 0.9), kFar = curveAhead(T, k.seg, 30 + sp * 1.6);
  const CL = ['street', 'pro', 'apex'][R.cfg.cls] || 'street', calm = k.boss || k.racer.rival ? tune.ai_rival_calm : 1, lineK = tune['ai_line_' + CL] * (k.boss || k.racer.rival ? 1.15 : 1);
  const iL = Math.floor(wrapDist(T, k.dist + look * 0.6) / T.sp) % T.n; // where the line is taken from, a little ahead
  let lane = T.line[iL] * Math.min(1, lineK) + ai.lane * T.hw * (0.6 - 0.4 * Math.min(1, lineK)) + Math.sin(R.clock * 0.23 + k.idx * 1.7) * T.hw * 0.12 * (1.2 - Math.min(1, lineK)); // the racing line, plus each driver's own habit
  if (lineK < 0.6) lane -= Math.sign(kFar) * Math.min(1, Math.abs(kFar) * 45) * T.hw * 0.42 * (1 - lineK); // the cruder habit: just cut inside
  // A human's mistakes: now and then a driver runs wide, brakes late or twitches the wheel.
  if (ai.errT > 0) ai.errT -= dt; else if (R.phase === 'race' && rng() < tune['ai_mistakes_' + CL] * calm / 60 * dt) { ai.err = Math.abs(kNear) > 1 / 90 ? (rng() < 0.55 ? 'wide' : 'late') : 'twitch'; ai.errT = ai.err === 'wide' ? 1.3 : ai.err === 'late' ? 0.6 : 0.45; ai.errS = rng() < 0.5 ? -1 : 1; }
  if (ai.errT > 0 && ai.err === 'wide') lane += Math.sign(kNear || 1) * T.hw * 0.5;
  // Defending: a leading bot moves over to cover a car closing fast from behind, but not into the bend.
  const dfd = tune['ai_defend_' + CL] * (k.racer.rival || k.boss ? 1.25 : 1);
  if (dfd > 0 && Math.abs(kNear) < 1 / 80 && k.place <= 4) for (const o of R.karts) if (o !== k) { const da = dAhead(T, k.dist, o.dist); if (da < -3 && da > -14 && o.v > k.v + 1) { lane += clamp(o.lat - k.lat, -3, 3) * 0.35 * dfd; break; } }
  for (const o of R.karts) if (o !== k) { const da = dAhead(T, k.dist, o.dist); if (da > 0 && da < 9 && Math.abs(o.lat - k.lat) < 2.4 && Math.abs(o.y - k.y) < 3 && o.v < k.v + 2) lane += (k.lat >= o.lat ? 1 : -1) * 2.6; }
  for (const h of R.hz) { const da = dAhead(T, k.dist, h.d); if (da > 0 && da < 30 && Math.abs(h.latNow - k.lat) < 3.4) lane += (k.lat >= h.latNow ? 1 : -1) * 3.6; }
  for (const s of R.strips) { const da = dAhead(T, k.dist, s.d0); if (da > -16 && da < 30 && Math.abs(s.lat - k.lat) < s.w + 1.5) lane += (k.lat >= s.lat ? 1 : -1) * (s.w + 1.5); }
  for (const e of R.ents) if ((e.type === 'mine' || e.type === 'slick' || e.type === 'smoke' || (e.type === 'decoy' && ai.smart)) && (e.id + k.idx) % 4) { const da = dAhead(T, k.dist, e.dist); if (da > 0 && da < 24 && Math.abs(e.lat - k.lat) < 3.2) lane += (k.lat >= e.lat ? 1 : -1) * 3.4; }
  const la = T.pts[Math.floor(wrapDist(T, k.dist + look + 16) / T.sp) % T.n], here = T.pts[k.seg];
  if (la.mw > 0.6 || here.mw > 0.6) { // the road splits: commit to a side, hold the middle of that lane
    if (!ai.side) ai.side = here.mw > 0.6 && Math.abs(k.lat) > 1.5 ? Math.sign(k.lat) : (ai.lane + (ai.startRoll - 0.5) * 0.9 >= 0 ? 1 : -1);
    const m2 = Math.max(la.mw, here.mw), h2 = Math.max(la.hw, here.hw); lane = ai.side * clamp((m2 + h2) / 2 + ai.lane * 1.4, m2 + 1.9, h2 - 1.7);
  } else { ai.side = 0; lane = clamp(lane, -(T.hw - 1.6), T.hw - 1.6); }
  ai.laneNow += (lane - ai.laneNow) * Math.min(1, 2.4 * dt);
  const tp = trackAt(T, k.dist + look, ai.laneNow), diff = angDiff(Math.atan2(tp.x - k.x, tp.z - k.z), k.h);
  inp.steer = clamp(-diff * 3.2 + (ai.errT > 0 && ai.err === 'twitch' ? ai.errS * 0.55 : 0), -1, 1);
  inp.corner = Math.abs(kNear) > 1 / 75 && sp > tune.drift_min_speed; inp.cornerSign = -Math.sign(kNear);
  const vSafe = tune.drift_turn_tight * 0.92 * k.stats.turn / Math.max(Math.abs(kNear), Math.abs(kFar) * 0.8, 1e-4) * 0.9;
  inp.accel = 1; inp.brake = 0;
  if (sp > vSafe * 1.04 && !(ai.errT > 0 && (ai.err === 'late' || ai.err === 'wide'))) { inp.accel = 0; inp.brake = sp > vSafe * 1.2 ? 1 : 0.35; } // a late braker carries too much speed in
  if (Math.abs(diff) > 1.2 && sp > 12) inp.accel = 0.3;
  inp.boost = k.battery > (ai.burn ? 0.05 : 0.6) && Math.abs(kFar) < 1 / 140; ai.burn = inp.boost;
  inp.item = false; inp.reset = false;
  if (k.item && k.roulT <= 0 && R.phase === 'race') { // when to spend an item
    k.holdT -= dt; const id = k.item, smart = ai.smart != null ? ai.smart : (ai.smart = rng() < tune['ai_item_smart_' + CL] * (k.boss || k.racer.rival ? 1.3 : 1)), late = k.holdT < (smart ? -9 : -2.5); let use = false;
    if (k.holdT <= 0) {
      let ahead = 1e9, behind = 1e9, aheadLat = 9;
      for (const o of R.karts) if (o !== k) { const da = dAhead(T, k.dist, o.dist); if (da > 3 && da < ahead) { ahead = da; aheadLat = Math.abs(o.lat - k.lat); } if (da < -2 && -da < behind) behind = -da; }
      let threat = false; for (const e of R.ents) if ((e.type === 'seeker' || e.type === 'slug') && e.owner !== k) { const de = dAhead(T, k.dist, e.dist); if (de < 0 && de > -32) threat = true; } // something fired at the back of you
      if (!smart) use = true; // the simple use: as soon as the hold is up
      else if (id === 'nitro') use = (Math.abs(kFar) < 1 / 120 && (ahead < 25 || k.place > 1)) || (Math.abs(kFar) < 1 / 200) || late; // to pass, or on a long straight
      else if (id === 'firewall') use = threat || late; // a shield is kept for the missile
      else if ((id === 'mine' || id === 'slick') && Math.abs(kNear) > 1 / 60 && behind < 60) use = true; // on the apex, where the car behind must go
      else if (id === 'grapple') use = (ahead > 8 && ahead < tune.grapple_range * 0.9) || late;
      else if (id === 'smoke' || id === 'decoy') use = behind < 35 || late;
      else if (id === 'magnet') use = true;
      else if (id === 'chain') use = ahead < tune.chain_range || late;
      else if (id === 'seeker') use = ahead < 60 || late;
      else if (id === 'slug') use = (ahead < 45 && aheadLat < 3) || late;
      else if (id === 'mine' || id === 'slick') use = behind < 26 || late;
      else if (id === 'emp') use = ahead < tune.emp_radius * 0.8 || behind < tune.emp_radius * 0.8 || late;
      else if (id === 'lance') use = k.place > 1 || late;
      else use = true;
    }
    inp.item = use;
  }
  aiPower(k, inp, kFar, dt);
  return inp;
}

// ---- One kart, one step -------------------------------------------------------------------
function kartStep(k, inp, dt) {
  const T = R.T, st = k.stats;
  const v0 = k.v;
  for (const key of ['invT', 'shieldT', 'hardT', 'slowT', 'stallT', 'padCd', 'bumpCd', 'nearCd', 'resetCd', 'slickT', 'hopT', 'stunCd', 'magT', 'smokeT', 'phaseT', 'bulT']) if (k[key] > 0) k[key] = Math.max(0, k[key] - dt);
  if (k.fallT > 0) { // off the edge of a gap: drop through the air, then come back on the far side
    k.fallT -= dt; k.vy -= tune.gravity * dt; k.air += k.vy * dt; const fw = k.v * dt; k.x += Math.sin(k.h) * fw; k.z += Math.cos(k.h) * fw; k.v *= 1 - dt * 0.6;
    if (k.fallT <= 0) afterGap(k);
    return;
  }
  const out = k.spinT > 0;
  if (out) { k.spinT -= dt; k.spinA += dt * 13; if (k.spinT <= 0) { k.spinA = 0; k.invT = tune.invuln_time; } }
  let steer = out ? 0 : inp.steer; if (k.slickT > 0) steer = k.slickDir * 0.85;
  k.sv = steer;

  // Drift: hold while steering to slide; the charge sets the release boost.
  if (k.bot) {
    const want = inp.corner && !out;
    if (want && !k.drift) { k.drift = inp.cornerSign || 1; k.charge = 0; k.hopT = 0.2; }
    else if (!want && k.drift) endDrift(k, !out);
  } else {
    const want = inp.drift && !out && k.slickT <= 0;
    if (!k.drift && want && !k.flying && Math.abs(steer) > 0.25 && k.v > tune.drift_min_speed) { k.drift = Math.sign(steer); k.charge = 0; k.tier = 0; k.driftT = 0; k.hopT = 0.22; k.slideV = k.v * tune.drift_kick; k.slideDir = -k.drift; if (k.isPlayer) sfx('hop'); } // the tail steps out as the slide begins
    else if (k.drift && (!want || k.v < tune.drift_min_speed * 0.6)) endDrift(k, !out && k.v >= tune.drift_min_speed * 0.6);
  }
  const sp = Math.abs(k.v), lowf = clamp(sp / 5, 0, 1), dir = k.v < -0.5 ? -1 : 1; let rate, slipT = 0;
  if (k.drift && !k.bot) {
    const inward = steer * k.drift;
    rate = k.drift * lerp(tune.drift_turn_wide, tune.drift_turn_tight, (inward + 1) / 2) * st.turn;
    k.driftT = (k.driftT || 0) + dt; k.charge += dt * (tune.drift_charge_base + tune.drift_charge_in * Math.max(0, inward)) * (1 + tune.drift_charge_grow * k.driftT) * k.mods.charge; // a long drift charges faster as it goes
    slipT = k.drift * (tune.drift_slip + tune.drift_slip_steer * inward); // steer in for more angle, out for less
  } else if (k.bot) {
    rate = steer * (k.drift ? tune.drift_turn_tight * 0.92 : tune.turn_rate * (1 - tune.turn_speed_loss * Math.min(1.3, sp / (st.vmax || 1)) ** 2)) * st.turn * lowf * R.wx.turn;
    if (k.drift) { k.charge += dt * tune.ai_drift_charge; slipT = k.drift * tune.drift_slip; }
  } else {
    rate = steer * tune.turn_rate * st.turn * lowf * (inp.brake > 0.3 && k.v > 4 ? tune.brake_turn_bonus : 1) * (1 - tune.turn_speed_loss * Math.min(1.3, sp / (st.vmax || 1)) ** 2) * R.wx.turn; // the faster, the wider the circle (and wider still on a wet road): the tightest bends want a lift, a brake or a drift
    const edge = clamp((sp / (st.vmax || 1) - tune.grip_slide_from) / (1 - tune.grip_slide_from), 0, 1) * Math.abs(steer); // pushed past grip: the car slides a little wide and its tail comes round
    if (edge > 0 && !k.flying) { const sv = tune.grip_slide * R.wx.slide * edge * k.v; if (sv > k.slideV) { k.slideV = sv; k.slideDir = -Math.sign(steer); } slipT = Math.sign(steer) * tune.grip_slide_yaw * edge; }
    const fast = clamp((sp / (st.vmax || 1) - 0.75) / 0.25, 0, 1); if (fast > 0 && !k.flying) k.v -= tune.steer_scrub * Math.abs(steer) * fast * k.v * dt; // near top speed, full lock scrubs speed: a drift is the quick way round
  }
  if (k.drift) {
    const tier = k.charge >= tune.drift_tier3 ? 3 : k.charge >= tune.drift_tier2 ? 2 : k.charge >= tune.drift_tier1 ? 1 : 0;
    if (tier > k.tier && k.isPlayer) sfx('tier' + tier); k.tier = tier;
    k.battery = Math.min(1, k.battery + tune.battery_drift_fill * st.cell * (k.bot ? tune.ai_battery_gain : 1) * dt);
  }
  k.slip += (slipT - k.slip) * Math.min(1, (slipT ? 9 : 6) * dt);
  k.h -= rate * dt * dir * (k.flying ? tune.air_steer : 1); // little say over the car in the air

  // OVERCLOCK: hold to run past the limiter. Heat builds; letting go, drifting and rain cool it; at the
  // top the engine cooks for a while. Past the redline it pulls a little harder still.
  const wet = R.weather === 'rain' || R.weather === 'storm' ? tune.oc_cool_wet : 1;
  if (k.hotT > 0) { k.hotT -= dt; k.heat = 1; k.ocOn = false; if (k.hotT <= 0) k.heat = tune.oc_overheat_left; if (k.fallT <= 0 && Math.floor(R.clock * 20) % 2) FX.burst(k.x, k.y + 0.9, k.z, 1, 0.3, 0.3, 0.34, 2); }
  else {
    k.ocOn = !!inp.oc && !out && k.stallT <= 0 && Math.abs(k.v) > 3 && R.phase === 'race' && (k.ocOn || k.heat < tune.oc_start_max);
    k.heat += ((k.ocOn ? tune.oc_heat + (k.burning ? tune.oc_burn_heat : 0) : -tune.oc_cool * wet) - (k.drift ? tune.oc_cool_drift * wet : 0)) * dt;
    k.heat = clamp(k.heat, 0, 1);
    if (k.ocOn && k.heat > tune.oc_redline && !k.redOn) { k.redOn = true; if (k.isPlayer) { say('REDLINE', '#ffb35a', 0.8); sfx('tier2'); } }
    if (k.heat < tune.oc_redline - 0.05) k.redOn = false;
    if (k.heat >= 1) { k.hotT = tune.oc_overheat_time; k.ocOn = false; k.burning = false; if (k.isPlayer) { say('OVERHEAT: ENGINE COOKING', '#ff4a66', 1.6); sfx('deny'); rumble(0.5, 260); } }
  }

  // The car's ability, from its maker: charges with time and with drifts, fires when full.
  if (R.phase === 'race' && k.ab < 1) k.ab = Math.min(1, k.ab + dt / tune.ab_charge_time);
  if (k.ab >= 1 && !k.abReady) { k.abReady = true; if (k.isPlayer) { const B = BRANDS[k.def.maker]; say(B.abName + ' READY', B.color, 1); sfx('tier1'); } }
  if (inp.ab && !out && R.phase === 'race') { if (k.ab >= 1) useAbility(k); else if (k.isPlayer) { say('ABILITY CHARGING', '#8a96b8', 0.8); sfx('deny'); } }

  // Battery burn: hold boost to spend what the drifts stored.
  if (inp.boost && !out && k.stallT <= 0 && k.hotT <= 0 && (k.burning || k.battery >= tune.battery_min_start)) {
    if (!k.burning && k.isPlayer) sfx('burn'); k.burning = true; k.battery -= tune.battery_burn / st.cell * dt;
    if (k.battery <= 0) { k.battery = 0; k.burning = false; }
  } else k.burning = false;
  if (k.isPlayer && inp.boost && !k.boostHeld && !k.burning && k.battery < tune.battery_min_start && !out) { say('BATTERY EMPTY: DRIFT OR GRAB CHIPS', '#ff6b85', 1.4); sfx('deny'); } // say why nothing happened
  k.boostHeld = !!inp.boost;

  // Speed.
  const p = T.pts[k.seg], boosted = k.boostT > 0 || k.burning;
  let vmax = st.vmax * k.aiMul;
  if (k.offroad && !boosted && k.hardT <= 0) vmax *= st.offroad;
  if (k.slowT > 0) vmax *= 0.72;
  if (k.slipOn) vmax *= 1 + (tune.slipstream_bonus - 1) * k.mods.slip;
  if (boosted) vmax *= 1 + (tune.boost_speed_mult - 1) * k.mods.boost;
  if (k.hardT > 0) vmax *= tune.hardlight_speed;
  if (k.ocOn) vmax *= tune.oc_speed * (k.heat > tune.oc_redline ? tune.oc_redline_speed : 1);
  if (k.hotT > 0) vmax *= tune.oc_overheat_speed;
  if (k.boostT > 0) k.boostT -= dt;
  if (k.magT > 0) k.battery = Math.min(1, k.battery + tune.magnet_fill * dt); // a chip magnet also charges
  const acc = (k.stallT > 0 || out) ? 0 : inp.accel, brk = out ? 0 : inp.brake;
  if (brk > 0.05 && k.v > 0.5) k.v -= tune.brake * R.wx.brake * brk * dt;
  else if (brk > 0.05 && acc < 0.1) k.v = Math.max(-tune.reverse_speed, k.v - st.acc * 0.7 * brk * dt);
  else if (acc > 0.05 && k.v < vmax) k.v = Math.min(vmax, k.v + (st.acc * acc + (boosted || k.hardT > 0 ? tune.boost_accel : 0) + (k.ocOn ? tune.oc_accel : 0)) * (1 - 0.9 * (k.v / vmax) ** 2) * dt);
  if (acc <= 0.05 && brk <= 0.05) k.v -= k.v * tune.coast_drag * (1 - tune.weight_coast * (st.wn || 0)) * dt; // a heavy car rolls on further
  if (k.v > vmax) k.v -= (k.v - vmax) * Math.min(1, 2.5 * dt);
  if (out) k.v -= k.v * 2 * dt;
  const rel = angDiff(k.h, p.th), cr = Math.cos(rel);
  k.v -= tune.slope_pull * p.slope * cr * dt;

  // Move, then hold the kart to the road.
  k.x += Math.sin(k.h) * k.v * dt; k.z += Math.cos(k.h) * k.v * dt; k.wheelA += k.v * dt;
  if (k.slideV > 0.05) { k.x -= Math.cos(k.h) * k.slideDir * k.slideV * dt; k.z += Math.sin(k.h) * k.slideDir * k.slideV * dt; k.slideV *= Math.exp(-tune.drift_kick_fade * dt); } // sideways, toward the outside of the bend
  const prevDist = k.dist; k.seg = trackNearest(T, k.x, k.z, k.seg);
  const s = T.pts[k.seg], dx = k.x - s.x, dz = k.z - s.z, along = dx * s.tx + dz * s.tz; let lat = dx * s.rx + dz * s.rz;
  const sideNow = lat >= 0 ? 1 : -1, lim = s.wall - tune.wall_face - tune.kart_wall_half - (s.tyre === sideNow ? tune.tyre_wall_depth : 0); // a car's side stops at the barrier's face, or the tyres'
  if (Math.abs(lat) > lim) { // the wall: slide along it, lose speed by how square the hit was
    const side = Math.sign(lat), over = lat - side * lim; k.x -= s.rx * over; k.z -= s.rz * over; lat = side * lim;
    const into = Math.sin(angDiff(k.h, s.th)) * -side * Math.sign(k.v || 1); // > 0 when driving into this wall
    if (into > 0.02) {
      const hard = clamp(into, 0, 1); k.v *= 1 - tune.wall_loss * hard - 0.01;
      const along2 = cr >= 0 ? s.th : s.th + Math.PI; k.h += angDiff(along2, k.h) * Math.min(1, 0.25 + hard * 0.6);
      if (hard > 0.25 && k.bumpCd <= 0) { k.bumpCd = 0.3; FX.burst(k.x + s.rx * side * 0.9, k.y + 0.5, k.z + s.rz * side * 0.9, 8, 1, 0.8, 0.4, 6); if (k.isPlayer) { sfx('wall'); rumble(0.5, 120); R.cam.shake = Math.max(R.cam.shake, 0.25 * hard); } if (k.drift && hard > 0.5) endDrift(k, false); }
    }
  }
  if (s.mw > 0.6 && Math.abs(lat) < s.mw + KART_RADIUS) { // the island where the road splits: it turns a car to one side
    const side = lat !== 0 ? Math.sign(lat) : (Math.sin(angDiff(k.h, s.th)) > 0 ? -1 : 1), over = side * (s.mw + KART_RADIUS) - lat; k.x += s.rx * over; k.z += s.rz * over; lat = side * (s.mw + KART_RADIUS);
    const into = Math.sin(angDiff(k.h, s.th)) * side * Math.sign(k.v || 1);
    if (into > 0.02) { const hard = clamp(into, 0, 1); k.v *= 1 - tune.wall_loss * hard - 0.01; k.h += angDiff(cr >= 0 ? s.th : s.th + Math.PI, k.h) * Math.min(1, 0.25 + hard * 0.6); if (hard > 0.25 && k.bumpCd <= 0) { k.bumpCd = 0.3; FX.burst(k.x, k.y + 0.5, k.z, 8, 1, 0.8, 0.4, 6); if (k.isPlayer) { sfx('wall'); rumble(0.5, 120); } if (k.drift && hard > 0.5) endDrift(k, false); } }
  }
  k.lat = lat; k.offroad = Math.abs(lat) > s.hw && !k.flying; k.dist = wrapDist(T, s.d + along); k.y = s.y + along * s.slope;
  if (prevDist > T.L * 0.75 && k.dist < T.L * 0.25) lapDone(k);
  if (R.sections && k.lap === 1 && !k.finished) { // a mega map: each third of the road is a section, timed like a lap
    const sec = Math.min(R.sections, Math.floor(k.dist / T.L * R.sections) + 1);
    if (sec === k.sec + 1) { k.sec = sec; k.lapTimes.push(R.t - k.lapStart); k.lapStart = R.t; if (k.isPlayer) { const nm = (R.def.sectionNames || [])[sec - 1]; say((sec === R.sections ? 'FINAL SECTION' : 'SECTION ' + sec) + (nm ? ': ' + nm : ''), sec === R.sections ? '#ff2bd6' : '#19e3ff', 2.4); sfx(sec === R.sections ? 'final' : 'lap'); } }
  }
  else if (prevDist < T.L * 0.25 && k.dist > T.L * 0.75) k.lap--;
  k.prog = (k.lap - 1) * T.L + k.dist;

  // Ramps and the air: ride up the wedge, leave its lip, fall back. Drift on the ramp for a
  // trick, paid as a boost on landing.
  if (k.flying) {
    k.vy -= tune.gravity * dt; k.air += k.vy * dt;
    if (k.air <= 0) { k.air = 0; k.vy = 0; k.flying = false; FX.burst(k.x, k.y + 0.2, k.z, 10, 0.5, 0.55, 0.6, 5); if (k.trick) { k.trick = false; k.boostT = Math.max(k.boostT, tune.trick_boost * k.mods.trick); if (k.isPlayer) { say('TRICK BOOST', '#ffd24a', 1); sfx('boost'); } } else if (k.isPlayer) sfx('bump'); if (k.isPlayer) rumble(0.4, 120); }
  } else {
    let on = null; for (const r of T.ramps) if (wrapDist(T, k.dist - r.d0) < r.d1 - r.d0 && Math.abs(k.lat - r.lat) < r.w + 0.4) { on = r; break; }
    if (on) { k.air = T.rampH * wrapDist(T, k.dist - on.d0) / (on.d1 - on.d0); k.onRamp = true; if (!k.trick && k.v > 12 && (k.bot ? k.ai.startRoll < 0.7 : inp.drift)) { k.trick = true; if (k.isPlayer) { say('TRICK', '#ffd24a', 0.7); sfx('tier2'); } } }
    else if (k.onRamp) { k.onRamp = false; if (k.v > 6) { k.flying = true; k.vy = k.v * tune.ramp_launch; if (k.drift) endDrift(k, true); if (k.isPlayer) sfx('hop'); } else { k.air = 0; k.trick = false; } }
  }
  if (!k.flying && !k.onRamp && T.pts[k.seg].gap && k.fallT <= 0 && !k.finished) { // the road ran out under it
    k.fallT = tune.fall_time; k.vy = 0; k.trick = false; if (k.drift) endDrift(k, false);
    if (k.isPlayer) { say('OVER THE EDGE', '#ff6b85', 1.4); sfx('bump'); rumble(0.7, 250); }
  }

  // Slipstream: sit in a rival's wake to charge and pull.
  let wake = false;
  if (k.v > 14) for (const o of R.karts) if (o !== k) {
    const ox = o.x - k.x, oz = o.z - k.z, d2 = ox * ox + oz * oz;
    if (d2 < tune.slipstream_range ** 2 && d2 > 9 && Math.abs(o.y - k.y) < 2) { const f = ox * Math.sin(k.h) + oz * Math.cos(k.h), sd = Math.abs(ox * Math.cos(k.h) - oz * Math.sin(k.h)); if (f > 0 && sd < 1.7) { wake = true; break; } }
  }
  k.slipT = wake ? k.slipT + dt : Math.max(0, k.slipT - dt * 2); k.slipOn = k.slipT > tune.slipstream_time;
  if (k.slipOn) k.battery = Math.min(1, k.battery + tune.battery_slip_fill * st.cell * dt);

  // Zones on the road: boost pads and shock strips.
  if (k.padCd <= 0 && !k.flying) for (const pd of T.pads) if (wrapDist(T, k.dist - pd.d0) < pd.d1 - pd.d0 && Math.abs(k.lat - pd.lat) < pd.w + 0.8) { k.boostT = Math.max(k.boostT, tune.pad_boost); k.padCd = 0.6; if (k.isPlayer) { sfx('pad'); rumble(0.3, 150); } }
  for (const z of R.strips) if (k.air < 0.5 && !(z.look && k.mods.wade) && wrapDist(T, k.dist - z.d0) < z.d1 - z.d0 && Math.abs(k.lat - z.lat) < z.w && k.hardT <= 0) { // shock strips drain, rivers drag, lava does both: a jump clears them
    k.slowT = 0.2; if (z.look !== 'water') k.battery = Math.max(0, k.battery - (z.look === 'lava' ? 0.5 : 0.3) * dt);
    if (k.isPlayer && R.zapT <= 0) { R.zapT = 0.6; sfx(z.look === 'water' ? 'bump' : 'zap'); say(z.look === 'water' ? 'RIVER: TAKE THE RAMP' : z.look === 'lava' ? 'LAVA: TAKE THE RAMP' : 'SHOCK STRIP', z.look === 'water' ? '#6bc8ff' : '#ff6b85', 0.9); rumble(0.4, 100); }
  }

  // Roulette, item use, reset.
  if (k.roulT > 0) { k.roulT -= dt; if (k.roulT <= 0) { k.item = rollItem(k); k.itemN = 1; k.holdT = lerp(tune.ai_item_hold_min, tune.ai_item_hold_max, rng()); if (k.isPlayer) sfx('got'); } }
  if (inp.item && k.item && k.roulT <= 0 && !out) useItem(k);
  if (k.isPlayer) {
    if (R.tips && R.phase === 'race') { // the first two races teach by doing: one prompt each, when it applies
      const tp = R.tips, key = a => IN.device === 'pad' ? { drift: 'R1', boost: 'CIRCLE', item: 'SQUARE' }[a] : IN.device === 'touch' ? a.toUpperCase() : { drift: 'SPACE', boost: 'SHIFT OR X', item: 'E' }[a];
      if (!tp.drift && R.t > 1.5 && Math.abs(curveAhead(T, k.seg, 34)) > 1 / 60) { tp.drift = true; say('HOLD ' + key('drift') + ' AND STEER TO DRIFT. LET GO TO BOOST', '#19e3ff', 4); }
      else if (!tp.item && k.item && k.roulT <= 0) { tp.item = true; say('ITEM READY: PRESS ' + key('item'), '#ffb020', 3.5); }
      else if (!tp.boost && tp.drift && k.battery >= 0.6 && !k.drift && Math.abs(curveAhead(T, k.seg, 60)) < 1 / 120) { tp.boost = true; say('BATTERY CHARGED: HOLD ' + key('boost'), '#7dff5a', 3.5); }
    }
    if (R.zapT > 0) R.zapT -= dt;
    k.wrongT = (cr < -0.35 && Math.abs(k.v) > 3) ? k.wrongT + dt : 0;
    if (inp.reset && k.resetCd <= 0 && !k.finished) { resetKart(k); k.resetCd = 1.5; }
  }
  if (k.bot && !out) { k.stuckT = Math.abs(k.v) < 1.5 ? k.stuckT + dt : 0; if (k.stuckT > 2.5) { resetKart(k); k.stuckT = 0; } }

  // What the race looks like from outside: throttle, braking, sparks, smoke, tyre trails.
  k.thr = acc; k.braking = brk > 0.05 && k.v > 1; k.accVis += ((k.v - v0) / dt - k.accVis) * Math.min(1, 8 * dt);
  if (k.drift && k.hopT <= 0 && sp > 6) {
    const c = k.tier === 3 ? [1, 0.25, 0.9] : k.tier === 2 ? [1, 0.75, 0.15] : k.tier === 1 ? [0.2, 0.9, 1] : [0.45, 0.5, 0.6], nose = k.h - k.slip, back = k.mesh.rearZ * 0.62;
    [0.95, -0.95].forEach((sx, side) => {
      const wx = k.x + Math.cos(nose) * sx + Math.sin(nose) * back, wz = k.z - Math.sin(nose) * sx + Math.cos(nose) * back;
      if (k.tier > 0) for (let q = 0; q < 2; q++) FX.emit(wx, k.y + 0.15, wz, (rng() - 0.5) * 4 - Math.sin(k.h) * 3, 1.5 + rng() * 3.5, (rng() - 0.5) * 4 - Math.cos(k.h) * 3, 0.25 + rng() * 0.25, c[0], c[1], c[2]);
      if (rng() < 0.5) FX.emit(wx, k.y + 0.2, wz, (rng() - 0.5) * 1.5, 0.8 + rng(), (rng() - 0.5) * 1.5, 0.5 + rng() * 0.4, 0.2, 0.22, 0.27);
      GFX.skid(k, side, wx, k.y + 0.04, wz, c[0], c[1], c[2]);
    });
  } else if (k.skid[0] || k.skid[1]) k.skid[0] = k.skid[1] = null;
  if (boosted || k.hardT > 0) for (const e of k.mesh.exhaust) { const wx = k.x + Math.cos(k.h) * e[0] + Math.sin(k.h) * e[2], wz = k.z - Math.sin(k.h) * e[0] + Math.cos(k.h) * e[2]; FX.emit(wx, k.y + e[1], wz, -Math.sin(k.h) * 6 + (rng() - 0.5) * 2, (rng() - 0.3) * 1.5, -Math.cos(k.h) * 6 + (rng() - 0.5) * 2, 0.22, k.burning ? 0.2 : 1, k.burning ? 0.85 : 0.55, k.burning ? 1 : 0.15); }
}

function endDrift(k, award) {
  if (award && k.tier > 0) { k.ab = Math.min(1, k.ab + tune.ab_drift_fill * k.tier); k.boostT = Math.max(k.boostT, [tune.drift_boost1, tune.drift_boost2, tune.drift_boost3][k.tier - 1]); k.v += tune.drift_release_kick * k.tier; if (k.isPlayer) { sfx('boost'); rumble(0.25 + k.tier * 0.15, 160); } }
  k.drift = 0; k.charge = 0; k.tier = 0;
}

function afterGap(k) { // back on the road just past the gap the kart fell through, slow, and shielded a moment
  const T = R.T, g = T.gaps.slice().sort((a, b) => wrapDist(T, k.dist - a.d0 + 30) - wrapDist(T, k.dist - b.d0 + 30))[0], d = wrapDist(T, g.d1 + 5);
  k.seg = Math.floor(d / T.sp) % T.n; k.dist = d; k.lat = 0; resetKart(k); k.v = tune.fall_restart; k.fallT = 0; k.prog = (k.lap - 1) * T.L + k.dist;
  if (k.isPlayer) say('BACK ON THE ROAD', '#19e3ff', 1.2);
}
function resetKart(k) { // back on the road: in a split, in the lane it left
  const s = R.T.pts[k.seg], rl = s.mw > 0.6 ? (k.lat < 0 ? -1 : 1) * (s.mw + s.hw) / 2 : 0; k.x = s.x + s.rx * rl; k.z = s.z + s.rz * rl; k.y = s.y; k.h = s.th; k.air = 0; k.vy = 0; k.flying = false; k.onRamp = false; k.trick = false; k.v = 0; k.drift = 0; k.charge = 0; k.tier = 0; k.spinT = 0; k.spinA = 0; k.slickT = 0; k.invT = 1.5; k.steer = 0;
  k.px = k.x; k.py = k.y; k.pz = k.z; k.ph = k.h; if (k.isPlayer) sfx('reset');
}

function lapDone(k) {
  const T = R.T; k.lap++;
  if (k.lap <= 1) { k.lapStart = R.t; k.t0 = R.t; if (k.isPlayer) R.ghostRec = []; return; }
  k.lapTimes.push(R.t - k.lapStart); k.lapStart = R.t; const lapTime = R.sections ? R.t - k.t0 : k.lapTimes[k.lapTimes.length - 1]; // on a mega map the time to beat is the whole run
  if (k.isPlayer && R.tt) { // keep the fastest lap as the ghost
    const key = R.def.id + ':' + R.cfg.cls, best = SAVE.ttBest[key]; // its own record: a lap from a race (which keeps no ghost) must not block the ghost
    if (!SAVE.bestLap[key] || lapTime < SAVE.bestLap[key]) SAVE.bestLap[key] = lapTime;
    if (!best || lapTime < best || !SAVE.ghosts[key]) { SAVE.ttBest[key] = lapTime; SAVE.ghosts[key] = R.ghostRec.slice(); R.newBest = true; say(R.sections ? 'NEW BEST RUN' : 'NEW BEST LAP', '#7dff5a', 2); if (R.ghost) R.ghost.data = SAVE.ghosts[key]; else R.ghost = { data: SAVE.ghosts[key], mesh: GFX.makeGhost(R.cfg.kartId) }; }
    R.ghostRec = [];
  }
  if (k.lap > R.laps) {
    if (!k.finished) { k.finished = true; k.finishTime = R.t; R.finished.push(k); k.bot = true; k.drift = 0; }
    if (k.isPlayer && R.phase === 'race') { say(R.split ? (k.p2 ? 'PLAYER 2 FINISHED' : 'PLAYER 1 FINISHED') : 'FINISH', '#ffd06b', 3); rumble(0.6, 400); if (!R.split || (R.player.finished && R.player2.finished)) { R.phase = 'done'; R.phaseT = 0; sfx('finish'); } }
  } else if (k.isPlayer) {
    if (k.lap === R.laps) { say('FINAL LAP', '#ff2bd6', 2.4); sfx('final'); } else { say('LAP ' + k.lap, '#19e3ff', 1.6); sfx('lap'); }
  }
}

function rank() {
  const order = R.karts.slice().sort((a, b) => (a.finished || b.finished) ? (a.finished && b.finished ? a.finishTime - b.finishTime : a.finished ? -1 : 1) : b.prog - a.prog);
  order.forEach((k, i) => { k.place = i + 1; }); R.order = order;
}

// ---- Bumps -------------------------------------------------------------------------------
function collide() {
  const ks = R.karts, min = KART_RADIUS * 2;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, player = a.isPlayer ? a : b.isPlayer ? b : null;
    if (player && d2 < tune.near_miss_dist ** 2 && d2 >= min * min && player.nearCd <= 0 && Math.abs(a.v - b.v) > 4 && Math.abs(a.y - b.y) < 2 && !player.bot) { player.nearCd = 1.2; player.battery = Math.min(1, player.battery + tune.battery_nearmiss_fill * player.stats.cell * player.mods.near); say('NEAR MISS', '#7dff5a', 0.8); sfx('near'); }
    if (d2 >= min * min || d2 < 1e-6 || Math.abs(a.y + a.air - b.y - b.air) > 1.6) continue;
    if (a.phaseT > 0 || b.phaseT > 0) continue; // a car turned to light touches nothing
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, over = min - d, wa = b.stats.weight / (a.stats.weight + b.stats.weight);
    a.x -= nx * over * wa; a.z -= nz * over * wa; b.x += nx * over * (1 - wa); b.z += nz * over * (1 - wa);
    if (a.bulT > 0 && b.bulT <= 0 && b.hardT <= 0) { if (hitKart(b, 'slow', a, 'BULWARK')) { b.x += nx * tune.bulwark_shove; b.z += nz * tune.bulwark_shove; } }
    else if (b.bulT > 0 && a.bulT <= 0 && a.hardT <= 0) { if (hitKart(a, 'slow', b, 'BULWARK')) { a.x -= nx * tune.bulwark_shove; a.z -= nz * tune.bulwark_shove; } }
    else if (a.hardT > 0 && b.hardT <= 0) hitKart(b, 'spin', a, 'HARDLIGHT');
    else if (b.hardT > 0 && a.hardT <= 0) hitKart(a, 'spin', b, 'HARDLIGHT');
    else if (a.bumpCd <= 0 && b.bumpCd <= 0) {
      a.v *= 1 - Math.min(0.6, tune.bump_loss * wa * 2 * a.mods.bump * (1 + b.mods.ram)); b.v *= 1 - Math.min(0.6, tune.bump_loss * (1 - wa) * 2 * b.mods.bump * (1 + a.mods.ram)); a.bumpCd = b.bumpCd = 0.25;
      if (a.mods.stun && a.stunCd <= 0 && a.v > 15) { a.stunCd = 8; hitKart(b, 'spin', a, 'DRAGON MAW'); } else if (b.mods.stun && b.stunCd <= 0 && b.v > 15) { b.stunCd = 8; hitKart(a, 'spin', b, 'DRAGON MAW'); }
      FX.burst((a.x + b.x) / 2, a.y + 0.5, (a.z + b.z) / 2, 5, 1, 0.9, 0.6, 4);
      if (player) { sfx('bump'); rumble(0.35, 90); }
    }
  }
}

// What a hit does. Hardlight shrugs it off, a Firewall eats one, anything else spins or slides.
function hitKart(k, kind, src, label) {
  if (k.hardT > 0 || k.invT > 0 || k.spinT > 0 || k.phaseT > 0) return false;
  if (k.bulT > 0) { FX.burst(k.x, k.y + 0.8, k.z, 10, 1, 0.7, 0.35, 6); if (k.isPlayer) say('BULWARK HELD', '#ffb35a', 0.8); return false; }
  if (k.shieldT > 0) { k.shieldT = 0; k.invT = 0.6; FX.burst(k.x, k.y + 0.8, k.z, 16, 0.4, 0.7, 1, 7); if (k.isPlayer) { sfx('shield'); say('FIREWALL HELD', '#6ba8ff'); } return false; }
  if (kind === 'slow') { k.slowT = Math.max(k.slowT, tune.chain_slow); k.v *= 0.85; if (k.drift) endDrift(k, false); } // an ion chain: slowed, not spun
  else if (kind === 'slick') { k.slickT = tune.slick_time; k.slickDir = k.steer >= 0 ? 1 : -1; if (k.bot) k.slickDir = rng() < 0.5 ? 1 : -1; k.v *= 0.86; if (k.drift) endDrift(k, false); }
  else { k.spinT = tune.spin_time * k.mods.spin; k.v *= 0.5; if (k.drift) endDrift(k, false); k.hits++; FX.burst(k.x, k.y + 0.6, k.z, 22, 1, 0.5, 0.2, 9); }
  if (k.isPlayer) { sfx('hit'); rumble(0.9, 320); R.flash = 0.6; R.cam.shake = 0.5; say(label ? 'HIT: ' + label : 'HIT', '#ff6b85'); }
  else if (src && src.isPlayer && src !== k) { say('TAGGED ' + k.name, '#ffd06b', 1.2); sfx('tag'); }
  return true;
}

// ---- Abilities ---------------------------------------------------------------------------
// Fire a car's ability. Each maker has one (BRANDS in data.js). Returns false when it could not be
// used, in which case the charge is kept.
function useAbility(k) {
  const T = R.T, B = BRANDS[k.def.maker], id = B.ability; let ok = true;
  if (id === 'phase') { k.phaseT = tune.phase_time; FX.burst(k.x, k.y + 0.8, k.z, 18, 0.6, 0.97, 1, 6); }
  else if (id === 'shock') {
    spawnEnt('emp', k, { life: 0.6, y: k.y + 0.8, r: tune.shock_radius });
    for (const o of R.karts) if (o !== k && (o.x - k.x) ** 2 + (o.z - k.z) ** 2 < tune.shock_radius ** 2 && Math.abs(o.y - k.y) < 5) { if (hitKart(o, 'slow', k, 'SHOCK RING')) o.battery = Math.max(0, o.battery - tune.shock_drain); }
  }
  else if (id === 'surge') { k.battery = 1; k.heat = 0; k.hotT = 0; k.boostT = Math.max(k.boostT, tune.surge_boost); FX.burst(k.x, k.y + 0.6, k.z, 22, 1, 0.9, 0.3, 8); }
  else if (id === 'hack') {
    let tg = null, best = tune.hack_range; for (const o of R.karts) if (o !== k && !o.finished) { const da = dAhead(T, k.dist, o.dist); if (da > 2 && da < best && Math.abs(o.y - k.y) < 5) { best = da; tg = o; } }
    if (!tg) ok = false;
    else {
      if (tg.item && tg.roulT <= 0 && tg.phaseT <= 0 && tg.bulT <= 0) { const it = tg.item, n = tg.itemN; tg.item = k.roulT > 0 ? null : k.item; tg.itemN = tg.item ? k.itemN : 0; k.item = it; k.itemN = n; k.roulT = 0; k.holdT = 0.6; if (k.isPlayer) say('HACKED: ' + ITEM_BY_ID[it].name, B.color, 1.2); }
      else if (tg.phaseT <= 0 && tg.bulT <= 0) { tg.battery = 0; tg.burning = false; if (k.isPlayer) say('HACKED: BATTERY WIPED', B.color, 1.2); }
      spawnEnt('chain', k, { pts: [[k.x, k.y + 0.9, k.z], [tg.x, tg.y + 0.9, tg.z]], life: 0.45 });
    }
  }
  else if (id === 'hop') { if (k.flying || k.onRamp || k.fallT > 0) ok = false; else { if (k.drift) endDrift(k, true); k.flying = true; k.vy = tune.hop_vy; k.air = Math.max(k.air, 0.05); k.trick = true; FX.burst(k.x, k.y + 0.2, k.z, 16, 0.4, 0.8, 1, 6); } }
  else if (id === 'bulwark') { k.bulT = tune.bulwark_time; }
  if (!ok) { if (k.isPlayer) { say('NO TARGET', '#8a96b8', 0.8); sfx('deny'); } return false; }
  k.ab = 0; k.abReady = false;
  if (k.isPlayer) { say(B.abName, B.color, 1); sfx(id === 'shock' ? 'emp' : id === 'surge' ? 'boost' : id === 'hop' ? 'hop' : 'power'); rumble(0.4, 140); }
  return true;
}

// A bot's overclock and ability: overclock on the straights and back off before it cooks (a careless
// bot sometimes does not); fire the ability when it would do some good, or after a while anyway.
function aiPower(k, inp, kFar, dt) {
  const T = R.T, ai = k.ai;
  if (ai.ocMax == null) ai.ocMax = tune.oc_ai_max + (rng() < 0.25 ? 0.3 : 0);
  if (k.hotT > 0) ai.ocMax = tune.oc_ai_max; // once cooked, a careless bot learns
  inp.oc = R.phase === 'race' && Math.abs(kFar) < 1 / 160 && (k.ocOn ? k.heat < ai.ocMax : k.heat < 0.35);
  inp.ab = false;
  if (k.ab < 1 || R.phase !== 'race') { ai.abT = 0; return; }
  ai.abT = (ai.abT || 0) + dt; if (ai.abT < tune.ab_ai_delay) return;
  const id = BRANDS[k.def.maker].ability; let ahead = 1e9, behind = 1e9, near = 0, aheadItem = false, lane = false, threat = false, trouble = false;
  for (const o of R.karts) if (o !== k) { const da = dAhead(T, k.dist, o.dist); if (da > 2 && da < ahead) { ahead = da; aheadItem = !!o.item; lane = Math.abs(o.lat - k.lat) < 2.6; } if (da < -2 && -da < behind) behind = -da; if ((o.x - k.x) ** 2 + (o.z - k.z) ** 2 < (tune.shock_radius * 0.8) ** 2) near++; }
  for (const e of R.ents) { const de = dAhead(T, k.dist, e.dist); if ((e.type === 'seeker' || e.type === 'slug') && e.owner !== k && de < 0 && de > -30) threat = true; if ((e.type === 'mine' || e.type === 'slick') && de > 4 && de < 22 && Math.abs(e.lat - k.lat) < 3) trouble = true; }
  for (const h of R.hz) { const dh = dAhead(T, k.dist, h.d); if (dh > 6 && dh < 20 && Math.abs(h.latNow - k.lat) < 3) trouble = true; }
  let use = ai.abT > tune.ab_ai_late;
  if (id === 'phase') use = use || threat || trouble || (ahead < 7 && lane);
  else if (id === 'shock') use = use || near >= 2 || (near >= 1 && ai.abT > 4);
  else if (id === 'surge') use = use || (Math.abs(kFar) < 1 / 140 && (k.battery < 0.4 || k.heat > 0.6));
  else if (id === 'hack') use = (ahead < tune.hack_range && (aheadItem || ai.abT > tune.ab_ai_late));
  else if (id === 'hop') use = !k.flying && !k.onRamp && (trouble || (use && Math.abs(kFar) < 1 / 200));
  else if (id === 'bulwark') use = use || threat || (ahead < 6 && lane) || behind < 4;
  if (use) { inp.ab = true; ai.abT = 0; }
}

// ---- Items -------------------------------------------------------------------------------
function rollItem(k) {
  const pl = clamp(k.place - 1 + k.mods.luck, 0, 7); let total = 0; for (const it of ITEMS) total += it.weights[pl];
  let r = rng() * total; for (const it of ITEMS) { r -= it.weights[pl]; if (r < 0) return it.id; }
  return 'nitro';
}

function spawnEnt(type, k, o) {
  const e = Object.assign({ type, id: R.entId++, owner: k, t: 0, x: k.x, y: k.y, z: k.z, h: k.h, seg: k.seg, dist: k.dist, lat: k.lat, mesh: makeItemMesh(type) }, o || {});
  GFX.world.add(e.mesh); R.ents.push(e);
  const held = R.ents.filter(q => q.type === 'mine' || q.type === 'slick'); if (held.length > 14) held[0].dead = true;
  return e;
}

function useItem(k) {
  const id = k.item, T = R.T; if (--k.itemN <= 0) k.item = null;
  const fx = Math.sin(k.h), fz = Math.cos(k.h);
  if (id === 'nitro') k.boostT = Math.max(k.boostT, tune.nitro_time);
  else if (id === 'seeker') { const tg = R.order[k.place - 2] || null; spawnEnt('seeker', k, { target: tg, dist: wrapDist(T, k.dist + 3), life: tune.seeker_life }); }
  else if (id === 'slug') spawnEnt('slug', k, { x: k.x + fx * 2.6, z: k.z + fz * 2.6, bounces: tune.slug_bounces, life: 4.5 });
  else if (id === 'mine') spawnEnt('mine', k, { x: k.x - fx * 3.4, z: k.z - fz * 3.4, dist: wrapDist(T, k.dist - 3.4), life: tune.mine_life });
  else if (id === 'slick') spawnEnt('slick', k, { x: k.x - fx * 4.4, z: k.z - fz * 4.4, dist: wrapDist(T, k.dist - 4.4), life: tune.slick_life });
  else if (id === 'firewall') k.shieldT = tune.firewall_time;
  else if (id === 'emp') { spawnEnt('emp', k, { life: 0.6, y: k.y + 0.8 }); for (const o of R.karts) if (o !== k && (o.x - k.x) ** 2 + (o.z - k.z) ** 2 < tune.emp_radius ** 2 && Math.abs(o.y - k.y) < 5) hitKart(o, 'spin', k, 'EMP BURST'); }
  else if (id === 'hardlight') k.hardT = tune.hardlight_time;
  else if (id === 'grapple') { const tg = R.order[k.place - 2], da = tg ? dAhead(T, k.dist, tg.dist) : -1; if (tg && da > 3 && da < tune.grapple_range && Math.abs(tg.y - k.y) < 4) { spawnEnt('grapple', k, { target: tg, life: tune.grapple_time }); if (tg.isPlayer) say('GRAPPLED BY ' + k.name, '#ffd24a', 1.4); } else k.boostT = Math.max(k.boostT, tune.nitro_time * 0.5); } // nobody in reach: a short boost instead
  else if (id === 'smoke') spawnEnt('smoke', k, { x: k.x - fx * 5, y: k.y + 1, z: k.z - fz * 5, dist: wrapDist(T, k.dist - 5), life: tune.smoke_life });
  else if (id === 'decoy') spawnEnt('decoy', k, { x: k.x - fx * 4.5, y: k.y + 1.25, z: k.z - fz * 4.5, dist: wrapDist(T, k.dist - 4.5), lat: k.lat, life: tune.mine_life });
  else if (id === 'magnet') k.magT = tune.magnet_time;
  else if (id === 'chain') { const struck = []; let cur = k; // jump from car to car, ahead first
    for (let n = 0; n < 3; n++) { let best = null, bd = 1e18; for (const o of R.karts) { if (o === k || struck.includes(o) || o.finished) continue; const d2 = (o.x - cur.x) ** 2 + (o.z - cur.z) ** 2, reach = n ? tune.chain_jump : tune.chain_range; if (d2 < reach * reach && d2 < bd && (n || dAhead(T, k.dist, o.dist) > 0) && Math.abs(o.y - cur.y) < 5) { bd = d2; best = o; } } if (!best) break; struck.push(best); cur = best; }
    if (struck.length) { struck.forEach(o => hitKart(o, 'slow', k, 'ION CHAIN')); spawnEnt('chain', k, { pts: [k].concat(struck).map(q => [q.x, q.y + 0.9, q.z]), life: 0.45 }); } else k.boostT = Math.max(k.boostT, tune.nitro_time * 0.5); }
  else if (id === 'lance') { const tg = R.order[0] === k ? R.order[1] : R.order[0]; if (tg) { spawnEnt('lance', k, { target: tg, x: tg.x, y: tg.y, z: tg.z, life: tune.lance_delay + 0.5 }); if (tg.isPlayer) { say('ORBITAL LANCE LOCKED ON YOU', '#ff7a1f', 2); sfx('alarm'); } } }
  if (k.isPlayer) sfx(id === 'nitro' ? 'boost' : id === 'firewall' || id === 'hardlight' ? 'power' : id === 'emp' ? 'emp' : 'fire');
}

function entsStep(dt) {
  const T = R.T;
  for (const e of R.ents) {
    e.t += dt; if (e.life != null && e.t > e.life) e.dead = true;
    if (e.type === 'seeker') {
      e.dist = wrapDist(T, e.dist + tune.seeker_speed * dt);
      const tg = e.target; let goal = 0;
      if (tg && !tg.finished) { const da = dAhead(T, e.dist, tg.dist); if (da > -4 && da < 50) goal = tg.lat; }
      e.lat += clamp(goal - e.lat, -14 * dt, 14 * dt);
      { const sq = T.pts[Math.floor(e.dist / T.sp) % T.n]; if (sq.mw > 0.6 && Math.abs(e.lat) < sq.mw + 1) e.lat = (goal !== 0 ? Math.sign(goal) : e.lat >= 0 ? 1 : -1) * (sq.mw + 1); } // round the island, on the target's side
      const p = trackAt(T, e.dist, e.lat); e.x = p.x; e.y = p.y + 0.9; e.z = p.z; e.h = p.th;
      for (const o of R.karts) if (o !== e.owner && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < 4.4 && Math.abs(o.y + 0.9 - e.y) < 2.5) { hitKart(o, 'spin', e.owner, 'SEEKER DRONE'); e.dead = true; FX.burst(e.x, e.y, e.z, 20, 1, 0.3, 0.3, 9); break; }
      FX.emit(e.x, e.y, e.z, 0, 0.5, 0, 0.3, 1, 0.3, 0.35);
    } else if (e.type === 'slug') {
      e.x += Math.sin(e.h) * tune.slug_speed * dt; e.z += Math.cos(e.h) * tune.slug_speed * dt; e.seg = trackNearest(T, e.x, e.z, e.seg);
      const s = T.pts[e.seg], lat = (e.x - s.x) * s.rx + (e.z - s.z) * s.rz; e.y = s.y + 0.7; if (s.mw > 0.6 && Math.abs(lat) < s.mw) e.dead = true; // spent against an island
      if (Math.abs(lat) > s.wall - 0.5) { const side = Math.sign(lat), over = lat - side * (s.wall - 0.5); e.x -= s.rx * over; e.z -= s.rz * over; e.h = 2 * s.th - e.h; e.bounces--; FX.burst(e.x, e.y, e.z, 6, 0.5, 1, 0.4, 5); if (e.bounces < 0) e.dead = true; }
      for (const o of R.karts) if ((o !== e.owner || e.t > 0.35) && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < 3.6 && Math.abs(o.y - e.y) < 2.5) { hitKart(o, 'spin', e.owner, 'RAIL SLUG'); e.dead = true; FX.burst(e.x, e.y, e.z, 16, 0.5, 1, 0.4, 8); break; }
      FX.emit(e.x, e.y, e.z, 0, 0, 0, 0.25, 0.5, 1, 0.4);
    } else if (e.type === 'mine') {
      if (e.t > 0.5) for (const o of R.karts) if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 < 4.2 && o.air < 1 && Math.abs(o.y - e.y) < 2) { hitKart(o, 'spin', e.owner, 'GLITCH MINE'); e.dead = true; FX.burst(e.x, e.y + 0.6, e.z, 26, 1, 0.2, 0.85, 10); if (o.isPlayer || (e.owner && e.owner.isPlayer)) sfx('boom'); break; }
    } else if (e.type === 'slick') {
      if (e.t > 0.4) for (const o of R.karts) if (o.slickT <= 0 && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < tune.slick_radius ** 2 && o.air < 0.6 && Math.abs(o.y - e.y) < 2) hitKart(o, 'slick', e.owner, 'COOLANT SLICK');
    } else if (e.type === 'lance') {
      const tg = e.target;
      if (e.t < tune.lance_delay - 0.45 && tg) { e.x = tg.x; e.y = tg.y; e.z = tg.z; }
      if (!e.struck && e.t >= tune.lance_delay) {
        e.struck = true; if (!R.demo) sfx('boom'); FX.burst(e.x, e.y + 1, e.z, 40, 1, 0.6, 0.25, 14);
        for (const o of R.karts) if (o !== e.owner && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < tune.lance_radius ** 2 && Math.abs(o.y - e.y) < 5) hitKart(o, 'spin', e.owner, 'ORBITAL LANCE');
        if (R.player && (R.player.x - e.x) ** 2 + (R.player.z - e.z) ** 2 < 900) R.cam.shake = Math.max(R.cam.shake, 0.6);
      }
    } else if (e.type === 'emp') { e.x = e.owner.x; e.z = e.owner.z; e.y = e.owner.y + 0.8; }
    else if (e.type === 'grapple') { // reeled in toward the car ahead
      const o = e.owner, tg = e.target; if (!tg || tg.finished || o.spinT > 0 || dAhead(T, o.dist, tg.dist) < 4 || dAhead(T, o.dist, tg.dist) > tune.grapple_range * 1.3) { e.dead = true; if (o.spinT <= 0) o.boostT = Math.max(o.boostT, 0.6); continue; }
      o.v = Math.min(o.v + tune.grapple_pull * dt, o.stats.vmax * 1.3); o.h += clamp(angDiff(Math.atan2(tg.x - o.x, tg.z - o.z), o.h), -0.9 * dt, 0.9 * dt); e.x = o.x; e.y = o.y + 0.9; e.z = o.z;
    } else if (e.type === 'smoke') { // a cloud: blind inside it
      for (const o of R.karts) if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 < tune.smoke_radius ** 2 && Math.abs(o.y - e.y) < 4 && (o !== e.owner || e.t > 1.5)) { o.smokeT = 0.9; o.v -= o.v * 0.25 * dt; if (o.bot && !(o.ai.errT > 0) && rng() < 0.08) { o.ai.err = 'twitch'; o.ai.errT = 0.4; o.ai.errS = rng() < 0.5 ? -1 : 1; } }
    } else if (e.type === 'decoy') {
      if (e.t > 0.5) for (const o of R.karts) if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 < 5.3 && Math.abs(o.y + 1.2 - e.y) < 2.5) { hitKart(o, 'spin', e.owner, 'DECOY CUBE'); e.dead = true; FX.burst(e.x, e.y, e.z, 20, 1, 0.55, 0.2, 9); break; }
    }
  }
  if (R.ents.some(e => e.dead)) R.ents = R.ents.filter(e => { if (e.dead) { GFX.world.remove(e.mesh); e.mesh.userData.dispose(); } return !e.dead; });
}

// ---- Cubes, chips, hazards -----------------------------------------------------------------
function pickups(dt) {
  for (const c of R.cubes) {
    if (c.t > 0) { c.t -= dt; continue; }
    for (const k of R.karts) if ((k.x - c.x) ** 2 + (k.z - c.z) ** 2 < 5.3 && Math.abs(k.y + 1.2 - c.y) < 2.5) {
      c.t = tune.cube_respawn; FX.burst(c.x, c.y, c.z, 14, 1, 0.75, 0.2, 7);
      if (!k.item && k.roulT <= 0 && !R.tt && !k.finished) { k.roulT = tune.item_roulette; if (k.isPlayer) sfx('cube'); }
      break;
    }
  }
  for (const c of R.chips) if (c.t > 0) c.t -= dt;
  for (const p of [R.player, R.player2]) { if (!p || p.finished) continue; // chips for each human
  for (const c of R.chips) {
    if (c.t > 0) continue;
    if ((p.x - c.x) ** 2 + (p.z - c.z) ** 2 < 4 * (p.mods.magnet * (p.magT > 0 ? tune.magnet_mult : 1)) ** 2 && Math.abs(p.y + p.air + 0.8 - c.y) < 2.2) { c.t = tune.chip_respawn; if (!R.tt) p.credits += tune.chip_value; p.battery = Math.min(1, p.battery + tune.battery_chip_fill * p.stats.cell); sfx('chip'); FX.burst(c.x, c.y, c.z, 6, 1, 0.8, 0.2, 4); }
  }
  }
}

function hazardStep(dt) {
  const T = R.T;
  for (const h of R.hz) {
    if (h.type === 'crosser') h.latNow = h.mid + h.amp * Math.sin(TAU * R.clock / h.period + h.phase);
    const p = trackAt(T, h.d, h.latNow); h.x = p.x; h.y = p.y; h.z = p.z; h.th = p.th;
    if (!dt) continue;
    for (const k of R.karts) {
      const dx = k.x - h.x, dz = k.z - h.z, d2 = dx * dx + dz * dz; if (Math.abs(k.y - h.y) > 2.5 || k.air > 1.2 || k.phaseT > 0) continue;
      if (h.type === 'crosser') { if (d2 < tune.hazard_hit_radius ** 2) { if (k.hardT > 0) continue; if (hitKart(k, 'spin', null, 'HAZARD')) k.v *= 0.6; } }
      else if (d2 < (0.9 + KART_RADIUS) ** 2 && d2 > 1e-6) { // a bollard: solid
        const d = Math.sqrt(d2), over = 0.9 + KART_RADIUS - d; k.x += dx / d * over; k.z += dz / d * over;
        if (k.bumpCd <= 0) { k.v *= 0.55; k.bumpCd = 0.3; FX.burst(h.x, h.y + 0.8, h.z, 8, 1, 0.7, 0.2, 6); if (k.isPlayer) { sfx('wall'); rumble(0.6, 150); R.cam.shake = Math.max(R.cam.shake, 0.3); } if (k.drift) endDrift(k, false); }
      }
    }
  }
}

// ---- The end of a race --------------------------------------------------------------------
function finishRace() {
  const T = R.T, p = R.player, cls = CLASSES[R.cfg.cls];
  const est = k => k.finished ? k.finishTime : R.t + Math.max(0, R.laps * T.L - k.prog) / (k.stats.vmax * 0.86);
  const order = R.karts.slice().sort((a, b) => est(a) - est(b));
  const rows = order.map((k, i) => ({ id: k.racer.rid, name: k.name, kart: k.def.name, time: est(k), place: i + 1, isPlayer: k.isPlayer, points: POINTS[i] || 0, color: hexCss(k.def.accent) }));
  const place = rows.findIndex(r => r.isPlayer) + 1, bestLap = R.sections ? (p.finished ? p.lapTimes.reduce((a, b) => a + b, 0) : 0) : p.lapTimes.length ? Math.min.apply(null, p.lapTimes) : 0; // a mega map's best is its whole run
  const base = R.tt ? (R.newBest ? 60 : 20) : R.duel ? (place === 1 ? tune.nightmare_prize : 60) : (PAYOUT[place - 1] || 0);
  const prize = Math.round(base * (R.tt ? 1 : cls.pay) * tune.payout_scale * p.mods.credits), chips = Math.round(p.credits * p.mods.credits);
  const place2 = R.player2 ? rows.findIndex(r => r.id === 'p2') + 1 : 0;
  R.results = { place2, rows, place, time: p.finished ? p.finishTime : R.t, bestLap, lapTimes: p.lapTimes.slice(), prize, chips, total: prize + chips, won: !R.tt && place === 1, newBest: R.newBest, hits: p.hits, bonus: Math.round((p.mods.credits - 1) * 100) };
  state.gained = R.tt ? 'Best lap ' + fmtTime(bestLap) : 'Finished ' + ordinal(place) + ' of ' + rows.length;
  events.push({ type: 'finish', place, time: R.results.time });
  onRaceFinished(R.results);
}

function ordinal(n) { return n + (n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH'); }
function fmtTime(t) { if (!t && t !== 0) return '--:--.--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }

// ---- The camera: behind the kart, swinging late, widening with speed -------------------------
const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function camStep(dt, snap) { camOne(R.cam, R.focus, dt, snap, R.split ? IN1.look : IN.look); if (R.split) camOne(R.cam2, R.player2, dt, snap, IN2.look); }
function camOne(c, k, dt, snap, look) {
  const T = R.T;
  c.px = c.x; c.py = c.y; c.pz = c.z; c.plx = c.lx; c.ply = c.ly; c.plz = c.lz; c.pfov = c.fov;
  let x, y, z, lx, ly, lz, fov = tune.fov;
  if (R.demo || R.phase === 'done') { // an orbit: for the menus and the finish
    const a = k.h + Math.PI * 0.82 + Math.sin(R.clock * 0.17) * 1.3 + (R.phase === 'done' ? R.phaseT * 0.5 : 0), d = R.demo ? 11 : 8.5;
    x = k.x + Math.sin(a) * d; z = k.z + Math.cos(a) * d; y = k.y + (R.demo ? 3.6 + Math.sin(R.clock * 0.11) * 1.2 : 2.6); lx = k.x; ly = k.y + 0.9; lz = k.z; fov = 58;
    const seg = trackNearest(T, x, z, k.seg), s = T.pts[seg], lat = (x - s.x) * s.rx + (z - s.z) * s.rz, lim = T.wall - 1.2; // stay inside the walls
    if (Math.abs(lat) > lim) { const over = lat - Math.sign(lat) * lim; x -= s.rx * over; z -= s.rz * over; }
  } else {
    c.ch += angDiff(k.h - k.slip * tune.cam_drift_swing, c.ch) * (snap ? 1 : 1 - Math.exp(-tune.cam_lag * dt)); // in a drift the view swings toward where the nose points
    const a = c.ch + (look ? Math.PI : 0), dist = tune.cam_dist, fast = clamp(k.v / (k.stats.vmax || 1), 0, 1.3), boosted = k.boostT > 0 || k.burning || k.hardT > 0;
    x = k.x - Math.sin(a) * dist; z = k.z - Math.cos(a) * dist; y = k.y + tune.cam_height + Math.max(-1.5, k.air) * 0.7;
    lx = k.x + Math.sin(a) * 6; ly = k.y + 1.15 + Math.max(-4, k.air) * 0.8; lz = k.z + Math.cos(a) * 6;
    fov = tune.fov + (tune.fov_speed * fast * fast + (boosted ? tune.fov_boost : 0)) * (REDUCED_MOTION ? 0.25 : 1);
    if (R.phase === 'intro') { const e = 1 - R.phaseT / INTRO_TIME, q = e * e, s = T.pts[k.seg]; x += s.rx * 16 * q + s.tx * 22 * q; z += s.rz * 16 * q + s.tz * 22 * q; y += 10 * q; }
  }
  if (snap || !c.init) { c.x = x; c.y = y; c.z = z; c.lx = lx; c.ly = ly; c.lz = lz; c.fov = fov; c.init = true; c.px = x; c.py = y; c.pz = z; c.plx = lx; c.ply = ly; c.plz = lz; c.pfov = fov; return; }
  const kxz = R.demo || R.phase === 'done' ? Math.min(1, 2.5 * dt) : 1;
  c.x += (x - c.x) * kxz; c.z += (z - c.z) * kxz; c.y += (y - c.y) * Math.min(1, 9 * dt);
  c.lx += (lx - c.lx) * Math.min(1, 14 * dt); c.ly += (ly - c.ly) * Math.min(1, 10 * dt); c.lz += (lz - c.lz) * Math.min(1, 14 * dt);
  c.fov += (fov - c.fov) * Math.min(1, 5 * dt);
  if (c.shake > 0) c.shake = Math.max(0, c.shake - dt * 1.6);
}
