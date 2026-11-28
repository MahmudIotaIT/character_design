#!/usr/bin/env node
// Daily joke → script. Fetches a clean two-part joke (setup + punchline) from JokeAPI
// and writes a Plonk & Lily script in reels/scripts/. Jokes already used are skipped.
//
//   npm run joke                      write one script
//   npm run joke -- --render          write it and render the reel
//   npm run joke -- --count 7         write 7 scripts (a week)
//   npm run joke -- --category Programming     (Misc, Pun, Programming, Spooky, Christmas; default Misc,Pun)
//   npm run joke -- --no-meme         (no Women meme at the start and end, to test without it)
//   npm run joke -- --outro <clip>    (also play a clip at the end; the Women meme already opens every reel)
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const usedFile = path.join(here, 'jokes-used.json');
const scriptsDir = path.join(here, 'scripts');

const args = process.argv.slice(2);
const flag = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
const bool = name => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const count = Math.max(1, +flag('count', 1) || 1);
const category = flag('category', 'Misc,Pun');
const outro = flag('outro', null);
const render = bool('render');
const noMeme = bool('no-meme');

const pick = a => a[Math.floor(Math.random() * a.length)];
const clean = s => s.replace(/\s+/g, ' ').replace(/"/g, "'").trim();
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'joke';

async function fetchJokes(n) {
  const url = `https://v2.jokeapi.dev/joke/${encodeURIComponent(category)}?type=twopart&lang=en&safe-mode` +
    `&blacklistFlags=nsfw,religious,political,racist,sexist,explicit&amount=${Math.min(10, n)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`JokeAPI answered ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(j.message || 'JokeAPI error');
  return j.jokes || [j];
}

// Who tells the joke, and how the other one reacts, changes each time so the reels don't all look the same.
function makeScript(joke, episode) {
  const setup = clean(joke.setup), punch = clean(joke.delivery);
  const plonkTells = Math.random() < .6;
  const T = plonkTells ? 'Boy' : 'Girl', L = plonkTells ? 'Girl' : 'Boy';   // teller, listener
  const tellerName = plonkTells ? 'Plonk' : 'Lily', listenerName = plonkTells ? 'Lily' : 'Plonk';
  const question = /\?\s*$/.test(setup);

  const opener = pick([
    `${listenerName}! I have the BEST joke for you!`,
    `${listenerName}, wanna hear something funny?`,
    `Okay ${listenerName}, this one is really good. Ready?`,
  ]);
  const listenerReady = pick(['Oh no... fine. Go.', 'Is this going to be bad?', 'You have five seconds.']);
  const listenerWait = question ? pick(['Hmm... I don\'t know.', 'Hmm... no idea.', 'Hmm... tell me.']) : pick(['And then?', 'Okay... and?', 'Go on...']);
  const ending = pick([
    { dir: `${L} rolls eyes.`, line: 'That was terrible.', exit: `${L} walks away.` },
    { dir: `${L} folds arms.`, line: 'Why am I friends with you?', exit: `${L} walks away.` },
    { dir: `${L} stares.`, line: 'I want those ten seconds back.', exit: `${L} runs away.` },
    { dir: `${L} sighs.`, line: 'Never tell me a joke again.', exit: `${L} walks away.` },
  ]);

  const title = `${tellerName}'s Bad Joke #${episode}`;
  return {
    slug: `joke-${joke.id}-${slugify(setup)}`,
    text: [
      `😂 Title: ${title}`,
      `# Joke #${joke.id} (${joke.category}) from JokeAPI, https://v2.jokeapi.dev`,
      `Background: ${pick(['park', 'park', 'room'])}`,
      `Hook: ${pick([`Worst joke EVER 😭`, `Wait for ${listenerName}'s face 💀`, `${tellerName} thinks this is funny 😭`, `Rate this joke 1-10 👇`])}`,
      `Follow: Follow for more bad jokes ${plonkTells ? '😎' : '😏'}`,
      ...(outro ? [`Outro: ${outro}`] : []),
      ...(noMeme ? ['Meme: off'] : []),
      '',
      'Scene 1',
      `${T} walks in.`,
      `${T}: "${opener}"`,
      `${L}: "${listenerReady}"`,
      '',
      'Scene 2',
      `${T}: "${setup}"`,
      `${L} thinks.`,
      `${L}: "${listenerWait}"`,
      `${T}: "${punch}"`,
      `${T} laughs.`,
      '',
      'Scene 3',
      ending.dir,
      `${L}: "${ending.line}"`,
      ending.exit,
      '',
    ].join('\n'),
  };
}

let used = [];
try { used = JSON.parse(await fs.readFile(usedFile, 'utf8')); } catch {}

const fresh = [];
for (let tries = 0; fresh.length < count && tries < 10; tries++) {
  let batch;
  try { batch = await fetchJokes(count - fresh.length + 3); }
  catch (e) { console.error(`❌ Could not get a joke: ${e.message} (needs internet)`); process.exit(1); }
  for (const j of batch) if (j.type === 'twopart' && !used.includes(j.id) && !fresh.some(f => f.id === j.id) && fresh.length < count) fresh.push(j);
}
if (!fresh.length) { console.error('❌ No new jokes left in that category. Try --category Programming or Pun.'); process.exit(1); }

const written = [];
for (const j of fresh) {
  const s = makeScript(j, used.length + 1);
  const file = path.join(scriptsDir, `${s.slug}.txt`);
  await fs.writeFile(file, s.text);
  used.push(j.id);
  written.push(path.relative(process.cwd(), file));
  console.log(`📝 ${path.relative(process.cwd(), file)}\n   ${clean(j.setup)}\n   → ${clean(j.delivery)}`);
}
await fs.writeFile(usedFile, JSON.stringify(used) + '\n');

if (!render) {
  console.log(`\nRead it, change any line you like, then:\n${written.map(f => `  npm run reel -- ${f}`).join('\n')}`);
} else {
  for (const f of written) {
    await new Promise((ok, fail) => spawn(process.execPath, [path.join(here, 'make.mjs'), f], { stdio: 'inherit' })
      .on('exit', c => (c ? fail(new Error(`render failed for ${f}`)) : ok())));
  }
}
