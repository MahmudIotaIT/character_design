# Reels Maker

Write a script, run one command, and get a vertical reel for **Facebook Reels** and **YouTube Shorts**, starring Tiko and Lily.

```sh
npm install                      # first time only
npx playwright install chromium  # first time only
npm run reel -- reels/scripts/the-rose-proposal.txt
```

The output goes to `output/<title>/`:

| File | What it is |
|---|---|
| `<title>.mp4` | The reel: 1080×1920, 30 fps, H.264 + AAC, loudness-normalised, fast-start. The same file works for both platforms |
| `thumbnail.jpg` | Cover image (a frame with a speech bubble) |
| `captions.srt` | Subtitles to upload with the video |
| `post.txt` | Title, description and hashtags to paste |
| `timeline.json` | Every move, line and bubble, with timings. Edit it and re-render with `npm run reel -- --timeline output/<title>/timeline.json` |

Options: `--stills 8` saves 8 preview frames, `--no-video` skips the MP4 (fast preview), `--out dir` changes the output folder.

## Writing a script

```text
🌹 Title: The Rose Proposal
Background: park
Scene 1
Boy nervously approaches a girl, hiding a red rose behind his back.
Boy: "Hey, Lily... I have something special for you."
Girl: "Why are you sweating?"
Scene 2
The boy kneels and offers her the red rose.
Boy: "Will you be my girlfriend?"
...
Boy runs away.
Boy (shouting): "MOM! I'M GETTING MARRIED!"
THE END.
```

- **Dialogue**: `Name: text`. Quotes are optional. Add `(shouting)` for a red shout bubble.
- **Directions**: any other line. The words in it pick the moves (see below).
- **Who is who**: `Boy`, `Tiko`, `he` → Tiko. `Girl`, `Lily`, `she` → Lily. Using your own names? Add `Cast: Rahim = boy, Mina = girl`.
- **Timing comes from the voices**, so `Scene 1 (0–7 sec)` and `Duration:` lines are fine to keep but are ignored.

### Optional header lines

| Line | Values |
|---|---|
| `Background:` | `park` (default), `room`, `plain` |
| `Music:` | `on` (default), `off` |
| `Speed:` | Speaking speed, words per minute (default 185) |
| `Voice Boy:` / `Voice Girl:` | Any macOS voice, e.g. `Rishi`, `Daniel`, `Samantha`. Run `say -v '?'` to list them |
| `End:` | Text for the end card (default "THE END") |
| `Subtitle:` | Small line under the end card, e.g. `Follow for part 2!` |

### Voices

Tiko uses **Aman** and Lily uses **Tara** (Indian English). For a line written in **Bangla**, the maker uses **Piya**, the only Bangla voice on macOS. It is a female voice, so for Tiko it is pitched down.

### Words the directions understand

| You write | They do |
|---|---|
| approaches, walks in/over/up, enters, arrives | Walk in from their side (or step closer if already there) |
| runs away/off, flees, escapes | Run off with dust clouds and a whoosh |
| walks away, leaves, exits | Walk off |
| hiding … behind his back | Rose behind the back, scratching head, sweating |
| nervous, sweating, awkward | Scratch head, sweat drop |
| kneels, on one knee | Kneel |
| offers, gives, proposes, holds out | Hold the item out (on one knee = propose, with hearts) |
| freezes, stunned, stares | Freeze mid-pose, wide eyes, sweat |
| stands up, gets up | Stand (add "slowly" for a slow one) |
| takes it back, clutches | Hug the item to the chest |
| waves · dances · jumps · laughs · cheers · sighs | Those moves |
| cries, sad, upset | Sad with a tear |
| angry, furious, fuming, glares | Hands on hips, shaking, red cheeks |
| folds arms · rolls eyes · hands on hips | Those poses |
| thinks, wonders, confused | Hand on chin, "?" |
| nods / shakes head | Yes / no |
| in love, hugs, hearts | Hearts |
| blushes, shy | Shy pose |
| sits · sleeps · wakes up | Those moves |
| rose, flower, bouquet | Whoever is mentioned holds a rose. "She takes the rose" hands it over |

Lines starting with "WHAT?!" or "Wait!" get a surprised jump. "Hmm…" gets a thinking pose. "Haha" gets a laugh. A speaker who is kneeling, sitting or holding a pose keeps it while talking. Their mouth moves with the voice.

## Upload checklist

- **YouTube Shorts**: upload the MP4 (vertical, under 3 min = Short). Add `captions.srt` under Subtitles. Title and description are in `post.txt`.
- **Facebook Reels**: upload the MP4 as a Reel and pick `thumbnail.jpg` as the cover. Keep reels at 90 s or less.

## How it works

`lib/parse.mjs` reads the script → `lib/audio.mjs` records each line with macOS `say` and measures mouth movement → `lib/plan.mjs` turns the directions into a timeline → `engine/stage.html` draws any moment of that timeline (`engine/rig.js` holds the characters) → `lib/render.mjs` steps through every frame in headless Chromium and pipes them into ffmpeg with the mixed audio (voices, music bed, pop / whoosh / ding sounds).
