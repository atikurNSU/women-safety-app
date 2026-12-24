/* shared helpers for the demos: a saved state, tabs, forms, dialogs. Everything stays in this browser. */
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
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
function toast(t) { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.role = 'status'; document.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 2600); }
/* start({key, name, seed, tabs:{id:[label, html(), after()]}, note}) */
function start({ key, name, seed, tabs, note = '' }) {
  KEY = 'shafi-demo-' + key; TABS = tabs; S = seed();
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d == 'object') S = { ...S, ...d }; } catch { }
  document.body.insertAdjacentHTML('afterbegin', `<header class="bar"><strong>${name}</strong><nav aria-label="Sections">${Object.entries(tabs).map(([k, t]) => `<button data-a="go" data-v="${k}">${t[0]}</button>`).join('')}</nav></header><main id="v"></main><footer class="foot"><span>Interactive demo, rebuilt from scratch with AI help. Sample data, saved only in this browser. ${note}</span><button data-a="wipe">Reset demo</button></footer>`);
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
acts.wipe = () => { try { localStorage.removeItem(KEY); } catch { } location.reload(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && b.tagName != 'FORM' && !b.disabled) acts[b.dataset.a]?.(b.dataset.v, b); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target;
  const blank = $$('input[required]:not([type=date],[type=number]),textarea[required]', f).find(i => !i.value.trim());   // spaces alone pass the browser's own check
  if (blank) { toast('Please fill in every field'); blank.focus(); return; }
  if (acts[f.dataset.a]?.(Object.fromEntries(new FormData(f)), f.dataset.v) !== false) f.closest('dialog')?.remove(); });
/* inputs with data-i keep a filter in ui and redraw */
document.addEventListener('input', e => { const k = e.target.dataset?.i; if (k) { ui[k] = e.target.type == 'checkbox' ? e.target.checked : e.target.value; draw(); } });
