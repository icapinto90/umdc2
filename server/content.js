import { parsePhoneNumberFromString, getCountries } from 'libphonenumber-js/mobile';

// Contenu éditable de la page (back-office) : valeurs par défaut et nettoyage de ce que l'admin envoie.
// Tout ce qui n'est pas prévu ici est ignoré.

/* Numéros (inscription SMS) : vérifiés avec libphonenumber-js, métadonnées « mobile » (les SMS n'arrivent pas sur un fixe).
   Le pays choisi sert d'indicatif par défaut ; un numéro tapé avec son indicatif (+33…) passe aussi.
   Renvoie le format international (+41791234567), ou ''. */
export const DEFAULT_COUNTRY = 'CH';
export function isCountry(c) {
  return typeof c === 'string' && getCountries().includes(c);
}
export function normalizePhone(raw, country = DEFAULT_COUNTRY) {
  const c = isCountry(country) ? country : DEFAULT_COUNTRY;
  const p = parsePhoneNumberFromString(String(raw || '').slice(0, 40), c);
  return p && p.isValid() ? p.number : '';
}
/* +41791234567 → « +41 79 123 45 67 » ; et le pays du numéro (CH). */
export function formatPhone(e164) {
  const p = parsePhoneNumberFromString(e164 || '');
  return p ? p.formatInternational() : e164 || '';
}
export function phoneCountry(e164) {
  const p = parsePhoneNumberFromString(e164 || '');
  return (p && p.country) || '';
}

export const DEFAULT_CONTENT = {
  listen: {
    label: 'Listen',
  },
  links: [
    { id: 'spotify', name: 'Spotify', url: 'https://open.spotify.com/' },
    { id: 'apple-music', name: 'Apple Music', url: 'https://music.apple.com/' },
    { id: 'deezer', name: 'Deezer', url: 'https://www.deezer.com/' },
    { id: 'youtube-music', name: 'YouTube Music', url: 'https://music.youtube.com/' },
    { id: 'tidal', name: 'Tidal', url: 'https://tidal.com/' },
    { id: 'amazon-music', name: 'Amazon Music', url: 'https://music.amazon.com/' },
    { id: 'qobuz', name: 'Qobuz', url: 'https://www.qobuz.com/' },
    { id: 'bandcamp', name: 'Bandcamp', url: 'https://bandcamp.com/' },
  ],
  join: {
    label: 'Join',
    phoneLabel: 'Ton numéro de portable',
    button: 'OK',
    consent: "J'accepte de recevoir les nouvelles d'UMDC par SMS. Mon numéro n'est ni vendu ni partagé ; désinscription à tout moment en répondant STOP.",
    success: 'Merci, à très vite',
  },
};

const ITEM_SHAPES = {
  links: { id: '', name: '', url: '' },
};

const URL_KEYS = new Set(['url']);
const MAX_STRING = 2000;
const MAX_ITEMS = 40;

function cleanString(value, key) {
  if (typeof value !== 'string') return null;
  const v = value.trim().slice(0, MAX_STRING);
  if (URL_KEYS.has(key) && v && !/^(https?:\/\/|mailto:)/i.test(v)) return '';
  return v;
}

function cleanId(value, fallback) {
  const v = typeof value === 'string'
    ? value.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
    : '';
  return v || fallback;
}

function cleanObject(input, shape) {
  const out = {};
  for (const [key, def] of Object.entries(shape)) {
    const v = input && typeof input === 'object' ? input[key] : undefined;
    const s = cleanString(v, key);
    out[key] = s === null ? def : s;
  }
  return out;
}

function cleanList(input, key, fallback) {
  if (!Array.isArray(input)) return fallback;
  const seen = new Set();
  return input.slice(0, MAX_ITEMS).map((item, i) => {
    const o = cleanObject(item, ITEM_SHAPES[key]);
    let id = cleanId(o.id || o.name, key[0] + (i + 1));
    while (seen.has(id)) id += '-' + (i + 1);
    seen.add(id);
    o.id = id;
    return o;
  });
}

// Fusionne une entrée (éventuellement partielle) avec les valeurs par défaut.
export function sanitizeContent(input, base = DEFAULT_CONTENT) {
  const src = input && typeof input === 'object' ? input : {};
  const out = {};
  for (const [section, def] of Object.entries(DEFAULT_CONTENT)) {
    const fallback = base[section] ?? def;
    if (Array.isArray(def)) out[section] = cleanList(src[section], section, fallback);
    else out[section] = cleanObject(src[section] ?? fallback, { ...def, ...fallback });
  }
  // un libellé vide casserait la page : on reprend celui par défaut
  for (const [sec, key] of [['listen', 'label'], ['join', 'label'], ['join', 'button']]) {
    if (!out[sec][key]) out[sec][key] = DEFAULT_CONTENT[sec][key];
  }
  return out;
}

// Ce que voit le public : les liens sans nom ou sans URL ne sont pas montrés.
export function publicContent(content) {
  return { ...content, links: content.links.filter((l) => l.name && l.url) };
}
