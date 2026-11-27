import '../shared/tokens.css';
import '../shared/umdc-components.css';
import './admin.css';
import { formatPhone, phoneCountry } from '../../server/content.js';

/* « 🇨🇭 +41 79 123 45 67 » */
const flagOf = (c) => (c ? String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) + ' ' : '');
const showPhone = (p) => flagOf(phoneCountry(p)) + formatPhone(p);

/* ---------------------------------------------------------------- outils */

const $ = (sel, root = document) => root.querySelector(sel);

function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

const btn = (label, { variant = 'secondary', size = 'm', onClick, type = 'button', icon, disabled, inverse } = {}) =>
  h('button', { type, class: `umdc-btn umdc-btn-${variant} umdc-btn-${size}${inverse ? ' umdc-btn-inverse' : ''}`, onClick, disabled },
    h('span', { class: 'umdc-btn-label' }, label), icon ? h('span', { class: 'umdc-btn-icon', 'aria-hidden': 'true' }, icon) : null);

let uid = 0;
function field(label, value, onInput, { type = 'text', multiline = false, placeholder, help, wide = false } = {}) {
  const id = 'f' + ++uid;
  const input = multiline
    ? h('textarea', { id, class: 'adm-textarea', placeholder, onInput: (e) => onInput(e.target.value) })
    : h('input', { id, type, class: 'umdc-input', placeholder, onInput: (e) => onInput(e.target.value) });
  input.value = value ?? '';
  return h('div', { class: 'umdc-field' + (wide ? ' wide' : '') },
    h('label', { for: id, class: 'umdc-field-label' }, label),
    input,
    help ? h('p', { class: 'umdc-field-help' }, help) : null);
}

const section = (title, intro, ...body) =>
  h('section', { class: 'adm-section' }, h('header', null, h('h2', null, title), intro ? h('p', null, intro) : null), ...body);

const fmtDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
};

let toastTimer;
function toast(msg, err = false) {
  $('.toast')?.remove();
  document.body.append(h('div', { class: 'toast' + (err ? ' err' : ''), role: err ? 'alert' : 'status' }, msg));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('.toast')?.remove(), 3200);
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'X-UMDC-Admin': '1' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch('/api' + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/admin/login') { state.authed = false; render(); throw new Error('Session expirée.'); }
  if (!res.ok) throw new Error(data.error || 'Erreur ' + res.status);
  return data;
}

/* ---------------------------------------------------------------- état */

const TABS = [
  ['liens', 'Liens'],
  ['textes', 'Textes'],
  ['numeros', 'Numéros'],
];

const state = {
  authed: false,
  tab: TABS.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : 'liens',
  content: null,
  saved: '',
  updatedAt: null,
  saving: false,
  subs: [],
  subsTotal: 0,
  q: '',
};

const dirty = () => state.content && JSON.stringify(state.content) !== state.saved;
const touch = () => renderSavebar();

window.addEventListener('beforeunload', (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });

/* ---------------------------------------------------------------- rendu */

function render() {
  $('#app').replaceChildren(state.authed && state.content ? viewApp() : viewLogin());
}

function viewLogin() {
  let pwd = '';
  const err = h('p', { class: 'umdc-field-error', role: 'alert', hidden: true });
  return h('main', { class: 'login' },
    h('div', { class: 'login-card' },
      h('img', { src: '/assets/logo-umdc.png', alt: 'UMDC' }),
      h('h1', { class: 'micro', style: 'margin:0' }, 'Backstage'),
      h('form', {
        onSubmit: async (e) => {
          e.preventDefault();
          err.hidden = true;
          try {
            await api('/admin/login', { method: 'POST', body: { password: pwd } });
            state.authed = true;
            await loadAll();
          } catch (ex) {
            err.replaceChildren(h('span', { class: 'umdc-flag' }, '[!] ERREUR'), h('span', null, ex.message));
            err.hidden = false;
          }
        },
      },
      field('Mot de passe', '', (v) => { pwd = v; }, { type: 'password' }),
      err,
      btn('Entrer', { variant: 'primary', type: 'submit', icon: '→' }))));
}

function viewApp() {
  const main = h('main', { class: 'adm-main', id: 'main' });
  const wrap = h('div', null,
    h('header', { class: 'adm-head' },
      h('img', { src: '/assets/mark-umdc.png', alt: 'UMDC' }),
      h('span', { class: 'micro' }, 'Backstage'),
      h('span', { class: 'spacer' }),
      h('a', { class: 'micro', href: '/', target: '_blank', rel: 'noopener' }, 'Voir le site ↗'),
      btn('Déconnexion', { variant: 'ghost', size: 's', inverse: true, onClick: logout })),
    h('nav', { class: 'adm-tabs', role: 'tablist', 'aria-label': 'Rubriques' },
      TABS.map(([k, label]) => h('button', {
        type: 'button', role: 'tab', class: 'adm-tab', 'aria-selected': state.tab === k ? 'true' : 'false',
        onClick: () => { state.tab = k; history.replaceState(null, '', '#' + k); render(); if (k === 'numeros') loadSubs(); },
      }, label + (k === 'numeros' ? ` (${state.subsTotal})` : '')))),
    main,
    h('div', { class: 'savebar', id: 'savebar' }));
  const view = { liens: viewLiens, textes: viewTextes, numeros: viewNumeros }[state.tab];
  main.append(...[].concat(view()));
  queueMicrotask(renderSavebar);
  return wrap;
}

function renderSavebar() {
  const bar = $('#savebar');
  if (!bar) return;
  const d = dirty();
  bar.hidden = state.tab === 'numeros' && !d;
  bar.replaceChildren(...[
    h('span', { class: 'msg' + (d ? ' dirty' : '') }, d ? 'Modifications non enregistrées' : state.updatedAt ? 'Enregistré · ' + fmtDate(state.updatedAt) : 'Contenu par défaut'),
    d ? btn('Annuler', { variant: 'ghost', onClick: () => { state.content = JSON.parse(state.saved); render(); } }) : null,
    btn(state.saving ? 'Enregistrement…' : 'Enregistrer', { variant: 'primary', onClick: save, disabled: !d || state.saving }),
  ].filter(Boolean));
}

/* ---------- Liens (sous « Listen ») ---------- */

function viewLiens() {
  const list = state.content.links;
  const rows = h('div', { class: 'rows' });
  const redraw = () => rows.replaceChildren(...list.map((item, i) => row(item, i)));
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; touch(); redraw(); };
  const itemField = (label, item, key, opts) => field(label, item[key], (v) => { item[key] = v; touch(); }, opts);
  const row = (item, i) => h('div', { class: 'row links' },
    h('span', { class: 'num' }, i + 1 + '.'),
    itemField('Nom', item, 'name'),
    itemField('URL', item, 'url', { type: 'url', placeholder: 'https://' }),
    h('div', { class: 'row-tools' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Monter', disabled: i === 0, onClick: () => move(i, -1) }, '↑'),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Descendre', disabled: i === list.length - 1, onClick: () => move(i, 1) }, '↓'),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Supprimer', onClick: () => { list.splice(i, 1); touch(); redraw(); } }, '×')));
  redraw();
  return section('Liens', 'Les plateformes qui apparaissent sous « Listen », sur deux colonnes, dans cet ordre (le numéro suit l’ordre). Un lien sans nom ou sans URL ne s’affiche pas.',
    rows,
    h('div', { class: 'list-foot' },
      btn('Ajouter un lien', { icon: '+', onClick: () => { list.push({ id: '', name: '', url: '' }); touch(); redraw(); rows.lastElementChild?.querySelector('input')?.focus(); } })));
}

/* ---------- Textes ---------- */

function viewTextes() {
  const f = (label, sec, key, opts) => field(label, state.content[sec][key], (v) => { state.content[sec][key] = v; touch(); }, opts);
  return [
    section('Boutons', 'Les deux mots sous le logo. Ils s’affichent en majuscules.',
      h('div', { class: 'grid-2' },
        f('Bouton des liens', 'listen', 'label', { placeholder: 'Listen' }),
        f('Bouton du numéro', 'join', 'label', { placeholder: 'Join' }))),
    section('Inscription par SMS', 'Ce qui s’ouvre sous le bouton du numéro.',
      h('div', { class: 'grid-2' },
        f('Bouton d’envoi', 'join', 'button', { placeholder: 'OK' }),
        f('Libellé du champ (lu par les lecteurs d’écran)', 'join', 'phoneLabel'),
        f('Case de consentement', 'join', 'consent', { multiline: true, wide: true, help: 'Obligatoire pour s’inscrire. Dis à quoi sert le numéro et comment se désinscrire.' }),
        f('Message après inscription', 'join', 'success', { wide: true }))),
  ];
}

/* ---------- Numéros (inscrits SMS) ---------- */

function viewNumeros() {
  const tbody = h('tbody');
  const table = h('div', { class: 'table-wrap' }, h('table', null,
    h('thead', null, h('tr', null, h('th', null, 'Numéro'), h('th', null, 'Inscrit le'), h('th', null, h('span', { class: 'umdc-sr' }, 'Actions')))),
    tbody));
  const fill = () => tbody.replaceChildren(...(state.subs.length
    ? state.subs.map((s) => h('tr', null,
      h('td', { class: 'phone' }, showPhone(s.phone)),
      h('td', { class: 'date' }, fmtDate(s.created_at)),
      h('td', { class: 'act' }, h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Supprimer ' + formatPhone(s.phone), onClick: () => deleteSub(s) }, '×'))))
    : [h('tr', null, h('td', { colspan: '3', class: 'date' }, state.q ? 'Aucun numéro ne correspond.' : 'Aucune inscription pour l’instant.'))]));
  fill();
  state.fillSubs = fill;

  let t;
  return section('Numéros', 'Les numéros laissés sur le site, au format international (+41…), avec la date de leur consentement. L’export CSV s’importe dans un outil d’envoi de SMS (Brevo, Twilio…) ou s’ouvre dans un tableur. Aucun SMS ne part tout seul.',
    h('div', { style: 'display:flex;gap:16px;align-items:baseline;flex-wrap:wrap' },
      h('span', { class: 'stat', id: 'subs-total' }, String(state.subsTotal)),
      h('span', { class: 'micro muted', id: 'subs-unit' }, 'inscrit' + (state.subsTotal > 1 ? 's' : ''))),
    h('div', { class: 'phone-tools' },
      field('Rechercher', state.q, (v) => { state.q = v; clearTimeout(t); t = setTimeout(loadSubs, 250); }, { type: 'search', placeholder: '079 123…' }),
      h('a', { class: 'umdc-btn umdc-btn-primary umdc-btn-m', href: '/api/admin/subscribers.csv', download: true },
        h('span', { class: 'umdc-btn-label' }, 'Exporter en CSV'), h('span', { class: 'umdc-btn-icon', 'aria-hidden': 'true' }, '↓')),
      btn('Copier les numéros', { onClick: copySubs })),
    table);
}

async function loadSubs() {
  try {
    const data = await api('/admin/subscribers?q=' + encodeURIComponent(state.q));
    state.subs = data.subscribers;
    state.subsTotal = data.total;
    if (state.tab === 'numeros') {
      state.fillSubs?.();
      const total = $('#subs-total');
      if (total) total.textContent = String(data.total);
      const unit = $('#subs-unit');
      if (unit) unit.textContent = 'inscrit' + (data.total > 1 ? 's' : '');
      const tab = $('.adm-tab[aria-selected="true"]');
      if (tab) tab.textContent = `Numéros (${data.total})`;
    }
  } catch (e) { toast(e.message, true); }
}

async function deleteSub(s) {
  if (!window.confirm(`Supprimer ${formatPhone(s.phone)} de la liste ?`)) return;
  try {
    await api('/admin/subscribers/' + s.id, { method: 'DELETE' });
    toast('Numéro supprimé');
    loadSubs();
  } catch (e) { toast(e.message, true); }
}

async function copySubs() {
  try {
    await navigator.clipboard.writeText(state.subs.map((s) => s.phone).join('\n'));
    toast(state.subs.length + ' numéro(s) copié(s)');
  } catch { toast('Copie impossible dans ce navigateur.', true); }
}

/* ---------------------------------------------------------------- actions */

async function save() {
  if (!dirty() || state.saving) return;
  state.saving = true;
  renderSavebar();
  try {
    const data = await api('/admin/content', { method: 'PUT', body: { content: state.content } });
    state.content = data.content;
    state.saved = JSON.stringify(data.content);
    state.updatedAt = data.updatedAt;
    toast('Enregistré');
    state.saving = false;
    render();
  } catch (e) {
    state.saving = false;
    renderSavebar();
    toast(e.message, true);
  }
}

async function logout() {
  if (dirty() && !window.confirm('Des modifications ne sont pas enregistrées. Se déconnecter quand même ?')) return;
  await api('/admin/logout', { method: 'POST' }).catch(() => {});
  state.authed = false;
  state.content = null;
  render();
}

async function loadAll() {
  const data = await api('/admin/content');
  state.content = data.content;
  state.saved = JSON.stringify(data.content);
  state.updatedAt = data.updatedAt;
  state.subsTotal = data.subscribers;
  render();
  if (state.tab === 'numeros') loadSubs();
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's' && state.authed) { e.preventDefault(); save(); }
});

(async () => {
  try {
    const me = await fetch('/api/admin/me', { credentials: 'same-origin' }).then((r) => r.json());
    state.authed = me.admin;
    if (state.authed) { await loadAll(); return; }
  } catch { /* API absente */ }
  render();
})();
