(function () {
'use strict';
const D = window.GR_DATA, C = window.Core; let ST = D.stops, LAST = ST.length - 1; const $ = id => document.getElementById(id);
const COL = ['#c8102e', '#1d5fb4', '#0b7a55', '#7b3fb5', '#b84a00', '#00707f', '#a3206f', '#55630f', '#3b3fa8', '#8a4b20', '#2f6b2f', '#5b5b66'];
const REF = D.ref; const RY = { pru: [3.5, 300, 450], std: [4, 350, 500], sou: [5, 450, 650] };
const WEB = /^https?:$/.test(location.protocol), PWA = window.isSecureContext && WEB && 'caches' in window && 'serviceWorker' in navigator;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = x => x.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), n0 = x => Math.round(x).toLocaleString('fr-FR');
const hm = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const clock = h => hm(h % 24) + (h >= 24 ? ' (lendemain)' : '');
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const idx = n => ST.findIndex(s => s.n === n), dateFr = y => y ? new Date(y + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
let toastT; function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 5000); }

/* ---------- état ---------- */
const BASES = { classique: 'IGN Classique', standard: 'IGN Standard', photo: 'Photo aérienne IGN', topo: 'OpenTopoMap' };
const DEF = { nights: D.plans[0].nights, opts: {}, extras: [], starts: {}, log: {}, adapt: true, marks: true, slow: 0, ry: REF ? 'parc' : 'std', hs: 4, vu: 350, vd: 500, start: '07:00', pause: 1, date: '', obj: 22, cap: 40, gite: false, base: 'classique', aw: 420, ph: 190, mh: 0, noA: false, noP: false };
const S = Object.assign({}, DEF);
const applyRef = () => { if (S.ry !== 'parc') return; const f = 1 + S.slow / 100; S.hs = Math.round(REF.hs / f * 10) / 10; S.vu = Math.round(REF.vu / f / 10) * 10; S.vd = Math.round(REF.vd / f / 10) * 10; };
function adopt(o) { // n'accepte que des valeurs plausibles : stockage local, lien partagé ou fichier restauré
  if (!o || typeof o !== 'object') return;
  for (const k of ['hs', 'vu', 'vd', 'pause', 'obj', 'cap', 'aw', 'ph', 'mh', 'slow']) if (Number.isFinite(+o[k]) && o[k] !== '' && o[k] !== null && (+o[k] > 0 || k === 'pause' || k === 'mh' || k === 'slow')) S[k] = +o[k];
  for (const k of ['gite', 'noA', 'noP', 'adapt', 'marks']) if (typeof o[k] === 'boolean') S[k] = o[k];
  if (/^\d\d:\d\d$/.test(o.start)) S.start = o.start; if (o.date === '' || /^\d{4}-\d\d-\d\d$/.test(o.date)) S.date = o.date;
  if (['pru', 'std', 'sou', 'perso'].includes(o.ry) || (o.ry === 'parc' && REF)) S.ry = o.ry; if (o.ry === 'moi' && REF) { S.ry = 'parc'; S.slow = 0; } applyRef();
  if (Array.isArray(o.extras)) S.extras = o.extras.filter(x => x && typeof x.n === 'string' && Number.isFinite(x.lon) && Number.isFinite(x.lat)).slice(0, 30).map(x => ({ n: x.n.slice(0, 40), lon: x.lon, lat: x.lat, kind: 'libre' }));
  if (o.starts && typeof o.starts === 'object') { S.starts = {}; for (const k in o.starts) if (/^\d\d:\d\d$/.test(o.starts[k])) S.starts[k] = o.starts[k]; }
  if (o.log && typeof o.log === 'object') { S.log = {}; for (const k in o.log) { const x = o.log[k]; if (x && /^\d\d:\d\d$/.test(x.d) && /^\d\d:\d\d$/.test(x.a) && +x.p >= 0) S.log[k] = { d: x.d, a: x.a, p: +x.p }; } }
  if (o.extras || o.opts) rebuildRoute(); if (BASES[o.base]) S.base = o.base;
  if (o.opts && typeof o.opts === 'object') { S.opts = {}; for (const v of D.variants) if (o.opts[v.id]) S.opts[v.id] = true; }
  if (Array.isArray(o.nights)) { const n = [...new Set(o.nights.map(idx))].filter(i => i > 0 && i < LAST).sort((a, b) => a - b); S.nights = n.map(i => ST[i].n); }
}
function save() { put('gr20_v3', JSON.stringify(S)); }
let R, days, PK, sel = -1, tab = 'plan';
function rebuildRoute() { R = C.buildRoute(D, S.opts, S.extras); ST = R.stops; LAST = R.last; PK = C.peaks(R.pts, 200).map(i => R.pts[i]); }
applyRef(); rebuildRoute();
try { const s = get('gr20_v3'); if (s) { const o = JSON.parse(s); adopt(o); } else { // reprise de la version précédente (arrêts numérotés, sans Ciottulu)
  const o = JSON.parse(get('gr20_v2') || 'null'); if (o) { if (Array.isArray(o.nights)) o.nights = o.nights.map(i => D.stops[i >= 5 ? i + 1 : i]?.n); adopt(o); } } } catch (e) {}
{ const h = new URLSearchParams(location.hash.slice(1)); if (h.has('n')) { if (!get('gr20_v3') || confirm('Remplacer ton découpage actuel par celui du lien ?')) { const ex = (h.get('x') || '').split('|').filter(Boolean).map(t => { const [lon, lat, ...n] = t.split('~'); return { lon: +lon, lat: +lat, n: n.join('~') }; }), nn = h.get('n').split('.'); adopt({ extras: ex, nights: nn.map(i => i[0] === 'p' ? (D.places || [])[+i.slice(1)]?.n : i[0] === 'x' ? ex[+i.slice(1)]?.n : D.stops[+i]?.n), opts: Object.fromEntries((h.get('v') || '').split('.').map(v => [v, true])), hs: h.get('hs'), vu: h.get('vu'), vd: h.get('vd'), ry: h.get('r'), slow: h.get('l') || undefined, date: h.get('d') || '', start: h.get('s') }); save(); } history.replaceState(null, '', location.pathname + location.search); } }

const speeds = () => ({ hs: S.hs, vu: S.vu, vd: S.vd });
const h2 = t => { const [h, m] = t.split(':').map(Number); return h + m / 60; }, realOf = x => { let v = h2(x.a) - h2(x.d); if (v < 0) v += 24; return v - x.p; };
let factor = 1;
function compute() { days = C.days(R, S.nights.map(idx), speeds()); const done = days.filter(d => S.log[ST[d.b].n] && realOf(S.log[ST[d.b].n]) > 0).map(d => ({ real: realOf(S.log[ST[d.b].n]), plan: d.t })); factor = S.adapt ? C.pace(done) : 1;
  for (const d of days) { const x = S.log[ST[d.b].n], v = x && realOf(x) > 0 ? realOf(x) : 0; d.base = d.t; d.f = v ? v / d.t : factor; d.done = !!v; d.t *= d.f; } if (sel >= days.length) sel = -1; }
const col = i => COL[i % COL.length], dayAt = km => { const i = days.findIndex(d => km <= d.k1 + 1e-6); return i < 0 ? days.length - 1 : i; };
const level = d => d.eff > S.cap ? 'bad' : d.eff > S.cap * .85 ? 'warn' : 'ok', LV = { ok: 'sous le plafond', warn: 'proche du plafond', bad: 'au-dessus du plafond' };
const startOf = i => { const n = ST[days[i].b].n; return days[i].done ? S.log[n].d : S.starts[n] || S.start; }, startH = i => { const [h, m] = startOf(i).split(':').map(Number); return h + m / 60; };
function arrival(i) {
  const a = startH(i) + days[i].t + (days[i].done ? S.log[ST[days[i].b].n].p : S.pause), s = C.sun(C.addDays(S.date, i), ST[days[i].b].lat, ST[days[i].b].lon), g = s ? s.set - a : null;
  return { a, s, cls: g === null ? '' : g < 0 ? 't-bad' : g < 1 ? 't-warn' : '', txt: g === null ? '' : g < 0 ? ', après le coucher du soleil (' + hm(s.set) + ')' : g < 1 ? ', ' + Math.round(g * 60) + ' min avant la nuit' : '' };
}
function setNights(list, keep) { S.nights = [...new Set(list)].map(idx).filter(i => i > 0 && i < LAST).sort((a, b) => a - b).map(i => ST[i].n); const n = S.extras.length; S.extras = S.extras.filter(x => S.nights.includes(x.n)); if (keep !== true) sel = -1; refresh(n !== S.extras.length); }
/* Termine une étape au kilomètre voulu : arrêt connu s'il est à moins de 400 m, sinon point libre. */
function cutAt(km, replace) {
  const near = ST.map((s, i) => [Math.abs(R.pts[R.at[i]][3] - km), i]).filter(x => x[1] > 0 && x[1] < LAST).sort((a, b) => a[0] - b[0])[0], rest = S.nights.filter(n => n !== replace); let n;
  if (near && near[0] < .4) n = ST[near[1]].n; else { const p = C.atKm(R.pts, km); let k = 1; while (idx(n = 'Point libre ' + k) >= 0 && n !== replace) k++; S.extras = S.extras.filter(x => x.n !== replace); S.extras.push({ n, lon: p[0], lat: p[1], kind: 'libre' }); rebuildRoute(); }
  setNights(rest.concat(n)); const i = days.findIndex(d => ST[d.b].n === n); if (i >= 0) select(i, true); toast(`Étape terminée à ${n}, ${n1(days[i].km)} km et +${n0(days[i].up)} m ce jour-là.`);
}
function rename(a, b) { b = b.trim().slice(0, 40); if (!b || idx(b) >= 0) { toast('Ce nom est vide ou déjà pris.'); return; } const x = S.extras.find(x => x.n === a); if (!x) return; x.n = b; S.nights = S.nights.map(n => n === a ? b : n); for (const k of ['note:', 'rsv:']) if (get(k + a)) put(k + b, get(k + a)); if (S.starts[a]) { S.starts[b] = S.starts[a]; delete S.starts[a]; } refresh(true); }
const addNight = n => setNights(S.nights.concat(n)), delNight = n => setNights(S.nights.filter(x => x !== n));

/* ---------- carte ---------- */
let map, styleToken = 0, cursor, me, markers = [], d3 = false;
const WMTS = (l, f) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${l}&STYLE=normal&FORMAT=image/${f}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
const IGN_STYLE = s => `https://data.geopf.fr/annexes/ressources/vectorTiles/styles/PLAN.IGN/${s}.json`, IGN_TILES = 'https://data.geopf.fr/tms/1.0.0/PLAN.IGN/{z}/{x}/{y}.pbf', DEM = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp';
const raster = (tiles, max, attribution) => ({ version: 8, sources: { fond: { type: 'raster', tiles, tileSize: 256, maxzoom: max, attribution } }, layers: [{ id: 'fond', type: 'raster', source: 'fond' }] });
const EMPTY = () => ({ version: 8, sources: {}, layers: [] });
async function baseStyle(b) {
  if (b === 'photo') return raster([WMTS('ORTHOIMAGERY.ORTHOPHOTOS', 'jpeg')], 18, '© IGN');
  if (b === 'topo') return raster(['a', 'b', 'c'].map(s => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`), 17, '© OpenStreetMap, SRTM | OpenTopoMap (CC-BY-SA)');
  try {
    const r = await fetch(IGN_STYLE(b)); if (!r.ok) throw 0; const j = await r.json();
    for (const k in j.sources) if (j.sources[k].type === 'vector') j.sources[k] = { type: 'vector', tiles: j.sources[k].tiles || [IGN_TILES], maxzoom: 16, attribution: '© IGN' };
    delete j.center; delete j.zoom; return j;
  } catch (e) { return raster([WMTS('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'png')], 18, '© IGN'); }
}
function geo() { return { type: 'FeatureCollection', features: days.map((d, i) => ({ type: 'Feature', properties: { i, c: col(i) }, geometry: { type: 'LineString', coordinates: R.pts.slice(d.i0, d.i1 + 1).map(p => [p[0], p[1]]) } })) }; }
const dim = (on, off) => sel < 0 ? on : ['case', ['==', ['get', 'i'], sel], on, off];
function overlay(st) {
  st.sources.jours = { type: 'geojson', data: geo() }; const L = { 'line-cap': 'round', 'line-join': 'round' };
  st.layers.push({ id: 'j-bord', type: 'line', source: 'jours', layout: L, paint: { 'line-color': '#fff', 'line-width': 7, 'line-opacity': dim(.9, .3) } }, { id: 'j-trace', type: 'line', source: 'jours', layout: L, paint: { 'line-color': ['get', 'c'], 'line-width': 4, 'line-opacity': dim(1, .35) } }, { id: 'j-clic', type: 'line', source: 'jours', layout: L, paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 24 } });
  if (d3) { st.sources.relief = { type: 'raster-dem', tiles: [DEM], tileSize: 512, encoding: 'terrarium', maxzoom: 12, attribution: '© Mapterhorn' }; st.terrain = { source: 'relief', exaggeration: 1.2 }; st.sky = { 'sky-color': '#8fb8d8', 'horizon-color': '#e8eef0', 'fog-color': '#e8eef0' }; }
  return st;
}
async function loadBase() { if (!map) return; const t = ++styleToken, st = await baseStyle(S.base); if (t !== styleToken) return; map.setStyle(overlay(st), { diff: false }); }
function bounds(a, b) { const x = new maplibregl.LngLatBounds(); for (let i = a; i <= b; i++) x.extend([R.pts[i][0], R.pts[i][1]]); return x; }
const pad = () => { const h = map.getContainer().clientHeight; return { top: Math.min(34, h * .12), bottom: innerWidth < 900 && $('app').dataset.view === 'grande' ? 110 : Math.min(40, h * .12), left: 40, right: Math.max(52, Math.min(110, map.getContainer().clientWidth * .2)) }; };
function fit() { if (!map) return; const d = wide ? null : days[sel]; map.fitBounds(d ? bounds(d.i0, d.i1) : bounds(0, R.pts.length - 1), { padding: pad(), duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 700, bearing: map.getBearing(), pitch: map.getPitch() }); }
function mk(cls, html, p, opt) { const e = document.createElement(opt && opt.btn ? 'button' : 'div'); e.className = cls; e.innerHTML = html; const m = new maplibregl.Marker(Object.assign({ element: e, anchor: 'center' }, opt && opt.m)).setLngLat([p[0], p[1]]).addTo(map); markers.push(m); return e; }
function popup(i) {
  const s = ST[i], on = S.nights.includes(s.n), e = document.createElement('div');
  e.innerHTML = `<b>${esc(s.n)}</b><br>${n0(s.ele)} m · km ${n1(R.km[i])}${s.kind === 'gite' ? '<br>Hôtel ou gîte, hors refuge' : s.kind === 'est' ? '<br>Position estimée' : s.kind === 'libre' ? '<br>Point libre, sans hébergement connu' : ''}<br><button class="main">${on ? 'Retirer cette nuit' : 'Dormir ici'}</button>`;
  const p = new maplibregl.Popup({ offset: 14, maxWidth: '240px' }).setLngLat([s.lon, s.lat]).setDOMContent(e).addTo(map);
  e.querySelector('button').onclick = () => { p.remove(); on ? delNight(s.n) : addNight(s.n); };
}
function info(p, h) { new maplibregl.Popup({ offset: 12, maxWidth: '260px' }).setLngLat([p[0], p[1]]).setHTML(h).addTo(map); }
function drawMarkers() {
  if (!map) return; markers.forEach(m => m.remove()); markers = [];
  for (const p of PK) if (sel < 0 || (p[3] >= days[sel].k0 && p[3] <= days[sel].k1)) mk('pk', '▲ ' + n0(p[2]), p, { m: { anchor: 'bottom' } });
  days.forEach((d, i) => { if (sel >= 0 && i !== sel) return; for (let k = 5; k < d.k1 - d.k0 - 1; k += 5) mk('jal', k, C.atKm(R.pts, d.k0 + k)).style.setProperty('--c', col(i)); });
  ST.forEach((s, i) => { const j = days.findIndex(d => d.b === i); if (i === 0 || j >= 0) return; const e = mk('stop', '', [s.lon, s.lat], { btn: 1 }); e.setAttribute('aria-label', s.n); e.title = s.n; e.onclick = ev => { ev.stopPropagation(); popup(i); }; });
  const st = mk('night', '<b>D</b><span>' + esc(ST[0].n) + '</span>', [ST[0].lon, ST[0].lat], { m: { anchor: 'left', offset: [-13, 0] } }); st.style.setProperty('--c', '#17211c');
  days.forEach((d, i) => { const s = ST[d.b], e = mk('night' + (sel >= 0 && sel !== i ? ' dim' : ''), `<b>J${i + 1}</b><span>${esc(s.n)}</span>`, [s.lon, s.lat], { btn: 1, m: { anchor: 'left', offset: [-13, 0] } }); e.style.setProperty('--c', col(i)); e.onclick = ev => { ev.stopPropagation(); if (e.moved) return; select(i); if (d.b !== LAST) popup(d.b); };
    if (d.b !== LAST) { const m = markers[markers.length - 1], lo = d.k0 + .5, hi = days[i + 1].k1 - .5, pos = () => { const g = m.getLngLat(); return Math.max(lo, Math.min(hi, C.project(R.pts, g.lng, g.lat).km)); }; m.setDraggable(true); e.title = 'Glisse pour déplacer la fin de l\'étape'; m.on('dragstart', () => e.moved = 1); m.on('drag', () => point(pos())); m.on('dragend', () => { const k = pos(); point(null); cutAt(k, s.n); }); } });
  if (S.marks) { const on = k => sel < 0 || (k >= days[sel].k0 - .1 && k <= days[sel].k1 + .1);
    for (const w of R.water) if (on(w.km)) { const e = mk('wat', '', [w.lon, w.lat], { btn: 1 }); e.setAttribute('aria-label', w.n); e.title = w.n; e.onclick = ev => { ev.stopPropagation(); info([w.lon, w.lat], `<b>${esc(w.n)}</b><br>km ${n1(w.km)}, à ${n0(w.off)} m de la trace${w.i ? '<br>Débit intermittent' : ''}<br><a href="https://www.refuges.info/point/${w.id}" target="_blank" rel="noopener">Fiche Refuges.info</a>`); }; }
    for (const x of R.exits) if (on(x.km)) { const q = C.atKm(R.pts, x.km), e = mk('exi', '⇲', q, { btn: 1, m: { anchor: 'right', offset: [-16, 0] } }); e.setAttribute('aria-label', 'Échappatoire vers ' + x.to); e.title = 'Échappatoire vers ' + x.to; e.onclick = ev => { ev.stopPropagation(); info(q, `<b>${esc(x.to)}</b><br>${esc(x.how)} ${esc(x.then)}`); }; } }
  if (tab === 'food') foodMarkers();
}
function paintMap() { if (!map || !map.getLayer('j-trace')) return; map.getSource('jours').setData(geo()); restyle(); }
function restyle() { if (!map || !map.getLayer('j-trace')) return; map.setPaintProperty('j-trace', 'line-opacity', dim(1, .35)); map.setPaintProperty('j-bord', 'line-opacity', dim(.9, .3)); }
function initMap() {
  try {
    map = new maplibregl.Map({ container: 'map', style: overlay(EMPTY()), bounds: bounds(0, R.pts.length - 1), fitBoundsOptions: { padding: { top: 34, bottom: 34, left: 40, right: 60 } }, maxPitch: 75, maxZoom: 17.5, attributionControl: { compact: true }, locale: { 'NavigationControl.ZoomIn': 'Zoomer', 'NavigationControl.ZoomOut': 'Dézoomer', 'NavigationControl.ResetBearing': 'Remettre le nord en haut', 'GeolocateControl.FindMyLocation': 'Ma position', 'GeolocateControl.LocationNotAvailable': 'Position indisponible', 'Popup.Close': 'Fermer' } });
  } catch (e) { map = null; toast('La carte a besoin de WebGL, absent ou désactivé dans ce navigateur. Le plan reste utilisable.'); return; }
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true })); map.addControl(new maplibregl.ScaleControl({}), 'bottom-right');
  const g = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true, showAccuracyCircle: true }); map.addControl(g);
  g.on('geolocate', e => { const p = C.project(R.pts, e.coords.longitude, e.coords.latitude), i = dayAt(p.km), d = days[i]; me = p; S.fix = undefined; put('fix', JSON.stringify({ lat: e.coords.latitude, lon: e.coords.longitude, alt: e.coords.altitude, acc: e.coords.accuracy, t: Date.now() }));
    toast(p.m > 2000 ? 'Tu es à ' + n1(p.m / 1000) + ' km de la trace.' : `J${i + 1}, km ${n1(p.km - d.k0)} : encore ${n1(d.k1 - p.km)} km jusqu'à ${ST[d.b].n}` + (p.m > 60 ? `. Trace à ${n0(p.m)} m.` : '.')); drawCursor(); });
  g.on('error', e => toast(e.code === 1 ? 'Position refusée. Autorise-la dans les réglages du navigateur.' : 'Position indisponible pour le moment.'));
  const z = () => { const c = map.getContainer().classList, v = map.getZoom(); c.toggle('z0', v < 10.3); c.toggle('z00', v < 8.3); }; map.on('zoom', z); z();
  map.on('click', 'j-clic', e => { const p = C.project(R.pts, e.lngLat.lng, e.lngLat.lat); select(e.features[0].properties.i, true); point(p.km);
    const i = dayAt(p.km), d = days[i], q = C.atKm(R.pts, p.km), b = document.createElement('div'); b.innerHTML = `<b>J${i + 1}, km ${n1(p.km - d.k0)}</b><br>${n0(q[2])} m<br><button class="main">Terminer l'étape ici</button>`; const o = new maplibregl.Popup({ maxWidth: '240px' }).setLngLat([q[0], q[1]]).setDOMContent(b).addTo(map); b.querySelector('button').onclick = () => { o.remove(); cutAt(p.km); }; });
  map.on('mousemove', 'j-clic', e => { map.getCanvas().style.cursor = 'pointer'; point(C.project(R.pts, e.lngLat.lng, e.lngLat.lat).km); }); map.on('mouseleave', 'j-clic', () => { map.getCanvas().style.cursor = ''; point(null); });
  let bad = 0; map.on('error', e => { if (e.sourceId && e.sourceId !== 'jours' && !bad) { bad = 1; toast(navigator.onLine ? 'Le fond de carte ne répond pas. Essaie un autre fond.' : 'Hors connexion : seules les zones enregistrées s\'affichent.'); setTimeout(() => bad = 0, 60000); } });
  const c = document.createElement('div'); c.className = 'cur'; cursor = new maplibregl.Marker({ element: c });
  loadBase();
}

/* ---------- repères de pente sur le profil ---------- */
function slopesOf(i) { const d = days[i]; return C.slopes(R.pts, d.i0, d.i1).map(q => { const c = C.climb(R.pts, q.i0, q.i1), up = q.d > 0; return { up, km: q.km, m: up ? c[0] : c[1], t: C.hours(q.km, c[0], c[1], speeds()) * d.f, from: R.pts[q.i0], at: R.pts[q.i0][3] - d.k0 }; }); }
const about = h => { const m = Math.max(5, Math.round(h * 12) * 5); return m < 60 ? m + ' min' : hm(m / 60); };
/* Bandeau sous le profil : une case par côte ou descente, aussi large qu'elle. Le tracé reste libre. */
const BAND = 46;
function labels(x, i, X, Y, y) { x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
  const d = days[i];
  for (const q of slopesOf(i)) { const k0 = q.from[3], a = X(k0), b = X(k0 + q.km), w = b - a, c = q.up ? '#ffd166' : '#9fd3ff', m = (a + b) / 2;
    x.fillStyle = c; x.globalAlpha = .13; x.fillRect(a + 1, y, Math.max(0, w - 2), BAND); x.globalAlpha = 1; x.fillRect(a + 1, y, Math.max(0, w - 2), 2);
    x.beginPath(); x.arc(a, Y(q.from[2]), 2.5, 0, 7); x.fill();
    const fit = t => x.measureText(t).width <= w - 4, up = `${q.up ? '+' : '−'}${n0(Math.round(q.m / 10) * 10)} m`;
    x.font = '600 11px system-ui,sans-serif'; const A = fit(up) ? up : fit(up.slice(0, -2)) ? up.slice(0, -2) : ''; if (!A) { const g = q.up ? '↗' : '↘'; if (fit(g)) x.fillText(g, m, y + 13); continue; }
    x.fillText(A, m, y + 12); x.font = '11px system-ui,sans-serif'; x.fillStyle = '#f4f5f2';
    [`${n1(q.km)} km`, about(q.t)].forEach((t, n) => { if (fit(t)) x.fillText(t, m, y + 25 + n * 13); }); }
  x.restore(); }
function drawMini() { const c = $('mini'); if (!c || sel < 0) return; const W = c.clientWidth, H = c.clientHeight; if (W < 50 || H < 40) return; const r = devicePixelRatio || 1; c.width = W * r; c.height = H * r; const x = c.getContext('2d'); x.scale(r, r);
  const d = days[sel], P = R.pts.slice(d.i0, d.i1 + 1); let lo = 1e9, hi = 0; for (const p of P) { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); }
  const base = H - BAND - 3, X = k => 4 + (W - 8) * (k - d.k0) / (d.k1 - d.k0), Y = e => 6 + (base - 10) * (1 - (e - lo) / (hi - lo || 1));
  x.beginPath(); P.forEach((p, k) => k ? x.lineTo(X(p[3]), Y(p[2])) : x.moveTo(X(p[3]), Y(p[2]))); x.strokeStyle = '#ffd166'; x.lineWidth = 2; x.lineJoin = 'round'; x.stroke(); x.lineTo(X(d.k1), base); x.lineTo(X(d.k0), base); x.fillStyle = '#ffd166'; x.globalAlpha = .14; x.fill(); x.globalAlpha = 1;
  labels(x, sel, X, Y, H - BAND); }

/* ---------- profil : fond dessiné une fois, curseur sur un second canevas ---------- */
let G = null, curKm = null;
function color(v) { const e = color.e || (color.e = document.body.appendChild(Object.assign(document.createElement('i'), { hidden: true }))); e.style.color = `var(${v})`; return getComputedStyle(e).color; }
function ctx(c) { const b = $('cw').getBoundingClientRect(), r = devicePixelRatio || 1; c.width = b.width * r; c.height = b.height * r; const x = c.getContext('2d'); x.scale(r, r); x.font = '12px system-ui,sans-serif'; return x; }
function drawProfile() {
  const W = $('cw').clientWidth, H = $('cw').clientHeight; if (W < 50 || H < 40) { G = null; return; }
  const d = days[sel], a = d ? d.k0 : 0, b = d ? d.k1 : R.pts[R.pts.length - 1][3], P = R.pts.slice(d ? d.i0 : 0, (d ? d.i1 : R.pts.length - 1) + 1);
  let lo = 1e9, hi = 0; for (const p of P) { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); }
  const y0 = d ? Math.floor(lo / 100) * 100 : 0, y1 = Math.ceil((hi + (hi - y0) * .06) / 100) * 100, l = 54, r = 14, t = 20, u = d ? BAND + 24 : 20;
  const X = k => l + (W - l - r) * (k - a) / (b - a), Y = e => t + (H - t - u) * (1 - (e - y0) / (y1 - y0)); G = { X, Y, a, b, l, r, t, H, W, u };
  const x = ctx($('c0')), ink = color('--ink'), mut = color('--mut'), line = color('--line'); x.clearRect(0, 0, W, H); x.textBaseline = 'middle';
  const st = [100, 200, 500, 1000].find(s => (y1 - y0) / s <= Math.max(2, (H - t - u) / 26)) || 1000; x.strokeStyle = line; x.fillStyle = mut; x.textAlign = 'right';
  for (let e = Math.ceil(y0 / st) * st; e <= y1; e += st) { const y = Math.round(Y(e)) + .5; x.beginPath(); x.moveTo(l, y); x.lineTo(W - r, y); x.stroke(); x.fillText(n0(e) + ' m', l - 7, y); }
  days.forEach((q, i) => { if (d && i !== sel) return; const s = R.pts.slice(q.i0, q.i1 + 1); x.beginPath(); s.forEach((p, k) => k ? x.lineTo(X(p[3]), Y(p[2])) : x.moveTo(X(p[3]), Y(p[2]))); x.strokeStyle = x.fillStyle = col(i); x.lineWidth = 2; x.lineJoin = 'round'; x.stroke(); x.lineTo(X(q.k1), Y(y0)); x.lineTo(X(q.k0), Y(y0)); x.globalAlpha = .2; x.fill(); x.globalAlpha = 1;
    if (!d) { x.textAlign = 'center'; x.fillStyle = ink; x.fillText('J' + (i + 1), (X(q.k0) + X(q.k1)) / 2, 9); if (i) { x.strokeStyle = line; x.lineWidth = 1; x.beginPath(); x.moveTo(X(q.k0), 4); x.lineTo(X(q.k0), H - u); x.stroke(); } } });
  if (d) { let end = -1e9; for (let i = d.a; i <= d.b; i++) { const k = R.pts[R.at[i]][3], px = X(k), w = x.measureText(ST[i].n).width; x.strokeStyle = mut; x.lineWidth = 1; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(px, 16); x.lineTo(px, H - u); x.stroke(); x.setLineDash([]); const s = Math.max(l, Math.min(W - r - w, px - w / 2)); if (s < end + 8 && i !== d.b) continue; if (s < end + 8) continue; x.fillStyle = ink; x.textAlign = 'left'; x.fillText(ST[i].n, s, 8); end = s + w; } }
  if (d) labels(x, sel, X, Y, H - u + 3);
  x.fillStyle = mut; x.textAlign = 'center'; const len = b - a, ks = [1, 2, 5, 10, 20, 25, 50].find(s => (W - l - r) / (len / s) > 52) || 50; for (let k = 0; k <= len; k += ks) x.fillText(k + (k ? '' : ' km'), X(a + k), H - 9);
  drawCursor();
}
function drawCursor() {
  if (!G) return; const x = ctx($('c1')); x.clearRect(0, 0, G.W, G.H); const v = (km, c) => { if (km < G.a || km > G.b) return; const p = C.atKm(R.pts, km); x.strokeStyle = x.fillStyle = c; x.beginPath(); x.moveTo(G.X(km), G.t - 4); x.lineTo(G.X(km), G.H - G.u); x.stroke(); x.beginPath(); x.arc(G.X(km), G.Y(p[2]), 4.5, 0, 7); x.fill(); };
  if (me && me.m < 2000) v(me.km, '#1d7fe0'); if (curKm !== null) v(curKm, color('--red'));
}
function ptxt() {
  if (curKm === null) { const d = days[sel]; $('ptxt').textContent = d ? `J${sel + 1} : ${ST[d.a].n} → ${ST[d.b].n}` : 'Profil complet'; return; }
  const i = dayAt(curKm), d = days[i], p = C.atKm(R.pts, curKm), u = Math.max(0, curKm - .1), w = Math.min(R.pts[R.pts.length - 1][3], curKm + .1), g = (C.atKm(R.pts, w)[2] - C.atKm(R.pts, u)[2]) / ((w - u) * 10);
  $('ptxt').textContent = `J${i + 1}, km ${n1(curKm - d.k0)} · ${n0(p[2])} m · pente ${g < 0 ? '−' : ''}${Math.abs(Math.round(g))} %`;
}
function point(km) { curKm = km; ptxt(); drawCursor(); if (!map) return; if (km === null) cursor.remove(); else { const p = C.atKm(R.pts, km); cursor.setLngLat([p[0], p[1]]).addTo(map); } }
{ const c = $('c1'), km = e => { const b = c.getBoundingClientRect(); return Math.max(G.a, Math.min(G.b, G.a + (e.clientX - b.left - G.l) / (G.W - G.l - G.r) * (G.b - G.a))); }; let raf;
  c.onpointermove = e => { if (!G) return; const k = km(e); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => point(k)); };
  c.onpointerdown = e => { if (G) point(km(e)); }; c.onclick = e => { if (!G || !map) return; const k = km(e), p = C.atKm(R.pts, k); point(k); map.easeTo({ center: [p[0], p[1]], zoom: Math.max(map.getZoom(), 12.5) }); }; c.onpointerleave = e => { if (e.pointerType === 'mouse') { cancelAnimationFrame(raf); point(null); } }; }

/* ---------- panneau ---------- */
const rsv = n => get('rsv:' + n) || '', RSV = { '': 'À faire', a: 'Demandée', r: 'Réservée' };
function option(i) { return `${ST[i].n}${ST[i].kind === 'gite' ? ' (hôtel, gîte)' : ST[i].kind === 'est' ? ' (estimé)' : ST[i].kind === 'libre' ? ' (libre)' : ''}`; }
const spark = (d, w, h, fill) => { const P = R.pts.slice(d.i0, d.i1 + 1), n = 48, q = []; for (let k = 0; k <= n; k++) { const p = P[Math.round(k * (P.length - 1) / n)]; q.push(`${(k * w / n).toFixed(1)} ${(h - 2 - (p[2] - 200) / 2500 * (h - 4)).toFixed(1)}`); } const l = 'M' + q.join(' L'); return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${fill ? `<path class="a" d="${l} L${w} ${h} L0 ${h} Z"/>` : ''}<path class="l" d="${l}" vector-effect="non-scaling-stroke"/></svg>`; };
function renderPlan() {
  $('days').innerHTML = days.map((d, i) => { const L = level(d); return `<button class="d ${L}" data-day="${i}" style="--c:${col(i)}"><span class="n">J${i + 1}</span><span class="t"><b>${esc(ST[d.b].n)}</b><span class="m">${n1(d.km)} km · +${n0(d.up)} m · ${hm(d.t)}${d.done ? ' · fait' : ''}</span><span class="e"><i style="--w:${Math.min(100, d.eff / S.cap * 100)}%"></i></span><span class="sr">Effort ${n1(d.eff)}, ${LV[L]}</span></span>${spark(d, 76, 44)}</button>`; }).join('');
  const T = days.reduce((s, d) => ({ km: s.km + d.km, up: s.up + d.up, dn: s.dn + d.dn }), { km: 0, up: 0, dn: 0 });
  $('sum').textContent = `${days.length} jours · ${n1(T.km)} km · +${n0(T.up)} m · ${n1(T.km / days.length)} km/jour (objectif ${S.obj})`;
  $('plans').innerHTML = D.plans.map((p, i) => `<button data-plan="${i}" aria-pressed="${p.nights.join() === S.nights.join()}">${esc(p.label)}</button>`).join('');
  let h = '<table><thead><tr><th>Découpage équilibré</th><th class="r">Jour le plus dur</th><th class="r">Plus longue marche</th><th><span class="sr">Action</span></th></tr></thead><tbody>';
  for (let n = 7; n <= 12; n++) { const r = C.balance(R, ST, n, S.gite); if (!r) continue; const q = C.days(R, r, speeds()), e = Math.max(...q.map(d => d.eff)), on = r.map(i => ST[i].n).join() === S.nights.join();
    h += `<tr><td>${n} jours</td><td class="r ${e > S.cap ? 't-bad' : 't-ok'}">effort ${n1(e)}</td><td class="r">${hm(Math.max(...q.map(d => d.t)))}</td><td><button class="mini" data-bal="${n}" aria-pressed="${on}">${on ? 'Choisi' : 'Choisir'}</button></td></tr>`; }
  $('cmp').innerHTML = h + '</tbody></table>'; $('gite').checked = S.gite;
  $('vars').innerHTML = D.variants.map(v => { const o = D.legs[v.leg], a = v.alt, k = a.km - o.km, u = a.up - o.up; return `<label class="ck"><input type="checkbox" data-var="${v.id}"${S.opts[v.id] ? ' checked' : ''}><span>${esc(v.label)} <span class="num">(${k < 0 ? '−' : '+'}${n1(Math.abs(k))} km, ${u < 0 ? '−' : '+'}${n0(Math.abs(u))} m de D+)</span><br><small>${esc(v.note)}</small></span></label>`; }).join('');
}
function contact(n) {
  const c = D.contacts[n]; if (!c) return ''; const tel = t => `<a href="tel:${esc(t)}">${esc(t.replace(/^\+33(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '0$1 $2 $3 $4 $5'))}</a>`;
  if (c.type === 'parc') return (c.note ? `<p class="box">${esc(c.note)}</p>` : '') + `<p class="hint">Refuge du Parc. <a href="${esc(D.booking.url)}" target="_blank" rel="noopener">Réserver en ligne</a>, ou centrale au ${D.booking.tel.map(tel).join(' ou ')}.</p>`;
  return (c.note ? `<p class="hint">${esc(c.note)}</p>` : '') + (c.items ? '<ul class="ct">' + c.items.map(x => `<li>${esc(x.name)} : ${[x.tel && tel(x.tel), x.tel2 && tel(x.tel2), x.mail && `<a href="mailto:${esc(x.mail)}">${esc(x.mail)}</a>`, x.site && `<a href="${esc(x.site)}" target="_blank" rel="noopener">site</a>`].filter(Boolean).join(', ')}</li>`).join('') + '</ul>' : '');
}
const rsvSel = n => `<select data-rsv="${esc(n)}" aria-label="Réservation ${esc(n)}">${Object.keys(RSV).map(k => `<option value="${k}"${rsv(n) === k ? ' selected' : ''}>${RSV[k]}</option>`).join('')}</select>`;
function dayInfo(i) { const d = days[i], P = R.pts.slice(d.i0, d.i1 + 1); let hi = P[0], lo = P[0]; for (const p of P) { if (p[2] > hi[2]) hi = p; if (p[2] < lo[2]) lo = p; } const mid = []; for (let k = d.a; k <= d.b; k++) { const s = C.seg(R, d.a, k, speeds()); mid.push({ n: ST[k].n, ele: ST[k].ele, km: s.km, t: s.t * d.f }); } return { d, hi, lo, mid }; }
/* Résumé d'abord ; tout le détail à la demande. */
let full = false, mapOpen = false, big = false, wide = false, carnetY = 0;
function chips(d) { const W = R.water.filter(w => w.km >= d.k0 - .1 && w.km <= d.k1 + .1), at = []; for (let k = d.a; k <= d.b; k++) at.push(R.pts[R.at[k]][3]); const dry = C.dry(W.filter(w => !w.i).map(w => w.km).concat(at), d.k0, d.k1), X = R.exits.filter(x => x.km >= d.k0 + .5 && x.km <= d.k1 - .5), n = ST[d.b].n, c = [];
  c.push(`<span class="chip eau">${W.length} source${W.length > 1 ? 's' : ''} · ${n1(dry.len)} km sans eau</span>`); c.push(`<span class="chip">${X.length ? 'Sortie en route : ' + X.map(x => esc(x.to)).join(', ') : 'Pas de sortie en cours d\'étape'}</span>`);
  if (d.b !== LAST) c.push(`<span class="chip">Nuit : ${rsv(n) ? RSV[rsv(n)].toLowerCase() : 'à réserver'}</span>`); if (/^Pas de dortoir/.test(D.contacts[n]?.note || '')) c.push('<span class="chip bad">Pas de dortoir</span>'); return `<div class="chips">${c.join('')}</div>`; }
function renderDay() {
  const e = $('p-day'); if (sel < 0) { e.innerHTML = '<p>Choisis une étape dans le carnet.</p><div class="row"><button data-day="-1">Ouvrir le carnet</button></div>'; return; }
  const { d, hi, lo, mid } = dayInfo(sel), A = arrival(sel), B = ST[d.b], L = level(d), vs = D.variants.filter(v => idx(D.stops[v.leg].n) < d.b && idx(D.stops[v.leg + 1].n) > d.a), hs0 = startH(sel), lim = sel + 1 < days.length ? days[sel + 1].b : LAST, o = []; for (let k = d.a + 1; k < LAST; k++) if (k < lim || k === d.b) o.push(`<option value="${k}"${k === d.b ? ' selected' : ''}>${esc(option(k))}</option>`);
  const head = `<div class="stepper"><button class="back" data-day="-1">‹ Toutes les étapes</button><button data-step="${sel - 1}" aria-label="Étape précédente"${sel ? '' : ' disabled'}>‹ J${sel || 1}</button><button data-step="${sel + 1}" aria-label="Étape suivante"${sel < days.length - 1 ? '' : ' disabled'}>J${Math.min(sel + 2, days.length)} ›</button></div>
<p class="kicker">Jour ${sel + 1} sur ${days.length}${S.date ? ' · ' + dateFr(C.addDays(S.date, sel)) : ''}</p><h3>${esc(ST[d.a].n)} → ${esc(B.n)}</h3>
<dl><div><dt>Distance</dt><dd>${n1(d.km)} km</dd></div><div><dt>Montée</dt><dd>${n0(d.up)} m</dd></div><div><dt>Descente</dt><dd>${n0(d.dn)} m</dd></div><div><dt>Marche</dt><dd>${hm(d.t)}</dd></div><div><dt>Arrivée</dt><dd class="${A.cls}">${clock(A.a)}</dd></div><div><dt>Effort</dt><dd class="t-${L}">${n1(d.eff)}</dd></div></dl>
<div class="mini-prof"><canvas id="mini" role="img" aria-label="Profil de l'étape, avec les montées et descentes"></canvas></div>${chips(d)}
<button class="main wide" data-full aria-expanded="${full}">${full ? 'Réduire' : 'Toutes les infos de l\'étape'}</button>`;
  if (!full) { e.innerHTML = head; drawMini(); return; }
  e.innerHTML = head + `
<p class="hint">${S.date ? `Soleil de ${hm(A.s.rise)} à ${hm(A.s.set)}. ` : ''}Effort ${LV[L]} (${S.cap}). Point haut ${n0(hi[2])} m au km ${n1(hi[3] - d.k0)}, point bas ${n0(lo[2])} m au km ${n1(lo[3] - d.k0)}.${A.txt ? ' Arrivée' + esc(A.txt.replace(/^,/, '')) + '.' : ''}</p>
<h2>Montées et descentes</h2><table><thead><tr><th>Départ au km</th><th class="r">Distance</th><th class="r">Dénivelé</th><th class="r">Durée</th></tr></thead><tbody>${slopesOf(sel).map(q => `<tr><td>${n1(q.at)}</td><td class="r">${n1(q.km)} km</td><td class="r">${q.up ? '↗ +' : '↘ −'}${n0(q.m)} m</td><td>${about(q.t)}</td></tr>`).join('')}</tbody></table><p class="hint">Valeurs approximatives, sans les pauses. Les retournements de moins de 150 m sont absorbés.</p>
<table><thead><tr><th>Passage</th><th class="r">km</th><th class="r">Altitude</th><th class="r">Heure, hors pauses</th></tr></thead><tbody>${mid.map((x, k) => `<tr><td>${esc(x.n)}</td><td class="r">${n1(x.km)}</td><td class="r">${n0(x.ele)} m</td><td>${clock(hs0 + x.t)}${k && k < mid.length - 1 ? `<br><button class="mini" data-add="${esc(x.n)}">Dormir ici</button>` : ''}</td></tr>`).join('')}</tbody></table>
<div id="wxday"></div>
<h2>Retoucher l'étape</h2>${d.b === LAST ? '' : `<label class="night-sel">Nuit de ce jour<select data-night="${sel}">${o.join('')}<option value="">Continuer sans dormir ici</option></select></label>`}<div class="grid"><label>Départ ce jour-là<input type="time" data-start value="${startOf(sel)}"></label>${d.b === LAST ? '' : `<label>Fin de l'étape, au km<input type="number" data-end step="0.1" min="1" inputmode="decimal" value="${(R.pts[d.i1][3] - d.k0).toFixed(1)}"></label>`}${B.kind === 'libre' ? `<label>Nom du point<input data-name="${esc(B.n)}" value="${esc(B.n)}" maxlength="40"></label>` : ''}</div><p class="hint">Sur la carte, clique sur la trace pour y finir une étape, ou fais glisser une pastille de nuit.</p>${B.kind === 'libre' ? '<div class="box"><p>Point libre : aucun hébergement connu ici. Sans tente, vérifie qu\'un lit existe. Le bivouac est interdit hors des refuges.</p></div>' : ''}
${vs.length ? '<div class="box">' + vs.map(v => `<p><b>${esc(v.label)}</b> : ${S.opts[v.id] ? 'option activée' : 'option non activée'}. ${esc(v.note)}</p>`).join('') + '</div>' : ''}
${d.b === LAST ? '' : `<h2>Nuit à ${esc(B.n)}</h2>${rsvSel(B.n)}<div style="height:8px"></div>${contact(B.n)}`}
${logBox(d, B.n)}<h2><label for="note">Notes</label></h2><textarea id="note" data-note="${esc(B.n)}" placeholder="Eau, ravitaillement, horaires des repas">${esc(get('note:' + B.n) || '')}</textarea><p></p>${terrain(d)}<h2>Où manger</h2>${foodDay(d)}<p></p><button data-gpx="${sel}">Envoyer ce jour vers la montre (GPX)</button>`; wxDay();
}
function renderBook() {
  const n = days.filter(d => d.b !== LAST), ok = n.filter(d => rsv(ST[d.b].n) === 'r').length;
  $('p-book').innerHTML = `<h3>${ok} nuit${ok > 1 ? 's' : ''} réservée${ok > 1 ? 's' : ''} sur ${n.length}</h3>` + n.map((d, i) => `<div class="b"><div class="top"><div><b>J${i + 1} ${esc(ST[d.b].n)}</b>${S.date ? `<br><small>${dateFr(C.addDays(S.date, i))}</small>` : ''}</div>${rsvSel(ST[d.b].n)}</div>${contact(ST[d.b].n)}</div>`).join('')
    + `<div class="box"><p><b>Centrale du Parc</b> : <a href="mailto:${esc(D.booking.mail)}">${esc(D.booking.mail)}</a>, ${esc(D.booking.hours)}.</p><ul>${D.booking.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p class="hint">Sources : ${D.booking.sources.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(new URL(u).hostname.replace('www.', ''))}</a>`).join(', ')}</p></div>` + transport() + '<h2>Budget et sac</h2>' + listHtml('budget') + listHtml('sac') + '<h2>En cas de problème</h2><button id="sos">Urgence et position GPS</button>';
  $('sos').onclick = () => { sos(); $('sosd').showModal(); };
  listBind($('p-book'));
}

/* ---------- météo (Open-Meteo, sans clé) ---------- */
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }, gap = y => Math.round((Date.parse(y) - Date.parse(today())) / 864e5);
const ICON = { sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2"/>', cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"/>', fog: '<path d="M4 8h16M2 13h18M5 18h16"/>' };
ICON.rain = '<path d="M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 7a3.5 3.5 0 0 0 1 7zM8 17l-1 4M13 17l-1 4M18 17l-1 4"/>'; ICON.snow = '<path d="M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 7a3.5 3.5 0 0 0 1 7zM7 19h.1M12 21h.1M17 19h.1"/>'; ICON.storm = '<path d="M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 7a3.5 3.5 0 0 0 1 7zM13 15l-3 4h4l-3 4"/>';
const ico = c => `<svg class="ic" viewBox="0 0 24 24" role="img" aria-label="${C.wxName(c)}">${ICON[C.wxKind(c)]}</svg>`, FC = 'https://api.open-meteo.com/v1/forecast?timezone=Europe%2FParis&', AR = 'https://archive-api.open-meteo.com/v1/archive?timezone=Europe%2FParis&';
const loc = P => `latitude=${P.map(p => p.lat.toFixed(3))}&longitude=${P.map(p => p.lon.toFixed(3))}&elevation=${P.map(p => Math.round(p.ele))}`;
const DAILY = 'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max', HOURLY = 'hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_gusts_10m';
const store = k => { try { return JSON.parse(get(k)); } catch (e) { return null; } };
/* Réponse gardée une heure, et réutilisée hors connexion avec sa date. */
async function wxGet(key, url, max) { const old = store('wx:' + key); if (old && old.u === url && Date.now() - old.t < max) return old; try { const r = await fetch(url); if (!r.ok) throw 0; const j = await r.json(), o = { u: url, t: Date.now(), d: Array.isArray(j) ? j : [j] }; put('wx:' + key, JSON.stringify(o)); return o; } catch (e) { if (old && old.u === url) return Object.assign({ stale: 1 }, old); throw e; } }
const highOf = i => { const q = dayInfo(i).hi; return { lon: q[0], lat: q[1], ele: q[2], km: q[3] }; };
const d1 = () => S.date || C.addDays(today(), 1);
const inRange = () => d1() ? days.map((d, i) => i).filter(i => { const g = gap(C.addDays(d1(), i)); return g >= 0 && g <= 15; }) : [];
async function trekWx() { const I = inRange(); if (!I.length) return null; const P = []; for (const i of I) P.push(ST[days[i].b], highOf(i)); const o = await wxGet('trek', FC + loc(P) + `&${DAILY}&${HOURLY}&start_date=${C.addDays(d1(), I[0])}&end_date=${C.addDays(d1(), I[I.length - 1])}`, 36e5), out = {};
  I.forEach((i, k) => { const day = C.addDays(d1(), i), pick = x => { const j = x.daily.time.indexOf(day), g = f => x.daily[f] ? x.daily[f][j] : null; return { code: g('weather_code'), max: g('temperature_2m_max'), min: g('temperature_2m_min'), mm: g('precipitation_sum'), pr: g('precipitation_probability_max'), gust: g('wind_gusts_10m_max'), h: x.hourly.time.map((t, q) => ({ t, c: x.hourly.weather_code[q], T: x.hourly.temperature_2m[q], p: x.hourly.precipitation_probability[q], g: x.hourly.wind_gusts_10m[q] })).filter(q => q.t.slice(0, 10) === day) }; }; out[i] = { night: pick(o.d[2 * k]), high: pick(o.d[2 * k + 1]) }; }); return { out, t: o.t, stale: o.stale }; }
function highTime(i) { const d = days[i], h = highOf(i), j = R.pts.findIndex(p => p[3] >= h.km), c = C.climb(R.pts, d.i0, j); return startH(i) + C.hours(h.km - d.k0, c[0], c[1], speeds()) * d.f; }
function alerts(w, i) { const a = [], hr = x => +x.t.slice(11, 13), st = w.high.h.find(x => x.c >= 95 && hr(x) >= 6), H = highTime(i); if (st) a.push(`Orage prévu dès ${hr(st)} h au point haut, où tu passes vers ${hm(H)}.`); if (w.high.gust >= 60) a.push(`Rafales de ${n0(w.high.gust)} km/h au point haut.`); if (w.high.mm >= 10) a.push(`${n0(w.high.mm)} mm de pluie.`); if (w.high.h.some(x => C.wxKind(x.c) === 'snow')) a.push('Neige possible en altitude.'); return a; }
const deg = x => x == null ? '?' : Math.round(x) + '°', when = o => `Prévision Open-Meteo du ${new Date(o.t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${o.stale ? ', hors connexion' : ''}.`;
function strip(h) { return '<div class="strip">' + h.filter(x => { const q = +x.t.slice(11, 13); return q >= 6 && q <= 21 && q % 3 === 0; }).map(x => `<div><small>${+x.t.slice(11, 13)} h</small>${ico(x.c)}<b>${deg(x.T)}</b><small>${x.p == null ? '' : x.p + ' %'}</small><small>${n0(x.g)} km/h</small></div>`).join('') + '</div>'; }
let wxN = 0;
async function wxDay() { const n = ++wxN, i = sel, e = $('wxday'); if (!e || !inRange().includes(i)) return; e.innerHTML = '<p class="hint">Météo en cours de chargement.</p>'; try { const o = await trekWx(); if (n !== wxN || !$('wxday')) return; const w = o.out[i], a = alerts(w, i); $('wxday').innerHTML = `<h2>Météo au point haut</h2>${strip(w.high.h)}${a.map(x => `<p class="t-bad">${x}</p>`).join('')}<p class="hint">Nuit à ${esc(ST[days[i].b].n)} : ${deg(w.night.min)}. ${when(o)}</p>`; } catch (x) { if (n === wxN && $('wxday')) $('wxday').innerHTML = '<p class="hint">Météo indisponible.</p>'; } }
async function climate() { const P = days.slice(0, -1).map(d => ST[d.b]).concat(ST[LAST]), md = i => { const x = C.addDays(d1(), i); return [+x.slice(5, 7), +x.slice(8, 10)]; }, a = C.addDays(d1(), -3), b = C.addDays(d1(), days.length + 2), key = 'norm:' + a + P.map(p => p.n).join();
  const old = store(key); if (old) return old; const Y = +today().slice(0, 4), span = +b.slice(0, 4) - +a.slice(0, 4), last = Y - 1 - span, set = P.map(() => []);
  for (let k = 0; k < 10; k += 2) await Promise.all([k, k + 1].map(async q => { const y = last - q, fix = (d, o) => (y + o) + (d.slice(5) === '02-29' ? '-02-28' : d.slice(4)); const r = await fetch(AR + loc(P) + `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&start_date=${fix(a, 0)}&end_date=${fix(b, span)}`); if (!r.ok) throw 0; const j = await r.json(); (Array.isArray(j) ? j : [j]).forEach((x, m) => set[m].push({ time: x.daily.time, tmax: x.daily.temperature_2m_max, tmin: x.daily.temperature_2m_min, rain: x.daily.precipitation_sum })); }));
  const o = { years: [last - 9, last], v: set.map((s, i) => C.normals(s, md(i))) }; put(key, JSON.stringify(o)); return o; }
let wxStop = '';
function renderWx() {
  if (!wxStop || idx(wxStop) < 0) wxStop = ST[days[0].b].n; const I = inRange();
  $('p-wx').innerHTML = `<p class="wstart"><span>${S.date ? `Départ le <b>${dateFr(S.date).replace(/\.$/, '')}</b>.` : `Aucune date choisie : prévision à partir de <b>demain, ${dateFr(d1()).replace(/\.$/, '')}</b>.`}</span> <button class="mini" id="wset">${S.date ? 'Modifier' : 'Choisir la date'}</button></p><div id="wtrek"></div><h2>Prévision à 7 jours</h2><select id="wstop" aria-label="Lieu">${ST.map(s => `<option${s.n === wxStop ? ' selected' : ''}>${esc(s.n)}</option>`).join('')}</select><div id="wplace"></div><p class="hint">Modèles à maille de quelques kilomètres, ajustés à l'altitude. En montagne, un orage local peut leur échapper : consulte aussi <a href="https://vigilance.meteofrance.fr" target="_blank" rel="noopener">Météo-France</a> et le gardien. Données <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>, CC BY 4.0.</p>`;
  $('wset').onclick = () => { show('tools'); $('date').focus(); }; $('wstop').onchange = () => { wxStop = $('wstop').value; place(); }; place(); trek(I);
}
async function place() { const n = ++place.n, e = $('wplace'), s = ST[idx(wxStop)]; e.innerHTML = '<p class="hint">Chargement.</p>'; let h; try { const o = await wxGet('p:' + s.n, FC + loc([s]) + `&${DAILY}&forecast_days=7`, 36e5), d = o.d[0].daily; h = '<table><tbody>' + d.time.map((t, i) => `<tr><td>${dateFr(t)}</td><td>${ico(d.weather_code[i])} ${C.wxName(d.weather_code[i])}</td><td class="r">${deg(d.temperature_2m_min[i])} / ${deg(d.temperature_2m_max[i])}</td><td>${n1(d.precipitation_sum[i] || 0)} mm<br><small>${n0(d.wind_gusts_10m_max[i])} km/h</small></td></tr>`).join('') + `</tbody></table><p class="hint">À ${n0(s.ele)} m. Pluie du jour et rafale maximale. ${when(o)}</p>`; } catch (x) { h = '<p>Météo indisponible. Elle demande une connexion.</p>'; } if (n === place.n && $('wplace')) $('wplace').innerHTML = h; } place.n = 0;
async function trek(I) { const n = ++trek.n, e = $('wtrek'), out = h => { if (n === trek.n && $('wtrek')) $('wtrek').innerHTML = h; };
  out('<p class="hint">Chargement.</p>');
  if (I.length) { try { const o = await trekWx(); return out('<h2>Sur le parcours</h2>' + days.map((d, i) => { const w = o.out[i]; if (!w) return `<div class="b"><b>J${i + 1} ${esc(ST[d.b].n)}</b><br><small>Hors de la fenêtre de prévision.</small></div>`; const a = alerts(w, i); return `<div class="b"><div class="top"><div><b>J${i + 1} ${esc(ST[d.b].n)}</b><br><small>${dateFr(C.addDays(d1(), i))}</small></div><div class="wv">${ico(w.high.code)} ${C.wxName(w.high.code)}</div></div><small class="num">Point haut ${deg(w.high.min)} / ${deg(w.high.max)}, rafales ${n0(w.high.gust)} km/h, pluie ${n1(w.high.mm || 0)} mm (${w.high.pr ?? '?'} %). Nuit ${deg(w.night.min)}.</small>${a.map(x => `<br><span class="t-bad">${x}</span>`).join('')}</div>`; }).join('') + `<p class="hint">${when(o)} Au-delà de 5 jours, la tendance seule est fiable.</p>`); } catch (x) { return out('<p>Prévision indisponible. Elle demande une connexion.</p>'); } }
  if (gap(d1()) < 0) return out('<p>Cette date est passée.</p>');
  try { const c = await climate(); out(`<h2>Moyennes de saison</h2><table><thead><tr><th>Nuit</th><th class="r">Au plus froid</th><th class="r">Au plus chaud</th><th class="r">Jours de pluie</th></tr></thead><tbody>${days.map((d, i) => { const v = c.v[i]; return v ? `<tr><td>J${i + 1} ${esc(ST[d.b].n)}</td><td class="r">${deg(v.tmin)}</td><td class="r">${deg(v.tmax)}</td><td>${Math.round(v.wet * 100)} %</td></tr>` : ''; }).join('')}</tbody></table><p class="hint">Moyennes ${c.years[0]} à ${c.years[1]}, à 3 jours près, à l'altitude du lieu. Un jour de pluie compte au moins 1 mm. La prévision réelle s'affichera 15 jours avant.</p>`); } catch (x) { out('<p>Moyennes de saison indisponibles. Elles demandent une connexion.</p>'); } } trek.n = 0;

/* ---------- tables ---------- */
const FT = D.tables || { trail: [], towns: [], guides: [] }; let ff = 'all';
const mine = v => { if (v) put('tables', JSON.stringify(v)); return store('tables') || []; };
const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`, tripad = q => 'https://www.tripadvisor.fr/Search?q=' + encodeURIComponent(q), gmap = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const telF = t => `<a href="tel:${esc(t)}">${esc(t.replace(/^\+33(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '0$1 $2 $3 $4 $5'))}</a>`;
const table = (x, town) => `<div class="b"><b>${esc(x.n)}</b>${x.mi ? ` <a class="tag mi" href="${esc(x.mi[1])}" target="_blank" rel="noopener">Michelin : ${esc(x.mi[0])}</a>` : ''}${x.gm ? ` <a class="tag gm" href="${esc(x.gm[1])}" target="_blank" rel="noopener">Gault&amp;Millau : ${esc(x.gm[0])}</a>` : ''}${x.note ? `<br><small>${esc(x.note)}</small>` : ''}<div class="ln">${[x.tel && telF(x.tel), x.site && ext(x.site, 'Site'), ext(tripad(x.n + ' ' + town), 'Avis Tripadvisor'), ext(gmap(x.n + ' ' + town + ' Corse'), 'Plan')].filter(Boolean).join('')}</div></div>`;
const ok = x => ff === 'all' || (ff === 'mi' && x.mi) || (ff === 'gm' && x.gm);
function foodDay(d) { const h = []; for (let k = d.a + (d.a ? 1 : 0); k <= d.b; k++) { const n = ST[k].n, T = FT.trail.filter(x => x.at === n), M = mine().filter(x => x.at === n); if (T.length || M.length) h.push(`<h4>${esc(n)}, km ${n1(R.km[k] - R.km[d.a])}</h4>` + T.map(x => table(x, n)).join('') + M.map(x => `<div class="b"><b>${esc(x.n)}</b>${x.url ? '<div class="ln">' + ext(x.url, 'Lien') + '</div>' : ''}</div>`).join('')); } return (h.join('') || '<p class="hint">Aucun restaurant recensé sur cette étape.</p>') + (D.contacts[ST[d.b].n]?.type === 'parc' ? '<p class="hint">Au refuge, le gardien propose en général un repas, à demander en arrivant.</p>' : ''); }
function renderFood() {
  const M = mine(), dist = w => { let b = [1e9]; for (const s of ST) { const k = C.km2(s, w); if (k < b[0]) b = [k, s.n]; } return b; }, zones = [...new Set(FT.towns.map(w => w.zone))];
  const tr = ff === 'mi' ? [] : ST.filter(s => FT.trail.some(x => x.at === s.n && ok(x)));
  $('p-food').innerHTML = `<div class="row">${[['all', 'Toutes'], ['mi', 'Michelin'], ['gm', 'Gault&Millau']].map(([k, t]) => `<button data-ff="${k}" aria-pressed="${ff === k}">${esc(t)}</button>`).join('')}</div>`
    + (tr.length ? '<h2>Sur le chemin</h2>' + tr.map(s => `<h4>${esc(s.n)}, km ${n1(R.km[idx(s.n)])}</h4>` + FT.trail.filter(x => x.at === s.n && ok(x)).map(x => table(x, s.n)).join('')).join('') : '')
    + zones.map(z => { const W = FT.towns.filter(w => w.zone === z && w.list.some(ok)); return W.length ? `<h2>${esc(z)}</h2>` + W.map(w => { const q = dist(w); return `<h4>${esc(w.n)} <small>à ${n0(q[0])} km de ${esc(q[1])} à vol d'oiseau</small> <button class="mini" data-fly="${w.lon},${w.lat}">Voir</button></h4>` + w.list.filter(ok).map(x => table(x, w.n)).join(''); }).join('') : ''; }).join('')
    + `<h2>Mes adresses</h2>${M.map((x, i) => `<div class="b"><b>${esc(x.n)}</b> <small>${esc(x.at)}</small><div class="ln">${x.url ? ext(x.url, 'Lien') : ''}<button class="mini" data-fav="${i}">Retirer</button></div></div>`).join('')}<div class="grid" style="margin-top:10px"><label>Nom<input id="fn" maxlength="80"></label><label>Lien, par exemple Tripadvisor<input id="fu" type="url" inputmode="url"></label><label>Près de<select id="fa">${ST.map(s => `<option>${esc(s.n)}</option>`).join('')}</select></label></div><button id="fadd">Ajouter</button>
<p class="hint" style="margin-top:14px">Sélections relevées en ${esc(FT.date || '')}, à vérifier avant d'y aller, surtout les dates d'ouverture. Listes à jour : ${FT.guides.map(g => ext(g[1], g[0])).join(', ')}. Tripadvisor n'autorise pas la reprise de ses notes : le lien ouvre ses avis.</p>`;
  $('p-food').querySelectorAll('[data-ff]').forEach(b => b.onclick = () => { ff = b.dataset.ff; renderFood(); drawMarkers(); });
  $('fadd').onclick = () => { const n = $('fn').value.trim(), u = $('fu').value.trim(); if (!n) return toast('Indique un nom.'); if (u && !/^https?:\/\//.test(u)) return toast('Le lien doit commencer par https://'); mine(M.concat({ n, url: u, at: $('fa').value })); renderFood(); };
}
function foodMarkers() { for (const w of FT.towns) { const n = w.list.filter(ok).length; if (!n) continue; const e = mk('food', `<b>${n}</b><span>${esc(w.n)}</span>`, [w.lon, w.lat], { btn: 1 }); e.title = w.n; e.onclick = ev => { ev.stopPropagation(); new maplibregl.Popup({ offset: 12, maxWidth: '260px' }).setLngLat([w.lon, w.lat]).setHTML(`<b>${esc(w.n)}</b><br>` + w.list.filter(ok).map(x => esc(x.n) + (x.mi ? ', Michelin ' + esc(x.mi[0]) : '') + (x.gm ? ', G&amp;M ' + esc(x.gm[0]) : '')).join('<br>')).addTo(map); }; } }

/* ---------- eau, échappatoires, suivi réel ---------- */
function terrain(d) {
  const W = R.water.filter(w => w.km >= d.k0 - .1 && w.km <= d.k1 + .1), X = R.exits.filter(x => x.km >= d.k0 - .1 && x.km <= d.k1 + .1), at = []; for (let k = d.a; k <= d.b; k++) at.push(R.pts[R.at[k]][3]);
  const D1 = C.dry(W.filter(w => !w.i).map(w => w.km).concat(at), d.k0, d.k1), L = W.map(w => ({ k: w.km, h: `${esc(w.n)}${w.i ? ' <small>(intermittente)</small>' : ''}${w.off > 40 ? ` <small>à ${n0(w.off)} m</small>` : ''}` }));
  return `<h2>Eau</h2>${L.length ? `<table><tbody>${L.map(x => `<tr><td>${x.h}</td><td>km ${n1(Math.max(0, x.k - d.k0))}</td></tr>`).join('')}</tbody></table>` : '<p>Aucune source recensée entre les haltes.</p>'}<p class="hint">Plus longue portion sans eau recensée : <b>${n1(D1.len)} km</b>, à partir du km ${n1(D1.from - d.k0)}. Haltes comptées comme points d'eau. Débit et potabilité non garantis, surtout en fin d'été : demande au gardien et traite l'eau.</p>
<h2>Échappatoires</h2>${X.length ? X.map(x => `<div class="b"><b>${esc(x.to)}</b> <small>depuis ${esc(x.at)}, km ${n1(Math.max(0, x.km - d.k0))}</small><br>${esc(x.how)} ${esc(x.then)} <a href="${esc(x.src)}" target="_blank" rel="noopener">Source</a></div>`).join('') : '<p>Aucune sur cette étape. La sortie est à l\'une des deux extrémités.</p>'}`;
}
function logBox(d, n) { const x = S.log[n]; return `<h2>Temps réel</h2><div class="grid three"><label>Départ<input type="time" id="ld" value="${x ? x.d : startOf(sel)}"></label><label>Arrivée<input type="time" id="la" value="${x ? x.a : ''}"></label><label>Pauses, h<input type="number" id="lp" min="0" max="12" step="0.25" inputmode="decimal" value="${x ? x.p : S.pause}"></label></div><div class="row"><button data-log="${esc(n)}">${x ? 'Mettre à jour' : 'Étape faite'}</button>${x ? `<button data-unlog="${esc(n)}">Effacer</button>` : ''}</div>${x ? `<p class="hint">${hm(d.t)} de marche pour ${hm(d.base)} prévues.${S.adapt && factor !== 1 ? ` Jours suivants recalés : × ${factor.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}.` : ''}</p>` : '<p class="hint">Note ta journée le soir : les heures des jours suivants se recalent sur ton rythme réel.</p>'}`; }

/* ---------- urgence ---------- */
function sos() {
  const f = store('fix'), e = $('sosb'), age = f ? Math.round((Date.now() - f.t) / 6e4) : 0; let h = '<p>Active la position pour obtenir tes coordonnées, même sans réseau.</p>', msg = '';
  if (f) { const p = C.project(R.pts, f.lon, f.lat), q = C.atKm(R.pts, p.km), up = R.exits.filter(x => x.km <= p.km).pop(), dn = R.exits.find(x => x.km > p.km), i = ST.findIndex((s, k) => R.pts[R.at[k]][3] > p.km), A = ST[Math.max(0, (i < 0 ? LAST : i) - 1)], B = ST[i < 0 ? LAST : i];
    const g = `${f.lat.toFixed(5)}, ${f.lon.toFixed(5)}`, on = p.m < 2000; msg = `Randonneur sur le GR20 en Corse. Position ${g}, ${f.alt != null || p.m < 100 ? `altitude environ ${Math.round(f.alt ?? q[2])} m` : 'altitude inconnue'}, relevée à ${new Date(f.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}${on ? `, entre ${A.n} et ${B.n}${p.m > 60 ? `, à ${Math.round(p.m)} m du sentier` : ''}` : ''}.`;
    h = `<p class="gps">${g}</p><p>${C.dms(f.lat, 'N', 'S')}<br>${C.dms(f.lon, 'E', 'O')}</p><p>Altitude ${f.alt != null ? n0(f.alt) + ' m (GPS)' : p.m < 100 ? n0(q[2]) + ' m (carte)' : 'inconnue'}, précision ${n0(f.acc || 0)} m, relevée ${age < 1 ? 'à l\'instant' : 'il y a ' + (age < 60 ? age + ' min' : hm(age / 60))}.</p>`
      + (on ? `<p>Entre <b>${esc(A.n)}</b> (${n1(p.km - R.pts[R.at[ST.indexOf(A)]][3])} km derrière) et <b>${esc(B.n)}</b> (${n1(R.pts[R.at[ST.indexOf(B)]][3] - p.km)} km devant)${p.m > 60 ? `, à ${n0(p.m)} m de la trace` : ''}.</p>${up || dn ? `<p>Sorties : ${[up && `${esc(up.to)}, ${n1(p.km - up.km)} km derrière`, dn && `${esc(dn.to)}, ${n1(dn.km - p.km)} km devant`].filter(Boolean).join(' ; ')}.</p>` : ''}` : '<p>Tu es loin de la trace du GR20.</p>'); }
  const own = (get('proche') || '').replace(/[^\d+]/g, '');
  e.innerHTML = `<a class="call" href="tel:112">Appeler le 112</a><p>Dis qui tu es, où tu es, ce qui s'est passé, combien de blessés. Ne raccroche pas le premier.</p>${h}<div class="row"><button id="sosg" class="main">Actualiser ma position</button>${msg ? '<button id="sosc">Copier le message</button>' : ''}</div>
<h2>Si l'appel ne passe pas</h2><p>Le 114 reçoit les SMS d'urgence. Il est destiné aux personnes sourdes ou malentendantes, mais un SMS passe parfois là où la voix échoue. Déplace-toi vers un point haut dégagé si c'est sans danger.</p><div class="row"><a class="btn" href="sms:114?&body=${encodeURIComponent(msg)}">SMS au 114</a>${own ? `<a class="btn" href="sms:${own}?&body=${encodeURIComponent(msg)}">SMS à mon proche</a>` : ''}</div>
<label style="display:block;margin-top:16px">Téléphone d'un proche<input id="sosp" type="tel" value="${esc(get('proche') || '')}" placeholder="+33 6"></label><p class="hint">Gardé dans ce navigateur seulement.</p>`;
  $('sosp').onchange = () => { put('proche', $('sosp').value); sos(); }; if (msg) $('sosc').onclick = () => copy(msg, 'Message copié.');
  $('sosg').onclick = locate;
}
function locate() { const b = $('sosg'); if (!navigator.geolocation) return toast('Position indisponible sur cet appareil.'); b.disabled = true; b.textContent = 'Recherche en cours'; navigator.geolocation.getCurrentPosition(p => { put('fix', JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude, alt: p.coords.altitude, acc: p.coords.accuracy, t: Date.now() })); me = C.project(R.pts, p.coords.longitude, p.coords.latitude); drawCursor(); sos(); }, e => { b.disabled = false; b.textContent = 'Réessayer'; b.insertAdjacentHTML('afterend', `<span class="t-bad">${e.code === 1 ? 'Position refusée par le navigateur.' : 'Pas de signal GPS pour le moment.'}</span>`); }, { enableHighAccuracy: true, timeout: 45000, maximumAge: 15000 }); }
$('sosx').onclick = () => $('sosd').close();

/* ---------- listes : budget et sac ---------- */
const LISTS = {
  budget: { t: 'Budget', u: '€', def: () => [['Nuits en refuge du Parc, 20 € (tarif 2026)', 20 * days.filter(d => D.contacts[ST[d.b].n]?.type === 'parc').length], ['Hôtels et gîtes', 0], ['Repas du soir', 0], ['Ravitaillement', 0], ['Voyage jusqu\'à Calvi', 0], ['Calvi → Calenzana', 0], ['Conca → retour', 0]] },
  sac: { t: 'Sac', u: 'g', def: () => ['Sac à dos et housse de pluie', 'Drap de sac ou duvet léger', 'Veste imperméable', 'Couche chaude', 'Vêtements de rechange', 'Bonnet et gants', 'Chapeau et lunettes', 'Crème solaire', 'Gourdes, 3 litres au total', 'Traitement de l\'eau', 'Lampe frontale', 'Pharmacie et couverture de survie', 'Sifflet', 'Batterie externe et câbles', 'Carte papier', 'Espèces', 'Pièce d\'identité et carte Vitale', 'Bâtons', 'Trousse de toilette', 'Sac poubelle'].map(x => [x, 0]) } };
const list = (k, v) => { if (v) put('liste:' + k, JSON.stringify(v)); const o = store('liste:' + k); return Array.isArray(o) ? o : LISTS[k].def().map(([n, q]) => ({ n, q, ok: false })); };
function listHtml(k) { const L = list(k), T = LISTS[k], tot = L.reduce((a, x) => a + (+x.q || 0), 0), ok = L.filter(x => x.ok).length;
  return `<details data-l="${k}"${listHtml[k] ? ' open' : ''}><summary>${T.t} : ${k === 'sac' ? `${ok} sur ${L.length} prêts${tot ? ', ' + n1(tot / 1000) + ' kg' : ''}` : n0(tot) + ' €'}</summary>${L.map((x, i) => `<div class="li"><input type="checkbox" data-lk="${i}" aria-label="${esc(x.n)}, fait"${x.ok ? ' checked' : ''}><span>${esc(x.n)}</span><input type="number" min="0" inputmode="decimal" data-lq="${i}" aria-label="${esc(x.n)}, ${T.u}" value="${x.q || ''}" placeholder="${T.u}"><button class="mini" data-ld="${i}" aria-label="Retirer ${esc(x.n)}">Retirer</button></div>`).join('')}<div class="li add"><input data-ln placeholder="Ajouter une ligne" aria-label="Nouvelle ligne, ${T.t}" maxlength="80"><button data-la>Ajouter</button></div></details>`; }
function listBind(host) { host.querySelectorAll('[data-l]').forEach(e => { const k = e.dataset.l, L = list(k), again = () => { list(k, L); host.querySelector(`[data-l="${k}"]`).outerHTML = listHtml(k); listBind(host); };
  e.ontoggle = () => listHtml[k] = e.open; e.onchange = ev => { const x = ev.target.dataset; if (x.lk) { L[+x.lk].ok = ev.target.checked; again(); } if (x.lq) { L[+x.lq].q = parseFloat(ev.target.value) || 0; again(); } };
  const add = () => { const n = e.querySelector('[data-ln]').value.trim(); if (n) { L.push({ n, q: 0, ok: false }); again(); } }; e.querySelector('[data-la]').onclick = add; e.querySelector('[data-ln]').onkeydown = ev => { if (ev.key === 'Enter') add(); };
  e.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => { L.splice(+b.dataset.ld, 1); again(); }); }); }
function transport() { const T = D.transport; if (!T) return ''; const f = x => `<div class="b"><b>${esc(x.n)}</b><br>${esc(x.t)}<div class="ln">${x.tel ? telF(x.tel) : ''}${x.url ? ext(x.url, 'Site') : ''}</div></div>`; return `<h2>Rejoindre Calenzana</h2>${T.aller.map(f).join('')}<h2>Repartir de Conca</h2>${T.retour.map(f).join('')}<p class="hint">Relevé en ${esc(T.date)} sur ${ext(T.src, 'gr20-infos.com')}. Horaires 2027 à vérifier.</p>`; }
const PANES = { plan: renderPlan, day: renderDay, wx: renderWx, food: renderFood, book: renderBook, tools: () => {} };
function mapBar() { if (sel < 0) return; const d = days[sel]; $('mtxt').innerHTML = `<b>J${sel + 1} → ${esc(ST[d.b].n)}</b><small>${n1(d.km)} km · +${n0(d.up)} m · ${hm(d.t)}</small>`; $('mprev').disabled = !sel; $('mnext').disabled = sel >= days.length - 1; }
function view(move) { queueMicrotask(remember); const lbl = wide ? 'Revenir à l\'étape' : 'Tout le parcours'; $('fit').setAttribute('aria-label', lbl); $('fit').title = lbl; $('fit').setAttribute('aria-pressed', wide); $('bigbtn').setAttribute('aria-label', big ? 'Réduire la carte' : 'Carte en grand'); $('bigbtn').title = big ? 'Réduire la carte' : 'Carte en grand';
  const a = $('app'), v = tab === 'plan' ? (mapOpen ? 'carte' : 'carnet') : tab === 'day' && sel >= 0 ? (big ? 'grande' : full ? 'fiche' : 'etape') : tab === 'food' ? 'autre' : 'page', changed = a.dataset.view !== v; a.dataset.view = v;
  $('mapbtn').textContent = mapOpen ? 'Masquer la carte' : 'Voir la carte'; mapBar(); if (map) map.resize(); drawProfile(); drawMini(); if (changed && v !== 'fiche' && innerWidth < 900) scrollTo(0, v === 'carnet' ? carnetY : 0); if (move) fit(); }
function show(t, focus) { const f = (tab === 'food') !== (t === 'food'); tab = t; if (f) drawMarkers(); for (const k in PANES) { const b = $('t-' + k); b.setAttribute('aria-selected', k === t); b.tabIndex = k === t ? 0 : -1; $('p-' + k).hidden = k !== t; } PANES[t](); view(); if (focus) $('t-' + t).focus(); }
for (const k in PANES) $('t-' + k).onclick = () => show(k);
document.querySelector('nav').onkeydown = e => { const K = Object.keys(PANES), i = K.indexOf(tab), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) show(K[(i + d + K.length) % K.length], true); };
function select(i, stay) { if (i === sel && stay) return; if (sel < 0) { full = big = false; if (tab === 'plan') carnetY = scrollY; } if (i !== sel) wide = false; if (i < 0) mapOpen = false; sel = i; restyle(); drawMarkers(); curKm = null; if (cursor) cursor.remove(); ptxt(); drawProfile(); show(i < 0 && tab === 'day' ? 'plan' : i < 0 ? tab : 'day'); if (!stay) fit(); else if (map) map.resize(); }
function refresh(route) { if (route) rebuildRoute(); compute(); save(); paintMap(); drawMarkers(); curKm = null; ptxt(); drawProfile(); renderPlan(); if (tab !== 'plan') PANES[tab](); offUI(); official(); }

/* ---------- historique des écrans ---------- */
const screenNow = () => ({ tab, sel, big, full, wide, mapOpen });
const same = (a, b) => !!a && Object.keys(b).every(k => a[k] === b[k]);
function remember() { const s = screenNow(); if (!same(history.state, s)) history[history.state?.tab ? 'pushState' : 'replaceState'](s, ''); }
addEventListener('popstate', e => { const s = e.state; if (!s || !PANES[s.tab]) return;
  select(s.sel < days.length ? s.sel : -1); ({ big, full, wide, mapOpen } = s); show(s.tab); fit(); });

$('side').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
  if (x.step !== undefined) { const f = full; select(+x.step); if (f) { full = true; renderDay(); view(); } } else if (x.full !== undefined) { full = !full; renderDay(); view(true); if (full && innerWidth < 900) document.querySelector('[data-full]').scrollIntoView(); } else if (x.map !== undefined) { mapOpen = !mapOpen; view(true); } else if (x.day !== undefined) select(+x.day); else if (x.plan) setNights(D.plans[+x.plan].nights); else if (x.bal) setNights(C.balance(R, ST, +x.bal, S.gite).map(i => ST[i].n)); else if (x.gpx) xgpx(+x.gpx); else if (x.add) addNight(x.add); else if (x.fly) { const [lon, lat] = x.fly.split(',').map(Number); if (map) map.easeTo({ center: [lon, lat], zoom: 12 }); if (innerWidth < 900) scrollTo({ top: 0, behavior: 'smooth' }); } else if (x.log) { const d = $('ld').value, a = $('la').value, p = Math.max(0, parseFloat($('lp').value) || 0); if (!d || !a) return toast('Indique le départ et l\'arrivée.'); const o = { d, a, p }; if (realOf(o) < .5 || realOf(o) > 20) return toast('Ces heures ne donnent pas un temps de marche plausible.'); S.log[x.log] = o; refresh(); } else if (x.unlog) { delete S.log[x.unlog]; refresh(); } else if (x.fav) { mine(mine().filter((f, i) => i !== +x.fav)); renderFood(); drawMarkers(); } });
$('side').addEventListener('change', e => { const t = e.target, x = t.dataset;
  if (x.night !== undefined) { if (!t.value) return delNight(S.nights[+x.night]); const n = S.nights.slice(); n[+x.night] = ST[+t.value].n; setNights(n.filter((s, k) => k <= +x.night || idx(s) > +t.value)); }
  else if (x.var) { if (t.checked) S.opts[x.var] = true; else delete S.opts[x.var]; me = null; refresh(true); }
  else if (x.rsv !== undefined) { put('rsv:' + x.rsv, t.value); if (tab === 'book') renderBook(); } else if (x.start !== undefined) { if (t.value) { const n = ST[days[sel].b].n; if (t.value === S.start) delete S.starts[n]; else S.starts[n] = t.value; refresh(); } }
  else if (x.end !== undefined) { const v = parseFloat(t.value), d = days[sel]; if (v >= .5 && d.k0 + v < days[sel + 1].k1 - .4) cutAt(d.k0 + v, ST[d.b].n); else { toast('Ce kilomètre dépasse le jour suivant.'); renderDay(); } }
  else if (x.name) rename(x.name, t.value);
  else if (t.id === 'gite') { S.gite = t.checked; save(); renderPlan(); } });
$('side').addEventListener('input', e => { if (e.target.dataset.note) put('note:' + e.target.dataset.note, e.target.value); });

/* ---------- réglages ---------- */
const NUM = ['hs', 'vu', 'vd', 'pause', 'obj', 'cap', 'slow'];
function official() { const h = days ? days.reduce((a, d) => a + d.base, 0) : 0; $('offi').textContent = D.official ? `Ton réglage donne ${hm(h)} de marche en tout. Le Parc compte ${hm(D.official.h)} du nord au sud, refuge par refuge.` : ''; }
function fillTools() { $('slowb').hidden = S.ry !== 'parc'; for (const k of NUM.concat('ry', 'date', 'start')) $(k).value = S[k]; $('base').value = S.base; }
for (const k of NUM) $(k).oninput = () => { const v = parseFloat($(k).value); if (!(v > 0 || ((k === 'pause' || k === 'slow') && v === 0))) return; S[k] = v; if (k === 'slow') { applyRef(); for (const q of ['hs', 'vu', 'vd']) $(q).value = S[q]; } if (k[0] === 'h' || k[0] === 'v') { $('ry').value = S.ry = 'perso'; $('slowb').hidden = true; } refresh(); };
$('ry').onchange = () => { S.ry = $('ry').value; if (RY[S.ry]) [S.hs, S.vu, S.vd] = RY[S.ry]; applyRef(); fillTools(); refresh(); };
$('date').oninput = () => { S.date = $('date').value; refresh(); }; $('start').oninput = () => { if ($('start').value) { S.start = $('start').value; refresh(); } };
$('cok').onclick = () => { const m = /^(\d+)\s*[:h]\s*(\d{0,2})$/.exec($('ctm').value.trim()), t = m ? +m[1] + (+m[2] || 0) / 60 : 0, k = +$('ckm').value; if (!t || !k) { $('cmsg').textContent = 'Indique la distance et une durée comme 5:30.'; return; }
  const f = C.hours(k, +$('cup').value || 0, +$('cdn').value || 0, speeds()) / t; if (f < .4 || f > 3) { $('cmsg').textContent = 'Valeurs trop éloignées du modèle, vérifie la saisie.'; return; }
  S.hs = Math.round(S.hs * f * 10) / 10; S.vu = Math.round(S.vu * f / 10) * 10; S.vd = Math.round(S.vd * f / 10) * 10; S.ry = 'perso'; fillTools(); refresh(); $('cmsg').textContent = 'Vitesses ajustées.'; };

/* ---------- exports ---------- */
async function download(name, text, type) {
  const f = new File([text], name, { type }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_');
function xgpx(i) { if (i !== undefined) return download(`GR20_J${String(i + 1).padStart(2, '0')}_${slug(ST[days[i].b].n)}.gpx`, courseGpx(i), 'application/gpx+xml'); const L = i === undefined ? days.map((d, k) => k) : [i], tr = L.map(k => ({ name: `GR20 J${k + 1} ${ST[days[k].a].n} - ${ST[days[k].b].n}`, pts: R.pts.slice(days[k].i0, days[k].i1 + 1) })), w = i === undefined ? ST : ST.slice(days[i].a, days[i].b + 1); download(i === undefined ? `GR20_${days.length}_jours.gpx` : `GR20_J${i + 1}_${slug(ST[days[i].b].n)}.gpx`, C.gpx(i === undefined ? 'GR20' : tr[0].name, tr, w), 'application/gpx+xml'); }
$('xgpx').onclick = () => xgpx();
/* Montre : un fichier par étape. Garmin transforme les points posés sur la trace en points de parcours. */
function courseGpx(i) { const d = days[i], P = R.pts.slice(d.i0, d.i1 + 1), w = []; for (let k = d.a + 1; k <= d.b; k++) { const p = R.pts[R.at[k]]; w.push({ n: ST[k].n, lat: p[1].toFixed(5), lon: p[0].toFixed(5), ele: Math.round(p[2]) }); } for (const p of PK) if (p[3] > d.k0 + .3 && p[3] < d.k1 - .3) w.push({ n: 'Haut ' + Math.round(p[2]) + ' m', lat: p[1].toFixed(5), lon: p[0].toFixed(5), ele: Math.round(p[2]) }); for (const q of R.water) if (q.km > d.k0 + .2 && q.km < d.k1 - .2 && q.off < 100) { const p = C.atKm(R.pts, q.km); w.push({ n: 'Eau ' + q.n, lat: p[1].toFixed(5), lon: p[0].toFixed(5), ele: Math.round(p[2]) }); } return C.gpx(`GR20 J${i + 1} ${ST[d.b].n}`, [{ name: `GR20 J${i + 1} ${ST[d.b].n}`, pts: P }], w); }
$('xzip').onclick = () => download(`GR20_montre_${days.length}_jours.zip`, C.zip(days.map((d, i) => ({ name: `GR20_J${String(i + 1).padStart(2, '0')}_${slug(ST[d.b].n)}.gpx`, text: courseGpx(i) }))), 'application/zip');
async function copy(t, ok) { try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.body.appendChild(document.createElement('textarea')); a.value = t; a.select(); const y = document.execCommand('copy'); a.remove(); if (!y) { toast('Copie refusée par le navigateur.'); return; } } toast(ok); }
$('xtxt').onclick = () => copy($('sum').textContent + '\n' + days.map((d, i) => `J${i + 1} ${ST[d.a].n} → ${ST[d.b].n} : ${n1(d.km)} km, +${n0(d.up)} / −${n0(d.dn)} m, ${hm(d.t)}, effort ${n1(d.eff)}`).join('\n') + '\nVariantes : ' + (D.variants.filter(v => S.opts[v.id]).map(v => v.label).join(', ') || 'aucune'), 'Plan copié.');
$('xlink').hidden = !WEB; $('xlink').onclick = () => copy(location.origin + location.pathname + '#' + new URLSearchParams({ n: S.nights.map(n => { const a = D.stops.findIndex(s => s.n === n), b = (D.places || []).findIndex(s => s.n === n); return a >= 0 ? a : b >= 0 ? 'p' + b : 'x' + S.extras.findIndex(s => s.n === n); }).join('.'), x: S.extras.map(x => [x.lon.toFixed(5), x.lat.toFixed(5), x.n].join('~')).join('|'), l: S.slow, v: Object.keys(S.opts).join('.'), r: S.ry, hs: S.hs, vu: S.vu, vd: S.vd, d: S.date, s: S.start }), 'Lien copié. Il contient le découpage, pas les notes.');
function svg(i) { const d = days[i], P = R.pts.slice(d.i0, d.i1 + 1); let lo = 1e9, hi = 0; P.forEach(p => { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); }); lo = Math.floor(lo / 100) * 100; hi = Math.ceil(hi / 100) * 100; const X = k => 45 + 645 * (k - d.k0) / (d.k1 - d.k0), Y = e => 12 + 95 * (1 - (e - lo) / (hi - lo)), l = P.map(p => X(p[3]).toFixed(1) + ',' + Y(p[2]).toFixed(1)).join(' ');
  let g = ''; for (let k = 0; k < d.k1 - d.k0; k += 5) g += `<text x="${X(d.k0 + k)}" y="122" text-anchor="middle">${k} km</text>`; return `<svg viewBox="0 0 700 126" font-size="11" fill="#444"><polygon points="45,107 ${l} 690,107" fill="${col(i)}" opacity=".18"/><polyline points="${l}" fill="none" stroke="${col(i)}" stroke-width="2"/><text x="40" y="16" text-anchor="end">${n0(hi)} m</text><text x="40" y="107" text-anchor="end">${n0(lo)} m</text>${g}</svg>`; }
function roadbook() {
  $('print').innerHTML = `<h1>${esc(D.title)}</h1><p>${esc($('sum').textContent)}. Variantes : ${esc(D.variants.filter(v => S.opts[v.id]).map(v => v.label).join(', ') || 'aucune')}.</p><p>Secours en montagne : 112. Centrale du Parc : ${D.booking.tel.map(t => esc(t.replace(/^\+33(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '0$1 $2 $3 $4 $5'))).join(' ou ')}.</p>`
    + days.map((d, i) => { const q = dayInfo(i), A = arrival(i), B = ST[d.b], c = D.contacts[B.n], hs0 = startH(i); return `<section><h2>J${i + 1}${S.date ? ', ' + dateFr(C.addDays(S.date, i)) : ''} : ${esc(ST[d.a].n)} → ${esc(B.n)}</h2><p><b>${n1(d.km)} km, +${n0(d.up)} m, −${n0(d.dn)} m, ${hm(d.t)} de marche.</b> Départ ${hm(hs0)}, arrivée vers ${clock(A.a)}${A.s ? ', coucher du soleil ' + hm(A.s.set) : ''}.</p>${svg(i)}<p>${q.mid.map(x => `${esc(x.n)} (${n0(x.ele)} m, km ${n1(x.km)})`).join(' → ')}. Point haut ${n0(q.hi[2])} m au km ${n1(q.hi[3] - d.k0)}.</p><p>Eau : ${R.water.filter(w => w.km > d.k0 && w.km < d.k1).map(w => `${esc(w.n)} (km ${n1(w.km - d.k0)})`).join(', ') || 'aucune source recensée entre les haltes'}. Échappatoires : ${R.exits.filter(x => x.km >= d.k0 && x.km <= d.k1).map(x => `${esc(x.to)} (km ${n1(x.km - d.k0)})`).join(', ') || 'aucune'}.</p>${d.b === LAST ? '' : `<p>Nuit : ${RSV[rsv(B.n)].toLowerCase()}.${c && c.items ? ' ' + c.items.map(x => esc(x.name) + ' ' + esc(x.tel || x.mail || '')).join(', ') + '.' : ''}</p>`}<div class="nt">${esc(get('note:' + B.n) || 'Notes :')}</div></section>`; }).join('');
}
$('xpdf').onclick = () => { roadbook(); toast('Dans la fenêtre d\'impression, choisis « Enregistrer en PDF ».'); setTimeout(() => window.print(), 80); }; addEventListener('beforeprint', roadbook);
$('bout').onclick = () => { const x = { tables: mine(), budget: list('budget'), sac: list('sac') }; for (const s of ST) for (const k of ['note:', 'rsv:']) { const v = get(k + s.n); if (v) x[k + s.n] = v; } download('GR20_sauvegarde.json', JSON.stringify({ app: 'gr20', plan: S, notes: x }, null, 1), 'application/json'); };
$('bin').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const j = JSON.parse(await f.text()); if (j.app !== 'gr20') throw 0; adopt(j.plan); if (Array.isArray((j.notes || {}).tables)) mine(j.notes.tables.filter(f => f && typeof f.n === 'string').map(f => ({ n: f.n.slice(0, 80), at: String(f.at || ''), url: /^https?:\/\//.test(f.url) ? f.url : '' }))); for (const k in LISTS) if (Array.isArray((j.notes || {})[k])) list(k, j.notes[k].filter(x => x && typeof x.n === 'string').map(x => ({ n: x.n.slice(0, 80), q: +x.q || 0, ok: !!x.ok }))); for (const s of ST) for (const k of ['note:', 'rsv:']) if (typeof (j.notes || {})[k + s.n] === 'string') put(k + s.n, j.notes[k + s.n]); fillTools(); sel = -1; refresh(true); layout(); loadBase(); toast('Sauvegarde restaurée.'); } catch (x) { toast('Ce fichier n\'est pas une sauvegarde de cette carte.'); } };

/* ---------- hors connexion ---------- */
const TC = 'gr20-tuiles'; let job = null;
function offUI(msg) {
  const e = $('off'); if (!PWA) { e.innerHTML = '<p class="hint">Disponible quand la carte est ouverte depuis une adresse https. Le dossier « site » du projet est prêt à héberger.</p>'; return; }
  if (job) { e.innerHTML = `<p>${job.n} fichiers sur ${job.t}</p><progress max="${job.t}" value="${job.n}"></progress><button id="ostop">Arrêter</button>`; $('ostop').onclick = () => job.stop = true; return; }
  e.innerHTML = `<p class="hint">Enregistre le fond IGN Classique et le relief autour de la trace, environ ${n0(C.tiles(R.pts, 8, 15).length)} fichiers. À faire en Wi-Fi.</p><div class="row"><button class="main" id="ogo">Enregistrer la carte</button><button id="odel">Effacer</button></div><p class="hint" role="status">${esc(msg || '')}</p>`;
  $('ogo').onclick = offline; $('odel').onclick = async () => { await caches.delete(TC); offUI('Cartes effacées de cet appareil.'); };
}
async function offline() {
  job = { n: 0, t: 1, stop: false }; offUI(); let ko = 0;
  try {
    const c = await caches.open(TC), su = IGN_STYLE('classique'), r = await fetch(su); if (!r.ok) throw 0; await c.put(su, r.clone()); const st = await r.json(), urls = [], fonts = new Set();
    if (st.sprite) for (const x of ['.json', '.png', '@2x.json', '@2x.png']) urls.push(st.sprite + x);
    (function walk(v) { if (Array.isArray(v)) { if (v.length && v.every(x => typeof x === 'string') && v[0] !== 'get' && v[0] !== 'literal') fonts.add(v.join(',')); else v.forEach(walk); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(st.layers.map(l => l.layout && l.layout['text-font']).filter(Boolean));
    for (const f of fonts) for (const g of ['0-255', '256-511', '8192-8447']) urls.push(st.glyphs.replace('{fontstack}', encodeURIComponent(f)).replace('{range}', g));
    const fill = (u, k) => { const [z, x, y] = k.split('/'); return u.replace('{z}', z).replace('{x}', x).replace('{y}', y); };
    urls.push(...C.tiles(R.pts, 8, 15).map(k => fill(IGN_TILES, k)), ...C.tiles(R.pts, 8, 12).map(k => fill(DEM, k))); job.t = urls.length;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    let i = 0; await Promise.all(Array.from({ length: 5 }, async () => { while (i < urls.length && !job.stop) { const u = urls[i++]; try { if (!await c.match(u)) { const q = await fetch(u); if (q.ok) await c.put(u, q); else if (q.status !== 404 && q.status !== 204) ko++; } } catch (x) { ko++; } if (++job.n % 10 === 0 && $('off').querySelector('progress')) { $('off').querySelector('progress').value = job.n; $('off').querySelector('p').textContent = `${job.n} fichiers sur ${job.t}`; } } }));
    const s = job.stop; job = null; offUI(s ? 'Arrêté. Relance pour reprendre où tu en étais.' : ko ? `Terminé, mais ${ko} fichiers manquent. Relance pour les compléter.` : 'Carte enregistrée. Vérifie-la en mode avion avant de partir.');
  } catch (e) { job = null; offUI('Le service de l\'IGN ne répond pas. Réessaie plus tard.'); }
}
if (PWA) navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- disposition ---------- */
function layout() {
  const a = $('app'), s = a.style, w = innerWidth, h = innerHeight; s.setProperty('--aw', Math.max(300, Math.min(S.aw, w * .6)) + 'px'); s.setProperty('--ph', Math.max(110, Math.min(S.ph, h * .6)) + 'px');
  a.classList.toggle('noside', S.noA); a.classList.toggle('noprof', S.noP); for (const [b, v] of [['afold', S.noA], ['pfold', S.noP]]) { $(b).textContent = v ? 'Déplier' : 'Replier'; $(b).setAttribute('aria-expanded', !v); }
}
$('afold').onclick = () => { S.noA = !S.noA; layout(); save(); }; $('pfold').onclick = () => { S.noP = !S.noP; layout(); save(); };
function drag(el, key, dir, axis, fold) {
  let s = null; el.onpointerdown = e => { s = { p: e[axis], v: S[key] }; el.setPointerCapture(e.pointerId); el.classList.add('on'); e.preventDefault(); };
  el.onpointermove = e => { if (!s) return; S[fold] = false; S[key] = s.v + dir * (e[axis] - s.p); layout(); }; el.onpointerup = el.onpointercancel = () => { s = null; el.classList.remove('on'); S[key] = Math.max(100, S[key]); save(); };
  el.ondblclick = () => { S[key] = DEF[key]; S[fold] = false; layout(); save(); }; el.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (k) { S[key] += dir * k * 24; layout(); save(); e.preventDefault(); } };
}
drag($('sv'), 'aw', 1, 'clientX', 'noA'); drag($('sh'), 'ph', -1, 'clientY', 'noP');
$('base').innerHTML = Object.entries(BASES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('base').onchange = () => { S.base = $('base').value; save(); loadBase(); };
$('marks').setAttribute('aria-pressed', S.marks); $('marks').onclick = () => { S.marks = !S.marks; $('marks').setAttribute('aria-pressed', S.marks); save(); drawMarkers(); toast(S.marks ? (map && map.getZoom() < 10.3 ? 'Eau et sorties : zoome pour les voir.' : 'Eau et sorties affichées.') : 'Eau et sorties masquées.'); };
$('adapt').checked = S.adapt; $('adapt').onchange = () => { S.adapt = $('adapt').checked; refresh(); };
$('parc').onclick = () => { S.ry = 'parc'; S.slow = 0; applyRef(); fillTools(); refresh(); };
$('d3').onclick = () => { if (!map) return; d3 = !d3; $('d3').setAttribute('aria-pressed', d3); loadBase(); map.easeTo({ pitch: d3 ? 62 : 0, bearing: d3 ? map.getBearing() : 0 }); };
$('fit').onclick = () => { if (sel < 0) return fit(); wide = !wide; view(true); };
$('bigbtn').onclick = () => { big = !big; wide = false; view(true); }; $('mback').onclick = () => { big = wide = false; view(true); };
$('mprev').onclick = () => select(sel - 1); $('mnext').onclick = () => select(sel + 1);

$('title').textContent = D.title; $('src').textContent = D.sources;
layout(); compute(); fillTools(); show('plan'); offUI(); official(); initMap(); drawMarkers(); ptxt(); drawProfile();
let rt; const ro = new ResizeObserver(() => { cancelAnimationFrame(rt); rt = requestAnimationFrame(drawProfile); }); ro.observe($('cw')); addEventListener('resize', layout);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', drawProfile);
window.GR = { cutAt, get R() { return R; }, get tab() { return tab; }, S, get days() { return days; }, get map() { return map; }, select, refresh, setNights };
})();
