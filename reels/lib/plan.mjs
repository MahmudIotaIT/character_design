// Turns parsed beats (+ voice clip durations) into a timeline the stage can draw.
import { mentions } from './parse.mjs';

// Characters are drawn big (zoomed in) so faces read on a phone.
const W = 1080, H = 1920, GROUND = 1700, SCALE = 1.9;
const FREEZE_FACE = { eyeOpen: 1.35, smile: 0, mouthW: .35, mouthOpen: 0, sweat: 1, happy: 0, closed: 0, hearts: 0, blush: .2 };
const KEEP = new Set(['aim', 'kneel', 'propose', 'offer', 'sit', 'sleep', 'sneak', 'nervous', 'clutch', 'fold', 'hips', 'angry', 'sad', 'shy', 'eyeroll', 'dazed']);

// Stage-direction vocabulary. First match per clause wins.
const RULES = [
  // physical comedy first, so "walks into a wall" is a bump and "falls for her" is not a fall
  { re: /\b(walks?|walked|runs?|ran|bumps?|bumped|crash\w*|slams?|smash\w*) into (a|the|his|her) (wall|door|pole|tree|glass|window|lamp|post|sign)\b|\bbump\w*|\bbonks?\b|\bhits? (his|her) head\b/, kind: 'moment', action: 'bump', dur: 1.5 },
  { re: /\bslip\w*|\bskid\w*/, kind: 'fall', dur: 1.6 },
  { re: /\bshoots?\b|\bshooting\b|\bfires?\b|\bpulls? the trigger\b/, kind: 'shoot', dur: 1.0 },
  { re: /\baims?\b|\baiming\b|\btakes? aim\b/, kind: 'pose', action: 'aim', dur: .9 },
  { re: /\b(falls?|fell)\b(?! (for|asleep|in love))|\bfalls? (down|over)\b|\bcollaps\w*|\btumbl\w*|\bfaints?\b/, kind: 'fall', dur: 1.6 },
  { re: /\btrip(s|ped|ping)?\b|\bstumbl\w*/, kind: 'moment', action: 'trip', dur: 1.3 },
  { re: /\b(run|runs|running|ran|dash\w*|sprint\w*|rush\w*)\b.*\b(away|off|out)\b|\bflees?\b|\bescapes?\b|\bpalay\w*/, kind: 'exit', action: 'run', speed: 750, sfx: 'whoosh' },
  { re: /\b(walks?|walking|goes|went|storms?|stomps?)\b.*\b(away|off|out)\b|\bleaves\b|\bexits?\b/, kind: 'exit', action: 'walk', speed: 320 },
  { re: /\bapproach\w*|\b(walks?|comes?|came|runs?) (in|up|over|to|toward|towards|into|closer)\b|\benters?\b|\barrives?\b/, kind: 'enter' },
  { re: /\bkneel\w*|\bknelt\b|\bon (one|his|her|a) knee\b|\bgets? down on\b/, kind: 'pose', action: 'kneel', dur: .9 },
  { re: /\b(offer\w*|propos\w*|gives?|giving|hands? (her|him|it|over)|holds? (out|up)|presents?)\b/, kind: 'pose', action: 'offer', dur: 1.2 },
  { re: /\bfreez\w*|\bfroze\b|\bstunned\b|\bspeechless\b|\bstares?\b/, kind: 'freeze', dur: 1.1 },
  { re: /\b(stands? up|gets? up|got up|rises|stood up|stand up)\b/, kind: 'pose', action: 'idle', dur: .8 },
  { re: /\b(takes?|took|pulls?|snatch\w*|grabs?)\b.*\bback\b|\bhugs? the\b|\bclutch\w*/, kind: 'pose', action: 'clutch', dur: .9 },
  { re: /\bhid(e|es|ing)\b|\bbehind (his|her|the) back\b/, kind: 'upper', action: 'sneak' },
  { re: /\bnervous\w*|\bsweat\w*|\bscratch\w*|\bawkward\w*/, kind: 'upper', action: 'nervous' },
  { re: /\bshy\b|\bblush\w*/, kind: 'pose', action: 'shy', dur: 1.6 },
  { re: /\bwav(e|es|ing)\b/, kind: 'moment', action: 'wave', dur: 1.6 },
  { re: /\bdanc\w*/, kind: 'moment', action: 'dance', dur: 3 },
  { re: /\bjump\w*|\bhops?\b/, kind: 'moment', action: 'jump', dur: 1.3 },
  { re: /\bcr(y|ies|ying|ied)\b|\bsob\w*|\btears?\b|\bsad\w*|\bupset\b|\bheartbroken\b/, kind: 'pose', action: 'sad', dur: 2 },
  { re: /\blaugh\w*|\bgiggl\w*|\bchuckl\w*/, kind: 'moment', action: 'laugh', dur: 1.8 },
  { re: /\broll\w* (her|his|their)? ?eyes\b|\beye-?roll\w*/, kind: 'pose', action: 'eyeroll', dur: 1.4 },
  { re: /\b(folds?|cross\w*) (her|his|their)? ?arms\b|\barms (folded|crossed)\b/, kind: 'pose', action: 'fold', dur: 1.2 },
  { re: /\bangry|\bangri\w*|\bfurious|\bfum\w+|\bmad\b|\bannoyed|\bglares?\b|\brag\w*/, kind: 'pose', action: 'angry', dur: 1.8 },
  { re: /\bhands on (her|his) hips\b|\bproud\w*/, kind: 'pose', action: 'hips', dur: 1.2 },
  { re: /\bthink\w*|\bwonder\w*|\bponder\w*|\bconfused\b|\bthought\w*/, kind: 'moment', action: 'think', dur: 2 },
  { re: /\bnods?\b|\bnodding\b|\bagrees?\b/, kind: 'moment', action: 'yes', dur: 1.2 },
  { re: /\bshakes? (her|his) head\b|\brefuses?\b/, kind: 'moment', action: 'no', dur: 1.2 },
  { re: /\bsighs?\b|\bsighing\b/, kind: 'moment', action: 'sigh', dur: 1.5 },
  { re: /\bin love\b|\bhearts?\b|\bhugs?\b|\bkiss\w*|\bfalls? for\b/, kind: 'moment', action: 'love', dur: 2 },
  { re: /\bsits?\b|\bsitting\b|\bsat\b/, kind: 'pose', action: 'sit', dur: 1 },
  { re: /\bsleep\w*|\basleep\b|\bnaps?\b/, kind: 'pose', action: 'sleep', dur: 2 },
  { re: /\bcheer\w*|\bcelebrat\w*|\byay\b/, kind: 'moment', action: 'cheer', dur: 2 },
  { re: /\bsurpris\w*|\bgasps?\b|\bshock\w*/, kind: 'moment', action: 'surprised', dur: 1.2 },
  { re: /\bshout\w*|\byell\w*|\bscream\w*/, kind: 'moment', action: 'shout', dur: 1.2 },
  { re: /\bwak(e|es|ing) up\b|\bstretch\w*|\byawn\w*/, kind: 'moment', action: 'stretch', dur: 2 },
  { re: /\bwalks?\b|\bwalking\b|\bpaces?\b/, kind: 'moment', action: 'walk', dur: 2 }
];
const PROP_WORDS = { rose: /\b(rose|flower|bouquet)s?\b/, pistol: /\b(pistol|gun|revolver)s?\b/ };

// Small reactions so nobody stands there blank: blushing at sweet talk, gulping at money talk,
// a jump at shouting, a sad face at insults. Each one comes with its own sound.
const MOODS = {
  blush: { action: 'shy', face: { happy: 1, blush: 1 }, sfx: 'sparkle', dur: 1.6 },
  smitten: { action: 'shy', face: { happy: 1, blush: 1, hearts: .9 }, sfx: 'sparkle', dur: 2.2 },
  awkward: { action: 'nervous', face: { smile: .15, mouthW: .5, eyeOpen: 1.25, sweat: 1 }, sfx: 'gulp', dur: 1.4 },
  shock: { action: 'surprised', face: { eyeOpen: 1.4, mouthOpen: .8, mouthW: .45, smile: 0, bang: 1 }, sfx: 'boing', dur: 1.1 },
  hurt: { action: 'sad', face: { smile: -1, eyeOpen: .75, tear: .8 }, sfx: 'sad', dur: 1.8 }
};
export function moodOf(text) {
  const low = text.toLowerCase();
  if (/\b(terrible|worst|stupid|ugly|hate|boring|loser|never|break up|dumb|lame|awful)\b|\bwhy am i\b|\bwant (those|that|my) .*\bback\b/.test(low)) return 'hurt';
  if (/\b(income|salary|money|pay|bills?|rich|expensive|broke|cost|price|shopping)\b/.test(low)) return 'awkward';
  if (/\b(girlfriend|boyfriend|love|marry|date|special|beautiful|pretty|cute|hott?er|kiss|darling|sweetheart)\b/.test(low)) return 'blush';
  return null;
}
// How the speaker looks while saying a line
const SPEAK_FACE = { hurt: { smile: -.5, eyeOpen: .75, mouthW: .75 }, blush: { blush: .9 }, awkward: { eyeOpen: .85 } };
// Sounds for moves written in the directions
const ACTION_SFX = { aim: 'click', slip: 'slip', bump: 'bonk', trip: 'whistle', surprised: 'boing', jump: 'boing', angry: 'grumble', sad: 'sad', love: 'sparkle', shy: 'sparkle', propose: 'sparkle', nervous: 'gulp', sneak: 'gulp', eyeroll: 'whistle' };
const NO_REACT = new Set(['angry', 'sad', 'sleep', 'sit']);

const splitSentences = t => t.split(/(?<=[.!?;])\s+|\s*[.!?;]+$/).map(s => s.trim()).filter(Boolean);
const splitClauses = s => s.split(/,\s*(?:and\s+|then\s+)?|\s+(?:and then|then|and|while|before|after)\s+/i).map(c => c.trim()).filter(Boolean);

export function plan(script, clips, opts = {}) {
  const ids = [...new Set([...script.used, ...script.beats.filter(b => b.type === 'dir').flatMap(b => mentions(b.text, script.cast).filter(x => x !== 'both'))])]
    .filter(id => id === 'plonk' || id === 'lily');
  if (!ids.length) ids.push('plonk');
  ids.sort((a, b) => (a === 'plonk' ? -1 : 1) - (b === 'plonk' ? -1 : 1));
  // A bottle to shoot at stands on a rock on the right; the shooter stands on the left.
  const hasTarget = script.beats.some(b => /\bbottle\b/i.test(b.text || ''));
  const MARK = ids.length === 1 ? { [ids[0]]: hasTarget ? 230 : 540 } : { plonk: 295, lily: 775 };
  const SIDE = id => (MARK[id] < 540 ? -1 : MARK[id] > 540 ? 1 : -1);
  const OFF = id => (SIDE(id) < 0 ? -430 : W + 430);
  // Fast start (default): whoever is in the opening scene is already standing there, so the first line comes at once.
  // "Walk In: on" brings back the walk-in. Someone who enters after the first line still walks in.
  const fast = !/^(on|yes|true|1)$/i.test(script.options['walk in'] || '');

  // Pre-scan: who enters (starts off screen) and who holds a prop at the start
  const firstKind = {}, propAt0 = {}, enterLate = {};
  let lastSubj = ids[0], seenLine = false;
  for (const b of script.beats) {
    if (b.type === 'line') { lastSubj = b.speaker; seenLine = true; continue; }
    if (b.type !== 'dir') continue;
    for (const sen of splitSentences(b.text)) {
      const who = mentions(sen, script.cast)[0] || lastSubj;
      const subs = who === 'both' ? ids : [who];
      for (const c of splitClauses(sen)) for (const r of RULES) if (r.re.test(c.toLowerCase())) { subs.forEach(id => { if (!firstKind[id]) { firstKind[id] = r.kind; enterLate[id] = seenLine; } }); break; }
      for (const p in PROP_WORDS) if (PROP_WORDS[p].test(sen.toLowerCase()) && !Object.values(propAt0).includes(p)) subs.forEach(id => { if (!propAt0[id] && ids.includes(id)) propAt0[id] = p; });
      if (who !== 'both') lastSubj = who;
    }
  }

  const C = {};
  ids.forEach(id => {
    const startOff = firstKind[id] === 'enter' && (!fast || enterLate[id]);
    const x = startOff ? OFF(id) : MARK[id];
    C[id] = { id, kind: id, x, on: !startOff, state: { action: 'idle' }, segs: [{ t0: 0, action: 'idle', x0: x }], props: propAt0[id] ? [{ t: 0, prop: propAt0[id] }] : [], prop: propAt0[id] || null };
  });
  const lastSeg = c => c.segs[c.segs.length - 1];
  const push = (c, t0, s) => {
    const prev = lastSeg(c);
    if (prev.t0 >= t0 - 1e-6 && (c.segs.length > 1 || t0 <= 1e-6)) c.segs.pop();
    c.segs.push(Object.assign({ t0: +t0.toFixed(3), x0: c.x }, s));
  };
  const setState = (c, t0, st, extra = {}) => { c.state = st; push(c, t0, Object.assign({}, st, extra)); };
  const partner = c => ids.map(i => C[i]).find(o => o !== c);
  const toward = (c, action) => { const p = partner(c); return p && p.x < c.x ? action + '.m' : action; };
  const lastReact = {};
  function react(c, mood, t) {
    const m = MOODS[mood];
    if (!m || !c || !c.on || c.state.frozen) return;
    const base = c.state.action.replace('.m', '').split('+')[0];
    if (NO_REACT.has(base) || lastSeg(c).t0 > t + 1e-6) return;
    if (lastReact[c.id] !== undefined && t - lastReact[c.id] < 1.5) return;
    // in a held pose (kneeling, arms folded...) only the face reacts
    const seg = KEEP.has(base) ? Object.assign({}, c.state, { face: Object.assign({}, c.state.face || {}, m.face) })
      : { action: m.action === 'nervous' ? toward(c, 'nervous') : m.action, face: m.face };
    push(c, t, Object.assign(seg, { blend: .25, sfx: m.sfx }));
    push(c, t + m.dur, Object.assign({}, c.state, { blend: .35 }));
    lastReact[c.id] = t;
  }

  const out = { width: W, height: H, fps: opts.fps || 30, ground: GROUND, scale: SCALE, title: script.title, background: (script.options.background || 'park').toLowerCase(), view: (script.options.view || 'side').toLowerCase(), lines: [], bubbles: [], sfx: [] };
  out.items = [];
  out.fx = [];
  out.cards = [];
  // the bottle sits at the height of the gun barrel when aiming
  const target = hasTarget ? { kind: 'bottle', target: true, x: 935, y: +(GROUND - (668 - 343) * SCALE).toFixed(1), t0: 0, hitAt: null } : null;
  if (target) out.items.push(target);
  let bananaAt = null;   // when a banana peel is first mentioned (it lies on the ground from then on)
  let T = fast ? 0 : .5, started = false, lastSpeaker = ids[0], spoke = false;

  function move(c, x1, action, speed, t) {
    const dist = Math.abs(x1 - c.x), dur = Math.max(.5, dist / speed);
    const upper = c.state.upper ? '+' + c.state.upper : '';
    push(c, t, { action: action + upper, x0: c.x, x1, moveDur: +dur.toFixed(3), moveEase: 'linear', blend: .25 });
    c.x = x1;
    return dur;
  }

  function applyDirection(text, subjectDefault) {
    let subject = subjectDefault;
    for (const [si, sen] of splitSentences(text).entries()) {
      const first = mentions(sen, script.cast)[0];
      if (first) subject = first;
      const clauses = splitClauses(sen);
      // movement + "upper body" in one sentence (e.g. approaches, hiding a rose) play together
      const matched = clauses.map((cl, i) => {
        const low = cl.toLowerCase();
        const who = i === 0 ? subject : (mentions(cl, script.cast, { pronouns: false })[0] || subject);
        return { who, rule: RULES.find(r => r.re.test(low)), low, slow: /\bslow\w*/.test(low) ? 1.6 : 1 };
      });
      const subjOf = m => (m.who === 'both' ? ids : [m.who]).filter(id => C[id]);
      for (const m of matched) if (m.rule && m.rule.kind === 'upper') subjOf(m).forEach(id => { C[id].state = Object.assign({}, C[id].state, { upper: m.rule.action }); });
      const hasMove = matched.some(x => x.rule && (x.rule.kind === 'enter' || x.rule.kind === 'exit'));
      let dt = 0;
      for (const m of matched) {
        if (hasMove && m.rule && m.rule.kind === 'upper') continue;
        // prop hand-overs: "she takes the rose"
        for (const p in PROP_WORDS) if (PROP_WORDS[p].test(m.low) && /\b(takes?|took|grabs?|accepts?|receives?)\b/.test(m.low) && !/\bback\b/.test(m.low)) {
          subjOf(m).forEach(id => { const holder = ids.map(i => C[i]).find(o => o.prop === p); if (holder && holder.id !== id) { holder.props.push({ t: T + dt, prop: null }); holder.prop = null; C[id].props.push({ t: T + dt, prop: p }); C[id].prop = p; } });
        }
        if (!m.rule) continue;
        const r = m.rule, slow = m.slow;
        let longest = 0;
        for (const id of subjOf(m)) {
          const c = C[id], t = T + dt;
          let d = 0;
          if (r.kind === 'enter') {
            const target = c.on ? c.x + (partner(c) ? Math.sign(partner(c).x - c.x) * 90 : 0) : MARK[id];
            if (!(fast && c.on && !spoke)) d = move(c, target, 'walk', 300, t);
            c.on = true;
            const st = c.state.upper ? { action: c.state.upper } : { action: 'idle' };
            setState(c, t + d, st, { blend: d ? .3 : .01 });   // fast start: already in that pose on frame 1
          } else if (r.kind === 'exit') {
            d = move(c, OFF(id), r.action, r.speed, t); c.on = false;
            if (r.sfx) out.sfx.push({ t: +t.toFixed(3), type: r.sfx });
            c.state = { action: r.action }; d = Math.min(d, 1.2);
            const left = partner(c);
            if (left && left.on && ['fold', 'eyeroll', 'angry', 'hips', 'surprised'].includes(left.state.action.replace('.m', ''))) {
              out.reaction = { id: left.id, t: t + .5 };
              setState(left, t + .5, { action: 'angry' }, { blend: .3 });
            }
          } else if (r.kind === 'fall') {
            // slip / fall: feet up, lands sitting, stays there dazed until they get up
            push(c, t, { action: 'slip', blend: .1 });
            c.state = { action: 'dazed' };
            push(c, t + 1.0, { action: 'dazed', blend: .2 });
            if (/banana/.test(m.low) || bananaAt !== null) {
              const dir = partner(c) ? Math.sign(partner(c).x - c.x) || 1 : 1;
              out.items.push({ kind: 'banana', x: +(c.x + dir * 50).toFixed(1), dir, t0: +Math.min(bananaAt ?? t - 1.5, t - .5).toFixed(3), hit: +t.toFixed(3) });
              bananaAt = null;
            }
            d = r.dur * slow;
          } else if (r.kind === 'shoot') {
            // bang! what happens depends on the sentence: hits / ricochets / (otherwise) misses
            const facing = target ? Math.sign(target.x - c.x) || 1 : (partner(c) ? Math.sign(partner(c).x - c.x) || 1 : 1);
            push(c, t, { action: 'shoot', facing, blend: .05 });
            // holds the aim a moment, then lowers the gun (and faces the camera again if alone)
            push(c, t + .9, { action: 'aim', facing, blend: .3 });
            c.state = { action: 'idle' };
            push(c, t + 1.6, { action: 'idle', blend: .4 });
            out.sfx.push({ t: +t.toFixed(3), type: 'bang' });
            const whole = sen.toLowerCase(), at = t + .08;
            const tx = target ? target.x : c.x + facing * 600, ty = target ? target.y : GROUND - 600;
            // muzzle of the pistol when aiming (rig point ~ (630, 343))
            const mx = +(c.x + facing * 230 * SCALE).toFixed(1), my = +(GROUND - (668 - 343) * SCALE).toFixed(1);
            const tracer = (x1, y1) => out.fx.push({ kind: 'tracer', x0: mx, y0: my, x1, y1, t: +t.toFixed(3) });
            if (/\b(hits?|shatter\w*|breaks?|smash\w*|bullseye|nails? it)\b/.test(whole) && target && target.hitAt === null) {
              target.hitAt = +at.toFixed(3);
              tracer(tx, ty);
              out.sfx.push({ t: +at.toFixed(3), type: 'shatter' });
            } else if (/ricochet|bounces? (back|off)/.test(whole)) {
              tracer(tx - 25, ty + 170);
              out.fx.push({ kind: 'puff', x: tx - 25, y: ty + 170, t: +at.toFixed(3) });
              out.fx.push({ kind: 'puff', x: +(c.x + facing * 70).toFixed(1), y: GROUND - 12, t: +(t + .4).toFixed(3) });
              out.sfx.push({ t: +(t + .1).toFixed(3), type: 'ricochet' }, { t: +(t + .4).toFixed(3), type: 'ping' });
            } else {
              tracer(tx - 20, ty + 190);
              out.fx.push({ kind: 'puff', x: tx - 20, y: ty + 190, t: +at.toFixed(3) });
              out.sfx.push({ t: +(t + .1).toFixed(3), type: 'ping' });
            }
            d = r.dur;
          } else if (r.kind === 'freeze') {
            const s = lastSeg(c);
            const holdAt = s.hold ? s.holdAt : +(t - s.t0).toFixed(3);
            setState(c, t, { action: s.action.split('+')[0].replace(/^walk|^run/, 'idle'), hold: true, holdAt, face: FREEZE_FACE }, { blend: .15 });
            c.state.frozen = true; d = r.dur * slow;
          } else if (r.kind === 'upper') {
            setState(c, t, { action: r.action }, { blend: .4 }); d = .6;
          } else {
            let action = r.action;
            if (action === 'offer') action = c.state.action.startsWith('kneel') || c.state.action.startsWith('propose') ? 'propose' : 'offer';
            if (['offer', 'propose', 'wave', 'nervous', 'sneak'].includes(action)) action = toward(c, action);
            d = r.dur * slow;
            if (action === 'bump') {
              // turns away, takes a few steps, BONK, bounces back
              const away = -(partner(c) ? Math.sign(partner(c).x - c.x) || 1 : 1);
              const d1 = move(c, Math.max(140, Math.min(W - 140, c.x + away * 140)), 'walk', 320, t);
              push(c, t + d1, { action: 'bump', facing: away, blend: .1 });
              push(c, t + d1 + d, Object.assign({}, c.state, { blend: .35 }));
              d += d1;
            } else if (action === 'aim') {
              const facing = target ? Math.sign(target.x - c.x) || 1 : (partner(c) ? Math.sign(partner(c).x - c.x) || 1 : 1);
              setState(c, t, { action, facing }, { blend: .35 * slow });
            } else if (r.kind === 'pose') setState(c, t, { action }, { blend: .35 * slow });
            // being offered something (a rose!) makes the other one happy
            if (/^(offer|propose)/.test(action)) react(partner(c), 'smitten', t + .5);
            // a "moment" plays once and goes back to whatever they were doing
            if (r.kind === 'moment' && action !== 'bump') { push(c, t, { action, blend: .3 }); push(c, t + d, Object.assign({}, c.state, { blend: .35 })); }
          }
          longest = Math.max(longest, d);
        }
        dt += longest;
      }
      T += dt;
      void si;
    }
    return subject;
  }

  let subj = ids[0];
  for (const b of script.beats) {
    if (b.type === 'scene') { if (started && spoke) T += .3; continue; }
    started = true;
    if (/banana/i.test(b.text) && bananaAt === null) bananaAt = Math.max(0, T);
    if (b.type === 'card') {
      // a text card holds the story for a moment; longer if it asks the viewer something
      let hold = /👇|comment|guess/i.test(b.text) ? 2.4 : 1.3;
      // read out by the narrator (no mouth moves, no captions: the card is the caption)
      const nclip = b.clipIndex !== undefined ? clips[b.clipIndex] : null;
      if (nclip) {
        out.lines.push({ speaker: 'narrator', t0: +(T + .15).toFixed(3), dur: +nclip.dur.toFixed(3), audio: nclip.file, env: nclip.env, words: nclip.words, narrator: true });
        hold = Math.max(hold, nclip.dur + .5);
      }
      out.cards.push({ t0: +T.toFixed(3), t1: +(T + hold + .5).toFixed(3), text: b.text });
      out.sfx.push({ t: +T.toFixed(3), type: 'pop' });
      T += hold;
      continue;
    }
    if (b.type === 'dir') { subj = applyDirection(b.text, subj); if (spoke || !fast) T += .15; continue; }
    spoke = true;
    // dialogue
    const c = C[b.speaker];
    const clip = clips[b.clipIndex];
    const paren = b.paren.toLowerCase();
    if (b.paren && !/shout|yell|scream/.test(paren)) applyDirection(b.paren, b.speaker);
    const letters = b.text.replace(/[^\p{L}]/gu, '');
    const caps = letters.length > 1 && letters === letters.toUpperCase() && /[A-Z]/.test(letters);
    const shout = /shout|yell|scream/.test(paren) || (caps && /!/.test(b.text));
    const t0 = T, voiceAt = T + .1, end = voiceAt + clip.dur;
    if (c && c.on) {
      let action = null;
      if (/^(what|wait|huh|whoa|omg|kya|ki)\b/i.test(b.text) && /[!?]/.test(b.text) && (caps || /\?!|!\?/.test(b.text))) action = 'surprised';
      else if (/^(hmm+|umm+|uh+|well)\b/i.test(b.text)) action = 'think';
      else if (/\b(ha){2,}|\blol\b|\bhehe/i.test(b.text)) action = 'laugh';
      else if (shout && !KEEP.has(c.state.action.replace('.m', ''))) action = 'shout';
      else if (!KEEP.has(c.state.action.replace('.m', '')) && !c.state.frozen) action = 'talk';
      // a shocked line leaves them unimpressed, arms folded
      if (action === 'surprised') c.state = { action: 'fold' };
      const face = (action === 'talk' || action === 'shout') ? SPEAK_FACE[moodOf(b.text)] || (/!/.test(b.text) ? { eyeOpen: 1.15 } : null) : null;
      if (action) { push(c, t0, Object.assign({ action, blend: .25 }, face ? { face } : {})); push(c, end + .1, Object.assign({}, c.state, { blend: .35 })); }
    }
    // the one listening reacts as the line lands
    const listener = c ? partner(c) : null;
    if (listener) {
      let mood = shout ? 'shock' : moodOf(b.text);
      // no blushing if their own next line is a dig ("Can I pay my bills with that?") or a "Hmm..."
      const bi = script.beats.indexOf(b);
      const reply = script.beats.slice(bi + 1).find(x => x.type === 'line' && x.speaker === listener.id);
      if (mood === 'blush' && reply && (['awkward', 'hurt'].includes(moodOf(reply.text)) || /^(hmm+|umm+|well)\b/i.test(reply.text))) mood = null;
      react(listener, mood, Math.max(t0 + .3, end - .15));
    }
    out.lines.push({ speaker: b.speaker, t0: +voiceAt.toFixed(3), dur: +clip.dur.toFixed(3), audio: clip.file, env: clip.env, words: clip.words, style: shout ? 'shout' : '' });
    out.bubbles.push({ t0: +t0.toFixed(3), t1: +(end + .3).toFixed(3), speaker: b.speaker, name: b.name, text: b.text, style: shout ? 'shout' : (/think/.test(paren) ? 'think' : '') });
    out.sfx.push({ t: +t0.toFixed(3), type: 'pop' });
    T = end + .4;
    lastSpeaker = b.speaker;
  }
  void lastSpeaker;

  T += out.reaction ? 1.6 : .5;  // give a final reaction time to land
  // No "THE END" card unless the script asks for one with "End: <text>"
  const noCard = !script.options.end || /^(none|off|no)$/i.test(script.options.end);
  out.endAt = noCard ? undefined : +T.toFixed(3);
  out.endText = script.endText || script.options.end || 'THE END';
  out.endSub = script.options.subtitle || '';
  if (!noCard) out.sfx.push({ t: out.endAt, type: 'ding' });
  out.duration = +(T + (noCard ? .2 : 2.2)).toFixed(3);
  out.music = /^(on|yes|true|1)$/i.test(script.options.music || 'off');   // no music bed unless asked for
  out.captions = (script.options.captions || 'karaoke').toLowerCase();   // karaoke: big word-by-word captions; bubbles: speech bubbles
  if (script.options.hook) out.hook = { text: script.options.hook, t0: 0, t1: 2.6 };
  // sounds that go with faces and moves (each kind at most once every 3.5 s per character)
  for (const id of ids) {
    const last = {};
    for (const sg of C[id].segs) {
      const base = sg.action.split('+')[0].replace('.m', '');
      const type = sg.sfx || (sg.hold && sg.face === FREEZE_FACE ? 'scratch' : ACTION_SFX[base]);
      if (type && sg.t0 < T && (last[type] === undefined || sg.t0 - last[type] > 3.5)) { out.sfx.push({ t: sg.t0, type }); last[type] = sg.t0; }
    }
  }
  // seeing stars after a fall or a bump gets a "head spinning" sound; a celebration starts a happy tune with a fanfare
  for (const id of ids) {
    const segs = C[id].segs;
    segs.forEach((sg, i) => {
      const base = sg.action.split('+')[0].replace('.m', ''), prev = i ? segs[i - 1].action.split('+')[0] : '';
      if (sg.t0 >= T) return;
      if (base === 'dazed' && prev === 'slip') out.sfx.push({ t: +(sg.t0 - .3).toFixed(3), type: 'dizzy' });
      if (base === 'bump') out.sfx.push({ t: +(sg.t0 + .35).toFixed(3), type: 'dizzy' });
      if ((base === 'cheer' || base === 'dance') && out.happyAt === undefined) { out.happyAt = sg.t0; out.sfx.push({ t: sg.t0, type: 'fanfare' }); }
    });
  }
  // the same sound twice within a second (e.g. both jump at a "WHAT?!") is once
  out.sfx.sort((a, b) => a.t - b.t);
  out.sfx = out.sfx.filter((e, i, all) => e.type === 'pop' || !all.slice(0, i).some(o => o.type === e.type && e.t - o.t < 1));
  out.chars = ids.map(id => ({ id, kind: C[id].kind, segs: C[id].segs, props: C[id].props }));
  return out;
}
