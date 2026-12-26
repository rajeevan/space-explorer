import { texts } from './lang/texts.js';
export const languages = Object.keys(texts);
let lang = 'en';
export const language = () => lang;
export const setLanguage = (code) => { lang = texts[code] ? code : 'en'; document.documentElement.lang = lang; };
export const t = (key, fill = {}) => (texts[lang].ui[key] ?? texts.en.ui[key]).replace(/\{(\w+)\}/g, (_, k, at) => (at ? String(fill[k]).replace(/^(The|De) /, (a) => a.toLowerCase()) : fill[k]));
export const languageName = (code) => texts[code].ui.language;
/** Name, title, goals and fact of a stop. */
export const stopText = (id) => texts[lang].stops[id];
export const deviceLanguage = () => (navigator.languages ?? [navigator.language]).map((l) => l.slice(0, 2).toLowerCase()).find((l) => texts[l]) ?? 'en';
