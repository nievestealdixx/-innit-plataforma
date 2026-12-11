/* Panel de la profe: grabaciones, writings, alumnos y contenido nuevo.
   Entra con el email y la contraseña de Supabase. Solo ese email ve los datos. */
(function () {
'use strict';
const CFG = window.INNIT_CONFIG || {};
const URL0 = (CFG.supabaseUrl || '').replace(/\/$/, '');
const KEY = CFG.supabaseAnonKey || '';
const DAYS = CFG.recordingDays || 60;
const PROFILES = {
  'a2-private': 'Particular A2 (piloto)',
  'teacher-c1': 'Vos · C1 a C2 (piloto)'
};

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) { const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return el;
}
function fillEl(el, ...n) { el.replaceChildren(...n.flat(Infinity).filter(x => x != null && x !== false).map(x => x.nodeType ? x : document.createTextNode(String(x)))); return el; }
const $ = s => document.querySelector(s);
function toast(m, ms = 2500) { const t = h('div', { class: 'toast' }, m); document.body.append(t); setTimeout(() => t.remove(), ms); }
const fdate = s => new Date(s).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const esc = s => String(s == null ? '' : s);

/* ---------- conexión ---------- */
let sess = null;
try { sess = JSON.parse(localStorage.getItem('innit:panel') || 'null'); } catch (e) {}
function saveSess(j) { sess = { access: j.access_token, refresh: j.refresh_token, exp: Math.floor(Date.now() / 1000) + (j.expires_in || 3600), email: j.user && j.user.email }; localStorage.setItem('innit:panel', JSON.stringify(sess)); }
async function authCall(grant, body) {
  const r = await fetch(URL0 + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || 'Error');
  saveSess(j);
}
async function ensure() {
  if (!sess) throw new Error('login');
  if (Date.now() / 1000 > sess.exp - 60) { try { await authCall('refresh_token', { refresh_token: sess.refresh }); } catch (e) { logout(); throw e; } }
}
function hdr(extra) { return Object.assign({ apikey: KEY, Authorization: 'Bearer ' + sess.access, 'Content-Type': 'application/json' }, extra || {}); }
async function rest(path, { method = 'GET', body, prefer } = {}) {
  await ensure();
  const r = await fetch(URL0 + '/rest/v1/' + path, { method, headers: hdr(prefer ? { Prefer: prefer } : null), body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error((await r.text()) || r.status);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
async function signUrls(paths) {
  if (!paths.length) return {};
  await ensure();
  const r = await fetch(URL0 + '/storage/v1/object/sign/ip-rec', { method: 'POST', headers: hdr(), body: JSON.stringify({ expiresIn: 3600, paths }) });
  const j = await r.json().catch(() => []);
  const out = {}; (Array.isArray(j) ? j : []).forEach(x => { if (x.signedURL) out[x.path] = URL0 + '/storage/v1' + x.signedURL; });
  return out;
}
async function removeObjects(paths) {
  if (!paths.length) return;
  await ensure();
  const r = await fetch(URL0 + '/storage/v1/object/ip-rec', { method: 'DELETE', headers: hdr(), body: JSON.stringify({ prefixes: paths }) });
  if (!r.ok) throw new Error('storage ' + r.status);
}
function logout() { sess = null; localStorage.removeItem('innit:panel'); renderLogin(); }

/* ---------- entrada ---------- */
function renderLogin(msg) {
  if (!URL0 || !KEY) {
    $('#app').replaceChildren(h('div', { class: 'login' }, h('div', { class: 'card' }, h('h1', null, 'Panel'), h('p', null, 'Todavía falta completar config.js con la dirección y la clave pública de Supabase. Está explicado en la guía, paso 3.'))));
    return;
  }
  const em = h('input', { class: 'text', type: 'email', placeholder: 'tu email', autocomplete: 'username' });
  const pw = h('input', { class: 'text', type: 'password', placeholder: 'contraseña', autocomplete: 'current-password', style: 'margin-top:10px' });
  const m = h('p', { class: 'small', style: 'color:var(--coral);min-height:1.2em' }, msg || '');
  const b = h('button', { class: 'btn block', onclick: go }, 'Entrar');
  pw.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  async function go() { b.disabled = true; m.textContent = ''; try { await authCall('password', { email: em.value.trim(), password: pw.value }); renderMain(); } catch (e) { m.textContent = 'No pude entrar: revisá el email y la contraseña.'; b.disabled = false; } }
  $('#app').replaceChildren(h('div', { class: 'login' }, h('div', { class: 'card' }, h('div', { class: 'brand' }, h('span', { class: 'dot' }), 'Panel'), h('h1', null, 'Hola, profe'), em, pw, m, b)));
}

/* ---------- principal ---------- */
let tab = 'rec', students = [];
async function renderMain() {
  try { await ensure(); } catch (e) { return renderLogin(); }
  const body = h('div');
  const tabs = h('div', { class: 'ptabs' });
  const T = [['rec', 'Grabaciones'], ['wr', 'Writings'], ['st', 'Alumnos'], ['ct', 'Contenido']];
  function drawTabs(badges = {}) { fillEl(tabs, ...T.map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; drawTabs(badges); show(); } }, l, badges[k] ? h('span', { class: 'badge' }, badges[k]) : null))); }
  $('#app').replaceChildren(
    h('header', { class: 'top' }, h('div', { class: 'in', style: 'max-width:900px' }, h('div', { class: 'brand' }, h('span', { class: 'dot' }), 'Panel'), h('span', { class: 'spacer' }), h('span', { class: 'small muted' }, sess.email || ''), h('button', { class: 'btn ghost sm', onclick: logout }, 'Salir'))),
    h('main', { class: 'wrap' }, tabs, body));
  drawTabs();
  try {
    if (!(await rest('ip_admins?select=email'))?.length) { fillEl(body, h('div', { class: 'card' }, h('h2', null, 'Tu email no está habilitado'), h('p', null, 'Entraste bien, pero este email no está en la lista de administradoras. En la guía, paso 2, está cómo agregarlo.'))); return; }
    students = await rest('ip_students?select=*&order=created_at');
    cleanup().catch(() => {});
    const pend = await rest('ip_recordings?select=id&heard=eq.false');
    const pendW = await rest('ip_writings?select=id&read=eq.false');
    drawTabs({ rec: pend.length, wr: pendW.length });
  } catch (e) { fillEl(body, h('p', null, 'No pude cargar los datos: ' + e.message)); return; }
  async function show() {
    fillEl(body, h('p', { class: 'muted' }, 'Cargando…'));
    try {
      if (tab === 'rec') await showRecordings(body);
      else if (tab === 'wr') await showWritings(body);
      else if (tab === 'st') await showStudents(body);
      else await showContent(body);
    } catch (e) { fillEl(body, h('p', null, 'Error: ' + e.message)); }
  }
  show();
}
const label = id => { const s = students.find(x => x.id === id); return s ? (s.label || s.profile) : '—'; };

async function cleanup() {
  const limit = new Date(Date.now() - DAYS * 864e5).toISOString();
  const old = await rest('ip_recordings?select=id,path&created_at=lt.' + encodeURIComponent(limit) + '&limit=500');
  if (!old.length) return;
  await removeObjects(old.map(o => o.path));
  await rest('ip_recordings?id=in.(' + old.map(o => o.id).join(',') + ')', { method: 'DELETE' });
  toast('Borré ' + old.length + ' grabaciones de más de ' + DAYS + ' días.');
}

/* ---------- grabaciones ---------- */
let recFilter = 'pend';
async function showRecordings(body) {
  const q = 'ip_recordings?select=*&order=created_at.desc&limit=80' + (recFilter === 'pend' ? '&heard=eq.false' : '');
  const recs = await rest(q);
  const urls = await signUrls(recs.map(r => r.path));
  const filt = h('div', { class: 'row' },
    h('button', { class: 'btn sm ' + (recFilter === 'pend' ? '' : 'ghost'), onclick: () => { recFilter = 'pend'; showRecordings(body); } }, 'Sin escuchar'),
    h('button', { class: 'btn sm ' + (recFilter === 'all' ? '' : 'ghost'), onclick: () => { recFilter = 'all'; showRecordings(body); } }, 'Todas'),
    h('span', { class: 'spacer' }), h('span', { class: 'small muted' }, 'Se borran solas a los ' + DAYS + ' días.'));
  const list = recs.map(r => {
    const note = h('textarea', { class: 'sm', placeholder: 'Nota para el alumno (en inglés, opcional). La ve en la app.' }); note.value = r.note || '';
    const isErr = r.item_key.startsWith('err:');
    const box = h('div', { class: 'item' + (r.heard ? '' : ' pending') },
      h('div', { class: 'row' }, h('b', null, label(r.student_id)), h('span', { class: 'meta' }, fdate(r.created_at)), h('span', { class: 'spacer' }),
        r.approved ? h('span', { class: 'pill' }, '✓ aprobado') : null, r.heard ? h('span', { class: 'pill gray' }, 'escuchada') : h('span', { class: 'pill amber' }, 'nueva')),
      h('p', { style: 'margin:.4em 0' }, esc(r.prompt)),
      urls[r.path] ? h('audio', { controls: true, preload: 'none', src: urls[r.path] }) : h('p', { class: 'small muted' }, 'No encuentro el audio.'),
      note,
      h('div', { class: 'actions' },
        h('button', { class: 'btn sm ghost', onclick: () => upd({ heard: true, note: note.value.trim() || null }) }, 'Guardar y marcar escuchada'),
        isErr ? h('button', { class: 'btn sm', onclick: () => upd({ heard: true, approved: !r.approved, note: note.value.trim() || null }) }, r.approved ? 'Quitar aprobación' : 'Aprobar el speaking de este error') : null));
    async function upd(patch) { await rest('ip_recordings?id=eq.' + r.id, { method: 'PATCH', body: patch, prefer: 'return=minimal' }); Object.assign(r, patch); toast('Guardado'); showRecordings(body); }
    return box;
  });
  fillEl(body, filt, recs.length ? list : h('div', { class: 'card' }, h('p', null, recFilter === 'pend' ? 'No hay grabaciones nuevas.' : 'Todavía no hay grabaciones.')),
    h('p', { class: 'small muted' }, '“Aprobar” solo aparece en los speakings de errores: es lo que completa la S de ese error en la app del alumno.'));
}

/* ---------- writings ---------- */
async function showWritings(body) {
  const ws = await rest('ip_writings?select=*&order=created_at.desc&limit=60');
  fillEl(body, ws.length ? ws.map(w => {
    const note = h('textarea', { class: 'sm', placeholder: 'Nota para el alumno (opcional). La ve en la app.' }); note.value = w.note || '';
    return h('div', { class: 'item' + (w.read ? '' : ' pending') },
      h('div', { class: 'row' }, h('b', null, label(w.student_id)), h('span', { class: 'meta' }, esc(w.task_key.replace(/^wr:/, '')) + ' · ' + fdate(w.created_at)), h('span', { class: 'spacer' }), w.read ? h('span', { class: 'pill gray' }, 'leído') : h('span', { class: 'pill amber' }, 'nuevo')),
      h('div', { class: 'two' }, h('div', null, h('div', { class: 'label' }, 'Ronda 1'), h('pre', null, esc(w.round1))), h('div', null, h('div', { class: 'label' }, 'Ronda 2'), h('pre', null, esc(w.round2)))),
      note,
      h('div', { class: 'actions' }, h('button', { class: 'btn sm', onclick: async () => { await rest('ip_writings?id=eq.' + w.id, { method: 'PATCH', body: { read: true, note: note.value.trim() || null }, prefer: 'return=minimal' }); toast('Guardado'); showWritings(body); } }, 'Guardar y marcar leído')));
  }) : h('div', { class: 'card' }, h('p', null, 'Todavía no hay writings.')));
}

/* ---------- reporte de lo aprendido ---------- */
async function showReport(s) {
  const [st] = await rest('ip_state?select=state&student_id=eq.' + s.id);
  const items = await rest('ip_items?select=*&active=eq.true&profile=in.(all,' + encodeURIComponent(s.profile) + ')');
  const base = (window.INNIT_CONTENT || {})[s.profile];
  if (!base) { toast('No encuentro el contenido de este perfil.'); return; }
  const C = JSON.parse(JSON.stringify(base));
  ['chunks', 'errors', 'speaking', 'writing', 'videos', 'transforms'].forEach(k => { C[k] = C[k] || []; });
  const map = { video: 'videos', error: 'errors', chunk: 'chunks', speaking: 'speaking', writing: 'writing', transform: 'transforms' };
  items.forEach(it => { const k = map[it.kind]; if (!k || !it.data) return; const d = Object.assign({}, it.data); d.id = d.id || ('x' + it.id); const i = C[k].findIndex(x => x.id === d.id); if (i >= 0) C[k][i] = d; else C[k].push(d); });
  InnitReport.resolveVideos(C);
  C.videos.forEach(v => InnitReport.videoChunks(v).forEach(c => { if (!C.chunks.some(x => x.id === c.id)) C.chunks.push(c); }));
  const data = (st && st.state) || {};
  let days = 14;
  const back = h('div', { class: 'modal', onclick: e => { if (e.target === back) back.remove(); } });
  const box = h('div', { class: 'sheet' });
  back.append(box); document.body.append(back);
  function draw() {
    const r = InnitReport.build(C, data, days);
    fillEl(box,
      h('div', { class: 'row' }, h('h2', { style: 'margin:0' }, 'Reporte · ' + (s.label || s.code)), h('span', { class: 'spacer' }), h('button', { class: 'btn sm ghost', onclick: () => back.remove() }, 'Cerrar')),
      h('div', { class: 'tabs', style: 'margin-top:12px' }, [[14, '2 semanas'], [30, '1 mes']].map(([n, l]) => h('button', { class: days === n ? 'on' : '', onclick: () => { days = n; draw(); } }, l))),
      InnitReport.render(h, r, { max: 40, emptyText: 'Todavía no practicó en estos días.' }),
      h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: () => copy(InnitReport.toText(r, s.label || '')) }, 'Copiar el reporte en texto')),
      h('p', { class: 'meta' }, 'El reporte sale del progreso que la app guarda. Está en inglés porque es el mismo que ve la persona.'));
  }
  draw();
}

/* ---------- alumnos ---------- */
async function showStudents(body) {
  students = await rest('ip_students?select=*&order=created_at');
  const appLink = location.origin + location.pathname.replace(/panel\.html$/, '');
  const rows = students.map(s => h('tr', null,
    h('td', null, h('b', null, s.label || '—'), h('div', { class: 'meta' }, PROFILES[s.profile] || s.profile)),
    h('td', null, h('code', null, s.code)),
    h('td', { class: 'meta' }, s.last_seen ? 'entró ' + fdate(s.last_seen) : 'nunca entró'),
    h('td', null,
      h('label', { class: 'small' }, (() => { const i = h('input', { type: 'checkbox' }); i.checked = s.accessible; i.onchange = () => patch(s, { accessible: i.checked }); return i; })(), ' accesible'), h('br'),
      h('label', { class: 'small' }, (() => { const i = h('input', { type: 'checkbox' }); i.checked = s.active; i.onchange = () => patch(s, { active: i.checked }); return i; })(), ' activo')),
    h('td', null, h('button', { class: 'btn sm', style: 'margin-bottom:6px', onclick: () => showReport(s) }, 'Reporte'), h('br'), h('button', { class: 'btn sm ghost', onclick: () => copy('Hi! This is your English practice app: ' + appLink + '\nYour code: ' + s.code + '\nOpen it on your phone and add it to your home screen.') }, 'Copiar mensaje'))));
  async function patch(s, p) { await rest('ip_students?id=eq.' + s.id, { method: 'PATCH', body: p, prefer: 'return=minimal' }); toast('Guardado'); }
  const lab = h('input', { class: 'text', placeholder: 'Ej: Avenga 4A · sin nombres' });
  const prof = h('select', null, Object.entries(PROFILES).map(([k, v]) => h('option', { value: k }, v)));
  const acc = h('input', { type: 'checkbox' });
  fillEl(body, 
    h('div', { class: 'card' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Perfil'), h('th', null, 'Código'), h('th', null, 'Última vez'), h('th', null, ''), h('th', null, ''))), h('tbody', null, rows))),
    h('div', { class: 'card' }, h('h3', null, 'Agregar un alumno o grupo'),
      h('p', { class: 'small muted' }, 'Usá un nombre de rol, no el nombre de la persona. El código se crea solo.'),
      h('label', { class: 'f' }, 'Cómo lo vas a reconocer'), lab,
      h('label', { class: 'f' }, 'Contenido'), prof,
      h('label', { class: 'small', style: 'display:block;margin-top:10px' }, acc, ' Empieza en modo accesible'),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: async () => {
        const code = await rest('rpc/ip_new_code', { method: 'POST', body: {} });
        await rest('ip_students', { method: 'POST', body: { code, profile: prof.value, label: lab.value.trim() || null, accessible: acc.checked }, prefer: 'return=minimal' });
        toast('Listo. Código: ' + code, 4000); showStudents(body);
      } }, 'Crear código'))),
    h('p', { class: 'small muted' }, 'Desactivar a alguien no borra nada: solo deja de poder entrar.'));
}
function copy(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copiado'), () => prompt('Copiá este texto:', t)); }

/* ---------- contenido ---------- */
function ytId(u) { const m = String(u).match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(u.trim()) ? u.trim() : null); }
function secs(t) { t = String(t).trim(); if (!t) return null; const p = t.split(':').map(Number); return p.length === 2 ? p[0] * 60 + p[1] : p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : Number(t); }
const lines = v => v.split('\n').map(s => s.trim()).filter(Boolean);
function parseVideo(f) {
  const id = ytId(f.link.value); if (!id) throw new Error('No reconozco el link de YouTube.');
  if (!f.title.value.trim()) throw new Error('Falta el título.');
  const words = lines(f.words.value).map(l => { const [w, m, es] = l.split('=').map(s => s.trim()); return { w, m: m || '', es: es || undefined }; });
  const wh = lines(f.qs.value).map(l => { const p = l.split('|').map(s => s.trim()); const t = secs(p[0]); if (p.length >= 5) { return { t, q: p[1], options: p.slice(2, -1), a: Math.max(0, Number(p[p.length - 1]) - 1) }; } return { t, q: p[1], a: p[2] || '' }; });
  const ways = lines(f.ways.value).map(l => { const p = l.split(/→|->/).map(s => s.trim()); return p.length > 1 ? { from: p[0], say: p[1] } : { say: p[0] }; });
  const shadow = lines(f.shadow.value).map(l => { const [range, text] = l.split('|').map(s => s.trim()); const [a, b] = range.split('-'); return { from: secs(a), to: secs(b), text }; });
  return { id: 'v-' + id, yt: id, title: f.title.value.trim(), theme: f.theme.value.trim() || undefined, topic: f.topic.value.trim() || undefined, transcript: f.transcript.value.trim() || undefined, minutes: Number(f.minutes.value) || undefined, start: secs(f.start.value) || undefined, end: secs(f.end.value) || undefined,
    pre: { why: f.why.value.trim() || undefined, words, predict: f.predict.value.trim() || undefined }, while: wh, after: { ways, shadow, retell: f.retell.value.trim() || undefined } };
}
/* one level only: the activities go into levels[lvl]; an existing video keeps its other levels */
function asLevel(d, lvl, old) {
  if (lvl === 'all') return d;
  const act = { pre: d.pre, while: d.while, after: d.after, cc: lvl === 'low' ? true : undefined };
  const base = Object.assign({}, old || {}, d); delete base.pre; delete base.while; delete base.after;
  base.levels = Object.assign({}, (old && old.levels) || {}, { [lvl]: act });
  return base;
}
async function showContent(body) {
  const items = await rest('ip_items?select=*&order=created_at.desc');
  const prof = () => h('select', null, h('option', { value: 'all' }, 'Todos los perfiles'), Object.entries(PROFILES).map(([k, v]) => h('option', { value: k }, v)));
  const F = {}; const inp = (k, ph, ta) => (F[k] = ta ? h('textarea', { class: 'sm', placeholder: ph }) : h('input', { class: 'text', placeholder: ph }));
  const vp = prof();
  const vl = h('select', null, h('option', { value: 'all' }, 'Igual para todos los niveles'), h('option', { value: 'low' }, 'Bajo (A2 a A2+)'), h('option', { value: 'med' }, 'Medio (B1 a B2)'), h('option', { value: 'high' }, 'Alto (B2+ a C2)'));
  const videoForm = h('div', { class: 'card' },
    h('h3', null, '🎬 Agregar un video de YouTube'),
    h('p', { class: 'meta' }, 'Las palabras clave y las formas de decirlo pasan solas a los chunks de cada persona cuando abre el video, y vuelven en el repaso espaciado.'),
    h('label', { class: 'f' }, 'Para quién'), vp,
    h('label', { class: 'f' }, 'Nivel de estas actividades ', h('small', null, '(cargá el mismo link tres veces, una por nivel; cada perfil ve el suyo)')), vl,
    h('label', { class: 'f' }, 'Link de YouTube'), inp('link', 'https://www.youtube.com/watch?v=…'),
    h('div', { class: 'two' }, h('div', null, h('label', { class: 'f' }, 'Título'), inp('title', 'Ej: Ordering at a café')), h('div', null, h('label', { class: 'f' }, 'Tema ', h('small', null, '(agrupa los videos en la app)')), (() => { const i = inp('theme', 'Ej: Work, Travel, Food'); i.setAttribute('list', 'themes'); return i; })(),
      h('datalist', { id: 'themes' }, [...new Set(items.filter(it => it.kind === 'video' && it.data.theme).map(it => it.data.theme))].map(t => h('option', { value: t }))))),
    h('label', { class: 'f' }, 'Área o detalle ', h('small', null, '(opcional, se ve debajo del título)')), inp('topic', 'Ej: logistics'),
    h('label', { class: 'f' }, 'Transcripción ', h('small', null, '(opcional: la ven después de mirar, en un desplegable)')), inp('transcript', 'Pegá acá la transcripción…', true),
    h('div', { class: 'two' }, h('div', null, h('label', { class: 'f' }, 'Minutos'), inp('minutes', '3')), h('div', null, h('label', { class: 'f' }, 'Desde / hasta ', h('small', null, '(opcional, 0:30)')), h('div', { class: 'row' }, inp('start', 'desde'), inp('end', 'hasta')))),
    h('label', { class: 'f' }, 'ANTES · Para qué lo miran ', h('small', null, '(en inglés, en primera persona)')), inp('why', 'I chose this video because…', true),
    h('label', { class: 'f' }, 'ANTES · Palabras clave ', h('small', null, '(una por línea: palabra = significado = español opcional)')), inp('words', 'shipment = goods sent together = envío', true),
    h('label', { class: 'f' }, 'ANTES · Pregunta para predecir'), inp('predict', 'What do you think the problem will be?'),
    h('label', { class: 'f' }, 'MIENTRAS · Preguntas ', h('small', null, '(una por línea. Con opciones: 0:45 | pregunta | opción | opción | opción | número correcto. Abierta: 1:20 | pregunta | respuesta)')), inp('qs', '0:45 | Why is the order late? | The truck broke down | The address was wrong | It was raining | 2', true),
    h('label', { class: 'f' }, 'DESPUÉS · Formas de decirlo ', h('small', null, '(una por línea: en vez de → decí)')), inp('ways', "It's late → It's running behind schedule", true),
    h('label', { class: 'f' }, 'DESPUÉS · Fragmentos cortos para repetir ', h('small', null, '(una por línea: 1:10-1:16 | frase exacta)')), inp('shadow', '1:10-1:16 | We need to get this out by Friday.', true),
    h('label', { class: 'f' }, 'DESPUÉS · Retell'), inp('retell', 'Tell me what happened and how they solved it.'),
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: async () => {
      try {
        const d0 = parseVideo(F); const old = items.find(it => it.kind === 'video' && it.data && it.data.id === d0.id && it.profile === vp.value);
        const d = asLevel(d0, vl.value, old && old.data);
        if (old && vl.value !== 'all') await rest('ip_items?id=eq.' + old.id, { method: 'PATCH', body: { data: d }, prefer: 'return=minimal' });
        else await rest('ip_items', { method: 'POST', body: { profile: vp.value, kind: 'video', data: d }, prefer: 'return=minimal' });
        toast(vl.value === 'all' ? 'Video agregado.' : 'Nivel guardado en este video.'); showContent(body);
      }
      catch (e) { toast(e.message, 4000); }
    } }, 'Guardar video')));
  const ep = prof(); const E = {}; const ein = (k, ph, ta) => (E[k] = ta ? h('textarea', { class: 'sm', placeholder: ph }) : h('input', { class: 'text', placeholder: ph }));
  const errForm = h('details', { class: 'card' }, h('summary', { style: 'font-weight:800;cursor:pointer' }, '🎯 Agregar un error frecuente'),
    h('label', { class: 'f' }, 'Para quién'), ep,
    h('div', { class: 'two' }, h('div', null, h('label', { class: 'f' }, 'Título'), ein('title', 'Ej: make or do?')), h('div', null, h('label', { class: 'f' }, 'Etapa (1, 2, 3…)'), ein('stage', '2'))),
    h('label', { class: 'f' }, 'Oraciones con el error ', h('small', null, '(una por línea)')), ein('wrong', "I did a mistake.", true),
    h('label', { class: 'f' }, 'Las mismas, corregidas ', h('small', null, '(en el mismo orden)')), ein('right', 'I made a mistake.', true),
    h('label', { class: 'f' }, 'Regla corta (inglés)'), ein('hint', 'make = create · do = activity'),
    h('label', { class: 'f' }, 'Por qué pasa (contraste con el español)'), ein('why', 'En español es "hacer" para los dos…'),
    h('label', { class: 'f' }, 'Para escribir ', h('small', null, '(una por línea: español = respuesta / otra respuesta)')), ein('write', 'Cometí un error. = I made a mistake.', true),
    h('label', { class: 'f' }, 'Consigna de speaking'), ein('speak', 'Tell me about…'),
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: async () => {
      const wrong = lines(E.wrong.value), right = lines(E.right.value);
      if (!E.title.value.trim() || !wrong.length || wrong.length !== right.length) { toast('Revisá el título y que haya la misma cantidad de oraciones con error y corregidas.', 4000); return; }
      const d = { id: 'e-' + Date.now().toString(36), stage: Number(E.stage.value) || 1, title: E.title.value.trim(), wrong, right, hint: E.hint.value.trim(), why: E.why.value.trim(),
        write: lines(E.write.value).map(l => { const [es, a] = l.split('='); return { es: es.trim(), a: (a || '').split('/').map(s => s.trim()).filter(Boolean) }; }).filter(x => x.a.length), speak: E.speak.value.trim() };
      await rest('ip_items', { method: 'POST', body: { profile: ep.value, kind: 'error', data: d }, prefer: 'return=minimal' }); toast('Error agregado.'); showContent(body);
    } }, 'Guardar error')));
  const cp = prof(); const K = {}; const cin = (k, ph) => (K[k] = h('input', { class: 'text', placeholder: ph }));
  const chunkForm = h('details', { class: 'card' }, h('summary', { style: 'font-weight:800;cursor:pointer' }, '💬 Agregar un chunk'),
    h('label', { class: 'f' }, 'Para quién'), cp,
    h('label', { class: 'f' }, 'En español (lo que ven)'), cin('es', 'Estoy hasta las manos.'),
    h('label', { class: 'f' }, 'En inglés (respuesta)'), cin('en', "I'm swamped."),
    h('label', { class: 'f' }, 'Otras respuestas válidas ', h('small', null, '(separadas con /)')), cin('alt', "I'm snowed under. / I'm up to my eyes in work."),
    h('label', { class: 'f' }, 'Ejemplo ', h('small', null, '(opcional)')), cin('ex', "Sorry, I'm swamped this week."),
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: async () => {
      if (!K.es.value.trim() || !K.en.value.trim()) { toast('Falta el español o el inglés.'); return; }
      const d = { id: 'c-' + Date.now().toString(36), es: K.es.value.trim(), en: K.en.value.trim(), alt: K.alt.value.split('/').map(s => s.trim()).filter(Boolean), ex: K.ex.value.trim() || undefined, tag: 'From class' };
      await rest('ip_items', { method: 'POST', body: { profile: cp.value, kind: 'chunk', data: d }, prefer: 'return=minimal' }); toast('Chunk agregado.'); showContent(body);
    } }, 'Guardar chunk')));
  const list = h('div', { class: 'card' }, h('h3', null, 'Lo que agregaste'),
    items.length ? h('table', null, h('tbody', null, items.map(it => h('tr', null,
      h('td', null, { video: '🎬', error: '🎯', chunk: '💬', speaking: '🎙️', writing: '✍️', transform: '🔁' }[it.kind] || '', ' ', h('b', null, it.data.title || it.data.en || it.data.id)),
      h('td', { class: 'meta' }, it.profile === 'all' ? 'todos' : (PROFILES[it.profile] || it.profile)),
      h('td', null, h('label', { class: 'small' }, (() => { const i = h('input', { type: 'checkbox' }); i.checked = it.active; i.onchange = async () => { await rest('ip_items?id=eq.' + it.id, { method: 'PATCH', body: { active: i.checked }, prefer: 'return=minimal' }); toast(i.checked ? 'Visible' : 'Oculto'); }; return i; })(), ' visible')))))) : h('p', { class: 'muted' }, 'Todavía nada. Lo que agregues acá se suma al contenido que ya trae la app.'));
  fillEl(body, videoForm, errForm, chunkForm, list);
}

if (sess) renderMain(); else renderLogin();
})();
