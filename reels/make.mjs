#!/usr/bin/env node
// Doodle Duo reels maker: script in, vertical reel out.
//
//   npm run reel -- reels/scripts/the-rose-proposal.txt
//   npm run reel -- my-story.txt --stills 8      (also save 8 preview frames)
//   npm run reel -- --timeline output/x/timeline.json   (re-render an edited timeline)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseScript, mentions } from './lib/parse.mjs';
import { plan } from './lib/plan.mjs';
import { makeVoice, mix } from './lib/audio.mjs';
import { renderVideo, renderStills, renderHookPng } from './lib/render.mjs';
import { addEnding, resolveMedia, probe } from './lib/ending.mjs';

// Every reel opens on the "Women... hahaha" meme as the hook and ends on it too,
// unless the script says "Intro: none" / "Outro: none" or names another clip.
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_INTRO = { file: path.join(ROOT, 'meems', 'Womenmemetemplate.mp4'), trim: [0.4, 3.6] };
const parseTrim = s => { const m = (s || '').match(/([\d.]+)\s*[-–to]+\s*([\d.]+)/); return m ? [+m[1], +m[2]] : undefined; };
const exists = f => fs.access(f).then(() => true, () => false);

// A last line asking people to follow, said by whoever is still there at the end (the one who ran off doesn't say it).
// "Follow: none" turns it off, "Follow: <text>" sets the words.
const FOLLOW = {
  lily: ["Follow if you're on my side 😤", "Follow for Plonk's next fail 🙄"],
  plonk: ['Follow for my next big plan 😎', 'Follow... I need the support 😭']
};
function followBeat(script) {
  const opt = script.options.follow;
  if (opt && /^(none|off|no)$/i.test(opt)) return null;
  const cast = script.used.length ? script.used : ['lily'];
  let gone = null;
  for (const b of script.beats) {
    if (b.type === 'dir' && /\b(runs?|ran|walks?|walked|storms?|goes|went)\b.*\b(away|off|out)\b|\bflees?\b|\bleaves\b|\bexits?\b/i.test(b.text)) {
      const who = mentions(b.text, script.cast)[0];
      if (who === 'plonk' || who === 'lily') gone = who;
    }
  }
  let speaker = cast.length === 1 ? cast[0] : gone === 'lily' ? 'plonk' : 'lily';
  const lines = FOLLOW[speaker];
  const text = opt && !/^(on|yes|true|1)$/i.test(opt) ? opt : lines[(script.title || '').length % lines.length];
  return { type: 'line', speaker, name: speaker === 'lily' ? 'Lily' : 'Plonk', paren: '', text, cta: true };
}

const args = process.argv.slice(2);
const flag = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
const bool = name => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };

const fps = +flag('fps', 30);
const stills = +flag('stills', 0);
const outRoot = flag('out', 'output');
const timelineFile = flag('timeline', null);
const noVideo = bool('no-video');
const noMemeFlag = bool('no-meme');
const scriptFile = args[0];

if (!scriptFile && !timelineFile) {
  console.log('Usage: npm run reel -- <script.txt> [--stills N] [--out dir] [--no-video]\n       npm run reel -- --timeline output/<name>/timeline.json');
  process.exit(1);
}

const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'reel';
const fmt = s => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };

let tl, dir, slug;
if (timelineFile) {
  tl = JSON.parse(await fs.readFile(timelineFile, 'utf8'));
  dir = path.dirname(timelineFile);
  slug = path.basename(dir);
} else {
  const script = parseScript(await fs.readFile(scriptFile, 'utf8'));
  const cta = followBeat(script);
  if (cta) script.beats.push(cta);
  // "Meme: off" (or --no-meme) leaves out the default meme at the start and end, e.g. to compare reels with and without it
  const noMeme = noMemeFlag || /^(off|no|none)$/i.test(script.options.meme || '');
  const name = script.title ? script.title.replace(/^[^\p{L}\p{N}]+/u, '') : path.basename(scriptFile, path.extname(scriptFile));
  slug = slugify(name);
  dir = path.join(outRoot, slug);
  await fs.mkdir(path.join(dir, 'voices'), { recursive: true });
  const lines = script.beats.filter(b => b.type === 'line');
  if (!lines.length) { console.error('No dialogue found. Write lines like:  Boy: "Hello!"'); process.exit(1); }
  if (script.unknownNames.length) console.log(`Cast: ${Object.entries(script.cast).map(([n, id]) => `${n} → ${id === 'plonk' ? 'Plonk' : 'Lily'}`).join(', ')}  (add "Cast: Name = boy, Name = girl" to change)`);
  const voices = {};
  for (const k in script.options) if (k.startsWith('voice:')) { const who = k.slice(6); const id = script.cast[who] || (/girl|lily/.test(who) ? 'lily' : 'plonk'); voices[id] = script.options[k]; }
  const rate = +(script.options.speed || 185);
  console.log(`🎙  Recording ${lines.length} voice lines…`);
  const used = new Set();
  const clips = [];
  for (const [i, b] of lines.entries()) {
    b.clipIndex = i;
    const letters = b.text.replace(/[^\p{L}]/gu, ''), caps = letters.length > 1 && letters === letters.toUpperCase() && /[A-Z]/.test(letters);
    const shout = /shout|yell|scream/i.test(b.paren) || (caps && /!/.test(b.text));
    clips.push(await makeVoice({ text: b.text, speaker: b.speaker, voices, rate, fps, shout, engine: (script.options.voices || 'edge').toLowerCase(), file: path.join(dir, 'voices', `${String(i + 1).padStart(2, '0')}-${b.speaker}.wav`) }));
  }
  // A woman's voice reads the text cards out ("Shot 1... hit or miss?"). "Narrator: off" keeps them silent,
  // "Narrator: en-US-EmmaNeural" picks another voice.
  const narr = script.options.narrator;
  if (!narr || !/^(off|no|none)$/i.test(narr)) {
    const nv = narr && /Neural$/.test(narr) ? narr : 'en-US-AvaNeural';
    let n = 0;
    for (const b of script.beats.filter(x => x.type === 'card')) {
      const say = b.text.replace(/\s*[\p{Extended_Pictographic}\u2705\u274C\uFE0F\u200D]+\s*/gu, '. ').replace(/(\.\s*)+/g, '. ').replace(/^\.\s*|\s*\.\s*$/g, '').replace(/\.\s*([?!:])/g, '$1');
      if (!/[\p{L}\p{N}]/u.test(say)) continue;
      b.clipIndex = clips.length;
      clips.push(await makeVoice({ text: say, speaker: 'narrator', voices: { narrator: nv }, rate: 195, fps, shout: !/\?/.test(say), engine: (script.options.voices || 'edge').toLowerCase(), file: path.join(dir, 'voices', `n${String(++n).padStart(2, '0')}-narrator.wav`) }));
    }
  }
  clips.forEach(c => used.add(c.voice));
  console.log(`   Voices: ${[...used].join(', ')}`);
  tl = plan(script, clips, { fps });
  tl.outro = resolveMedia(script.options.outro, scriptFile) || undefined;
  if (tl.outro) tl.outroTrim = parseTrim(script.options['outro trim']);
  // ...and closes on it again, unless the script says "Outro: none" or names another clip
  else if (!script.options.outro && !noMeme && await exists(DEFAULT_INTRO.file)) { tl.outro = DEFAULT_INTRO.file; tl.outroTrim = DEFAULT_INTRO.trim; }
  const intro = script.options.intro;
  if (intro && !/^(none|off|no)$/i.test(intro)) { tl.intro = resolveMedia(intro, scriptFile); tl.introTrim = parseTrim(script.options['intro trim']); }
  else if (!intro && !noMeme && await exists(DEFAULT_INTRO.file)) { tl.intro = DEFAULT_INTRO.file; tl.introTrim = DEFAULT_INTRO.trim; }
  tl.laugh = script.options.laugh && !/^(off|no|false|0)$/i.test(script.options.laugh) ? (/^(on|yes|true|1)$/i.test(script.options.laugh) ? 'on' : resolveMedia(script.options.laugh, scriptFile)) : undefined;
  await fs.writeFile(path.join(dir, 'timeline.json'), JSON.stringify(tl, null, 1));
}

console.log(`🎬 ${tl.title || slug}: ${tl.duration.toFixed(1)} s, ${tl.chars.map(c => c.id).join(' + ')}, ${tl.bubbles.length} lines`);
if (tl.duration > 90) console.log('⚠️  Longer than 90 s: fine for YouTube Shorts (up to 3 min), but Facebook may not show it as a Reel.');

const wav = path.join(dir, 'mix.wav');
await mix(tl, wav);

// thumbnail: a moment with a speech bubble, about 40% in
const mid = tl.duration * .4;
const pick = tl.bubbles.reduce((a, b) => (Math.abs(b.t0 - mid) < Math.abs(a.t0 - mid) ? b : a), tl.bubbles[0]);
const thumbT = pick ? Math.min(pick.t1 - .1, pick.t0 + .8) : mid;
const stillTimes = stills ? Array.from({ length: stills }, (_, i) => +(tl.duration * (i + .5) / stills).toFixed(2)) : [];
const shots = await renderStills(tl, [thumbT, ...stillTimes]);
await fs.writeFile(path.join(dir, 'thumbnail.jpg'), shots[0]);
if (stills) {
  await fs.mkdir(path.join(dir, 'stills'), { recursive: true });
  for (let i = 0; i < stillTimes.length; i++) await fs.writeFile(path.join(dir, 'stills', `${String(i + 1).padStart(2, '0')}-${stillTimes[i]}s.jpg`), shots[i + 1]);
}

// captions for YouTube / Facebook upload (shifted by the intro clip, which comes first)
let lead = 0;
if (tl.intro && await exists(tl.intro)) { const d = (await probe(tl.intro)).dur; lead = tl.introTrim ? Math.min(d, tl.introTrim[1]) - tl.introTrim[0] : d; }
const srt = tl.bubbles.map((b, i) => `${i + 1}\n${fmt(b.t0 + lead)} --> ${fmt(b.t1 + lead)}\n${b.text}\n`).join('\n');
await fs.writeFile(path.join(dir, 'captions.srt'), srt);
const title = tl.title || slug;
await fs.writeFile(path.join(dir, 'post.txt'),
  `TITLE\n${title}\n\nDESCRIPTION\n${title} 😂 A Doodle Duo short starring Plonk & Lily.\n\nHASHTAGS\n#shorts #reels #comedy #funny #cartoon #animation #stickman #doodleduo\n`);

if (!noVideo) {
  const mp4 = path.join(dir, `${slug}.mp4`);
  const t0 = Date.now();
  const ending = tl.intro || tl.outro || tl.laugh;
  const storyMp4 = ending ? path.join(dir, 'story.mp4') : mp4;
  // with an intro clip the hook text goes over the clip instead of over the story
  let introOverlay, storyTl = tl;
  if (tl.intro && tl.hook) {
    await fs.mkdir(path.join(dir, 'parts'), { recursive: true });
    introOverlay = path.join(dir, 'parts', 'hook.png');
    await renderHookPng(tl.hook.text, introOverlay);
    storyTl = Object.assign({}, tl, { hook: undefined });
  }
  await renderVideo(storyTl, wav, storyMp4, (f, n) => process.stdout.write(`\r🖼  Rendering frames ${f}/${n}`));
  process.stdout.write('\n');
  if (ending) {
    console.log(`🎞  Adding${tl.intro ? ' intro clip (hook)' : ''}${tl.outro ? ' outro clip' : ''}${tl.laugh ? ' + loud laugh' : ''}`);
    await addEnding({ tl, dir, storyMp4, outMp4: mp4, intro: tl.intro, introTrim: tl.introTrim, introOverlay, outro: tl.outro, outroTrim: tl.outroTrim, laugh: tl.laugh, fps: tl.fps });
  }
  const { size } = await fs.stat(mp4);
  console.log(`✅ ${mp4}  (${(size / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s to render)`);
}
console.log(`📁 ${dir}/  thumbnail.jpg  captions.srt  post.txt  timeline.json`);
