// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.6, min: 0, max: 1, step: 0.05 },

  // ---- Handling: the kart feel ---------------------------------------------------------
  top_speed: { value: 31, min: 15, max: 60, step: 0.5 },            // m/s, Street class, an average kart
  stat_speed_base: { value: 0.95, min: 0.6, max: 1.2, step: 0.01 },  // top-speed factor before the car's speed stat
  stat_accel_base: { value: 0.82, min: 0.4, max: 1.4, step: 0.01 },  // acceleration factor before the car's accel stat (plus 0.05 a point)
  stat_speed_per: { value: 0.021, min: 0, max: 0.06, step: 0.001 },  // top-speed factor per point of speed stat (1 to 10)
  city_kit_density: { value: 1, min: 0, max: 2, step: 0.05 },        // how thickly the Blender city kit dresses facades, roofs and streets
  auto_fps_low: { value: 50, min: 20, max: 120, step: 1 },           // AUTO graphics: below this many frames a second, the resolution steps down
  auto_fps_high: { value: 57, min: 20, max: 144, step: 1 },          // ... and at this or above, steady for six seconds, it steps back up
  auto_res_min: { value: 0.55, min: 0.3, max: 1, step: 0.05 },        // ... never below this share of the screen's pixels
  kit_chunk: { value: 300, min: 40, max: 1000, step: 10 },           // metres a square of the map covers when the kit is split for the camera to skip
  kit_view_per_metre: { value: 70, min: 10, max: 300, step: 5 },     // a kit piece is drawn out to this many times its own size away
  kit_view_min: { value: 140, min: 40, max: 800, step: 10 },         // ... and never nearer than this, metres
  sky_kit_light: { value: 1.4, min: 1, max: 4, step: 0.1 },          // how much brighter the Sky Land rock, grass and timber are than their baked colour, against the night light
  sky_kit_glow: { value: 0.2, min: 0, max: 1, step: 0.02 },          // how much the Sky Land pieces glow in their own colour, so cliffs facing down out of the light still show their strata
  accel: { value: 15, min: 4, max: 40, step: 0.5 },                 // m/s^2 from a standstill
  brake: { value: 26, min: 10, max: 60, step: 1 },                  // m/s^2
  reverse_speed: { value: 8, min: 2, max: 20, step: 0.5 },          // m/s
  coast_drag: { value: 0.18, min: 0, max: 2, step: 0.05 },           // share of speed lost each second off the throttle
  turn_rate: { value: 1.3, min: 0.5, max: 3, step: 0.05 },          // rad/s at racing speed, no drift
  brake_turn_bonus: { value: 1.35, min: 1, max: 2, step: 0.05 },    // turn rate multiplier while braking
  turn_speed_loss: { value: 0.3, min: 0, max: 0.7, step: 0.02 },     // share of turn rate lost at top speed (by the square of speed): wider circles when fast
  grip_slide_from: { value: 0.8, min: 0.3, max: 1, step: 0.02 },     // share of top speed above which full lock pushes past grip
  grip_slide: { value: 0.05, min: 0, max: 0.3, step: 0.01 },         // share of speed that pushes the car sideways, out of the bend, at full lock and top speed
  grip_slide_yaw: { value: 0.12, min: 0, max: 0.5, step: 0.01 },      // rad the tail comes round when sliding
  weight_accel: { value: 0.08, min: 0, max: 0.3, step: 0.01 },        // acceleration lost by the heaviest car (gained by the lightest)
  weight_turn: { value: 0.06, min: 0, max: 0.3, step: 0.01 },         // turn rate lost by the heaviest car (gained by the lightest)
  weight_coast: { value: 0.3, min: 0, max: 0.8, step: 0.05 },         // share less speed the heaviest car loses off the throttle
  steer_scrub: { value: 0.1, min: 0, max: 0.5, step: 0.01 },        // share of speed lost each second at full lock near top speed, not drifting
  steer_smooth: { value: 9, min: 2, max: 30, step: 0.5 },           // 1/s, how fast keys reach full lock

  // ---- Drift: hold to slide, release for a burst ----------------------------------------
  drift_min_speed: { value: 9, min: 3, max: 30, step: 0.5 },       // m/s needed to start a drift
  drift_turn_wide: { value: 0.08, min: 0, max: 2, step: 0.01 },   // rad/s, steering out of the slide: near straight, so a drift can be held wide past the apex
  drift_turn_tight: { value: 2.3, min: 1, max: 4, step: 0.05 },    // rad/s, steering into the slide
  drift_slip: { value: 0.36, min: 0, max: 1, step: 0.02 },          // rad the body yaws into the bend, steering straight
  drift_slip_steer: { value: 0.26, min: 0, max: 0.8, step: 0.02 },    // rad more when steering in, less when steering out
  drift_kick: { value: 0.14, min: 0, max: 0.5, step: 0.01 },          // share of speed the tail steps out with as a drift starts
  drift_kick_fade: { value: 3.5, min: 0.5, max: 12, step: 0.25 },     // 1/s, how fast that step-out dies away
  drift_charge_base: { value: 0.7, min: 0.1, max: 3, step: 0.05 },  // charge a second while drifting
  drift_charge_in: { value: 0.6, min: 0, max: 3, step: 0.05 },      // ... more a second steering into the slide
  drift_charge_grow: { value: 0.3, min: 0, max: 2, step: 0.05 },     // a drift charges this much faster for each second it is held
  drift_release_kick: { value: 1.2, min: 0, max: 6, step: 0.1 },      // m/s added at once per charge tier on release
  drift_tier1: { value: 0.5, min: 0.2, max: 3, step: 0.05 },        // charge for the first spark colour
  drift_tier2: { value: 1.1, min: 0.5, max: 5, step: 0.05 },        // second
  drift_tier3: { value: 1.7, min: 1, max: 8, step: 0.1 },           // third
  drift_boost1: { value: 0.8, min: 0.1, max: 3, step: 0.05 },       // s of boost on release at tier 1
  drift_boost2: { value: 1.4, min: 0.2, max: 4, step: 0.05 },       // tier 2
  drift_boost3: { value: 2.2, min: 0.3, max: 6, step: 0.05 },       // tier 3

  // ---- Boost and the battery ------------------------------------------------------------
  boost_speed_mult: { value: 1.35, min: 1.05, max: 2, step: 0.01 }, // top speed while boosting
  boost_accel: { value: 36, min: 5, max: 80, step: 1 },             // extra m/s^2 while boosting
  battery_drift_fill: { value: 0.13, min: 0, max: 1, step: 0.01 },  // battery per second of drift
  battery_slip_fill: { value: 0.1, min: 0, max: 1, step: 0.01 },    // battery per second in a slipstream
  battery_nearmiss_fill: { value: 0.12, min: 0, max: 1, step: 0.01 }, // battery per near miss
  battery_chip_fill: { value: 0.07, min: 0, max: 0.5, step: 0.01 }, // battery per credit chip: chips are the easy way to charge
  battery_start: { value: 0.45, min: 0, max: 1, step: 0.05 },       // battery each kart starts a race with
  battery_burn: { value: 0.36, min: 0.05, max: 2, step: 0.01 },     // battery per second while burning
  battery_min_start: { value: 0.15, min: 0, max: 1, step: 0.01 },   // battery needed to start a burn
  slipstream_range: { value: 16, min: 4, max: 40, step: 1 },        // m behind a rival
  slipstream_time: { value: 0.8, min: 0.1, max: 3, step: 0.05 },    // s in the wake before it pulls
  slipstream_bonus: { value: 1.06, min: 1, max: 1.3, step: 0.01 },  // top speed in the wake
  pad_boost: { value: 1.0, min: 0.2, max: 4, step: 0.05 },          // s of boost from a boost pad
  start_boost_min: { value: 0.1, min: 0, max: 1, step: 0.01 },      // s of throttle before GO, earliest good
  start_boost_max: { value: 0.6, min: 0.1, max: 2, step: 0.01 },    // latest good
  start_stall: { value: 1.7, min: 0.5, max: 4, step: 0.05 },        // s of throttle before GO that floods the motor
  start_boost_time: { value: 1.4, min: 0.2, max: 4, step: 0.05 },   // s of boost for a good start

  // ---- Ramps and the air ------------------------------------------------------------------
  ramp_height: { value: 1.6, min: 0.5, max: 4, step: 0.1 },             // m at the lip, read when a track loads
  ramp_launch: { value: 0.24, min: 0.05, max: 0.6, step: 0.01 },      // share of speed turned into lift at the lip
  gravity: { value: 22, min: 6, max: 60, step: 1 },                   // m/s^2 in the air
  air_steer: { value: 0.35, min: 0, max: 1, step: 0.05 },             // share of steering left in the air
  trick_boost: { value: 0.9, min: 0, max: 3, step: 0.05 },            // s of boost for a trick, paid on landing
  fall_time: { value: 1.1, min: 0.3, max: 3, step: 0.1 },             // s spent falling after missing a gap jump
  fall_restart: { value: 8, min: 0, max: 25, step: 1 },               // m/s a kart has when it comes back past the gap

  // ---- Road, walls, bumps ---------------------------------------------------------------
  road_half_width: { value: 9, min: 5, max: 16, step: 0.5 },        // m, read when a track loads
  shoulder: { value: 2.5, min: 0, max: 8, step: 0.5 },              // m of rough grate before the wall
  offroad_mult: { value: 0.62, min: 0.2, max: 1, step: 0.01 },      // top speed on the grate
  wall_loss: { value: 0.45, min: 0, max: 1, step: 0.01 },           // speed lost on a square wall hit
  wall_face: { value: 0.32, min: 0, max: 1, step: 0.01 },           // metres the barrier's foot stands in from the wall line
  kart_wall_half: { value: 1.3, min: 0.5, max: 2, step: 0.05 },     // half a car's width, where it meets a wall
  tyre_wall_depth: { value: 0.42, min: 0, max: 1.5, step: 0.02 },   // metres a tyre wall stands further in, on the outside of sharp bends
  bump_loss: { value: 0.06, min: 0, max: 0.5, step: 0.01 },         // speed lost bumping a rival
  slope_pull: { value: 5, min: 0, max: 15, step: 0.5 },             // m/s^2 per unit of slope
  near_miss_dist: { value: 3.1, min: 2, max: 6, step: 0.1 },        // m, a pass this close is a near miss

  // ---- Road surfaces and light (map phases 4 and 5) ------------------------------------
  kerb_height: { value: 0.12, min: 0, max: 0.4, step: 0.01 },        // metres the outer edge of a kerb stands above the road
  road_decals: { value: 1, min: 0, max: 3, step: 0.1 },              // how many cracks, patches, oil stains and leaves mark the road
  tyre_marks: { value: 1, min: 0, max: 3, step: 0.5 },               // sets of rubber lines through each bend (0: none)
  puddles: { value: 1, min: 0, max: 3, step: 0.1 },                  // puddles on wet city roads and forest mud, about one per 30 m at 1
  edge_shade: { value: 0.5, min: 0, max: 1, step: 0.05 },            // how dark the road gets at the foot of each wall
  tunnel_shade: { value: 0.35, min: 0, max: 0.9, step: 0.05 },       // how much darker the road is inside a tunnel, between its lamps
  bridge_shade: { value: 0.45, min: 0, max: 0.9, step: 0.05 },       // how much darker the road is under a bridge
  bridge_shade_wall: { value: 0.6, min: 0.2, max: 1, step: 0.05 },   // how bright a barrier stays under a bridge
  lamp_lights: { value: 6, min: 0, max: 12, step: 1 },               // real lights handed to the lamps nearest the camera (halved at low quality)
  lamp_light_power: { value: 110, min: 0, max: 400, step: 5 },       // each lamp light's strength, candela
  lamp_light_reach: { value: 22, min: 6, max: 60, step: 1 },         // metres a lamp's light reaches
  kart_shadow: { value: 0.8, min: 0, max: 1, step: 0.05 },           // how dark the shadow under each car is

  hazard_hit_radius: { value: 2.1, min: 1, max: 3, step: 0.05 },     // metres from a moving hazard's centre that spins a car
  split_wait: { value: 25, min: 5, max: 120, step: 1 },              // split screen: seconds the other player has to finish after the first does

  replay_max_seconds: { value: 600, min: 60, max: 1800, step: 30 },   // the longest race a replay keeps
  replay_tv_spacing: { value: 70, min: 20, max: 300, step: 5 },        // metres between the replay's trackside TV cameras
  photo_range: { value: 120, min: 20, max: 500, step: 5 },             // metres photo mode's camera may fly from the car in focus

  // ---- OVERCLOCK and heat (car phase 3) ----------------------------------------------------
  oc_speed: { value: 1.1, min: 1, max: 1.5, step: 0.01 },            // top speed while overclocked
  oc_redline_speed: { value: 1.06, min: 1, max: 1.3, step: 0.01 },   // ... and a little more past the redline
  oc_redline: { value: 0.75, min: 0.3, max: 0.98, step: 0.01 },      // heat where the redline starts
  oc_accel: { value: 5, min: 0, max: 20, step: 0.5 },                // m/s^2 of extra pull while overclocked
  oc_heat: { value: 0.26, min: 0.02, max: 2, step: 0.01 },           // heat per second while overclocked
  oc_burn_heat: { value: 0.12, min: 0, max: 1, step: 0.01 },         // ... and more while burning the battery too
  oc_cool: { value: 0.1, min: 0, max: 1, step: 0.01 },               // heat lost per second off the overclock
  oc_cool_drift: { value: 0.3, min: 0, max: 2, step: 0.01 },         // ... and more while drifting
  oc_cool_wet: { value: 1.4, min: 1, max: 3, step: 0.05 },           // rain and storms cool faster
  oc_start_max: { value: 0.9, min: 0.3, max: 1, step: 0.01 },        // too hot to start an overclock above this
  oc_overheat_time: { value: 2.6, min: 0.5, max: 8, step: 0.1 },     // seconds the engine cooks at full heat
  oc_overheat_speed: { value: 0.7, min: 0.3, max: 1, step: 0.01 },   // top speed while it cooks
  oc_overheat_left: { value: 0.45, min: 0, max: 0.9, step: 0.01 },   // heat left once it has cooked
  oc_ai_max: { value: 0.8, min: 0.3, max: 1.2, step: 0.01 },         // the heat a careful bot stops at

  // ---- Abilities, one per maker (car phase 3) --------------------------------------------
  ab_charge_time: { value: 15, min: 3, max: 60, step: 0.5 },         // seconds to charge from empty
  ab_drift_fill: { value: 0.06, min: 0, max: 0.5, step: 0.01 },      // charge per drift tier on release
  ab_start: { value: 0.3, min: 0, max: 1, step: 0.05 },              // charge at the start of a race
  ab_ai_delay: { value: 1.2, min: 0, max: 10, step: 0.1 },           // a bot waits this long once charged
  ab_ai_late: { value: 9, min: 1, max: 40, step: 0.5 },              // ... and uses it anyway after this
  phase_time: { value: 1.8, min: 0.3, max: 5, step: 0.1 },           // NEXA: seconds as light
  shock_radius: { value: 13, min: 4, max: 40, step: 0.5 },           // KIRO: m
  shock_drain: { value: 0.4, min: 0, max: 1, step: 0.05 },           // KIRO: battery taken from each car struck
  surge_boost: { value: 1.3, min: 0, max: 4, step: 0.1 },            // VOLT: seconds of boost
  hack_range: { value: 50, min: 10, max: 150, step: 1 },             // SYNTH: m ahead
  hop_vy: { value: 9.5, min: 3, max: 20, step: 0.5 },                // ORBIT: m/s up
  bulwark_time: { value: 3.2, min: 0.5, max: 8, step: 0.1 },         // HEXA: seconds
  bulwark_shove: { value: 1.2, min: 0, max: 4, step: 0.1 },          // HEXA: m a touched car is pushed

  // ---- Car livery and lights (car phase 1) ------------------------------------------------
  livery_glow: { value: 0.45, min: 0, max: 3, step: 0.05 },          // how brightly a livery's lines glow
  livery_boost_glow: { value: 1.6, min: 0, max: 5, step: 0.1 },      // ... and how much more on boost
  trail_len: { value: 22, min: 4, max: 60, step: 1 },                // points in each light trail
  trail_min_speed: { value: 16, min: 0, max: 60, step: 1 },          // m/s before the trails show

  // ---- New items and weather --------------------------------------------------------------
  grapple_range: { value: 70, min: 10, max: 200, step: 5 },         // metres ahead a grapple line reaches
  grapple_time: { value: 2.2, min: 0.5, max: 6, step: 0.1 },         // seconds you are reeled in
  grapple_pull: { value: 30, min: 0, max: 80, step: 1 },             // m/s^2 the line adds, up to 1.3 times top speed
  smoke_life: { value: 7, min: 1, max: 20, step: 0.5 },              // seconds a smoke screen hangs
  smoke_radius: { value: 7, min: 2, max: 20, step: 0.5 },            // metres of it
  magnet_time: { value: 8, min: 1, max: 20, step: 0.5 },             // seconds a chip magnet works
  magnet_mult: { value: 4, min: 1, max: 10, step: 0.5 },             // times further it pulls chips from
  magnet_fill: { value: 0.05, min: 0, max: 0.3, step: 0.01 },        // battery a second it charges
  chain_range: { value: 45, min: 10, max: 120, step: 5 },            // metres to the first car an ion chain strikes
  chain_jump: { value: 25, min: 5, max: 80, step: 1 },               // metres it jumps on from there, up to three cars
  chain_slow: { value: 1.6, min: 0.2, max: 5, step: 0.1 },           // seconds each struck car is slowed
  gust_strength: { value: 2.2, min: 0, max: 8, step: 0.1 },          // storm: m/s a crosswind pushes a car sideways
  gust_time: { value: 1.4, min: 0.2, max: 4, step: 0.1 },            // storm: seconds a gust blows
  gust_gap: { value: 8, min: 2, max: 30, step: 0.5 },                // storm: seconds between gusts, on average

  // ---- Hits ------------------------------------------------------------------------------
  spin_time: { value: 1.1, min: 0.3, max: 4, step: 0.05 },         // s out of control after a hit
  slick_time: { value: 0.9, min: 0.2, max: 3, step: 0.05 },         // s sliding on coolant
  invuln_time: { value: 2.0, min: 0, max: 5, step: 0.1 },           // s safe after a hit ends

  // ---- Items -----------------------------------------------------------------------------
  item_roulette: { value: 1.3, min: 0.2, max: 4, step: 0.1 },       // s the item slot spins
  cube_respawn: { value: 2.5, min: 0.5, max: 15, step: 0.5 },       // s
  chip_respawn: { value: 7, min: 1, max: 30, step: 0.5 },           // s
  nitro_time: { value: 1.8, min: 0.3, max: 5, step: 0.1 },          // s of boost from a Nitro Cell
  seeker_speed: { value: 58, min: 30, max: 120, step: 1 },          // m/s
  seeker_life: { value: 9, min: 2, max: 20, step: 0.5 },            // s
  slug_speed: { value: 72, min: 30, max: 140, step: 1 },            // m/s
  slug_bounces: { value: 3, min: 0, max: 8, step: 1 },
  mine_life: { value: 45, min: 5, max: 120, step: 1 },              // s
  slick_life: { value: 25, min: 5, max: 90, step: 1 },              // s
  slick_radius: { value: 3.2, min: 1, max: 8, step: 0.1 },          // m
  firewall_time: { value: 10, min: 2, max: 30, step: 0.5 },         // s the shield waits for a hit
  emp_radius: { value: 24, min: 8, max: 60, step: 1 },              // m
  hardlight_time: { value: 6, min: 2, max: 15, step: 0.5 },         // s
  hardlight_speed: { value: 1.12, min: 1, max: 1.5, step: 0.01 },   // top speed while Hardlight
  lance_delay: { value: 2.0, min: 0.5, max: 5, step: 0.1 },         // s from call to strike
  lance_radius: { value: 7, min: 3, max: 20, step: 0.5 },           // m
  tt_nitros: { value: 3, min: 0, max: 9, step: 1 },                 // Nitro Cells in a Time Trial

  // ---- Rivals: the challenge -------------------------------------------------------------
  ai_skill_street: { value: 0.86, min: 0.6, max: 1.1, step: 0.005 }, // share of top speed the best bot uses
  ai_skill_pro: { value: 0.935, min: 0.6, max: 1.1, step: 0.005 },
  ai_skill_apex: { value: 0.99, min: 0.6, max: 1.15, step: 0.005 },
  ai_skill_spread: { value: 0.016, min: 0, max: 0.06, step: 0.002 },  // skill lost per place down the field
  ai_drift_charge: { value: 0.7, min: 0, max: 2, step: 0.05 },        // how fast a bot charges a drift, against 1 for a clean player drift
  ai_battery_gain: { value: 0.75, min: 0, max: 2, step: 0.05 },         // share of the drift battery gain a bot gets
  nightmare_rubber: { value: 1.6, min: 1, max: 4, step: 0.1 },         // how much harder a Nightmare driver chases than a bot
  nightmare_prize: { value: 400, min: 0, max: 5000, step: 50 },       // credits for beating one, before the class bonus
  ai_line_gain: { value: 215, min: 0, max: 600, step: 5 },            // metres of racing line per unit of bend (1/m)
  ai_line_inside: { value: 1.6, min: 0, max: 4, step: 0.1 },           // how hard the line cuts to the apex
  ai_line_outside: { value: 1.4, min: 0, max: 4, step: 0.1 },            // how wide it sets up before the bend and runs out after
  ai_line_late: { value: 3, min: 0, max: 10, step: 1 },                // samples (2 m each) the apex comes after the middle of the bend
  ai_line_street: { value: 0.45, min: 0, max: 1, step: 0.05 },         // how closely Street bots follow the racing line
  ai_line_pro: { value: 0.75, min: 0, max: 1, step: 0.05 },
  ai_line_apex: { value: 1, min: 0, max: 1, step: 0.05 },
  ai_defend_street: { value: 0, min: 0, max: 1, step: 0.05 },          // how hard a leading bot moves over to cover a car closing from behind
  ai_defend_pro: { value: 0.45, min: 0, max: 1, step: 0.05 },
  ai_defend_apex: { value: 0.8, min: 0, max: 1, step: 0.05 },
  ai_mistakes_street: { value: 3, min: 0, max: 20, step: 0.5 },        // mistakes a minute: running wide, braking late, a twitch of the wheel
  ai_mistakes_pro: { value: 1.6, min: 0, max: 20, step: 0.5 },
  ai_mistakes_apex: { value: 0.7, min: 0, max: 20, step: 0.5 },
  ai_item_smart_street: { value: 0.3, min: 0, max: 1, step: 0.05 },     // chance a bot waits for the right moment with an item (else uses it soon)
  ai_item_smart_pro: { value: 0.7, min: 0, max: 1, step: 0.05 },
  ai_item_smart_apex: { value: 1, min: 0, max: 1, step: 0.05 },
  ai_rival_calm: { value: 0.5, min: 0, max: 1, step: 0.05 },           // career rivals and Nightmares make this share of a bot's mistakes
  career_rival_edge: { value: 0.03, min: 0, max: 0.15, step: 0.005 }, // career: how much quicker a rival is than the best bot of the class
  career_boss_skill: { value: 1.02, min: 0.8, max: 1.2, step: 0.005 }, // career: Paragon's share of top speed in the final
  ai_cup_bonus: { value: 0.012, min: 0, max: 0.05, step: 0.002 },      // skill a bot gains in each later cup
  ai_rubber: { value: 0.07, min: 0, max: 0.3, step: 0.01 },           // catch-up: speed gained when far behind you
  ai_rubber_dist: { value: 70, min: 10, max: 300, step: 5 },          // m behind for the full catch-up
  ai_item_hold_min: { value: 2.0, min: 0, max: 10, step: 0.25 },      // s a bot keeps an item, least
  ai_item_hold_max: { value: 8.0, min: 0.5, max: 20, step: 0.25 },    // most
  class_pro_speed: { value: 1.17, min: 1, max: 1.6, step: 0.01 },     // top speed of Pro over Street
  class_apex_speed: { value: 1.34, min: 1, max: 2, step: 0.01 },      // Apex over Street
  laps: { value: 3, min: 1, max: 9, step: 1 },

  // ---- Money -----------------------------------------------------------------------------
  chip_value: { value: 3, min: 1, max: 50, step: 1 },                 // credits per chip
  payout_scale: { value: 1, min: 0.1, max: 10, step: 0.1 },           // multiplies every race payout
  price_scale: { value: 1, min: 0.1, max: 10, step: 0.1 },            // multiplies every garage price
  lottery_cost: { value: 120, min: 10, max: 2000, step: 10 },         // credits for one roll
  lottery_ten_discount: { value: 0.9, min: 0.5, max: 1, step: 0.05 }, // ten rolls at once cost this share
  lottery_fragments: { value: 5, min: 1, max: 25, step: 1 },          // fragments one roll pays
  part_weight_drag: { value: 0.012, min: 0, max: 0.05, step: 0.001 }, // acceleration lost per unit of part weight carried
  upgrade_speed: { value: 0.02, min: 0, max: 0.1, step: 0.005 },      // top speed per Engine level
  upgrade_accel: { value: 0.07, min: 0, max: 0.3, step: 0.01 },       // acceleration per Thruster level
  upgrade_grip: { value: 0.025, min: 0, max: 0.1, step: 0.005 },      // turn rate per Grip level
  upgrade_cell: { value: 0.12, min: 0, max: 0.5, step: 0.01 },        // battery gain per Battery level

  // ---- Camera ----------------------------------------------------------------------------
  cam_dist: { value: 6.7, min: 3, max: 16, step: 0.1 },               // m behind the kart
  cam_height: { value: 2.8, min: 1, max: 10, step: 0.1 },             // m above it
  cam_drift_swing: { value: 0.45, min: 0, max: 1, step: 0.05 },       // share of the slide angle the view turns with
  cam_lag: { value: 5.5, min: 1, max: 20, step: 0.5 },                // 1/s, how fast the view swings behind
  fov: { value: 62, min: 40, max: 90, step: 1 },                      // degrees at rest
  fov_speed: { value: 14, min: 0, max: 40, step: 1 },                 // degrees added at top speed
  fov_boost: { value: 9, min: 0, max: 30, step: 1 },                  // degrees added while boosting

  // ---- Sound -----------------------------------------------------------------------------
  music_volume: { value: 0.55, min: 0, max: 1, step: 0.05 },
  sfx_volume: { value: 0.8, min: 0, max: 1, step: 0.05 },
};
