// Translation-ready interface strings. Add a new language by copying the 'en-GB' block.
// Content (hotspots, questions) lives in src/content/ and can be translated file-by-file.
export const STRINGS = {
  'en-GB': {
    'app.title': 'Renal Expedition', 'app.spec': 'AQA GCSE Biology · 4.5.3.3 Water and nitrogen balance', 'hud.location': 'Location', 'hud.expedition': 'Expedition',
    'nav.guided': 'Guided trip', 'nav.free': 'Free explore', 'nav.prev': '◀ Previous', 'nav.skip': 'Skip ▶▶', 'nav.map': 'Map', 'nav.overview': 'Whole body',
    'panel.challenge': 'Start checkpoint challenge', 'panel.review': 'Review checkpoint challenge', 'panel.observe': 'Record an observation',
    'card.listen': '▶ Listen', 'card.stop': '■ Stop', 'card.what': 'What you are looking at', 'card.sf': 'Structure → function', 'card.vocab': 'Key vocabulary',
    'card.misc': 'Common misconception', 'card.check': 'Quick check', 'card.ext': 'Includes Beyond GCSE enrichment', 'card.gcse': 'GCSE content', 'card.ht': 'Higher Tier',
    'scale.room': 'Room', 'scale.body': 'Body', 'scale.organ': 'Organ', 'scale.tissue': 'Tissue', 'scale.cell': 'Cell', 'scale.molecular': 'Molecular',
    'scale.compare': 'Compare sizes', 'scale.inspector': 'Specimen inspector', 'scale.pause': 'Pause biology', 'scale.resume': 'Resume biology'
  }
};
let lang = 'en-GB';
export function setLang(l) { if (STRINGS[l]) lang = l; document.documentElement.lang = lang; applyI18n(); }
export function t(key, fallback) { return (STRINGS[lang] && STRINGS[lang][key]) || STRINGS['en-GB'][key] || fallback || key; }
export function applyI18n(root = document) { root.querySelectorAll('[data-i18n]').forEach(el => { const v = t(el.dataset.i18n, el.textContent); if (v) el.textContent = v; }); }
