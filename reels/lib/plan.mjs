// Turns parsed beats (+ voice clip durations) into a timeline the stage can draw.
import { mentions } from './parse.mjs';

// Characters are drawn big (zoomed in) so faces read on a phone.
const W = 1080, H = 1920, GROUND = 1700, SCALE = 1.9;
const FREEZE_FACE = { eyeOpen: 1.35, smile: 0, mouthW: .35, mouthOpen: 0, sweat: 1, happy: 0, closed: 0, hearts: 0, blush: .2 };
const KEEP = new Set(['kneel', 'propose', 'offer', 'sit', 'sleep', 'sneak', 'nervous', 'clutch', 'fold', 'hips', 'angry', 'sad', 'shy', 'eyeroll']);

// Stage-direction vocabulary. First match per clause wins.
const RULES = [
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
const PROP_WORDS = { rose: /\b(rose|flower|bouquet)s?\b/ };

const splitSentences = t => t.split(/(?<=[.!?;])\s+|\s*[.!?;]+$/).map(s => s.trim()).filter(Boolean);
const splitClauses = s => s.split(/,\s*(?:and\s+|then\s+)?|\s+(?:and then|then|and|while|before|after)\s+/i).map(c => c.trim()).filter(Boolean);

export function plan(script, clips, opts = {}) {
  const ids = [...new Set([...script.used, ...script.beats.filter(b => b.type === 'dir').flatMap(b => mentions(b.text, script.cast).filter(x => x !== 'both'))])]
    .filter(id => id === 'plonk' || id === 'lily');
  if (!ids.length) ids.push('plonk');
  ids.sort((a, b) => (a === 'plonk' ? -1 : 1) - (b === 'plonk' ? -1 : 1));
  const MARK = ids.length === 1 ? { [ids[0]]: 540 } : { plonk: 295, lily: 775 };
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

  const out = { width: W, height: H, fps: opts.fps || 30, ground: GROUND, scale: SCALE, title: script.title, background: (script.options.background || 'park').toLowerCase(), view: (script.options.view || 'side').toLowerCase(), lines: [], bubbles: [], sfx: [] };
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
            if (r.kind === 'pose') setState(c, t, { action }, { blend: .35 * slow });
            else { push(c, t, { action, blend: .3 }); push(c, t + d, Object.assign({}, c.state, { blend: .35 })); }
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
      if (action) { push(c, t0, { action, blend: .25 }); push(c, end + .1, Object.assign({}, c.state, { blend: .35 })); }
    }
    out.lines.push({ speaker: b.speaker, t0: +voiceAt.toFixed(3), dur: +clip.dur.toFixed(3), audio: clip.file, env: clip.env, words: clip.words });
    out.bubbles.push({ t0: +t0.toFixed(3), t1: +(end + .3).toFixed(3), speaker: b.speaker, name: b.name, text: b.text, style: shout ? 'shout' : (/think/.test(paren) ? 'think' : '') });
    out.sfx.push({ t: +t0.toFixed(3), type: 'pop' });
    T = end + .4;
    lastSpeaker = b.speaker;
  }
  void lastSpeaker;

  T += out.reaction ? 1.6 : .5;  // give a final reaction time to land
  // An outro clip or a closing laugh replaces the "THE END" card
  const noCard = script.options.outro || /^(on|yes|true|1)$/i.test(script.options.laugh || '') || /^(none|off|no)$/i.test(script.options.end || '');
  out.endAt = noCard ? undefined : +T.toFixed(3);
  out.endText = script.endText || script.options.end || 'THE END';
  out.endSub = script.options.subtitle || '';
  if (!noCard) out.sfx.push({ t: out.endAt, type: 'ding' });
  out.duration = +(T + (noCard ? .2 : 2.2)).toFixed(3);
  out.music = /^(on|yes|true|1)$/i.test(script.options.music || 'off');   // no music bed unless asked for
  out.captions = (script.options.captions || 'karaoke').toLowerCase();   // karaoke: big word-by-word captions; bubbles: speech bubbles
  if (script.options.hook) out.hook = { text: script.options.hook, t0: 0, t1: 2.6 };
  out.chars = ids.map(id => ({ id, kind: C[id].kind, segs: C[id].segs, props: C[id].props }));
  return out;
}
