# Rig Reference (2D)

Both `rigs/2d/plonk.html` and `rigs/2d/lily.html` share the same engine. Only the SVG drawing differs (tie vs bow, hair, eyelashes, dress), plus the bow swaying at 40% of the tie's angle.

## Hierarchy

```
#rig (whole body: x, y, rot, squash/stretch around the feet at 400,662)
├── #legL / #legR   hip → .shin (knee)
├── #body           torso + #tie (sways)
├── #head           pivots at 400,342 → #face (eyes, mouth, blush, tear)
└── #armL / #armR   shoulder → .fore (elbow)
#fx                 Zzz, notes, hearts, stars, !, ?
```

## Pose parameters

Each action is a function `t => partialPose`, merged over `DEF`:

| Group | Keys |
|---|---|
| Body | `x, y, rot, sx, sy, shadow` |
| Head / face | `headR, headY, faceX, faceY` |
| Arms (deg) | `lSh, lEl, rSh, rEl` |
| Legs | `lHip, rHip, lKnee, rKnee, lLift, rLift` |
| Eyes | `eyeOpen, happy, closed, pupX, pupY` |
| Mouth | `smile (-1..1), mouthOpen (0..1), mouthW` |
| Extras | `blush, tear, tie, zzz, bang, quest, notes, hearts, stars` |

Switching actions cross-fades the two poses over 0.35 s with ease-in-out.

## Actions

| Key | Label | Group | What happens |
|---|---|---|---|
| `idle` | Idle | Everyday | Gentle breathing, head sway |
| `hips` | Stand proud | Everyday | Hands on hips |
| `wave` | Wave | Everyday | One arm up, forearm waving, blush |
| `talk` | Talk | Everyday | Mouth flaps, both arms gesture |
| `sit` | Sit | Everyday | Drops down, legs forward |
| `sleep` | Sleep | Everyday | Sitting, head tilted, eyes closed, Zzz |
| `stretch` | Wake up | Everyday | Arms rise, yawn, then happy eyes |
| `walk` | Walk | Movement | Alternating leg lift, arm swing, bob |
| `run` | Run | Movement | Faster, higher lift, bent arms |
| `jump` | Jump | Movement | Crouch, leap with arms up, stars, land |
| `dance` | Dance | Movement | Side sway, arms pumping, music notes |
| `cheer` | Cheer | Movement | Hopping with both arms up, stars |
| `love` | Love | Feelings | Hands to chest, hearts, full blush |
| `sad` | Sad | Feelings | Head down, frown, falling tear |
| `surprised` | Surprised | Feelings | Jump-start, wide eyes, "!" |
| `think` | Think | Feelings | Hand on chin, eyes up, "?" |
| `yes` | Yes | Feelings | Nodding |
| `no` | No | Feelings | Head shake, slight frown |

## Full cycle (≈56 s)

sleep 3.5 → wake up 2.5 → idle 2 → stand proud 2.5 → wave 3 → talk 3.5 → walk 4 → run 3.5 → jump 3.9 → dance 4.5 → think 3 → yes 2 → no 2 → surprised 2.5 → cheer 3 → love 3 → sad 3 → sit 3 → sleep 3.6

## Adding an action

1. Add `name: t => ({...})` to `A`
2. Add a label in `LABEL`
3. Put the key in a group in `GROUPS` (and in `CYCLE` if it should play in the full cycle)
4. Make the same change in both character files so they stay in sync
