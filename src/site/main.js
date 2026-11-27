import './styles.css';

/* La page Listen : deux boutons, « Listen » (les plateformes) et « Join » (laisser son numéro pour les SMS).
   Chacun ouvre un tiroir sous lui ; une brume cellulaire coule du bouton jusqu'à ce qu'il révèle. */

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';

const stage = $('stage');
const blocks = {
  listen: { root: $('listen-block'), btn: $('listen'), drawer: $('listen-drawer') },
  join: { root: $('join-block'), btn: $('join'), drawer: $('join-drawer') },
};
const list = $('links');
const form = $('join-form');
const row = $('phone-row');
const phoneInput = $('phone');
const consentInput = $('consent');
const countrySelect = $('country');
const countryShown = $('country-shown');
const errorLine = $('join-error');
const sendBtn = $('send');
const done = $('join-done');

/* ---------------------------------------------------------------- brume */

function el(name, attrs, parent) {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

// petit hasard déterministe : les cellules gardent leur forme au redimensionnement
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Prépare le SVG d'un bloc (dégradés seulement, pas de filtre SVG : peu coûteux à peindre) et renvoie le groupe des cellules.
function prepareSvg(block, height) {
  const svg = block.root.querySelector('.paths');
  const w = block.root.offsetWidth;
  svg.setAttribute('width', w);
  svg.setAttribute('height', height);
  svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
  svg.replaceChildren();
  const id = block.root.id;
  const defs = el('defs', {}, svg);
  const grad = el('radialGradient', { id: id + '-cell' }, defs);
  el('stop', { offset: '0', 'stop-color': 'rgb(120,134,142)', 'stop-opacity': '0.5' }, grad);
  el('stop', { offset: '0.55', 'stop-color': 'rgb(130,144,152)', 'stop-opacity': '0.2' }, grad);
  el('stop', { offset: '1', 'stop-color': 'rgb(140,154,162)', 'stop-opacity': '0' }, grad);
  const haze = el('radialGradient', { id: id + '-haze' }, defs);
  el('stop', { offset: '0', 'stop-color': 'rgb(140,154,162)', 'stop-opacity': '0.16' }, haze);
  el('stop', { offset: '1', 'stop-color': 'rgb(150,164,172)', 'stop-opacity': '0' }, haze);
  return { svg, cells: el('g', {}, svg), cellFill: `url(#${id}-cell)`, hazeFill: `url(#${id}-haze)` };
}

// Un chemin qui quitte le bas du bouton et arrive à l'horizontale en (x, y), semé de cellules.
function trail(ctx, btn, x, y, delay, seed) {
  const x0 = btn.offsetLeft + btn.offsetWidth / 2;
  const y0 = btn.offsetTop + btn.offsetHeight - 2;
  const c1y = y0 + (y - y0) * 0.72;
  const c2x = x0 + (x - x0) * 0.4;
  const measure = el('path', { d: `M${x0},${y0} C${x0},${c1y} ${c2x},${y} ${x},${y}`, fill: 'none', stroke: 'none' }, ctx.svg);
  const L = measure.getTotalLength();
  const rand = rng(seed);

  // large brume pâle le long du chemin
  const NH = Math.max(4, Math.round(L / 28));
  for (let j = 0; j < NH; j++) {
    const th = j / (NH - 1);
    const p = measure.getPointAtLength(L * th);
    const c = el('circle', { cx: p.x + (rand() - 0.5) * 20, cy: p.y + (rand() - 0.5) * 20, r: (20 + rand() * 16).toFixed(1), fill: ctx.hazeFill, class: 'cell' }, ctx.cells);
    c.style.setProperty('--o', '1');
    c.style.setProperty('--cd', (delay + Math.pow(th, 0.85) * 1.2).toFixed(2) + 's');
  }
  // cellules : petits disques doux semés sur le même chemin
  const N = Math.max(5, Math.round(L / 12));
  for (let k = 0; k < N; k++) {
    const t = k / (N - 1);
    const p = measure.getPointAtLength(L * t);
    const c = el('circle', { cx: p.x + (rand() - 0.5) * 18, cy: p.y + (rand() - 0.5) * 18, r: (4 + rand() * 9).toFixed(1), fill: ctx.cellFill, class: 'cell' }, ctx.cells);
    c.style.setProperty('--o', (0.35 + rand() * 0.55).toFixed(2));
    c.style.setProperty('--cd', (delay + Math.pow(t, 0.85) * 1.2).toFixed(2) + 's');
  }
  measure.remove();
}

const GAP = 14;

// Listen : un chemin par lien, qui arrive au bord intérieur de chaque colonne.
function layoutListen() {
  const b = blocks.listen;
  const links = [...list.querySelectorAll('.link')];
  const last = links[links.length - 1];
  const ctx = prepareSvg(b, last ? last.offsetTop + last.offsetHeight + 40 : b.root.offsetHeight);
  links.forEach((a, i) => {
    const left = i % 2 === 0;
    const delay = Math.floor(i / 2) * 0.14 + (left ? 0 : 0.06);
    const y = a.offsetTop + a.offsetHeight / 2;
    const x = left ? a.offsetLeft + a.offsetWidth + GAP : a.offsetLeft - GAP;
    trail(ctx, b.btn, x, y, delay, 1000 + i * 77);
    a.style.setProperty('--d', delay.toFixed(2) + 's');
  });
}

// Join : deux chemins qui descendent puis s'étalent le long du trait sous le numéro, jusqu'à ses deux bouts.
function layoutJoin() {
  const b = blocks.join;
  const target = form.hidden ? done.firstElementChild : row;
  const y = target.offsetTop + target.offsetHeight;
  const ctx = prepareSvg(b, y + 40);
  trail(ctx, b.btn, target.offsetLeft - GAP, y, 0, 4242);
  trail(ctx, b.btn, target.offsetLeft + target.offsetWidth + GAP, y, 0.06, 4343);
  [...form.querySelectorAll('.reveal')].forEach((n, i) => n.style.setProperty('--d', (i * 0.09).toFixed(2) + 's'));
}

function layout() {
  layoutListen();
  layoutJoin();
}

/* ---------------------------------------------------------------- ouvrir, fermer */

function toggle(key) {
  const b = blocks[key];
  const open = !b.root.classList.contains('open');
  b.root.classList.toggle('open', open);
  b.btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  b.drawer.inert = !open;
  if (open && key === 'join') loadPhoneTools();
}
blocks.listen.btn.addEventListener('click', () => toggle('listen'));
blocks.join.btn.addEventListener('click', () => toggle('join'));

/* ---------------------------------------------------------------- contenu du back-office */

function renderLinks(links) {
  list.replaceChildren(...links.map((l, i) => {
    const a = document.createElement('a');
    a.className = 'link reveal';
    a.href = l.url;
    a.target = '_blank';
    a.rel = 'noopener';
    const sup = document.createElement('sup');
    sup.textContent = i + 1 + '.';
    a.append(sup, l.name);
    const li = document.createElement('li');
    li.append(a);
    return li;
  }));
}

function apply(c) {
  blocks.listen.btn.textContent = c.listen.label;
  blocks.join.btn.textContent = c.join.label;
  renderLinks(c.links);
  phoneInput.setAttribute('aria-label', c.join.phoneLabel);
  sendBtn.textContent = c.join.button;
  $('consent-text').textContent = c.join.consent;
  done.firstElementChild.textContent = c.join.success;
}

let shown = false;
const show = () => {
  if (shown) return;
  shown = true;
  layout();
  stage.classList.add('ready');
};
const fallback = setTimeout(show, 1200);
fetch('/api/site')
  .then((r) => (r.ok ? r.json() : null))
  .then((c) => { if (c) { apply(c); if (shown) layout(); } })
  .catch(() => { /* API absente : on garde le contenu par défaut de la page */ })
  .finally(() => { clearTimeout(fallback); show(); });

window.addEventListener('resize', layout);
if (document.fonts?.ready) document.fonts.ready.then(layout);
window.addEventListener('load', layout);

/* ---------------------------------------------------------------- numéro */

// libphonenumber-js n'est chargé qu'à l'ouverture de « Join » : la page reste légère pour qui ne fait qu'écouter.
let phoneTools = null;
let phoneToolsLoading = null;
function loadPhoneTools() {
  phoneToolsLoading ||= import('./phone.js').then((m) => {
    phoneTools = m;
    const current = countrySelect.value;
    countrySelect.replaceChildren(...m.countryOptions().map(([code, label]) => {
      const o = document.createElement('option');
      if (code) { o.value = code; o.textContent = label; } else { o.disabled = true; o.textContent = '──────────'; }
      return o;
    }));
    countrySelect.value = current;
    showCountry();
  }).catch(() => { phoneToolsLoading = null; });
  return phoneToolsLoading;
}

function showCountry() {
  const c = countrySelect.value;
  countryShown.textContent = phoneTools ? `${c} +${phoneTools.callingCode(c)}` : countryShown.textContent;
  phoneInput.placeholder = phoneTools ? phoneTools.example(c) : '';
}
countrySelect.addEventListener('change', () => { showCountry(); if (errorLine.textContent) validate(); });
phoneInput.addEventListener('focus', loadPhoneTools);

function setError(msg, field) {
  errorLine.textContent = msg || '';
  phoneInput.setAttribute('aria-invalid', field === 'phone' ? 'true' : 'false');
  consentInput.setAttribute('aria-invalid', field === 'consent' ? 'true' : 'false');
}

function validate() {
  const phone = phoneInput.value.trim();
  if (!phone) return setError('Entre ton numéro de portable.', 'phone'), false;
  if (phoneTools && !phoneTools.isValid(phone, countrySelect.value)) {
    const ex = phoneTools.example(countrySelect.value);
    return setError(`Ce numéro de portable n'est pas valide pour ce pays.${ex ? ` Par exemple : ${ex}.` : ''}`, 'phone'), false;
  }
  if (!consentInput.checked) return setError('Coche la case pour recevoir les nouvelles par SMS.', 'consent'), false;
  setError('');
  return true;
}
phoneInput.addEventListener('input', () => { if (errorLine.textContent) setError(''); });
consentInput.addEventListener('change', () => { if (consentInput.checked && consentInput.getAttribute('aria-invalid') === 'true') setError(''); });

let sending = false;
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sending) return;
  await loadPhoneTools();
  if (!validate()) {
    (phoneInput.getAttribute('aria-invalid') === 'true' ? phoneInput : consentInput).focus();
    return;
  }
  sending = true;
  sendBtn.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneInput.value.trim(), country: countrySelect.value, consent: true, website: form.website.value }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || '');
    }
    form.hidden = true;
    done.hidden = false;
  } catch (err) {
    // TypeError : le réseau a lâché ; sinon, le message du serveur
    setError(err instanceof TypeError || !err.message ? "Ça n'a pas marché. Réessaie dans un instant." : err.message);
  } finally {
    sending = false;
    sendBtn.removeAttribute('aria-busy');
  }
});
