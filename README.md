# OVERCLOCK GP

An eight-kart item racer through a rain-soaked neon megacity, its rainforests and Sky Land. Drift to charge your battery, boost on Shift or X, and spend credits in the garage on the kart you win the next cup with.

## Play

Open `index.html` in a browser (Chrome or Edge). There's nothing to install and no server: it runs offline from the folder.

- Keyboard: WASD or arrows to steer, accelerate and brake; Space drift; Shift or X boost; E item; Q look back; R reset; Esc pause
- PS5 DualSense: left stick steer, R2 accelerate, L2 brake, R1 or Cross drift, Circle boost, Square or L1 item
- Phone: auto-accelerate, left thumb steers, buttons on the right

If it runs slow, open Options › Graphics: AUTO lowers the resolution by itself, or pick LOW or MEDIUM. Turn on the FPS counter there to see the frame rate.

## What is in it

- **Career:** thirteen events across all eleven maps, three rivals who keep score against you, and a final
- **2 Players:** split screen on one machine: player 1 on WASD (Space drift, Left Shift boost, E item), player 2 on the arrows (Right Ctrl drift, Right Shift boost, Enter item), or a controller each
- **Weather:** clear, rain, fog, storm and dawn, chosen on the setup screen; rain and storms cut grip, storms blow crosswinds
- **Items:** fourteen, from a grapple line and a smoke screen to an orbital lance
- **Replays and photo mode:** watch any race back from trackside cameras, and fly a free camera to save pictures

11 maps in 5 cups (six city districts, three rainforest maps with dinosaurs, Sky Land, and the 5 km Zero Line Express), 42 cars, 40 drivers, 36 bolt-on parts, a shop with daily deals and rolls, and Nightmare duels for the legendary cars. See `brief.md` for the full design record.

## How it is made

Plain JavaScript with three.js (`vendor/three.js`). `roadside.js` lays the road surfaces (barriers, kerbs, cracks, puddles, tyre marks) and the lamp light. Every tuning value is in `config.js`. Blender scripts in `blender/` model the city, rainforest, Sky Land and trackside kits (tunnel ribs, jet fans, tyre walls, crash cushions), the dinosaurs and the car parts, and export them into `assets/*.js`. The painted art and two legendary cars come from Higgsfield. `assets/provenance.yaml` lists where each asset came from.
