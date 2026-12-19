// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// What carries over between races: the save, what is owned and open, the garage, the shop's
// daily deals, the three lotteries and their fragments, part loads, the code 7103, Nightmare duels, and the flow of
// a Grand Prix from race to race to the podium.
'use strict';

const SAVE_KEY = 'overclock-gp-save-v1';
function defaultSave() {
  return {
    v: 2, credits: 0, wins: 0, races: 0, kart: 'vector', hero: 'jax', paint: 0,
    karts: ['vector', 'wasp', 'brick'], heroes: ['jax'], parts: [], equip: {},
    frags: { kart: {}, hero: {}, part: {} }, pity: { kart: 0, hero: 0, part: 0 }, dry: { kart: 0, hero: 0, part: 0 }, rolls: 0,
    paints: [0, 1, 2], up: { engine: 0, thrust: 0, grip: 0, cell: 0 }, trophies: {}, bestLap: {}, bestRace: {}, ghosts: {}, ttBest: {}, duels: {}, code: false, daily: null,
    p2kart: null, p2hero: null, career: { done: {}, rec: {} }, opts: { music: 0.55, sfx: 0.8, g: { preset: 'auto', fps: false }, rumble: true, touch: 'auto' },
  };
}
let SAVE = defaultSave();
const POOL = { kart: KARTS, hero: HEROES, part: PARTS }, OWN = { kart: 'karts', hero: 'heroes', part: 'parts' };
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && (s.v === 1 || s.v === 2)) { // a save from the first build carries over: credits, wins, cars, upgrades
      const d = defaultSave(); SAVE = Object.assign(d, s); SAVE.v = 2;
      for (const k of ['up', 'opts', 'frags', 'pity', 'dry']) SAVE[k] = Object.assign(defaultSave()[k], s[k] || {});
      if (s.opts && s.opts.gfx && !s.opts.g) SAVE.opts.g = { preset: s.opts.gfx === 'low' ? 'low' : 'auto', fps: false }; // the old HIGH or LOW
      delete SAVE.opts.gfx;
      for (const k of ['kart', 'hero', 'part']) SAVE.frags[k] = SAVE.frags[k] || {};
      for (const kind in OWN) SAVE[OWN[kind]] = (SAVE[OWN[kind]] || []).filter(id => POOL[kind].some(q => q.id === id));
      if (SAVE.code) { SAVE.karts = KARTS.map(k => k.id); SAVE.heroes = HEROES.map(h => h.id); SAVE.parts = PARTS.map(p => p.id); } // the code owns everything, whatever is added later
      if (!SAVE.karts.length) SAVE.karts = ['vector']; if (!SAVE.heroes.length) SAVE.heroes = ['jax'];
      if (!SAVE.karts.includes(SAVE.kart)) SAVE.kart = SAVE.karts[0]; if (!SAVE.heroes.includes(SAVE.hero)) SAVE.hero = SAVE.heroes[0];
    }
  } catch (e) { SAVE = defaultSave(); }
  applyOpts();
}
function storeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* private mode: play on without saving */ } }
function applyOpts() {
  CONFIG.music_volume.value = SAVE.opts.music; CONFIG.sfx_volume.value = SAVE.opts.sfx; sndVolumes();
  if (GFX.ok) GFX.applySettings(SAVE.opts.g);
}

// ---- What is owned and open ------------------------------------------------------------------
const price = p => Math.round(p * tune.price_scale);
const defOf = (kind, id) => POOL[kind].find(q => q.id === id);
function owned(kind, id) { return SAVE[OWN[kind]].includes(id); }
function kartOwned(id) { return owned('kart', id); }
function fragsOf(kind, id) { return SAVE.frags[kind][id] || 0; }
function classOpen(i) { return SAVE.code || SAVE.wins >= CLASSES[i].needWins; }
function cupOpen(i) {
  const c = CUPS[i]; if (i === 0 || SAVE.code) return true;
  if (SAVE.wins >= c.needWins) return true;
  return CLASSES.some(cl => SAVE.trophies[c.needTop3 + ':' + cl.id]);
}
function trackOpen(t) { return CUPS.some((c, i) => c.tracks.includes(t) && cupOpen(i)); }
function duelOpen(d) {
  if (SAVE.code) return true;
  if (d.needWins && SAVE.wins < d.needWins) return false;
  if (d.needDuel && !SAVE.duels[d.needDuel]) return false;
  if (d.needCup && !CLASSES.some(cl => SAVE.trophies[d.needCup + ':' + cl.id])) return false;
  return true;
}
function openList() { // what is open now, to tell the player what a race unlocked
  const a = [];
  CLASSES.forEach((c, i) => { if (classOpen(i)) a.push(c.name + ' CLASS'); });
  CUPS.forEach((c, i) => { if (cupOpen(i)) a.push(c.name); });
  DUELS.forEach(d => { if (duelOpen(d)) a.push('DUEL WITH ' + d.name); });
  return a;
}

// ---- Parts and their weight -------------------------------------------------------------------
function equipOf(kartId) { return SAVE.equip[kartId] || {}; }
function loadOf(kartId) { const eq = equipOf(kartId); let w = 0; for (const s of SLOTS) if (eq[s]) w += defOf('part', eq[s]).weight; return w; }
function togglePart(partId) { // bolt a part onto the car in use, or take it off; a car never carries more than its load
  const p = defOf('part', partId), kart = defOf('kart', SAVE.kart), eq = SAVE.equip[kart.id] || (SAVE.equip[kart.id] = {});
  if (eq[p.slot] === partId) { delete eq[p.slot]; storeSave(); return 'off'; }
  const load = loadOf(kart.id) - (eq[p.slot] ? defOf('part', eq[p.slot]).weight : 0) + p.weight;
  if (load > kart.load) return 'heavy';
  eq[p.slot] = partId; storeSave(); return 'on';
}
// Everything the player's driver and bolted parts change, as one record the race reads.
const BASE_MODS = Object.freeze({ speed: 1, accel: 1, turn: 1, cell: 1, credits: 1, boost: 1, charge: 1, spin: 1, magnet: 1, luck: 0, slip: 1, near: 1, bump: 1, ram: 0, weight: 0, start: false, shield: false, item: false, offroad: false, stun: false, trick: 1, wade: false, load: 0 });
function playerMods(kartId, heroId) {
  const m = Object.assign({}, BASE_MODS), eq = equipOf(kartId), hero = defOf('hero', heroId);
  const apply = fx => { for (const k in fx) { if (typeof fx[k] === 'number') m[k] += fx[k]; else m[k] = m[k] || fx[k]; } };
  if (hero) apply(hero.fx); for (const s of SLOTS) if (eq[s]) apply(defOf('part', eq[s]).fx);
  m.load = loadOf(kartId); m.spin = Math.max(0.3, m.spin); m.bump = Math.max(0, m.bump);
  return m;
}

// ---- The garage ---------------------------------------------------------------------------
// Normal cars, drivers and parts are bought outright; anything rarer comes from a lottery.
function take(kind, id) { // returns what happened: equip | buy | poor | lottery | duel
  const d = defOf(kind, id);
  if (owned(kind, id)) { if (kind === 'kart') SAVE.kart = id; else if (kind === 'hero') SAVE.hero = id; else return togglePart(id); storeSave(); return 'equip'; }
  if (d.duel) return 'duel';
  if (d.rarity !== 'normal' || d.price == null) return 'lottery';
  if (SAVE.credits < price(d.price)) return 'poor';
  SAVE.credits -= price(d.price); SAVE[OWN[kind]].push(id); if (kind === 'kart') SAVE.kart = id; else if (kind === 'hero') SAVE.hero = id; storeSave(); return 'buy';
}
function buyUpgrade(id) {
  const lv = SAVE.up[id]; if (lv >= UPGRADE_PRICES.length) return 'max';
  if (SAVE.credits < price(UPGRADE_PRICES[lv])) return 'poor';
  SAVE.credits -= price(UPGRADE_PRICES[lv]); SAVE.up[id] = lv + 1; storeSave(); return 'buy';
}
function buyPaint(i) {
  if (SAVE.paints.includes(i)) { SAVE.paint = i; storeSave(); return 'equip'; }
  if (SAVE.credits < price(PAINTS[i].price)) return 'poor';
  SAVE.credits -= price(PAINTS[i].price); SAVE.paints.push(i); SAVE.paint = i; storeSave(); return 'buy';
}
function tryCode(code) { // 7103 owns every car, driver, part, paint and upgrade and opens every class, cup and duel
  if (code !== UNLOCK_CODE) return false;
  SAVE.code = true; SAVE.karts = KARTS.map(k => k.id); SAVE.heroes = HEROES.map(h => h.id); SAVE.parts = PARTS.map(p => p.id); SAVE.paints = PAINTS.map((p, i) => i);
  UPGRADES.forEach(u => { SAVE.up[u.id] = UPGRADE_PRICES.length; }); storeSave(); events.push({ type: 'unlock-all' });
  return true;
}
function paintHex() { const p = PAINTS[SAVE.paint]; return p && p.hex != null ? p.hex : null; }

// ---- The lotteries ----------------------------------------------------------------------------
// One roll: a rarity by the banner's odds, then one thing of that rarity. It pays fragments
// toward that thing, or credits back when it is already owned. Every tenth roll without an
// epic is made epic; a roll at the banner's pity count is its top rarity.
const rollCost = n => Math.round(price(tune.lottery_cost) * n * (n >= 10 ? tune.lottery_ten_discount : 1));
function rollOnce(kind) {
  const b = BANNERS[kind]; SAVE.pity[kind]++; SAVE.dry[kind]++; SAVE.rolls++;
  let rar = 'normal', r = rng() * 100;
  for (const id in b.odds) { r -= b.odds[id]; if (r < 0) { rar = id; break; } }
  if (SAVE.dry[kind] >= 10 && RAR[rar].rank < RAR.epic.rank) rar = 'epic';
  if (SAVE.pity[kind] >= b.pity) rar = b.top;
  if (RAR[rar].rank >= RAR.epic.rank) SAVE.dry[kind] = 0;
  if (rar === b.top) SAVE.pity[kind] = 0;
  const pool = POOL[kind].filter(d => d.rarity === rar && !d.duel), d = pool[Math.floor(rng() * pool.length)], R0 = RAR[rar];
  const out = { kind, def: d, rarity: rar, dupe: 0, got: 0, have: 0, need: R0.need, unlocked: false };
  if (owned(kind, d.id)) { out.dupe = R0.dupe; SAVE.credits += R0.dupe; }
  else {
    out.got = tune.lottery_fragments; const have = Math.min(R0.need, fragsOf(kind, d.id) + out.got); SAVE.frags[kind][d.id] = have; out.have = have;
    if (have >= R0.need) { SAVE[OWN[kind]].push(d.id); out.unlocked = true; }
  }
  return out;
}
function roll(kind, n) { // returns the results, or null when the credits fall short
  const cost = rollCost(n); if (SAVE.credits < cost) return null;
  SAVE.credits -= cost; const res = []; for (let i = 0; i < n; i++) res.push(rollOnce(kind));
  storeSave(); events.push({ type: 'roll', kind, n });
  return res;
}

// ---- The shop's daily deals -------------------------------------------------------------------
// Six things for sale outright, new each day: two cars, two drivers, two parts, none above
// epic. The day's number seeds the pick, so the stock is the same all day and changes at
// midnight; it is the one place the game reads the calendar.
function today() { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
function dailyStock() {
  const day = today(); if (SAVE.daily && SAVE.daily.day === day) return SAVE.daily;
  const r = mulberry(day * 9973 + 17), items = [];
  for (const kind of DAILY_KINDS) {
    let rar = 'normal', q = r() * 100; for (const id in DAILY_ODDS) { q -= DAILY_ODDS[id]; if (q < 0) { rar = id; break; } }
    const pool = POOL[kind].filter(d => d.rarity === rar && !d.duel && !items.some(it => it.kind === kind && it.id === d.id)), d = pool[Math.floor(r() * pool.length)];
    items.push({ kind, id: d.id, price: DAILY_PRICES[kind][rar] });
  }
  SAVE.daily = { day, items }; storeSave(); return SAVE.daily;
}
function buyDaily(i) { // returns owned | poor | buy
  const it = dailyStock().items[i]; if (owned(it.kind, it.id)) return 'owned';
  if (SAVE.credits < price(it.price)) return 'poor';
  SAVE.credits -= price(it.price); SAVE[OWN[it.kind]].push(it.id); storeSave(); events.push({ type: 'daily', id: it.id }); return 'buy';
}
function dailyClock() { const d = new Date(), left = 86400 - (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()), p = n => (n < 10 ? '0' : '') + n; return p(Math.floor(left / 3600)) + ':' + p(Math.floor(left / 60) % 60) + ':' + p(left % 60); }

// ---- Running a race, a cup, a duel ------------------------------------------------------------
let GP = null;      // the cup in progress: { cup, cls, race, points, racers, done }
let LAST = null;    // the last race's set-up, to run it again
function p2Pick() { const k = SAVE.p2kart && owned('kart', SAVE.p2kart) ? SAVE.p2kart : (SAVE.karts.find(id => id !== SAVE.kart) || SAVE.kart), h = SAVE.p2hero && owned('hero', SAVE.p2hero) ? SAVE.p2hero : SAVE.hero; return { kartId: k, heroId: h }; }
function startRace(mode, cls, trackOrCup) {
  const base = { cls, kartId: SAVE.kart, heroId: SAVE.hero, paint: SAVE.paint };
  if (mode === 'versus') base.p2 = p2Pick();
  base.weather = (typeof UI !== 'undefined' && UI.setup.weather) || 'auto'; // a cup with AUTO rolls its own each race // two players: the second picks their own car and driver
  if (mode === 'gp') { GP = { cup: trackOrCup, cls, race: 0, points: {}, racers: null, done: null }; LAST = Object.assign({ mode, track: CUPS[trackOrCup].tracks[0] }, base); }
  else { GP = null; LAST = Object.assign({ mode, track: trackOrCup }, base); }
  newRace(LAST); scene = 'play';
  if (GP) { GP.racers = R.karts.map(k => k.racer); GP.racers.forEach(r => { GP.points[r.rid] = 0; }); }
}
function startDuel(i) {
  const d = DUELS[i]; GP = null;
  LAST = { mode: 'duel', duel: i, track: d.track, cls: d.cls, kartId: SAVE.kart, heroId: SAVE.hero, paint: SAVE.paint };
  newRace(LAST); scene = 'play';
}
// ---- Career ---------------------------------------------------------------------------------
const careerList = () => { const out = []; CAREER.forEach((t, ti) => t.events.forEach((ev, ei) => out.push({ ti, ei, t, ev, key: ti + '.' + ei }))); return out; };
function careerOpen(ti, ei) { const L = careerList(), i = L.findIndex(q => q.ti === ti && q.ei === ei); return i === 0 || !!SAVE.career.done[L[i - 1].key]; }
function careerGoal(ev) { return ev.type === 'race' ? (ev.place === 1 ? 'WIN THE RACE' : 'FINISH IN THE TOP ' + ev.place) : ev.type === 'rival' ? 'FINISH AHEAD OF ' + ev.rivals.map(id => RIVALS[id].name).join(' AND ') : ev.type === 'ta' ? 'A LAP UNDER ' + fmtTime(ev.target) : 'WIN THE FINAL'; }
function rivalLine(rv) { const r = SAVE.career.rec[rv.id] || [0, 0]; return r[0] + r[1] === 0 ? rv.meet : r[1] > r[0] ? rv.ahead : r[0] > r[1] ? rv.behind : rv.ahead; } // rec: [your wins, their wins]
function startCareer(ti, ei) {
  const t = CAREER[ti], ev = t.events[ei]; GP = null;
  LAST = { mode: ev.type === 'ta' ? 'tt' : 'quick', track: ev.track, cls: t.cls, kartId: SAVE.kart, heroId: SAVE.hero, paint: SAVE.paint, career: { ti, ei } };
  newRace(LAST); scene = 'play';
}
function careerPrize(t) { // a tier's prize: a car or driver you do not own yet, or credits if you own them all
  const p = t.prize, kind = p.kind, pool = POOL[kind].filter(q => p.id ? q.id === p.id : q.rarity === p.rarity).filter(q => !owned(kind, q.id));
  if (!pool.length) { const cr = Math.round(2000 * tune.payout_scale); SAVE.credits += cr; return cr + ' CR'; }
  const q = pool[0]; SAVE[OWN[kind]].push(q.id); return q.name;
}
function careerResult(res) {
  const { ti, ei } = R.cfg.career, t = CAREER[ti], ev = t.events[ei], key = ti + '.' + ei, me = res.rows.findIndex(r => r.isPlayer);
  const passed = ev.type === 'race' ? res.place <= ev.place : ev.type === 'ta' ? res.bestLap > 0 && res.bestLap <= ev.target : ev.type === 'boss' ? res.place === 1 : ev.rivals.every(id => res.rows.findIndex(r => r.id === 'rival:' + id) > me);
  const out = { passed, goal: careerGoal(ev), prize: 0, unlock: null, line: null, who: null, first: false };
  for (const id of (ev.type === 'ta' ? [] : ev.rivals || [])) { // every rival in the race keeps score against you
    const rv = RIVALS[id], ahead = res.rows.findIndex(r => r.id === 'rival:' + id) > me, rec = SAVE.career.rec[id] || (SAVE.career.rec[id] = [0, 0]); rec[ahead ? 0 : 1]++;
    if (!out.who || rv.boss) { out.who = rv; out.line = ahead ? rv.beat : rv.won; }
  }
  if (passed && !SAVE.career.done[key]) {
    SAVE.career.done[key] = true; out.first = true; out.prize = Math.round(ev.reward * tune.payout_scale); SAVE.credits += out.prize;
    if (t.events.every((e, i) => SAVE.career.done[ti + '.' + i])) out.unlock = careerPrize(t);
  }
  res.career = out;
}
function openCareer() { const L = careerList(), next = L.findIndex(q => !SAVE.career.done[q.key]); UI.focus.career = 1 + (next < 0 ? L.length - 1 : next); sfx('ok'); scene = 'career'; }

function onRaceFinished(res) { // called by the race when the flag falls
  const before = openList(), key = R.def.id + ':' + R.cfg.cls;
  SAVE.credits += res.total; SAVE.races++; if (res.won) SAVE.wins++;
  if (!R.tt && R.player.finished && (!SAVE.bestRace[key] || res.time < SAVE.bestRace[key])) SAVE.bestRace[key] = res.time;
  if (res.bestLap && (!SAVE.bestLap[key] || res.bestLap < SAVE.bestLap[key])) SAVE.bestLap[key] = res.bestLap;
  if (GP) res.rows.forEach(r => { GP.points[r.id] += r.points; });
  if (R.duel && res.won) { // the Nightmare driver's car is the prize
    const d = R.duel, car = defOf('kart', d.car); SAVE.duels[d.id] = true;
    if (!owned('kart', car.id)) { SAVE.karts.push(car.id); res.prizeCar = car.name; }
  }
  if (R.cfg.career) careerResult(res);
  res.unlocks = openList().filter(x => !before.includes(x));
  if (GP && GP.race === CUPS[GP.cup].tracks.length - 1) finishCup();
  storeSave(); UI.focus.results = 0; scene = 'results';
}
function finishCup() {
  const before = openList(), cup = CUPS[GP.cup], cls = CLASSES[GP.cls];
  const table = GP.racers.map(r => ({ id: r.rid, name: r.name, kart: defOf('kart', r.kartId).name, points: GP.points[r.rid], isPlayer: r.isPlayer, color: hexCss(defOf('kart', r.kartId).accent) })).sort((a, b) => b.points - a.points || (a.isPlayer ? -1 : 1));
  const rank = table.findIndex(r => r.isPlayer) + 1, key = cup.id + ':' + cls.id, bonus = rank <= 3 ? Math.round(CUP_BONUS[rank - 1] * cls.pay * tune.payout_scale) : 0;
  if (rank <= 3 && (!SAVE.trophies[key] || rank < SAVE.trophies[key])) SAVE.trophies[key] = rank;
  SAVE.credits += bonus;
  const champion = CUPS.every(c => SAVE.trophies[c.id + ':apex'] === 1);
  GP.done = { table, rank, bonus, champion, unlocks: openList().filter(x => !before.includes(x)) };
  if (champion) { state.goal = true; events.push({ type: 'champion' }); }
}
function resultsContinue(again) {
  const mine = { kartId: SAVE.kart, heroId: SAVE.hero, paint: SAVE.paint };
  if (GP && !GP.done) { // on to the cup's next race, the points leader on pole
    GP.race++; const field = GP.racers.slice().sort((a, b) => GP.points[b.rid] - GP.points[a.rid]);
    LAST = Object.assign({}, LAST, { track: CUPS[GP.cup].tracks[GP.race], field });
    newRace(LAST); scene = 'play';
  } else if (GP && GP.done) { UI.focus.cup = 0; scene = 'cup'; }
  else if (again) { newRace(Object.assign({}, LAST, mine)); scene = 'play'; }
  else if (LAST && LAST.career) { endRace(); openCareer(); } // back to the career ladder
  else toMenu();
}
function toMenu() { GP = null; if (R) endRace(); scene = 'menu'; } // home: the garage floor, no race running
