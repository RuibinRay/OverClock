// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// The game's tables: classes, rarities, cars, drivers, parts, lotteries, duels, paints, upgrades, items, cups and tracks. Scalars a
// designer would tune live in config.js; these are the lists the game is made of.
'use strict';

const CLASSES = [
  { id: 'street', name: 'STREET', speedKey: null, skillKey: 'ai_skill_street', pay: 1, needWins: 0 },
  { id: 'pro', name: 'PRO', speedKey: 'class_pro_speed', skillKey: 'ai_skill_pro', pay: 1.5, needWins: 2 },
  { id: 'apex', name: 'APEX', speedKey: 'class_apex_speed', skillKey: 'ai_skill_apex', pay: 2, needWins: 6 },
];

// Rarities, lowest to highest. need: fragments to unlock one. dupe: credits back for a
// fragment roll on something already owned.
const RARITIES = [
  { id: 'normal', name: 'NORMAL', color: '#c9d3e6', need: 5, dupe: 30 },
  { id: 'rare', name: 'RARE', color: '#4da3ff', need: 10, dupe: 60 },
  { id: 'epic', name: 'EPIC', color: '#c05cff', need: 15, dupe: 120 },
  { id: 'mystical', name: 'MYSTICAL', color: '#ff4d8d', need: 20, dupe: 250 },
  { id: 'legendary', name: 'LEGENDARY', color: '#ffc83d', need: 25, dupe: 500 },
];
const RAR = {}; RARITIES.forEach((r, i) => { r.rank = i; RAR[r.id] = r; });

// The forty-two cars. Stats run 1 to 10, banded by rarity (normal 1-6, rare 2-7, epic 3-8, mystical 4-9,
// legendary 6-10); weight is a trait, 2 to 10, not better or worse. Legendaries are tuned by hand. load: the most accessory weight the car can carry.
// Normal cars are bought; rare to mystical come from the car lottery; each legendary is
// won from a Nightmare driver.
const KARTS = [
  { id: 'vector', name: 'VECTOR', rarity: 'normal', blurb: 'Balanced wedge. Does everything well.', speed: 4, accel: 4, handling: 4, weight: 6, load: 8, price: 0, paint: 0xff2bd6, accent: 0x19e3ff },
  { id: 'wasp', name: 'WASP', rarity: 'normal', blurb: 'Light dart. Quick off the line, easy to shove.', speed: 2, accel: 6, handling: 6, weight: 2, load: 5, price: 0, paint: 0xffd21f, accent: 0xff5a1f },
  { id: 'brick', name: 'BRICK', rarity: 'normal', blurb: 'Six-wheel hauler. Slow to wake, hard to move.', speed: 5, accel: 2, handling: 2, weight: 10, load: 12, price: 0, paint: 0x3d7bff, accent: 0xfff06b },
  { id: 'scrap', name: 'SCRAP', rarity: 'normal', blurb: 'Junkyard pickup. Tough, cheap, carries a lot.', speed: 4, accel: 4, handling: 2, weight: 8, load: 11, price: 350, paint: 0x9a6a36, accent: 0xff7a1f },
  { id: 'pod', name: 'POD', rarity: 'normal', blurb: 'Bubble runabout. Nimble and forgiving.', speed: 2, accel: 5, handling: 5, weight: 4, load: 6, price: 350, paint: 0x35d0f2, accent: 0xffffff },
  { id: 'halo', name: 'HALO', rarity: 'rare', blurb: 'Hover pod on three ring thrusters. Turns on a coin.', speed: 5, accel: 6, handling: 6, weight: 4, load: 7, paint: 0x35f2a4, accent: 0xffffff },
  { id: 'kite', name: 'KITE', rarity: 'rare', blurb: 'Delta trike. Sharp launch, honest top end.', speed: 6, accel: 6, handling: 5, weight: 4, load: 7, paint: 0xff7a1f, accent: 0x19e3ff },
  { id: 'rhino', name: 'RHINO', rarity: 'rare', blurb: 'Ram-nose buggy with a roll cage. Wins every shove.', speed: 5, accel: 5, handling: 5, weight: 10, load: 13, paint: 0xd92b2b, accent: 0xffb020 },
  { id: 'stingray', name: 'STINGRAY', rarity: 'rare', blurb: 'Flat manta deck. Glides through fast bends.', speed: 6, accel: 5, handling: 6, weight: 6, load: 8, paint: 0x2b4dff, accent: 0x35f2a4 },
  { id: 'javelin', name: 'JAVELIN', rarity: 'rare', blurb: 'Dragster. Brutal on a straight, wide in a corner.', speed: 7, accel: 5, handling: 3, weight: 6, load: 8, paint: 0xf2f2f2, accent: 0xff2b4d },
  { id: 'mantis', name: 'MANTIS', rarity: 'epic', blurb: 'Needle-nose sprinter with two wings.', speed: 8, accel: 6, handling: 6, weight: 6, load: 8, paint: 0x9b4dff, accent: 0x7dff5a },
  { id: 'tarantula', name: 'TARANTULA', rarity: 'epic', blurb: 'Eight wheels on eight legs. Grips anything.', speed: 6, accel: 7, handling: 8, weight: 8, load: 11, paint: 0x23232e, accent: 0xff2bd6 },
  { id: 'cobra', name: 'COBRA', rarity: 'epic', blurb: 'Hooded muscle. Strikes off every corner.', speed: 7, accel: 8, handling: 6, weight: 6, load: 9, paint: 0x2fa84f, accent: 0xffd21f },
  { id: 'monolith', name: 'MONOLITH', rarity: 'epic', blurb: 'A hovering slab. Heavy, steady, unmoved.', speed: 7, accel: 6, handling: 7, weight: 10, load: 14, paint: 0x39415a, accent: 0x19e3ff },
  { id: 'specter', name: 'SPECTER', rarity: 'mystical', blurb: 'Twin-hull prototype. Fast and sure-footed.', speed: 9, accel: 8, handling: 8, weight: 6, load: 9, paint: 0xe9eef5, accent: 0xff2b4d },
  { id: 'seraph', name: 'SERAPH', rarity: 'mystical', blurb: 'Winged hover craft under a halo.', speed: 8, accel: 9, handling: 9, weight: 4, load: 8, paint: 0xfff0c8, accent: 0xffc83d },
  { id: 'leviathan', name: 'LEVIATHAN', rarity: 'mystical', blurb: 'Armoured eight-wheeler. Carries an arsenal.', speed: 9, accel: 7, handling: 7, weight: 10, load: 16, paint: 0x1f3a5f, accent: 0x19e3ff },
  { id: 'reaper', name: 'REAPER', rarity: 'legendary', blurb: 'Black hot rod with scythe blades. Won from Nightmare Vex.', speed: 10, accel: 9, handling: 7, weight: 7, load: 18, duel: 'vex', paint: 0x121218, accent: 0xff2030 },
  { id: 'oni', name: 'ONI', rarity: 'legendary', blurb: 'Horned demon muscle. Won from Nightmare Kage.', speed: 9, accel: 8, handling: 10, weight: 9, load: 20, duel: 'kage', paint: 0xb01020, accent: 0xffc83d },
  { id: 'eclipse', name: 'ECLIPSE', rarity: 'legendary', blurb: 'A pod slung between two ring wheels. Won from Nightmare Null.', speed: 10, accel: 10, handling: 8, weight: 5, load: 18, duel: 'null', paint: 0x15151f, accent: 0xb84dff },
  // The second twenty.
  { id: 'comet', name: 'COMET', rarity: 'normal', blurb: 'Two wheels and a long fairing. Darts through gaps.', speed: 4, accel: 5, handling: 5, weight: 2, load: 4, price: 400, paint: 0xff5a8a, accent: 0xffffff },
  { id: 'mule', name: 'MULE', rarity: 'normal', blurb: 'Delivery van with a roof rack. Slow, and carries the shop.', speed: 2, accel: 4, handling: 4, weight: 8, load: 13, price: 400, paint: 0xf2f2f2, accent: 0xffb020 },
  { id: 'dune', name: 'DUNE', rarity: 'normal', blurb: 'Open-frame buggy on fat rear tyres.', speed: 4, accel: 5, handling: 4, weight: 4, load: 7, price: 550, paint: 0xe8b84a, accent: 0x19e3ff },
  { id: 'tuk', name: 'TUK', rarity: 'normal', blurb: 'Three-wheel taxi under a canopy. Turns in its own length.', speed: 2, accel: 5, handling: 6, weight: 4, load: 6, price: 550, paint: 0x2fa86a, accent: 0xffd21f },
  { id: 'bison', name: 'BISON', rarity: 'rare', blurb: 'Monster truck. Rides high and shrugs off shoves.', speed: 5, accel: 5, handling: 3, weight: 10, load: 14, paint: 0x7a3fa0, accent: 0x7dff5a },
  { id: 'arrow', name: 'ARROW', rarity: 'rare', blurb: 'Open-wheel racer with a wing at each end.', speed: 7, accel: 5, handling: 6, weight: 4, load: 6, paint: 0xe0102f, accent: 0xffffff },
  { id: 'glider', name: 'GLIDER', rarity: 'rare', blurb: 'A hover board with two tail fins. Light as air.', speed: 5, accel: 6, handling: 7, weight: 2, load: 5, paint: 0x19b8e3, accent: 0xff2bd6 },
  { id: 'dozer', name: 'DOZER', rarity: 'rare', blurb: 'Tracked bulldozer. Its blade clears a path.', speed: 3, accel: 5, handling: 5, weight: 10, load: 15, paint: 0xffb020, accent: 0xff5a1f },
  { id: 'sidecar', name: 'SIDECAR', rarity: 'rare', blurb: 'A bike and its sidecar. Lopsided and quick.', speed: 6, accel: 6, handling: 5, weight: 4, load: 8, paint: 0x2a5fb3, accent: 0xffd21f },
  { id: 'scorpion', name: 'SCORPION', rarity: 'epic', blurb: 'Low and clawed, with a stinger arched over the driver.', speed: 7, accel: 7, handling: 7, weight: 6, load: 10, paint: 0xc94a1f, accent: 0x7dff5a },
  { id: 'zeppelin', name: 'ZEPPELIN', rarity: 'epic', blurb: 'A gondola under a gas bag. Floats where others bounce.', speed: 6, accel: 6, handling: 8, weight: 4, load: 9, paint: 0xd8dde6, accent: 0xff7a1f },
  { id: 'sledge', name: 'SLEDGE', rarity: 'epic', blurb: 'A rocket on skids. Do not ask it to turn.', speed: 8, accel: 8, handling: 4, weight: 6, load: 8, paint: 0xf2f2f2, accent: 0xff2030 },
  { id: 'trident', name: 'TRIDENT', rarity: 'epic', blurb: 'Three spears for a nose.', speed: 8, accel: 6, handling: 7, weight: 6, load: 9, paint: 0x1f8a8a, accent: 0xffc83d },
  { id: 'orbit', name: 'ORBIT', rarity: 'epic', blurb: 'A pod inside one great turning ring.', speed: 7, accel: 7, handling: 7, weight: 6, load: 10, paint: 0x23232e, accent: 0x19e3ff },
  { id: 'phoenix', name: 'PHOENIX', rarity: 'mystical', blurb: 'Swept wings and a tail of fire.', speed: 9, accel: 8, handling: 8, weight: 4, load: 9, paint: 0xff5a1f, accent: 0xffd21f },
  { id: 'kraken', name: 'KRAKEN', rarity: 'mystical', blurb: 'A dome with two great eyes, trailing six arms.', speed: 8, accel: 8, handling: 9, weight: 8, load: 12, paint: 0x3a1a5a, accent: 0x35f2a4 },
  { id: 'titan', name: 'TITAN', rarity: 'mystical', blurb: 'A turret on four armoured spheres. Carries anything.', speed: 8, accel: 7, handling: 8, weight: 10, load: 18, paint: 0x4a5a3a, accent: 0xffb020 },
  { id: 'mirage', name: 'MIRAGE', rarity: 'mystical', blurb: 'Cut from crystal. Half of it is not there.', speed: 9, accel: 9, handling: 8, weight: 4, load: 8, paint: 0x9fe8ff, accent: 0xff2bd6 },
  { id: 'hydra', name: 'HYDRA', rarity: 'legendary', blurb: 'Three heads, one appetite. Won from Nightmare Talon.', speed: 9, accel: 10, handling: 8, weight: 10, load: 20, duel: 'talon', paint: 0x1f5a2a, accent: 0xffc83d },
  { id: 'singularity', name: 'SINGULARITY', rarity: 'legendary', blurb: 'A black core between two turning rings. Won from Nightmare Zero.', speed: 10, accel: 8, handling: 10, weight: 7, load: 19, duel: 'zero', paint: 0x0a0a12, accent: 0xffffff },
  // Two legendaries modelled from a picture by image-to-3D (assets/hypercars.js), not built from parts.
  { id: 'nimbus', name: 'NIMBUS', rarity: 'legendary', blurb: 'Pearl and gold, shaped like weather. Won from Nightmare Wraith.', speed: 10, accel: 9, handling: 9, weight: 3, load: 17, duel: 'wraith', paint: 0xf2ecdc, accent: 0x19e3ff },
  { id: 'obsidian', name: 'OBSIDIAN', rarity: 'legendary', blurb: 'Volcanic glass with fire in the seams. Won from Nightmare Vanta.', speed: 10, accel: 10, handling: 7, weight: 9, load: 20, duel: 'vanta', paint: 0x0c0c10, accent: 0xff2030 },
];

// Effects a driver or a part can carry. Numbers add to a multiplier of 1 (0.15 is +15%);
// true switches a perk on. speed, accel, turn, cell (battery charge), credits, boost (boost
// power), charge (drift charge speed), spin (time spun out: negative is shorter), magnet
// (chip reach), luck (item rolls as if this many places back), slip (slipstream pull), near
// (near-miss charge), bump (speed you lose in a shove: negative is less), ram (speed a rival
// loses), weight (shove weight), start (always a perfect start), shield (a Firewall at the
// start), item (a random item at the start), offroad (no slowdown on the grate), stun (a
// hard shove spins the rival), trick (the boost a ramp trick pays), wade (rivers and lava do
// not slow you).
const FX_TEXT = {
  speed: v => 'TOP SPEED ' + pc(v), accel: v => 'ACCELERATION ' + pc(v), turn: v => 'HANDLING ' + pc(v), cell: v => 'BATTERY CHARGE ' + pc(v),
  credits: v => 'CREDITS EARNED ' + pc(v), boost: v => 'BOOST POWER ' + pc(v), charge: v => 'DRIFT CHARGE ' + pc(v), spin: v => 'SPIN-OUT TIME ' + pc(v),
  magnet: v => 'CHIP REACH ' + pc(v), luck: v => 'BETTER ITEMS', slip: v => 'SLIPSTREAM ' + pc(v), near: v => 'NEAR-MISS CHARGE ' + pc(v),
  bump: v => 'SPEED LOST IN SHOVES ' + pc(v), ram: v => 'RIVALS LOSE ' + pc(v) + ' IN SHOVES', weight: v => 'SHOVE WEIGHT +' + v,
  trick: v => 'TRICK BOOST ' + pc(v), wade: () => 'NO SLOWDOWN IN RIVERS AND LAVA',
  start: () => 'PERFECT START EVERY RACE', shield: () => 'STARTS WITH A FIREWALL', item: () => 'STARTS WITH AN ITEM', offroad: () => 'NO SLOWDOWN ON THE GRATE', stun: () => 'HARD SHOVES SPIN RIVALS',
};
function pc(v) { return (v > 0 ? '+' : '') + Math.round(v * 100) + '%'; }
function fxLines(fx) { return Object.keys(fx).map(k => FX_TEXT[k](fx[k])); }

// The forty drivers. look: helmet colour, visor colour and the crest that sets the outline.
const HEROES = [
  { id: 'jax', name: 'JAX', rarity: 'normal', blurb: 'Street courier. Counts every chip.', fx: { credits: 0.05 }, price: 0, look: { helmet: 0xf4f4f8, visor: 0x19e3ff, crest: 'none' } },
  { id: 'pixel', name: 'PIXEL', rarity: 'normal', blurb: 'Scavenger with a magnet glove.', fx: { magnet: 0.4 }, price: 300, look: { helmet: 0x35d0f2, visor: 0xffffff, crest: 'antenna' } },
  { id: 'bolt', name: 'BOLT', rarity: 'normal', blurb: 'Drag-strip kid. Lives for the launch.', fx: { accel: 0.06 }, price: 300, look: { helmet: 0xffd21f, visor: 0x101018, crest: 'fin' } },
  { id: 'grip', name: 'GRIP', rarity: 'normal', blurb: 'Mountain-pass regular. Never lifts.', fx: { turn: 0.05 }, price: 300, look: { helmet: 0x7dff5a, visor: 0x101018, crest: 'goggles' } },
  { id: 'sparks', name: 'SPARKS', rarity: 'normal', blurb: 'Tyre-smoke artist.', fx: { charge: 0.1 }, price: 300, look: { helmet: 0xff7a1f, visor: 0xfff06b, crest: 'spikes' } },
  { id: 'tank', name: 'TANK', rarity: 'normal', blurb: 'Demolition derby veteran.', fx: { spin: -0.15 }, price: 300, look: { helmet: 0x6b7080, visor: 0xff2b4d, crest: 'jaw' } },
  { id: 'nyx', name: 'NYX', rarity: 'rare', blurb: 'Night-market fixer. Every race pays.', fx: { credits: 0.1 }, look: { helmet: 0x2a1a4a, visor: 0xff2bd6, crest: 'ears' } },
  { id: 'razor', name: 'RAZOR', rarity: 'rare', blurb: 'Quarter-mile assassin.', fx: { accel: 0.12 }, look: { helmet: 0xd92b2b, visor: 0xffffff, crest: 'fin' } },
  { id: 'echo', name: 'ECHO', rarity: 'rare', blurb: 'Runs on recycled current.', fx: { cell: 0.15 }, look: { helmet: 0x35f2a4, visor: 0x0a2a1a, crest: 'halo' } },
  { id: 'zip', name: 'ZIP', rarity: 'rare', blurb: 'Gone before the lights are.', fx: { start: true, accel: 0.05 }, look: { helmet: 0xffffff, visor: 0xff7a1f, crest: 'antenna' } },
  { id: 'atlas', name: 'ATLAS', rarity: 'rare', blurb: 'Immovable. Shoves cost nothing.', fx: { weight: 1, bump: -0.5 }, look: { helmet: 0x3d7bff, visor: 0xfff06b, crest: 'jaw' } },
  { id: 'volt', name: 'VOLT', rarity: 'epic', blurb: 'Overclocker. Hotter boosts.', fx: { boost: 0.08, cell: 0.1 }, look: { helmet: 0x9b4dff, visor: 0x7dff5a, crest: 'spikes' } },
  { id: 'ghost', name: 'GHOST', rarity: 'epic', blurb: 'Lives in your slipstream.', fx: { slip: 1, near: 1 }, look: { helmet: 0xe9eef5, visor: 0x8fb0ff, crest: 'plume' } },
  { id: 'kira', name: 'KIRA', rarity: 'epic', blurb: 'Syndicate bookkeeper. The house always wins.', fx: { credits: 0.15, magnet: 0.3 }, look: { helmet: 0xffc83d, visor: 0x101018, crest: 'ears' } },
  { id: 'oracle', name: 'ORACLE', rarity: 'epic', blurb: 'Knows what the next cube holds.', fx: { luck: 2 }, look: { helmet: 0x1fe0c8, visor: 0xffffff, crest: 'halo' } },
  { id: 'aura', name: 'AURA', rarity: 'mystical', blurb: 'Rides a line nobody else can see.', fx: { speed: 0.04, turn: 0.06 }, look: { helmet: 0xfff0c8, visor: 0xffc83d, crest: 'crown' } },
  { id: 'havoc', name: 'HAVOC', rarity: 'mystical', blurb: 'All throttle, all the time.', fx: { accel: 0.2, charge: 0.15 }, look: { helmet: 0xff2b4d, visor: 0xffd21f, crest: 'horns' } },
  { id: 'cipher', name: 'CIPHER', rarity: 'mystical', blurb: 'Hacks the grid before the start.', fx: { item: true, luck: 1 }, look: { helmet: 0x101018, visor: 0x35f2a4, crest: 'goggles' } },
  { id: 'zenith', name: 'ZENITH', rarity: 'legendary', blurb: 'The champion nobody has beaten twice.', fx: { speed: 0.05, accel: 0.1, credits: 0.15 }, look: { helmet: 0xffc83d, visor: 0xffffff, crest: 'crown' } },
  { id: 'nova', name: 'NOVA', rarity: 'legendary', blurb: 'Burns brighter and never spins for long.', fx: { boost: 0.12, cell: 0.25, spin: -0.3 }, look: { helmet: 0xff2bd6, visor: 0x19e3ff, crest: 'plume' } },
  // The second twenty.
  { id: 'dash', name: 'DASH', rarity: 'normal', blurb: 'Rooftop courier. Lives for air time.', fx: { trick: 0.3 }, price: 350, look: { helmet: 0xff5a8a, visor: 0xffffff, crest: 'wings' } },
  { id: 'moss', name: 'MOSS', rarity: 'normal', blurb: 'Preserve ranger. Knows every ford.', fx: { wade: true }, price: 350, look: { helmet: 0x4f7a3a, visor: 0xffd24a, crest: 'goggles' } },
  { id: 'rivet', name: 'RIVET', rarity: 'normal', blurb: 'Pit mechanic. Squeezes more from a cell.', fx: { cell: 0.08 }, price: 350, look: { helmet: 0xc9772a, visor: 0x19e3ff, crest: 'jaw' } },
  { id: 'lumen', name: 'LUMEN', rarity: 'normal', blurb: 'Sign painter. Shaves every wall.', fx: { near: 0.6 }, price: 350, look: { helmet: 0xfff06b, visor: 0xff2bd6, crest: 'halo' } },
  { id: 'brute', name: 'BRUTE', rarity: 'normal', blurb: 'Club doorman. Leans on people.', fx: { ram: 0.3 }, price: 350, look: { helmet: 0x4a4f5c, visor: 0xff7a1f, crest: 'tusks' } },
  { id: 'penny', name: 'PENNY', rarity: 'normal', blurb: 'Market trader. Nothing on the road is left behind.', fx: { credits: 0.06, magnet: 0.2 }, price: 450, look: { helmet: 0xb87333, visor: 0x7dff5a, crest: 'antenna' } },
  { id: 'flint', name: 'FLINT', rarity: 'rare', blurb: 'Strikes sparks from any corner.', fx: { charge: 0.18 }, look: { helmet: 0x2b2f3a, visor: 0xff5a1f, crest: 'spikes' } },
  { id: 'sable', name: 'SABLE', rarity: 'rare', blurb: 'A shadow on your bumper.', fx: { slip: 0.6, speed: 0.01 }, look: { helmet: 0x1a1030, visor: 0x8fb0ff, crest: 'fin' } },
  { id: 'gizmo', name: 'GIZMO', rarity: 'rare', blurb: 'Tunes the cubes from the cockpit.', fx: { luck: 1 }, look: { helmet: 0x35d0f2, visor: 0xffd21f, crest: 'dish' } },
  { id: 'dock', name: 'DOCK', rarity: 'rare', blurb: 'Crane operator. Moves freight, and you.', fx: { weight: 1, ram: 0.4 }, look: { helmet: 0x1f5fa8, visor: 0xffb020, crest: 'none' } },
  { id: 'skye', name: 'SKYE', rarity: 'rare', blurb: 'Stunt flyer. Every ramp is a stage.', fx: { trick: 0.5, accel: 0.04 }, look: { helmet: 0xdff4ff, visor: 0x35f2a4, crest: 'plume' } },
  { id: 'fang', name: 'FANG', rarity: 'epic', blurb: 'Raptor wrangler. Rivers and rough ground are home.', fx: { wade: true, offroad: true, turn: 0.04 }, look: { helmet: 0x2f6a3a, visor: 0xff3b5c, crest: 'mohawk' } },
  { id: 'blitz', name: 'BLITZ', rarity: 'epic', blurb: 'Gone at the green, and hotter on the boost.', fx: { start: true, boost: 0.06 }, look: { helmet: 0xffd21f, visor: 0x101018, crest: 'fin' } },
  { id: 'vesper', name: 'VESPER', rarity: 'epic', blurb: 'Casino heiress. Money and current both flow her way.', fx: { credits: 0.12, cell: 0.12 }, look: { helmet: 0x6a2fa0, visor: 0xffc83d, crest: 'ears' } },
  { id: 'onyx', name: 'ONYX', rarity: 'epic', blurb: 'Starts behind a shield and shrugs off hits.', fx: { shield: true, spin: -0.2 }, look: { helmet: 0x08080c, visor: 0x19e3ff, crest: 'spikes' } },
  { id: 'tempest', name: 'TEMPEST', rarity: 'mystical', blurb: 'Storm chaser. Faster in the air than on the ground.', fx: { speed: 0.03, charge: 0.2, trick: 0.5 }, look: { helmet: 0x5a7a9a, visor: 0xfff06b, crest: 'mohawk' } },
  { id: 'hex', name: 'HEX', rarity: 'mystical', blurb: 'Starts every race armed and shielded.', fx: { item: true, shield: true }, look: { helmet: 0x3a0a4a, visor: 0x7dff5a, crest: 'dish' } },
  { id: 'rex', name: 'REX', rarity: 'mystical', blurb: 'Wears the skull of the last thing that hit him.', fx: { ram: 0.8, stun: true, weight: 1 }, look: { helmet: 0xd9d2b4, visor: 0xff2030, crest: 'tusks' } },
  { id: 'solace', name: 'SOLACE', rarity: 'legendary', blurb: 'Calm in any weather, on any ground.', fx: { speed: 0.04, turn: 0.08, cell: 0.2, wade: true }, look: { helmet: 0xe9eef5, visor: 0x19e3ff, crest: 'crown' } },
  { id: 'paragon', name: 'PARAGON', rarity: 'legendary', blurb: 'The one the champions study.', fx: { accel: 0.15, boost: 0.1, luck: 2, trick: 0.6 }, look: { helmet: 0xffc83d, visor: 0xff2bd6, crest: 'wings' } },
];

// Accessories. slot: front, side, rear or top; one per slot. weight counts against the
// car's load. Normal parts are bought; the rest come from the parts lottery.
const SLOTS = ['front', 'side', 'rear', 'top'];
const PARTS = [
  { id: 'bullbar', name: 'BULL BAR', slot: 'front', rarity: 'normal', weight: 2, price: 200, blurb: 'A chrome bar for the nose.', fx: { weight: 1 } },
  { id: 'spikeram', name: 'SPIKE RAM', slot: 'front', rarity: 'rare', weight: 4, blurb: 'Five spikes on a plate.', fx: { ram: 0.6, bump: -0.3 } },
  { id: 'shockprow', name: 'SHOCK PROW', slot: 'front', rarity: 'epic', weight: 3, blurb: 'A live blade across the nose.', fx: { ram: 1, start: true } },
  { id: 'dragonmaw', name: 'DRAGON MAW', slot: 'front', rarity: 'legendary', weight: 5, blurb: 'Jaws that bite.', fx: { stun: true, bump: -0.6, weight: 1 } },
  { id: 'skirts', name: 'SIDE SKIRTS', slot: 'side', rarity: 'normal', weight: 1, price: 200, blurb: 'Carbon skirts for cleaner air.', fx: { turn: 0.04 } },
  { id: 'sawblades', name: 'SAW BLADES', slot: 'side', rarity: 'rare', weight: 3, blurb: 'Spinning discs at the flanks.', fx: { ram: 0.4, near: 1 } },
  { id: 'wingblades', name: 'WING BLADES', slot: 'side', rarity: 'epic', weight: 2, blurb: 'Swept blades that bite the air.', fx: { turn: 0.08, charge: 0.1 } },
  { id: 'phasefins', name: 'PHASE FINS', slot: 'side', rarity: 'mystical', weight: 2, blurb: 'Fins that skim over anything.', fx: { offroad: true, turn: 0.04 } },
  { id: 'sportwing', name: 'SPORT WING', slot: 'rear', rarity: 'normal', weight: 2, price: 200, blurb: 'A wing on two posts.', fx: { turn: 0.03, speed: 0.01 } },
  { id: 'thrusters', name: 'TWIN THRUSTERS', slot: 'rear', rarity: 'rare', weight: 3, blurb: 'Two jets where the bumper was.', fx: { accel: 0.1 } },
  { id: 'afterburner', name: 'AFTERBURNER', slot: 'rear', rarity: 'epic', weight: 4, blurb: 'One huge nozzle.', fx: { boost: 0.08 } },
  { id: 'quantum', name: 'QUANTUM DRIVE', slot: 'rear', rarity: 'mystical', weight: 4, blurb: 'A ring that bends the road ahead.', fx: { speed: 0.04, boost: 0.05 } },
  { id: 'antenna', name: 'ANTENNA ARRAY', slot: 'top', rarity: 'normal', weight: 1, price: 200, blurb: 'Pulls chips in from further out.', fx: { magnet: 0.6 } },
  { id: 'lightbar', name: 'LIGHT BAR', slot: 'top', rarity: 'rare', weight: 1, blurb: 'Sponsors pay for the glow.', fx: { credits: 0.08 } },
  { id: 'emitter', name: 'SHIELD EMITTER', slot: 'top', rarity: 'epic', weight: 3, blurb: 'Raises a Firewall on the grid.', fx: { shield: true } },
  { id: 'crown', name: 'CROWN OF THORNS', slot: 'top', rarity: 'legendary', weight: 3, blurb: 'Worn by whoever is hardest to stop.', fx: { spin: -0.4, credits: 0.1 } },
  // The second twenty: five more for each slot.
  { id: 'plow', name: 'SNOW PLOW', slot: 'front', rarity: 'normal', weight: 3, price: 220, blurb: 'An angled blade. Shoves cost less.', fx: { bump: -0.2 } },
  { id: 'sharkgrille', name: 'SHARK GRILLE', slot: 'front', rarity: 'rare', weight: 2, blurb: 'Two rows of teeth.', fx: { speed: 0.01, ram: 0.3 } },
  { id: 'winch', name: 'WINCH', slot: 'front', rarity: 'rare', weight: 2, blurb: 'Hauls chips in on a cable.', fx: { magnet: 0.5 } },
  { id: 'lancer', name: 'TWIN LANCES', slot: 'front', rarity: 'epic', weight: 3, blurb: 'Two long points, well ahead of you.', fx: { ram: 0.8, speed: 0.02 } },
  { id: 'aegis', name: 'AEGIS PLATE', slot: 'front', rarity: 'mystical', weight: 4, blurb: 'A hard-light shield on the nose.', fx: { shield: true, bump: -0.4 } },
  { id: 'steps', name: 'RUNNING BOARDS', slot: 'side', rarity: 'normal', weight: 1, price: 220, blurb: 'Chrome boards. A little more to lean on.', fx: { weight: 1 } },
  { id: 'nitropods', name: 'NITRO PODS', slot: 'side', rarity: 'rare', weight: 3, blurb: 'A tank on each flank.', fx: { cell: 0.12 } },
  { id: 'outriggers', name: 'OUTRIGGERS', slot: 'side', rarity: 'rare', weight: 2, blurb: 'Two small wheels that keep you upright.', fx: { turn: 0.06, spin: -0.1 } },
  { id: 'tesla', name: 'TESLA COILS', slot: 'side', rarity: 'epic', weight: 3, blurb: 'Crackling coils. Rivals feel it.', fx: { ram: 0.5, cell: 0.1 } },
  { id: 'angelwings', name: 'ANGEL WINGS', slot: 'side', rarity: 'legendary', weight: 2, blurb: 'Feathers of chrome and gold. Made for the air.', fx: { trick: 0.8, speed: 0.03 } },
  { id: 'spare', name: 'SPARE WHEEL', slot: 'rear', rarity: 'normal', weight: 2, price: 220, blurb: 'Back on the road sooner.', fx: { spin: -0.1 } },
  { id: 'ducktail', name: 'DUCKTAIL', slot: 'rear', rarity: 'rare', weight: 1, blurb: 'A lip of a spoiler.', fx: { speed: 0.02 } },
  { id: 'chute', name: 'DRAG CHUTE', slot: 'rear', rarity: 'rare', weight: 2, blurb: 'Packed and ready. Corners come easier.', fx: { turn: 0.05, charge: 0.08 } },
  { id: 'turbine', name: 'TURBINE', slot: 'rear', rarity: 'epic', weight: 4, blurb: 'A fan the size of a manhole.', fx: { accel: 0.12, boost: 0.04 } },
  { id: 'comettail', name: 'COMET TAIL', slot: 'rear', rarity: 'mystical', weight: 3, blurb: 'Five blades of light. Tricks pay more.', fx: { boost: 0.1, trick: 0.4 } },
  { id: 'roofrack', name: 'ROOF RACK', slot: 'top', rarity: 'normal', weight: 2, price: 220, blurb: 'Deliveries on the side.', fx: { credits: 0.04 } },
  { id: 'scoop', name: 'RAM AIR SCOOP', slot: 'top', rarity: 'rare', weight: 2, blurb: 'Feeds the motor cold air.', fx: { accel: 0.06 } },
  { id: 'dish', name: 'RADAR DISH', slot: 'top', rarity: 'rare', weight: 2, blurb: 'Reads the cubes before you reach them.', fx: { luck: 1 } },
  { id: 'snorkel', name: 'SNORKEL', slot: 'top', rarity: 'epic', weight: 2, blurb: 'Breathes above the water line.', fx: { wade: true, offroad: true } },
  { id: 'orbitals', name: 'ORBITAL GUARD', slot: 'top', rarity: 'mystical', weight: 3, blurb: 'Three lights that circle and watch.', fx: { shield: true, near: 1 } },
];

// The three lotteries. odds: percent chance of each rarity on one roll. Every tenth roll
// is epic or better; a roll at the pity count is the banner's top rarity.
const BANNERS = {
  kart: { name: 'CAR LOTTERY', odds: { normal: 50, rare: 33, epic: 13, mystical: 4 }, pity: 40, top: 'mystical' },
  hero: { name: 'DRIVER LOTTERY', odds: { normal: 50, rare: 30, epic: 14, mystical: 5, legendary: 1 }, pity: 60, top: 'legendary' },
  part: { name: 'PARTS LOTTERY', odds: { normal: 46, rare: 31, epic: 15, mystical: 6, legendary: 2 }, pity: 50, top: 'legendary' },
};

// The shop's daily deals: what a thing costs to buy outright, by kind and rarity. Dearer than
// the garage and the lotteries: it is the sure way to a thing. Nothing above epic is sold.
const DAILY_PRICES = { kart: { normal: 500, rare: 3000, epic: 7000 }, hero: { normal: 420, rare: 2400, epic: 5600 }, part: { normal: 280, rare: 1600, epic: 3800 } };
const DAILY_ODDS = { normal: 45, rare: 38, epic: 17 }; // the chance of each rarity in a daily slot
const DAILY_KINDS = ['kart', 'kart', 'hero', 'hero', 'part', 'part'];

// The Nightmare drivers. Beat one in a duel to win its legendary car.
const DUELS = [
  { id: 'vex', name: 'NIGHTMARE VEX', track: 0, cls: 1, skill: 1.0, car: 'reaper', blurb: 'Haunts the night market. Opens at 3 wins.', needWins: 3, look: { helmet: 0x0a0a0e, visor: 0xff2030, crest: 'horns' } },
  { id: 'kage', name: 'NIGHTMARE KAGE', track: 3, cls: 2, skill: 1.0, car: 'oni', blurb: 'Lives in the server stacks. Opens when Vex falls and you hold a Neon Cup trophy.', needDuel: 'vex', needCup: 'neon', look: { helmet: 0x3a0008, visor: 0xffc83d, crest: 'horns' } },
  { id: 'null', name: 'NIGHTMARE NULL', track: 5, cls: 2, skill: 1.03, car: 'eclipse', blurb: 'Waits at the top of the citadel. Opens when Kage falls and you hold a Chrome Cup trophy.', needDuel: 'kage', needCup: 'chrome', look: { helmet: 0x05050a, visor: 0xb84dff, crest: 'crown' } },
  { id: 'talon', name: 'NIGHTMARE TALON', track: 6, cls: 2, skill: 1.02, car: 'hydra', blurb: 'Hunts the rainforest. Opens when Kage falls and you hold a Primal Cup trophy.', needDuel: 'kage', needCup: 'primal', look: { helmet: 0x0f2a12, visor: 0xff3b5c, crest: 'mohawk' } },
  { id: 'zero', name: 'NIGHTMARE ZERO', track: 9, cls: 2, skill: 1.03, car: 'singularity', blurb: 'Waits at the end of the Zero Line. Opens when Talon falls and you hold a Marathon trophy.', needDuel: 'talon', needCup: 'marathon', look: { helmet: 0x08080c, visor: 0xffffff, crest: 'halo' } },
  { id: 'wraith', name: 'NIGHTMARE WRAITH', track: 10, cls: 2, skill: 1.04, car: 'nimbus', blurb: 'Drifts between the floating islands. Opens when Zero falls and you hold a Cloud Cup trophy.', needDuel: 'zero', needCup: 'cloud', look: { helmet: 0xd8dde6, visor: 0x7ad9ff, crest: 'halo' } },
  { id: 'vanta', name: 'NIGHTMARE VANTA', track: 8, cls: 2, skill: 1.05, car: 'obsidian', blurb: 'Rises from the caldera. Opens when Wraith falls and you hold a Primal Cup trophy.', needDuel: 'wraith', needCup: 'primal', look: { helmet: 0x0a0a0e, visor: 0xff2030, crest: 'spikes' } },
];

// ---- Makers: the six corporations that build the cars ------------------------------------
// Each car's maker sets its livery mark and its signature ability (race.js useAbility). A car's maker
// is chosen for its character: light and ghostly cars are NEXA, heavy ones HEXA, and so on.
const BRANDS = {
  NEXA: { name: 'NEXA', ability: 'phase', abName: 'PHASE SHIFT', short: 'PHASE', color: '#9ff8ff', blurb: 'Pass through cars, hits and hazards.' },
  KIRO: { name: 'KIRO', ability: 'shock', abName: 'SHOCK RING', short: 'SHOCK', color: '#c9a6ff', blurb: 'Slows nearby cars and drains them.' },
  VOLT: { name: 'VOLT', ability: 'surge', abName: 'SURGE', short: 'SURGE', color: '#ffe066', blurb: 'Full battery, no heat, a kick forward.' },
  SYNTH: { name: 'SYNTH', ability: 'hack', abName: 'HACK', short: 'HACK', color: '#7dff5a', blurb: 'Swap items with the car ahead.' },
  ORBIT: { name: 'ORBIT', ability: 'hop', abName: 'GRAV HOP', short: 'HOP', color: '#6bd0ff', blurb: 'Leap over trouble, land a trick boost.' },
  HEXA: { name: 'HEXA', ability: 'bulwark', abName: 'BULWARK', short: 'WALL', color: '#ffb35a', blurb: 'Shrug off hits, shove cars aside.' },
};
const MAKER_CARS = {
  NEXA: ['wasp', 'pod', 'stingray', 'seraph', 'mirage', 'nimbus', 'glider'],
  KIRO: ['vector', 'cobra', 'scorpion', 'trident', 'reaper', 'kraken', 'oni'],
  VOLT: ['kite', 'javelin', 'mantis', 'sledge', 'arrow', 'specter', 'eclipse'],
  SYNTH: ['comet', 'tuk', 'sidecar', 'tarantula', 'zeppelin', 'singularity', 'hydra'],
  ORBIT: ['halo', 'monolith', 'orbit', 'phoenix', 'dune', 'bison'],
  HEXA: ['brick', 'scrap', 'rhino', 'leviathan', 'dozer', 'titan', 'mule', 'obsidian'],
};
for (const k of KARTS) k.maker = Object.keys(MAKER_CARS).find(m => MAKER_CARS[m].includes(k.id)) || 'NEXA';

const PAINTS = [
  { name: 'FACTORY', hex: null, price: 0 },
  { name: 'MAGENTA', hex: 0xff2bd6, price: 0 },
  { name: 'CYAN', hex: 0x19e3ff, price: 0 },
  { name: 'AMBER', hex: 0xffb020, price: 150 },
  { name: 'ACID', hex: 0x8dff2b, price: 150 },
  { name: 'CRIMSON', hex: 0xe0102f, price: 150 },
  { name: 'ULTRAVIOLET', hex: 0x7a3dff, price: 250 },
  { name: 'CHROME', hex: 0xdfe6ee, price: 400 },
  { name: 'VOID', hex: 0x14161d, price: 400 },
  { name: 'GOLD', hex: 0xffc83d, price: 800 },
];

const UPGRADES = [
  { id: 'engine', name: 'ENGINE', blurb: 'Higher top speed.' },
  { id: 'thrust', name: 'THRUSTERS', blurb: 'Faster acceleration.' },
  { id: 'grip', name: 'GRIP', blurb: 'Tighter turns, less drag on the grate.' },
  { id: 'cell', name: 'BATTERY', blurb: 'Charges faster and burns longer.' },
];
const UPGRADE_PRICES = [150, 300, 500, 800, 1200];
const UNLOCK_CODE = '7103';

// Race rewards by place.
const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const PAYOUT = [250, 160, 110, 80, 60, 40, 25, 15];
const CUP_BONUS = [600, 350, 200]; // gold, silver, bronze

// Items. weights: how likely each is in 1st..8th, so whoever trails gets the stronger ones.
const ITEMS = [
  { id: 'nitro', name: 'NITRO CELL', color: '#ffb020', weights: [3, 4, 4, 4, 4, 4, 3, 3] },
  { id: 'seeker', name: 'SEEKER DRONE', color: '#ff3b5c', weights: [0, 3, 4, 4, 4, 3, 3, 2] },
  { id: 'slug', name: 'RAIL SLUG', color: '#7dff5a', weights: [2, 4, 4, 3, 3, 2, 2, 1] },
  { id: 'mine', name: 'GLITCH MINE', color: '#ff2bd6', weights: [5, 3, 2, 2, 1, 1, 0, 0] },
  { id: 'slick', name: 'COOLANT SLICK', color: '#19e3ff', weights: [5, 3, 2, 2, 1, 1, 0, 0] },
  { id: 'firewall', name: 'FIREWALL', color: '#6ba8ff', weights: [4, 3, 2, 2, 2, 1, 1, 1] },
  { id: 'emp', name: 'EMP BURST', color: '#c9a6ff', weights: [0, 0, 1, 2, 2, 3, 3, 3] },
  { id: 'hardlight', name: 'HARDLIGHT', color: '#ffffff', weights: [0, 0, 0, 1, 2, 3, 4, 5] },
  { id: 'lance', name: 'ORBITAL LANCE', color: '#ff7a1f', weights: [0, 0, 0, 1, 1, 2, 3, 3] },
  { id: 'grapple', name: 'GRAPPLE LINE', color: '#ffd24a', weights: [0, 1, 2, 3, 3, 3, 3, 2] },  // tether to the car ahead and get reeled in
  { id: 'smoke', name: 'SMOKE SCREEN', color: '#a8b4c8', weights: [3, 3, 2, 2, 1, 1, 0, 0] },   // a cloud behind: whoever drives in cannot see
  { id: 'decoy', name: 'DECOY CUBE', color: '#ff9a3c', weights: [4, 3, 2, 1, 1, 0, 0, 0] },     // a fake item box that spins whoever takes it
  { id: 'magnet', name: 'CHIP MAGNET', color: '#ffe08a', weights: [1, 2, 2, 2, 2, 2, 1, 1] },   // chips from further away, and battery
  { id: 'chain', name: 'ION CHAIN', color: '#5affef', weights: [0, 1, 2, 2, 2, 2, 2, 2] },      // lightning through up to three cars ahead: slows, no spin
];
// Weather for a race. auto: the map as it was made. turn, slide and brake scale grip; fog multiplies the
// map's fog; gusts push cars sideways now and then; lightning flashes the sky.
const WEATHERS = {
  auto: { name: 'AUTO', turn: 1, slide: 1, brake: 1 },
  clear: { name: 'CLEAR', rain: 0, fog: 0.85, turn: 1, slide: 1, brake: 1 },
  rain: { name: 'RAIN', rain: 1.15, fog: 1.3, turn: 0.93, slide: 1.7, brake: 0.85, wet: true },
  fog: { name: 'FOG', rain: 0, fog: 4.6, turn: 1, slide: 1, brake: 1, heavyFog: true },
  storm: { name: 'STORM', rain: 1.7, fog: 1.7, turn: 0.9, slide: 2, brake: 0.8, wet: true, gusts: true, lightning: true },
  dawn: { name: 'DAWN', rain: 0, fog: 0.75, turn: 1, slide: 1, brake: 1, dawn: true },
};
const WEATHER_ORDER = ['auto', 'clear', 'rain', 'fog', 'storm', 'dawn'];
function weatherTheme(th, id) { // the map's look under a weather
  const w = WEATHERS[id]; if (!w || id === 'auto') return th;
  const o = Object.assign({}, th, { rain: w.rain, fogD: th.fogD * w.fog, heavyFog: !!w.heavyFog, lightning: !!w.lightning, dawn: !!w.dawn });
  if (w.dawn && !th.indoor) Object.assign(o, { skyTop: '#1c2a5e', skyMid: '#ff8f6a', skyLow: '#ffd89a', light: 0xffd2a8, fog: 0x4a3a5a });
  if (w.heavyFog) Object.assign(o, { fog: 0x5c6170, skyTop: '#3a3e4a', skyMid: '#5c6170', skyLow: '#6e7382' }); // a pale haze, the sky lost in it
  return o;
}
const ITEM_BY_ID = {}; ITEMS.forEach(it => { ITEM_BY_ID[it.id] = it; });

const CUPS = [
  { id: 'neon', name: 'NEON CUP', tracks: [0, 1, 2], blurb: 'Downtown, the docks and the high road.' },
  { id: 'chrome', name: 'CHROME CUP', tracks: [3, 4, 5], blurb: 'The core, the flats and the citadel.', needTop3: 'neon', needWins: 3 },
  { id: 'primal', name: 'PRIMAL CUP', tracks: [6, 7, 8], blurb: 'A rainforest park where the exhibits got out. Split roads and river jumps.', needTop3: 'chrome', needWins: 8 },
  { id: 'cloud', name: 'CLOUD CUP', tracks: [2, 10, 7], blurb: 'The high places: the skyway, the floating islands and the falls.', needTop3: 'chrome', needWins: 5 },
  { id: 'marathon', name: 'MARATHON', tracks: [9], blurb: 'One mega map. A single road through three districts, with no second lap.', needTop3: 'neon', needWins: 2 },
];

// Tracks. pts: [x, z, height] control points of a closed loop, in metres; the first point is
// the start line and sits on a straight. cubes: lap fractions of item-cube rows. pads: boost
// pads [lap fraction, side -1..1]. chips: credit runs [lap fraction, count, side or 'zig'].
// hazards: crosser (slides across the road), bollard (solid post), strip (slows and drains).
// tunnels: covered stretches [from, to] in lap fractions. ramps: jumps [lap fraction, side].
// splits: stretches where the road parts round an island [from, to, island half-width in metres].
// landmark: a set piece modelled from a picture (assets/landmarks/<id>.js), placed near a lap fraction on a
// side, r its footprint radius, gap its clearance from the wall, glow how much its texture lights itself.
// gaps: [lap fraction, metres] where the road stops: a full-width ramp ends at the fraction and
// the road starts again after the gap. Miss the jump and you fall, and come back on the far side.
// mega: one long lap run once, counted in `sections` instead of laps. jungleZone: the share
// of the lap [from, to] where a city track runs through rainforest.
const TRACKS = [
  {
    id: 'bazaar', landmark: { id: 'lm_bazaar', at: 0.3, side: 1, r: 15, gap: 10, glow: 0.45 }, name: 'NEON BAZAAR', tag: 'Night market streets. Wide and friendly.',
    pts: [[-20, -72], [70, -70], [135, -52], [168, 2], [132, 58], [58, 50], [10, 82], [-48, 122], [-128, 100], [-170, 22], [-138, -48], [-80, -70]],
    tunnels: [[0.6, 0.68]],
    ramps: [[0.47, 0.45]],
    cubes: [0.12, 0.43, 0.7], pads: [[0.03, 0], [0.53, -0.4]],
    chips: [[0.06, 6, 0.5], [0.2, 7, 'zig'], [0.36, 6, -0.5], [0.5, 6, 0.3], [0.62, 7, 'zig'], [0.8, 6, -0.4], [0.92, 5, 0]],
    hazards: [{ type: 'crosser', at: 0.31, period: 5.2, look: 'drone' }, { type: 'crosser', at: 0.77, period: 4.4, look: 'drone' }],
    theme: {
      decor: 'bazaar', fog: 0x130a2c, fogD: 0.0036, skyTop: '#04030c', skyMid: '#231046', skyLow: '#ff3d9a',
      neonL: 0xff2bd6, neonR: 0x19e3ff, accent: 0xffb020, win: ['#ffcf6b', '#6be7ff', '#ff6bd5', '#fff2d0'],
      bH: [10, 46], bW: [9, 20], setback: [2, 10], density: 1.15, signs: 0.95, ground: '#090a12', groundY: -0.25,
      light: 0x9db4ff, rain: 1, music: { bpm: 116, root: 45, prog: [0, -4, -7, -2] },
    },
  },
  {
    id: 'harbor', landmark: { id: 'lm_harbor', at: 0.55, side: -1, r: 37, gap: 14, glow: 0.3 }, name: 'HARBOR STACKS', tag: 'Container port. A chicane, then a sharp left by the water.',
    pts: [[-60, -84], [40, -84], [128, -66], [166, -8], [150, 52], [92, 66], [40, 36], [-8, 44], [-26, 78], [-24, 112], [-62, 150], [-130, 130], [-176, 60], [-160, -30], [-120, -74]],
    tunnels: [[0.14, 0.24]],
    ramps: [[0.07, 0.45]],
    cubes: [0.1, 0.36, 0.6, 0.84], pads: [[0.02, 0.3], [0.7, 0]],
    chips: [[0.05, 6, -0.5], [0.17, 6, 0.5], [0.3, 7, 'zig'], [0.47, 6, 0], [0.56, 6, -0.6], [0.75, 7, 'zig'], [0.9, 6, 0.4]],
    hazards: [{ type: 'crosser', at: 0.24, period: 6, look: 'crate' }, { type: 'bollard', at: 0.5, side: 0 }, { type: 'crosser', at: 0.66, period: 5, look: 'crate' }, { type: 'bollard', at: 0.93, side: -0.45 }, { type: 'bollard', at: 0.935, side: 0.45 }],
    theme: {
      decor: 'harbor', fog: 0x06141c, fogD: 0.0034, skyTop: '#02060c', skyMid: '#0a2a3a', skyLow: '#ff8a3d',
      neonL: 0xff7a1f, neonR: 0x1fe0c8, accent: 0xfff06b, win: ['#ffb86b', '#7df5e0', '#ffe9a8'],
      bH: [8, 30], bW: [10, 22], setback: [3, 16], density: 0.75, signs: 0.5, ground: '#04090d', groundY: -0.25, water: true,
      light: 0xa8d8ff, rain: 0.7, music: { bpm: 122, root: 43, prog: [0, -5, -3, -7] },
    },
  },
  {
    id: 'skyline', landmark: { id: 'lm_skyline', at: 0.2, side: 1, r: 24, gap: 30, glow: 0.4 }, name: 'SKYLINE LOOP', tag: 'A figure-eight highway above the clouds.',
    pts: [[-30, -35, 0], [30, 35, 2], [75, 78, 5], [140, 72, 8.5], [172, 8, 11], [140, -64, 12], [75, -78, 12], [30, -35, 11], [-30, 35, 8], [-75, 78, 5], [-140, 72, 2], [-172, 8, 0], [-140, -64, 0], [-75, -78, 0]],
    ramps: [[0.52, 0.45]],
    cubes: [0.14, 0.4, 0.64, 0.88], pads: [[0.3, 0], [0.56, 0.4], [0.8, -0.4]],
    chips: [[0.05, 6, 0.4], [0.2, 7, 'zig'], [0.33, 6, -0.5], [0.47, 6, 0.5], [0.6, 7, 'zig'], [0.72, 6, 0], [0.93, 6, -0.3]],
    hazards: [{ type: 'strip', at: 0.26, len: 16, side: 0.5 }, { type: 'strip', at: 0.52, len: 16, side: -0.5 }, { type: 'crosser', at: 0.76, period: 4.6, look: 'orb' }],
    theme: {
      decor: 'skyline', fog: 0x1a0f3d, fogD: 0.003, skyTop: '#07041a', skyMid: '#3a1a6e', skyLow: '#ffb347',
      neonL: 0xb84dff, neonR: 0xffc83d, accent: 0x19e3ff, win: ['#ffd98a', '#c9a6ff', '#8ad8ff'],
      bH: [50, 150], bW: [14, 28], setback: [10, 40], density: 0.6, signs: 0.55, ground: '#0a0620', groundY: -70, baseY: 0, clouds: true,
      light: 0xc8b8ff, rain: 0, music: { bpm: 126, root: 47, prog: [0, -2, -5, -7] },
    },
  },
  {
    id: 'datacore', landmark: { id: 'lm_datacore', at: 0.45, side: 1, r: 13, gap: 10, glow: 0.5 }, name: 'DATA CORE', tag: 'Inside the server stacks. A slalom and a tight right.',
    pts: [[-40, -102], [70, -102], [158, -92], [190, -30], [136, 6], [68, -28], [0, 10], [-68, -28], [-128, 8], [-122, 70], [-40, 92], [56, 80], [130, 84], [166, 104], [166, 136], [130, 156], [56, 158], [-70, 152], [-182, 116], [-212, 10], [-168, -84]],
    tunnels: [[0.42, 0.5]],
    ramps: [[0.69, -0.4]],
    cubes: [0.08, 0.3, 0.52, 0.76], pads: [[0.02, -0.3], [0.6, 0], [0.83, 0.3]],
    chips: [[0.04, 6, 0.5], [0.15, 6, -0.4], [0.24, 9, 'zig'], [0.4, 6, 0.4], [0.5, 6, 0], [0.66, 7, 'zig'], [0.8, 6, -0.5], [0.92, 6, 0.3]],
    hazards: [{ type: 'strip', at: 0.21, len: 14, side: -0.5 }, { type: 'crosser', at: 0.35, period: 3.8, look: 'orb' }, { type: 'strip', at: 0.57, len: 14, side: 0.5 }, { type: 'crosser', at: 0.72, period: 4.2, look: 'orb' }, { type: 'bollard', at: 0.88, side: 0 }],
    theme: {
      decor: 'datacore', fog: 0x03140f, fogD: 0.004, skyTop: '#010504', skyMid: '#03231a', skyLow: '#2bff9a',
      neonL: 0x35f2a4, neonR: 0x9fe8cc, accent: 0x19e3ff, win: ['#35f2a4', '#b8ffe0', '#19e3ff'],
      bH: [26, 70], bW: [8, 16], setback: [3, 12], density: 1.1, signs: 0.35, ground: '#020907', groundY: -0.25, indoor: true,
      light: 0xa8ffd8, rain: 0, music: { bpm: 128, root: 41, prog: [0, -3, -7, -5] },
    },
  },
  {
    id: 'acid', landmark: { id: 'lm_acid', at: 0.35, side: -1, r: 19, gap: 12, glow: 0.4 }, name: 'ACID FLATS', tag: 'Refinery sprawl. Fast sweepers, then two sharp ones.',
    pts: [[-60, -116], [50, -120], [150, -86], [206, -4], [176, 82], [92, 96], [36, 48], [-24, 22], [-84, 52], [-74, 122], [-150, 150], [-226, 92], [-222, -10], [-160, -86]],
    tunnels: [[0.31, 0.4]],
    ramps: [[0.88, 0.4]],
    cubes: [0.1, 0.34, 0.58, 0.82], pads: [[0.16, 0.4], [0.44, 0], [0.9, -0.3]],
    chips: [[0.04, 6, -0.4], [0.2, 8, 'zig'], [0.3, 6, 0.5], [0.42, 6, -0.5], [0.52, 6, 0.4], [0.68, 8, 'zig'], [0.86, 6, 0], [0.95, 5, 0.5]],
    hazards: [{ type: 'strip', at: 0.13, len: 18, side: -0.45 }, { type: 'crosser', at: 0.27, period: 4, look: 'barrel' }, { type: 'strip', at: 0.48, len: 18, side: 0.45 }, { type: 'crosser', at: 0.63, period: 3.6, look: 'barrel' }, { type: 'bollard', at: 0.75, side: 0.4 }, { type: 'bollard', at: 0.755, side: -0.4 }, { type: 'crosser', at: 0.93, period: 4.4, look: 'barrel' }],
    theme: {
      decor: 'acid', fog: 0x1a1a04, fogD: 0.0038, skyTop: '#060601', skyMid: '#2e2c06', skyLow: '#d4ff2b',
      neonL: 0xd4ff2b, neonR: 0xff7a1f, accent: 0xff2b4d, win: ['#ffe36b', '#d4ff2b', '#ff9a4d'],
      bH: [8, 34], bW: [10, 24], setback: [4, 20], density: 0.7, signs: 0.3, ground: '#0b0b03', groundY: -0.25,
      light: 0xf0ffb0, rain: 0.5, music: { bpm: 132, root: 44, prog: [0, -1, -5, -4] },
    },
  },
  {
    id: 'citadel', landmark: { id: 'lm_citadel', at: 0.1, side: 1, r: 20, gap: 12, glow: 0.3 }, name: 'CHROME CITADEL', tag: 'The corporate spire. A climb, a bridge and a long sweep home.',
    pts: [[-110, -110, 0], [-20, -122, 0], [100, -112, 0], [188, -64, 2], [204, 26, 6], [138, 82, 10], [48, 44, 12.5], [-22, -16, 13.5], [-66, -88, 13.5], [-104, -172, 10.5], [-196, -192, 6.5], [-268, -150, 3], [-284, -84, 1], [-268, -44, 0], [-232, -40, 0], [-196, -66, 0]],
    tunnels: [[0.44, 0.52]],
    ramps: [[0.555, 0.4]],
    cubes: [0.07, 0.27, 0.48, 0.68, 0.88], pads: [[0.03, 0], [0.38, 0.3], [0.62, -0.3], [0.8, 0]],
    chips: [[0.04, 6, 0.5], [0.13, 6, -0.5], [0.22, 8, 'zig'], [0.34, 6, 0.4], [0.44, 6, -0.3], [0.55, 8, 'zig'], [0.66, 6, 0.5], [0.76, 6, -0.5], [0.94, 6, 0]],
    hazards: [{ type: 'crosser', at: 0.17, period: 3.6, look: 'sentry' }, { type: 'strip', at: 0.3, len: 16, side: 0.45 }, { type: 'bollard', at: 0.42, side: 0 }, { type: 'crosser', at: 0.52, period: 3.2, look: 'sentry' }, { type: 'strip', at: 0.6, len: 16, side: -0.45 }, { type: 'bollard', at: 0.72, side: 0.45 }, { type: 'bollard', at: 0.725, side: -0.45 }, { type: 'crosser', at: 0.84, period: 3.4, look: 'sentry' }],
    theme: {
      decor: 'citadel', fog: 0x1c0610, fogD: 0.0032, skyTop: '#090206', skyMid: '#3a0a1e', skyLow: '#ff2b4d',
      neonL: 0xff2b4d, neonR: 0xa6b6ff, accent: 0xffc83d, win: ['#ffffff', '#ffd0d6', '#ff5a6e'],
      bH: [40, 160], bW: [12, 26], setback: [6, 26], density: 0.8, signs: 0.45, ground: '#0c0508', groundY: -0.25,
      light: 0xffd0d8, rain: 0.8, music: { bpm: 136, root: 42, prog: [0, -4, -5, -7] },
    },
  },
  {
    id: 'raptor', name: 'RAPTOR RUN', tag: 'Rainforest floor. The road parts round a giant tree; a ramp clears the river.',
    pts: [[-40, -110], [60, -112], [160, -90], [220, -20], [200, 70], [120, 120], [20, 110], [-60, 150], [-160, 130], [-220, 50], [-200, -50], [-130, -100]],
    splits: [[0.14, 0.31, 9], [0.53, 0.71, 10]], ramps: [[0.215, 0.5], [0.405, -0.3], [0.62, -0.5]], cubes: [0.1, 0.36, 0.62, 0.86], pads: [[0.03, 0], [0.23, -0.5], [0.6, 0.5]],
    chips: [[0.05, 6, 0.5], [0.224, 5, 0.5, 2.2], [0.25, 6, -0.5], [0.414, 5, -0.3, 2.2], [0.46, 6, 0.5], [0.629, 5, -0.5, 2.2], [0.66, 6, 0.5], [0.78, 7, 'zig'], [0.9, 6, 0.3]],
    hazards: [{ type: 'crosser', at: 0.19, side: -1, period: 3.4, look: 'raptor' }, { type: 'strip', at: 0.414, len: 14, full: true, look: 'water' }, { type: 'crosser', at: 0.48, period: 4.6, look: 'boulder' }, { type: 'crosser', at: 0.58, side: 1, period: 3.2, look: 'raptor' }, { type: 'bollard', at: 0.76, side: 0.45, look: 'rock' }, { type: 'bollard', at: 0.765, side: -0.45, look: 'rock' }, { type: 'crosser', at: 0.83, period: 4.2, look: 'raptor' }],
    theme: {
      decor: 'jungle', fog: 0x06140c, fogD: 0.0042, skyTop: '#010604', skyMid: '#0a2a1c', skyLow: '#2bd98a',
      neonL: 0x7dff5a, neonR: 0x19e3ff, accent: 0xffb020, win: ['#7dff5a', '#19e3ff', '#ffd24a'],
      bH: [10, 20], bW: [10, 16], setback: [6, 14], density: 0, signs: 0, ground: '#06100a', groundY: -0.25,
      light: 0xb8ffd8, rain: 1, music: { bpm: 112, root: 40, prog: [0, -3, -5, -7] },
    },
  },
  {
    id: 'canopy', name: 'CANOPY FALLS', tag: 'A climb past the waterfalls, then a split descent through the trees.',
    pts: [[-30, -120, 0], [70, -118, 0], [150, -80, 2], [180, 0, 6], [130, 70, 10], [40, 60, 12], [-30, 100, 12], [-110, 150, 9], [-200, 110, 5], [-230, 20, 2], [-180, -60, 0], [-110, -110, 0]],
    splits: [[0.7, 0.88, 10]], ramps: [[0.27, 0.35], [0.5, -0.35], [0.79, 0.5]], cubes: [0.1, 0.4, 0.62, 0.8], pads: [[0.03, 0], [0.56, 0.4], [0.76, -0.5]],
    chips: [[0.05, 6, -0.5], [0.16, 7, 'zig'], [0.279, 5, 0.35, 2.2], [0.44, 6, 0.5], [0.509, 5, -0.35, 2.2], [0.66, 6, 0], [0.799, 5, 0.5, 2.2], [0.82, 6, -0.5], [0.92, 6, 0]],
    hazards: [{ type: 'crosser', at: 0.2, period: 4.4, look: 'boulder' }, { type: 'strip', at: 0.279, len: 14, full: true, look: 'water' }, { type: 'bollard', at: 0.37, side: 0, look: 'rock' }, { type: 'strip', at: 0.509, len: 14, full: true, look: 'water' }, { type: 'crosser', at: 0.6, period: 3.8, look: 'raptor' }, { type: 'crosser', at: 0.75, side: -1, period: 3, look: 'raptor' }, { type: 'bollard', at: 0.84, side: 0.5, look: 'rock' }, { type: 'crosser', at: 0.95, period: 4.8, look: 'boulder' }],
    theme: {
      decor: 'jungle', fog: 0x051018, fogD: 0.004, skyTop: '#010408', skyMid: '#0a2236', skyLow: '#2bb8ff',
      neonL: 0x19e3ff, neonR: 0xb84dff, accent: 0x7dff5a, win: ['#19e3ff', '#b8ffe0', '#b84dff'],
      bH: [10, 20], bW: [10, 16], setback: [6, 14], density: 0, signs: 0, ground: '#050c10', groundY: -0.25, falls: true,
      light: 0xb8e0ff, rain: 1, music: { bpm: 118, root: 43, prog: [0, -5, -2, -7] },
    },
  },
  {
    id: 'caldera', name: 'TYRANT CALDERA', tag: 'Under the volcano. Two splits, two jumps, and something big watching.',
    pts: [[-20, -130], [90, -126], [180, -100], [250, -30], [240, 60], [170, 120], [80, 100], [0, 140], [-90, 170], [-190, 140], [-250, 60], [-240, -40], [-170, -110], [-100, -130]],
    splits: [[0.12, 0.29, 10], [0.56, 0.74, 11]], ramps: [[0.2, -0.5], [0.47, 0.3], [0.65, 0.5], [0.85, -0.3]], cubes: [0.08, 0.33, 0.52, 0.78, 0.92], pads: [[0.03, 0], [0.19, 0.5], [0.66, -0.5]],
    chips: [[0.05, 6, 0.5], [0.209, 5, -0.5, 2.2], [0.24, 6, 0.5], [0.4, 6, -0.5], [0.479, 5, 0.3, 2.2], [0.6, 6, -0.5], [0.659, 5, 0.5, 2.2], [0.82, 6, 0.4], [0.859, 5, -0.3, 2.2], [0.94, 6, 0]],
    hazards: [{ type: 'crosser', at: 0.16, side: 1, period: 3, look: 'raptor' }, { type: 'bollard', at: 0.25, side: -0.5, look: 'rock' }, { type: 'crosser', at: 0.36, period: 3.6, look: 'boulder' }, { type: 'strip', at: 0.479, len: 14, full: true, look: 'lava' }, { type: 'crosser', at: 0.61, side: -1, period: 2.8, look: 'raptor' }, { type: 'bollard', at: 0.7, side: 0.5, look: 'rock' }, { type: 'strip', at: 0.859, len: 14, full: true, look: 'lava' }, { type: 'crosser', at: 0.9, period: 3.4, look: 'boulder' }, { type: 'bollard', at: 0.96, side: 0.45, look: 'rock' }, { type: 'bollard', at: 0.965, side: -0.45, look: 'rock' }],
    theme: {
      decor: 'jungle', fog: 0x1a0a04, fogD: 0.004, skyTop: '#080201', skyMid: '#3a1206', skyLow: '#ff5a1f',
      neonL: 0xff5a1f, neonR: 0xffd21f, accent: 0x7dff5a, win: ['#ff9a4d', '#ffd21f', '#ff5a1f'],
      bH: [10, 20], bW: [10, 16], setback: [6, 14], density: 0, signs: 0, ground: '#120805', groundY: -0.25, lava: true,
      light: 0xffd0a8, rain: 0.6, music: { bpm: 124, root: 38, prog: [0, -2, -3, -7] },
    },
  },
  {
    id: 'zeroline', landmark: { id: 'lm_zeroline', at: 0.05, side: -1, r: 22, gap: 10, glow: 0.35 }, name: 'ZERO LINE EXPRESS', tag: 'MEGA MAP. Downtown, the rainforest preserve, then the high expressway: three sections, one finish, no second lap.',
    mega: true, sections: 3, sectionNames: ['DOWNTOWN', 'THE PRESERVE', 'HIGH EXPRESSWAY'], jungleZone: [0.345, 0.655],
    pts: [[-100, -300, 0], [150, -300, 0], [400, -290, 0], [560, -220, 0], [600, -80, 0], [520, 40, 0], [380, 60, 0], [300, 150, 0], [380, 260, 0], [540, 270, 0], [620, 370, 0], [560, 480, 0], [400, 500, 0], [240, 440, 0], [140, 320, 0], [60, 180, 0],
      [-60, 120, 0], [-180, 190, 0], [-220, 330, 0], [-320, 440, 0], [-480, 460, 0], [-600, 380, 0], [-640, 240, 0], [-560, 120, 3], [-420, 60, 8], [-325, -40, 11], [-350, -150, 12], [-470, -205, 12], [-600, -205, 9], [-655, -300, 5], [-550, -380, 2], [-380, -360, 0], [-240, -310, 0]],
    tunnels: [[0.075, 0.105], [0.285, 0.315], [0.925, 0.955]],
    splits: [[0.15, 0.235, 9], [0.42, 0.52, 10], [0.7, 0.765, 9]],
    ramps: [[0.045, 0.4], [0.19, 0.5], [0.36, -0.3], [0.47, -0.5], [0.58, 0.3], [0.675, 0.4], [0.735, -0.5], [0.82, 0.3], [0.895, -0.3]],
    cubes: [0.03, 0.13, 0.255, 0.335, 0.4, 0.5, 0.62, 0.715, 0.835, 0.91], pads: [[0.012, 0], [0.12, 0.4], [0.27, -0.4], [0.395, 0.3], [0.54, 0], [0.63, -0.4], [0.71, 0.4], [0.86, -0.3], [0.97, 0]],
    chips: [[0.02, 6, 0.5], [0.0472, 5, 0.4, 2.2], [0.065, 7, 'zig'], [0.14, 6, -0.5], [0.1922, 5, 0.5, 2.2], [0.21, 6, -0.5], [0.26, 7, 'zig'], [0.33, 6, 0.4], [0.3622, 5, -0.3, 2.2], [0.39, 6, 0.5], [0.44, 6, 0.5], [0.4722, 5, -0.5, 2.2], [0.5, 6, 0.5],
      [0.55, 7, 'zig'], [0.5822, 5, 0.3, 2.2], [0.61, 6, -0.4], [0.66, 6, 0], [0.6772, 5, 0.4, 2.2], [0.725, 6, 0.5], [0.7372, 5, -0.5, 2.2], [0.75, 6, 0.5], [0.79, 7, 'zig'], [0.8222, 5, 0.3, 2.2], [0.85, 6, -0.4], [0.8972, 5, -0.3, 2.2], [0.94, 6, 0.4], [0.985, 6, 0]],
    hazards: [{ type: 'crosser', at: 0.055, period: 4.8, look: 'drone' }, { type: 'strip', at: 0.125, len: 26, side: -0.5 }, { type: 'crosser', at: 0.18, side: -1, period: 3.6, look: 'crate' }, { type: 'bollard', at: 0.248, side: 0.45 }, { type: 'bollard', at: 0.25, side: -0.45 }, { type: 'crosser', at: 0.325, period: 4.2, look: 'orb' },
      { type: 'strip', at: 0.3622, len: 14, full: true, look: 'water' }, { type: 'crosser', at: 0.385, period: 3.4, look: 'raptor' }, { type: 'crosser', at: 0.445, side: 1, period: 3, look: 'raptor' }, { type: 'bollard', at: 0.5, side: -0.5, look: 'rock' }, { type: 'crosser', at: 0.555, period: 4.4, look: 'boulder' }, { type: 'strip', at: 0.5822, len: 14, full: true, look: 'water' }, { type: 'crosser', at: 0.625, period: 3.2, look: 'raptor' },
      { type: 'crosser', at: 0.685, period: 4.6, look: 'sentry' }, { type: 'crosser', at: 0.745, side: 1, period: 3.4, look: 'drone' }, { type: 'strip', at: 0.785, len: 26, side: 0.5 }, { type: 'crosser', at: 0.805, period: 4.4, look: 'crate' }, { type: 'bollard', at: 0.868, side: 0 }, { type: 'crosser', at: 0.91, period: 4, look: 'barrel' }, { type: 'strip', at: 0.965, len: 22, side: -0.5 }],
    theme: {
      decor: 'bazaar', fog: 0x0e0a26, fogD: 0.0034, skyTop: '#03030b', skyMid: '#1c1040', skyLow: '#ff7a3d',
      neonL: 0xff7a1f, neonR: 0x19e3ff, accent: 0xff2bd6, win: ['#ffcf6b', '#6be7ff', '#ff9a6b', '#fff2d0'],
      bH: [12, 60], bW: [10, 22], setback: [2, 10], density: 1.05, signs: 0.9, ground: '#08090f', groundY: -0.25,
      light: 0xa8b8ff, rain: 0.8, music: { bpm: 128, root: 43, prog: [0, -5, -3, -7] },
    },
  },
  {
    id: 'skyland', name: 'SKY LAND', tag: 'Floating islands over a sea of cloud. Two gaps in the road: hit the ramps fast or fall.',
    pts: [[-40, -150, 10], [80, -152, 12], [190, -122, 15], [252, -40, 18], [244, 60, 16], [172, 122, 12], [80, 112, 10], [10, 150, 8], [-80, 192, 10], [-182, 162, 14], [-244, 80, 16], [-254, -20, 14], [-204, -112, 12], [-122, -152, 10]],
    gaps: [[0.215, 13], [0.735, 13]],
    splits: [[0.42, 0.56, 10]],
    ramps: [[0.62, 0.45], [0.92, -0.4]],
    cubes: [0.1, 0.36, 0.6, 0.84], pads: [[0.03, 0], [0.19, 0], [0.71, 0]],
    chips: [[0.05, 6, 0.5], [0.15, 7, 'zig'], [0.2245, 3, 0, 2.6], [0.3, 6, -0.4], [0.47, 6, 0.6], [0.63, 5, 0.45, 2.2], [0.7445, 3, 0, 2.6], [0.8, 6, -0.5], [0.93, 5, -0.4, 2.2]],
    hazards: [{ type: 'crosser', at: 0.12, period: 4.6, look: 'drone' }, { type: 'strip', at: 0.33, len: 18, side: 0.5 }, { type: 'crosser', at: 0.5, side: -1, period: 3.4, look: 'orb' }, { type: 'crosser', at: 0.66, period: 4.2, look: 'drone' }, { type: 'bollard', at: 0.86, side: 0.45, look: 'rock' }, { type: 'crosser', at: 0.96, period: 4.4, look: 'orb' }],
    theme: {
      decor: 'sky', fog: 0x0a1230, fogD: 0.0024, skyTop: '#02030d', skyMid: '#132a5c', skyLow: '#7ad9ff',
      neonL: 0x35f2a4, neonR: 0x8fb0ff, accent: 0xffc83d, win: ['#ffd98a', '#a8e8ff', '#c9ffe8'],
      bH: [20, 60], bW: [10, 18], setback: [10, 40], density: 0, signs: 0, ground: '#0a1030', groundY: -60, baseY: 0, clouds: true,
      light: 0xc8e0ff, rain: 0, music: { bpm: 120, root: 45, prog: [0, -5, -3, -7] },
    },
  },
];

// ---- Career: thirteen events across all eleven maps, three rivals who keep score, and a final ----------
// A rival is one of the drivers, in a car of their own, a little quicker than the bots of their class, and
// they remember every race against you: what they say depends on the score between you.
const RIVALS = {
  kira: { id: 'kira', name: 'KIRA', heroId: 'kira', car: 'cobra', color: '#ff7ae0', parts: { rear: 'thrusters' },
    meet: 'The house always wins. Let us see your numbers.', ahead: 'Same result as last time. Predictable.', behind: 'A lucky streak. I am auditing it.', beat: 'Fine. Write it down. It will not happen twice.', won: 'Paid in full. Thank you for playing.' },
  fang: { id: 'fang', name: 'FANG', heroId: 'fang', car: 'scorpion', color: '#ff5a3c', parts: { front: 'spikeram' },
    meet: 'Fresh meat on my streets.', ahead: 'Still breathing my exhaust?', behind: 'That was the last time. Count on it.', beat: 'You got lucky with the line. Next time I take it.', won: 'Told you. My streets.' },
  tempest: { id: 'tempest', name: 'TEMPEST', heroId: 'tempest', car: 'phoenix', color: '#7ab8ff', parts: { top: 'scoop' },
    meet: 'I do not race. I happen.', ahead: 'Forecast: you, losing.', behind: 'The storm comes back around.', beat: 'You outran weather. Remarkable.', won: 'Nobody outruns weather.' },
  paragon: { id: 'paragon', name: 'PARAGON', heroId: 'paragon', car: 'singularity', color: '#ffd24a', boss: true, parts: { front: 'spikeram', rear: 'afterburner', top: 'crown' },
    meet: 'Everyone who reached me thought they were ready.', ahead: 'Again? Then once more.', behind: 'You remember the way to the top. So do I.', beat: 'The crown is yours. Wear it well.', won: 'Not ready. Not yet.' },
};
// type: race (finish in the top place), rival (finish ahead of every rival named), ta (a lap under target
// seconds, a time trial), boss (win, against the three rivals and Paragon). prize: given once a tier is all won.
const CAREER = [
  { name: 'ROOKIE', cls: 0, prize: { kind: 'kart', rarity: 'rare' }, events: [
    { type: 'race', track: 0, place: 3, reward: 300 }, { type: 'rival', track: 1, rivals: ['kira'], reward: 400 }, { type: 'ta', track: 2, target: 36, reward: 350 }] },
  { name: 'CONTENDER', cls: 0, prize: { kind: 'hero', rarity: 'epic' }, events: [
    { type: 'race', track: 6, place: 3, reward: 450 }, { type: 'ta', track: 7, target: 44, reward: 450 }, { type: 'rival', track: 3, rivals: ['fang'], reward: 600 }] },
  { name: 'PRO', cls: 1, prize: { kind: 'kart', rarity: 'epic' }, events: [
    { type: 'race', track: 4, place: 2, reward: 700 }, { type: 'rival', track: 8, rivals: ['kira'], reward: 800 }, { type: 'ta', track: 10, target: 47, reward: 750 }] },
  { name: 'ELITE', cls: 2, prize: { kind: 'kart', rarity: 'mystical' }, events: [
    { type: 'race', track: 5, place: 1, reward: 1100 }, { type: 'rival', track: 9, rivals: ['tempest'], reward: 1300 }, { type: 'rival', track: 0, rivals: ['fang'], reward: 1200 }] },
  { name: 'FINAL', cls: 2, prize: { kind: 'hero', id: 'paragon' }, events: [
    { type: 'boss', track: 2, rivals: ['kira', 'fang', 'tempest', 'paragon'], reward: 5000 }] },
];
