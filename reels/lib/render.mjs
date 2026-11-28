// Draws every frame in headless Chromium and pipes it into ffmpeg.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const STAGE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'engine', 'stage.html');

export async function openStage(tl) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: tl.width, height: tl.height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pathToFileURL(STAGE).href);
  await page.evaluate(tl => window.loadTimeline(tl), tl);
  await page.evaluate(() => document.fonts.ready);
  if (errors.length) throw new Error('Stage error: ' + errors.join('; '));
  const shot = async (t, opts = {}) => { await page.evaluate(t => window.renderAt(t), t); return page.screenshot({ type: 'jpeg', quality: 92, ...opts }); };
  return { browser, page, shot, errors };
}

export async function renderVideo(tl, wav, outFile, onProgress = () => {}, { loudness = -13 } = {}) {
  const { browser, shot, errors } = await openStage(tl);
  const frames = Math.ceil(tl.duration * tl.fps);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(tl.fps), '-c:v', 'mjpeg', '-i', '-',
    '-i', wav,
    '-filter:a', `loudnorm=I=${loudness}:TP=-1:LRA=11`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(tl.fps),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
    '-movflags', '+faststart', '-shortest', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = once(ff, 'close');
  try {
    for (let f = 0; f < frames; f++) {
      const buf = await shot(f / tl.fps);
      if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
      if (f % 15 === 0) onProgress(f, frames);
    }
  } finally {
    ff.stdin.end();
    await browser.close();
  }
  const [code] = await done;
  if (code) throw new Error('ffmpeg failed with code ' + code);
  if (errors.length) throw new Error('Stage error: ' + errors.join('; '));
  onProgress(frames, frames);
}

// The hook text alone on a transparent 1080x1920 PNG, to lay over the intro clip.
export async function renderHookPng(text, file) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(STAGE).href);
    await page.evaluate(text => {
      for (const el of [document.documentElement, document.body, document.getElementById('stage')]) el.style.background = 'transparent';
      document.getElementById('world').style.display = 'none';
      const h = document.createElement('div');
      h.className = 'hook'; h.textContent = text;
      h.style.display = 'block'; h.style.transform = 'translateX(-50%) rotate(-2deg)';
      document.getElementById('ui').appendChild(h);
    }, text);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file, omitBackground: true, type: 'png' });
  } finally { await browser.close(); }
}

export async function renderStills(tl, times, file) {
  const { browser, shot } = await openStage(tl);
  try { const out = []; for (const t of times) out.push(await shot(t)); return out; }
  finally { await browser.close(); }
}
