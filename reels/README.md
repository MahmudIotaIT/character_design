# Reels Maker

Write a script, run one command, and get a vertical reel for **Facebook Reels** and **YouTube Shorts**, starring Plonk and Lily.

```sh
npm run setup                    # first time only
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

## A new joke every day

```sh
npm run joke                     # writes reels/scripts/joke-<id>-<...>.txt from a clean two-part joke
npm run joke -- --render         # write it and render the reel straight away
npm run joke -- --count 7        # a week of scripts at once
npm run joke -- --category Programming    # Misc, Pun, Programming, Spooky, Christmas (default Misc,Pun)
npm run joke -- --outro ../../meems/Womenmemetemplate.mp4   # end on a meme clip
```

Each joke script gets a random `Hook:` line. Jokes come from [JokeAPI](https://v2.jokeapi.dev) (free, safe mode, no NSFW/religious/political/racist/sexist ones). One of the two tells the joke, the other one reacts (eye-roll, folded arms, sigh) and walks off. Titles are numbered as a series ("Plonk's Bad Joke #1", "#2"...). Used joke ids are saved in `reels/jokes-used.json`, so the same joke never comes twice. Read the script and change any line before rendering.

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
- **Text cards**: `Text: SHOT 1 🎯 Hit or miss?` shows a big card at the top and holds the story for a moment (longer when it asks the viewer to comment or guess). Good for asking viewers questions and for results like `Text: MISS ❌`. A woman's voice (en-US-AvaNeural) reads each card out; `Narrator: off` keeps them silent, `Narrator: en-US-EmmaNeural` picks another voice.
- **Who is who**: `Boy`, `Plonk`, `he` → Plonk. `Girl`, `Lily`, `she` → Lily. Using your own names? Add `Cast: Rahim = boy, Mina = girl`.
- **Timing comes from the voices**, so `Scene 1 (0–7 sec)` and `Duration:` lines are fine to keep but are ignored.

### Optional header lines

| Line | Values |
|---|---|
| `Background:` | `park` (default), `room`, `rocks` (desert: the shooter stands on a boulder), `plain` |
| `View:` | `side` (default): characters turn side-on to face each other, and face where they walk. `front`: always face the camera (with a slight head turn) |
| `Captions:` | `karaoke` (default): big word-by-word captions in the middle of the screen, the word being said lights up (yellow for Plonk, pink for Lily, red when shouting); no speech bubbles. `bubbles`: the old speech bubbles |
| `Intro:` | A clip that opens the reel. Default: the "Women... hahaha" meme (`meems/Womenmemetemplate.mp4`, 0.4–3.6 s) with the `Hook:` text over it. `Intro: none` for no intro, or give another clip (`Intro Trim: 1-4` to cut it) |
| `Follow:` | A last line asking people to follow, said by whoever is still there at the end. Default on (e.g. Lily: "Follow if you're on my side 😤"). `Follow: <your words>` or `Follow: none` |
| `Meme:` | `off` leaves out the default Women meme at the start and end (also `npm run reel -- script.txt --no-meme`, `npm run joke -- --no-meme`). Handy to compare reels with and without it |
| `Hook:` | Big text at the top for the first 2.6 s, e.g. `Hook: She asked his INCOME 💀`. Stops people swiping away |
| `Music:` | `off` (default), `on` for the light ukulele bed |
| `Walk In:` | `on`: whoever starts the story walks in from the side. Default: they are already standing there, so the first line starts on frame 1 |
| `Speed:` | Speaking speed, words per minute (default 185) |
| `Voice Boy:` / `Voice Girl:` | A neural voice, e.g. `en-US-AndrewNeural` (see Voices below) |
| `Voices:` | `mac` to use the built-in Mac voices instead |
| `End:` | Text for an end card, e.g. `End: Part 2 tomorrow!`. No end card unless you add this |
| `Outro:` | A clip after the story. Default: the Women meme again (0.4–3.6 s). `Outro: none` for nothing, or another clip, e.g. `Outro: ../../meems/Womenmemetemplate.mp4` (paths are relative to the script). Any size: landscape clips are fitted over a blurred copy to fill the vertical frame |
| `Outro Trim:` | Keep only part of the outro clip, in seconds, e.g. `Outro Trim: 0.4-3.6` |
| `Laugh:` | `on`: after everything, Plonk laughs his head off (loud, with a "HA HA HA! 😂" bubble) instead of the end card. Or give a sound file to use as the laugh |
| `End: none` | No end card |
| `Subtitle:` | Small line under the end card, e.g. `Follow for part 2!` |

Lines starting with `#` are notes and are ignored.

### Ending

By default the reel goes: intro meme (with the hook) → story → the same meme again. `Outro: none` ends on the story's last reaction instead, `Outro: <clip>` uses another clip, and `Laugh: on` adds Plonk's loud laugh after it.

### Expressions and sounds

Nobody stands there blank. When someone speaks, the other one reacts: sweet talk (love, girlfriend, special, cute...) → blush with a sparkle sound; being offered a rose → happy face and hearts; money talk (income, bills, salary...) → sweat and a gulp; shouting → a jump and a boing; insults (terrible, worst, why am I...) → a sad face and a "wah wah". The speaker's face matches the line. Moves have sounds too: slipping → zip + thud, seeing stars → head-spinning whirl with tweeting birds, bumping → bonk, cheering or dancing → "ta-da" fanfare and a happy tune to the end, freezing → record scratch, angry → grumble, eye-roll → slide whistle, surprise or jump → boing. All sounds are made in code (no downloads, no copyright).

Meme clips (Vlipsy, movies, games, TV) belong to their owners. On YouTube and Facebook they can trigger a copyright claim: the video may be muted, blocked in some countries, or have its earnings go to the owner. Keep clips short, and expect that risk if the channel is monetised.

### Voices

The reels use **Microsoft neural voices** (the voices behind Edge's "Read aloud"): free, no account or API key, natural-sounding. They come from the `edge-tts` tool, which needs internet and sends each line's text to Microsoft to be spoken.

- Plonk: **en-US-BrianNeural** (casual young man)
- Lily: **en-US-AvaNeural** (expressive young woman)
- Shouted lines are spoken a bit faster, higher and louder.

Pick others in the script header, e.g. `Voice Boy: en-US-AndrewNeural` / `Voice Girl: en-US-EmmaNeural`. Good English options: Andrew, Brian, Guy, Roger, Christopher (male); Ava, Emma, Jenny, Aria, Michelle, Ana (a child's voice) (female); and Indian English `en-IN-PrabhatNeural` / `en-IN-NeerjaNeural`. List all: `.venv/bin/edge-tts --list-voices`.

If there is no internet (or Microsoft changes the service; edge-tts is not an official API), the maker says so and falls back to the Mac voices. `Voices: mac` forces the Mac voices.

### Words the directions understand

| You write | They do |
|---|---|
| aims (at the bottle) | Both arms out, squinting, facing the target. A click |
| shoots / fires … misses · … the bullet ricochets back · … hits the bottle | Bang with muzzle flash, smoke and a bullet streak. Misses kick up dust on the rock, a ricochet comes back and lands at their feet, a hit shatters the bottle. Mention a bottle anywhere and it stands on a rock on the right; mention a pistol/gun and they hold one |
| slips, slips on a banana peel, skids, falls, falls down, collapses, faints | Feet fly up, lands on the bottom with a thud, sits there seeing stars until "gets up". If a banana peel is mentioned it lies on the ground and shoots off when they slip |
| bumps into the tree/wall/door, walks into a wall, bonks, hits his head | Turns away, takes a few steps, BONK, bounces back with stars and a "!" |
| trips, stumbles | Lurches forward, arms windmilling |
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

Lines starting with "WHAT?!" or "Wait!" get a surprised jump. "Hmm…" gets a thinking pose. "Haha" gets a laugh. If someone runs or walks off while the other is already upset (arms folded, shocked, angry), the one left behind gets angry: hands on hips, steam and an anger mark, looking where they went. A short pause before the end card lets it land. A speaker who is kneeling, sitting or holding a pose keeps it while talking. Their mouth moves with the voice.

## Upload checklist

- **YouTube Shorts**: upload the MP4 (vertical, under 3 min = Short). Add `captions.srt` under Subtitles. Title and description are in `post.txt`.
- **Facebook Reels**: upload the MP4 as a Reel and pick `thumbnail.jpg` as the cover. Keep reels at 90 s or less.

## How it works

`lib/parse.mjs` reads the script → `lib/audio.mjs` records each line with a neural voice (edge-tts, falling back to macOS `say`) and measures mouth movement → `lib/plan.mjs` turns the directions into a timeline → `engine/stage.html` draws any moment of that timeline (`engine/rig.js` holds the characters) → `lib/render.mjs` steps through every frame in headless Chromium and pipes them into ffmpeg with the mixed audio (voices, music bed, pop / whoosh / ding sounds).
