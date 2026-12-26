/* node tests/core.test.js */
const assert = require('assert'), fs = require('fs'), path = require('path'), C = require('../src/core.js');
global.window = {}; eval(fs.readFileSync(path.join(__dirname, '../src/data.js'), 'utf8')); const D = window.GR_DATA;
const ST = { hs: 4, vu: 350, vd: 500 }, R = C.buildRoute(D, {}), ST0 = D.stops, i = n => R.stops.findIndex(s => s.n === n), T = {};
T['totaux du tracé classique'] = () => { assert.equal(R.km[R.last], 191.1); assert.equal(R.up[R.last], 11614); };
T['trois variantes = trace GPX d\'origine (188,8 km)'] = () => { const A = C.buildRoute(D, { cinto: 1, cretes: 1, bavella: 1 }); assert(Math.abs(A.km[A.last] - 188.8) < .15); };
T['kilométrage croissant et arrêts sur la trace'] = () => { R.pts.forEach((p, k) => k && assert(p[3] >= R.pts[k - 1][3])); R.stops.forEach((s, k) => { const p = C.project(R.pts, s.lon, s.lat); assert(p.m < 40, s.n + ' ' + p.m); }); };
T['somme des jours = total'] = () => { for (const p of D.plans) { const d = C.days(R, p.nights.map(i), ST); assert(d.every(x => x.km > 5)); assert(Math.abs(d.reduce((s, x) => s + x.km, 0) - R.km[R.last]) < 1e-6); assert.equal(d.reduce((s, x) => s + x.up, 0), R.up[R.last]); } };
T['équilibrage : comparé à la recherche exhaustive'] = () => {
  const e = (a, b) => R.km[b] - R.km[a] + (R.up[b] - R.up[a]) / 100;
  for (const lodges of [false, true]) for (const n of [7, 9]) {
    const A = R.stops.map((s, k) => k).filter(k => k && k < R.last && (lodges || R.stops[k].kind !== 'gite')); let best = 1e9;
    (function go(from, last, left, mx) { if (mx >= best) return; if (!left) { best = Math.min(best, Math.max(mx, e(last, R.last))); return; } for (let k = from; k < A.length; k++) go(k + 1, A[k], left - 1, Math.max(mx, e(last, A[k]))); })(0, 0, n - 1, 0);
    const r = C.balance(R, R.stops, n, lodges); assert.equal(r.length, n - 1); assert(Math.abs(Math.max(...C.days(R, r, ST).map(d => d.eff)) - best) < 1e-6);
  }
};
T['points hauts'] = () => { const mx = o => { const r = C.buildRoute(D, o); return Math.max(...C.peaks(r.pts, 200).map(k => r.pts[k][2])); }; assert(mx({}) < 2650 && mx({ cinto: 1 }) > 2690); };
T['soleil à Corte, 21 juin 2027'] = () => { const s = C.sun('2027-06-21', 42.3, 9.1); assert(s.rise > 5.6 && s.rise < 6.1 && s.set > 20.8 && s.set < 21.2, JSON.stringify(s)); };
T['position : 100 m à l\'est de Carrozzu'] = () => { const s = R.stops[2], p = C.project(R.pts, s.lon + 100 / 82100, s.lat); assert(p.m <= 101 && Math.abs(p.km - R.pts[R.at[2]][3]) < .3); };
T['GPX bien formé'] = () => { const g = C.gpx('a & b', [{ name: 'J1', pts: R.pts.slice(0, 5) }], [D.stops[0]]); assert(g.includes('a &amp; b') && (g.match(/<trkpt/g) || []).length === 5); };
T['tuiles hors-ligne'] = () => { const t = C.tiles(R.pts, 8, 15); assert(new Set(t).size === t.length && t.length > 500 && t.length < 3000, t.length); };
T['point libre : coupe une étape sans changer les totaux'] = () => { const p = C.atKm(R.pts, 60), X = C.buildRoute(D, {}, [{ n: 'Test', lon: p[0], lat: p[1], kind: 'libre' }]), k = X.stops.findIndex(s => s.n === 'Test'); assert(k > 0 && X.stops.length === R.stops.length + 1); assert.equal(X.km[X.last], R.km[R.last]); assert.equal(X.up[X.last], R.up[R.last]); for (let j = 1; j <= X.last; j++) assert(X.km[j] >= X.km[j - 1] && X.up[j] >= X.up[j - 1] && X.dn[j] >= X.dn[j - 1] && X.at[j] > X.at[j - 1]); assert(Math.abs(X.pts[X.at[k]][3] - 60) < .01); };
T['cols de Verde et de Bavella présents, avec ou sans variantes'] = () => { for (const o of [{}, { bavella: 1, cinto: 1 }]) { const n = C.buildRoute(D, o).stops.map(s => s.n); assert(n.includes('Col de Verde') && n.includes('Col de Bavella')); } };
T['rythme de référence : retrouve le total officiel du Parc'] = () => assert(Math.abs(C.hours(R.km[R.last], R.up[R.last], R.dn[R.last], D.ref) - D.official.h) < .5);
T['zip lisible'] = () => { const z = C.zip([{ name: 'é.txt', text: 'abc' }, { name: 'b.gpx', text: 'x'.repeat(5000) }]), f = require('os').tmpdir() + '/t.zip'; fs.writeFileSync(f, z); const o = require('child_process').execFileSync('python3', ['-c', "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(len(z.read('b.gpx')))", f]); assert.equal(+o, 5000); };
T['normales météo'] = () => { const r = C.normals([{ time: ['2020-06-20', '2020-06-21', '2020-07-10'], tmax: [20, 22, 99], tmin: [10, 12, 99], rain: [0, 5, 0] }], [6, 21]); assert.deepEqual(r, { n: 2, tmax: 21, tmin: 11, wet: .5 }); };
T['eau et échappatoires sur la trace'] = () => { assert(R.water.length > 20 && R.water.every(w => w.off <= 200)); assert.equal(R.exits.length, D.exits.length); R.exits.forEach((e, k) => k && assert(e.km >= R.exits[k - 1].km)); assert(!C.buildRoute(D, { cretes: 1 }).exits.some(e => e.to === 'Canaglia')); };
T['recalage du rythme et tronçon sec'] = () => { assert.equal(C.pace([{ real: 6, plan: 5 }, { real: 6, plan: 5 }]), 1.2); assert.equal(C.pace([]), 1); assert.deepEqual(C.dry([9, 3], 0, 10), { len: 6, from: 3 }); };
T['coordonnées en degrés, minutes, secondes'] = () => assert.equal(C.dms(42.5, 'N', 'S'), `42° 30' 00.0" N`);
T['montées et descentes'] = () => { const p = [100, 400, 380, 700, 300, 320, 290, 600].map((e, k) => [0, 0, e, k]); assert.deepEqual(C.slopes(p, 0, 7).map(s => [s.i0, s.i1, s.d]), [[0, 3, 600], [3, 6, -410], [6, 7, 310]]); };
let ko = 0; for (const n in T) try { T[n](); console.log('ok  ', n); } catch (e) { ko++; console.log('ÉCHEC', n, e.message); } process.exit(ko ? 1 : 0);
