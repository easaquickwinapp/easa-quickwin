{
// ---------- helpers ----------
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const num = (v, d = 0) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };
const fmt = (n, d = 0) => Number(n).toLocaleString(loc(), {maximumFractionDigits: d, minimumFractionDigits: d});
const opt = (list, key) => list.find(o => o[0] === key) || list[0];
const FBY = Object.fromEntries(FINDINGS.map(f => [f.id, f]));
const safeName = s => String(s || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60);
document.documentElement.style.setProperty('--blue', BRAND.blue);
document.documentElement.style.setProperty('--green', BRAND.green);
document.documentElement.style.setProperty('--brand-ink', BRAND.ink);
const ls = {get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }};
const native = () => !!window.Capacitor?.isNativePlatform?.();

// ---------- language ----------
let UI = ls.get('qw-lang', null);
if (!UI || !I18N[UI]) { const nav = (navigator.language || 'en').slice(0, 2); UI = I18N[nav] ? nav : 'en'; }
L = UI;
function applyLang() { L = UI; document.documentElement.lang = UI; document.documentElement.dir = dirOf(UI); document.title = t('brand.app') + ' · EASA'; }
applyLang();

// ---------- storage (IndexedDB, falls back to memory) ----------
const mem = new Map();
let idb = null;
const openDB = () => new Promise(res => {
  try {
    const r = indexedDB.open('easa-quickwin', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('audits', {keyPath: 'id'});
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  } catch { res(null); }
});
const store = {
  async all() {
    if (!idb) return [...mem.values()];
    return new Promise(res => { const q = idb.transaction('audits').objectStore('audits').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([...mem.values()]); });
  },
  async put(a) { mem.set(a.id, a); if (idb) try { idb.transaction('audits', 'readwrite').objectStore('audits').put(a); } catch {} },
  async del(id) { mem.delete(id); if (idb) try { idb.transaction('audits', 'readwrite').objectStore('audits').delete(id); } catch {} }
};

// ---------- state ----------
let audits = [], A = null, M = null, view = 'home', saveT, homeMsg = '';
const save = () => { if (!A) return; clearTimeout(saveT); const a = A; saveT = setTimeout(() => store.put(a), 300); };
const country = name => COUNTRIES.find(c => c[0] === name);
const cName = name => {
  const c = country(name); const iso = c?.[4];
  if (iso && COUNTRY_NAMES[L]?.[iso]) return COUNTRY_NAMES[L][iso];
  if (iso && L !== 'en') { try { const n = new Intl.DisplayNames([loc()], {type: 'region'}).of(iso); if (n && n !== iso) return n; } catch {} }
  return name;
};

// ---------- currency ----------
const RATES = () => ls.get('qw-rates', null) || RATES_BUILTIN;
const rateOf = cur => RATES().rates[cur];
const conv = (v, from, to) => { const a = rateOf(from), b = rateOf(to); return a && b ? v / a * b : v; };
const countryCur = name => { const c = country(name)?.[5]; return !c ? 'EUR' : rateOf(c) ? c : 'USD'; };
const curName = code => { try { return new Intl.DisplayNames([loc()], {type: 'currency'}).of(code); } catch { return code; } };
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
function stampRate() { A.rateEUR = rateOf(A.currency) || 1; A.rateDate = RATES().date; }
function autoPrice() { const c = country(A.country); if (c && c[2] != null) A.price = String(round(conv(c[2], 'USD', A.currency), 4)); A.priceAuto = true; }

function newAudit() {
  return {id: uid(), created: Date.now(), date: today(),
    site: {company: '', plant: '', address: '', sector: '', contact: '', role: '', email: '', phone: '', tech: '', techCompany: ''},
    country: '', price: '', co2: '', hz: 50, currency: 'EUR', curMode: 'auto', priceAuto: true, rateEUR: 1, rateDate: RATES().date,
    climate: 'temperate', location: 'vent', dust: 'normal', humidity: 'normal', ex: 'safe', shift: 'c',
    altitude: '', marine: 'inland', walkStart: null, walkMinutes: '', machinesSeen: '', machines: [], notes: '', reportLang: ''};
}
function newMachine() {
  return {id: uid(), tag: '', place: '', driven: 'Pump', kw: '', unit: 'kW', ie: '1', target: '3', vfd: false,
    hours: '', load: '75', location: '', ex: 'safe', dust: 'normal', humidity: 'normal', cost: '', photos: [], notes: '', findings: {}};
}
function setCountry(name) {
  const c = country(name); A.country = name;
  if (!c) return;
  A.hz = c[1]; A.co2 = c[3] ?? WORLD_CO2;
  if ((A.curMode || 'fixed') === 'auto') setCurrency(countryCur(name), true);
  autoPrice(); stampRate();
}
function setCurrency(code, keepMode) {
  const old = A.currency || 'USD';
  if (!keepMode) A.curMode = code === 'auto' ? 'auto' : 'fixed';
  const cur = code === 'auto' ? countryCur(A.country) : code;
  if (cur === old) { stampRate(); return; }
  if (A.price !== '' && !A.priceAuto) A.price = String(round(conv(num(A.price), old, cur), 4));
  for (const m of A.machines) if (m.cost !== '' && m.cost != null) m.cost = String(Math.round(conv(num(m.cost), old, cur)));
  A.currency = cur;
  if (A.priceAuto) autoPrice();
  stampRate();
}

// ---------- calculations ----------
function eff(kw, ie, hz) {
  const tb = EFF[hz == 60 ? 60 : 50]; let i = 0;
  while (i < EFF_KW.length - 1 && EFF_KW[i + 1] <= kw) i++;
  const lvl = Math.max(1, Math.min(6, +ie || 1));
  if (lvl <= 4) return tb[lvl][i] / 100;
  let loss = 1 - tb[4][i] / 100;
  for (let k = 5; k <= lvl; k++) loss *= 0.8;   // IE5 and anticipated IE6: 20% lower losses per class
  return 1 - loss;
}
let M_loc = null;
function factor(f) {
  let x = 1;
  if (['cooling', 'temp'].includes(f.id)) x *= altF();
  for (const k of f.f || []) x *= opt(SITE[k], k === 'climate' ? A.climate : k === 'marine' ? (A.marine || 'inland') : k === 'location' ? (M_loc?.location || 'vent') : (M_loc?.[k] || A[k] || 'normal'))[2];
  return x;
}
const altF = () => { const h = num(A.altitude); return h > ALT.start ? Math.min(ALT.max, 1 + (h - ALT.start) / 100 * ALT.per100) : 1; };
const machineKw = m => num(m.kw) * (m.unit === 'HP' ? 0.746 : 1);
function findingPct(m, f, r) {
  if (!r || !r.on) return 0;
  if (f.kind === 'ie') { const tg = +m.target, c = +m.ie; if (!(tg > c)) return 0; const kw = machineKw(m); return 1 - eff(kw, c, A.hz) / eff(kw, tg, A.hz); }
  if (f.kind === 'level') return (f.levels[(r.level ?? 1)] || 0) / 100;
  if (f.kind === 'storage') return 0;
  if (f.pumpFan && !['Pump', 'Fan'].includes(m.driven)) return 0;
  if (f.id === 'leak' && r.types?.length && r.types.every(x => x === 'Steam')) return 0;
  if (f.id === 'vsd' && r.types?.length && r.types.every(x => x === 'Constant load on a VFD' || x === 'VFD used only for starting')) return 0;
  const s = r.sev || 0; if (!s) return 0;
  M_loc = m;
  const p = f.sev[s - 1] / 100 * factor(f);
  M_loc = null;
  return p;
}
function sevOf(f, r) {
  if (!r || !r.on) return 0;
  if (f.kind === 'ie') return 0;
  if (f.kind === 'level') return (r.level ?? 1) + 1;
  let s = r.sev || 0;
  if (f.urgent && r.types?.some(x => f.urgent.includes(x))) s = 5;
  return s;
}
// flags are built in the language being rendered: {u: urgent?, txt}
function calcMachine(m) {
  const kw = machineKw(m), hours = m.hours !== '' ? num(m.hours) : opt(SITE.shift, A.shift)[2];
  const load = Math.min(1.2, Math.max(0.05, num(m.load, 75) / 100));
  const e = kw ? eff(kw, m.ie, A.hz) : 0.9;
  const kwh = kw ? kw * load / e * hours : 0;
  const parts = []; let keep = 1, worst = 0; const flags = [];
  const ex = m.ex || 'safe';
  for (const f of FINDINGS) {
    const r = m.findings[f.id]; if (!r || !r.on) continue;
    const p = findingPct(m, f, r), s = sevOf(f, r);
    worst = Math.max(worst, s);
    keep *= 1 - p;
    parts.push({f, r, p, s});
    if (f.urgent && r.types?.some(x => f.urgent.includes(x))) flags.push({u: true, txt: r.types.filter(x => f.urgent.includes(x)).map(x => ftype(f, x)).join(', ')});
    if (f.exd && ex !== 'safe') flags.push({txt: t('flag.exd')});
    if (f.id === 'leak' && r.types?.includes('Steam')) flags.push({txt: t('flag.steam')});
    if (f.pumpFan && !['Pump', 'Fan'].includes(m.driven)) flags.push({txt: t('flag.vsdPumpFan')});
  }
  if (ex !== 'safe' && parts.length) flags.push({txt: t(ex === 'z0' ? 'flag.exZ0' : 'flag.ex', {zone: sl('ex', ex)})});
  if (A.marine && A.marine !== 'inland' && parts.some(x => ['contam', 'parts', 'cooling', 'hazard'].includes(x.f.id))) flags.push({txt: t(A.marine === 'offshore' ? 'flag.offshore' : 'flag.coastal')});
  if (num(A.altitude) > ALT.start && parts.some(x => ['cooling', 'temp', 'size'].includes(x.f.id))) flags.push({txt: t('flag.altitude', {m: fmt(num(A.altitude))})});
  const raw = 1 - keep, pct = Math.min(CAP, raw);
  const scale = raw > 0 ? pct / raw : 0;
  parts.forEach(x => x.share = x.p * scale * CONSERVATIVE);
  const typ = kwh * pct, sav = typ * CONSERVATIVE;
  return {kw, hours, load, e, kwh, pct: pct * CONSERVATIVE, typPct: pct, capped: raw > CAP, sav, typ, parts, worst, flags};
}
function calcAudit(a) {
  const prev = A; A = a;
  const ms = a.machines.map(m => ({m, c: calcMachine(m)}));
  A = prev;
  const price = num(a.price), co2 = num(a.co2, WORLD_CO2);
  const T = {kwh: 0, sav: 0, typ: 0, cost: 0};
  for (const {c} of ms) { T.kwh += c.kwh; T.sav += c.sav; T.typ += c.typ; }
  T.cost = T.sav * price; T.costTyp = T.typ * price;
  T.co2 = T.sav * co2 / 1e6; T.co2Typ = T.typ * co2 / 1e6;   // tonnes
  const minutes = num(a.walkMinutes) || (a.walkStart ? Math.round((Date.now() - a.walkStart) / 60000) : 0);
  const withF = ms.filter(x => x.c.parts.length).length;
  const seen = Math.max(num(a.machinesSeen) || Math.round(minutes / 2), withF, 1);
  const risk = ms.reduce((s, x) => s + SEV_WEIGHT[x.c.worst] / SEV_WEIGHT[5], 0);
  const rel = Math.max(0, Math.round(100 - 100 * risk / seen));
  const band = rel >= 90 ? 'good' : rel >= 75 ? 'fair' : 'att';
  return {ms, T, minutes, seen, rel, band, price, co2, findings: ms.reduce((s, x) => s + x.c.parts.length, 0)};
}

// ---------- photos ----------
function readPhoto(file) {
  return new Promise(res => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => res(null);
    img.src = url;
  });
}
const photoInput = (act, extra = '') => `<label class="btn ghost photo-btn">${t('photo.take')}<input type="file" accept="image/*" capture="environment" data-act="${act}" ${extra} hidden></label><label class="btn ghost photo-btn">＋ ${t('photo.files')}<input type="file" accept="image/*" multiple data-act="${act}" ${extra} hidden></label>`;
const thumbs = (list, act, extra = '') => list.map((p, i) => `<figure class="thumb"><img src="${p}" alt="${esc(t('photo.n', {n: i + 1}))}"><button class="x" data-act="${act}" data-i="${i}" ${extra} aria-label="${esc(t('photo.remove'))}">×</button></figure>`).join('');

// ---------- files: save (PDF, data file) ----------
async function saveBlob(name, blob) {
  const cap = native() && window.Capacitor.Plugins;
  if (cap?.Filesystem && cap?.Share) {
    const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
    const f = await cap.Filesystem.writeFile({path: name, data: b64, directory: 'CACHE'});
    await cap.Share.share({title: name, files: [f.uri]}).catch(() => {});
    return 'shared';
  }
  if (window.electronAPI?.saveFile) { const ok = await window.electronAPI.saveFile(name, new Uint8Array(await blob.arrayBuffer())); return ok ? 'saved' : 'cancel'; }
  const dl = window.claude ? await window.claude.use('downloads').catch(() => null) : null;
  if (dl) { await dl.save({filename: name, data: blob}); return 'saved'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return 'saved';
}
async function exportAudit(a) {
  const data = {format: 'easa-quickwin-walk', formatVersion: 1, appVersion: APP_VERSION, valuesVersion: VALUES_META.version, exported: new Date().toISOString(), walk: {...a, feedback: undefined}};
  const name = `Quick-Win walk ${safeName(a.site.company) || 'customer'} ${a.date}.json`;
  return saveBlob(name, new Blob([JSON.stringify(data)], {type: 'application/json'}));
}
async function importFile(file) {
  let d;
  try { d = JSON.parse(await file.text()); } catch { return {err: t('data.badFile')}; }
  const w = d?.walk;
  if (d?.format !== 'easa-quickwin-walk' || !w || !Array.isArray(w.machines) || !w.site) return {err: t('data.badFile')};
  const a = Object.assign(newAudit(), w, {id: uid(), created: Date.now(), feedback: undefined, sample: undefined,
    imported: {at: Date.now(), from: w.site?.tech || '', appVersion: d.appVersion || ''}});
  a.site = Object.assign(newAudit().site, w.site);
  a.machines = a.machines.map(m => Object.assign(newMachine(), m, {id: m.id || uid(), photos: m.photos || [], findings: m.findings || {}}));
  if (!a.curMode) a.curMode = 'fixed';
  audits.push(a); await store.put(a);
  return {a};
}

// ---------- UI pieces ----------
// pictograms: the picture of each chosen defect type, or the finding cover when no type is chosen
function picsFor(f, types) { const P = typeof PICS !== 'undefined' && PICS[f.id]; if (!P) return []; const l = (types || []).filter(x => P.t[x]).map(x => [P.t[x], ftype(f, x)]); return l.length ? l : P.c ? [[P.c, ft(f, 'name')]] : []; }
const fpics = (f, types) => { const l = picsFor(f, types); return l.length ? `<div class="fpics">${l.map(([u, c]) => `<figure><img src="${u}" alt=""><figcaption>${esc(c)}</figcaption></figure>`).join('')}</div>` : ''; };
function rpics(parts) {
  const figs = parts.flatMap(p => picsFor(p.f, p.r.types).map(([u, c]) => `<figure><img class="pic" src="${u}" alt=""><figcaption>${t('rep.examplePic')}: ${esc(c)}</figcaption></figure>`));
  return figs.length ? `<div class="rphotos">${figs.join('')}</div>` : '';
}
const exNote = ex => !ex || ex === 'safe' ? '' : `<p class="warn">${t(ex === 'z0' ? 'ex.z0note' : 'ex.note')}</p>`;
const chips = (key, list, cur, scope = 'a', group = key) => `<div class="chips" role="group">${list.map(o => `<button type="button" class="chip ${o[0] === cur ? 'on' : ''}" data-act="set" data-scope="${scope}" data-k="${key}" data-v="${o[0]}">${esc(group ? sl(group, o[0]) : o[1])}</button>`).join('')}</div>`;
const field = (label, key, val, scope = 'a', type = 'text', extra = '') => `<label class="fld"><span>${label}</span><input id="${scope}-${key.replace('.', '-')}" type="${type}" value="${esc(val)}" data-k="${key}" data-scope="${scope}" ${extra}></label>`;
const langSelect = (id, cur, act) => `<select id="${id}" data-act="${act}" aria-label="${esc(t('lang.label'))}">${LANGS.filter(l => I18N[l[0]]).map(l => `<option value="${l[0]}" ${l[0] === cur ? 'selected' : ''}>${l[1]}</option>`).join('')}</select>`;
const fbOK = a => !!(a?.feedback?.rating && (a.feedback.text || '').trim().length >= 3);

function header() {
  const tt = A ? calcAudit(A) : null;
  $('#hdr-walk').innerHTML = A ? `<span class="walk">${t('hdr.min', {n: tt.minutes})} · ${tn('hdr.machines', A.machines.length)} · ${tn('hdr.findings', tt.findings)}</span>` : '';
  $('#hdr-lang').innerHTML = langSelect('ui-lang', UI, 'uiLang');
  $('#steps').innerHTML = A ? [['site', 'step.site'], ['machines', 'step.walk'], ['finish', 'step.finish'], ['report', 'step.report']].map(([v, l]) => `<button class="step ${view === v || (v === 'machines' && view === 'machine') ? 'on' : ''}" data-act="go" data-v="${v}">${t(l)}</button>`).join('') : '';
  $('#brand').setAttribute('aria-label', t('nav.home'));
}

function vHome() {
  const list = audits.sort((a, b) => b.created - a.created);
  const upd = ls.get('qw-upd-on', true), r = RATES();
  return `<section class="hero">
    <h1>${esc(t('brand.app'))}</h1>
    <p>${t('home.intro')}</p>
    <div class="row"><button class="btn big" data-act="new">${t('home.new')}</button>
    <label class="btn ghost big">${t('data.upload')}<input type="file" data-act="importFile" hidden></label></div>
    ${window.SAMPLES ? `<p style="margin:18px 0 8px">Sample reports:</p><div class="row">${Object.entries(window.SAMPLES).map(([k, v]) => `<button class="btn ghost" data-act="sample" data-v="${k}">${esc(v[0])}</button>`).join('')}</div>` : ''}
  </section>
  ${homeMsg ? `<p class="note" role="status">${homeMsg}</p>` : ''}
  <section class="card"><h2>${t('home.saved')}</h2>${list.length ? `<ul class="list">${list.map(a => { const tt = calcAudit(a); return `<li><button class="item" data-act="open" data-id="${a.id}"><b>${esc(a.site.company || t('home.unnamed'))}${a.imported ? ` <small>· ${t('data.importedTag')}${a.imported.from ? ' ' + esc(a.imported.from) : ''}</small>` : ''}</b><span>${esc(a.date)} · ${esc(a.country ? cName(a.country) : t('home.noCountry'))} · ${tn('hdr.machines', a.machines.length)} · ${fmt(tt.T.sav)} kWh/${t('unit.yr')}</span></button><div class="acts"><button class="btn ghost sm" data-act="export" data-id="${a.id}">${t('data.download')}</button><button class="btn ghost sm danger" data-act="delAudit" data-id="${a.id}">${t('btn.delete')}</button></div></li>`; }).join('')}</ul>` : `<p class="muted">${t('home.none')}</p>`}
  <p class="hint">${t('data.hint')}</p></section>
  <section class="card"><h2>${t('set.title')}</h2>
    <label class="fld"><span>${t('lang.label')}</span>${langSelect('home-lang', UI, 'uiLang')}</label>
    <div class="fld"><span>${t('set.updates')}</span><div class="chips"><button type="button" class="chip ${upd ? 'on' : ''}" data-act="updOn" data-v="1">${t('set.on')}</button><button type="button" class="chip ${upd ? '' : 'on'}" data-act="updOn" data-v="0">${t('set.off')}</button></div></div>
    <div class="row"><button class="btn ghost" data-act="checkUpd">${t('set.checkNow')}</button><button class="btn ghost" data-act="rates">${t('cur.update')}</button></div>
    <p class="hint" id="setMsg" role="status"></p>
    <ul class="facts"><li>${t('set.version', {v: APP_VERSION})}</li><li>${t('set.values', {v: esc(VALUES_META.version), d: esc(VALUES_META.date)})}</li><li>${t('cur.ratesDate', {d: esc(r.date)})}</li></ul>
    <p class="hint">${t('set.offline')}</p>
  </section>`;
}

function curOptions() {
  const codes = Object.keys(RATES().rates).sort();
  const auto = A.country ? countryCur(A.country) : 'EUR';
  return `<option value="auto" ${A.curMode === 'auto' ? 'selected' : ''}>${esc(t('cur.auto', {c: auto}))}</option>` + codes.map(c => `<option value="${c}" ${A.curMode !== 'auto' && c === A.currency ? 'selected' : ''}>${c} · ${esc(curName(c))}</option>`).join('');
}
function vSite() {
  const c = country(A.country);
  const order = COUNTRIES.map(x => [x[0], cName(x[0])]).sort((a, b) => a[1].localeCompare(b[1], loc()));
  const usd = c && c[2] != null ? c[2] : null;
  return `<section class="card"><h2>${t('site.title')}</h2>
    <div class="grid2">
      ${field(t('site.company'), 'site.company', A.site.company)}${field(t('site.plant'), 'site.plant', A.site.plant)}
      ${field(t('site.address'), 'site.address', A.site.address)}${field(t('site.sector'), 'site.sector', A.site.sector, 'a', 'text', 'list="sectors"')}
      ${field(t('site.contact'), 'site.contact', A.site.contact)}${field(t('site.role'), 'site.role', A.site.role)}
      ${field(t('site.email'), 'site.email', A.site.email, 'a', 'email')}${field(t('site.phone'), 'site.phone', A.site.phone, 'a', 'tel')}
      ${field(t('site.tech'), 'site.tech', A.site.tech)}${field(t('site.techCompany'), 'site.techCompany', A.site.techCompany)}
      ${field(t('site.date'), 'date', A.date, 'a', 'date')}
    </div>
    <datalist id="sectors">${t('site.sectors').split('|').map(s => `<option value="${esc(s)}">`).join('')}</datalist>
  </section>
  <section class="card"><h2>${t('site.energyTitle')}</h2>
    <label class="fld"><span>${t('site.country')}</span><select id="a-country" data-act="country"><option value="">${t('site.chooseCountry')}</option>${order.map(([k, n]) => `<option value="${esc(k)}" ${k === A.country ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    <div class="grid3">
      <label class="fld"><span>${t('cur.label')}</span><select id="a-cur" data-act="currency">${curOptions()}</select></label>
      ${field(t('site.price', {c: esc(A.currency)}), 'price', A.price, 'a', 'number', 'step="0.0001" inputmode="decimal"')}
      ${field(t('site.co2'), 'co2', A.co2, 'a', 'number', 'inputmode="decimal"')}
    </div>
    <p class="hint">${c ? t('site.defaults', {country: esc(cName(A.country)), price: usd != null ? t('site.priceSrc', {usd}) : t('site.noPrice'), co2: c[3] ?? WORLD_CO2, co2src: c[3] == null ? t('site.worldAvg') : t('site.co2src')}) : t('site.countryHint')}</p>
    <p class="hint">${t('cur.rateLine', {c: esc(A.currency), r: fmt(A.rateEUR || rateOf(A.currency) || 1, 4), d: esc(A.rateDate || RATES().date)})} <button type="button" class="linkbtn" data-act="rates">${t('cur.update')}</button></p>
    <p class="hint" id="rateMsg" role="status"></p>
    <div class="fld"><span>${t('site.hz')}</span>${chips('hz', [['50', '50 Hz'], ['60', '60 Hz']], String(A.hz), 'a', null)}</div>
    ${A.country === 'Japan' ? `<p class="hint">${t('site.japan')}</p>` : ''}
  </section>
  <section class="card"><h2>${t('site.condTitle')}</h2>
    <div class="fld"><span>${t('site.climate')}</span>${chips('climate', SITE.climate, A.climate)}</div>
    <p class="hint">${t('site.perMachineHint')}</p>
    <div class="fld"><span>${t('site.marine')}</span>${chips('marine', SITE.marine, A.marine || 'inland')}</div>
    ${A.marine && A.marine !== 'inland' ? `<p class="hint">${t(A.marine === 'offshore' ? 'site.offshoreHint' : 'site.coastalHint', {x: fmt(opt(SITE.marine, A.marine)[2], 2)})}</p>` : ''}
    ${field(t('site.altitude'), 'altitude', A.altitude, 'a', 'number', `inputmode="numeric" placeholder="${esc(t('site.altitudePh'))}"`)}
    ${num(A.altitude) > ALT.start ? `<p class="hint">${t('site.altitudeHint')}</p>` : ''}
    <div class="fld"><span>${t('site.shift')}</span>${chips('shift', SITE.shift, A.shift)}</div>
  </section>
  <div class="row end"><button class="btn big" data-act="startWalk">${t(A.walkStart ? 'site.continueWalk' : 'site.startWalk')}</button></div>`;
}

function vMachines() {
  const tt = calcAudit(A);
  return `<section class="card"><div class="row between"><h2>${t('mach.title')}</h2><button class="btn" data-act="addM">＋ ${t('mach.add')}</button></div>
    <p class="hint">${t('mach.hint')}</p>
    ${A.machines.length ? `<ul class="list">${tt.ms.map(({m, c}) => `<li><button class="item" data-act="openM" data-id="${m.id}"><b>${esc(m.tag || t('mach.untagged'))} <small>${esc(t('driven.' + m.driven))} · ${m.kw ? esc(m.kw) + ' ' + esc(m.unit) : t('mach.sizeQ')}</small></b><span>${tn('hdr.findings', c.parts.length)} · ${t('mach.potential')} ${fmt(c.pct * 100, 1)}% · ${fmt(c.sav)} kWh/${t('unit.yr')}${c.worst ? ` · ${t('mach.worst', {n: c.worst})}` : ''}</span></button></li>`).join('')}</ul>` : `<p class="muted">${t('mach.none')}</p>`}
  </section>
  <div class="row end"><button class="btn big" data-act="finish">${t('mach.finish')}</button></div>`;
}

function vFinish() {
  const tt = calcAudit(A);
  return `<section class="card"><h2>${t('fin.title')}</h2>
    <p class="hint">${t('fin.hint')}</p>
    <div class="grid3">
    ${field(t('fin.minutes'), 'walkMinutes', A.walkMinutes, 'a', 'number', 'inputmode="numeric"')}
    ${field(t('fin.seen'), 'machinesSeen', A.machinesSeen, 'a', 'number', `inputmode="numeric" placeholder="${esc(t('fin.about', {n: Math.max(1, Math.round((num(A.walkMinutes) || tt.minutes) / 2))}))}"`)}
  </div><label class="fld"><span>${t('fin.notes')}</span><textarea id="a-notes" data-k="notes" data-scope="a" rows="4">${esc(A.notes)}</textarea></label>
  <div class="row between"><button class="btn ghost" data-act="go" data-v="machines">‹ ${t('fin.back')}</button><div class="row"><button class="btn ghost" data-act="export" data-id="${A.id}">${t('data.download')}</button><button class="btn big" data-act="go" data-v="report">${t('fin.report')}</button></div></div></section>`;
}

function vMachine() {
  const m = M, c = calcMachine(m);
  return `<div class="row between"><button class="btn ghost" data-act="go" data-v="machines">‹ ${t('mm.all')}</button><button class="btn ghost sm danger" data-act="delM">${t('mm.delete')}</button></div>
  <section class="card"><h2>${t('mm.title')}</h2><div class="grid3">
    ${field(t('mm.tag'), 'tag', m.tag, 'm')}${field(t('mm.place'), 'place', m.place, 'm')}
    <label class="fld"><span>${t('mm.driven')}</span><select id="m-driven" data-k="driven" data-scope="m">${DRIVEN.map(d => `<option value="${esc(d)}" ${d === m.driven ? 'selected' : ''}>${esc(t('driven.' + d))}</option>`).join('')}</select></label>
    <label class="fld"><span>${t('mm.size')}</span><span class="pair"><input id="m-kw" type="number" inputmode="decimal" value="${esc(m.kw)}" data-k="kw" data-scope="m" placeholder="${esc(t('mm.sizePh'))}"><select id="m-unit" data-k="unit" data-scope="m">${['kW', 'HP'].map(u => `<option ${u === m.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></span></label>
    ${field(t('mm.load'), 'load', m.load, 'm', 'number', 'inputmode="numeric"')}
    ${field(t('mm.hours'), 'hours', m.hours, 'm', 'number', `inputmode="numeric" placeholder="${esc(t('mm.hoursPh', {n: opt(SITE.shift, A.shift)[2]}))}"`)}
  </div>
  <div class="fld"><span>${t('mm.ie')}</span>${chips('ie', [['1','IE1'],['2','IE2'],['3','IE3'],['4','IE4'],['5','IE5']], m.ie, 'm', null)}</div>
  <div class="fld"><span>${t('mm.vfd')}</span>${chips('vfd', [['0', t('mm.noVfd')], ['1', t('mm.onVfd')]], m.vfd ? '1' : '0', 'm', null)}</div>
  <div class="fld"><span>${t('mm.location')}</span>${chips('location', SITE.location, m.location, 'm')}</div>
  ${m.location ? '' : `<p class="hint">${t('mm.locationHint')}</p>`}
  <div class="fld"><span>${t('mm.dust')}</span>${chips('dust', SITE.dust, m.dust || 'normal', 'm')}</div>
  <div class="fld"><span>${t('mm.humidity')}</span>${chips('humidity', SITE.humidity, m.humidity || 'normal', 'm')}</div>
  <div class="fld"><span>${t('mm.ex')}</span>${chips('ex', SITE.ex, m.ex || 'safe', 'm')}</div>
  ${exNote(m.ex)}
  <div class="photos">${thumbs(m.photos, 'delMP')}${photoInput('addMP')}</div>
  </section>
  <section class="card"><div class="row between"><h2>${t('mm.findings')}</h2><span class="pill">${t('mach.potential')} ${fmt(c.pct * 100, 1)}% · ${fmt(c.sav)} kWh/${t('unit.yr')}${c.capped ? ' · ' + t('mm.capped') : ''}</span></div>
  <p class="hint">${t('mm.findingsHint')}</p>
  <div class="flist">${FINDINGS.map(f => vFinding(m, f, c)).join('')}</div>
  </section>
  <section class="card">${field(t('mm.cost', {c: esc(A.currency)}), 'cost', m.cost, 'm', 'number', 'inputmode="decimal"')}
  <label class="fld"><span>${t('mm.notes')}</span><textarea id="m-notes" data-k="notes" data-scope="m" rows="2">${esc(m.notes)}</textarea></label></section>
  <div class="row end"><button class="btn ghost" data-act="addM">＋ ${t('mm.next')}</button><button class="btn big" data-act="go" data-v="machines">${t('mm.done')}</button></div>`;
}

function vFinding(m, f, c) {
  const r = m.findings[f.id] || {}, on = !!r.on;
  const part = c.parts.find(p => p.f.id === f.id);
  let ctl = '';
  if (f.kind === 'ie') ctl = `<div class="fld"><span>${t('f.compare')}</span>${chips('target', [['2','IE2'],['3','IE3'],['4','IE4'],['5','IE5'],['6', t('f.ie6')]], m.target, 'm', null)}</div>
    <p class="hint">${t('f.ieHint', {size: m.kw ? esc(m.kw) + ' ' + esc(m.unit) : t('f.thisSize'), hz: A.hz})}</p>`;
  else if (f.kind === 'level') ctl = `<div class="fld"><span>${t('f.levelQ')}</span><div class="chips">${['low', 'typical', 'high'].map((l, i) => `<button type="button" class="chip ${(r.level ?? 1) === i ? 'on' : ''}" data-act="lvl" data-f="${f.id}" data-v="${i}">${t('lvl.' + l)} (${fmt(f.levels[i], 1)}%)</button>`).join('')}</div></div>`;
  else ctl = `<div class="fld"><span>${t(f.kind === 'storage' ? 'f.sevStorage' : 'f.sev')}</span><div class="sev">${[1,2,3,4,5].map(s => `<button type="button" class="s${s} ${r.sev === s ? 'on' : ''}" data-act="sev" data-f="${f.id}" data-v="${s}" aria-label="${esc(t('f.sevN', {n: s}))}">${s}${f.sev ? `<small>${fmt(f.sev[s - 1], 1)}%</small>` : ''}</button>`).join('')}</div></div>`;
  return `<div class="finding ${on ? 'open' : ''}">
    <button type="button" class="fhead" data-act="toggleF" data-f="${f.id}" aria-expanded="${on}"><span class="tick">${on ? '✓' : ''}</span><b>${esc(ft(f, 'name'))}</b>${on && part ? `<em>${f.kind === 'storage' ? t('f.sevShort', {n: r.sev || '–'}) : t('f.upTo', {p: fmt(part.p * 100, 1)})}</em>` : ''}</button>
    ${on ? `<div class="fbody">
      <div class="chips">${f.types.map(x => `<button type="button" class="chip ${r.types?.includes(x) ? 'on' : ''}" data-act="type" data-f="${f.id}" data-v="${esc(x)}">${esc(ftype(f, x))}</button>`).join('')}</div>
      ${ctl}
      ${fpics(f, r.types)}
      <p class="tip"><b>${t('f.onSite')}</b> ${esc(ft(f, 'site'))}</p>
      ${m.vfd && f.vfd ? `<p class="tip vfd"><b>${t('f.vfd')}</b> ${esc(ft(f, 'vfd'))}</p>` : ''}
      ${f.exd && (m.ex || 'safe') !== 'safe' ? `<p class="warn">${t('f.exd')}</p>` : ''}
      <details><summary>${t('f.leadsTo')}</summary><p>${esc(ft(f, 'chain'))}</p></details>
      <label class="fld"><span>${t('f.note')}</span><input id="fn-${f.id}" type="text" value="${esc(r.note || '')}" data-act="fnote" data-f="${f.id}"></label>
      <div class="photos">${thumbs(r.photos || [], 'delFP', `data-f="${f.id}"`)}${photoInput('addFP', `data-f="${f.id}"`)}</div>
    </div>` : ''}
  </div>`;
}

// ---------- feedback (required before PDF or print) ----------
const FB_AREAS = ['site', 'walk', 'machine', 'findings', 'photos', 'finish', 'report', 'calc', 'design', 'lang', 'data', 'other'];
const FB_TYPES = ['add', 'remove', 'change'];
const fbMail = a => `mailto:${(BRAND.feedbackEmails || []).join(',')}?subject=${encodeURIComponent(`Quick-Win app feedback ${a.feedback?.rating || '-'}/5`)}&body=${encodeURIComponent(fbText(a))}`;
function vFeedback() {
  const f = A.feedback || {}, cr = f.changes || [], draft = f.draft || {}, ok = fbOK(A);
  const to = (BRAND.feedbackEmails || []).join(', ');
  return `<section class="card noprint" id="fb"><h2>${t('fb.title')}</h2>
    <p class="hint">${t('fb.why')}</p>
    <div class="fld"><span>${t('fb.rate')}</span><div class="stars" role="group">${[1,2,3,4,5].map(n => `<button type="button" class="${(f.rating || 0) >= n ? 'on' : ''}" data-act="fbRate" data-v="${n}" aria-label="${esc(t('fb.starN', {n}))}" aria-pressed="${f.rating === n}">★</button>`).join('')}</div></div>
    <label class="fld"><span>${t('fb.comment')}</span><textarea id="fb-text" data-act="fbText" rows="3" placeholder="${esc(t('fb.commentPh'))}">${esc(f.text || '')}</textarea></label>
    <div class="row" id="fbActs">${to ? `<a class="btn ${ok ? '' : 'off'}" id="fbSend" href="${ok ? esc(fbMail(A)) : '#'}" data-act="fbSend">${t('fb.send')}</a>` : ''}<button class="btn ghost" data-act="fbCopy">${t('fb.copy')}</button></div>
    <p class="hint">${t('fb.mailHint', {to: esc(to)})}</p>
    <p class="note ${ok ? 'okmsg' : ''}" id="fbMsg" role="status">${ok ? t('fb.unlocked') : t('fb.locked')}</p>
    <div class="row" id="fbPdf" ${ok ? '' : 'hidden'}><button class="btn" data-act="pdf">${t('rep.pdf')}</button><button class="btn ghost" data-act="print">${t('rep.print')}</button></div>
    <details ${cr.length ? 'open' : ''}><summary>${t('fb.changes')}</summary>
    ${cr.length ? `<ul class="list">${cr.map((c, i) => `<li><span class="item"><b>${esc(t('fbt.' + c.type))}: ${esc(t('fba.' + c.area))}</b><span>${esc(c.note || '')}</span></span><button class="btn ghost sm" data-act="crDel" data-i="${i}">${t('btn.remove')}</button></li>`).join('')}</ul>` : ''}
    <div class="fld"><span>${t('fb.area')}</span><div class="chips">${FB_AREAS.map(a => `<button type="button" class="chip ${draft.area === a ? 'on' : ''}" data-act="crArea" data-v="${a}">${esc(t('fba.' + a))}</button>`).join('')}</div></div>
    <div class="fld"><span>${t('fb.kind')}</span><div class="chips">${FB_TYPES.map(a => `<button type="button" class="chip ${draft.type === a ? 'on' : ''}" data-act="crType" data-v="${a}">${esc(t('fbt.' + a))}</button>`).join('')}</div></div>
    <label class="fld"><span>${t('fb.crNote')}</span><input id="cr-note" type="text" data-act="crNote" value="${esc(draft.note || '')}"></label>
    <div class="row"><button class="btn ghost" data-act="crAdd" ${draft.area && draft.type ? '' : 'disabled'}>＋ ${t('fb.crAdd')}</button></div>
    </details></section>`;
}
// feedback e-mail text stays in English so the replies can be compiled in one sheet
const FBA_EN = {site: 'Site page', walk: 'Walk / machine list', machine: 'Machine details', findings: 'Findings', photos: 'Photos', finish: 'Finish page', report: 'Report', calc: 'Calculations', design: 'Design', lang: 'Languages', data: 'Data files', other: 'Other'};
const FBT_EN = {add: 'Add something', remove: 'Remove something', change: 'Change something'};
const fbText = a => { const f = a.feedback || {}; return `Quick-Win app feedback\nApp version: ${APP_VERSION} (values ${VALUES_META.version})\nApp language: ${UI}\nReport language: ${a.reportLang || UI}\nDate: ${a.date}\nCountry: ${a.country || '-'}\nTechnician: ${a.site.tech || '-'} (${a.site.techCompany || '-'})\nRating: ${f.rating || '-'} / 5\nComment: ${f.text || '-'}\nChange requests:\n${(f.changes || []).map(c => `- ${FBT_EN[c.type] || c.type}: ${FBA_EN[c.area] || c.area}${c.note ? ' (' + c.note + ')' : ''}`).join('\n') || '-'}`; };
function syncLock() {
  const ok = fbOK(A);
  document.querySelectorAll('[data-lock]').forEach(b => b.classList.toggle('locked', !ok));
  const send = $('#fbSend'); if (send) { send.classList.toggle('off', !ok); send.setAttribute('href', ok ? fbMail(A) : '#'); }
  const pd = $('#fbPdf'); if (pd) pd.hidden = !ok;
  const msg = $('#fbMsg'); if (msg) { msg.textContent = ok ? t('fb.unlocked') : t('fb.locked'); msg.classList.toggle('okmsg', ok); }
  const pm = $('#pdfMsg'); if (pm && ok && pm.dataset.lockmsg) { pm.textContent = ''; delete pm.dataset.lockmsg; }
}

// ---------- report ----------
function bars(rows, max, cls = '') {
  return rows.map(([l, v, txt, c]) => `<div class="bar ${cls}"><span class="bl">${esc(l)}</span><span class="bt"><i style="width:${max ? Math.max(1.5, v / max * 100) : 0}%;${c ? `background:${c}` : ''}"></i></span><span class="bv">${txt}</span></div>`).join('');
}
const FOLLOW = {vib: ['fu.vib'], noise: ['fu.ultra'], leak: ['fu.ultra'], lube: ['fu.ultra'], smell: ['fu.pd'], temp: ['fu.thermo'], parts: ['fu.thermo'], cooling: ['fu.thermo'], pq: ['fu.pq'], vsd: ['fu.load'], size: ['fu.load'], align: ['fu.laser'], mon: ['fu.cm'], store: ['fu.store']};
function vReport() {
  const rl = A.reportLang && I18N[A.reportLang] ? A.reportLang : UI;
  const locked = !fbOK(A);
  return `<div class="row between noprint"><button class="btn ghost" data-act="go" data-v="finish">‹ ${t('btn.back')}</button>
    <label class="fld inline"><span>${t('rep.lang')}</span>${langSelect('rep-lang', rl, 'repLang')}</label>
    <div class="row"><button class="btn ${locked ? 'locked' : ''}" data-lock data-act="pdf" id="pdfBtn">${t('rep.pdf')}</button><button class="btn ghost ${locked ? 'locked' : ''}" data-lock data-act="print">${t('rep.print')}</button></div></div>
  <p class="hint noprint" id="pdfMsg" ${locked ? 'data-lockmsg="1"' : ''}>${locked ? t('rep.lockedHint') : ''}</p>
  ${withLang(rl, reportHtml)}`;
}
function reportHtml() {
  const tt = calcAudit(A), T = tt.T, cur = esc(A.currency);
  const byF = {};
  for (const {c} of tt.ms) for (const p of c.parts) { const k = ft(p.f, 'name'); byF[k] = (byF[k] || 0) + c.kwh * p.share; }
  const fRows = Object.entries(byF).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const sevCount = [0, 0, 0, 0, 0, 0];
  for (const {c} of tt.ms) for (const p of c.parts) if (p.s) sevCount[p.s]++;
  const flags = tt.ms.flatMap(({m, c}) => c.flags.map(f => [m.tag || t('rep.untagged'), f]));
  const urgent = flags.filter(f => f[1].u), notes = flags.filter(f => !f[1].u);
  const actions = [];
  for (const {m, c} of tt.ms) for (const p of c.parts) actions.push({m, p, val: c.kwh * p.share, s: p.s});
  actions.sort((a, b) => (b.s >= 5) - (a.s >= 5) || b.val - a.val || b.s - a.s);
  const top = actions.slice(0, 3);
  const totalCost = tt.ms.reduce((s, x) => s + num(x.m.cost), 0);
  const payback = totalCost && T.cost ? totalCost / T.cost * 12 : null;
  const follow = new Set(actions.flatMap(a => FOLLOW[a.p.f.id] || []));
  const s = A.site, rl = L, band = t('band.' + tt.band);
  const mLine = m => [esc(m.place), esc(t('driven.' + m.driven)), m.kw ? esc(m.kw) + ' ' + esc(m.unit) : t('rep.noSize'), 'IE' + esc(m.ie), t(m.vfd ? 'rep.onVfd' : 'rep.noVfd'), esc(sl('location', m.location || 'vent')),
    m.dust && m.dust !== 'normal' ? esc(sl('dust', m.dust)) : '', m.humidity && m.humidity !== 'normal' ? esc(t('rep.humidity', {h: sl('humidity', m.humidity)})) : '', (m.ex || 'safe') !== 'safe' ? esc(sl('ex', m.ex)) : ''].filter(Boolean).join(' · ');
  return `<article class="report" id="report" lang="${rl}" dir="${dirOf(rl)}">
   <header class="rp-head"><img src="${BRAND.logo}" alt="${esc(BRAND.name)}"><div><h1>${esc(t('brand.report'))}</h1><p>${esc(s.company || t('rep.customer'))}${s.plant ? ' · ' + esc(s.plant) : ''} · ${esc(A.date)}</p></div></header>
   ${A.sample ? `<p class="warn">${t('rep.sample')}</p>` : ''}
   <section class="rp-sum">
    <h2>${t('rep.summary')}</h2>
    <p class="lead">${t('rep.lead', {min: tt.minutes || '–', findings: tn('rep.nFindings', tt.findings), machines: tn('rep.nMachines', tt.ms.length), kwh: fmt(T.sav)})}</p>
    <div class="kpis">
     <div><span>${t('kpi.energy')}</span><b><bdi>${fmt(T.sav)}</bdi></b><small>${t('kpi.energySub', {p: fmt(T.kwh ? T.sav / T.kwh * 100 : 0, 1)})}</small></div>
     <div><span>${t('kpi.cost')}</span><b><bdi>${cur} ${fmt(T.cost)}</bdi></b><small>${t('kpi.perYear')}</small></div>
     <div><span>${t('kpi.co2')}</span><b><bdi>${fmt(T.co2, 1)} t</bdi></b><small>${t('kpi.perYear')}</small></div>
     <div class="rel ${tt.band}"><span>${t('kpi.rel')}</span><b><bdi>${tt.rel}%</bdi></b><small>${band}</small></div>
    </div>
    <p class="disc"><b>${t('rep.about')}</b> ${esc(t('disclaimer'))}</p>
    ${urgent.length ? `<p class="warn">${t('rep.urgent')} ${urgent.map(f => esc(f[0] + ': ' + f[1].txt)).join('; ')}.</p>` : ''}
    <h3>${t('rep.top')}</h3>
    <ol class="topacts">${top.map(a => `<li><b>${esc(a.m.tag || t('rep.machine'))}</b>, ${esc(ft(a.p.f, 'name'))}: ${esc(ft(a.p.f, 'action'))}</li>`).join('') || `<li>${t('rep.noFindings')}</li>`}</ol>
   </section>

   <section class="pb"><h2>${t('rep.energyTitle')}</h2>
    <p>${t('rep.energyIntro', {country: esc(A.country ? cName(A.country) : t('rep.selCountry')), price: `<bdi>${cur} ${fmt(tt.price, 3)}</bdi>`, co2: fmt(tt.co2), hz: A.hz, setting: esc(sl('marine', A.marine || 'inland')), alt: num(A.altitude) ? t('rep.alt', {m: fmt(num(A.altitude))}) : ''})}</p>
    <p class="small">${t('cur.rateLine', {c: cur, r: fmt(A.rateEUR || rateOf(A.currency) || 1, 4), d: esc(A.rateDate || RATES().date)})}</p>
    <h3>${t('rep.beforeAfter')}</h3>
    ${bars([[t('rep.today'), T.kwh, fmt(T.kwh) + ' kWh', '#8a9299'], [t('rep.after'), T.kwh - T.sav, fmt(T.kwh - T.sav) + ' kWh', 'var(--green)']], T.kwh)}
    <h3>${t('rep.byFinding')}</h3>
    ${fRows.length ? bars(fRows.map(([k, v]) => [k, v, fmt(v) + ' kWh']), fRows[0][1]) : `<p class="muted">${t('rep.noEnergy')}</p>`}
    <h3>${t('rep.byMachine')}</h3>
    <table class="stack"><thead><tr><th>${t('th.machine')}</th><th>${t('th.size')}</th><th>${t('th.energy')}</th><th>${t('th.saving')}</th><th>${t('th.cost')}</th><th>${t('th.payback')}</th></tr></thead><tbody>
    ${tt.ms.map(({m, c}) => { const cs = c.sav * tt.price, pb = num(m.cost) && cs ? num(m.cost) / cs * 12 : null; return `<tr><td>${esc(m.tag || '–')}<br><small>${esc(t('driven.' + m.driven))}</small></td><td>${m.kw ? esc(m.kw) + ' ' + esc(m.unit) : '–'}, IE${esc(m.ie)}</td><td>${fmt(c.kwh)} kWh</td><td>${fmt(c.pct * 100, 1)}%${c.capped ? '*' : ''}</td><td><bdi>${cur} ${fmt(cs)}</bdi></td><td>${pb ? t('rep.months', {n: fmt(pb, 1)}) : '–'}</td></tr>`; }).join('')}
    </tbody></table>
    ${payback ? `<p>${t('rep.payback', {n: fmt(payback, 1)})}</p>` : ''}
   </section>

   <section class="pb"><h2>${t('rep.relTitle')}</h2>
    <p>${t('rep.relIntro', {rel: tt.rel, band: band.toLocaleLowerCase(loc()), findings: tn('rep.nFindings', tt.findings), seen: tt.seen})}</p>
    <h3>${t('rep.bySev')}</h3>
    ${bars([5, 4, 3, 2, 1].map(k => [t('f.sevN', {n: k}), sevCount[k], String(sevCount[k]), `var(--s${k})`]), Math.max(...sevCount, 1))}
    ${notes.length ? `<h3>${t('rep.safety')}</h3><ul>${[...new Set(notes.map(f => f[1].txt))].map(txt => `<li><b>${esc(notes.filter(f => f[1].txt === txt).map(f => f[0]).join(', '))}:</b> ${esc(txt)}</li>`).join('')}</ul>` : ''}
    <h3>${t('rep.leadTo')}</h3>
    <ul>${[...new Set(actions.map(a => a.p.f))].map(f => `<li><b>${esc(ft(f, 'name'))}:</b> ${esc(ft(f, 'chain'))}</li>`).join('')}</ul>
   </section>

   <section class="pb"><h2>${t('rep.asRecorded')}</h2>
    <p>${t('rep.asRecordedIntro')}</p>
    ${tt.ms.map(({m, c}) => `<div class="rm"><h3>${esc(m.tag || t('rep.untaggedM'))} <small>${mLine(m)}</small></h3>${exNote(m.ex)}
      ${m.photos.length ? `<div class="rphotos">${m.photos.map(p => `<img src="${p}" alt="">`).join('')}</div>` : ''}
      <table class="stack"><thead><tr><th>${t('th.finding')}</th><th>${t('th.sev')}</th><th>${t('th.seen')}</th><th>${t('th.note')}</th><th>${t('th.fix')}</th></tr></thead><tbody>
      ${c.parts.map(p => `<tr><td>${esc(ft(p.f, 'name'))}</td><td>${p.f.kind === 'ie' ? 'IE' + esc(m.ie) + ' → IE' + esc(m.target) : p.f.kind === 'level' ? t('lvl.' + ['low', 'typical', 'high'][p.r.level ?? 1]) : (p.s || '–')}</td><td>${esc((p.r.types || []).map(x => ftype(p.f, x)).join(', ') || '–')}</td><td><bdi>${esc(p.r.note || '')}</bdi></td><td>${esc(ft(p.f, 'action'))}</td></tr>`).join('')}
      </tbody></table>
      ${c.parts.some(p => p.r.photos?.length) ? `<div class="rphotos">${c.parts.flatMap(p => (p.r.photos || []).map(ph => `<figure><img src="${ph}" alt=""><figcaption>${esc(ft(p.f, 'name'))}</figcaption></figure>`)).join('')}</div>` : ''}
      ${rpics(c.parts)}
      ${m.notes ? `<p><b>${t('rep.notes')}</b> <bdi>${esc(m.notes)}</bdi></p>` : ''}</div>`).join('') || `<p class="muted">${t('rep.noMachines')}</p>`}
    ${A.notes ? `<p><b>${t('rep.genNotes')}</b> <bdi>${esc(A.notes)}</bdi></p>` : ''}
    <p class="small">${t('rep.asEntered')}</p>
   </section>

   <section class="pb"><h2>${t('rep.next')}</h2>
    <h3>1. ${t('rep.quickFixes')}</h3><ul>${actions.slice(0, 8).map(a => `<li><b>${esc(a.m.tag || t('rep.machine'))}:</b> ${esc(ft(a.p.f, 'action'))}</li>`).join('') || '<li>–</li>'}</ul>
    <h3>2. ${t('rep.followUp')}</h3><ul>${[...follow].map(x => `<li>${esc(t(x))}</li>`).join('') || '<li>–</li>'}</ul>
    <h3>3. ${t('rep.programmes')}</h3><ul>${t('rep.progList').split('|').map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h3>4. ${t('rep.deeper')}</h3><p>${t('rep.deeperText')}</p>
   </section>

   <section class="method"><h2>${t('rep.method')}</h2>
    <p>${t('rep.methodText', {capped: tt.ms.some(x => x.c.capped) ? t('rep.cappedMark') : ''})}</p>
    <p>${t('rep.sources')}</p>
    <p>${t('rep.valuesUsed', {v: esc(VALUES_META.version), d: esc(VALUES_META.date), app: APP_VERSION})}</p>
    <p class="disc"><b>${t('rep.about')}</b> ${esc(t('disclaimer'))}</p>
    <p class="foot">${esc(t('brand.footer'))}</p>
    <p class="foot">${t('rep.prepared', {tech: esc(s.tech || t('rep.theTech')), company: s.techCompany ? ', ' + esc(s.techCompany) : '', contact: s.contact ? t('rep.for', {c: esc(s.contact) + (s.role ? ' (' + esc(s.role) + ')' : '')}) : ''})}</p>
   </section>
  </article>`;
}

// ---------- updates (only when online; nothing about the user is sent) ----------
let updInfo = null, valInfo = null;
async function getJson(u) { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 't=' + Date.now(), {cache: 'no-store'}); if (!r.ok) throw new Error(r.status); return r.json(); }
async function checkUpd(manual) {
  const say = s => { const el = $('#setMsg'); if (el && manual) el.textContent = s; };
  if (!UPDATE_URL) { say(t('upd.noUrl')); return; }
  if (!navigator.onLine) { say(t('upd.offline')); return; }
  try {
    const j = await getJson(UPDATE_URL);
    ls.set('qw-upd-last', Date.now());
    const msgs = [];
    if (j?.version && vNewer(j.version, APP_VERSION)) { updInfo = j; msgs.push(t('upd.available', {v: j.version})); }
    if (j?.values?.version && vNewer(j.values.version, VALUES_META.version)) { valInfo = j.values; msgs.push(t('upd.values', {v: j.values.version})); }
    showUpd();
    say(msgs.join(' · ') || t('upd.latest', {v: APP_VERSION, vv: VALUES_META.version}));
  } catch { say(t('upd.fail')); }
}
function showUpd() {
  const b = $('#upd'); if (!b) return;
  if (!updInfo && !valInfo) { b.hidden = true; return; }
  const notes = updInfo?.notes?.[UI] || updInfo?.notes?.en || '';
  b.innerHTML = `${updInfo ? `<span><b>${t('upd.available', {v: esc(updInfo.version)})}</b>${notes ? ' · ' + esc(notes) : ''}</span><button class="btn sm" data-act="doUpd">${t('upd.now')}</button>` : ''}
    ${valInfo ? `<span><b>${t('upd.values', {v: esc(valInfo.version)})}</b>${valInfo.date ? ' · ' + esc(valInfo.date) : ''}</span><button class="btn sm" data-act="doVals">${t('upd.loadValues')}</button>` : ''}
    <button class="btn ghost sm" data-act="hideUpd" aria-label="${esc(t('btn.close'))}">×</button>`;
  b.hidden = false;
}
async function doUpd() {
  const local = location.protocol === 'file:'; // Windows installer (Edge app window) or the single-file version
  if (native() || window.electronAPI || local) { const u = (native() ? updInfo?.apk : updInfo?.windows) || updInfo?.page; if (u) { if (window.electronAPI?.openExternal) window.electronAPI.openExternal(u); else if (local) window.open(u, '_blank'); else location.href = u; /* Capacitor hands outside links to the phone's browser */ } return; }
  try { const regs = await navigator.serviceWorker?.getRegistrations?.() || []; for (const r of regs) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); } catch {}
  location.reload();
}
async function doVals() {
  try {
    const url = new URL(valInfo.url || 'values.json', UPDATE_URL).href;
    const v = await getJson(url);
    if (!vNewer(v?.meta?.version, VALUES_META.version) || !applyValues(v)) throw new Error('bad');
    ls.set('qw-values', v); valInfo = null; showUpd(); render();
    homeMsg = t('upd.valuesLoaded', {v: esc(v.meta.version)}); if (view === 'home') render();
  } catch { const b = $('#upd'); if (b) b.insertAdjacentHTML('beforeend', `<span>${t('upd.fail')}</span>`); }
}
async function updateRates(msgSel) {
  const say = s => { const el = $(msgSel); if (el) el.textContent = s; };
  if (!navigator.onLine) { say(t('upd.offline')); return; }
  say(t('cur.updating'));
  for (const u of RATES_URLS) {
    try {
      const j = await (await fetch(u, {cache: 'no-store'})).json();
      if (!j?.eur?.usd) continue;
      const want = new Set([...Object.keys(RATES_BUILTIN.rates), ...COUNTRIES.map(c => c[5]).filter(Boolean)]);
      const rates = {EUR: 1}; for (const k of want) { const v = j.eur[k.toLowerCase()]; if (v) rates[k] = +(+v).toPrecision(6); }
      ls.set('qw-rates', {date: j.date, rates});
      if (A) { if (A.priceAuto) autoPrice(); stampRate(); save(); }
      keep(() => {}); const el = $(msgSel); if (el) el.textContent = t('cur.updated', {d: j.date});
      return;
    } catch {}
  }
  say(t('upd.fail'));
}

// ---------- render ----------
function render() {
  L = UI;
  const main = $('#main');
  main.innerHTML = view === 'home' ? vHome() : view === 'site' ? vSite() : view === 'machines' ? vMachines() : view === 'machine' && M ? vMachine() : view === 'report' ? vReport() + vFeedback() : view === 'finish' ? vFinish() : vHome();
  header();
  try { window.claude?.hot?.snapshot?.(() => ({view, a: A?.id, m: M?.id, y: scrollY})); } catch {}
}
function go(v) { view = v; if (v !== 'home') homeMsg = ''; render(); scrollTo(0, 0); }
const keep = fn => { const y = scrollY; fn(); render(); scrollTo(0, y); };

// ---------- events ----------
function setPath(obj, path, v) { const k = path.split('.'); let o = obj; while (k.length > 1) o = o[k.shift()]; o[k[0]] = v; }
const F = id => (M.findings[id] ||= {on: false, types: [], photos: []});
function lockedClick() { const fb = $('#fb'); fb?.scrollIntoView({behavior: 'smooth', block: 'start'}); const m = $('#fbMsg'); if (m) { m.textContent = t('fb.locked'); m.classList.add('flash'); setTimeout(() => m.classList.remove('flash'), 1200); } }

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
  const act = b.dataset.act, d = b.dataset;
  if (act === 'new') { A = newAudit(); audits.push(A); save(); go('site'); }
  else if (act === 'sample') { A = window.SAMPLES[d.v || 'sa'][1](); A.sample = true; audits.push(A); save(); go('report'); }
  else if (act === 'open') { A = audits.find(a => a.id === d.id); if (!A.curMode) A.curMode = 'fixed'; go(A.machines.length ? 'machines' : 'site'); }
  else if (act === 'delAudit') { if (b.dataset.sure) { audits = audits.filter(a => a.id !== d.id); store.del(d.id); render(); } else { b.dataset.sure = 1; b.textContent = t('btn.sure'); } }
  else if (act === 'export') { const a = audits.find(x => x.id === d.id); if (a) { try { await exportAudit(a); } catch {} } }
  else if (act === 'go') { if (d.v === 'home') { A = null; M = null; } go(d.v); }
  else if (act === 'set') {
    const tgt = d.scope === 'm' ? M : A; let v = d.v;
    if (d.k === 'hz') v = +v; if (d.k === 'vfd') v = v === '1';
    tgt[d.k] = v; save(); keep(() => {});
  }
  else if (act === 'finish') { if (!A.walkMinutes && A.walkStart) A.walkMinutes = String(Math.max(1, Math.round((Date.now() - A.walkStart) / 60000))); save(); go('finish'); }
  else if (act === 'startWalk') { if (!A.walkStart) A.walkStart = Date.now(); save(); go('machines'); }
  else if (act === 'addM') { M = newMachine(); A.machines.push(M); save(); go('machine'); }
  else if (act === 'openM') { M = A.machines.find(m => m.id === d.id); go('machine'); }
  else if (act === 'delM') { if (b.dataset.sure) { A.machines = A.machines.filter(m => m !== M); M = null; save(); go('machines'); } else { b.dataset.sure = 1; b.textContent = t('btn.sure'); } }
  else if (act === 'toggleF') { const r = F(d.f); r.on = !r.on; if (r.on && !r.sev && (FBY[d.f].sev || FBY[d.f].kind === 'storage')) r.sev = 3; save(); keep(() => {}); }
  else if (act === 'sev') { F(d.f).sev = +d.v; save(); keep(() => {}); }
  else if (act === 'lvl') { F(d.f).level = +d.v; save(); keep(() => {}); }
  else if (act === 'type') { const r = F(d.f); r.types = r.types.includes(d.v) ? r.types.filter(x => x !== d.v) : [...r.types, d.v]; save(); keep(() => {}); }
  else if (act === 'delMP') { M.photos.splice(+d.i, 1); save(); keep(() => {}); }
  else if (act === 'delFP') { F(d.f).photos.splice(+d.i, 1); save(); keep(() => {}); }
  else if (act === 'print') { if (!fbOK(A)) return lockedClick(); if (native() || window.claude) { makePdf(); return; } try { window.print(); } catch { $('#pdfMsg').textContent = t('rep.noPrint'); } }
  else if (act === 'pdf') { if (!fbOK(A)) return lockedClick(); makePdf(); }
  else if (act === 'fbRate') { A.feedback = {...(A.feedback || {}), rating: +d.v, at: Date.now()}; save(); keep(() => {}); }
  else if (act === 'fbSend') { if (!fbOK(A)) { e.preventDefault(); return lockedClick(); } A.feedback.sentAt = Date.now(); save(); if (window.electronAPI?.openExternal) { e.preventDefault(); window.electronAPI.openExternal(fbMail(A)); } }
  else if (act === 'crArea' || act === 'crType') { const f = A.feedback ||= {}; f.draft = {...(f.draft || {}), [act === 'crArea' ? 'area' : 'type']: d.v}; save(); keep(() => {}); }
  else if (act === 'crAdd') { const f = A.feedback ||= {}; (f.changes ||= []).push({...f.draft, at: Date.now()}); f.draft = {}; save(); keep(() => {}); }
  else if (act === 'crDel') { A.feedback.changes.splice(+d.i, 1); save(); keep(() => {}); }
  else if (act === 'fbCopy') { try { await navigator.clipboard.writeText(fbText(A)); $('#fbMsg').textContent = t('fb.copied'); } catch { $('#fbMsg').textContent = t('fb.noCopy'); } }
  else if (act === 'updOn') { ls.set('qw-upd-on', d.v === '1'); keep(() => {}); }
  else if (act === 'checkUpd') checkUpd(true);
  else if (act === 'doUpd') doUpd();
  else if (act === 'doVals') doVals();
  else if (act === 'hideUpd') $('#upd').hidden = true;
  else if (act === 'rates') updateRates(view === 'home' ? '#setMsg' : '#rateMsg');
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (d.k) { const tgt = d.scope === 'm' ? M : A; setPath(tgt, d.k, el.value); if (d.k === 'price') A.priceAuto = false; save(); clearTimeout(window._rt); window._rt = setTimeout(header, 200); }
  if (d.act === 'fnote') { F(d.f).note = el.value; save(); }
  if (d.act === 'crNote') { const f = A.feedback ||= {}; f.draft = {...(f.draft || {}), note: el.value}; save(); }
  if (d.act === 'fbText') { A.feedback = {...(A.feedback || {}), text: el.value, at: Date.now()}; save(); syncLock(); }
});
document.addEventListener('change', async e => {
  const el = e.target, d = el.dataset;
  if (d.act === 'uiLang') { UI = el.value; ls.set('qw-lang', UI); applyLang(); keep(() => {}); showUpd(); return; }
  if (d.act === 'repLang') { A.reportLang = el.value; save(); keep(() => {}); return; }
  if (d.act === 'country') { setCountry(el.value); save(); keep(() => {}); return; }
  if (d.act === 'currency') { setCurrency(el.value); save(); keep(() => {}); return; }
  if (d.act === 'importFile') {
    const f = el.files?.[0]; if (!f) return;
    const r = await importFile(f);
    homeMsg = r.err ? esc(r.err) : t('data.imported', {name: esc(r.a.site.company || t('home.unnamed'))});
    el.value = ''; A = null; M = null; view = 'home'; render(); return;
  }
  if (el.tagName === 'SELECT' && d.k) { keep(() => {}); return; }
  if (el.type === 'file') {
    const out = (await Promise.all([...el.files].map(readPhoto))).filter(Boolean);
    if (d.act === 'addMP') M.photos.push(...out); else if (d.act === 'addFP') F(d.f).photos.push(...out);
    save(); keep(() => {}); return;
  }
  if (d.k && ['kw', 'load', 'hours', 'price', 'co2', 'walkMinutes', 'machinesSeen', 'cost', 'altitude'].includes(d.k)) keep(() => {});
});

// ---------- PDF ----------
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
// page footer drawn as an image so every language (also Arabic) renders correctly
function footImg(text, rtl) {
  const c = document.createElement('canvas'), W = 1900, H = 46; c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#6e6e6e'; x.font = '26px Archivo, "Noto Sans Arabic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  try { x.direction = rtl ? 'rtl' : 'ltr'; } catch {}
  x.fillText(text, W / 2, H / 2, W - 20);
  return c.toDataURL('image/png');
}
const dataUrl = async u => { const bl = await (await fetch(u)).blob(); return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(bl); }); };
let pageCss = null;
async function cssForSvg() {
  if (pageCss) return pageCss;
  let css = [...document.querySelectorAll('style')].map(x => x.textContent).join('\n').replace(/body\.pdfmode/g, '.pdfmode').replace(/(^|\})\s*body\{/g, '$1 body,.svgroot{').replace(/\[dir=rtl\] body/g, '[dir=rtl] .svgroot');
  for (const m of new Set(css.match(/url\(([^)'"]+\.woff2)\)/g) || [])) { const f = m.slice(4, -1); try { css = css.split(m).join(`url(${await dataUrl(f)})`); } catch {} }
  return (pageCss = css);
}
// Arabic PDF: render the report with the browser engine (SVG foreignObject), then cut it into A4 pages between blocks
async function rtlPdf(el, rl) {
  const W = 718, S = 2, pxmm = W / 190, pageH = Math.floor(275 * pxmm), dir = dirOf(rl);
  const clone = el.cloneNode(true);
  for (const img of clone.querySelectorAll('img')) if (!img.src.startsWith('data:')) { try { img.src = await dataUrl(img.src); } catch {} }
  const xhtml = new XMLSerializer().serializeToString(clone), css = await cssForSvg();
  // lay the report out in a hidden A4-wide frame to find where pages can break
  const fr = document.createElement('iframe'); fr.style.cssText = `position:fixed;left:-20000px;top:0;width:${W}px;height:1200px;border:0;visibility:hidden`;
  document.body.appendChild(fr);
  const doc = fr.contentDocument; doc.open();
  doc.write(`<!DOCTYPE html><html dir="${dir}" lang="${rl}"><head><meta charset="utf-8"><style>${css}</style></head><body class="svgroot pdfmode" style="margin:0;background:#fff">${xhtml}</body></html>`); doc.close();
  try { await doc.fonts.ready; } catch {}
  await Promise.all([...doc.images].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
  await new Promise(r => setTimeout(r, 50));
  const rep = doc.getElementById('report'), base = rep.getBoundingClientRect().top, total = Math.ceil(rep.getBoundingClientRect().height);
  const box = n => { const r = n.getBoundingClientRect(); return [r.top - base, r.bottom - base]; };
  const forced = [...rep.querySelectorAll('.pb')].map(n => box(n)[0]).filter(y => y > 10);
  const keep = [...rep.querySelectorAll('.bar, tr, .kpis, figure, .rphotos, .rm h3, p, li, h2, h3, .disc, .warn')].map(box);
  fr.remove();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${total}"><foreignObject x="0" y="0" width="${W}" height="${total}"><div xmlns="http://www.w3.org/1999/xhtml" class="svgroot pdfmode" dir="${dir}" lang="${rl}" style="width:${W}px;margin:0;background:#fff"><style>${css.replace(/</g, '\\3c ')}</style>${xhtml}</div></foreignObject></svg>`;
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const full = document.createElement('canvas'); full.width = W * S; full.height = total * S;
  const fx = full.getContext('2d'); fx.fillStyle = '#fff'; fx.fillRect(0, 0, full.width, full.height); fx.drawImage(img, 0, 0, W * S, total * S);
  const pdf = await html2pdf().set({margin: 0, jsPDF: {unit: 'mm', format: 'a4'}}).from(document.createElement('div')).toPdf().get('pdf');
  let y = 0, page = 0;
  while (y < total - 2) {
    let cut = Math.min(total, y + pageH);
    const f = forced.find(v => v > y + 20 && v < cut); if (f) cut = f;
    else if (cut < total) { for (const [a, b] of keep) if (a < cut && b > cut && b - a < pageH && a > y + 20) cut = Math.min(cut, a); }
    if (cut <= y + 20) cut = Math.min(total, y + pageH);
    const c = document.createElement('canvas'); c.width = full.width; c.height = Math.ceil((cut - y) * S);
    const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(full, 0, -y * S);
    if (page++) pdf.addPage();
    pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 10, 10, 190, (cut - y) / pxmm);
    y = cut;
  }
  const n = pdf.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.addImage(footImg(withLang(rl, () => t('rep.pdfFoot', {i, n})), true), 'PNG', 10, 288.5, 190, 4.6); }
  return pdf.output('blob');
}
async function makePdf() {
  const msg = $('#pdfMsg'), btn = $('#pdfBtn');
  if (btn) btn.disabled = true; if (msg) msg.textContent = t('rep.preparing');
  try {
    if (!window.html2pdf) await loadScript('html2pdf.bundle.min.js').catch(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'));
    try { await document.fonts?.ready; } catch {}
    const el = $('#report'), rl = el.getAttribute('lang') || UI, rtl = dirOf(rl) === 'rtl';
    document.body.classList.add('pdfmode');
    const name = `${withLang(rl, () => t('rep.fileName'))} ${safeName(A.site.company) || 'customer'} ${A.date}.pdf`;
    if (rtl) {   // right-to-left text (Arabic) is drawn by the browser itself, so letters join and words keep their order
      const blob = await rtlPdf(el, rl);
      document.body.classList.remove('pdfmode'); window.__lastPdf = blob;
      const r = await saveBlob(name, blob);
      if (msg) msg.textContent = r === 'cancel' ? t('rep.cancelled') : t(r === 'shared' ? 'rep.pdfShared' : 'rep.pdfSaved');
      if (btn) btn.disabled = false; return;
    }
    const w = html2pdf().set({margin: [10, 10, 12, 10], image: {type: 'jpeg', quality: 0.9}, html2canvas: {scale: 2, backgroundColor: '#ffffff'}, jsPDF: {unit: 'mm', format: 'a4'}, pagebreak: {mode: ['css'], before: '.pb', avoid: ['.bar', 'tr', '.kpis', 'figure', '.rphotos', '.rm h3']}}).from(el).toPdf();
    await w.get('pdf').then(pdf => { const n = pdf.internal.getNumberOfPages(); for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.addImage(footImg(withLang(rl, () => t('rep.pdfFoot', {i, n})), rtl), 'PNG', 10, 288.5, 190, 4.6); } });
    const blob = await w.outputPdf('blob');
    document.body.classList.remove('pdfmode');
    window.__lastPdf = blob;
    const r = await saveBlob(name, blob);
    if (msg) msg.textContent = r === 'cancel' ? t('rep.cancelled') : t(r === 'shared' ? 'rep.pdfShared' : 'rep.pdfSaved');
  } catch (err) {
    document.body.classList.remove('pdfmode');
    console.log('pdf error', err?.message || err); if (msg) msg.textContent = err?.code === 'declined' ? t('rep.cancelled') : t('rep.pdfFail');
  }
  if (btn) btn.disabled = false;
}

window.__mk = (o, f) => Object.assign(newMachine(), o, {findings: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Object.assign({on: true, types: [], photos: []}, v)]))});
window.__api = {newAudit, setCountry, setCurrency, setA: a => { A = a; }, importFile, exportAudit, calcAudit, get A() { return A; }};
// ---------- start ----------
$('#brand').addEventListener('click', () => { A = null; M = null; go('home'); });
(async () => {
  idb = await openDB();
  audits = await store.all();
  if (!window.SAMPLES) { for (const a of audits.filter(x => x.sample)) store.del(a.id); audits = audits.filter(x => !x.sample); }
  for (const a of audits) mem.set(a.id, a);
  const hot = window.claude?.hot;
  const boot = d => {
    if (d?.a) { A = audits.find(a => a.id === d.a) || null; M = A?.machines.find(m => m.id === d.m) || null; view = A ? d.view : 'home'; if (view === 'machine' && !M) view = 'machines'; }
    render(); if (d?.y) scrollTo(0, d.y);
  };
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
  setInterval(() => { if (A && !A.walkMinutes && A.walkStart) header(); }, 30000);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !native() && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
  const autoUpd = () => { if (ls.get('qw-upd-on', true) && UPDATE_URL && navigator.onLine && Date.now() - ls.get('qw-upd-last', 0) > 6 * 3600e3) checkUpd(false); };
  autoUpd(); addEventListener('online', autoUpd);
})();
}
