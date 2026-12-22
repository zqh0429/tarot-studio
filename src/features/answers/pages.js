import { rand } from '../../core/random.js';
import { get, put } from '../../core/storage.js';

export const volumes = ['classic', 'moon', 'tarot', 'east', 'thought', 'literature', 'cinema'];
export const number = (n) => String(n).padStart(3, '0');
export function dateKey(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

// Each volume has its own bag. Opening a bookmark doesn't redraw or replenish it.
export function createDraw() {
  const bags = new Map();
  return (volume, pages, previous) => {
    let bag = bags.get(volume);
    if (!bag?.length) {
      bag = pages.map((p) => p.id);
      bags.set(volume, bag);
    }
    const candidates = bag.filter((id) => id !== previous);
    if (!candidates.length) {
      bags.delete(volume);
      return pages.filter((p) => p.id !== previous)[rand(pages.length - 1)].id;
    }
    const id = candidates[rand(candidates.length)];
    bag.splice(bag.indexOf(id), 1);
    return id;
  };
}
export function bookmarkKey(volume, id) {
  return volume === 'classic' ? id - 1 : volume + ':' + id;
}
export function readMarks(raw, library) {
  const marks = new Map();
  for (const key of Array.isArray(raw) ? raw : []) {
    const [volume, num] = Number.isInteger(key) ? ['classic', key + 1] : String(key).split(':');
    const id = Number(num);
    if (
      volumes.includes(volume) &&
      key === bookmarkKey(volume, id) &&
      library[volume]?.[id - 1]?.id === id
    ) {
      marks.set(key, { volume, id });
    }
  }
  return marks;
}
export function localPage(data, volume, id, a, lang) {
  const p = data[volume][id - 1];
  const quote = volume === 'classic' ? a.pages[id - 1] : p.text[lang];
  const originalLang = volume === 'east' ? 'zh' : p.afi || p.gutenberg ? 'en' : null;
  const kind = originalLang
    ? lang === originalLang
      ? a.excerpt
      : a.translated
    : volume === 'thought'
      ? a.adapted
      : volume === 'tarot'
        ? a.symbol
        : a.editorial;
  const ref = p.afi ? 'AFI #' + p.afi : p.gutenberg ? 'Project Gutenberg #' + p.gutenberg : '';
  const origin = p.source?.[lang] || 'ARCANA';
  return {
    volume,
    id,
    quote,
    prompt: p.prompt[lang],
    origin,
    kind,
    source: [p.source?.[lang], kind, ref].filter(Boolean).join(' · '),
    original: originalLang ? p.text[originalLang] : '',
    originalLang,
  };
}

// Keep the last change visible if an older persisted value survives a quota failure.
const unsaved = new Map();
export function readLocal(key) {
  return unsaved.get(key) ?? get(key, []);
}
export function writeLocal(key, value) {
  const ok = put(key, value);
  if (ok) unsaved.delete(key);
  else unsaved.set(key, value);
  return ok;
}
export function entries() {
  const raw = readLocal('answerJournal');
  return Array.isArray(raw)
    ? raw.filter(
        (d) =>
          d?.type === 'answer' &&
          typeof d.id === 'string' &&
          volumes.includes(d.original?.volume) &&
          typeof d.quote === 'string' &&
          typeof d.date === 'string',
      )
    : [];
}
export function snapshot(page, date, lang) {
  return {
    type: 'answer',
    id: 'answer-' + Date.now() + '-' + rand(1000000),
    createdAt: new Date().toISOString(),
    date,
    num: number(page.id),
    quote: page.quote,
    original: { ...page, date, lang },
    thought: '',
    mood: '',
    doubt: '',
    later: '',
  };
}
export function entryTitle(d, a) {
  return [d.date, a.volumes[volumes.indexOf(d.original.volume)], a.num + ' ' + d.num].join(' · ');
}
