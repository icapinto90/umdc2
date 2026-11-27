// Outils du numéro de téléphone, chargés à la demande (libphonenumber-js, métadonnées « mobile »).
import { getCountries, getCountryCallingCode, getExampleNumber } from 'libphonenumber-js/mobile';
import examples from 'libphonenumber-js/mobile/examples';
import { normalizePhone } from '../../server/content.js';

/* Le choix du pays : nom en français et indicatif ; les plus proches en tête, puis tous les pays par ordre alphabétique. */
const TOP_COUNTRIES = ['CH', 'FR', 'BE', 'LU', 'DE', 'IT', 'ES', 'PT', 'GB', 'CA', 'US'];
const EXCLUDED_COUNTRIES = ['EH', 'IL'];

let names;
try { names = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch { names = { of: (c) => c }; }

let options = null;
export function countryOptions() {
  if (options) return options;
  const label = (c) => `${names.of(c) || c} (+${getCountryCallingCode(c)})`;
  const rest = getCountries().filter((c) => !TOP_COUNTRIES.includes(c) && !EXCLUDED_COUNTRIES.includes(c))
    .map((c) => [c, label(c), names.of(c) || c]).sort((a, b) => a[2].localeCompare(b[2], 'fr'));
  options = [...TOP_COUNTRIES.map((c) => [c, label(c)]), [null, ''], ...rest.map(([c, l]) => [c, l])];
  return options;
}

export const callingCode = (c) => getCountryCallingCode(c);
export function example(c) {
  try { return getExampleNumber(c, examples).formatNational(); } catch { return ''; }
}
export const isValid = (raw, country) => Boolean(normalizePhone(raw, country));
