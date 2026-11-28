# Style Guide

## Overall look

Flat 2D line doodle. White fills, one thick black outline, no shading, no gradients. Characters have big heads, tiny bodies and stick limbs with no hands. They should read like a hand-drawn sticker.

## Canvas

- SVG `viewBox="0 0 800 800"`, square
- Ground line around y = 668, with a soft grey shadow ellipse `#e9ecf0` under the feet
- Background white `#ffffff`

## Palette

| Token | Hex | Use |
|---|---|---|
| Ink | `#111111` | All outlines and limbs |
| Fill | `#ffffff` | Head, body, dress |
| Accent blue | `#8cc4f5` | Tie / bow base, Lily's hair tie |
| Stripe blue | `#2f6fd0` | Tie / bow stripes |
| Blush | `#ffb3bd` | Cheeks |
| Tear | `#8fd4ff` | Sad tear drop |
| FX navy | `#23406e` | Zzz, music notes, "?" |
| FX orange | `#e8702a` | Alternate music notes, UI highlight |
| Heart | `#ff6b8a` | Love hearts |
| Star | `#ffd34d` | Jump / cheer stars |
| Alert red | `#ff5a4a` | "!" when surprised |

Plonk variant only: yellow `#ffd21f`, denim `#4f86d9`.

## Lines

- Stroke 7 for the body and limbs, 6 for face details, 4–5 for small details (lashes, tie outline)
- Always `stroke-linecap: round` and `stroke-linejoin: round`

## Proportions (2D rig, in canvas units)

| Part | Size |
|---|---|
| Head radius | 92, centred at (400, 250) |
| Shoulders | x = 368 / 432, y = 364 |
| Upper arm / forearm | 62 / 58 |
| Hips | x = 386 / 414, y = 502 |
| Thigh / shin | 78 / 78 |
| Foot | 22, pointing outward |

## Effects (FX layer)

Drawn above the character, faded in by pose values: Zzz (sleep), music notes (dance), hearts (love), stars (jump and cheer), red "!" (surprised), "?" (think), a tear drop (sad).
