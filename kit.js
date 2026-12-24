/* helpers for the page: a saved state, tabs, forms, dialogs. Data goes to the database through server.js, or stays in the browser when there is no server. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tk = n => '৳' + Math.round(n).toLocaleString('en-IN');
const iso = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const nice = s => new Date(s + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const days = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 864e5);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const opts = (list, on) => list.map(o => `<option${o == on ? ' selected' : ''}>${esc(o)}</option>`).join('');
let S = {}, ui = {}, KEY = '', TABS = {}, view = '', drawn = '';
const acts = {};
let DB = false, ver = 0, dirty = false, sending = null, fresh = null;
const save = () => { if (DB) { dirty = true; sending ??= send().finally(() => sending = null); } else try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
/* one save at a time; changes made meanwhile go out together in the next one */
async function send() {
  while (dirty) {
    dirty = false;
    try {
      const r = await fetch('api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ version: ver, state: S }) }), d = await r.json();
      if (r.ok) ver = d.version; else { await pull(); dirty = false; draw(); toast(d.error); }
    } catch { return toast('Not saved. Is the server still running?'); }
  }
}
/* reads the database; false when the page has no server */
async function pull() {
  const r = await fetch('api/state');
  if (r.status == 404) return false;
  if (!r.ok) throw new Error('The server could not read the database');
  const d = await r.json(); ver = d.version; S = { ...fresh(), ...d.state }; return d.state ? 'saved' : 'empty';
}
function toast(t) { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.role = 'status'; document.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 2600); }
/* start({key, name, seed, tabs:{id:[label, html(), after()]}, note, ready()}) */
async function start({ key, name, seed, tabs, note = '', ready }) {
  KEY = 'shafi-demo-' + key; TABS = tabs; fresh = seed;
  let had = false;
  if (location.protocol != 'file:') try { had = await pull(); DB = !!had; } catch (e) { document.body.insertAdjacentHTML('afterbegin', '<p class="none" role="alert">The database could not be read. Check the server window, then reload.</p>'); return; }
  if (!DB) S = seed();
  if (!DB) try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d == 'object') S = { ...S, ...d }; } catch { }
  document.body.insertAdjacentHTML('afterbegin', `<header class="bar"><strong>${name}</strong><nav aria-label="Sections">${Object.entries(tabs).map(([k, t]) => `<button data-a="go" data-v="${k}">${t[0]}</button>`).join('')}</nav></header><main id="v"></main><footer class="foot"><span>Demo with sample data, saved in ${DB ? 'the database' : 'this browser'}. ${note}</span><button data-a="wipe">Reset demo</button></footer>`);
  ready?.();
  if (had == 'empty') save();
  go(Object.keys(tabs)[0]);
}
function go(v) { view = v; $$('.bar nav button').forEach(b => b.dataset.v == v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); draw(); scrollTo(0, 0); }
function draw() {
  const f = document.activeElement, id = f?.id, at = id && 'selectionStart' in f ? f.selectionStart : null;
  const left = drawn == view ? $$('.tw').map(t => t.scrollLeft) : [];   // keep wide tables where the user scrolled them
  $('#v').innerHTML = TABS[view][1](); TABS[view][2]?.(); drawn = view;
  $$('.tw').forEach((t, i) => { if (left[i]) t.scrollLeft = left[i]; });
  if (id && document.activeElement?.id != id) { const n = document.getElementById(id); if (n) { n.focus({ preventScroll: true }); if (at != null) try { n.setSelectionRange(at, at); } catch { } } }
}
const done = msg => { save(); draw(); if (msg) toast(msg); };
function ask(title, body, ok, act, v = '') {
  $('dialog')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<dialog aria-label="${esc(title)}"><form data-a="${act}" data-v="${esc(v)}"><h2>${esc(title)}</h2>${body}<div class="row">${ok ? `<button class="b">${esc(ok)}</button>` : ''}<button type="button" class="b o" data-a="shut">${ok ? 'Cancel' : 'Close'}</button></div></form></dialog>`);
  $('dialog').showModal();
}
acts.go = go; acts.shut = () => $('dialog')?.remove();
acts.wipe = async () => { try { if (DB) { dirty = false; await sending; await fetch('api/state', { method: 'DELETE' }); } else localStorage.removeItem(KEY); } catch { return toast('Could not reset'); } location.reload(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && b.tagName != 'FORM' && !b.disabled) acts[b.dataset.a]?.(b.dataset.v, b); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target;
  const blank = $$('input[required]:not([type=date],[type=number]),textarea[required]', f).find(i => !i.value.trim());   // spaces alone pass the browser's own check
  if (blank) { toast('Please fill in every field'); blank.focus(); return; }
  if (acts[f.dataset.a]?.(Object.fromEntries(new FormData(f)), f.dataset.v) !== false) f.closest('dialog')?.remove(); });
/* inputs with data-i keep a filter in ui and redraw */
document.addEventListener('input', e => { const k = e.target.dataset?.i; if (k) { ui[k] = e.target.type == 'checkbox' ? e.target.checked : e.target.value; draw(); } });
