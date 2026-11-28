# Plonk

**Role:** The boy. Lead of the Doodle Duo.
**Rig:** `rigs/2d/plonk.html` (main), `rigs/3d/plonk-3d.html`, `rigs/3d/plonk-stickman-3d.html`

## Personality

Sweet, nervous and over-confident in turns. He shows up with grand gestures (a red rose, a proposal on one knee), cracks a cheesy line when he panics, and runs away loudly when things go wrong. Big heart, not much money, no plan B.

- Signature move: a cheesy pick-up line when he's nervous
- Weak spot: he sweats and scratches his head under pressure
- Catchphrase energy: *"Love... unlimited love!"*

## Look (2D, main design)

| Part | Design |
|---|---|
| Head | Big round white circle (r = 92 on the 800×800 canvas), thick black outline |
| Hair | A single small curl on top of the head |
| Eyes | Two tall black ovals; happy = upward arcs, closed = downward arcs; blinks every 3.6 s |
| Mouth | Wide curved smile; opens into a white-filled shape when talking |
| Cheeks | Pink blush ovals `#ffb3bd`, shown for happy, love, shy moments |
| Body | Slim white rounded torso, slightly wider at the bottom |
| Tie | Blue striped tie: base `#8cc4f5`, stripes `#2f6fd0` with thin white stripes, black outline, knot on top. It sways with movement |
| Arms | Thin black lines (upper arm 62, forearm 58), no hands |
| Legs | Thin black lines (thigh 78, shin 78) with small flat feet pointing outward |
| Line | `#111`, stroke width 7, round caps and joins |

## Variant: Plonk (3D)

The first version of him, kept as an alternative outfit:

- **Yellow cap** `#ffd21f` with **"plonk"** in white on the front
- **Yellow T-shirt** with short sleeves and **"plonk"** in white on the chest
- **Three-quarter pants** in blue denim `#4f86d9`, ending below the knee so the stick legs show
- **White sneakers** with a yellow patch on top
- Built in Three.js; you can drag him to turn him around

## Actions

All 18: idle, stand proud, wave, talk, sit, sleep, wake up, walk, run, jump, dance, cheer, love, sad, surprised, think, yes, no. See `docs/rig-reference.md`. The 3D versions have 17, with no "stand proud".

## Side view

In reels, characters turn side-on (profile) to face each other. The profile has one eye at the front, the mouth at the front edge, and arms and legs that swing forward and back. Plonk's tie hangs at the front of his chest, and his hair curl stays on top. Facing left is the same drawing mirrored. Drawn in `reels/engine/rig.js`.
