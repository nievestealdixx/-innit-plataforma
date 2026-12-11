/* Innit Practice · progress report (shared by the app and the teacher panel).
   Builds "what I learned" for the last N days from the saved progress. */
(function () {
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const add = (ds, n) => { const [y, m, d] = ds.split('-').map(Number); return fmt(new Date(y, m - 1, d + n)); };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const nice = ds => { const [, m, d] = ds.split('-').map(Number); return MONTHS[m - 1] + ' ' + d; };

  /* video vocabulary becomes practice phrases (same rule in app and panel) */

  /* Every video can have three versions of its activities: low, med, high.
     A profile sees the version for its level (C.vlevel). Shared videos live in INNIT_VIDEOS. */
  const LV = ['low', 'med', 'high'];
  function videoForLevel(v, lvl) {
    if (!v.levels) return v;
    const order = { low: ['low', 'med'], med: ['med', 'low', 'high'], high: ['high', 'med'] }[lvl] || LV;
    const k = order.find(x => v.levels[x]);
    if (!k) return null;
    const out = Object.assign({}, v, v.levels[k]); out.level = k; delete out.levels;
    return out;
  }
  function resolveVideos(C) {
    const all = (C.videos || []).concat((window.INNIT_VIDEOS || []).filter(v => !(C.videos || []).some(x => x.id === v.id)));
    C.videos = all.map(v => videoForLevel(v, C.vlevel || 'med')).filter(Boolean);
    return C;
  }

  function videoChunks(v) {
    const out = [];
    const pre = v.pre || {}, aft = v.after || {};
    (pre.words || []).forEach((w, i) => { if (w && w.w) out.push({ id: 'v-' + v.id + '-w' + i, tag: 'Video', video: v.id, es: w.es || w.m, cue: w.es ? null : 'Meaning · from “' + v.title + '”', en: w.w, alt: w.alt || [], ex: w.ex || null }); });
    (aft.ways || []).forEach((w, i) => { if (w && w.say) out.push({ id: 'v-' + v.id + '-s' + i, tag: 'Video', video: v.id, es: w.es || (w.from ? 'Instead of “' + w.from + '”' : w.say), cue: w.es ? null : 'Another way to say it · from “' + v.title + '”', en: w.say, alt: w.alt || [], ex: w.ex || null }); });
    return out;
  }

  function build(C, d, days, todayStr) {
    d = d || {}; const end = todayStr || fmt(new Date());
    const start = add(end, -(days - 1));
    const inP = ds => !!ds && ds >= start && ds <= end;
    const log = d.log || {}, srs = d.srs || {}, err = d.err || {};
    const cal = []; for (let i = 0; i < days; i++) { const ds = add(start, i); const L = log[ds]; cal.push({ ds, on: !!(L && Object.keys(L).length) }); }
    const seen = new Set(); const chunksAll = (C.chunks || []).concat(...(C.videos || []).map(videoChunks)).filter(c => !seen.has(c.id) && seen.add(c.id));
    const newPhrases = chunksAll.filter(c => srs[c.id] && inP(srs[c.id].f));
    const strong = chunksAll.filter(c => srs[c.id] && srs[c.id].b >= 3);
    const reps = Object.entries(log).filter(([k]) => inP(k)).reduce((a, [, L]) => a + (L.chunks || 0), 0);
    const fixed = (C.errors || []).filter(e => err[e.id] && inP(err[e.id].fixed));
    const working = (C.errors || []).filter(e => { const s = err[e.id]; return s && !s.fixed && (s.r || s.w || s.l || s.s) && inP(s.last || s.s); });
    const sounds = Object.entries(d.snd || {}).filter(([, v]) => inP(v.last)).map(([k, v]) => ({ key: k, title: (window.INNIT_SOUNDS && window.INNIT_SOUNDS[k] && window.INNIT_SOUNDS[k].title) || k, best: v.best }));
    const speaking = (C.speaking || []).filter(t => d.spk && d.spk[t.id] && inP(d.spk[t.id].sent));
    const writing = (C.writing || []).filter(t => d.wr && d.wr[t.id] && inP(d.wr[t.id].sent));
    const videos = (C.videos || []).filter(v => d.vid && d.vid[v.id] && inP(d.vid[v.id].done));
    const transformDays = Object.entries(log).filter(([k, L]) => inP(k) && L.transform).length;
    return { days, start, end, cal, daysOn: cal.filter(x => x.on).length, newPhrases, strong, reps, fixed, working, sounds, speaking, writing, videos, transformDays };
  }

  function toText(r, who) {
    const L = [];
    L.push('My English practice · ' + nice(r.start) + ' to ' + nice(r.end) + (who ? ' · ' + who : ''));
    L.push('Days I practised: ' + r.daysOn + ' of ' + r.days);
    if (r.newPhrases.length) L.push('New phrases (' + r.newPhrases.length + '): ' + r.newPhrases.map(c => c.en).join(' · '));
    if (r.strong.length) L.push('Phrases I know well now: ' + r.strong.length);
    if (r.fixed.length) L.push('Mistakes I fixed: ' + r.fixed.map(e => e.title).join(' · '));
    if (r.working.length) L.push('Mistakes I\'m working on: ' + r.working.map(e => e.title).join(' · '));
    if (r.sounds.length) L.push('Sounds: ' + r.sounds.map(s => s.title + ' (' + s.best + '%)').join(' · '));
    if (r.videos.length) L.push('Videos: ' + r.videos.map(v => v.title).join(' · '));
    if (r.speaking.length) L.push('Speaking sent: ' + r.speaking.map(t => t.title).join(' · '));
    if (r.writing.length) L.push('Writing sent: ' + r.writing.map(t => t.title).join(' · '));
    return L.join('\n');
  }

  /* draws the report with the page's own h() */
  function render(h, r, opts = {}) {
    const max = opts.max || 14;
    const listOf = (arr, f) => [h('ul', { class: 'rep-list' }, arr.slice(0, max).map(x => h('li', null, f(x)))), arr.length > max ? h('p', { class: 'small muted' }, '+ ' + (arr.length - max) + ' more') : null];
    const stat = (n, l) => h('div', { class: 'rep-stat' }, h('b', null, String(n)), h('span', null, l));
    const empty = !r.daysOn && !r.newPhrases.length && !r.fixed.length && !r.videos.length;
    return h('div', { class: 'report' },
      h('p', { class: 'muted', style: 'margin:0 0 10px' }, nice(r.start) + ' – ' + nice(r.end)),
      h('div', { class: 'rep-cal', 'aria-label': r.daysOn + ' of ' + r.days + ' days' }, r.cal.map(x => h('span', { class: x.on ? 'on' : '', title: x.ds }))),
      h('div', { class: 'rep-stats' }, stat(r.daysOn, 'days'), stat(r.newPhrases.length, 'new phrases'), stat(r.fixed.length, 'mistakes fixed'), stat(r.videos.length, 'videos')),
      empty ? h('p', { class: 'muted' }, opts.emptyText || 'Nothing yet in these days. A few minutes a day adds up fast.') : null,
      r.newPhrases.length ? [h('div', { class: 'label' }, 'New phrases'), listOf(r.newPhrases, c => [h('b', null, c.en), c.tag === 'Video' ? h('span', { class: 'pill violet', style: 'margin-left:6px' }, 'video') : null])] : null,
      r.strong.length ? h('p', { class: 'small' }, h('b', null, r.strong.length), r.strong.length === 1 ? ' phrase is strong now: you got it right several times in a row.' : ' phrases are strong now: you got them right several times in a row.') : null,
      r.fixed.length ? [h('div', { class: 'label' }, 'Mistakes fixed in the four skills'), listOf(r.fixed, e => h('span', null, '✓ ', e.title))] : null,
      r.working.length ? [h('div', { class: 'label' }, 'Mistakes in progress'), listOf(r.working, e => e.title)] : null,
      r.sounds.length ? [h('div', { class: 'label' }, 'Sounds'), listOf(r.sounds, s => [s.title, ' · best ', h('b', null, s.best + '%')])] : null,
      r.videos.length ? [h('div', { class: 'label' }, 'Videos'), listOf(r.videos, v => [v.title, v.theme ? h('span', { class: 'small muted' }, ' · ' + v.theme) : null])] : null,
      r.speaking.length || r.writing.length ? [h('div', { class: 'label' }, 'Sent to the teacher'), listOf(r.speaking.map(t => '🎙️ ' + t.title).concat(r.writing.map(t => '✍️ ' + t.title)), x => x)] : null,
      r.transformDays ? h('p', { class: 'small muted' }, '“Say it another way” on ' + r.transformDays + ' day' + (r.transformDays > 1 ? 's' : '') + '.') : null);
  }

  window.InnitReport = { build, toText, render, videoChunks, videoForLevel, resolveVideos };
})();
