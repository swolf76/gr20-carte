/* Calculs purs, sans page ni carte : testés par tests/core.test.js */
(function (root) {
'use strict';
function decode(p) { const r = []; let a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < p.length; i += 4) { a += p[i]; b += p[i + 1]; c += p[i + 2]; d += p[i + 3]; r.push([b / 1e5, a / 1e5, c, d / 1000]); } return r; }

/* Dénivelé cumulé avec seuil de 10 m, sur une portion de trace. */
function climb(pts, i0, i1) { let u = 0, d = 0, r = pts[i0][2]; for (let i = i0 + 1; i <= i1; i++) { const z = pts[i][2] - r; if (z >= 10) { u += z; r = pts[i][2]; } else if (z <= -10) { d -= z; r = pts[i][2]; } } return [u, d]; }
/* Assemble la trace active. pts = [lon, lat, alt, km] ; stops = arrêts de la config, lieux et points libres, dans l'ordre. */
function buildRoute(D, opts, extras) {
  const legs = D.legs.slice(); for (const v of D.variants) if (opts[v.id]) legs[v.leg] = v.alt;
  const pts = []; let off = 0; const K = [0];
  legs.forEach((l, i) => { decode(l.p).forEach((p, k) => { if (i && !k) return; pts.push([p[0], p[1], p[2], p[3] + off]); }); off = pts[pts.length - 1][3]; K.push(off); });
  const add = (D.places || []).concat(extras || []).map(s => ({ s, q: project(pts, s.lon, s.lat) })).filter(x => x.q.m < 400 && K.every(k => Math.abs(k - x.q.km) > .15)).sort((a, b) => a.q.km - b.q.km);
  for (const x of add) { const p = atKm(pts, x.q.km), i = pts.findIndex(q => q[3] >= p[3]); if (pts[i][3] - p[3] > 1e-6) pts.splice(i, 0, p); x.p = p; }
  const ix = km => { let lo = 0, hi = pts.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m][3] < km - 1e-9) lo = m + 1; else hi = m; } return lo; };
  const stops = [D.stops[0]], at = [0], km = [0], up = [0], dn = [0], r1 = x => Math.round(x * 10) / 10;
  legs.forEach((l, i) => {
    const a = ix(K[i]), b = ix(K[i + 1]), n = km.length - 1, mid = add.filter(x => x.q.km > K[i] && x.q.km < K[i + 1]), tot = climb(pts, a, b), F = K[i + 1] - K[i];
    for (const x of mid) { const j = ix(x.p[3]), c = climb(pts, a, j); stops.push(Object.assign({}, x.s, { ele: Math.round(x.p[2]), lon: x.p[0], lat: x.p[1] })); at.push(j); km.push(r1(km[n] + l.km * (x.q.km - K[i]) / F)); up.push(up[n] + Math.round(Math.min(l.up, tot[0] ? c[0] / tot[0] * l.up : 0))); dn.push(dn[n] + Math.round(Math.min(l.dn, tot[1] ? c[1] / tot[1] * l.dn : 0))); }
    stops.push(D.stops[i + 1]); at.push(b); km.push(r1(km[n] + l.km)); up.push(up[n] + l.up); dn.push(dn[n] + l.dn);
  });
  const near = (L, m) => (L || []).map(w => { const q = project(pts, w.lon, w.lat); return Object.assign({ km: q.km, off: q.m }, w); }).filter(w => w.off <= m).sort((a, b) => a.km - b.km);
  const ex = (D.exits || []).map(e => {
    const i = stops.findIndex(s => s.n === e.at); if (i >= 0) return Object.assign({ km: pts[at[i]][3] }, e);
    if (e.low) { const a = stops.findIndex(s => s.n === e.low[0]), b = stops.findIndex(s => s.n === e.low[1]); let k = at[a]; for (let j = at[a]; j <= at[b]; j++) if (pts[j][2] < pts[k][2]) k = j; return pts[k][2] < 1100 ? Object.assign({ km: pts[k][3] }, e) : null; }
    const q = project(pts, e.lon, e.lat); return q.m < 400 ? Object.assign({ km: q.km }, e) : null;
  }).filter(Boolean).sort((a, b) => a.km - b.km);
  return { pts, stops, at, km, up, dn, last: stops.length - 1, water: near(D.water, 200), exits: ex };
}
const hours = (km, up, dn, s) => km / s.hs + up / s.vu + dn / s.vd;
function seg(R, a, b, s) {
  const km = R.km[b] - R.km[a], up = R.up[b] - R.up[a], dn = R.dn[b] - R.dn[a];
  return { a, b, km, up, dn, eff: km + up / 100, t: hours(km, up, dn, s), i0: R.at[a], i1: R.at[b], k0: R.pts[R.at[a]][3], k1: R.pts[R.at[b]][3] };
}
function days(R, nights, s) { let a = 0; return nights.concat(R.last).map(b => { const d = seg(R, a, b, s); a = b; return d; }); }

/* Découpage en n jours qui minimise le jour le plus chargé (puis la somme des carrés). */
function balance(R, stops, n, lodges) {
  const A = stops.map((s, i) => i).filter(i => i === 0 || i === R.last || lodges || stops[i].kind !== 'gite'), m = A.length;
  const eff = (a, b) => R.km[b] - R.km[a] + (R.up[b] - R.up[a]) / 100;
  let row = Array(m).fill(null); row[0] = { mx: 0, ss: 0, path: [] };
  for (let k = 1; k <= n; k++) {
    const nx = Array(m).fill(null);
    for (let j = 1; j < m; j++) for (let i = 0; i < j; i++) {
      const p = row[i]; if (!p) continue; const e = eff(A[i], A[j]), c = { mx: Math.max(p.mx, e), ss: p.ss + e * e }, u = nx[j];
      if (!u || c.mx < u.mx - 1e-9 || (Math.abs(c.mx - u.mx) < 1e-9 && c.ss < u.ss)) { c.path = p.path.concat(A[j]); nx[j] = c; }
    }
    row = nx;
  }
  return row[m - 1] ? row[m - 1].path.slice(0, -1) : null;
}

/* Points hauts : maxima dont la proéminence le long de la trace atteint min mètres. */
function peaks(pts, min) {
  const r = [], n = pts.length;
  for (let i = 1; i < n - 1; i++) {
    const e = pts[i][2]; if (!(e >= pts[i - 1][2] && e > pts[i + 1][2])) continue;
    let l = e, j = i - 1; while (j >= 0 && pts[j][2] <= e) l = Math.min(l, pts[j--][2]);
    let h = e, k = i + 1; while (k < n && pts[k][2] <= e) h = Math.min(h, pts[k++][2]);
    const base = Math.max(j >= 0 ? l : -1e9, k < n ? h : -1e9); if (e - (base < -1e8 ? 0 : base) >= min) r.push(i);
  }
  return r;
}
/* Indice (fractionnaire) du point de la trace au kilomètre donné, puis valeurs interpolées. */
function atKm(pts, km) {
  let lo = 0, hi = pts.length - 1; if (km <= pts[0][3]) return pts[0]; if (km >= pts[hi][3]) return pts[hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][3] < km) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi], f = (km - a[3]) / ((b[3] - a[3]) || 1); return a.map((v, i) => v + (b[i] - v) * f);
}
/* Position GPS → point le plus proche de la trace, avec l'écart en mètres. */
function project(pts, lon, lat) {
  const kx = 111200 * Math.cos(lat * Math.PI / 180), ky = 111200; let best = { m: Infinity, km: 0 };
  for (let i = 1; i < pts.length; i++) {
    const ax = (pts[i - 1][0] - lon) * kx, ay = (pts[i - 1][1] - lat) * ky, dx = (pts[i][0] - pts[i - 1][0]) * kx, dy = (pts[i][1] - pts[i - 1][1]) * ky;
    const L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, m = Math.hypot(ax + t * dx, ay + t * dy);
    if (m < best.m) best = { m, km: pts[i - 1][3] + t * (pts[i][3] - pts[i - 1][3]) };
  }
  return best;
}
/* Lever et coucher du soleil (NOAA simplifié), heure de Paris. */
function sun(ymd, lat, lon) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(ymd || ''); if (!m) return null;
  const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], 12)), N = (d - Date.UTC(+m[1], 0, 1, 12)) / 864e5, R = Math.PI / 180, g = 2 * Math.PI / 365 * N;
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dc = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * R) / (Math.cos(lat * R) * Math.cos(dc)) - Math.tan(lat * R) * Math.tan(dc)) / R;
  const off = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hour12: false }).format(d) - 12;
  return { rise: (720 - 4 * (lon + ha) - eq) / 60 + off, set: (720 - 4 * (lon - ha) - eq) / 60 + off };
}
function addDays(ymd, n) { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3] + n)).toISOString().slice(0, 10) : ''; }
const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function gpx(name, tracks, wpts) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Carte GR20" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>' + xml(name) + '</name></metadata>\n'
    + wpts.map(w => `<wpt lat="${w.lat}" lon="${w.lon}"><ele>${w.ele}</ele><name>${xml(w.n)}</name></wpt>`).join('\n') + '\n'
    + tracks.map(t => `<trk><name>${xml(t.name)}</name><trkseg>\n` + t.pts.map(p => `<trkpt lat="${p[1].toFixed(5)}" lon="${p[0].toFixed(5)}"><ele>${Math.round(p[2])}</ele></trkpt>`).join('\n') + '\n</trkseg></trk>').join('\n') + '\n</gpx>\n';
}
/* Tuiles à enregistrer pour le hors-ligne : toutes celles qui touchent la trace, avec une marge d'une tuile à partir de z12. */
function tiles(pts, z0, z1) {
  const out = [];
  for (let z = z0; z <= z1; z++) {
    const n = 2 ** z, set = new Set(), r = z >= 11 ? 1 : 0; let px, py;
    for (const p of pts) {
      const x = Math.floor((p[0] + 180) / 360 * n), s = Math.sin(p[1] * Math.PI / 180), y = Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
      if (x === px && y === py) continue; px = x; py = y;
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) set.add((x + i) + '/' + (y + j));
    }
    for (const k of set) out.push(z + '/' + k);
  }
  return out;
}
/* Archive zip sans compression : [{name, text}] → Uint8Array. */
function zip(files) {
  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), enc = new TextEncoder(), out = [], dir = []; let off = 0;
  const rec = (sig, vals) => { const b = new Uint8Array(4 + vals.reduce((s, v) => s + v[1], 0)), d = new DataView(b.buffer); d.setUint32(0, sig, true); let p = 4; for (const [v, n] of vals) { n === 2 ? d.setUint16(p, v, true) : d.setUint32(p, v, true); p += n; } return b; };
  for (const f of files) {
    const n = enc.encode(f.name), b = enc.encode(f.text); let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); c = (c ^ -1) >>> 0;
    const h = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5c21, 2], [c, 4], [b.length, 4], [b.length, 4], [n.length, 2], [0, 2]];
    dir.push(rec(0x02014b50, [[20, 2], ...h, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]]), n); const l = rec(0x04034b50, h); out.push(l, n, b); off += l.length + n.length + b.length;
  }
  const ds = dir.reduce((s, x) => s + x.length, 0); out.push(...dir, rec(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [ds, 4], [off, 4], [0, 2]]));
  const r = new Uint8Array(out.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of out) { r.set(x, p); p += x.length; } return r;
}
const WX = { 0: 'Ciel clair', 1: 'Plutôt clair', 2: 'Nuages épars', 3: 'Couvert', 45: 'Brouillard', 48: 'Brouillard givrant', 95: 'Orages', 96: 'Orages et grêle', 99: 'Orages et forte grêle' };
const wxName = c => WX[c] || (c >= 51 && c <= 57 ? 'Bruine' : c >= 61 && c <= 67 ? 'Pluie' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'Neige' : c >= 80 && c <= 82 ? 'Averses' : 'Inconnu');
const wxKind = c => c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 51 ? 'rain' : c >= 45 ? 'fog' : c >= 2 ? 'cloud' : 'sun';
/* Moyennes sur plusieurs années pour un jour donné, à ± 3 jours. */
function normals(series, md) { // series : [{time[], tmax[], tmin[], rain[]}] ; md : [mois, jour]
  let n = 0, a = 0, b = 0, w = 0; for (const s of series) s.time.forEach((t, i) => { const y = +t.slice(0, 4), g = Math.abs(Date.parse(t) - Date.UTC(y, md[0] - 1, md[1])) / 864e5; if (g > 3 || s.tmax[i] == null) return; n++; a += s.tmax[i]; b += s.tmin[i]; if (s.rain[i] >= 1) w++; });
  return n ? { n, tmax: a / n, tmin: b / n, wet: w / n } : null;
}
const km2 = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 82.5);
/* Rapport entre temps réels et temps prévus, sur les jours notés : [{real, plan}] en heures. */
function pace(log) { const a = log.reduce((s, x) => s + x.real, 0), b = log.reduce((s, x) => s + x.plan, 0); return b > 0 && a > 0 ? Math.max(.4, Math.min(3, a / b)) : 1; }
/* Plus longue portion sans eau recensée entre deux kilomètres. */
function dry(km, k0, k1) { const K = [k0, ...km.filter(k => k > k0 && k < k1).sort((a, b) => a - b), k1]; let b = [0, k0]; for (let i = 1; i < K.length; i++) if (K[i] - K[i - 1] > b[0]) b = [K[i] - K[i - 1], K[i - 1]]; return { len: b[0], from: b[1] }; }
const dms = (v, p, n) => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = ((a - d) * 60 - m) * 60; return `${d}° ${String(m).padStart(2, '0')}' ${s.toFixed(1).padStart(4, '0')}" ${v >= 0 ? p : n}`; };
/* Grandes montées et descentes : on ne change de sens qu'après un retournement d'au moins `th` mètres. */
function slopes(pts, i0, i1, th = 150) { const cut = [i0]; let dir = 0, hi = i0, lo = i0;
  for (let i = i0 + 1; i <= i1; i++) { const e = pts[i][2]; if (e > pts[hi][2]) hi = i; if (e < pts[lo][2]) lo = i;
    if (dir >= 0 && pts[hi][2] - e >= th) { if (hi > cut[cut.length - 1]) cut.push(hi); dir = -1; lo = i; } else if (dir <= 0 && e - pts[lo][2] >= th) { if (lo > cut[cut.length - 1]) cut.push(lo); dir = 1; hi = i; } }
  const last = cut[cut.length - 1], tail = dir > 0 ? hi : dir < 0 ? lo : i1; if (tail > last) cut.push(tail); if (cut[cut.length - 1] < i1) cut.push(i1);
  return cut.slice(1).map((b, k) => ({ i0: cut[k], i1: b, km: pts[b][3] - pts[cut[k]][3], d: pts[b][2] - pts[cut[k]][2] })).filter(s => Math.abs(s.d) >= th); }
const api = { slopes, pace, dry, dms, climb, zip, wxName, wxKind, normals, km2, decode, buildRoute, hours, seg, days, balance, peaks, atKm, project, sun, addDays, gpx, tiles };
if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
