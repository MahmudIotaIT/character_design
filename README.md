# Doodle Duo

A pair of flat 2D doodle stick characters, **Plonk** and **Lily**, fully rigged in SVG with 18 actions each, plus short comedy scripts that star them.

## Make a reel from a script

```sh
npm run setup   # first time only
npm run reel -- reels/scripts/the-rose-proposal.txt
```

You get a vertical MP4 for Facebook Reels and YouTube Shorts, plus a thumbnail, captions and post text, in `output/<title>/`. How to write scripts: [reels/README.md](reels/README.md). Needs macOS, Node 18+, ffmpeg (`brew install ffmpeg`), Python 3, and internet for the voices. Run commands from this folder.

## What's inside

| Path | What it is |
|---|---|
| `characters/plonk.md` | Plonk's character sheet (the boy, blue striped tie) |
| `characters/lily.md` | Lily's character sheet (the girl, side ponytail and bow) |
| `docs/style-guide.md` | Line style, colour palette, proportions, shared rules |
| `docs/rig-reference.md` | How the rig works: joints, pose parameters, every action, cycle order |
| `stories/the-rose-proposal.md` | 30 s comedy romance script: "The Rose Proposal" (reel version: `reels/scripts/the-rose-proposal.txt`) |
| `rigs/2d/plonk.html` | **Main** interactive 2D rig for Plonk |
| `rigs/2d/lily.html` | **Main** interactive 2D rig for Lily |
| `rigs/3d/plonk-3d.html` | Earlier 3D (Three.js) version of Plonk |
| `rigs/3d/plonk-stickman-3d.html` | 3D variant: yellow "plonk" cap and tee, blue 3/4 pants, sneakers |
| `reels/` | The reels maker: engine, scripts and docs |
| `output/` | Reels made by the reels maker: The Rose Proposal and The Gym Plan |
| `CLAUDE.md` | Project context for Claude Code: decisions, open tasks, how things work |
| `archive/robot/` | The original robot character rigs the stickman rig was built from |
| `media/plonk_2d.mp4` | Plonk showcase video, all 18 actions (~58 s, no sound) |
| `media/lily_2d.mp4` | Lily showcase video, all 18 actions (~58 s, no sound) |
| `media/the_rose_proposal.mp4` | "The Rose Proposal" cartoon, 30 s, 1080p, voices and music |

## Run

The rigs are single, self-contained HTML files. Open one in a browser:

```sh
open rigs/2d/plonk.html
open rigs/2d/lily.html
```

Or serve the folder (the 3D files load Three.js 0.170.0 from jsDelivr, so they need internet):

```sh
python3 -m http.server 8000
# then visit http://localhost:8000/rigs/2d/plonk.html
```

Tap any action button, or press **▶ Play full cycle** to watch a whole "day" from wake-up to sleep.

### Render mode (for video export)

Set `window.RENDER = true` before the page script runs. The page then becomes a 1080×1080 stage with no UI, and you can call `window.seek(t)` to draw the frame at time `t` (seconds) in the full cycle. `window.CYCLE_TOTAL` gives the cycle length. That lets a headless browser (e.g. Playwright) step frame by frame and screenshot each one.

## Meme clips (outro)

Meme clips that play after the story live in `meems/`. A script uses one with an `Outro:` line, e.g. `Outro: ../../meems/Womenmemetemplate.mp4`.

| File | What | Source |
|---|---|---|
| `meems/Womenmemetemplate.mp4` | "Women... hahaha" meme (Team Fortress 2), 8 s, 1280×720, no watermark. Used as the outro of *The Rose Proposal* | https://indianmemetemplates.com/women-hahaha-meme-template/ |

To download it again (direct file link from that page):

```sh
curl -L -o meems/Womenmemetemplate.mp4 https://indianmemetemplates.com/wp-content/uploads/Womenmemetemplate.mp4
```

The clip is Valve content (Team Fortress 2), not copyright-free. Valve's video policy (https://store.steampowered.com/video_policy) allows its game content in videos, but YouTube/Facebook may still raise a Content ID claim.

## Not in this repo

The 3D showcase videos `stickman_3d.mp4` and `plonk_stickman_3d.mp4` are not included yet. Download them from the original chat and drop them into `media/`.

## Online versions

- Plonk 2D: https://claude.ai/artifact/97bDRXKe5YqPFRUUvHLnbk
- Lily 2D: https://claude.ai/artifact/416KiCV35ygoKSjNsE7N6f
- Plonk 3D: https://claude.ai/artifact/WqapB2iKdZZagjY5ZuTwTJ
- Plonk 3D: https://claude.ai/artifact/1iH9TWAqqTVdKC3z3gg4P4
