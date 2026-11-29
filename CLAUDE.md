# CLAUDE.md — Doodle Duo

Context for Claude Code. Read this first when working on this repo.

## The user

- Writes in **Banglish** (Bangla in Latin letters, mixed with English). Reply the same way, short and plain.
- Goal: make funny **vertical reels for Facebook Reels and YouTube Shorts** from a script. The user writes the script, the tool makes the video.
- Wants changes **committed and pushed** to GitHub when work is done (remote `origin` = https://github.com/MahmudIotaIT/character_design, branch `main`). Commit messages end with the Co-Authored-By line Claude Code supplies.
- After a render, open the MP4 for them (`open output/<title>/<title>.mp4` on macOS).

## What this project is

Two doodle stick characters and a **script-to-reel maker**:

- **Plonk** (boy): big round white head, hair curl, slim white body, blue striped tie, thin black line limbs, no hands.
- **Lily** (girl): same style, side ponytail with blue hair tie, fringe, eyelashes, white A-line dress, blue striped bow.
- Both started in a claude.ai chat (robot rig → 3D stickman → 2D doodle like the user's reference picture → female version → "The Rose Proposal" cartoon). The chat's artifacts were pulled into this repo.

## Decisions already made (don't undo without asking)

| Topic | Decision |
|---|---|
| Style | **Flat 2D** doodle. The user rejected 3D ("I don't need 3D"). `rigs/3d/` and `archive/robot/` are kept only as history |
| Voices | **Microsoft neural voices via `edge-tts`** (free, no key, needs internet). **English only** — the user said Bangla is not needed. Plonk = `en-US-BrianNeural`, Lily = `en-US-AvaNeural`. The user is happy with these. The user disliked the macOS `say` voices; they are only a fallback |
| Facing | Characters **face each other in side (profile) view** when both are on screen; face where they walk/run; turn to the front when alone. `View: front` in a script keeps the old look |
| Ending | When one runs off and the other is already upset, the one left **gets angry** (hands on hips, steam, 💢), looking where they went |
| Names | The boy was renamed from Tiko to **Plonk** (2026-11-28). Internal id is `plonk`; `tiko` still works as an alias in scripts |
| Intro (hook) | **Every reel opens on the Women meme** (`meems/Womenmemetemplate.mp4`, trimmed 0.4–3.6 s) with the `Hook:` text laid over it (user, 2026-11-28: "eita hook, protita video tei emon thakbe"). Default in `make.mjs` (`DEFAULT_INTRO`); `Intro: none` or `Intro: <clip>` + `Intro Trim:` change it. Then the story, then **the same meme again at the end** (user: "oita last a o thakbe"; `Outro: none` drops it) |
| Expressions + sounds | Nobody stands blank: the listener reacts to each line (`MOODS` in `lib/plan.mjs`): sweet talk → blush + sparkle; being offered a rose → happy, hearts; money talk → sweat + gulp; shouting → jump + boing; insults → sad + "wah wah". The speaker's face follows the line too. Moves get sounds (freeze → record scratch, angry → grumble, eye-roll → slide whistle). All sounds are synthesised in `lib/audio.mjs`. The user expects Claude to keep improving such small details without being asked |
| End card (old) | The user wanted **"THE END" removed**: no card unless a script says `End: <text>`. History: the reel used to end: story → **outro clip** `meems/Womenmemetemplate.mp4` (TF2 "Women... hahaha" meme, 8 s, no watermark; source https://indianmemetemplates.com/women-hahaha-meme-template/, direct file `https://indianmemetemplates.com/wp-content/uploads/Womenmemetemplate.mp4`, see README "Meme clips"). The user asked to **remove all laughs** (2026-11-28): no closing Plonk laugh scene and no mixkit laugh sound. `Laugh:` still exists as an option but is not used. The clip is Valve content: Valve's video policy allows game content in videos (monetisation too), but a Content ID claim is still possible |
| Retention (2026-11-28) | First Rose Proposal upload: 33 views, 29% stayed / 71% swiped away, 0 likes. So reels now: **hook text** (`Hook:`, first 2.6 s, replaces the title badge meanwhile), **fast start** (no walk-in; first line on frame 1; `Walk In: on` restores it), **zoomed characters** (`SCALE` 1.9, `GROUND` 1700, marks 295/775 in `lib/plan.mjs`), **short outro** (`Outro Trim: 0.4-3.6` = "Women..." + laugh only) |
| Captions | **Karaoke captions are the default** (user asked, 2026-11-28, after seeing a Zero Budget Stickman Short): 1–3 word chunks, white with a thick black outline, the word being said lights up (Plonk yellow, Lily pink, shout red). Word timings come from edge-tts WordBoundary events via `reels/lib/tts.py` (run with `.venv/bin/python`); Mac voices get evenly spread timings. `Captions: bubbles` brings back speech bubbles |
| Channel data (2026-11-28) | Audience mostly **female 25–34**, 99% new viewers. Best videos are physical comedy ("17 Plates vs 1 Banana Peel", "Gravity Always Wins") and relatable ones. So: **physical comedy** actions (slip/fall → `dazed`, bump, trip; banana peel item; thud/bonk sounds), a **follow line** at the end by default (`Follow:`), and `Meme: off` / `--no-meme` to A/B test the Women meme (it mocks women, risky with this audience and for YPP "reused content") |
| Trick-shot video (2026-11-28) | "Plonk vs The Bottle" (`reels/scripts/plonk-vs-the-bottle.txt`): Plonk on rocks shoots at a bottle, viewers are asked hit or miss before each shot, the 3rd shot hits, **no Women meme**. Added: `rocks` background, pistol prop (turns with the forearm, muzzle flash, smoke), `aim`/`shoot` actions, bottle target on a rock column with shards, dust puffs, bullet tracer, `Text:` cards, sounds bang/ping/ricochet/shatter/click |
| Narrator, dizzy, happy tune (2026-11-28) | User asked: text cards are **read out by a woman's voice** (Ava, `Narrator:`); a **head-spinning sound** when stars go round the head (after a slip or bump); a **happy tune + fanfare** from the first cheer/dance to the end (`happyAt`). The general music bed stays off |
| Music | The user thinks the background music bed doesn't work: **music is off by default** (`Music: on` brings it back). Pop/whoosh sound effects stay |
| Output | 1080×1920, 30 fps, H.264 + AAC 48 kHz stereo, loudness-normalised (−13 LUFS), `+faststart`. One file works for both platforms |

## Open task

- 3D showcase videos (`stickman_3d.mp4`, `plonk_stickman_3d.mp4`) were never found in Downloads; low priority.

## Channel status and plan (as of 2026-11-29)

- YouTube channel **"Plonk Stickman"**: 15 subscribers, 9 Shorts, ~6.1K views / 14.7 h watch time in 28 days. Audience mostly female 25–34.
- Best so far: "Teacher Asked A Question…" 1.6K views / 19 likes; "He Proposed With a Rose…" (new tool version) 1.1K / 25 likes; "Will He Hit The Bottle?" 1.1K in 15 h, **46.7 % average viewed** (the old Rose upload had ~29 % stayed), 14 likes. "He Called the ARMY… For ONE Mosquito" had 10 views when checked.
- What works: hook text, karaoke captions, physical comedy, "guess" videos with `Text:` cards. Weak spots: few subscribers per view, few comments.
- **The user decided to give the channel 3 months** (to about end of February 2027), then judge it on the data. Suggested next videos: a "Will He…? 🎯" guess series (e.g. "Will He Make The Jump? 🪨") and "Plonk vs ___" physical comedy.
- Monetisation: from 2027-02-01 new YPP applicants need 1,000 subscribers + 20M Shorts views in 90 days (or 8,000 long-form watch hours in 365 days). Not realistic within 3 months; the user knows.

## Islamic concerns (user asked 2026-11-29)

The user asked whether this kind of content is permissible in Islam. Claude gave the range of scholarly views (drawing animate beings, music, using a woman's voice to attract viewers, boyfriend/girlfriend stories, mocking a group like the Women meme, ad income) and said to ask a trusted scholar. The user may come back with the scholar's answer. If they want to be careful, the tool can: keep **music fully off** (also no `happyAt` tune), use a **male or no narrator** (`Narrator: off` / a male voice), drop **girlfriend/proposal** stories, and leave out the **Women meme** (`Meme: off`). Don't change these defaults until the user says so.

## The user's career side plan (paused, "ami pore korbo")

- Full-time software developer, **5 years** experience: Laravel, React, Nginx, AWS, live streaming; hands-on with **nginx-rtmp and HLS**. Can give about **1 hour a day**.
- Asked what could be a better side career than the Shorts channel. Claude's advice, in order: (1) **freelance as a live-streaming engineer** (Upwork/Fiverr/Contra/LinkedIn and local clients such as coaching centres and waz/lecture live streams; fixed-price packages: private RTMP→HLS server $300–600, multi-platform restream $200–400, buffering/latency fix $150–500, live streaming inside a Laravel/React app $800–2,500); (2) a small **SaaS** (streaming for mosques/madrasas/coaching centres in Bangladesh, or turning this reel maker into a product); (3) an **international remote job**; (4) **Bangla tech content/courses**.
- Gaps to fill: FFmpeg ABR ladder, nginx-rtmp `on_publish` stream-key auth via a Laravel API, S3 recording + CloudFront + signed URLs, low-latency HLS / SRS, monitoring with the nginx-rtmp `stat` page.
- 90-day plan: month 1 build an open-source portfolio demo (docker-compose: nginx-rtmp + FFmpeg ABR + Laravel stream-key auth + React hls.js player + S3 recording); month 2 Upwork profile + 2–3 Fiverr gigs, 2–3 proposals a day, a LinkedIn post a week; month 3 aim for 2–3 small projects with 5-star reviews.
- Still unanswered: how comfortable they are with English on client calls, how much extra income they want, any Upwork history. **Paused by the user**; when they come back, offer to build the portfolio demo repo and write the Upwork profile + proposal template.

## Setup on a new machine

Needs **macOS** (for the `say` fallback and `open`), **Node 18+**, **ffmpeg/ffprobe** (`brew install ffmpeg`), **Python 3**, and internet for the voices.

```sh
npm run setup    # npm install + Playwright Chromium + .venv with edge-tts
npm run reel -- reels/scripts/the-rose-proposal.txt
npm run joke     # new joke script from JokeAPI (reels/joke.mjs), --render to render it
```

Run commands **from the repo root** (the user once ran `npm run reel` from `~` and got ENOENT for package.json).

## How the reels maker works

```
script.txt → lib/parse.mjs   (beats: dialogue, directions, scenes, header options)
           → lib/audio.mjs   (edge-tts per line via lib/tts.py → wav + word timings, trims, lip-sync envelope per frame; music bed + pop/whoosh/ding; mix)
           → lib/plan.mjs    (directions → per-character segments: action, x movement, holds; bubbles; sfx; reactions)
           → engine/stage.html + stage.js + rig.js  (draws any time t: background, characters, bubbles, title, end card)
           → lib/render.mjs  (Playwright screenshots every frame → ffmpeg with the mixed audio)
           → lib/ending.mjs  (optional: append outro clip over a blurred fill + loud laugh scene)
make.mjs ties it together → output/<slug>/  <slug>.mp4, thumbnail.jpg, captions.srt, post.txt, timeline.json
```

- `reels/engine/rig.js` is the character engine used by reels (front view + side view, `look` head turn, props like the rose, FX: hearts, stars, notes, Zzz, !, ?, tear, sweat, steam, anger mark). `rigs/2d/*.html` are the original standalone showcase pages and are **not** used by the reels maker.
- Actions: the original 18 (idle, hips, wave, talk, walk, run, jump, dance, sit, sleep, stretch, cheer, love, sad, surprised, think, yes, no) plus kneel, propose, offer, freeze, fold, eyeroll, angry, nervous, sneak, clutch, laugh, sigh, shout, shy, slip, dazed, trip, bump. The rig's rotation pivot is at the feet, so lying flat would be ~970 px wide at `SCALE` 1.9: falls land sitting instead. `name.m` = mirrored; `walk+sneak` = legs from the first, arms/face from the second.
- Direction words → actions are the `RULES` table in `lib/plan.mjs`. Script syntax and the full word list: `reels/README.md`.
- Script header options: `Title`, `Cast`, `Background` (park/room/plain), `Intro` / `Intro Trim`, `Hook`, `Follow`, `Meme` (off), `Narrator`, `Captions` (karaoke/bubbles), `Walk In`, `Outro Trim`, `Music` (default off), `Speed`, `Voice Boy/Girl`, `Voices: mac`, `View`, `Outro`, `Laugh`, `End`, `Subtitle`. Lines starting with `#` are comments.

## Checking work

Claude cannot watch or hear video. To check a render: `--stills N` (or `--no-video --stills N` for speed), then tile frames with ffmpeg (`-vf scale=360:640,tile=4x2 -frames:v 1`) and look at the image; extract frames from the MP4 with `ffmpeg -ss T -i file.mp4 -frames:v 1`; check loudness with `-af volumedetect` / `ebur128`. Tell the user what was and wasn't verified (audio is never listened to).

## Repo layout

```
characters/     plonk.md, lily.md (character sheets)
docs/           style-guide.md, rig-reference.md (2D showcase rig)
stories/        the-rose-proposal.md (script + staging notes)
reels/          make.mjs, lib/, engine/, scripts/ (*.txt stories), README.md (user guide)
output/         rendered reels (mp4, thumbnail, srt, post, timeline); voices/, mix.wav, parts/, stills/ are git-ignored
meems/          meme clips the user downloaded (outro clips)
rigs/2d/        standalone interactive rigs (main character pages)
rigs/3d/, archive/robot/   history only
media/          showcase videos from the original chat
```

`timeline.json` refers to voice wavs in `output/<slug>/voices/`, which are git-ignored, so `--timeline` re-renders only work on the machine that made them; on a new machine re-run from the script instead.
