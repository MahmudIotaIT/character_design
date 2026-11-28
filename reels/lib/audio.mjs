// Voices (Microsoft neural voices via edge-tts, macOS `say` as fallback), lip-sync envelopes, a generated music bed, sound effects and the final mix.
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
export const SR = 48000;

export const DEFAULT_VOICES = { plonk: 'Aman', lily: 'Tara' };
const BANGLA = /[ঀ-৿]/;

function decode(file) {
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-']);
    const chunks = [];
    ff.stdout.on('data', d => chunks.push(d));
    ff.on('error', reject);
    ff.on('close', code => {
      if (code) return reject(new Error('ffmpeg could not decode ' + file));
      const buf = Buffer.concat(chunks);
      resolve(new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4));
    });
  });
}

// What the voice should say: no emoji, ALL-CAPS words lowered so they are read as words, not spelled.
function speakable(text) {
  return text
    .replace(/[\p{Extended_Pictographic}‍️]/gu, '')
    .replace(/\b[A-Z]{2,}\b/g, w => w.charAt(0) + w.slice(1).toLowerCase())
    .trim();
}

// Microsoft neural voices through edge-tts (free, no key, needs internet)
const HERE = path.dirname(fileURLToPath(import.meta.url));
const EDGE = path.join(HERE, '..', '..', '.venv', 'bin', 'edge-tts');
const PY = path.join(HERE, '..', '..', '.venv', 'bin', 'python');
const TTS = path.join(HERE, 'tts.py');
export const EDGE_VOICES = { plonk: 'en-US-BrianNeural', lily: 'en-US-AvaNeural' };
const isEdgeVoice = v => /Neural$/.test(v || '');
let edgeWarned = false;

// Returns when each word is said ([{w, t0, t1}] in seconds), or null if only the plain CLI worked.
async function edgeVoice({ voice, rate, shout, txt, out }) {
  const pct = Math.round((rate / 175 - 1) * 100) + (shout ? 10 : 0);
  const rateS = `${pct >= 0 ? '+' : ''}${pct}%`, pitch = shout ? '+15Hz' : '+0Hz', volume = shout ? '+20%' : '+0%';
  const wfile = out + '.words.json';
  try {
    await run(PY, ['-I', TTS, voice, rateS, pitch, volume, txt, out, wfile], { timeout: 60000 });
    const words = JSON.parse(await fs.readFile(wfile, 'utf8'));
    await fs.rm(wfile, { force: true });
    return words;
  } catch {
    const args = ['--voice', voice, '-f', txt, '--rate', rateS, '--write-media', out];
    if (shout) args.push('--pitch', pitch, '--volume', volume);
    await run(EDGE, args, { timeout: 60000 });
    return null;
  }
}

// Karaoke timing for the words as written in the script. Emoji and dashes stick to a word.
// If the voice's words don't line up one-to-one (or there are none, e.g. Mac voices), spread them by length.
export function alignWords(text, spoken, cut, dur) {
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const words = [];
  let pre = '';
  for (const tk of text.split(/\s+/).filter(Boolean)) {
    if (!norm(tk)) { if (words.length) words[words.length - 1].w += ' ' + tk; else pre += tk + ' '; continue; }
    words.push({ w: pre + tk }); pre = '';
  }
  if (!words.length) return [{ w: text.trim() || '…', t0: 0, t1: +dur.toFixed(3) }];
  const sp = (spoken || []).map(x => ({ t0: x.t0 - cut, t1: x.t1 - cut }));
  if (sp.length === words.length) words.forEach((w, i) => { w.t0 = sp[i].t0; w.t1 = sp[i].t1; });
  else {
    const a = sp.length ? sp[0].t0 : 0, b = sp.length ? sp[sp.length - 1].t1 : dur;
    const weight = words.map(w => norm(w.w).length + 1), total = weight.reduce((x, y) => x + y, 0);
    let acc = 0;
    words.forEach((w, i) => { w.t0 = a + (b - a) * acc / total; acc += weight[i]; w.t1 = a + (b - a) * acc / total; });
  }
  return words.map(w => ({ w: w.w, t0: +Math.max(0, w.t0).toFixed(3), t1: +Math.min(dur, Math.max(w.t0 + .05, w.t1)).toFixed(3) }));
}

export async function makeVoice({ text, speaker, voices, rate, file, fps, shout = false, engine = 'edge' }) {
  const bangla = BANGLA.test(text);
  const txt = file.replace(/\.wav$/, '.txt'), raw = file.replace(/\.wav$/, '.src');
  await fs.writeFile(txt, speakable(text) || '...');
  let voice = voices[speaker], used = null, spoken = null;
  const wantEdge = engine !== 'mac' && (!voice || isEdgeVoice(voice));
  if (wantEdge) {
    const v = voice && isEdgeVoice(voice) ? voice : (bangla ? (speaker === 'lily' ? 'bn-BD-NabanitaNeural' : 'bn-BD-PradeepNeural') : EDGE_VOICES[speaker] || 'en-US-AvaNeural');
    try { spoken = await edgeVoice({ voice: v, rate, shout, txt, out: raw }); used = v; }
    catch (e) {
      if (!edgeWarned) { console.log(`\n⚠️  Neural voice failed (${e.code === 'ENOENT' ? 'edge-tts not installed, run: npm run setup' : 'no internet?'}). Using Mac voices instead.`); edgeWarned = true; }
    }
  }
  let af = [];
  if (!used) {
    const mac = voice && !isEdgeVoice(voice) ? voice : (bangla ? 'Piya' : DEFAULT_VOICES[speaker] || 'Samantha');
    await run('say', ['-v', mac, '-r', String(rate), '-o', raw + '.aiff', '-f', txt]);
    await fs.rename(raw + '.aiff', raw);
    // Only a female Bangla voice ships with macOS: pitch it down for Plonk.
    if (bangla && speaker === 'plonk' && !voice) af = ['-af', `asetrate=${SR}*0.8,aresample=${SR},atempo=1.25`];
    used = mac;
  }
  voice = used;
  await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, ...af, '-ac', '1', '-ar', String(SR), file]);
  await fs.rm(raw, { force: true });
  let pcm = await decode(file);
  // trim silence, keep a short pad
  let a = 0, b = pcm.length - 1;
  while (a < b && Math.abs(pcm[a]) < .01) a++;
  while (b > a && Math.abs(pcm[b]) < .01) b--;
  const cutAt = Math.max(0, a - SR * .03);
  pcm = pcm.slice(cutAt, Math.min(pcm.length, b + SR * .06));
  let peak = 0; for (const v of pcm) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0 ? .9 / peak : 1;
  for (let i = 0; i < pcm.length; i++) pcm[i] *= g;
  await writeWav(file, pcm);
  // lip-sync envelope, one value per video frame
  const win = Math.round(SR / fps), rms = [];
  for (let i = 0; i < pcm.length; i += win) { let s = 0, n = 0; for (let j = i; j < Math.min(pcm.length, i + win); j++) { s += pcm[j] * pcm[j]; n++; } rms.push(Math.sqrt(s / Math.max(1, n))); }
  const sorted = [...rms].sort((x, y) => x - y), p90 = sorted[Math.floor(sorted.length * .9)] || 1;
  let prev = 0;
  const env = rms.map(r => { const v = Math.max(0, Math.min(1, (r / p90 - .12) / .75)); prev = prev * .35 + v * .65; return +prev.toFixed(2); });
  const dur = pcm.length / SR;
  return { file, dur, env, voice, words: alignWords(text, spoken, cutAt / SR, dur) };
}

export async function writeWav(file, pcm, channels = 1) {
  const n = pcm.length, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(channels, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2 * channels, 28); buf.writeUInt16LE(2 * channels, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), 44 + i * 2);
  await fs.writeFile(file, buf);
}

const midi = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(out, t, f, dur, amp, decay, harm = [1, .4, .15]) {
  const s0 = Math.floor(t * SR), n = Math.floor(dur * SR);
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const x = i / SR, env = Math.exp(-x * decay) * Math.min(1, x / .004);
    let v = 0; harm.forEach((h, k) => { v += h * Math.sin(2 * Math.PI * f * (k + 1) * x); });
    out[s0 + i] += v * env * amp;
  }
}

// Light, bouncy ukulele-style loop: C G Am F
function musicBed(len, bpm = 104) {
  const out = new Float32Array(len), beat = 60 / bpm, eighth = beat / 2;
  const chords = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
  const pat = [0, 1, 2, 1, 2, 1, 0, 2];
  for (let n = 0; n * eighth < len / SR; n++) {
    const ch = chords[Math.floor(n / 8) % 4], t = n * eighth;
    tone(out, t, midi(ch[pat[n % 8]] + 12), .6, .16, 6);
    if (n % 4 === 0) tone(out, t, midi(ch[0] - 12), .9, .3, 3.5, [1, .2]);
  }
  return out;
}

function sfx(out, type, t) {
  const s0 = Math.floor(t * SR);
  if (type === 'pop') {
    const n = Math.floor(.08 * SR);
    for (let i = 0; i < n && s0 + i < out.length; i++) { const x = i / SR, f = 500 + 7000 * x; out[s0 + i] += Math.sin(2 * Math.PI * f * x) * Math.exp(-x * 45) * .22; }
  } else if (type === 'whoosh') {
    const n = Math.floor(.6 * SR); let lp = 0, seed = 7;
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      seed = (seed * 16807) % 2147483647; const w = seed / 2147483647 * 2 - 1, k = i / n;
      lp += (w - lp) * (.05 + .25 * k); out[s0 + i] += lp * Math.sin(Math.PI * k) * .9;
    }
  } else if (type === 'ding') {
    tone(out, t, 1046.5, 1.4, .18, 2.5, [1]); tone(out, t + .12, 1568, 1.4, .14, 2.5, [1]);
  } else if (type === 'sparkle') {
    // blush / love: quick twinkly arpeggio going up
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => tone(out, t + i * .06, f, .5, .07, 9, [1, .3]));
  } else if (type === 'boing') {
    // surprise / jump: springy pitch bend up with a wobble
    sweep(out, t, .42, x => 160 + 380 * Math.min(1, x / .25) + 40 * Math.sin(x * 70), x => Math.exp(-x * 5) * Math.min(1, x / .01) * .26, [1, .35, .1]);
  } else if (type === 'gulp') {
    // awkward / nervous: two little gulps going down
    sweep(out, t, .13, x => 420 - 1700 * x, x => Math.sin(Math.PI * x / .13) * .3, [1, .2]);
    sweep(out, t + .2, .1, x => 300 - 1500 * x, x => Math.sin(Math.PI * x / .1) * .22, [1, .2]);
  } else if (type === 'sad') {
    // "wah wah wah waaah"
    [[196, .28], [185, .28], [174.6, .28], [164.8, .9]].reduce((at, [f, d], i) => {
      sweep(out, at, d, x => f * (1 + (i === 3 ? .02 * Math.sin(x * 32) : 0)), x => Math.min(1, x / .03, (d - x) / .08) * .11, [1, .7, .5, .35, .2]);
      return at + d + .03;
    }, t);
  } else if (type === 'scratch') {
    // freeze: record scratch
    let seed = 11, lp = 0;
    const n = Math.floor(.32 * SR);
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      seed = (seed * 16807) % 2147483647; const w = seed / 2147483647 * 2 - 1, x = i / SR;
      lp += (w - lp) * .35;
      const f = x < .14 ? 900 - 4000 * x : 340 + 2600 * (x - .14);
      out[s0 + i] += (lp * .5 + Math.sin(2 * Math.PI * f * x) * .5) * Math.sin(Math.PI * i / n) * .3;
    }
  } else if (type === 'grumble') {
    // angry: low rumble
    sweep(out, t, .7, x => 85 + 12 * Math.sin(x * 23), x => Math.min(1, x / .05, (.7 - x) / .15) * (.6 + .4 * Math.sin(x * 37)) * .3, [1, .8, .6, .4]);
  } else if (type === 'slip') {
    // banana slip: quick zip up, then a thud on landing
    sweep(out, t, .22, x => 500 + 2600 * x / .22, x => Math.min(1, x / .02, (.22 - x) / .04) * .09, [1, .15]);
    sfx(out, 'thud', t + .46);
  } else if (type === 'thud') {
    sweep(out, t, .35, x => 110 - 120 * x, x => Math.exp(-x * 14) * .55, [1, .5, .25]);
    let seed = 5; const n = Math.floor(.08 * SR);
    for (let i = 0; i < n && s0 + i < out.length; i++) { seed = (seed * 16807) % 2147483647; out[s0 + i] += (seed / 2147483647 * 2 - 1) * Math.exp(-i / SR * 60) * .25; }
  } else if (type === 'bonk') {
    // bump: wooden bonk with a little ring
    sweep(out, t, .25, x => 620 - 300 * x, x => Math.exp(-x * 22) * .4, [1, .45, .2]);
    tone(out, t + .05, 1760, .5, .05, 7, [1]);
  } else if (type === 'bang') {
    // cartoon gunshot: sharp crack + low boom
    let seed = 3, lp = 0; const n = Math.floor(.45 * SR);
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      seed = (seed * 16807) % 2147483647; const w = seed / 2147483647 * 2 - 1, x = i / SR;
      lp += (w - lp) * (x < .02 ? .9 : .12);
      out[s0 + i] += lp * Math.exp(-x * 13) * .75;
    }
    sweep(out, t, .3, x => 75 - 60 * x, x => Math.exp(-x * 10) * .6, [1, .5]);
  } else if (type === 'ping') {
    // bullet hits rock
    tone(out, t, 2400, .5, .12, 11, [1, .2]); tone(out, t, 3600, .3, .05, 16, [1]);
  } else if (type === 'ricochet') {
    // "pyeeoww"
    sweep(out, t, .55, x => 3200 - 3000 * x + 120 * Math.sin(x * 90), x => Math.min(1, x / .01) * Math.exp(-x * 3.5) * .12, [1, .15]);
  } else if (type === 'shatter') {
    // glass: bright crash + tinkles
    let seed = 9, hp = 0, prev = 0; const n = Math.floor(.5 * SR);
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      seed = (seed * 16807) % 2147483647; const w = seed / 2147483647 * 2 - 1;
      hp = .7 * (hp + w - prev); prev = w;
      out[s0 + i] += hp * Math.exp(-i / SR * 9) * .4;
    }
    [3520, 4186, 2794, 4699, 3136, 3951, 2637].forEach((f, i) => tone(out, t + .03 + i * .045 + (i % 2) * .02, f, .35, .07, 12, [1]));
  } else if (type === 'click') {
    // getting ready: the gun clicks
    tone(out, t, 1900, .03, .3, 120, [1, .5]); tone(out, t + .07, 1400, .03, .25, 120, [1, .5]);
  } else if (type === 'dizzy') {
    // head spinning: a wobbly whirl with little birds tweeting round
    sweep(out, t, 1.6, x => 520 + 160 * Math.sin(x * 2 * Math.PI * 5), x => Math.min(1, x / .1, (1.6 - x) / .4) * .07, [1, .3]);
    for (let k = 0; k < 7; k++) {
      const at = t + .1 + k * .2;
      sweep(out, at, .07, x => 2600 + 9000 * x, x => Math.sin(Math.PI * x / .07) * .09, [1]);
      sweep(out, at + .09, .06, x => 3300 + 8000 * x, x => Math.sin(Math.PI * x / .06) * .07, [1]);
    }
  } else if (type === 'fanfare') {
    // "ta-da-da-daaa!"
    [[392, 0, .14], [523.3, .15, .14], [659.3, .3, .14], [784, .45, .8]].forEach(([f, d, l]) =>
      sweep(out, t + d, l, x => f * (1 + (l > .5 ? .012 * Math.sin(x * 34) : 0)), x => Math.min(1, x / .015, (l - x) / .06) * .1, [1, .8, .6, .45, .3, .2]));
  } else if (type === 'whistle') {
    // eye-roll: slide whistle going up and over
    sweep(out, t, .45, x => 700 + 900 * Math.sin(Math.PI * x / .45), x => Math.min(1, x / .03, (.45 - x) / .06) * .08, [1, .1]);
  }
}

// A tone whose pitch and level follow functions of time (seconds since it started).
function sweep(out, t, dur, freq, amp, harm = [1]) {
  const s0 = Math.floor(t * SR), n = Math.floor(dur * SR);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const x = i / SR;
    ph += 2 * Math.PI * freq(x) / SR;
    let v = 0; harm.forEach((h, k) => { v += h * Math.sin(ph * (k + 1)); });
    out[s0 + i] += v * amp(x);
  }
}

export async function mix(tl, file) {
  const len = Math.ceil(tl.duration * SR), out = new Float32Array(len);
  const spans = [];
  for (const L of tl.lines) {
    const pcm = await decode(L.audio), s0 = Math.floor(L.t0 * SR);
    for (let i = 0; i < pcm.length && s0 + i < len; i++) out[s0 + i] += pcm[i] * .95;
    spans.push([L.t0, L.t0 + pcm.length / SR]);
  }
  for (const e of tl.sfx) sfx(out, e.type, e.t);
  // a happy tune from the moment someone celebrates to the end, quieter under voices
  if (tl.happyAt !== undefined) {
    const s0 = Math.floor((tl.happyAt + .6) * SR), m = musicBed(len - s0, 132);
    for (let i = 0; i < m.length; i++) {
      const t = (s0 + i) / SR;
      let duck = 1;
      for (const [a, b] of spans) if (t > a - .15 && t < b + .2) { duck = .4; break; }
      const fade = Math.min(1, i / SR / .3, (tl.duration - t) / 1.0);
      out[s0 + i] += m[i] * .55 * duck * Math.max(0, fade);
    }
  }
  if (tl.music) {
    const m = musicBed(len);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      let duck = 1;
      for (const [a, b] of spans) if (t > a - .15 && t < b + .2) { duck = .45; break; }
      const fade = Math.min(1, t / .4, (tl.duration - t) / 1.2);
      out[i] += m[i] * .5 * duck * Math.max(0, fade);
    }
  }
  await writeWav(file, out);
}
