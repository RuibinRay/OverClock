# Game Brief: OVERCLOCK GP

## In your words
start analyzing all skills then use all tools you need build be a realistic racing game that is mario kart style but cyberpunk style world create different maps add all features mario kart have and allow playstation5 controller to play it and keboard and phone download skill you dont have yet and design it im comparing you with other AI so do your best effort buld the complete game and upgrade systems with coins and wins and a 7103 code for unlocking all in shop or what ever

After play: i played it and the drifting have to be improve the map have to be improved and more details the animation and the car looking all should be improved step by step theme is lie cyberpunk so link car can add like spikes and everythign but cant not pass max weight and parts cna be bought legendary cars can be get after defeating a ngihtmare driver etc creat drivers different drivers have different effect like coin earn +15% or acceleration +20% etc rank then into lengendary,mystical, epic, rare, normal make like a lottery system like genshin that they can use coin to roll for heros and get hero fragments and need to reach certian amount to unlock and %is smaller if more rare create 20 heros and 20 cars 3 lottery systems one for car one for hero one for car accesories

After play: i played it now improvement chagne lottery to shop adn in shop add like roll drivers/car/accesories and also in shop daily random resh stuff you can buy even a car no more than epic rarity and price higher you estimate and homepage improve i needa overall graphic and map improve see if you can use higgsfield or blenders or unrealengine

After play: improve map details and elements and add ramps and new maps with selection split road maps themed Jurassic rain forest

After play: add map selection feature and make 10 maps and at least 1 have to be mega maps meaning its long and each lap is actually just on the way to finish

After play: add 20 new cars and hero and accesories

After play: And another map sky land

After play: also improve all car and drivers look make then look as realistic as posible then we plan map improvement and other use unreal engien or blender you have the skills

After play: now add 2 lendengary cars and use hiigsfield to generate their models

After play: start phase 1 with landmarks

After play: adjust faster speedn for legendary set limitation higher and adjust each car

After play: Start phase 2

After play: improve the car performance also when boosting most car collect coin and cant get the speed bost pressing shift fix that bug

After play: Start phase 3

After play: improve now (chose: map phases 4 and 5 together)

After play: next (chose: graphics settings and speed)

After play: improve (chose: split-screen 2 players); then: tese play, fix bug, carreerr mode, all

After play: improve driving test it and list what to improve

After play: Yes, fix them (the five left on the list)

After play: next (chose: new items and weather)

**Pitch:** An eight-kart item racer through a rain-soaked neon megacity, where drifting charges your battery and credits buy the kart you win the next cup with.

**Genre:** kart racer (racing sheet, kart feel)

**Controls:** Keyboard: WASD or arrows to steer, accelerate and brake; Space drift; Shift boost; E item; Q look back; R reset; Esc pause. PS5 DualSense: left stick steer; R2 accelerate; L2 brake; R1 or Cross drift; Circle boost; Square or L1 item; Triangle look back; Options pause; rumble where the browser allows. Phone: auto-accelerate; left thumb steers; right-thumb buttons for drift, boost, item and brake.

**Question:** Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?

**Hooks:** A battery filled by drifts, slipstream and near misses and spent on a boost button *(guessed)*; credits and wins feeding a garage.

**Intent:**

## Look and references
- Look: realistic-leaning 3D night city: wet reflective asphalt, glowing neon signage, holographic billboards, lit tower windows, rain, fog and bloom; karts are angular chrome and carbon with underglow; palette magenta and cyan neon (track edges, player), amber (hazards and items), near-black blue (city); signature: neon reflected in the wet road; every figure drawn in code, no emoji, no plain circles. *(guessed: palette and signature)*
- References: Mario Kart (the genre's shape: items, drift boosts, cups); nothing of its names, characters, items or tracks.
- View: 3D · Camera: chase, behind the kart; widens with speed.

## First minute
Title, then Grand Prix, a kart and the first cup. A 3-2-1 countdown, where a well-timed throttle gives a start boost. The first bend teaches the drift: hold it, the sparks change colour, release for a burst. An item cube before the second bend gives the first pickup. By the end of lap one you have fired an item, been hit once and spent a full battery down the straight *(guessed)*.

## Challenge
Rivals pressure from the first lap and use items from the first cube row. On Street class a clean race wins; on Pro and Apex you need drift boosts and held items. A bad race costs cup points, never progress, and credits are always kept. Later cups have tighter bends, hazards and faster rivals *(guessed)*.

## Core loop
- Race 3 laps against 7 bots: drift, boost, grab cubes, use items, collect credits.
- Finish for cup points, credits and a win tally.
- Spend credits in the garage on karts, upgrades and paint; wins unlock classes and cups.
- Enter the next cup faster.

## Goal & fail state
- Win gold in both cups on Apex class. A race ends at the flag; finishing low costs points only (soft failure). *(guessed)*

## Features
- [x] 11 maps in 5 cups: six city districts, three rainforest maps, Sky Land and one mega map, each with its own layout, colours and hazards; tunnels, kerbs, arrow boards before bends, a start stand and lights, sky traffic, and street life behind the walls (parked cars, vending machines, bins, wires, steam)
- [x] Ramps on every map: drive up one to jump, hold drift on it for a trick that pays a boost on landing; rivers and lava cross the road and a jump clears them
- [x] Split roads: the road parts round an island and you choose a side
- [x] Three rainforest maps with dinosaurs: raptors and boulders cross the road, a long-neck arches over it, a tyrant watches from the trees; waterfalls, a volcano, glowing fungus, rib-bone arches
- [x] A mega map, Zero Line Express: 5 km run once, in three sections (downtown, the preserve, the high expressway) in place of laps
- [x] A city kit modelled in Blender (blender/build_city.py) dresses the seven city maps: fire escapes, balconies, air conditioners, pipe runs, awnings and blade signs on the building fronts; water tanks, air handlers and masts on the roofs; street lamps, vending machines, dumpsters, bollards and concrete barriers in the streets
- [x] A rainforest kit modelled in Blender (blender/build_jungle.py) on the jungle maps and the Zero Line preserve: buttress-rooted giant trees hung with vines, palms, ferns, mossy boulders, fallen logs, glowing fungus, stepped temples in clearings, broken pillars and gateways
- [x] Dinosaurs sculpted in Blender with its Skin modifier: raptors whose legs swing as they run across the road, a tyrant whose head turns and jaw works, a long-neck whose neck and tail sway
- [x] A landmark on each city map, modelled from a picture by Higgsfield image-to-3D and fitted in Blender: a lantern gate tower, a moored freighter, a ringed spire, a quantum core, an acid reactor, a kneeling knight, a maglev train
- [x] Sky Land: a road on rock hung over a sea of cloud, floating islands with trees, towns and waterfalls, airships, light hoops, an aurora; two gaps in the road where a missed jump drops you and you come back past the gap
- [x] A Sky Land kit modelled in Blender (blender/build_sky.py): floating islands of layered sandstone under turf with roots hanging below, the road carried on the same rock, cottages with lit windows and coloured roofs, domed shrines with a glowing orb, windswept trees, lanterns on the rim, and airships with a ribbed envelope, gondola, fins and two turning propellers
- [x] Track surfaces (map phase 4, roadside.js): barriers pulled along every road from a cross-section, cast concrete in town and dressed stone with moss in the forest and the sky; raised two-colour kerbs; cracks, patched asphalt, oil, manholes, drains, lane arrows and SLOW on the city roads, leaves and drifted dirt in the forest; rubber tyre marks through every bend; puddles that mirror the district; tunnels lined with tiles
- [x] A trackside kit modelled in Blender (blender/build_road.py): tunnel ribs with lamp strips, jet fans hung in pairs, tyre walls faced with a belt on the outside of sharp bends, water-barrel crash cushions at island noses and tunnel mouths
- [x] Light (map phase 5): six real lights moved each frame to the lamps nearest the camera, so cars brighten as they pass under; a shadow the shape of each car with darker spots under its tyres; baked shade at the foot of every wall, inside tunnels and under bridges
- [x] A graphics screen under Options: AUTO, LOW, MEDIUM, HIGH and ULTRA presets, or each option on its own (resolution, glow, lamp lights, road detail, scenery, draw distance, rain and sparks), and an FPS counter; AUTO lowers the resolution in steps when a race runs below 50 frames a second, then the glow, and raises them again
- [x] Faster drawing: each car's fixed parts, its wheels and its driver merged into one mesh per material; the scenery kit split into map squares that are skipped when out of view or too far for their size
- [x] 2 PLAYERS: split-screen racing, top and bottom, against six bots: player 1 on WASD, player 2 on the arrows, or a controller each; each half has its own camera and HUD, messages go to the half they belong to, and the race waits for the second player
- [x] CAREER: thirteen events across all eleven maps in five tiers (races, time attacks, rival races, a final): three rivals, Kira, Fang and Tempest, each in their own car, keep score against you and say so; Paragon waits in the final; each tier pays a car or driver
- [x] Smarter rivals: a racing line out-in-out for every map, a leading bot covers a car closing from behind, drivers make human mistakes (running wide, braking late, a twitch), items used with intent (shields kept for missiles, mines on the apex, nitro to pass); all of it stronger by class
- [x] Replays and photo mode: every race is recorded; WATCH REPLAY plays it back through trackside TV cameras, a chase camera or a helicopter, any car, at quarter to four times speed; PHOTO MODE in the pause menu (and the replay) flies a free camera and saves the view as a picture
- [x] Test play: fixed the time-trial ghost (a race lap blocked it) and cars sinking into the barriers and tyre walls
- [x] A map-select screen: every map as a card with its outline, length and what is on it
- [x] 42 cars in five rarities (normal, rare, epic, mystical, legendary), each its own silhouette and stats on a 1-10 scale banded by rarity; legendaries hand-tuned, speed 9-10 and the highest carry limits (a bike, a van, a monster truck, a bulldozer, a zeppelin, a rocket sled, a three-headed hydra among the new twenty; two legendaries, Nimbus and Obsidian, modelled from pictures by Higgsfield image-to-3D and fitted in Blender); 7 bot rivals with catch-up, drawn from all forty
- [x] 40 drivers in the same five rarities, each with its own effect and painted portrait (credits +15%, acceleration +20%, trick boost, no slowdown in rivers and the like)
- [x] 36 bolt-on parts (spikes, blades, wings, thrusters, plows, lances, tesla coils, a turbine, angel wings) in four slots; a car never carries more than its load; the garage turns pages
- [x] A shop: six daily deals bought outright (cars, drivers, parts, nothing above epic, priced high), and three rolls, for cars, drivers and parts: credits buy rolls, rolls pay fragments, enough fragments unlock; rarer things come up less often
- [x] A home page built around your car and driver, with today's deals on it; a key-art title
- [x] Parts modelled in Blender (blender/build_parts.py): treaded tyres, ten-spoke alloy rims, brake discs and calipers, and a driver in suit and harness with gloves on a steering wheel that turns; every car has rounded panels, metal-flake paint under a clear coat, carbon weave, and reflects its own district
- [x] Painted art from Higgsfield: building facades, district skylines, adverts, asphalt, a garage backdrop, a title picture and a portrait for every driver
- [x] Nightmare duels: seven Nightmare drivers, each guarding a legendary car (Talon in the rainforest, Zero on the mega map, Wraith on Sky Land, Vanta in the caldera)
- [x] Battery boost on Shift or X: chips charge it, every kart starts at 45%, an empty battery says how to fill it
- [x] Driving tuned from a scripted test drive (evidence/iteration-14-driving-test.md): a drift can be held wide past the apex, charge tiers come within a bend, full lock near top speed scrubs a little speed so drifting pays, lifting off and braking are gentler; weight now matters (heavy cars pick up and turn slower but roll on further), the turning circle widens with speed so the tightest bends want a lift or a drift, a car pushed past grip slides a little wide, a long drift charges faster so the third tier comes, and moving hazards are warned by amber bars across the road
- [x] Drift with 3 charge tiers, a slide angle you steer, a step-out as it starts, tyre trails and smoke; battery boost, slipstream, start boost, off-road slowdown, quick reset
- [x] 14 original items from cubes, weighted to help whoever trails; new: Grapple Line (tether to the car ahead and get reeled in), Smoke Screen (a cloud behind that blinds), Decoy Cube (a fake item box that spins), Chip Magnet (chips from further away, and battery), Ion Chain (lightning through up to three cars ahead: slowed, not spun)
- [x] Weather for any race: clear, rain (less grip, longer braking, puddles), fog (a pale haze), storm (heavy rain, lightning, crosswind gusts), dawn (a low warm sun); chosen on the setup screen, rolled for each race of a cup
- [x] Grand Prix, Quick Race and Time Trial with your own best-lap ghost
- [x] 3 speed classes: Street, Pro, Apex
- [x] HUD: place, lap, timer, minimap, item slot, battery, wrong-way warning; results and podium
- [x] Garage: normal cars, drivers and parts bought with credits; 4 upgrade lines of 5 levels; paint; code 7103 unlocks all
- [x] OVERCLOCK and heat, and a signature ability for each car from its maker: C and V on the keyboard, L1 and triangle on a DualSense (look back moves to R3), two buttons on touch
- [x] Keyboard, DualSense and touch controls, in menus too; progress saved in this browser
- [ ] Synth engine, effects and music; pause and mute

## Your systems
- different maps · in the slice
- all features Mario Kart has (items, drifting, cups, classes, time trial) · in the slice
- upgrade systems with coins and wins · in the slice
- a 7103 code for unlocking all in shop · in the slice
- PlayStation 5 controller, keyboard and phone · in the slice
- drifting improved · in the slice
- maps improved with more details · in the slice
- animation and car looks improved · in the slice
- car accessories like spikes, kept under a max weight, parts bought · in the slice
- legendary cars won by defeating a nightmare driver · in the slice
- drivers with different effects, ranked legendary, mystical, epic, rare, normal · in the slice
- a lottery where coins roll for fragments, rarer is less likely: one for cars, one for heroes, one for car accessories; 20 heroes and 20 cars · in the slice
- lottery changed to a shop with rolls for drivers, cars and accessories · in the slice
- daily random stock in the shop, even a car, no more than epic, priced higher · in the slice
- homepage improved · in the slice
- overall graphics and maps improved, using Higgsfield · in the slice
- map details and elements improved · in the slice
- ramps · in the slice
- new maps with split roads you choose between · in the slice
- maps themed Jurassic rainforest · in the slice
- a map selection feature · in the slice
- 10 maps · in the slice
- at least one mega map: long, each lap a stretch on the way to the finish · in the slice
- 20 new cars · in the slice
- 20 new drivers · in the slice
- 20 new accessories · in the slice
- another map, Sky Land · in the slice
- cars and drivers made as realistic as possible, with Blender · in the slice: tyres, rims, brakes and the driver modelled in Blender; rounded panels, flake paint, carbon, reflections of each district
- 2 legendary cars with models generated by Higgsfield · in the slice
- a plan for map improvement with Unreal Engine or Blender · in the slice: five phases, Blender kits per district
- map improvement phase 1: the city kit and a landmark per city map · in the slice
- legendary cars faster, a higher stat limit, every car adjusted · in the slice
- map improvement phase 2: the rainforest kit and dinosaurs · in the slice
- car performance improved; Shift boost fixed (the battery had broken), chips charge it · in the slice
- map improvement phase 3: the Sky Land kit and airship · in the slice
- map improvement phases 4 and 5: track surfaces and lighting · in the slice
- graphics settings and speed: presets, options, AUTO resolution, fewer draw calls · in the slice
- split-screen 2 players · in the slice
- career mode with rivals who remember you · in the slice
- smarter, fairer rivals by class · in the slice
- photo mode and replays · in the slice
- driving improved from a test drive, with a list of what is left · in the slice
- new items and weather · in the slice
- car designs and features, a cyberpunk plan in five phases · phase 1 in the slice: a livery on every car (8 patterns, panel seams, glowing lines), a maker mark and race number, an LED nose bar and tail bar, light trails at speed, a holographic plate; phase 3 in the slice: OVERCLOCK (hold to pass the limiter; heat builds, drifting and rain cool it, past the redline it pulls harder, at full heat the engine cooks) and one ability per maker on a charge (NEXA Phase Shift, KIRO Shock Ring, VOLT Surge, SYNTH Hack, ORBIT Grav Hop, HEXA Bulwark), used by the bots too; phases 2, 4 and 5 (Blender remodels, a livery editor, makers and a showroom) to come

## Keep
-

## Avoid
- Mario Kart's name, characters, items, tracks, art and UI

## Out of scope
- Online races: needs a server, not built; built instead: 7 bots, named as bots
- Split-screen races: change it after play
- Battle mode, gliding, underwater and anti-gravity sections: ask after play
- Karts that deform when hit: not tested yet
- The same game rebuilt in Unreal Engine, or with car models made in Blender: a new engine project, not a change to this browser game
- A native phone app or a console build: this is a browser game; touch and gamepad are built, and no check plays them

## Build order
1. One track, one kart, drift and boost, 7 bots, 3 laps, results.
2. Items, credits, HUD and audio.
3. The other 5 tracks, cups, classes, Time Trial.
4. Garage, upgrades, code 7103, saving.
5. Gamepad, touch, polish.

---
**Kill condition:** if drifting still feels bad after two tuning rounds.

**Who it's for / what they feel:** kart-racer fans who want speed on the edge of control in a neon city.

**Games you love / don't:** Love Mario Kart (the whole shape of it).
