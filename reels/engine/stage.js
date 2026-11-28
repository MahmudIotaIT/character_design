/* Reel stage: draws one frame of a timeline at time t.
   window.loadTimeline(tl) once, then window.renderAt(t) per frame. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const { clamp, ease } = Rig;
  const world = document.getElementById('world');
  const ui = document.getElementById('ui');
  const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || world).appendChild(e); return e; };
  const backOut = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

  const BACKGROUNDS = {
    park(G) {
      return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfeaff"/><stop offset="1" stop-color="#fff6e0"/></linearGradient></defs>
<rect width="1080" height="${G}" fill="url(#sky)"/>
<g stroke="#111" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="#fff">
<circle cx="905" cy="330" r="62" fill="#ffe066"/>
<path d="M120,520 q0,-50 50,-50 q20,-40 70,-30 q40,-30 80,10 q50,0 50,45 q0,30 -40,30 h-180 q-30,0 -30,-5 z"/>
<path d="M640,640 q0,-40 40,-40 q18,-32 58,-24 q32,-24 64,8 q40,0 40,36 q0,24 -32,24 h-140 q-30,0 -30,-4 z"/>
<path d="M985,${G} v-210" fill="none" stroke-width="10"/>
<circle cx="985" cy="${G - 260}" r="70" fill="#8ce99a"/><circle cx="935" cy="${G - 210}" r="48" fill="#8ce99a"/><circle cx="1035" cy="${G - 215}" r="50" fill="#8ce99a"/>
<path d="M40,${G} q20,-60 50,-20 q25,-55 55,-5 q30,-40 45,25 z" fill="#8ce99a"/>
</g>
<rect y="${G}" width="1080" height="${1920 - G}" fill="#dff5d0"/>
<path d="M0,${G} H1080" stroke="#111" stroke-width="7"/>
<g stroke="#5c9e46" stroke-width="5" stroke-linecap="round" fill="none"><path d="M180,${G + 70} l8,-22 l8,22"/><path d="M520,${G + 120} l8,-22 l8,22"/><path d="M860,${G + 60} l8,-22 l8,22"/><path d="M300,${G + 200} l8,-22 l8,22"/><path d="M760,${G + 230} l8,-22 l8,22"/></g>`;
    },
    room(G) {
      return `<rect width="1080" height="${G}" fill="#fff1dc"/>
<g stroke="#111" stroke-width="6" stroke-linejoin="round" fill="none">
<rect x="690" y="420" width="260" height="300" rx="10" fill="#d0ebff"/><path d="M820,420 V720 M690,570 H950"/>
<rect x="140" y="470" width="190" height="150" rx="8" fill="#fff"/><path d="M175,590 l45,-60 l35,40 l25,-25 l35,45" />
</g>
<rect y="${G}" width="1080" height="${1920 - G}" fill="#f1d3a8"/>
<path d="M0,${G} H1080" stroke="#111" stroke-width="7"/>
<g stroke="#c9a06a" stroke-width="4"><path d="M0,${G + 120} H1080 M0,${G + 260} H1080"/></g>`;
    },
    plain(G) {
      return `<rect width="1080" height="1920" fill="#ffffff"/><path d="M0,${G} H1080" stroke="#111" stroke-width="7"/>`;
    }
  };

  // a banana peel lying on the ground (drawn around its middle, bottom at 0)
  const BANANA = `<g stroke="#111" stroke-width="6" stroke-linejoin="round" fill="#ffe066">
<path d="M-10,-10 C-30,-14 -58,-6 -74,-2 C-50,4 -28,2 -8,-2 Z"/>
<path d="M10,-10 C30,-14 58,-6 74,-2 C50,4 28,2 8,-2 Z"/>
<path d="M-6,-14 C-6,-44 4,-54 14,-64 C16,-46 12,-28 7,-14 Z"/>
<ellipse cx="0" cy="-8" rx="20" ry="12"/><path d="M14,-64 l6,-6" stroke-width="7"/></g>`;
  let items = [];
  let TL, chars = [], bubbles = [], titleEl, endEl, hookEl, karaEl, chunks = [], chunkOn = -1;
  // karaoke highlight colour per speaker (shouted lines go red)
  const HILITE = { plonk: '#ffd43b', lily: '#ff8cc6' };

  // Splits each spoken line into 1-3 word chunks, breaking after punctuation, like Shorts captions.
  function makeChunks(tl) {
    const out = [];
    tl.lines.forEach((L, li) => {
      if (!L.words || !L.words.length) return;
      const shout = (tl.bubbles[li] || {}).style === 'shout';
      const ws = L.words.map(w => ({ w: w.w, t0: L.t0 + w.t0, t1: L.t0 + w.t1 }));
      const groups = []; let cur = [];
      ws.forEach((w, i) => {
        cur.push(w);
        const next = ws[i + 1], len = cur.map(x => x.w).join(' ').length;
        const stop = /[,.!?…:;]$/.test(w.w.replace(/[\p{Extended_Pictographic}\uFE0F\u200D\s]+$/u, ''));
        if (!next || stop || cur.length >= 3 || len + next.w.length + 1 > 16) { groups.push(cur); cur = []; }
      });
      groups.forEach((g, i) => out.push({ words: g, t0: g[0].t0, t1: i < groups.length - 1 ? groups[i + 1][0].t0 : L.t0 + L.dur + .25, color: shout ? '#ff5c5c' : (HILITE[L.speaker] || '#ffd43b') }));
    });
    return out;
  }

  window.loadTimeline = function (tl) {
    TL = tl;
    world.innerHTML = '';
    ui.innerHTML = '';
    const G = tl.ground;
    world.innerHTML = (BACKGROUNDS[tl.background] || BACKGROUNDS.park)(G);
    chars = tl.chars.map(c => {
      const puffs = [0, 1, 2, 3, 4].map(() => svg('circle', { r: 20, fill: '#fff', stroke: '#111', 'stroke-width': 5, opacity: 0 }));
      const wrap = svg('g', {});
      const rig = Rig.create(c.kind);
      wrap.appendChild(rig.g);
      return { def: c, rig, wrap, puffs, state: {} };
    });
    items = (tl.items || []).map(it => { const g = svg('g', { opacity: 0 }); g.innerHTML = it.kind === 'banana' ? BANANA : ''; return { def: it, g }; });
    bubbles = tl.bubbles.map(b => {
      const el = document.createElement('div');
      el.className = 'bubble' + (b.style ? ' ' + b.style : '');
      const n = [...b.text].length;
      el.style.fontSize = (n <= 18 ? 68 : n <= 36 ? 60 : n <= 64 ? 54 : 46) + 'px';
      el.textContent = b.text;
      const tail = document.createElementNS(NS, 'svg');
      tail.setAttribute('class', 'tail'); tail.setAttribute('viewBox', '0 0 56 48');
      const col = b.style === 'shout' ? '#e03131' : '#111';
      tail.innerHTML = `<path d="M6,-2 L28,42 L50,-2" fill="#fff" stroke="${col}" stroke-width="7" stroke-linejoin="round"/><rect x="9" y="-8" width="38" height="8" fill="#fff"/>`;
      el.appendChild(tail);
      ui.appendChild(el);
      return { def: b, el, tail };
    });
    titleEl = null;
    if (tl.title) { titleEl = document.createElement('div'); titleEl.className = 'title'; titleEl.textContent = tl.title; ui.appendChild(titleEl); }
    chunks = tl.captions === 'bubbles' ? [] : makeChunks(tl);
    chunkOn = -1;
    karaEl = null;
    if (chunks.length) { karaEl = document.createElement('div'); karaEl.className = 'karaoke'; ui.appendChild(karaEl); }
    hookEl = null;
    if (tl.hook) { hookEl = document.createElement('div'); hookEl.className = 'hook'; hookEl.textContent = tl.hook.text; ui.appendChild(hookEl); }
    endEl = document.createElement('div'); endEl.className = 'endcard';
    endEl.innerHTML = `<div class="big"></div><div class="sub"></div>`;
    endEl.querySelector('.big').textContent = tl.endText || 'THE END';
    endEl.querySelector('.sub').textContent = tl.endSub || '';
    ui.appendChild(endEl);
  };

  function segAt(segs, t) { let i = 0; while (i < segs.length - 1 && t >= segs[i + 1].t0) i++; return i; }
  function localT(s, t) { return s.hold ? (s.holdAt || 0) : t - s.t0; }
  function segX(s, t) {
    if (s.x1 === undefined || s.x1 === s.x0) return s.x0;
    const k = clamp((t - s.t0) / (s.moveDur || 1), 0, 1);
    return s.x0 + (s.x1 - s.x0) * (s.moveEase === 'ease' ? ease(k) : k);
  }
  function poseFor(s, t) {
    const p = Rig.poseOf(s.action, localT(s, t));
    if (s.face) Object.assign(p, s.face);
    return p;
  }

  window.renderAt = function (t) {
    const S = TL.scale, G = TL.ground;
    // where everyone stands this frame, so they can look at each other
    chars.forEach(c => { c.i = segAt(c.def.segs, t); c.x = segX(c.def.segs[c.i], t); });
    const lookFor = (c, s) => {
      if (s.look !== undefined) return s.look;
      if (s.facing) return s.facing * .85;
      if (s.x1 !== undefined && s.x1 !== s.x0 && t - s.t0 < (s.moveDur || 0)) return Math.sign(s.x1 - s.x0);
      const other = chars.find(o => o !== c);
      return other ? clamp((other.x - c.x) / 150, -1, 1) * .85 : 0;
    };
    chars.forEach(c => {
      const segs = c.def.segs, i = c.i, s = segs[i];
      let p = poseFor(s, t);
      const sideFor = (c, s) => {
        if ((s.view || TL.view || 'side') === 'front') return 0;
        if (s.facing) return s.facing;
        if (s.x1 !== undefined && s.x1 !== s.x0 && t - s.t0 < (s.moveDur || 0)) return Math.sign(s.x1 - s.x0);
        const other = chars.find(o => o !== c && o.x > -60 && o.x < 1140);
        return other ? Math.sign(other.x - c.x) : 0;
      };
      p.look = lookFor(c, s); p.side = sideFor(c, s);
      if (i > 0) {
        const k = ease(clamp((t - s.t0) / (s.blend || .35), 0, 1));
        if (k < 1) { const q = poseFor(segs[i - 1], t); q.look = lookFor(c, segs[i - 1]); q.side = sideFor(c, segs[i - 1]); p = Rig.mix(q, p, k); }
      }
      // lip sync from the voice envelope
      let talk = 0;
      for (const L of TL.lines) {
        if (L.speaker !== c.def.id || t < L.t0) continue;
        const f = Math.floor((t - L.t0) * TL.fps);
        if (f < L.env.length) { talk = L.env[f]; break; }
      }
      p.talk = talk;
      let prop = null;
      for (const q of c.def.props || []) if (t >= q.t) prop = q.prop;
      c.rig.setProp(prop);
      c.rig.draw(p, t);
      const x = c.x;
      const flip = c.def.flip ? -1 : 1;
      c.wrap.setAttribute('transform', `translate(${(x - 400 * S * flip).toFixed(1)},${(G - 668 * S).toFixed(1)}) scale(${(S * flip).toFixed(3)},${S.toFixed(3)})`);
      c.state = { x, headTop: G + (158 - 668 + p.y + p.headY) * S };
      // dust puffs while running across the stage
      const moving = s.action.startsWith('run') && s.x1 !== undefined && t - s.t0 < (s.moveDur || 0) + .4;
      const dir = s.x1 > s.x0 ? 1 : -1;
      c.puffs.forEach((e, k) => {
        if (!moving) { e.setAttribute('opacity', 0); return; }
        const ph = ((t * 3 + k / 5) % 1);
        e.setAttribute('cx', (x - dir * (60 + ph * 220)).toFixed(1));
        e.setAttribute('cy', (G - 18 - ph * 40).toFixed(1));
        e.setAttribute('r', (14 + ph * 26).toFixed(1));
        e.setAttribute('opacity', ((1 - ph) * .9).toFixed(2));
      });
    });

    // ground items: the banana peel lies there, then shoots off when someone slips on it
    items.forEach(({ def: d, g }) => {
      if (t < d.t0) { g.setAttribute('opacity', 0); return; }
      const k = clamp((t - d.hit) / .7, 0, 1);
      const x = d.x + d.dir * 420 * k, y = G - 6 - 380 * Math.sin(k * Math.PI * .85);
      g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(d.dir * 540 * k).toFixed(1)}) scale(1.25)`);
      g.setAttribute('opacity', (t < d.hit ? 1 : 1 - k).toFixed(2));
    });

    if (karaEl) {
      // karaoke captions replace the speech bubbles
      const ci = chunks.findIndex(c => t >= c.t0 && t < c.t1);
      karaEl.style.display = ci < 0 ? 'none' : 'block';
      if (ci >= 0) {
        const c = chunks[ci];
        if (ci !== chunkOn) { karaEl.innerHTML = ''; c.words.forEach(w => { const s = document.createElement('span'); s.textContent = w.w; karaEl.appendChild(s); }); chunkOn = ci; }
        // the word being said lights up and stays lit, the rest of the chunk waits in white
        let cur = 0; c.words.forEach((w, i) => { if (t >= w.t0) cur = i; });
        [...karaEl.children].forEach((s, i) => { s.style.color = i === cur ? c.color : '#fff'; s.style.transform = i === cur ? 'scale(1.08)' : 'none'; });
        const k = clamp((t - c.t0) / .12, 0, 1);
        karaEl.style.transform = `translate(-50%,-50%) scale(${(.8 + .2 * backOut(k)).toFixed(3)})`;
      }
    }

    bubbles.forEach(b => {
      if (karaEl) { b.el.style.display = 'none'; return; }
      const d = b.def, on = t >= d.t0 && t < d.t1;
      b.el.style.display = on ? 'block' : 'none';
      if (!on) return;
      const c = chars.find(c => c.def.id === d.speaker);
      const st = c ? c.state : { x: 540, headTop: 900 };
      const off = st.x < 40 || st.x > 1040;
      const ax = clamp(st.x, 120, 960);
      const ay = off ? 820 : st.headTop - 40;
      const w = b.el.offsetWidth, h = b.el.offsetHeight;
      const left = clamp(ax - w / 2, 36, 1044 - w);
      const tx = clamp(ax - left, 56, w - 56);
      b.tail.style.left = tx + 'px';
      b.el.style.setProperty('--tx', tx + 'px');
      const k = clamp((t - d.t0) / .2, 0, 1), out = clamp((d.t1 - t) / .12, 0, 1);
      const sc = (k < 1 ? .4 + .6 * backOut(k) : 1) * (.85 + .15 * out);
      const shake = d.style === 'shout' ? 5 * Math.sin(t * 50) : 0;
      b.el.style.opacity = out.toFixed(2);
      b.el.style.transform = `translate(${(left + shake).toFixed(1)}px,${(ay - h - 44).toFixed(1)}px) scale(${sc.toFixed(3)})`;
    });

    // hook: big text for the first seconds (the title badge waits until it is gone)
    const hookOn = hookEl && t >= TL.hook.t0 && t < TL.hook.t1;
    if (hookEl) {
      hookEl.style.display = hookOn ? 'block' : 'none';
      if (hookOn) {
        const k = clamp((t - TL.hook.t0) / .3, 0, 1), out = clamp((TL.hook.t1 - t) / .2, 0, 1);
        hookEl.style.opacity = out.toFixed(2);
        hookEl.style.transform = `translateX(-50%) rotate(${(-2 + Math.sin(t * 9) * 1.2).toFixed(2)}deg) scale(${(k < 1 ? .75 + .25 * backOut(k) : 1 + .03 * Math.sin(t * 12)).toFixed(3)})`;
      }
    }
    if (titleEl) titleEl.style.display = hookOn ? 'none' : 'block';

    if (endEl) {
      const on = TL.endAt !== undefined && t >= TL.endAt;
      endEl.style.display = on ? 'flex' : 'none';
      if (on) {
        const k = clamp((t - TL.endAt) / .45, 0, 1);
        endEl.style.opacity = Math.min(1, k * 2).toFixed(2);
        endEl.querySelector('.big').style.transform = `rotate(-4deg) scale(${(.3 + .7 * backOut(k)).toFixed(3)})`;
      }
    }
    return true;
  };
})();
