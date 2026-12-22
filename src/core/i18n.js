import { get, put } from './storage.js';

import en from '../locales/en.js';
import zh from '../locales/zh.js';
const packs = { en, zh };
const preferred = get('lang', 'en');
let lang = Object.hasOwn(packs, preferred) ? preferred : 'en';
function toggleLanguage() {
  lang = lang === 'en' ? 'zh' : 'en';
  put('lang', lang);
}
const t = () => packs[lang];
// Compatibility for paired content in historical readings and spread definitions.
const tr = (s) => s.split('|')[lang === 'zh' ? 0 : 1];

export { lang, t, toggleLanguage, tr };
