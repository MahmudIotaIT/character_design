// Turns a plain-text script into beats: dialogue lines, stage directions and scene breaks.
//
//   Title: The Rose Proposal
//   Cast: Rahim = boy, Mina = girl        (optional; Boy/Girl/Plonk/Lily work without it)
//   Background: park | room | plain       (optional)
//   Music: on | off                       (optional, default off)
//   Hook: She asked his INCOME 💀         (optional: big text for the first seconds)
//   Walk In: on                           (optional: start off screen and walk in)
//   Outro Trim: 0.4-3.6                   (optional: only that part of the outro clip, in seconds)
//   Scene 1
//   Boy nervously approaches the girl.    <- a direction (any line that is not dialogue)
//   Boy: "Hey, Lily..."                   <- dialogue
//   Boy (shouting): "MOM!"                <- dialogue with a direction in brackets
//   THE END.

export const ALIASES = {
  plonk: ['plonk', 'tiko', 'boy', 'man', 'guy', 'boyfriend', 'husband', 'he', 'him', 'his', 'ছেলে', 'ছেলেটা', 'ছেলেটি'],
  lily: ['lily', 'girl', 'woman', 'lady', 'girlfriend', 'wife', 'she', 'her', 'মেয়ে', 'মেয়েটা', 'মেয়েটি', 'মেয়ে']
};
export const PRONOUNS = new Set(['he', 'him', 'his', 'she', 'her']);
const OPTION_KEYS = ['background', 'music', 'speed', 'end', 'subtitle', 'voice', 'voices', 'view', 'outro', 'laugh', 'hook', 'walk', 'captions', 'intro', 'follow', 'meme', 'narrator'];
const IGNORE_KEYS = ['duration', 'genre', 'format', 'length', 'note', 'notes'];

const stripQuotes = s => s.trim().replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').trim();
const lead = s => (s.match(/^[^\p{L}\p{N}]+/u) || [''])[0];

export function parseScript(text) {
  const out = { title: null, options: {}, cast: {}, names: {}, beats: [], endText: null };
  const unknown = [];
  const resolve = raw => {
    const n = raw.trim().toLowerCase();
    if (out.cast[n]) return out.cast[n];
    for (const id in ALIASES) if (ALIASES[id].includes(n)) return id;
    if (!unknown.includes(n)) unknown.push(n);
    const taken = new Set(Object.values(out.cast));
    const id = !taken.has('plonk') ? 'plonk' : 'lily';
    out.cast[n] = id;
    return id;
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const s = rawLine.trim();
    if (!s || s.startsWith('#') || s.startsWith('//')) continue;
    const pre = lead(s);
    const h = s.slice(pre.length);
    let m;
    if ((m = h.match(/^title\s*:\s*(.+)$/i))) { out.title = (pre.trim() ? pre.trim() + ' ' : '') + m[1].trim(); continue; }
    if ((m = h.match(/^cast\s*:\s*(.+)$/i))) {
      for (const part of m[1].split(/[,;]/)) {
        const mm = part.match(/^\s*(.+?)\s*(?:=|\(|-|:)\s*(boy|girl|plonk|tiko|lily)\)?\s*$/i);
        if (mm) out.cast[mm[1].toLowerCase()] = /girl|lily/i.test(mm[2]) ? 'lily' : 'plonk';
      }
      continue;
    }
    if ((m = h.match(/^([a-z]+)(?:\s+([\p{L}]+))?\s*:\s*(.+)$/iu)) && OPTION_KEYS.includes(m[1].toLowerCase())) {
      const k = m[1].toLowerCase();
      if (k === 'voice' && m[2]) out.options['voice:' + m[2].toLowerCase()] = m[3].trim();
      else out.options[m[2] ? `${k} ${m[2].toLowerCase()}` : k] = m[3].trim();
      continue;
    }
    if ((m = h.match(/^([a-z]+)\s*:/i)) && IGNORE_KEYS.includes(m[1].toLowerCase())) continue;
    if (/^scene\b/i.test(h) || /^দৃশ্য/.test(h)) { out.beats.push({ type: 'scene' }); continue; }
    // on-screen text card, e.g.  Text: SHOT 1 🎯 Hit or miss?
    if ((m = s.match(/^(text|card|screen)\s*:\s*(.+)$/i))) { out.beats.push({ type: 'card', text: stripQuotes(m[2]) }); continue; }
    if (/^(the\s+end|শেষ)\s*[.!]*$/i.test(h)) { out.endText = h.replace(/[.!]+$/, '').toUpperCase(); continue; }
    // Dialogue: Name (paren): text
    m = s.match(/^([\p{L}\p{M}][\p{L}\p{M}.'\- ]{0,28}?)\s*(?:\(([^)]*)\))?\s*[:：]\s*(.+)$/u);
    if (m && m[1].trim().split(/\s+/).length <= 3) {
      const name = m[1].trim();
      const speaker = resolve(name);
      out.names[speaker] = out.names[speaker] || name;
      out.beats.push({ type: 'line', speaker, name, paren: (m[2] || '').trim(), text: stripQuotes(m[3]) });
      continue;
    }
    out.beats.push({ type: 'dir', text: stripQuotes(s) });
  }
  // characters that only appear in directions
  out.used = [...new Set(out.beats.filter(b => b.type === 'line').map(b => b.speaker))];
  out.unknownNames = unknown;
  return out;
}

// Which characters a sentence mentions, in order of first mention.
export function mentions(sentence, cast, { pronouns = true } = {}) {
  const low = ' ' + sentence.toLowerCase() + ' ';
  const hits = [];
  const add = (id, idx) => { if (idx >= 0) hits.push({ id, idx }); };
  const find = word => {
    if (/[ঀ-৿]/.test(word)) return low.indexOf(word);
    const re = new RegExp(`(^|[^\\p{L}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[^\\p{L}]|$)`, 'u');
    const mm = re.exec(low);
    return mm ? mm.index + mm[1].length : -1;
  };
  for (const name in cast) add(cast[name], find(name));
  for (const id in ALIASES) for (const w of ALIASES[id]) {
    if (!pronouns && PRONOUNS.has(w)) continue;
    add(id, find(w));
  }
  if (/\b(both|they|together|everyone)\b/i.test(sentence)) add('both', find(sentence.match(/\b(both|they|together|everyone)\b/i)[0].toLowerCase()));
  hits.sort((a, b) => a.idx - b.idx);
  return hits.map(h => h.id);
}
