// ===== Languages: code, name, direction, number locale =====
const LANGS = [
  ['en', 'English', 'ltr', 'en-GB'],
  ['fr', 'Français', 'ltr', 'fr-FR'],
  ['de', 'Deutsch', 'ltr', 'de-DE'],
  ['es', 'Español', 'ltr', 'es-ES'],
  ['nl', 'Nederlands', 'ltr', 'nl-NL'],
  ['it', 'Italiano', 'ltr', 'it-IT'],
  ['ar', 'العربية', 'rtl', 'ar-u-nu-latn']
];
const I18N = {};          // filled by lang-xx.js files: I18N.xx = {s: {...strings}, f: {...findings}}
let L = 'en';             // language currently used for rendering
const langInfo = code => LANGS.find(l => l[0] === code) || LANGS[0];
const loc = () => langInfo(L)[3];
const dirOf = code => langInfo(code)[2];
function t(k, v) {
  let s = I18N[L]?.s?.[k];
  if (s == null) s = I18N.en?.s?.[k];
  if (s == null) s = k;
  if (v) s = s.replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m);
  return s;
}
// singular / plural: uses key + '_1' when n is 1 and that key exists
function tn(k, n, v = {}) {
  const one = n === 1 && I18N[L]?.s?.[k + '_1'] != null;
  return t(one ? k + '_1' : k, {n, ...v});
}
function withLang(code, fn) { const prev = L; L = code; try { return fn(); } finally { L = prev; } }
// finding texts: translated field, falling back to English in data.js
const ft = (f, field) => I18N[L]?.f?.[f.id]?.[field] ?? f[field];
// finding type label (data keeps the English type as the key)
const ftype = (f, en) => { const i = f.types.indexOf(en); return (i >= 0 && I18N[L]?.f?.[f.id]?.types?.[i]) || en; };
// site option label
const sl = (group, key) => t(`site.${group}.${key}`);
