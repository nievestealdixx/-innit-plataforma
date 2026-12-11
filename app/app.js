/* Innit Practice — one app, each person sees their own content.
   No frameworks, no external libraries. Works offline; syncs to Supabase when configured. */
(function () {
'use strict';

const CFG = window.INNIT_CONFIG || {};
const DEMO = !CFG.supabaseUrl || !CFG.supabaseAnonKey;
const SOUNDS = window.INNIT_SOUNDS || {};
const CONTENT = window.INNIT_CONTENT || {};
const LEITNER = [0, 1, 2, 4, 7, 14, 30];
const LT_URL = 'https://api.languagetool.org/v2/check';

/* ---------------- utils ---------------- */
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}
const pad = n => String(n).padStart(2, '0');
const fmtDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => fmtDate(new Date());
function addDays(ds, n) { const [y, m, d] = ds.split('-').map(Number); return fmtDate(new Date(y, m - 1, d + n)); }
function dayNum(ds) { const [y, m, d] = (ds || today()).split('-').map(Number); return Math.round(new Date(y, m - 1, d).getTime() / 864e5); }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const mmss = s => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
function toast(msg, ms = 2200) {
  const t = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(t); setTimeout(() => t.remove(), ms);
}
function kids(...n) { return n.flat(Infinity).filter(x => x != null && x !== false).map(x => x.nodeType ? x : document.createTextNode(String(x))); }
function fillEl(el, ...n) { el.replaceChildren(...kids(...n)); return el; }
function es(text) { return text && S && S.C.glossES ? h('span', { class: 'es' }, text) : null; }
function words(s) { return (s || '').trim().split(/\s+/).filter(Boolean).length; }

/* tolerant answer check: case, punctuation and contractions don't count */
const CONTR = [[/\bwon't\b/g, 'will not'], [/\bcan't\b/g, 'cannot'], [/\bshan't\b/g, 'shall not'], [/n't\b/g, ' not'],
  [/'m\b/g, ' am'], [/'re\b/g, ' are'], [/'ve\b/g, ' have'], [/'ll\b/g, ' will'], [/'d\b/g, ' would'],
  [/\b(it|that|there|here|what|who|he|she|where|how|this|everything|nothing)'s\b/g, '$1 is'],
  /* contractions typed without the apostrophe */
  [/\b(do|does|did|is|are|was|were|has|have|had|could|would|should)nt\b/g, '$1 not'], [/\bdont\b/g, 'do not'], [/\bcant\b/g, 'cannot'], [/\bwont\b/g, 'will not'],
  [/\bim\b/g, 'i am'], [/\b(you|we|they)re\b/g, '$1 are'], [/\b(i|you|we|they)ve\b/g, '$1 have'], [/\b(i|you|he|she|we|they)ll\b/g, '$1 will'],
  [/\b(it|he|she|that|there|what|where|who)s\b/g, '$1 is']];
function norm(s) {
  s = (s || '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"');
  for (const [re, r] of CONTR) s = s.replace(re, r);
  s = s.replace(/\bcan not\b/g, 'cannot').replace(/\bgonna\b/g, 'going to').replace(/\bwanna\b/g, 'want to');
  return s.replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim();
}
function checkAnswer(input, accepted) {
  const n = norm(input);
  if (!n) return { ok: false, empty: true, best: accepted[0], missing: [] };
  for (const a of accepted) if (norm(a) === n) return { ok: true };
  let best = accepted[0], bestMiss = null;
  const iw = new Set(n.split(' '));
  for (const a of accepted) {
    const miss = norm(a).split(' ').filter(w => !iw.has(w));
    if (!bestMiss || miss.length < bestMiss.length) { bestMiss = miss; best = a; }
  }
  return { ok: false, missing: bestMiss, best };
}

/* gentle judge: Got it / Almost / Again.
   Capitals, punctuation, contractions, a missing "to", "a" or "the" and small typos don't count. */
const MINOR = new Set(['to', 'a', 'an', 'the', 'really', 'very', 'just', 'please', 'some', 'that']);
function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
function tokEq(a, b, strict) { if (a === b) return true; if (strict || Math.min(a.length, b.length) < 4) return false; return lev(a, b) <= (Math.max(a.length, b.length) >= 8 ? 2 : 1); }
function lcsLen(x, y, strict) {
  const d = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = tokEq(x[i - 1], y[j - 1], strict) ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]);
  return d[x.length][y.length];
}
function coreW(s) { return norm(s).split(' ').filter(w => w && !MINOR.has(w)); }
function sameCore(a, b, strict) { return a.length === b.length && a.every((w, i) => tokEq(w, b[i], strict)); }
function judge(input, accepted, opts = {}) {
  const strict = !!opts.strict; accepted = (accepted || []).filter(Boolean);
  const n = norm(input); if (!n) return { v: 'none', best: accepted[0] };
  for (const a of accepted) if (norm(a) === n) return { v: 'ok', best: a, exact: true };
  const ci = coreW(input);
  for (const a of accepted) if (sameCore(coreW(a), ci, strict)) return { v: 'ok', best: a, exact: false };
  for (const x of (opts.near || [])) { const t = typeof x === 'string' ? x : x.t; if (sameCore(coreW(t), ci)) return { v: 'almost', best: accepted[0], why: x.why }; }
  let best = accepted[0], sim = 0;
  for (const a of accepted) { const ca = coreW(a); const sc = ca.length + ci.length ? 2 * lcsLen(ci, ca, strict) / (ca.length + ci.length) : 0; if (sc > sim) { sim = sc; best = a; } }
  const cb = coreW(best);
  if (ci.length === 1 && cb.length === 1 && lev(ci[0], cb[0]) <= 2) return { v: 'almost', best };
  return { v: sim >= 0.6 ? 'almost' : 'no', best };
}
function verdictEl(r) {
  if (r.v === 'ok') return h('div', { class: 'right' }, h('span', { class: 'mark' }, '✓'), h('span', null, r.exact ? 'Got it!' : 'Got it! Compare the small details below.'));
  if (r.v === 'almost') return h('div', { class: 'almost' }, h('span', { class: 'mark' }, '≈'), h('span', null, 'Almost! Here\'s the natural way.', r.why ? h('span', { class: 'es', style: 'color:inherit;display:block' }, r.why) : null));
  return h('div', { class: 'wrong' }, h('span', { class: 'mark' }, '↻'), h('span', null, 'Not yet. Compare with this and try again later.'));
}

/* multiple choice: the right answer lands in a different place each time, never stuck first or in the middle */
function placeOrder(n, correct) {
  let hist = []; try { hist = JSON.parse(localStorage.getItem('innit:mcpos') || '[]'); } catch (e) {}
  const recent = hist.slice(-6);
  const w = Array.from({ length: n }, (_, p) => { let x = 1; recent.forEach((q, k) => { if (q === p) x *= k === recent.length - 1 ? 0.12 : 0.55; }); return x; });
  let r = Math.random() * w.reduce((a, b) => a + b, 0), pos = 0;
  for (; pos < n - 1; pos++) { r -= w[pos]; if (r <= 0) break; }
  hist.push(pos); try { localStorage.setItem('innit:mcpos', JSON.stringify(hist.slice(-12))); } catch (e) {}
  const rest = shuffle([...Array(n).keys()].filter(i => i !== correct));
  rest.splice(pos, 0, correct);
  return rest;
}

/* speech: the app listens and says if it understood (Chrome, Edge, Safari). Where it can't, the button doesn't show. */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function micButton(label, onAlts) {
  if (!SR) return null;
  let rec = null;
  const b = h('button', { class: 'btn ghost sm mic' }, '🎤 ' + label);
  const reset = () => { rec = null; b.classList.remove('on'); b.textContent = '🎤 ' + label; };
  b.onclick = () => {
    if (rec) { try { rec.stop(); } catch (e) {} return; }
    rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 5; rec.continuous = false;
    rec.onresult = e => { const alts = [...e.results[0]].map(a => a.transcript).filter(Boolean); if (alts.length) onAlts(alts); };
    rec.onerror = e => { const er = e.error; if (er === 'no-speech') toast('I didn\'t hear anything. Try again, a bit louder.'); else if (er === 'not-allowed' || er === 'service-not-allowed') toast('Allow the microphone to use this.', 3500); else if (er !== 'aborted') toast('I couldn\'t listen right now. Try again.'); };
    rec.onend = reset;
    try { rec.start(); b.classList.add('on'); b.textContent = '● Listening… tap to stop'; } catch (e) { reset(); }
  };
  return b;
}
function bestAlt(alts, accepted, opts) {
  const rank = { ok: 3, almost: 2, no: 1, none: 0 };
  let top = null;
  for (const t of alts) { const r = judge(t, accepted, opts); if (!top || rank[r.v] > rank[top.r.v]) top = { text: t, r }; }
  return top;
}
/* say a word or a line: the app tells you if it understood you */
function sayCheck(target, opts = {}) {
  const out = h('span', { class: 'say-out small' });
  let tries = 0;
  const mic = micButton(opts.label || 'Say it', alts => {
    tries++;
    const top = bestAlt(alts.slice(0, opts.words ? 2 : 3), [target], { strict: !!opts.words });
    const ok = top.r.v === 'ok' || (!opts.words && top.r.v === 'almost');
    fillEl(out, ok ? h('span', { class: 'say-ok' }, '✓ I understood you') : h('span', { class: 'say-no' }, 'I heard “' + top.text + '”. ' + (tries > 2 ? 'Listen again and go slowly.' : 'Try again.')));
    if (ok && opts.onOk) opts.onOk();
  });
  if (!mic) return null;
  return h('div', { class: 'saycheck' }, mic, out);
}
/* your teacher's recording of a phrase, if there is one: audio/<profile>/<id>.m4a or .mp3 */
function modelAudio(id, onFound) {
  const wrap = h('span', { class: 'model' });
  if (!id || !S) return wrap;
  let found = false;
  ['m4a', 'mp3'].forEach(ext => {
    const a = new Audio(); a.preload = 'metadata';
    a.addEventListener('loadedmetadata', () => { if (found) return; found = true; fillEl(wrap, h('button', { class: 'btn sm', onclick: () => { a.currentTime = 0; a.play(); } }, '▶ Listen to me')); onFound && onFound(); }, { once: true });
    a.addEventListener('error', () => {}, { once: true });
    a.src = 'audio/' + S.profile + '/' + id + '.' + ext;
  });
  return wrap;
}

/* ---------------- server (Supabase REST, no library) ---------------- */
const api = {
  headers(extra) { const k = CFG.supabaseAnonKey; return Object.assign({ apikey: k }, /^eyJ/.test(k) ? { Authorization: 'Bearer ' + k } : {}, extra || {}); },
  async rpc(fn, args) {
    const r = await fetch(CFG.supabaseUrl + '/rest/v1/rpc/' + fn, { method: 'POST', headers: this.headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(args) });
    if (!r.ok) throw new Error('rpc ' + fn + ' ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  },
  async upload(path, blob, type) {
    const r = await fetch(CFG.supabaseUrl + '/storage/v1/object/ip-rec/' + path, { method: 'POST', headers: this.headers({ 'Content-Type': type, 'x-upsert': 'false' }), body: blob });
    if (!r.ok) throw new Error('upload ' + r.status);
  }
};

/* ---------------- state ---------------- */
let S = null; // { code, id, profile, label, accessible, approved:Set, notes:[], C, d }
const DEMO_CODES = {
  'demo-a2': { profile: 'a2-private', label: 'Demo · A2' },
  'demo-c1': { profile: 'teacher-c1', label: 'Demo · C1 → C2' },
  'demo-a11y': { profile: 'a2-private', label: 'Demo · accessible', accessible: true }
};
function blankData() { return { v: 1, srs: {}, err: {}, tr: {}, log: {}, spk: {}, wr: {}, vid: {}, snd: {}, set: {}, seenNotes: [], welcomed: false, created: today(), updated: 0 }; }
function D() { return S.d; }
function logToday() { const t = today(); return (S.d.log[t] = S.d.log[t] || {}); }
let syncTimer = null, syncPending = false;
function save() {
  S.d.updated = Date.now();
  try { (S.C.errors || []).forEach(e => { const st = S.d.err[e.id]; if (st && !st.fixed && errResolved(e)) st.fixed = today(); }); } catch (e) {}
  try { localStorage.setItem('innit:data:' + S.code, JSON.stringify(S.d)); } catch (e) {}
  if (DEMO) return;
  syncPending = true; clearTimeout(syncTimer); syncTimer = setTimeout(sync, 1500);
}
async function sync() {
  if (DEMO || !S || !syncPending) return;
  try { await api.rpc('ip_save_state', { p_code: S.code, p_state: S.d }); syncPending = false; } catch (e) { /* offline: try again later */ }
}
window.addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sync(); else if (S && !DEMO) refreshFromServer(); });

function buildContent(profile, items) {
  const base = CONTENT[profile];
  if (!base) return null;
  const C = JSON.parse(JSON.stringify(base));
  ['chunks', 'errors', 'speaking', 'writing', 'videos', 'transforms'].forEach(k => { C[k] = C[k] || []; });
  const map = { video: 'videos', error: 'errors', chunk: 'chunks', speaking: 'speaking', writing: 'writing', transform: 'transforms' };
  (items || []).forEach(it => {
    const k = map[it.kind]; if (!k || !it.data) return;
    const d = Object.assign({}, it.data); d.id = d.id || ('x' + it.id); d.fromTeacher = true;
    const i = C[k].findIndex(x => x.id === d.id);
    if (i >= 0) C[k][i] = d; else C[k].push(d);
  });
  if (window.InnitReport) InnitReport.resolveVideos(C);
  const VAR = (window.INNIT_VARIANTS || {})[profile] || {};
  C.chunks.forEach(c => { const x = VAR[c.id]; if (!x) return; c.alt = (c.alt || []).concat((x.alt || []).filter(a => !(c.alt || []).includes(a))); c.near = (c.near || []).concat(x.near || []); });
  /* each video's key words and ways to say it become practice phrases */
  if (window.InnitReport) C.videos.forEach(v => InnitReport.videoChunks(v).forEach(c => { if (!C.chunks.some(x => x.id === c.id)) C.chunks.push(c); }));
  return C;
}

async function serverLogin(code) {
  if (DEMO) {
    const d = DEMO_CODES[code]; if (!d) return null;
    return { id: 'demo-' + code, profile: d.profile, label: d.label, accessible: !!d.accessible, state: null, approved: [], notes: [], items: [] };
  }
  return await api.rpc('ip_login', { p_code: code });
}

function applySession(code, r) {
  const C = buildContent(r.profile, r.items);
  if (!C) throw new Error('profile');
  let local = null;
  try { local = JSON.parse(localStorage.getItem('innit:data:' + code) || 'null'); } catch (e) {}
  const remote = r.state && r.state.v ? r.state : null;
  let d = blankData();
  if (local && remote) d = (local.updated || 0) >= (remote.updated || 0) ? local : remote;
  else d = local || remote || d;
  d = Object.assign(blankData(), d);
  const demoApproved = DEMO ? (d.demoApproved || []) : [];
  S = { code, id: r.id, profile: r.profile, label: r.label, accessible: !!r.accessible, approved: new Set([...(r.approved || []), ...demoApproved]), notes: r.notes || [], C, d };
  localStorage.setItem('innit:code', code);
  localStorage.setItem('innit:session:' + code, JSON.stringify(r));
  applyLook();
}
async function refreshFromServer() {
  try {
    const r = await serverLogin(S.code); if (!r) return;
    S.approved = new Set(r.approved || []); S.notes = r.notes || [];
    S.C = buildContent(r.profile, r.items) || S.C;
    localStorage.setItem('innit:session:' + S.code, JSON.stringify(r));
    if (!stack.length) renderHome();
  } catch (e) {}
}
function applyLook() {
  const a11y = S.d.set.a11y != null ? S.d.set.a11y : S.accessible;
  document.body.classList.toggle('a11y', !!a11y);
  document.body.classList.toggle('hide-es', S.d.set.es === false);
  const tc = $('meta[name="theme-color"]'); if (tc) tc.content = a11y ? '#0E1116' : '#FBF6EE';
}

/* ---------------- screens ---------------- */
const stack = [];
function openScreen(title, build, opts = {}) {
  const prog = opts.progress ? h('div', { class: 'progress' }, h('i', { style: 'width:0%' })) : null;
  const body = h('div', { class: 'wrap' });
  const scr = h('div', { class: 'screen', role: 'dialog', 'aria-label': title },
    h('div', { class: 'bar' }, h('div', { class: 'in' },
      h('button', { class: 'iconbtn', 'aria-label': 'Back', onclick: () => history.back() }, '←'),
      h('h2', null, title), opts.right || null), prog),
    body);
  document.body.append(scr);
  document.body.style.overflow = 'hidden';
  const ctx = { scr, body, setProgress(p) { if (prog) prog.firstChild.style.width = Math.round(Math.min(1, p) * 100) + '%'; }, onclose: null,
    show(...nodes) { fillEl(body, ...nodes); scr.scrollTop = 0; } };
  stack.push(ctx);
  history.pushState({ s: stack.length }, '');
  build(body, ctx);
  return ctx;
}
window.addEventListener('popstate', () => {
  const ctx = stack.pop(); if (!ctx) return;
  if (ctx.onclose) try { ctx.onclose(); } catch (e) {}
  ctx.scr.remove();
  if (!stack.length) { document.body.style.overflow = ''; if (S) renderHome(); }
});
function closeAll() { while (stack.length) { const c = stack.pop(); if (c.onclose) try { c.onclose(); } catch (e) {} c.scr.remove(); } document.body.style.overflow = ''; }

function modal(build) {
  const sheet = h('div', { class: 'sheet', role: 'dialog' });
  const m = h('div', { class: 'modal', onclick: e => { if (e.target === m) close(); } }, sheet);
  function close() { m.remove(); }
  build(sheet, close);
  document.body.append(m);
  return close;
}

function doneBox(title, sub, onAgain) {
  return h('div', { class: 'done-box' },
    h('div', { class: 'em' }, '🎉'), h('h2', null, title), sub ? h('p', { class: 'muted' }, sub) : null,
    h('div', { class: 'actions', style: 'justify-content:center' },
      onAgain ? h('button', { class: 'btn ghost', onclick: onAgain }, 'More') : null,
      h('button', { class: 'btn', onclick: () => history.back() }, 'Done')));
}

/* ---------------- recorder ---------------- */
const recOK = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
function recorder(opts = {}) {
  const max = opts.max || 180;
  let mr = null, stream = null, chunks = [], t0 = 0, timer = null, blob = null;
  const btn = h('button', { class: 'recbtn', 'aria-label': 'Record' }, '●');
  const time = h('div', { class: 'rectime' }, '0:00');
  const status = h('div', { class: 'small muted' }, opts.label || 'Tap to record');
  const player = h('div');
  const box = h('div', { class: 'rec' }, btn, time, status, player);
  if (!recOK()) { status.textContent = 'This browser can\'t record. Try Chrome or Safari.'; btn.disabled = true; return { el: box, get blob() { return null; } }; }
  async function start() {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { status.textContent = 'Allow the microphone to record.'; return; }
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    const mt = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
    mr = new MediaRecorder(stream, mt ? { mimeType: mt, audioBitsPerSecond: 32000 } : undefined);
    chunks = []; mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      blob = new Blob(chunks, { type: mr.mimeType || mt || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      fillEl(player, h('audio', { controls: true, src: url }));
      status.textContent = 'Listen back. Tap ● to record again.';
      btn.classList.remove('on'); btn.textContent = '●';
      if (opts.onDone) opts.onDone(blob);
    };
    mr.start(); t0 = Date.now(); btn.classList.add('on'); btn.textContent = '■'; status.textContent = 'Recording… tap ■ to stop';
    fillEl(player, );
    timer = setInterval(() => { const s = (Date.now() - t0) / 1000; time.textContent = mmss(s); if (s >= max) stop(); }, 250);
  }
  function stop() { clearInterval(timer); if (mr && mr.state === 'recording') mr.stop(); }
  btn.onclick = () => (mr && mr.state === 'recording') ? stop() : start();
  return { el: box, get blob() { return blob; }, stop };
}
async function sendRecording(itemKey, prompt, blob) {
  if (!blob) return false;
  if (DEMO) { await new Promise(r => setTimeout(r, 400)); return true; }
  if (isDemoSession(S.code, S)) { purgeDemo(); location.reload(); return false; }
  const type = (blob.type || 'audio/webm').split(';')[0];
  const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
  const path = S.id + '/' + Date.now() + '-' + itemKey.replace(/[^a-z0-9]+/gi, '-').slice(0, 60) + '.' + ext;
  await api.upload(path, blob, type);
  await api.rpc('ip_add_recording', { p_code: S.code, p_item_key: itemKey, p_prompt: (prompt || '').slice(0, 500), p_path: path });
  return true;
}
function sendButton(label, getItems, onSent) {
  const b = h('button', { class: 'btn coral block' }, label);
  b.onclick = async () => {
    const items = getItems().filter(x => x.blob);
    if (!items.length) { toast('Record first.'); return; }
    b.disabled = true; b.textContent = 'Sending…';
    try { for (const it of items) await sendRecording(it.key, it.prompt, it.blob); b.textContent = 'Sent ✓'; toast('Sent to your teacher ✓'); onSent && onSent(); }
    catch (e) { b.disabled = false; b.textContent = label; toast('Couldn\'t send. Check your connection and try again.', 3500); }
  };
  return b;
}

/* ---------------- chunks (spaced repetition) ---------------- */
function chunkDue() {
  const t = today(); const C = S.C;
  return C.chunks.filter(c => S.d.srs[c.id] && S.d.srs[c.id].due <= t).sort((a, b) => S.d.srs[a.id].due < S.d.srs[b.id].due ? -1 : 1);
}
function chunkNew() { return S.C.chunks.filter(c => !S.d.srs[c.id] && (!c.video || (S.d.vid[c.video] && S.d.vid[c.video].opened))); }
function startChunks(n = 8, only) {
  const due = chunkDue();
  const maxNew = S.C.glossES ? 4 : 6;
  let queue = only ? only.slice(0, n) : due.slice(0, n);
  if (!only && queue.length < n) queue = queue.concat(chunkNew().slice(0, Math.min(maxNew, n - queue.length)));
  queue = queue.map(c => ({ c, again: false }));
  const total = queue.length;
  openScreen('Chunks', (body, ctx) => {
    if (!total) { ctx.show(doneBox('Nothing to review now', 'You\'re up to date. Come back tomorrow.')); return; }
    let doneN = 0;
    function next() {
      ctx.setProgress(doneN / total);
      const item = queue.shift();
      if (!item) { logToday().chunks = (logToday().chunks || 0) + doneN; save(); ctx.show(doneBox('Chunks done!', doneN + ' phrases practised. I\'ll bring them back at the right time.', () => { history.back(); setTimeout(() => startChunks(n), 50); })); return; }
      const c = item.c; const isNew = !S.d.srs[c.id];
      const input = h('input', { class: 'text', placeholder: 'Type it (optional)', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
      const reveal = h('div');
      const showBtn = h('button', { class: 'btn block', onclick: show }, 'Show the English');
      input.addEventListener('keydown', e => { if (e.key === 'Enter') show(); });
      const mic = micButton('Say it', alts => { const top = bestAlt(alts, [c.en].concat(c.alt || []), { near: c.near }); input.value = top.text; heard = true; show(); });
      let heard = false;
      ctx.show(
        h('div', { class: 'row' }, isNew ? h('span', { class: 'pill amber' }, 'New') : h('span', { class: 'pill' }, 'Review'), c.tag ? h('span', { class: 'pill gray' }, c.tag) : null),
        h('div', { class: 'label' }, 'How do you say this in English?'),
        h('div', { class: 'prompt' }, c.es),
        c.cue ? h('div', { class: 'hint' }, c.cue) : null,
        h('p', { class: 'muted small' }, mic ? 'Say it out loud: tap 🎤 and I\'ll listen. Or type it.' : 'Say it out loud first. Then type it or just check.'),
        mic ? h('div', { class: 'actions', style: 'margin:0 0 10px' }, mic) : null,
        input, h('div', { style: 'height:12px' }), showBtn, reveal);
      setTimeout(() => input.focus({ preventScroll: true }), 50);
      function show() {
        if (!showBtn.isConnected) return;
        showBtn.remove(); input.disabled = true; if (mic) mic.remove();
        const typed = input.value.trim();
        const r = typed ? judge(typed, [c.en].concat(c.alt || []), { near: c.near }) : null;
        const g = r ? { ok: 2, almost: 1, no: 0 }[r.v] : null;
        const alts = (c.alt || []).slice(0, 3);
        fillEl(reveal, 
          heard ? h('p', { class: 'small muted', style: 'margin:0' }, 'I heard: “' + typed + '”') : null,
          r ? verdictEl(r) : null,
          h('div', { class: 'answer' }, c.en, alts.length ? h('span', { class: 'alt' }, 'Also: ' + alts.join(' · ')) : null),
          modelAudio(c.id),
          c.ex ? h('p', null, h('b', null, 'Example: '), c.ex) : null,
          c.note ? h('div', { class: 'why' }, c.note) : null,
          r ? h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: () => grade(g) }, 'Next →'))
            : [h('div', { class: 'label' }, 'Did you say it right?'),
              h('div', { class: 'grade' },
                h('button', { class: 'g1', onclick: () => grade(0) }, 'Again'),
                h('button', { class: 'g2', onclick: () => grade(1) }, 'Almost'),
                h('button', { class: 'g3', onclick: () => grade(2) }, 'Got it'))]);
        reveal.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      function grade(g) {
        const st = S.d.srs[c.id] || { b: 0, due: today() };
        if (g === 0) { st.b = 0; st.due = today(); if (!item.again) { item.again = true; queue.push(item); } else doneN++; }
        else { st.b = g === 2 ? Math.min(st.b + 1, LEITNER.length - 1) : Math.max(st.b, 1); st.due = addDays(today(), Math.max(1, LEITNER[st.b])); doneN++; }
        st.f = st.f || today(); S.d.srs[c.id] = st; save(); next();
      }
    }
    next();
  }, { progress: true });
}

/* ---------------- errors and the level path ---------------- */
function errState(id) { return (S.d.err[id] = S.d.err[id] || { r: 0, w: 0, l: false, s: null }); }
function errApproved(id) { return S.approved.has('err:' + id); }
function errResolved(e) { const st = S.d.err[e.id]; return !!st && st.r >= 2 && st.w >= 2 && st.l && errApproved(e.id); }
function errPractised(e) { const st = S.d.err[e.id]; return !!st && st.r >= 1 && st.w >= 1; }
function stages() { const n = Math.max(1, ...S.C.errors.map(e => e.stage || 1)); return Array.from({ length: n }, (_, i) => i + 1); }
function stageErrors(s) { return S.C.errors.filter(e => (e.stage || 1) === s); }
function stageUnlocked(s) {
  if (s <= 1) return true;
  if (!stageUnlocked(s - 1)) return false;
  // the stage before must have been practised in full
  if (!stageErrors(s - 1).every(errPractised)) return false;
  // an error can travel into the next stage, but never into a third one
  if (s - 2 >= 1 && !stageErrors(s - 2).every(errResolved)) return false;
  return true;
}
function currentStage() { let c = 1; for (const s of stages()) if (stageUnlocked(s)) c = s; return c; }
function focusError() {
  const cur = currentStage();
  const pool = S.C.errors.filter(e => (e.stage || 1) <= cur && (e.stage || 1) >= cur - 1 && !errResolved(e));
  pool.sort((a, b) => (a.stage || 1) - (b.stage || 1));
  const t = today();
  return pool.find(e => (S.d.err[e.id] || {}).last !== t) || pool[0] || null;
}
function skillDots(e) {
  const st = S.d.err[e.id] || {};
  return h('div', { class: 'skills', 'aria-label': 'Skills' },
    h('i', { class: st.r >= 2 ? 'on' : '', title: 'Read' }, 'R'),
    h('i', { class: st.w >= 2 ? 'on' : '', title: 'Write' }, 'W'),
    h('i', { class: st.l ? 'on' : '', title: 'Listen' }, 'L'),
    h('i', { class: errApproved(e.id) ? 'on' : st.s ? 'wait' : '', title: 'Speak' }, 'S'));
}
function openPath() {
  openScreen('My mistakes', (body, ctx) => {
    function render() {
      const cur = currentStage();
      const nodes = [
        h('p', null, 'These are the mistakes I hear most from you. Each one is fixed when you get it right in the four skills: ', h('b', null, 'R'), 'ead, ', h('b', null, 'W'), 'rite, ', h('b', null, 'L'), 'isten and ', h('b', null, 'S'), 'peak. I check the speaking myself.'),
        es('Cada error se resuelve cuando lo hacés bien en las cuatro habilidades. El speaking lo apruebo yo.')
      ];
      for (const s of stages()) {
        const open = stageUnlocked(s);
        const list = stageErrors(s);
        const carried = s === cur && s > 1 ? stageErrors(s - 1).filter(e => !errResolved(e)) : [];
        const resolvedN = list.filter(errResolved).length;
        nodes.push(h('div', { class: 'stage' + (s === cur ? ' current' : '') + (open ? '' : ' locked') },
          h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, 'Stage ' + s), h('span', { class: 'spacer' }),
            open ? h('span', { class: 'pill' + (resolvedN === list.length ? '' : ' gray') }, resolvedN + '/' + list.length + ' fixed') : h('span', { class: 'pill gray' }, '🔒 Locked')),
          !open ? h('p', { class: 'small muted', style: 'margin:.4em 0 0' }, 'Practise the stage before (read and write each mistake) and fix every mistake from two stages back to open this one.') : null,
          open ? [...carried.map(e => errRow(e, true)), ...list.map(e => errRow(e, false))] : null));
      }
      ctx.show(...nodes);
    }
    function errRow(e, carried) {
      return h('button', { class: 'err-row', style: 'width:100%;text-align:left', onclick: () => openError(e, render) },
        h('div', { style: 'flex:1' }, h('b', null, e.title), carried ? h('span', { class: 'pill amber', style: 'margin-left:6px' }, 'from last stage') : null,
          errResolved(e) ? h('span', { class: 'pill', style: 'margin-left:6px' }, '✓ fixed') : null),
        skillDots(e));
    }
    render();
    ctx.onclose = null;
  });
}
function openError(e, onBack) {
  openScreen(e.title, (body, ctx) => {
    ctx.onclose = () => { onBack && setTimeout(onBack, 0); };
    function overview() {
      const st = errState(e.id);
      const skillBtn = (key, label, sub, done, fn) => h('button', { class: 'tile', onclick: fn },
        h('span', { class: 'ic', style: 'background:' + (done ? 'var(--teal-s)' : 'var(--amber-s)') }, done ? '✓' : key),
        h('b', null, label), h('small', null, sub));
      ctx.show(
        h('div', { class: 'row' }, h('span', { class: 'pill' }, 'Stage ' + (e.stage || 1)), errResolved(e) ? h('span', { class: 'pill' }, '✓ fixed') : null),
        h('div', { class: 'label' }, 'Not like this'),
        e.wrong.slice(0, 2).map(w => h('div', { class: 'wrong' }, h('span', { class: 'mark' }, '✗'), h('span', null, w))),
        h('div', { class: 'label' }, 'Like this'),
        e.right.slice(0, 3).map(w => h('div', { class: 'right' }, h('span', { class: 'mark' }, '✓'), h('span', null, w))),
        e.hint ? h('div', { class: 'hint' }, e.hint) : null,
        e.why ? h('div', { class: 'why' }, e.why) : null,
        h('div', { class: 'label' }, 'Fix it in the four skills'),
        h('div', { class: 'grid' },
          skillBtn('R', 'Read', st.r >= 2 ? 'Done' : 'Spot the mistake · ' + Math.min(st.r, 2) + '/2', st.r >= 2, readQ),
          skillBtn('W', 'Write', st.w >= 2 ? 'Done' : 'Say it in English · ' + Math.min(st.w, 2) + '/2', st.w >= 2, writeQ),
          skillBtn('L', 'Listen', st.l ? 'Done' : 'Record, listen, check', st.l, listenQ),
          skillBtn('S', 'Speak', errApproved(e.id) ? 'Approved by your teacher' : st.s ? 'Sent · waiting for your teacher' : 'Answer and send it', errApproved(e.id), speakQ)));
    }
    function mark() { const st = errState(e.id); st.last = today(); logToday().error = true; save(); }
    function readQ() {
      const wrong = e.wrong[Math.floor(Math.random() * e.wrong.length)];
      const rights = shuffle(e.right).slice(0, 2);
      const raw = [{ t: wrong, bad: true }, ...rights.map(t => ({ t, bad: false }))];
      const opts = placeOrder(raw.length, 0).map(i => raw[i]);
      const fb = h('div');
      const btns = opts.map(o => h('button', { class: 'choice', onclick: () => pick(o) }, o.t));
      function pick(o) {
        btns.forEach((b, i) => { b.disabled = true; if (opts[i].bad) b.classList.add(o.bad ? 'ok' : 'no'); });
        const st = errState(e.id);
        if (o.bad) { st.r++; mark(); }
        const fix = e.right[e.wrong.indexOf(wrong)] || e.right[0];
        fillEl(fb, 
          o.bad ? h('div', { class: 'right' }, h('span', { class: 'mark' }, '✓'), 'Well spotted!') : h('div', { class: 'wrong' }, h('span', { class: 'mark' }, '✗'), 'Not that one. Look at the one in red.'),
          h('div', { class: 'answer' }, fix),
          h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: errState(e.id).r >= 2 ? overview : readQ }, errState(e.id).r >= 2 ? 'Done ✓' : 'Next'), h('button', { class: 'btn ghost', onclick: overview }, 'Back')));
      }
      ctx.show(h('div', { class: 'label' }, 'Read · ' + Math.min(errState(e.id).r, 2) + '/2'), h('div', { class: 'prompt big' }, 'Which sentence has a mistake?'), es('¿Cuál tiene un error?'), h('div', { class: 'choices' }, btns), fb);
    }
    function writeQ() {
      const items = e.write || [];
      if (!items.length) { errState(e.id).w = 2; save(); overview(); return; }
      const st = errState(e.id);
      const it = items[st.w % items.length];
      const input = h('textarea', { style: 'min-height:90px', placeholder: 'Write it in English', autocapitalize: 'sentences', spellcheck: 'false' });
      const fb = h('div');
      const btn = h('button', { class: 'btn block', onclick: check }, 'Check');
      function check() {
        const r = judge(input.value, it.a); r.ok = r.v === 'ok';
        btn.remove();
        if (r.ok) { st.w++; mark(); }
        fillEl(fb, 
          verdictEl(r),
          h('div', { class: 'answer' }, it.a[0], it.a.length > 1 ? h('span', { class: 'alt' }, 'Also: ' + it.a.slice(1).join(' · ')) : null),
          h('div', { class: 'actions' },
            h('button', { class: 'btn', onclick: st.w >= 2 ? overview : writeQ }, st.w >= 2 ? 'Done ✓' : r.ok ? 'Next' : 'Try another'),
            h('button', { class: 'btn ghost', onclick: overview }, 'Back')));
      }
      const wmic = micButton('Say it first', alts => { const top = bestAlt(alts, it.a); input.value = top.text; });
      ctx.show(h('div', { class: 'label' }, 'Write · ' + Math.min(st.w, 2) + '/2'), h('div', { class: 'prompt big' }, it.es), h('p', { class: 'muted small' }, wmic ? 'Say it out loud, then check what I wrote. Or type it.' : 'Write it in English.'), wmic ? h('div', { class: 'actions', style: 'margin:0 0 10px' }, wmic) : null, input, h('div', { style: 'height:10px' }), btn, fb);
      setTimeout(() => input.focus({ preventScroll: true }), 50);
    }
    function listenQ() {
      const sentence = e.right[0];
      const rec = recorder({ label: 'Record yourself', max: 30 });
      const yes = h('button', { class: 'btn', onclick: () => { errState(e.id).l = true; mark(); toast('Listening ✓'); overview(); } }, 'Yes, it matched');
      const no = h('button', { class: 'btn ghost', onclick: () => toast('Read the sentence again, slowly, and record again.') }, 'Not yet');
      const ref = h('ul', { class: 'check' }, ['I said every word of the sentence', 'I said the endings (-s, -ed) clearly', e.listenFor ? 'I said the part in “Listen for” right' : 'I didn\'t add or change any word'].map(t => { const li = h('li', { onclick: () => li.classList.toggle('on'), style: 'cursor:pointer' }, t); return li; }));
      const howTo = h('p', null, 'Read it out loud and record it. Then play your recording and compare it with the sentence, word by word.');
      const model = modelAudio('err-' + e.id, () => fillEl(howTo, 'Listen to me first. Then record yourself and compare: do you sound the same?'));
      ctx.show(
        h('div', { class: 'label' }, 'Listen'),
        howTo,
        es('Escuchá el modelo si está, grabate y comparalo con la frase, palabra por palabra.'),
        h('div', { class: 'answer' }, sentence),
        model,
        e.listenFor ? h('div', { class: 'hint' }, 'Listen for: ', h('b', null, e.listenFor)) : null,
        sayCheck(sentence, { label: 'Say it: I\'ll check if I understand you' }),
        rec.el,
        h('div', { class: 'label' }, 'Compare'), ref,
        h('p', null, 'Did your recording match the sentence?'),
        h('div', { class: 'actions' }, yes, no));
    }
    function speakQ() {
      const rec = recorder({ label: 'Answer out loud', max: 120 });
      const st = errState(e.id);
      ctx.show(
        h('div', { class: 'label' }, 'Speak'),
        h('div', { class: 'prompt big' }, e.speak || 'Make three sentences of your own with this.'),
        h('p', { class: 'muted small' }, 'Answer in 3 or 4 sentences. Use the right form. I\'ll listen and approve it.'),
        es('Respondé en 3 o 4 oraciones. Yo lo escucho y lo apruebo.'),
        errApproved(e.id) ? h('div', { class: 'right' }, h('span', { class: 'mark' }, '✓'), 'Your teacher approved this one.') : st.s ? h('div', { class: 'hint' }, 'You already sent one. You can send a new one.') : null,
        rec.el,
        sendButton('Send to my teacher', () => [{ key: 'err:' + e.id, prompt: e.title + ' — ' + (e.speak || ''), blob: rec.blob }], () => { st.s = today(); mark(); setTimeout(overview, 700); }),
        DEMO ? h('button', { class: 'btn ghost block', style: 'margin-top:10px', onclick: () => { S.approved.add('err:' + e.id); (S.d.demoApproved = S.d.demoApproved || []).push('err:' + e.id); st.s = st.s || today(); save(); overview(); } }, 'Demo only: pretend the teacher approved it') : null);
    }
    overview();
  });
}

/* ---------------- sounds ---------------- */
function soundList() { return (S.C.sounds || []).map(k => Object.assign({ key: k }, SOUNDS[k])).filter(s => s.title); }
function nextSound() {
  const list = soundList(); if (!list.length) return null;
  const notDone = list.filter(s => !S.d.snd[s.key]);
  return notDone[0] || list[dayNum() % list.length];
}
function openSounds() {
  openScreen('Sounds', (body, ctx) => {
    const list = soundList();
    ctx.show(
      h('p', null, 'Patterns that help you say words the right way. Learn the rule, play, then say the words.'),
      es('Patrones para pronunciar bien. Mirá la regla, jugá y después decí las palabras.'),
      list.map(s => h('button', { class: 'card', style: 'display:block;width:100%;text-align:left', onclick: () => openSound(s) },
        h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, s.title), h('span', { class: 'spacer' }), S.d.snd[s.key] ? h('span', { class: 'pill' }, '✓ ' + S.d.snd[s.key].best + '%') : h('span', { class: 'pill gray' }, 'New')),
        h('p', { class: 'small muted', style: 'margin:.3em 0 0' }, s.short || ''))));
  });
}
function openSound(s) {
  openScreen(s.title, (body, ctx) => {
    function intro() {
      ctx.show(
        h('div', { class: 'card' }, h('h3', null, 'The rule'), h('p', { html: s.rule }), s.ruleES ? es(s.ruleES) : null),
        s.examples ? [h('div', { class: 'label' }, 'Say them like this'), h('div', { class: 'wordlist' }, s.examples.map(x => h('div', null, h('b', null, x.w), h('span', null, x.r || ''))))] : null,
        h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: play }, 'Play')));
    }
    function play() {
      const items = shuffle(s.items).slice(0, s.rounds || 8);
      let i = 0, score = 0;
      ctx.setProgress(0);
      function round() {
        ctx.setProgress(i / items.length);
        if (i >= items.length) return finish();
        const it = items[i];
        if (s.type === 'sort') sortRound(it); else if (s.type === 'silent') silentRound(it); else if (s.type === 'stress') stressRound(it);
      }
      function after(ok, it) {
        if (ok) score++;
        const fb = h('div', null,
          ok ? h('div', { class: 'right' }, h('span', { class: 'mark' }, '✓'), 'Yes!') : h('div', { class: 'wrong' }, h('span', { class: 'mark' }, '✗'), 'Not this time.'),
          it.r ? h('div', { class: 'resp' }, it.w + '  →  ' + it.r) : null,
          it.note ? h('p', { class: 'small muted', style: 'text-align:center' }, it.note) : null,
          sayCheck(it.w, { words: true, label: 'Say “' + it.w + '”' }),
          h('div', { class: 'actions', style: 'justify-content:center' }, h('button', { class: 'btn', onclick: () => { i++; round(); } }, 'Next')));
        body.append(fb); fb.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }
      function sortRound(it) {
        const bs = s.buckets.map(b => h('button', { class: 'bucket', onclick: () => choose(b, bEl(b)) }, b.label, b.sub ? h('div', { class: 'small muted' }, b.sub) : null));
        const bEl = b => bs[s.buckets.indexOf(b)];
        let done = false;
        function choose(b, el) {
          if (done) return; done = true;
          const ok = b.id === it.b;
          el.classList.add(ok ? 'flash-ok' : 'flash-no');
          if (!ok) bEl(s.buckets.find(x => x.id === it.b)).classList.add('flash-ok');
          after(ok, it);
        }
        ctx.show(h('div', { class: 'label' }, s.ask || 'Which sound?'), h('div', { class: 'word' }, it.w), h('div', { class: 'buckets' + (s.buckets.length === 3 ? ' three' : '') }, bs));
      }
      function silentRound(it) {
        const letters = it.w.split('');
        const need = new Set(it.silent); const found = new Set(); let misses = 0, done = false;
        const btns = letters.map((L, k) => h('button', { onclick: () => tap(k) }, L));
        function tap(k) {
          if (done) return;
          if (need.has(k)) { btns[k].classList.add('ok'); found.add(k); if (found.size === need.size) { done = true; after(misses === 0, it); } }
          else { btns[k].classList.add('no'); misses++; if (misses >= 2) { done = true; need.forEach(j => { if (!found.has(j)) btns[j].classList.add('miss'); }); after(false, it); } }
        }
        ctx.show(h('div', { class: 'label' }, 'Tap the letter you don\'t say' + (need.size > 1 ? 's (' + need.size + ')' : '')), es('Tocá la letra muda'), h('div', { class: 'letters' }, btns));
      }
      function stressRound(it) {
        let done = false;
        const btns = it.syl.map((sy, k) => h('button', { onclick: () => { if (done) return; done = true; const ok = k === it.s; btns[k].classList.add(ok ? 'ok' : 'no'); if (!ok) btns[it.s].classList.add('miss'); after(ok, it); } }, sy));
        ctx.show(h('div', { class: 'label' }, 'Tap the strong part'), es('Tocá la sílaba acentuada'), h('div', { class: 'letters' }, btns), it.hintWord ? h('p', { class: 'muted small', style: 'text-align:center' }, it.hintWord) : null);
      }
      function finish() {
        const pct = Math.round(100 * score / items.length);
        const prev = S.d.snd[s.key] || { best: 0 };
        S.d.snd[s.key] = { best: Math.max(prev.best, pct), last: today() };
        logToday().sound = true; save();
        const sayList = shuffle(s.examples || items).slice(0, 5);
        const rec = recorder({ label: 'Read the five words out loud', max: 45 });
        ctx.show(
          h('div', { class: 'done-box' }, h('div', { class: 'em' }, pct >= 80 ? '🎉' : '💪'), h('h2', null, score + ' / ' + items.length), h('p', { class: 'muted' }, pct >= 80 ? 'Great ear!' : 'Good practice. Play again tomorrow.')),
          h('div', { class: 'label' }, 'Now say them'),
          SR ? h('p', { class: 'small muted' }, 'Tap 🎤 and say each word. I\'ll tell you if I understood it.') : null,
          h('div', { class: 'wordlist' }, sayList.map(x => h('div', null, h('b', null, x.w), h('span', null, x.r || ''), sayCheck(x.w, { words: true, label: '' })))),
          SR ? null : rec.el,
          h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: play }, 'Play again'), h('button', { class: 'btn', onclick: () => history.back() }, 'Done')));
      }
      round();
    }
    intro();
  }, { progress: true });
}

/* ---------------- transform (say it another way, word formation) ---------------- */
function startTransforms(n = 6) {
  const t = today(); const all = S.C.transforms || [];
  const due = all.filter(x => S.d.tr[x.id] && S.d.tr[x.id].due <= t);
  const fresh = all.filter(x => !S.d.tr[x.id]);
  const queue = due.concat(fresh).slice(0, n);
  openScreen('Say it another way', (body, ctx) => {
    if (!queue.length) { ctx.show(doneBox('All done for now', 'Come back tomorrow for more.')); return; }
    let i = 0, score = 0;
    function next() {
      ctx.setProgress(i / queue.length);
      if (i >= queue.length) { logToday().transform = true; save(); ctx.show(doneBox(score + ' / ' + queue.length, 'The ones you missed come back soon.')); return; }
      const it = queue[i];
      const input = h('input', { class: 'text', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: it.type === 'wf' ? 'Write the word' : 'Write the missing part' });
      const fb = h('div');
      const btn = h('button', { class: 'btn block', onclick: check }, 'Check');
      input.addEventListener('keydown', ev => { if (ev.key === 'Enter' && btn.isConnected) check(); });
      function check() {
        const r = judge(input.value, it.a, { strict: it.type === 'wf' }); r.ok = r.v === 'ok';
        btn.remove(); input.disabled = true;
        const st = S.d.tr[it.id] || { b: 0 };
        if (r.ok) { score++; st.b = Math.min(st.b + 1, LEITNER.length - 1); st.due = addDays(t, Math.max(1, LEITNER[st.b])); }
        else { st.b = 0; st.due = addDays(t, 1); }
        S.d.tr[it.id] = st; save();
        fillEl(fb, 
          verdictEl(r),
          it.type !== 'wf' && (it.before || it.after) ? h('p', { class: 'small muted' }, 'Now say the whole sentence out loud.') : null,
          it.type !== 'wf' && (it.before || it.after) ? sayCheck((it.before || '') + ' ' + it.a[0] + ' ' + (it.after || ''), { label: 'Say it' }) : null,
          h('div', { class: 'answer' }, it.a[0], it.a.length > 1 ? h('span', { class: 'alt' }, 'Also: ' + it.a.slice(1).join(' · ')) : null),
          it.why ? h('div', { class: 'why' }, it.why) : null,
          h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { i++; next(); } }, 'Next')));
      }
      const parts = [];
      parts.push(h('div', { class: 'label' }, it.inst || (it.type === 'wf' ? 'Change the word to fit the sentence' : 'Say the same thing another way')));
      if (it.prompt) parts.push(h('div', { class: 'prompt big' }, it.prompt));
      if (it.key) parts.push(h('div', { class: 'row' }, h('span', { class: 'pill violet', style: 'font-size:1rem;padding:5px 14px' }, it.key)));
      if (it.before || it.after) parts.push(h('p', { class: 'big', style: 'margin-top:12px' }, it.before || '', h('b', { style: 'color:var(--teal-d)' }, ' ____ '), it.after || ''));
      if (it.es) parts.push(es(it.es));
      parts.push(input, h('div', { style: 'height:10px' }), btn, fb);
      ctx.show(...parts);
      setTimeout(() => input.focus({ preventScroll: true }), 50);
    }
    next();
  }, { progress: true });
}

/* ---------------- speaking (task, two takes, sent to the teacher) ---------------- */
function nextOf(list, doneMap) { if (!list.length) return null; return list.find(x => !doneMap[x.id]) || list[dayNum() % list.length]; }
function openSpeakingList() {
  openScreen('Speaking', () => {
    const ctx = stack[stack.length - 1];
    ctx.show(
      h('p', null, 'Each task has a goal. Record a first take, listen, improve it, and record a second take. Both come to me.'),
      es('Cada tarea tiene un objetivo. Grabás una primera toma, te escuchás, mejorás y grabás la segunda. Las dos me llegan a mí.'),
      S.C.speaking.map(t => h('button', { class: 'card', style: 'display:block;width:100%;text-align:left', onclick: () => openSpeaking(t) },
        h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, t.title), h('span', { class: 'spacer' }), S.d.spk[t.id] ? h('span', { class: 'pill' }, '✓ sent') : null),
        h('p', { class: 'small muted', style: 'margin:.3em 0 0' }, t.goal || ''))));
  });
}
function openSpeaking(t) {
  openScreen(t.title, (body, ctx) => {
    let take1 = null, take2 = null;
    function step1() {
      const rec = recorder({ label: 'Take 1', max: t.max || 120, onDone: b => { take1 = b; nextBtn.disabled = false; } });
      const nextBtn = h('button', { class: 'btn block', disabled: true, onclick: step2 }, 'Listen and improve →');
      ctx.show(
        h('div', { class: 'card teal' }, h('div', { class: 'label', style: 'color:#D6EEEA;margin-top:0' }, 'Your task'), h('p', { class: 'big', style: 'margin:0' }, t.task), es(t.taskES)),
        t.steps ? [h('div', { class: 'label' }, 'Plan it'), h('ul', { class: 'check' }, t.steps.map(s => h('li', null, s)))] : null,
        t.useful ? [h('div', { class: 'label' }, 'Try to use'), h('div', { class: 'chips' }, t.useful.map(u => { const c = h('button', { class: 'chip', onclick: () => c.classList.toggle('on') }, u); return c; }))] : null,
        h('div', { class: 'label' }, 'Take 1'), rec.el, nextBtn);
    }
    function step2() {
      const checks = t.check || ['I answered the task', 'I used at least 3 phrases from the list', 'I used connectors (first, then, because, so, but…)', 'I corrected myself when I heard a mistake'];
      const rec = recorder({ label: 'Take 2: the better one', max: t.max || 120, onDone: b => { take2 = b; } });
      ctx.show(
        h('div', { class: 'label' }, 'Listen to take 1'),
        take1 ? h('audio', { controls: true, src: URL.createObjectURL(take1) }) : null,
        h('div', { class: 'label' }, 'Check yourself'),
        h('ul', { class: 'check' }, checks.map(c => { const li = h('li', { onclick: () => li.classList.toggle('on'), style: 'cursor:pointer' }, c); return li; })),
        t.better ? h('div', { class: 'hint' }, h('b', null, 'Make it better: '), t.better) : null,
        h('div', { class: 'label' }, 'Take 2'), rec.el,
        sendButton('Send both takes to my teacher', () => [
          { key: 'spk:' + t.id + ':1', prompt: t.title + ' (take 1) — ' + t.task, blob: take1 },
          { key: 'spk:' + t.id + ':2', prompt: t.title + ' (take 2) — ' + t.task, blob: take2 }],
          () => { S.d.spk[t.id] = { sent: today() }; logToday().speak = true; save(); setTimeout(() => ctx.show(doneBox('Sent!', 'I\'ll listen to both takes and tell you how it went in class.')), 600); }));
    }
    step1();
  });
}

/* ---------------- writing (two rounds, checked inside the app) ---------------- */
async function languageTool(text) {
  const body = new URLSearchParams({ text, language: S.C.ltLanguage || 'en-US', enabledOnly: 'false' });
  const r = await fetch(LT_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body });
  if (!r.ok) throw new Error('lt ' + r.status);
  const j = await r.json();
  return j.matches || [];
}
function tolerantFilter(m) {
  const cat = (m.rule && m.rule.category && m.rule.category.id) || '';
  const id = (m.rule && m.rule.id) || '';
  if (['CASING', 'PUNCTUATION', 'TYPOGRAPHY'].includes(cat)) return false;
  if (/CONTRACTION|APOS|UPPERCASE|LOWERCASE|COMMA|WHITESPACE|DOUBLE_PUNCT|SENTENCE_START|PUNCTUATION/.test(id)) return false;
  return true;
}
async function analyse(text) {
  const out = []; let ltOK = true;
  try {
    let ms = await languageTool(text);
    if (S.C.tolerant) ms = ms.filter(tolerantFilter);
    ms = ms.filter(m => !(m.rule && m.rule.issueType === 'style' && S.C.glossES));
    ms.forEach(m => out.push({ o: m.offset, l: m.length, msg: m.message, sug: (m.replacements || []).slice(0, 3).map(r => r.value), src: 'lt' }));
  } catch (e) { ltOK = false; }
  for (const p of (S.C.patterns || [])) {
    let re; try { re = new RegExp(p.re, 'gi'); } catch (e) { continue; }
    let m; while ((m = re.exec(text))) { out.push({ o: m.index, l: m[0].length, msg: p.msg, sug: p.sug ? [m[0].replace(new RegExp(p.re, 'i'), p.sug)] : [], src: 'innit' }); if (!re.global) break; if (m[0].length === 0) re.lastIndex++; }
  }
  out.sort((a, b) => a.o - b.o || (a.src === 'innit' ? -1 : 1));
  const clean = [];
  for (const m of out) { const last = clean[clean.length - 1]; if (last && m.o < last.o + last.l) continue; clean.push(m); }
  const low = text.toLowerCase();
  const bank = S.C.writingBank || { connectors: [], chunks: [] };
  const usedConn = (bank.connectors || []).filter(c => hasPhrase(low, c));
  const usedChunks = (bank.chunks || []).filter(c => hasPhrase(low, c));
  return { issues: clean, ltOK, usedConn, usedChunks };
}
function hasPhrase(low, p) { const k = p.toLowerCase().replace(/\.\.\.|…/g, '').trim(); return k && new RegExp('(^|[^a-z])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(low); }
function renderText(text, issues, good) {
  const box = h('div', { class: 'textview' });
  const marks = issues.map((m, i) => ({ o: m.o, l: m.l, n: i + 1, bad: true }));
  const low = text.toLowerCase();
  (good || []).forEach(p => { const k = p.toLowerCase().replace(/\.\.\.|…/g, '').trim(); const i = low.indexOf(k); if (i >= 0 && !marks.some(m => i < m.o + m.l && m.o < i + k.length)) marks.push({ o: i, l: k.length, good: true }); });
  marks.sort((a, b) => a.o - b.o);
  let pos = 0;
  for (const m of marks) {
    if (m.o < pos) continue;
    box.append(text.slice(pos, m.o));
    const mk = h('mark', { class: m.good ? 'good' : '' }, text.substr(m.o, m.l));
    box.append(mk); if (m.n) box.append(h('sup', null, m.n));
    pos = m.o + m.l;
  }
  box.append(text.slice(pos));
  return box;
}
function openWritingList() {
  openScreen('Writing', (body, ctx) => {
    ctx.show(
      h('p', null, 'Write, check it here, improve it, and send me both versions. The app keeps what\'s right and shows you what to fix.'),
      es('Escribís, lo corregís acá, lo mejorás y me mandás las dos versiones.'),
      S.C.writing.map(t => h('button', { class: 'card', style: 'display:block;width:100%;text-align:left', onclick: () => openWriting(t) },
        h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, t.title), h('span', { class: 'spacer' }), S.d.wr[t.id] && S.d.wr[t.id].sent ? h('span', { class: 'pill' }, '✓ sent') : S.d.wr[t.id] ? h('span', { class: 'pill amber' }, 'draft') : null),
        h('p', { class: 'small muted', style: 'margin:.3em 0 0' }, (t.min ? t.min + '–' + (t.max || t.min * 2) + ' words · ' : '') + (t.goal || '')))));
  });
}
function openWriting(t) {
  openScreen(t.title, (body, ctx) => {
    const st = (S.d.wr[t.id] = S.d.wr[t.id] || {});
    const bank = S.C.writingBank || {};
    function taskCard() {
      return h('div', { class: 'card teal' }, h('div', { class: 'label', style: 'color:#D6EEEA;margin-top:0' }, 'Your task'), h('p', { class: 'big', style: 'margin:0' }, t.task), es(t.taskES),
        t.min ? h('p', { class: 'small', style: 'margin:.6em 0 0;color:#D6EEEA' }, t.min + '–' + (t.max || t.min * 2) + ' words') : null);
    }
    function bankChips(ta) {
      const list = (t.useful || []).concat(shuffle(bank.connectors || []).slice(0, 4));
      return h('div', { class: 'chips' }, list.map(p => h('button', { class: 'chip', title: 'Add to your text', onclick: () => { const s = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, s) + (s && !/\s$/.test(ta.value.slice(0, s)) ? ' ' : '') + p.replace(/…|\.\.\./g, '') + ' ' + ta.value.slice(s); ta.dispatchEvent(new Event('input')); ta.focus(); } }, p)));
    }
    function round1() {
      const ta = h('textarea', { placeholder: 'Write here…', spellcheck: 'false', autocapitalize: 'sentences' });
      ta.value = st.r1 || '';
      const wc = h('div', { class: 'small muted' }, words(ta.value) + ' words');
      ta.addEventListener('input', () => { wc.textContent = words(ta.value) + ' words'; st.r1 = ta.value; save(); });
      ctx.show(taskCard(),
        h('div', { class: 'label' }, 'Phrases you can use (tap to add)'), bankChips(ta),
        h('div', { class: 'label' }, 'Round 1'), ta, wc,
        h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: async () => { if (words(ta.value) < 5) { toast('Write a bit more first.'); return; } st.r1 = ta.value; save(); await feedback(1, ta.value); } }, 'Check my writing')));
    }
    async function feedback(round, text) {
      ctx.show(h('div', { class: 'done-box' }, h('div', { class: 'em' }, '🔎'), h('p', null, 'Checking…')));
      const a = await analyse(text);
      if (round === 1) st.issues1 = a.issues.length; else st.issues2 = a.issues.length;
      save();
      const good = a.usedConn.concat(a.usedChunks);
      const unused = shuffle((bank.chunks || []).filter(c => !a.usedChunks.includes(c))).slice(0, 3);
      const unusedConn = shuffle((bank.connectors || []).filter(c => !a.usedConn.includes(c))).slice(0, 2);
      const nodes = [
        h('div', { class: 'row' }, h('span', { class: 'pill' }, 'Round ' + round), round === 2 && st.issues1 != null ? h('span', { class: 'pill' + (a.issues.length < st.issues1 ? '' : ' gray') }, st.issues1 + ' → ' + a.issues.length + ' things to check') : null),
        good.length ? h('div', { class: 'right', style: 'display:block' }, h('b', null, 'What\'s good: '), 'you used ', good.map((g, i) => [i ? ', ' : '', h('i', null, g.replace(/[\s.,;:!?…]+$/, ''))]), '. Keep them!') : null,
        renderText(text, a.issues, good),
        a.issues.length ? h('div', { class: 'label' }, 'Things to check (' + a.issues.length + ')') : h('div', { class: 'right' }, h('span', { class: 'mark' }, '✓'), 'I can\'t find anything to fix. Nice!'),
        a.issues.map((m, i) => h('div', { class: 'fb' }, h('span', { class: 'n' }, i + 1), h('b', null, '“' + text.substr(m.o, m.l).replace(/^[\s.,;:!?]+|[\s,;:]+$/g, '') + '”'), h('div', null, m.msg), m.sug.length ? h('div', { class: 'sug' }, 'Try: ' + m.sug.join(' / ')) : null)),
        (unused.length || unusedConn.length) ? h('div', { class: 'hint' }, h('b', null, 'To sound more natural, try adding: '), unusedConn.concat(unused).join(' · ')) : null,
        !a.ltOK ? h('p', { class: 'small muted' }, 'The grammar checker isn\'t available right now, so I only checked the mistakes I know you make. I\'ll still read everything.') : null
      ];
      if (round === 1) nodes.push(h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: round2 }, 'Round 2: improve it')));
      else nodes.push(h('div', { class: 'actions' },
        h('button', { class: 'btn ghost', onclick: round2 }, 'Edit again'),
        h('button', { class: 'btn coral', onclick: send }, st.sent ? 'Send again' : 'Send both rounds to my teacher')));
      if (t.model && round === 2) nodes.push(h('details', { class: 'card' }, h('summary', { style: 'font-weight:800;cursor:pointer' }, 'See a model text'), h('p', { style: 'white-space:pre-wrap;margin-top:10px' }, t.model)));
      if (S.C.copyForClaude && round === 2) nodes.push(h('button', { class: 'btn ghost block', style: 'margin-top:10px', onclick: copyForClaude }, 'Copy it to ask Claude for deeper feedback'));
      nodes.push(h('p', { class: 'small muted', style: 'margin-top:18px' }, 'Grammar check by ', h('a', { href: 'https://languagetool.org', target: '_blank', rel: 'noopener' }, 'LanguageTool'), '. To check it, your text is sent to LanguageTool\'s servers. Don\'t write private information here.'));
      ctx.show(...nodes);
    }
    function round2() {
      const ta = h('textarea', { spellcheck: 'false' });
      ta.value = st.r2 || st.r1 || '';
      const wc = h('div', { class: 'small muted' }, words(ta.value) + ' words');
      ta.addEventListener('input', () => { wc.textContent = words(ta.value) + ' words'; st.r2 = ta.value; save(); });
      ctx.show(taskCard(),
        h('p', null, 'Fix the things to check and add one or two phrases. Keep what was already good.'), es('Corregí lo marcado y sumá una o dos frases. Lo que estaba bien, dejalo.'),
        h('div', { class: 'label' }, 'Phrases you can use'), bankChips(ta),
        h('div', { class: 'label' }, 'Round 2'), ta, wc,
        h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: async () => { st.r2 = ta.value; save(); await feedback(2, ta.value); } }, 'Check again')));
    }
    async function send() {
      if (DEMO) { st.sent = today(); logToday().write = true; save(); ctx.show(doneBox('Sent!', 'Demo mode: in the real app this goes to your teacher\'s panel.')); return; }
      try { await api.rpc('ip_add_writing', { p_code: S.code, p_task_key: 'wr:' + t.id, p_r1: st.r1 || '', p_r2: st.r2 || '' }); st.sent = today(); logToday().write = true; save(); ctx.show(doneBox('Sent!', 'I\'ll read both rounds and we\'ll look at it in class.')); }
      catch (e) { toast('Couldn\'t send. Check your connection and try again.', 3500); }
    }
    function copyForClaude() {
      const txt = 'Please give me C2-level feedback on this text. Keep what works, point out anything that sounds non-native, and suggest more precise or idiomatic alternatives. Task: ' + t.task + '\n\n' + (st.r2 || st.r1 || '');
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Copied. Paste it in Claude.'), () => toast('Couldn\'t copy.'));
    }
    st.r1 ? (st.r2 != null ? round2() : round1()) : round1();
  });
}

/* ---------------- videos (YouTube, before / while / after) ---------------- */
let ytReady = null;
function loadYT() {
  if (ytReady) return ytReady;
  ytReady = new Promise((res, rej) => {
    if (window.YT && window.YT.Player) return res(window.YT);
    window.onYouTubeIframeAPIReady = () => res(window.YT);
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytReady = null; rej(new Error('yt')); };
    document.head.append(s);
    setTimeout(() => { if (!(window.YT && window.YT.Player)) { ytReady = null; rej(new Error('yt timeout')); } }, 12000);
  });
  return ytReady;
}
function openVideos() {
  openScreen('Videos', (body, ctx) => {
    const vids = S.C.videos;
    if (!vids.length) { ctx.show(h('div', { class: 'done-box' }, h('div', { class: 'em' }, '🎬'), h('h2', null, 'Videos are coming'), h('p', { class: 'muted' }, 'I\'m choosing short videos for you. They\'ll appear here soon.'), es('Estoy eligiendo videos cortos para vos. Van a aparecer acá.'))); return; }
    ctx.show(
      h('p', null, 'Short real videos. Before you watch, learn the key words. While you watch, answer. After, say it in your own words.'),
      es('Videos cortos reales: antes, mientras y después de mirar.'),
      [...new Set(vids.map(v => v.theme || 'More videos'))].map(th => [h('div', { class: 'label' }, th + ' · ' + vids.filter(v => (v.theme || 'More videos') === th).length),
        vids.filter(v => (v.theme || 'More videos') === th).map(v => h('button', { class: 'card', style: 'display:block;width:100%;text-align:left', onclick: () => openVideo(v) },
          h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, v.title), h('span', { class: 'spacer' }), S.d.vid[v.id] && S.d.vid[v.id].done ? h('span', { class: 'pill' }, '✓') : S.d.vid[v.id] && S.d.vid[v.id].opened ? h('span', { class: 'pill amber' }, 'started') : null),
          h('p', { class: 'small muted', style: 'margin:.3em 0 0' }, [v.minutes ? v.minutes + ' min' : null, v.topic].filter(Boolean).join(' · '))))]));
  });
}
function openVideo(v) {
  openScreen(v.title, (body, ctx) => {
    const st = (S.d.vid[v.id] = S.d.vid[v.id] || {});
    if (!st.opened) { st.opened = today(); save(); }
    const vChunks = S.C.chunks.filter(c => c.video === v.id);
    let player = null, segTimer = null, tab = 'before';
    const playerBox = h('div', { class: 'yt' }, h('div', { id: 'ytp-' + v.id }));
    const content = h('div');
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    const tabDef = [['before', 'Before'], ['while', 'While'], ['after', 'After']];
    function drawTabs() { fillEl(tabs, ...tabDef.map(([k, l]) => h('button', { class: tab === k ? 'on' : '', role: 'tab', onclick: () => { tab = k; drawTabs(); draw(); } }, l))); }
    ctx.show(playerBox, tabs, content);
    drawTabs();
    ctx.onclose = () => { clearInterval(segTimer); try { player && player.destroy(); } catch (e) {} };
    /* YouTube only plays inside the app when the app is opened from a web address (https).
       Opened as a file on a computer, YouTube refuses it (error 153), so we show a link instead. */
    const LOCAL = !/^https?:$/.test(location.protocol);
    const ytUrl = sec => 'https://www.youtube.com/watch?v=' + v.yt + (sec ? '&t=' + Math.floor(sec) + 's' : '');
    const ytLink = (txt, sec) => h('a', { class: 'btn sm white', href: ytUrl(sec), target: '_blank', rel: 'noopener' }, txt);
    function fallbackBox(msg) {
      fillEl(playerBox, h('div', { class: 'yt-fb', style: 'background-image:url(https://i.ytimg.com/vi/' + v.yt + '/hqdefault.jpg)' },
        h('div', { class: 'yt-fb-in' }, ytLink('▶ Watch on YouTube', v.start || 0), h('p', { class: 'small', style: 'margin:.6em 0 0' }, msg))));
    }
    if (LOCAL) fallbackBox('In this test copy the video opens on YouTube. In the app online, it plays here.');
    else loadYT().then(YT => {
      player = new YT.Player('ytp-' + v.id, { videoId: v.yt, host: 'https://www.youtube.com',
        playerVars: { start: v.start || 0, end: v.end || undefined, rel: 0, modestbranding: 1, playsinline: 1, cc_load_policy: v.cc ? 1 : 0, cc_lang_pref: 'en', origin: location.origin, widget_referrer: location.href },
        events: { onError: () => { player = null; fallbackBox('This video can\'t play inside the app. Watch it on YouTube and come back.'); } } });
    }).catch(() => fallbackBox('The video can\'t load right now. Check your connection.'));
    function seek(sec, to) {
      if (LOCAL || (!player && document.querySelector('#ytp-' + v.id) == null)) { window.open(ytUrl(sec), '_blank', 'noopener'); return; }
      if (!player || !player.seekTo) { toast('The video is still loading.'); return; }
      clearInterval(segTimer); player.seekTo(sec, true); player.playVideo();
      playerBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (to) segTimer = setInterval(() => { try { if (player.getCurrentTime() >= to) { player.pauseVideo(); clearInterval(segTimer); } } catch (e) {} }, 200);
    }
    function draw() {
      const pre = v.pre || {}, aft = v.after || {};
      if (tab === 'before') {
        const ta = h('textarea', { style: 'min-height:80px', placeholder: 'Write or say your guess' }); ta.value = st.predict || '';
        ta.addEventListener('input', () => { st.predict = ta.value; save(); });
        const pmic = micButton('Say your guess', alts => { ta.value = (ta.value ? ta.value + ' ' : '') + alts[0]; st.predict = ta.value; save(); });
        fillEl(content, 
          pre.why ? h('p', null, pre.why) : null,
          pre.words && pre.words.length ? [h('div', { class: 'label' }, 'Key words and phrases'), h('div', { class: 'vocab' }, pre.words.map(w => h('div', null, h('b', null, w.w), ' — ', w.m, w.es ? es(w.es) : null)))] : null,
          pre.predict ? [h('div', { class: 'label' }, 'Before you watch'), h('p', { class: 'big' }, pre.predict), pmic ? h('p', { class: 'small muted' }, 'Say it out loud first. I\'ll write what I hear.') : null, pmic ? h('div', { class: 'actions', style: 'margin:0 0 8px' }, pmic) : null, ta] : null,
          h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: () => { tab = 'while'; drawTabs(); draw(); } }, 'Watch →')));
      } else if (tab === 'while') {
        const qs = v.while || [];
        st.ans = st.ans || {};
        fillEl(content, 
          h('p', null, 'Watch once without stopping. Then answer. Tap the time to hear that part again.' + (v.approx ? ' The times are close, not exact.' : '')),
          es('Miralo una vez de corrido. Después respondé. Tocá el tiempo para volver a esa parte.'),
          qs.map((q, qi) => {
            const fb = h('div');
            const box = h('div', { class: 'card' }, h('div', { class: 'row' }, q.t != null ? h('button', { class: 'pill', onclick: () => seek(Math.max(0, q.t - (v.approx ? 6 : 2)), v.approx ? null : q.to) }, '▶ ' + (v.approx ? '~' : '') + mmss(q.t)) : null, h('b', null, q.q)));
            if (q.options) {
              st.ord = st.ord || {};
              if (!st.ord[qi] || st.ans[qi] == null) st.ord[qi] = placeOrder(q.options.length, q.a);
              const order = st.ord[qi].map(i => ({ o: q.options[i], i }));
              const btns = order.map(x => h('button', { class: 'choice', onclick: () => pick(x.i) }, x.o));
              function pick(i) { st.ans[qi] = i; save(); btns.forEach((b, k) => { b.disabled = true; if (order[k].i === q.a) b.classList.add('ok'); else if (order[k].i === i) b.classList.add('no'); }); if (q.note) fillEl(fb, h('div', { class: 'why' }, q.note)); }
              box.append(h('div', { class: 'choices' }, btns), fb);
              if (st.ans[qi] != null) setTimeout(() => pick(st.ans[qi]), 0);
            } else {
              const heardEl = h('div');
              const r = h('button', { class: 'btn ghost sm', onclick: () => r.replaceWith(h('div', { class: 'answer' }, q.a)) }, 'Show answer');
              const amic = micButton('Answer out loud', alts => fillEl(heardEl, h('p', { class: 'small muted', style: 'margin:.5em 0 0' }, 'I heard: “' + alts[0] + '”. Now compare with the answer.')));
              box.append(h('div', { class: 'actions', style: 'margin-top:10px' }, amic, r), heardEl);
            }
            return box;
          }),
          h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: () => { tab = 'after'; drawTabs(); draw(); } }, 'After you watch →')));
      } else {
        const shadowRecs = (aft.shadow || []).map(() => null);
        const retell = recorder({ label: 'Tell it in your own words', max: 120 });
        fillEl(content, 
          aft.ways && aft.ways.length ? [h('div', { class: 'label' }, 'Ways to say it'), aft.ways.map(w => h('div', { class: 'card', style: 'padding:12px 14px;margin:8px 0' }, w.from ? h('div', { class: 'small muted' }, 'Instead of: ' + w.from) : null, h('b', null, w.say), w.ex ? h('div', { class: 'small' }, w.ex) : null))] : null,
          vChunks.length ? h('div', { class: 'card', style: 'background:var(--violet-s);border:0' }, h('b', null, vChunks.length + ' phrases from this video'), h('p', { class: 'small', style: 'margin:.3em 0 .7em' }, 'Practise them now. They also come back in Chunks over the next days.'), h('button', { class: 'btn sm', onclick: () => startChunks(vChunks.length, vChunks) }, 'Practise the phrases')) : null,
          aft.shadow && aft.shadow.length ? [h('div', { class: 'label' }, 'Repeat short parts'), h('p', { class: 'small muted' }, 'Play the line, then say it at the same speed and with the same music. Record and compare.' + (v.approx ? ' The part starts a few seconds early: listen for the line.' : '')), es('Escuchá la frase y repetila igual: misma velocidad y misma entonación.'),
            aft.shadow.map((s, i) => { const r = recorder({ label: 'Say it like them', max: 20 }); shadowRecs[i] = r; return h('div', { class: 'card' }, h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => seek(s.from, s.to) }, '▶ Play'), h('b', { style: 'flex:1' }, s.text)), sayCheck(s.text, { label: 'Say it' }), r.el); })] : null,
          v.transcript ? h('details', { class: 'card transcript' }, h('summary', null, 'Read the transcript'), h('div', { class: 'small', style: 'white-space:pre-wrap;margin-top:10px' }, v.transcript)) : null,
          h('div', { class: 'label' }, 'Retell'),
          h('p', { class: 'big' }, aft.retell || 'Tell me what the video was about. Use three of the key phrases.'),
          retell.el,
          sendButton('Send to my teacher', () => [{ key: 'vid:' + v.id, prompt: v.title + ' — ' + (aft.retell || 'retell'), blob: retell.blob }], () => { st.done = today(); logToday().video = true; save(); }),
          h('button', { class: 'btn ghost block', style: 'margin-top:10px', onclick: () => { st.done = today(); logToday().video = true; save(); toast('Video done ✓'); history.back(); } }, 'Mark as done without sending'));
      }
    }
    draw();
  });
}

/* ---------------- today's plan ---------------- */
function todayPlan() {
  const L = S.d.log[today()] || {};
  const plan = [];
  const dueN = chunkDue().length, newN = chunkNew().length;
  if (dueN + newN) plan.push({ k: 'chunks', ic: '💬', t: 'Chunks', s: (dueN ? dueN + ' to review' : 'New phrases'), done: (L.chunks || 0) >= Math.min(6, dueN + Math.min(newN, 4)), go: () => startChunks(8) });
  const fe = focusError();
  if (fe) plan.push({ k: 'error', ic: '🎯', t: 'One mistake', s: fe.title, done: !!L.error, go: () => openError(fe) });
  const sn = nextSound();
  if (sn) plan.push({ k: 'sound', ic: '👂', t: 'Sound', s: sn.title, done: !!L.sound, go: () => openSound(sn) });
  const even = dayNum() % 2 === 0;
  const sp = nextOf(S.C.speaking, S.d.spk), wr = nextOf(S.C.writing, Object.fromEntries(Object.entries(S.d.wr).filter(([, v]) => v.sent)));
  /* speaking every day; writing every other day */
  if (sp) plan.push({ k: 'speak', ic: '🎙️', t: 'Speaking', s: sp.title, done: !!L.speak, go: () => openSpeaking(sp) });
  if (wr && (!even || !sp)) plan.push({ k: 'write', ic: '✍️', t: 'Writing', s: wr.title, done: !!L.write, go: () => openWriting(wr) });
  const vid = S.C.videos.find(v => !(S.d.vid[v.id] && S.d.vid[v.id].done));
  if (vid) plan.push({ k: 'video', ic: '🎬', t: 'Video', s: vid.title, done: !!L.video, go: () => openVideo(vid) });
  return plan;
}

/* ---------------- progress report ---------------- */
function openReport(days) {
  openScreen('My progress', (body, ctx) => {
    function draw() {
      const r = InnitReport.build(S.C, S.d, days, today());
      const seg = h('div', { class: 'tabs' }, [[14, '2 weeks'], [30, '1 month']].map(([n, l]) => h('button', { class: days === n ? 'on' : '', onclick: () => { days = n; draw(); } }, l)));
      ctx.show(seg, InnitReport.render(h, r),
        es('Esto es lo que practicaste y aprendiste en estos días.'),
        h('div', { class: 'actions' }, h('button', { class: 'btn ghost block', onclick: () => copyText(InnitReport.toText(r)) }, 'Copy my report')),
        h('p', { class: 'foot' }, 'Your teacher sees this too. We look at it together in class.'));
    }
    draw();
  });
}
function copyText(t) {
  const done = () => toast('Copied ✓');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => fallback());
  else fallback();
  function fallback() { const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = t; document.body.append(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy'); } ta.remove(); }
}

/* ---------------- home ---------------- */
function greeting() { const hr = new Date().getHours(); return hr < 12 ? 'Good morning!' : hr < 19 ? 'Good afternoon!' : 'Good evening!'; }
function streakDays() { const out = []; for (let i = 6; i >= 0; i--) { const d = addDays(today(), -i); const L = S.d.log[d]; out.push(!!(L && Object.keys(L).length)); } return out; }
function renderHome() {
  const app = $('#app');
  const C = S.C;
  const plan = todayPlan();
  const doneN = plan.filter(p => p.done).length;
  const nextItem = plan.find(p => !p.done);
  const weekOn = streakDays();
  const cur = currentStage();
  const fixed = C.errors.filter(errResolved).length;
  const newNotes = (S.notes || []).filter(n => n.note && !S.d.seenNotes.includes(n.key + '|' + n.at));
  const tile = (ic, bg, title, sub, fn, badge) => h('button', { class: 'tile', onclick: fn }, h('span', { class: 'ic', style: 'background:' + bg }, ic), h('b', null, title), h('small', null, sub), badge ? h('span', { class: 'badge pill ' + (badge.c || '') }, badge.t) : null);
  fillEl(app, 
    h('header', { class: 'top' }, h('div', { class: 'in' }, h('div', { class: 'brand' }, h('span', { class: 'dot' }), 'Innit Daily'), h('span', { class: 'spacer' }),
      h('button', { class: 'iconbtn', 'aria-label': 'Settings', onclick: openSettings }, '⚙︎'))),
    h('main', { class: 'wrap' },
      h('div', { class: 'hello' }, h('h1', null, greeting()), h('p', { class: 'muted', style: 'margin:0' }, C.levelLabel || '')),
      installHint(),
      newNotes.length ? h('div', { class: 'card', style: 'border:2px solid var(--amber)' }, h('h3', null, '📝 Notes from me'),
        newNotes.slice(0, 3).map(n => h('p', null, h('b', null, (n.what || 'Your recording') + ': '), n.note)),
        h('button', { class: 'btn sm ghost', onclick: () => { newNotes.forEach(n => S.d.seenNotes.push(n.key + '|' + n.at)); save(); renderHome(); } }, 'Got it')) : null,
      h('section', { class: 'card teal', 'aria-label': 'Today' },
        h('div', { class: 'row' }, h('h2', { style: 'margin:0' }, 'Today'), h('span', { class: 'spacer' }), h('span', { class: 'pill', style: 'background:rgba(255,255,255,.18);color:#fff' }, doneN + '/' + plan.length)),
        h('p', { class: 'muted', style: 'margin:.2em 0 0' }, doneN === plan.length ? 'All done for today. Well done!' : 'About 15 minutes. One step at a time.'),
        h('ul', { class: 'steps' }, plan.map(p => h('li', { class: p.done ? 'done' : '' }, h('span', { class: 'tick' }, p.done ? '✓' : ''), h('div', null, h('b', null, p.ic + ' ' + p.t), h('div', { class: 'small', style: 'color:#D6EEEA' }, p.s))))),
        nextItem ? h('button', { class: 'btn white block', onclick: nextItem.go }, doneN ? 'Continue: ' + nextItem.t : 'Start') : h('button', { class: 'btn white block', onclick: () => startChunks(8) }, 'Extra practice'),
        h('div', { class: 'week', 'aria-label': 'Last 7 days' }, weekOn.map(on => h('span', { class: on ? 'on' : '' })))),
      h('div', { class: 'label' }, 'Practise by section'),
      h('div', { class: 'grid' },
        tile('💬', 'var(--teal-s)', 'Chunks', 'Phrases to say it naturally', () => startChunks(8), chunkDue().length ? { t: chunkDue().length, c: 'amber' } : null),
        tile('🎯', 'var(--coral-s)', 'My mistakes', 'Stage ' + cur + ' · ' + fixed + '/' + C.errors.length + ' fixed', openPath),
        tile('👂', 'var(--violet-s)', 'Sounds', 'Pronunciation patterns', openSounds),
        tile('🔁', 'var(--amber-s)', 'Say it another way', C.transformLabel || 'Change the sentence', () => startTransforms(6)),
        tile('🎙️', 'var(--coral-s)', 'Speaking', 'Two takes, sent to me', openSpeakingList),
        tile('✍️', 'var(--teal-s)', 'Writing', 'Two rounds, checked here', openWritingList),
        tile('🎬', 'var(--violet-s)', 'Videos', C.videos.length ? C.videos.length + ' videos' : 'Coming soon', openVideos),
        tile('📈', 'var(--amber-s)', 'My progress', 'What you learned', () => openReport(14))),
      h('p', { class: 'foot' }, 'This app helps you practise between classes. It doesn\'t replace our classes or my feedback: we keep working together in class.', es('La app te ayuda a practicar entre clases. No reemplaza las clases ni mi devolución.'))));
  if (!S.d.welcomed) showWelcome();
}
function showWelcome() {
  modal((sheet, close) => {
    sheet.append(
      h('h2', null, S.C.welcomeTitle || 'Welcome to your practice space'),
      h('div', { html: S.C.welcome || '<p>I made this for you, with the mistakes I hear in our classes and the phrases you need.</p>' }),
      S.C.welcomeES ? es(S.C.welcomeES) : null,
      h('div', { class: 'why' }, 'This app doesn\'t replace our classes or my feedback. It helps you practise between classes, so we can do more together in class.'),
      h('button', { class: 'btn block', style: 'margin-top:10px', onclick: () => { S.d.welcomed = true; save(); close(); if (!S.d.setupSeen && !isStandalone()) showSetup(); } }, 'Let\'s start'));
  });
}
/* how to get the app on your phone: short, bilingual, skippable */
function showSetup() {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const android = /android/i.test(ua);
  const step = (en, esTxt) => h('li', null, en, h('span', { class: 'es-always' }, esTxt));
  const androidBox = [h('h3', null, '🤖 Android'), h('ol', { class: 'setup' },
    step('Open this link in Chrome. If you don\'t have it, get “Google Chrome” from the Play Store.', 'Abrí este link en Chrome. Si no lo tenés, bajá “Google Chrome” de Play Store.'),
    step('Tap the menu ⋮ and then “Install app” or “Add to Home screen”.', 'Tocá el menú ⋮ y después “Instalar app” o “Agregar a la pantalla principal”.'),
    step('When it asks for the microphone, tap “Allow”.', 'Cuando te pida el micrófono, tocá “Permitir”.'))];
  const iosBox = [h('h3', null, '🍎 iPhone'), h('ol', { class: 'setup' },
    step('Open this link in Safari. On iPhone, Safari works best.', 'Abrí este link en Safari. En iPhone, Safari es el que mejor funciona.'),
    step('Tap Share ⬆︎ and then “Add to Home Screen”.', 'Tocá Compartir ⬆︎ y después “Agregar a inicio”.'),
    step('Allow the microphone when it asks. For the 🎤 check, Dictation must be on: Settings › General › Keyboard › Enable Dictation.', 'Permití el micrófono. Para que funcione 🎤, activá el Dictado: Configuración › General › Teclado › Activar dictado.'))];
  const pcBox = [h('h3', null, '💻 Computer'), h('p', null, 'Use Chrome or Edge.', h('span', { class: 'es-always' }, 'Usá Chrome o Edge.'))];
  const mine = ios ? iosBox : android ? androidBox : pcBox;
  const others = ios ? [androidBox, pcBox] : android ? [iosBox, pcBox] : [androidBox, iosBox];
  modal((sheet, close) => {
    sheet.append(
      h('h2', null, 'Put the app on your phone'),
      h('p', { class: 'muted' }, 'It takes one minute. Then it opens like any other app.', h('span', { class: 'es-always' }, 'Es un minuto. Después se abre como cualquier app.')),
      h('div', null, mine),
      h('details', { class: 'card' }, h('summary', { style: 'cursor:pointer;font-weight:700' }, 'Other phones', h('span', { class: 'es-always', style: 'display:inline;margin-left:6px' }, '· otros celulares')), h('div', null, others)),
      h('button', { class: 'btn block', style: 'margin-top:12px', onclick: () => { S.d.setupSeen = true; save(); close(); } }, 'Done'),
      h('button', { class: 'btn ghost block', style: 'margin-top:8px', onclick: () => { S.d.setupSeen = true; save(); close(); } }, 'Skip for now'));
  });
}
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if (S && !stack.length) renderHome(); });
function isStandalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone; }
function installHint() {
  if (isStandalone() || localStorage.getItem('innit:noinstall')) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return h('div', { class: 'card', style: 'background:var(--amber-s);border-color:transparent' },
    h('div', { class: 'row' }, h('b', null, '📱 Put this app on your phone'), h('span', { class: 'spacer' }), h('button', { class: 'iconbtn', 'aria-label': 'Close', style: 'width:32px;height:32px', onclick: () => { localStorage.setItem('innit:noinstall', '1'); renderHome(); } }, '✕')),
    deferredInstall ? h('button', { class: 'btn sm', style: 'margin-top:8px', onclick: async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; renderHome(); } }, 'Install')
      : h('button', { class: 'btn sm', style: 'margin-top:8px', onclick: showSetup }, 'Show me how'),
    es(ios ? 'En Safari: Compartir y “Agregar a inicio”.' : 'En Chrome: menú ⋮ y “Instalar app”.'));
}
function openSettings() {
  modal((sheet, close) => {
    const a11yOn = S.d.set.a11y != null ? S.d.set.a11y : S.accessible;
    const sw = (label, sub, val, fn) => { const i = h('input', { type: 'checkbox' }); i.checked = !!val; i.onchange = () => fn(i.checked); return h('label', { class: 'switch' }, h('div', null, h('b', null, label), sub ? h('div', { class: 'small muted' }, sub) : null), i); };
    sheet.append(
      h('h2', null, 'Settings'),
      sw('Easy-to-read mode', 'Dark background, big letters, high contrast', a11yOn, v => { S.d.set.a11y = v; save(); applyLook(); }),
      S.C.glossES ? sw('Spanish help', 'Short notes in Spanish under some instructions', S.d.set.es !== false, v => { S.d.set.es = v; save(); applyLook(); }) : null,
      h('div', { class: 'switch' }, h('div', null, h('b', null, 'Your profile'), h('div', { class: 'small muted' }, S.label || S.C.levelLabel || ''))),
      h('div', { class: 'actions' },
        h('button', { class: 'btn ghost', onclick: () => { close(); showWelcome(); } }, 'About this app'),
        h('button', { class: 'btn ghost', onclick: () => { close(); showSetup(); } }, 'Put it on my phone'),
        h('button', { class: 'btn ghost', onclick: () => { sync(); localStorage.removeItem('innit:code'); close(); S = null; closeAll(); renderLogin(); } }, 'Log out')),
      DEMO ? h('p', { class: 'small muted', style: 'margin-top:14px' }, 'Demo mode: nothing is sent anywhere. Progress stays on this device.') : null,
      h('button', { class: 'btn block', style: 'margin-top:14px', onclick: () => { close(); renderHome(); } }, 'Close'));
  });
}

/* ---------------- login ---------------- */
function renderLogin(err) {
  document.body.classList.remove('a11y', 'hide-es');
  const input = h('input', { class: 'text code-in', placeholder: 'your code', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Your code' });
  const msg = h('p', { class: 'small', style: 'color:var(--coral);min-height:1.2em;text-align:center' }, err || '');
  const btn = h('button', { class: 'btn block', onclick: go }, 'Enter');
  input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  async function go(codeArg) {
    const code = (typeof codeArg === 'string' ? codeArg : input.value).trim().toLowerCase();
    if (!code) { msg.textContent = 'Write your code.'; return; }
    if (!DEMO && /^demo-/.test(code)) { msg.textContent = 'That code doesn\'t work. Check it and try again.'; return; }
    btn.disabled = true; btn.textContent = 'Checking…';
    try {
      const r = await serverLogin(code);
      if (!r) { msg.textContent = 'That code doesn\'t work. Check it and try again.'; btn.disabled = false; btn.textContent = 'Enter'; return; }
      applySession(code, r); renderHome();
    } catch (e) {
      const cached = localStorage.getItem('innit:session:' + code);
      if (cached && (DEMO || !isDemoSession(code, JSON.parse(cached)))) { applySession(code, JSON.parse(cached)); renderHome(); toast('Offline: your progress syncs when you\'re back online.', 3500); return; }
      msg.textContent = 'No connection. Try again in a moment.'; btn.disabled = false; btn.textContent = 'Enter';
    }
  }
  $('#app').replaceChildren(h('div', { class: 'login' }, h('div', { class: 'card' },
    h('div', { class: 'brand', style: 'justify-content:center;margin-bottom:10px' }, h('span', { class: 'dot' }), 'Innit Daily'),
    h('h1', { style: 'text-align:center' }, 'Hi!'),
    h('p', { class: 'muted', style: 'text-align:center' }, 'Write the code your teacher gave you.'),
    input, msg, btn,
    DEMO ? h('div', { style: 'margin-top:18px;border-top:1px dashed var(--line);padding-top:14px' },
      h('p', { class: 'small muted', style: 'text-align:center' }, 'Demo mode (nothing is connected yet). Try a profile:'),
      h('div', { class: 'actions', style: 'justify-content:center' }, Object.keys(DEMO_CODES).map(c => h('button', { class: 'btn ghost sm', onclick: () => go(c) }, c)))) : null)));
  setTimeout(() => input.focus(), 50);
}

/* ---------------- boot ---------------- */
/* Once the app is connected, sessions left over from the demo codes are wiped, so nothing goes to the server as "demo-…". */
const isDemoSession = (code, r) => /^demo-/.test(code || '') || /^demo-/.test((r && r.id) || '');
function purgeDemo() {
  if (DEMO) return;
  try {
    if (/^demo-/.test(localStorage.getItem('innit:code') || '')) localStorage.removeItem('innit:code');
    Object.keys(localStorage).filter(k => /^innit:(session|data):demo-/.test(k)).forEach(k => localStorage.removeItem(k));
  } catch (e) {}
}
async function boot() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  purgeDemo();
  const code = localStorage.getItem('innit:code');
  if (!code) return renderLogin();
  const cached = localStorage.getItem('innit:session:' + code);
  if (cached) {
    try { const r = JSON.parse(cached); if (DEMO || !isDemoSession(code, r)) { applySession(code, r); renderHome(); if (!DEMO) refreshFromServer(); sync(); return; } } catch (e) {}
  }
  try { const r = await serverLogin(code); if (r) { applySession(code, r); renderHome(); return; } } catch (e) {}
  renderLogin();
}
window.InnitApp = { checkAnswer, judge, placeOrder, norm, stageUnlocked: s => stageUnlocked(s), get S() { return S; } };
boot();
})();
