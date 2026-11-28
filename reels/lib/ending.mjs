// Joins the story with clips around it: an intro clip before it (e.g. the meme hook, with the hook text laid over it),
// an outro clip and/or a loud closing laugh after it.
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { makeVoice, mix } from './audio.mjs';
import { renderVideo } from './render.mjs';

const run = promisify(execFile);
const ON = /^(on|yes|true|1)$/i;

export function resolveMedia(p, scriptFile) {
  if (!p || /^(off|none|no)$/i.test(p)) return null;
  const x = p.trim().replace(/^["']|["']$/g, '').replace(/^~(?=\/)/, os.homedir());
  if (path.isAbsolute(x)) return x;
  return scriptFile ? path.resolve(path.dirname(scriptFile), x) : path.resolve(x);
}

export async function probe(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type:format=duration', '-of', 'json', file]);
  const j = JSON.parse(stdout);
  return { dur: +j.format.duration, audio: j.streams.some(s => s.codec_type === 'audio'), video: j.streams.some(s => s.codec_type === 'video') };
}

// Plonk alone, laughing his head off, with a big "HA HA HA!" bubble.
async function laughScene(tl, dir, laughOpt, fps) {
  await fs.mkdir(path.join(dir, 'parts'), { recursive: true });
  let clip;
  const custom = !ON.test(laughOpt) ? laughOpt : null;
  if (custom) {
    const wav = path.join(dir, 'parts', 'laugh.wav');
    await run('ffmpeg', ['-v', 'error', '-y', '-i', custom, '-ac', '1', '-ar', '48000', wav]);
    const { dur } = await probe(wav);
    clip = { file: wav, dur, env: Array.from({ length: Math.ceil(dur * fps) }, (_, i) => +(.55 + .45 * Math.abs(Math.sin(i * .9))).toFixed(2)) };
  } else {
    clip = await makeVoice({ text: 'HA HA HA HA HA! HAHAHAHA!', speaker: 'plonk', voices: {}, rate: 200, fps, shout: true, file: path.join(dir, 'parts', 'laugh.wav') });
  }
  const dur = clip.dur + .5;
  const t2 = {
    width: tl.width, height: tl.height, fps, ground: tl.ground, scale: tl.scale, title: tl.title, background: tl.background, view: 'front',
    chars: [{ id: 'plonk', kind: 'plonk', segs: [{ t0: 0, action: 'laugh', x0: 540 }], props: [] }],
    lines: [{ speaker: 'plonk', t0: .1, dur: clip.dur, audio: clip.file, env: clip.env }],
    bubbles: [{ t0: 0, t1: dur, speaker: 'plonk', text: 'HA HA HA! 😂', style: 'shout' }],
    sfx: [], music: false, duration: +dur.toFixed(3)
  };
  const wav = path.join(dir, 'parts', 'laugh-mix.wav'), mp4 = path.join(dir, 'parts', 'laugh.mp4');
  await mix(t2, wav);
  await renderVideo(t2, wav, mp4, () => {}, { loudness: -9 });
  return mp4;
}

// A clip part; "Trim: 0.4-3.6" keeps only the best few seconds of it.
export async function clipPart(file, trim) {
  await fs.access(file);
  const p = { file, kind: 'clip', ...(await probe(file)) };
  if (trim) { p.ss = Math.max(0, trim[0]); p.dur = Math.max(.2, Math.min(p.dur, trim[1]) - p.ss); }
  return p;
}

export async function addEnding({ tl, dir, storyMp4, outMp4, intro, introTrim, introOverlay, outro, outroTrim, laugh, fps }) {
  const parts = [];
  if (intro) {
    try { const p = await clipPart(intro, introTrim); p.overlay = introOverlay; parts.push(p); }
    catch { console.log(`⚠️  Intro clip not found: ${intro} (skipping it)`); }
  }
  parts.push({ file: storyMp4, kind: 'story' });
  if (outro) {
    try { parts.push(await clipPart(outro, outroTrim)); }
    catch { console.log(`⚠️  Outro clip not found: ${outro} (skipping it)`); }
  }
  if (laugh) parts.push({ file: await laughScene(tl, dir, laugh, fps), kind: 'laugh' });
  if (parts.length === 1) { await fs.rename(storyMp4, outMp4); return; }

  const args = ['-v', 'error', '-y'];
  parts.forEach(p => { if (p.ss !== undefined) args.push('-ss', String(p.ss), '-t', String(p.dur)); args.push('-i', p.file); });
  const silent = {}, over = {};
  let next = parts.length;
  parts.forEach((p, i) => { if (p.kind === 'clip' && !p.audio) { silent[i] = next++; args.push('-f', 'lavfi', '-t', String(p.dur), '-i', 'anullsrc=r=48000:cl=stereo'); } });
  parts.forEach((p, i) => { if (p.overlay) { over[i] = next++; args.push('-i', p.overlay); } });
  const f = [];
  parts.forEach((p, i) => {
    if (p.kind === 'clip') {
      // fit the clip inside the vertical frame over a blurred, zoomed copy of itself
      f.push(`[${i}:v]fps=${fps},scale=${tl.width}:${tl.height}:force_original_aspect_ratio=increase,crop=${tl.width}:${tl.height},boxblur=40:4,setsar=1[bg${i}]`);
      f.push(`[${i}:v]fps=${fps},scale=${tl.width}:${tl.height}:force_original_aspect_ratio=decrease,setsar=1[fg${i}]`);
      if (over[i] === undefined) f.push(`[bg${i}][fg${i}]overlay=(W-w)/2:(H-h)/2,format=yuv420p,setsar=1[v${i}]`);
      else {
        f.push(`[bg${i}][fg${i}]overlay=(W-w)/2:(H-h)/2[c${i}]`);
        f.push(`[c${i}][${over[i]}:v]overlay=0:0,format=yuv420p,setsar=1[v${i}]`);
      }
      const a = silent[i] !== undefined ? `[${silent[i]}:a]` : `[${i}:a]`;
      f.push(`${a}aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${silent[i] !== undefined ? '' : ',loudnorm=I=-13:TP=-1.5'}[a${i}]`);
    } else {
      f.push(`[${i}:v]fps=${fps},format=yuv420p,setsar=1[v${i}]`);
      // the closing laugh is meant to be LOUD: boost it well above the story, with a limiter so it never clips
      const boost = p.kind === 'laugh' ? ',volume=9dB,alimiter=limit=0.95:level=false' : '';
      f.push(`[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${boost}[a${i}]`);
    }
  });
  f.push(parts.map((_, i) => `[v${i}][a${i}]`).join('') + `concat=n=${parts.length}:v=1:a=1[v][a]`);
  args.push('-filter_complex', f.join(';'), '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', outMp4);
  const ff = spawn('ffmpeg', args, { stdio: ['ignore', 'inherit', 'inherit'] });
  const [code] = await once(ff, 'close');
  if (code) throw new Error('ffmpeg could not join the ending (code ' + code + ')');
  await fs.rm(storyMp4, { force: true });
}
