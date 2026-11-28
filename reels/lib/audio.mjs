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
const EDGE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '.venv', 'bin', 'edge-tts');
export const EDGE_VOICES = { plonk: 'en-US-BrianNeural', lily: 'en-US-AvaNeural' };
const isEdgeVoice = v => /Neural$/.test(v || '');
let edgeWarned = false;

async function edgeVoice({ text, voice, rate, shout, txt, out }) {
  const pct = Math.round((rate / 175 - 1) * 100) + (shout ? 10 : 0);
  const args = ['--voice', voice, '-f', txt, '--rate', `${pct >= 0 ? '+' : ''}${pct}%`, '--write-media', out];
  if (shout) args.push('--pitch', '+15Hz', '--volume', '+20%');
  await run(EDGE, args, { timeout: 60000 });
}

export async function makeVoice({ text, speaker, voices, rate, file, fps, shout = false, engine = 'edge' }) {
  const bangla = BANGLA.test(text);
  const txt = file.replace(/\.wav$/, '.txt'), raw = file.replace(/\.wav$/, '.src');
  await fs.writeFile(txt, speakable(text) || '...');
  let voice = voices[speaker], used = null;
  const wantEdge = engine !== 'mac' && (!voice || isEdgeVoice(voice));
  if (wantEdge) {
    const v = voice && isEdgeVoice(voice) ? voice : (bangla ? (speaker === 'lily' ? 'bn-BD-NabanitaNeural' : 'bn-BD-PradeepNeural') : EDGE_VOICES[speaker] || 'en-US-AvaNeural');
    try { await edgeVoice({ text, voice: v, rate, shout, txt, out: raw }); used = v; }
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
  pcm = pcm.slice(Math.max(0, a - SR * .03), Math.min(pcm.length, b + SR * .06));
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
  return { file, dur: pcm.length / SR, env, voice };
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
