/* Doodle Duo character rig: builds Plonk or Lily as an SVG group and poses them.
   Same drawing and pose system as rigs/2d/*.html, made reusable so several
   characters can share one stage. Exposes window.Rig. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const sin = Math.sin, abs = Math.abs, max = Math.max, min = Math.min, PI = Math.PI, TAU = PI * 2, D = PI / 180;
  const clamp = (v, a, b) => min(b, max(a, v));
  const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

  const DEF = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, headR: 0, headY: 0, faceX: 0, faceY: 0, lSh: 16, lEl: 6, rSh: 16, rEl: 6, lHip: 0, rHip: 0, lKnee: 0, rKnee: 0, lLift: 0, rLift: 0, eyeOpen: 1, happy: 0, closed: 0, pupX: 0, pupY: 0, smile: 1, mouthOpen: 0, mouthW: 1, blush: 0, zzz: 0, bang: 0, quest: 0, notes: 0, hearts: 0, stars: 0, tear: 0, tie: 0, shadow: 1, sweat: 0, dizzy: 0, flash: 0, smoke: 0, propBehind: 0, propL: 0, talk: 0, look: 0, side: 0, steam: 0 };
  const FACE_KEYS = ['eyeOpen', 'happy', 'closed', 'pupX', 'pupY', 'smile', 'mouthOpen', 'mouthW', 'blush', 'tear', 'sweat', 'bang', 'quest', 'faceX', 'faceY', 'hearts', 'zzz'];
  const ARM_KEYS = ['lSh', 'lEl', 'rSh', 'rEl', 'propBehind', 'propL'];

  const sitBase = t => ({ y: 122, lHip: 60 + 3 * sin(t * 3), rHip: 60 - 3 * sin(t * 3), lKnee: 25, rKnee: 25, lSh: 38, lEl: -18, rSh: 38, rEl: -18, shadow: 1.5 });
  // both arms straight out in front, squinting down the sights, a tiny nervous wobble
  const aim = t => ({ rSh: 104, rEl: -4, lSh: 98, lEl: -12, headR: -4, eyeOpen: .55, pupX: 4, smile: .15, mouthW: .55, x: .8 * sin(t * 21), sy: 1 + .006 * sin(t * 2), rot: -1 + .5 * sin(t * 1.7) });
  const kneel = t => ({ y: 60, lHip: 70 + sin(t * 2), lKnee: -70, rHip: 4, rKnee: 85, shadow: 1.3, lSh: 20, rSh: 20, sy: 1 + .008 * sin(t * 2.2), headR: 2 * sin(t * 1.1) });

  const A = {
    // the original 18
    idle: t => ({ sy: 1 + .012 * sin(t * 2.2), sx: 1 - .006 * sin(t * 2.2), headR: 2.5 * sin(t * .9), lSh: 16 + 2 * sin(t * 2.2), rSh: 16 + 2 * sin(t * 2.2), tie: 2 * sin(t * 1.4) }),
    hips: t => ({ lSh: 52, lEl: -98, rSh: 52, rEl: -98, headR: 3 * sin(t * 1.2), sy: 1 + .012 * sin(t * 2.2), mouthOpen: .35, rot: 2 * sin(t * 1.2) }),
    wave: t => ({ lSh: 122, lEl: 34 + 26 * sin(t * 9), headR: -5 + 2 * sin(t * 2), rot: -2, mouthOpen: .5, blush: .6, rSh: 20, sy: 1 + .01 * sin(t * 4), tie: -3 }),
    walk: t => { const p = t * TAU * 1.7, s = sin(p); return { lLift: .5 * max(0, s), rLift: .5 * max(0, -s), y: -6 * abs(s), rot: 3 * s, x: 5 * s, lSh: 16 - 14 * s, lEl: 16 + 18 * max(0, -s), rSh: 16 + 14 * s, rEl: 16 + 18 * max(0, s), headR: -2 * s, tie: 6 * s }; },
    run: t => { const p = t * TAU * 3, s = sin(p); return { lLift: .85 * max(0, s), rLift: .85 * max(0, -s), y: -14 * abs(s) - 4, rot: 4 * s, x: 8 * s, lSh: 40 - 25 * s, lEl: 80, rSh: 40 + 25 * s, rEl: 80, mouthOpen: .5, headR: -3 * s, tie: 12 * s }; },
    jump: t => { const u = (t % 1.3) / 1.3; const c = u < .25 ? sin(u / .25 * PI / 2) : u > .75 ? sin((1 - u) / .25 * PI / 2) * .9 : 0; const air = u >= .25 && u <= .75; const h = air ? sin((u - .25) / .5 * PI) : 0; const up = min(1, h * 2); return { y: -110 * h, sy: 1 - .14 * c + (air ? .05 * up : 0), sx: 1 + .08 * c - (air ? .03 * up : 0), lSh: 20 - 10 * c + 110 * up, rSh: 20 - 10 * c + 110 * up, lEl: 8 + 10 * c, rEl: 8 + 10 * c, lLift: .3 * c + .6 * up, rLift: .3 * c + .6 * up, happy: air ? 1 : 0, mouthOpen: .25 + .6 * up, blush: .5, stars: up, tie: -8 * h }; },
    dance: t => { const p = t * TAU * 1.1, s = sin(p); return { x: 26 * s, rot: 7 * s, y: -10 * abs(sin(p * 2)), lSh: 85 + 45 * s, lEl: 40 + 30 * sin(p * 2), rSh: 85 - 45 * s, rEl: 40 + 30 * sin(p * 2 + PI), lHip: 14 * max(0, s), lLift: .4 * max(0, s), rHip: 14 * max(0, -s), rLift: .4 * max(0, -s), headR: -8 * s, happy: 1, mouthOpen: .6, notes: 1, blush: .5, tie: -10 * s }; },
    sit: t => Object.assign(sitBase(t), { headR: 3 * sin(t * 1.2), sy: 1 + .01 * sin(t * 2) }),
    sleep: t => Object.assign(sitBase(t * .2), { headR: 14 + 1.5 * sin(t * 1.3), headY: 5, closed: 1, smile: .4, zzz: 1, sy: 1 + .02 * sin(t * 1.3), sx: 1 - .01 * sin(t * 1.3) }),
    stretch: t => { const k = ease(clamp(t / .6, 0, 1)); return { lSh: 16 + 118 * k + 4 * sin(t * 5), rSh: 16 + 118 * k - 4 * sin(t * 5), sy: 1 + .05 * k, sx: 1 - .025 * k, closed: t < 1.4 ? 1 : 0, happy: t >= 1.4 ? 1 : 0, mouthOpen: t < 1.4 ? .85 * k : .4, mouthW: t < 1.4 ? .55 : 1, smile: t < 1.4 ? .2 : 1, headR: -6 * k }; },
    talk: t => ({ lSh: 55 + 12 * sin(t * 3), lEl: 70 + 20 * sin(t * 4), rSh: 55 - 12 * sin(t * 3), rEl: 70 + 20 * sin(t * 4 + 1), headR: 3 * sin(t * 2.5), faceY: 2 * sin(t * 5) }),
    cheer: t => { const hp = abs(sin(t * TAU * .75)); return { y: -45 * hp, lSh: 132 + 10 * sin(t * 12), rSh: 132 - 10 * sin(t * 12), lEl: 10, rEl: 10, happy: 1, mouthOpen: .85, blush: .8, lLift: .35 * hp, rLift: .35 * hp, stars: 1, sy: 1 + .03 * hp, tie: -6 * hp }; },
    love: t => ({ lSh: 22, lEl: -118, rSh: 22, rEl: -118, happy: 1, blush: 1, hearts: 1, headR: 6 * sin(t * 2), rot: 3 * sin(t * 2), sy: 1 + .02 * sin(t * 4) }),
    sad: t => ({ headY: 8, faceY: 10, lSh: 6, rSh: 6, lEl: 0, rEl: 0, smile: -1, eyeOpen: .75, pupY: 4, tear: 1, sy: .97, x: 2 * sin(t * 1.5) }),
    surprised: t => ({ y: -28 * sin(min(1, t / .4) * PI), x: t < .6 ? 1.5 * sin(t * 40) : 0, eyeOpen: 1.4, mouthOpen: 1, mouthW: .42, smile: 0, lSh: 75, rSh: 75, lEl: 30, rEl: 30, bang: 1, rot: -3, sy: 1.03 }),
    think: t => ({ rSh: 25, rEl: -176, headR: 7 + 1.5 * sin(t * 1.5), pupX: -5, pupY: -6, faceX: -4, faceY: -4, smile: .25, mouthW: .6, quest: 1, lSh: 50, lEl: -95 }),
    yes: t => ({ faceY: 11 * sin(t * 7), headY: 2 + 4 * sin(t * 7), mouthOpen: .3, blush: .4 }),
    no: t => ({ faceX: 20 * sin(t * 6), smile: -.3, mouthW: .7, eyeOpen: .9, lSh: 28, rSh: 28 }),
    // story actions
    kneel,
    propose: t => Object.assign(kneel(t), { rSh: 82, rEl: -8 + 2 * sin(t * 3), lSh: 22, lEl: 8, blush: .7, hearts: .8, headR: -4 }),
    offer: t => ({ rSh: 82, rEl: -8 + 2 * sin(t * 3), lSh: 16, headR: -3, blush: .4, sy: 1 + .01 * sin(t * 2.2) }),
    freeze: () => ({ eyeOpen: 1.35, smile: 0, mouthW: .35, sweat: 1 }),
    fold: t => ({ lSh: 20, lEl: -125, rSh: 20, rEl: -125, smile: -.35, mouthW: .7, eyeOpen: .6, headR: 6 + 2 * sin(t * 1.2), rot: -2, sy: 1 + .01 * sin(t * 2) }),
    eyeroll: t => ({ lSh: 20, lEl: -125, rSh: 20, rEl: -125, smile: -.35, mouthW: .7, eyeOpen: .8, pupY: -7, pupX: 5 * sin(t * 4), headR: 8, rot: -2 }),
    angry: t => ({ lSh: 52, lEl: -98, rSh: 52, rEl: -98, smile: -.8, mouthW: .6, eyeOpen: .75, blush: 1, x: 2.5 * sin(t * 32), headR: -4, rot: -3, steam: 1, y: -10 * max(0, sin(t * 9)) * (t % 1.4 < .45 ? 1 : 0) }),
    nervous: t => ({ lSh: 136, lEl: 35 + 10 * sin(t * 14), rSh: 14, rEl: 8, smile: .35, mouthW: .7, sweat: 1, headR: -6 + 2 * sin(t * 2), pupX: -4, x: 2 * sin(t * 2.5) }),
    sneak: t => ({ lSh: 136, lEl: 35 + 10 * sin(t * 14), rSh: 4, rEl: 6, propBehind: 1, smile: .35, mouthW: .7, sweat: 1, headR: -5 + 2 * sin(t * 2) }),
    clutch: t => ({ lSh: 22, lEl: -118, rSh: 22, rEl: -118, smile: .3, mouthW: .7, eyeOpen: 1.1, sweat: .6, headR: -3, sy: 1 + .01 * sin(t * 2) }),
    laugh: t => ({ happy: 1, mouthOpen: .6 + .3 * abs(sin(t * 14)), y: -4 * abs(sin(t * 14)), lSh: 30, lEl: -110, rSh: 30, rEl: -110, headR: 6 * sin(t * 7), blush: .6, rot: 2 * sin(t * 7) }),
    sigh: t => ({ closed: 1, smile: -.2, mouthW: .6, headY: 5, lSh: 8, rSh: 8, sy: 1 - .02 * sin(min(1, t) * PI) }),
    shout: t => ({ lSh: 120, lEl: 20, rSh: 120, rEl: 20, mouthOpen: .9, eyeOpen: 1.25, headR: -4, y: -6 * abs(sin(t * 8)) }),
    shy: t => ({ lSh: 22, lEl: -118, rSh: 22, rEl: -118, happy: 1, blush: 1, headR: -8 + 2 * sin(t * 2), rot: -2 * sin(t * 2), x: 3 * sin(t * 2) }),
    aim,
    // bang: arms kick up, muzzle flash, a puff of smoke from the barrel
    shoot: t => { const k = Math.exp(-t * 9); return Object.assign(aim(t), { rSh: 104 + 34 * k, lSh: 98 + 30 * k, rEl: -4 - 10 * k, x: -10 * k, rot: -4 * k, flash: t < .09 ? 1 : 0, smoke: t > .08 && t < 1.2 ? min(1, (1.2 - t) / .4) : 0, eyeOpen: .5 + .8 * k, mouthOpen: .3 * k }); },
    // physical comedy
    // slips (banana peel): feet fly up, arms flail, lands on the bottom, sits there seeing stars
    slip: t => {
      const k1 = ease(clamp(t / .2, 0, 1)), k2 = ease(clamp((t - .2) / .28, 0, 1)), air = 1 - k2;
      const land = t > .48 ? Math.exp(-(t - .48) * 9) : 0, daze = clamp((t - .5) / .3, 0, 1);
      return {
        y: -60 * k1 * air + 150 * k2, rot: -12 * k1 * air,
        lHip: 85 * k1 * air + 88 * k2, rHip: 100 * k1 * air + 80 * k2, lKnee: -1, rKnee: -1 - 6 * k2, lLift: .3 * k1 * air, rLift: .45 * k1 * air,
        lSh: (150 + 25 * sin(t * 40)) * air + 38 * k2, rSh: (135 - 25 * sin(t * 40)) * air + 38 * k2, lEl: 30 * air - 18 * k2, rEl: 30 * air - 18 * k2,
        sy: 1 - .12 * land, sx: 1 + .08 * land, shadow: 1 + .5 * k2,
        eyeOpen: 1.4 * air + k2, mouthOpen: .9 * air, mouthW: .5 + .2 * k2, smile: -.2 * k2, sweat: .6 * air,
        dizzy: daze, pupX: 5 * sin(t * 7) * daze, pupY: 4 * Math.cos(t * 7) * daze, headR: 6 * sin(t * 2.2) * daze
      };
    },
    // sitting on the ground after a fall, stars going round, eyes rolling
    // (legs straight out in front, bottom on the ground)
    dazed: t => ({ y: 150, lHip: 88, rHip: 80, lKnee: -1, rKnee: -7, lSh: 38, lEl: -18, rSh: 38, rEl: -18, shadow: 1.5, dizzy: 1, pupX: 5 * sin(t * 7), pupY: 4 * Math.cos(t * 7), headR: 6 * sin(t * 2.2), smile: -.2, mouthW: .7, sy: 1 + .01 * sin(t * 2) }),
    // trips: lurches forward, arms windmilling, catches themselves
    trip: t => {
      const lean = sin(min(1, t / .7) * PI), w = sin(t * 18);
      return { rot: 22 * lean, x: 30 * lean, y: -8 * abs(w) * lean, lSh: 110 + 40 * sin(t * 25), rSh: 100 - 40 * sin(t * 25), lEl: 20, rEl: 20, lLift: .6 * max(0, w) * lean, rLift: .6 * max(0, -w) * lean, eyeOpen: 1.35, mouthOpen: .7 * lean, mouthW: .5, sweat: 1 };
    },
    // bumps into something: lunges forward, bounces back, head squashed, sees stars
    bump: t => {
      const hit = t < .15 ? t / .15 : 0, back = t >= .15 ? Math.exp(-(t - .15) * 4) : 0, dz = t > .15 ? 1 : 0;
      return { x: 30 * hit - 80 * back, rot: -22 * back, sx: 1 - .15 * back, sy: 1 + .06 * back, headR: -14 * back, eyeOpen: 1.3, mouthOpen: .6 * back, mouthW: .45, dizzy: dz, bang: t > .15 && t < .7 ? 1 : 0, pupX: 5 * sin(t * 8) * dz, pupY: 4 * Math.cos(t * 8) * dz, lSh: 40, rSh: 40 };
    }
  };

  // ".m" variants: the same action mirrored left-to-right (e.g. offer to the left).
  const SWAP = [['lSh', 'rSh'], ['lEl', 'rEl'], ['lHip', 'rHip'], ['lKnee', 'rKnee'], ['lLift', 'rLift']];
  const NEG = ['x', 'rot', 'headR', 'faceX', 'pupX'];
  function mirror(p) {
    const o = Object.assign({}, p);
    SWAP.forEach(([a, b]) => { o[a] = p[b]; o[b] = p[a]; });
    NEG.forEach(k => { o[k] = -p[k]; });
    o.propL = 1 - p.propL;
    return o;
  }

  function base(name, t) {
    let m = false;
    if (name.endsWith('.m')) { m = true; name = name.slice(0, -2); }
    const f = A[name] || A.idle;
    const p = Object.assign({}, DEF, f(max(0, t)));
    return m ? mirror(p) : p;
  }
  // "walk+sneak": body and legs from the first action, arms and face from the second
  function poseOf(name, t) {
    const parts = name.split('+');
    const p = base(parts[0], t);
    for (let i = 1; i < parts.length; i++) {
      const u = base(parts[i], t);
      ARM_KEYS.concat(FACE_KEYS).forEach(k => { p[k] = u[k]; });
    }
    return p;
  }
  function mix(a, b, k) { const o = {}; for (const key in DEF) o[key] = a[key] + (b[key] - a[key]) * k; return o; }

  const TIE = 'M-9,0 L9,0 L7,14 L17,92 L0,116 L-17,92 L-7,14 Z';
  const BOW = 'M0,10 L-30,-6 L-30,26 Z M0,10 L30,-6 L30,26 Z';
  const ROSE = '<g class="rose" transform="scale(1.15)"><path d="M0,40 L0,-40" stroke="#2f9e44" stroke-width="5"/>' +
    '<path d="M0,8 C12,0 22,2 26,-6 C14,-10 4,-4 0,8 Z" fill="#69db7c" stroke-width="3"/>' +
    '<path d="M0,22 C-12,14 -22,16 -26,8 C-14,4 -4,10 0,22 Z" fill="#69db7c" stroke-width="3"/>' +
    '<path d="M-17,-46 C-22,-66 -6,-74 0,-63 C6,-74 22,-66 17,-46 C13,-33 -13,-33 -17,-46 Z" fill="#e03131" stroke-width="4"/>' +
    '<path d="M-7,-52 C-3,-59 6,-57 4,-48" stroke-width="3"/></g>';
  // pistol drawn pointing right with the grip at the hand; it turns with the forearm (see draw)
  const PISTOL = '<g class="pistolRot"><g stroke-width="5" fill="#495057">' +
    '<path d="M-12,-30 H58 V-12 H-12 Z"/><path d="M-8,-12 H10 L4,26 H-14 Z"/><path d="M10,-12 Q18,4 4,6" fill="none"/>' +
    '<path d="M-4,-25 H50" stroke="#adb5bd" stroke-width="3" fill="none"/></g>' +
    '<path class="flash" d="M62,-21 L84,-38 L80,-25 L106,-21 L80,-16 L84,-3 Z" fill="#ffd43b" stroke="#f08c00" stroke-width="4" opacity="0"/>' +
    '<g class="smoke" opacity="0" stroke="#adb5bd" stroke-width="3" fill="#f1f3f5"><circle cx="70" cy="-34" r="8"/><circle cx="80" cy="-50" r="11"/><circle cx="74" cy="-70" r="7"/></g></g>';
  const PROPS = { rose: ROSE, pistol: PISTOL };

  function template(kind, id) {
    const plonk = kind !== 'lily';
    const clip = 'clip' + id;
    const tie = plonk
      ? `<g class="tie" stroke-width="5"><g clip-path="url(#${clip})" stroke="none"><rect x="-20" y="-2" width="40" height="122" fill="#8cc4f5"/><g stroke="#2f6fd0" stroke-width="9" stroke-linecap="butt"><path d="M-24,22 L24,6"/><path d="M-24,50 L24,34"/><path d="M-24,78 L24,62"/><path d="M-24,106 L24,90"/></g><g stroke="#fff" stroke-width="4" stroke-linecap="butt"><path d="M-24,36 L24,20"/><path d="M-24,64 L24,48"/><path d="M-24,92 L24,76"/></g></g><path d="${TIE} M-7,14 L7,14"/></g>`
      : `<g class="tie" stroke-width="5"><g clip-path="url(#${clip})" stroke="none"><rect x="-32" y="-8" width="64" height="36" fill="#8cc4f5"/><g stroke="#2f6fd0" stroke-width="7" stroke-linecap="butt"><path d="M-34,6 L-4,-14"/><path d="M-34,26 L2,2"/><path d="M-2,22 L34,-2"/><path d="M8,34 L34,16"/></g></g><path d="${BOW}"/><circle cx="0" cy="10" r="7" fill="#8cc4f5"/></g>`;
    const body = plonk
      ? 'M370,338 Q400,326 430,338 Q440,420 438,482 Q436,506 400,506 Q364,506 362,482 Q360,420 370,338 Z'
      : 'M374,338 Q400,327 426,338 Q438,420 466,498 Q400,518 334,498 Q362,420 374,338 Z';
    // side view (profile facing right)
    const bodyS = plonk
      ? 'M386,338 Q406,328 424,340 Q434,420 432,482 Q430,506 408,506 Q384,506 380,482 Q376,420 386,338 Z'
      : 'M386,338 Q406,328 424,340 Q444,420 474,498 Q412,514 350,498 Q376,420 386,338 Z';
    const tieS = plonk
      ? '<g class="sv" stroke-width="5"><path d="M421,344 L431,344 L444,440 L436,456 L427,443 Z" fill="#8cc4f5"/><path d="M425,370 L436,364 M427,394 L440,388 M429,418 L442,412" stroke="#2f6fd0" stroke-width="5"/></g>'
      : '<g class="sv" stroke-width="5"><path d="M424,352 L444,338 L446,366 Z" fill="#8cc4f5"/><path d="M432,350 L442,344" stroke="#2f6fd0" stroke-width="4"/><circle cx="424" cy="352" r="7" fill="#8cc4f5"/></g>';
    const hairBack = plonk ? '<path class="hair" d="M392,162 C386,140 408,134 416,146 C420,154 412,160 406,156"/>' : '<path class="fv" d="M474,196 C548,178 566,270 524,330 C520,296 506,266 486,250 Z" fill="#fff"/><path class="sv" d="M322,200 C252,186 236,276 280,332 C282,298 296,268 318,252 Z" fill="#fff"/>';
    const hairFront = plonk ? '' : `<g clip-path="url(#hc${id})"><path class="hair fv" d="M309,236 C352,222 398,196 424,162 C440,196 468,216 491,232"/><path class="sv" d="M330,196 C362,170 410,158 448,168 C462,186 470,206 476,232 C484,214 488,200 490,224"/></g><circle class="fv" cx="477" cy="200" r="9" fill="#8cc4f5" stroke-width="5"/><circle class="sv" cx="324" cy="204" r="9" fill="#8cc4f5" stroke-width="5"/>`;
    const lash = d => plonk ? '' : `<path d="M${-8 * d},-9 L${-15 * d},-15 M${-3 * d},-13 L${-7 * d},-21" stroke-width="4"/>`;
    const eye = (c, d) => `<g class="${c}">${lash(d)}<ellipse class="ball" cx="0" cy="0" rx="7" ry="11" fill="#111" stroke="none"/><path class="arcUp" d="M-13,5 Q0,-14 13,5"/><path class="arcDn" d="M-12,0 Q0,10 12,0"/></g>`;
    const arm = c => `<g class="${c}"><path d="M0,0 L0,62"/><g class="fore"><path d="M0,0 L0,58"/></g></g>`;
    const leg = (c, f) => `<g class="${c}"><path d="M0,0 L0,78"/><g class="shin"><path d="M0,0 L0,78 L${f},78"/></g></g>`;
    return `<defs><clipPath id="${clip}"><path d="${plonk ? TIE : BOW}"/></clipPath><clipPath id="hc${id}"><circle cx="400" cy="250" r="94"/></clipPath></defs>
<ellipse class="shadow" cx="400" cy="668" rx="110" ry="11" fill="#000" opacity=".09"/>
<g class="rig" stroke="#111" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" fill="none">
<g class="propB"></g>
${leg('legL', -22)}${leg('legR', 22)}
<g class="body"><path class="fv" d="${body}" fill="#fff"/><path class="sv" d="${bodyS}" fill="#fff"/><g class="fv">${tie}</g>${tieS}</g>
<g class="head">${hairBack}<circle cx="400" cy="250" r="92" fill="#fff"/>${hairFront}
<path class="sweat" d="M0,-14 C-10,2 -9,13 0,13 C9,13 10,2 0,-14 Z" fill="#8fd4ff" stroke-width="4"/>
<g clip-path="url(#hc${id})"><g class="face" stroke-width="6">
<ellipse class="blushL" cx="338" cy="278" rx="16" ry="9" fill="#ffb3bd" stroke="none"/>
<ellipse class="blushR" cx="462" cy="278" rx="16" ry="9" fill="#ffb3bd" stroke="none"/>
${eye('eyeL', 1)}${eye('eyeR', -1)}
<path class="tear" d="M0,-12 C-9,2 -8,12 0,12 C8,12 9,2 0,-12 Z" fill="#8fd4ff" stroke-width="4"/>
<path class="mouth" d=""/></g></g></g>
${arm('armL')}${arm('armR')}
<g class="propF"></g>
</g>
<g class="fx" stroke="#23406e" stroke-linejoin="round" stroke-linecap="round"></g>`;
  }

  const HEART = 'M0,10 C-22,-8 -12,-24 0,-12 C12,-24 22,-8 0,10 Z';
  const STAR = 'M0,-16 L4,-4 L16,0 L4,4 L0,16 L-4,4 L-16,0 L-4,-4 Z';
  const NOTE = 'M-8,12 a8,6 0 1,0 16,0 a8,6 0 1,0 -16,0 M8,12 L8,-18 L22,-12';
  const ZED = 'M-9,-9 H9 L-9,9 H9';
  const STARPOS = [[190, 170], [610, 150], [150, 330], [650, 320], [240, 90], [560, 70]];
  const tr = (e, x, y, s = 1, r = 0, o = 1) => { e.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${s.toFixed(3)})`); e.setAttribute('opacity', clamp(o, 0, 1).toFixed(3)); };

  let UID = 0;
  function create(kind) {
    const id = ++UID;
    const g = document.createElementNS(NS, 'g');
    g.innerHTML = template(kind, id);
    const q = s => g.querySelector('.' + s);
    const el = {}; ['hair', 'rig', 'legL', 'legR', 'head', 'face', 'eyeL', 'eyeR', 'mouth', 'armL', 'armR', 'tie', 'shadow', 'tear', 'sweat', 'blushL', 'blushR', 'propF', 'propB', 'fx'].forEach(k => { el[k] = q(k); });
    const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); el.fx.appendChild(e); return e; };
    const P = {
      z: [0, 1, 2].map(() => mk('path', { d: ZED, fill: 'none', 'stroke-width': 6 })),
      note: [0, 1, 2, 3].map(i => mk('path', { d: NOTE, fill: 'none', 'stroke-width': 6, stroke: i % 2 ? '#e8702a' : '#23406e' })),
      heart: [0, 1, 2, 3, 4].map(() => mk('path', { d: HEART, fill: '#ff6b8a', 'stroke-width': 5 })),
      star: [0, 1, 2, 3, 4, 5].map(() => mk('path', { d: STAR, fill: '#ffd34d', 'stroke-width': 4 })),
      dizzy: [0, 1, 2].map(() => mk('path', { d: STAR, fill: '#ffd34d', 'stroke-width': 4 })),
      bang: mk('g', {}),
      quest: mk('text', { x: 0, y: 0, 'font-size': 110, 'font-weight': 900, 'font-family': 'system-ui,sans-serif', fill: '#23406e', stroke: 'none', 'text-anchor': 'middle' })
    };
    P.quest.textContent = '?';
    P.steam = [0, 1, 2, 3].map(() => mk('path', { d: 'M-14,6 q-10,-14 6,-18 q6,-14 20,-4 q14,2 8,16 q-2,10 -14,8 q-10,8 -20,-2 z', fill: '#fff', stroke: '#111', 'stroke-width': 4 }));
    P.vein = mk('path', { d: 'M-6,-20 Q-4,-6 -20,-6 M6,-20 Q4,-6 20,-6 M-6,20 Q-4,6 -20,6 M6,20 Q4,6 20,6', fill: 'none', stroke: '#e03131', 'stroke-width': 6 });
    P.bang.innerHTML = '<path d="M-11,-70 L11,-70 L6,-8 L-6,-8 Z" fill="#ff5a4a" stroke-width="6"/><circle cx="0" cy="18" r="11" fill="#ff5a4a" stroke-width="6"/>';

    // 0 = front view, 1 = side view facing right, -1 = side view facing left (mirrored)
    let view = null;
    const fvs = g.querySelectorAll('.fv'), svs = g.querySelectorAll('.sv');
    function setView(v) {
      if (v === view) return;
      view = v;
      const side = v !== 0;
      fvs.forEach(e => { e.style.display = side ? 'none' : ''; });
      svs.forEach(e => { e.style.display = side ? '' : 'none'; });
      el.eyeR.style.display = side ? 'none' : '';
      el.blushL.style.display = side ? 'none' : '';
      el.blushR.setAttribute('cx', side ? 446 : 462);
      el.legL.querySelector('.shin path').setAttribute('d', `M0,0 L0,78 L${side ? 22 : -22},78`);
      // the far arm goes behind the body in profile
      el.rig.insertBefore(el.armL, side ? el.legL : el.armR);
    }
    setView(0);
    let prop = null;
    function setProp(name) {
      if (name === prop) return;
      prop = name;
      el.propF.innerHTML = el.propB.innerHTML = name && PROPS[name] ? PROPS[name] : '';
    }
    const leg = (g, hx, dir, hip, knee, lift) => { g.setAttribute('transform', `translate(${hx},502) rotate(${(dir * (hip + lift * 70)).toFixed(2)})`); g.querySelector('.shin').setAttribute('transform', `translate(0,78) rotate(${(dir * (knee - lift * 140)).toFixed(2)})`); };
    const arm = (g, sx, dir, sh, elb) => { g.setAttribute('transform', `translate(${sx},364) rotate(${(dir * sh).toFixed(2)})`); g.querySelector('.fore').setAttribute('transform', `translate(0,62) rotate(${(dir * elb).toFixed(2)})`); };
    const legSide = (g, hx, hip, knee, lift) => {
      const stat = max(0, hip), fwd = stat + lift * 70;
      const bend = lift * 140 + (knee < 0 ? -knee : knee > 40 ? knee : stat);
      g.setAttribute('transform', `translate(${hx},502) rotate(${(-fwd).toFixed(2)})`);
      g.querySelector('.shin').setAttribute('transform', `translate(0,78) rotate(${bend.toFixed(2)})`);
    };
    const hand = (sx, dir, sh, elb) => { const a1 = dir * sh * D, a2 = a1 + dir * elb * D; return [sx - 62 * sin(a1) - 58 * sin(a2), 364 + 62 * Math.cos(a1) + 58 * Math.cos(a2)]; };
    function eye(g, cx, p, blink, sxf = 1) {
      const open = p.eyeOpen * blink, closed = p.closed > .5, happy = !closed && p.happy > .5;
      g.setAttribute('transform', `translate(${(cx + p.pupX).toFixed(1)},${(236 + p.pupY).toFixed(1)}) scale(${sxf.toFixed(3)},1)`);
      const ball = g.querySelector('.ball');
      ball.style.display = closed || happy ? 'none' : '';
      g.querySelector('.arcUp').style.display = happy ? '' : 'none';
      g.querySelector('.arcDn').style.display = closed ? '' : 'none';
      ball.setAttribute('ry', max(1.5, 11 * open).toFixed(1));
      ball.setAttribute('rx', (7 * min(1.2, max(1, open))).toFixed(1));
    }
    function draw(p, now) {
      const V = abs(p.side) > .5 ? (p.side > 0 ? 1 : -1) : 0;
      setView(V);
      const mir = V < 0 ? 'translate(800,0) scale(-1,1) ' : '';
      el.rig.setAttribute('transform', `${mir}translate(${(V < 0 ? -p.x : p.x).toFixed(2)},${p.y.toFixed(2)}) translate(400,662) rotate(${p.rot.toFixed(2)}) scale(${p.sx.toFixed(4)},${p.sy.toFixed(4)}) translate(-400,-662)`);
      if (V) {
        legSide(el.legL, 396, p.lHip, p.lKnee, p.lLift); legSide(el.legR, 414, p.rHip, p.rKnee, p.rLift);
        arm(el.armL, 404, -1, p.lSh - 14, p.lEl); arm(el.armR, 404, -1, p.rSh - 14, p.rEl);
      } else {
        leg(el.legL, 386, 1, p.lHip, p.lKnee, p.lLift); leg(el.legR, 414, -1, p.rHip, p.rKnee, p.rLift);
        arm(el.armL, 368, 1, p.lSh, p.lEl); arm(el.armR, 432, -1, p.rSh, p.rEl);
      }
      // look: -1 = turned to screen left, +1 = turned to screen right (a 3/4 head turn, front view only)
      const L = V ? 0 : clamp(p.look, -1, 1), aL = abs(L);
      const tx = (400 + 10 * L).toFixed(1);
      el.tie.setAttribute('transform', kind === 'lily' ? `translate(${tx},348) rotate(${(p.tie * .4).toFixed(2)})` : `translate(${tx},346) rotate(${p.tie.toFixed(2)})`);
      if (el.hair) el.hair.setAttribute('transform', `translate(${(kind === 'lily' ? 16 : -6) * L},0)`);
      el.head.setAttribute('transform', `translate(0,${p.headY.toFixed(2)}) rotate(${p.headR.toFixed(2)} 400 342)`);
      el.face.setAttribute('transform', `translate(${(p.faceX + 30 * L).toFixed(2)},${p.faceY.toFixed(2)})`);
      const bl = (now % 3.6) < .13 ? .12 : 1;
      if (V) eye(el.eyeL, 440, p, bl);
      else { eye(el.eyeL, 368 + 7 * aL, p, bl, L > 0 ? 1 - .3 * L : 1); eye(el.eyeR, 432 - 7 * aL, p, bl, L < 0 ? 1 + .3 * L : 1); }
      const M = V ? 460 : 400 + 6 * L, w = V ? 19 * p.mouthW : 36 * p.mouthW * (1 - .15 * aL), dk = V ? .6 : 1, y = 282, s = p.smile, o = max(p.mouthOpen, p.talk);
      const a = (M - w).toFixed(1), b = (M + w).toFixed(1), m = M.toFixed(1);
      if (o < .08) { el.mouth.setAttribute('d', `M${a},${y} Q${m},${(y + 38 * s * dk).toFixed(1)} ${b},${y}`); el.mouth.setAttribute('fill', 'none'); }
      else { el.mouth.setAttribute('d', `M${a},${y} Q${m},${(y + (6 * s - 10 * o * (1 - abs(s))) * dk).toFixed(1)} ${b},${y} Q${m},${(y + (36 * s + 44 * o) * dk).toFixed(1)} ${a},${y} Z`); el.mouth.setAttribute('fill', '#fff'); }
      el.blushL.setAttribute('opacity', (p.blush * (L > 0 ? 1 - .7 * L : 1)).toFixed(2)); el.blushR.setAttribute('opacity', (p.blush * (L < 0 ? 1 + .7 * L : 1)).toFixed(2));
      const tearX = V ? 436 : 352, sweatX = V ? 508 : 318;
      const tq = (now * .7) % 1; el.tear.setAttribute('transform', `translate(${(tearX + p.pupX).toFixed(1)},${(262 + tq * 44).toFixed(1)}) scale(${(.6 + tq * .5).toFixed(2)})`); el.tear.setAttribute('opacity', (p.tear * (1 - tq * tq)).toFixed(2));
      const sq = (now * .9) % 1; el.sweat.setAttribute('transform', `translate(${sweatX},${(182 + sq * 34).toFixed(1)}) scale(${(.8 + sq * .3).toFixed(2)})`); el.sweat.setAttribute('opacity', (p.sweat * (1 - sq * sq)).toFixed(2));
      if (prop) {
        const left = p.propL > .5;
        const [hx, hy] = V ? (left ? hand(404, -1, p.lSh - 14, p.lEl) : hand(404, -1, p.rSh - 14, p.rEl))
          : (left ? hand(368, 1, p.lSh, p.lEl) : hand(432, -1, p.rSh, p.rEl));
        const tf = `translate(${hx.toFixed(1)},${hy.toFixed(1)})`;
        if (prop === 'pistol') {
          // point along the forearm
          const phi = V ? -(left ? p.lSh - 14 + p.lEl : p.rSh - 14 + p.rEl) : (left ? p.lSh + p.lEl : -(p.rSh + p.rEl));
          for (const host of [el.propF, el.propB]) {
            const r = host.querySelector('.pistolRot');
            if (!r) continue;
            r.setAttribute('transform', `rotate(${(phi + 90).toFixed(1)})`);
            r.querySelector('.flash').setAttribute('opacity', p.flash.toFixed(2));
            const sm = r.querySelector('.smoke');
            sm.setAttribute('opacity', p.smoke.toFixed(2));
            sm.setAttribute('transform', `translate(${(6 * (1 - p.smoke)).toFixed(1)},${(-14 * (1 - p.smoke)).toFixed(1)})`);
          }
        }
        const behind = p.propBehind > .5 || (V && left);
        el.propF.setAttribute('transform', tf); el.propB.setAttribute('transform', tf);
        el.propF.style.display = behind ? 'none' : ''; el.propB.style.display = behind ? '' : 'none';
      }
      const lift = clamp(-p.y / 420, 0, .7); el.shadow.setAttribute('cx', (400 + p.x).toFixed(1)); el.shadow.setAttribute('rx', (110 * p.shadow * (1 - lift)).toFixed(1));
      const ox = p.x, oy = p.y;
      P.z.forEach((e, i) => { const q = (now * .45 + i / 3) % 1; tr(e, 520 + q * 70 + ox, 190 - q * 130 + oy, .9 + q * 1.5, -10, p.zzz * sin(q * PI)); });
      P.note.forEach((e, i) => { const q = (now * .5 + i / 4) % 1, side = i % 2 ? 1 : -1; tr(e, 400 + side * (190 + 30 * sin(q * TAU)) + ox * .3, 330 - q * 220, 1.1 + .3 * sin(q * PI), side * 12 * sin(q * TAU), p.notes * sin(q * PI)); });
      P.heart.forEach((e, i) => { const q = (now * .4 + i / 5) % 1, side = i % 2 ? 1 : -1; tr(e, 400 + side * (140 + 40 * i % 90) + 20 * sin(q * TAU + i), 360 - q * 260, .9 + q * .9, side * 10, p.hearts * sin(q * PI)); });
      P.star.forEach((e, i) => { const k = abs(sin(now * 4 + i * 1.3)); tr(e, STARPOS[i][0], STARPOS[i][1] + oy * .25, .6 + k * .9, now * 60 + i * 30, p.stars * (.3 + .7 * k)); });
      // seeing stars: three little stars going round the head
      P.dizzy.forEach((e, i) => { const a = now * 5 + i * TAU / 3; tr(e, 400 + 125 * Math.cos(a) + ox, 140 + 28 * sin(a) + oy + p.headY, .75, now * 90, p.dizzy * (sin(a) > -.2 ? 1 : .55)); });
      tr(P.bang, 545 + ox, 150 + oy * .5, .6 + .5 * p.bang, 8, p.bang);
      tr(P.quest, 545 + ox, 175 + 6 * sin(now * 3), .5 + .5 * p.quest, 10, p.quest);
      P.steam.forEach((e, i) => { const q = (now * 1.1 + i / 4) % 1, side = i % 2 ? 1 : -1; tr(e, 400 + side * (70 + 50 * q) + ox, 140 - q * 130 + oy + p.headY, 1 + q * 1.3, side * 20 * q, p.steam * sin(q * PI)); });
      tr(P.vein, 478 + ox, 176 + oy + p.headY, (.8 + .15 * sin(now * 14)) * p.steam, 0, p.steam);
    }
    return { g, kind, draw, setProp };
  }

  window.Rig = { create, poseOf, mix, ease, clamp, DEF, ACTIONS: Object.keys(A), FACE_KEYS };
})();
