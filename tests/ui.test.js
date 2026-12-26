/* python3 build.py && node tests/ui.test.js : parcours d'écran sur ordinateur et téléphone, services externes simulés. */
const { chromium } = require('playwright'), assert = require('assert'), path = require('path');
const FILE = 'file://' + path.join(__dirname, '../dist/GR20_carte.html');
const STYLE = { version: 8, sources: {}, layers: [{ id: 'fond-test', type: 'background', paint: { 'background-color': '#e9eddc' } }] };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  for (const [nom, opt] of [['ordinateur', { viewport: { width: 1400, height: 850 } }], ['téléphone', { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true }]]) {
    const c = await b.newContext({ ...opt, acceptDownloads: true, permissions: ['geolocation'], geolocation: { latitude: 42.36221, longitude: 8.908 } });
    await c.route(u => /^https?:/.test(u.href), r => /styles.*json/.test(r.request().url()) ? r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: STYLE }) : r.abort());
    const p = await c.newPage(); p.on('pageerror', e => errs.push(nom + ' ' + e.message)); await p.goto(FILE); await p.waitForFunction(() => GR.map && GR.map.getLayer('fond-test'));
    for (const t of ['plan', 'day', 'wx', 'food', 'book', 'tools']) { await p.click('#t-' + t); await p.waitForTimeout(150); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, nom + ' déborde : ' + t); }
    await p.click('#t-plan'); const n = await p.locator('#days .d').count(); await p.evaluate(() => GR.cutAt(60)); assert.equal(await p.evaluate(() => GR.days.length), n + 1);
    await p.click('#t-tools'); await p.click('[data-plan="0"]'); assert.equal(await p.evaluate(() => GR.S.extras.length), 0);
    await p.evaluate(() => GR.select(-1)); await p.click('#t-plan'); await p.click('#days .d >> nth=0');
    if (nom === 'téléphone') { const h = () => p.evaluate(() => document.getElementById('map').offsetHeight); const petit = await h(); await p.click('#bigbtn'); assert(await h() > petit * 2, 'carte pas agrandie'); await p.click('#mnext'); assert.match(await p.textContent('#mtxt'), /J2/); assert.equal(await p.getAttribute('#app', 'data-view'), 'grande'); await p.click('#mprev'); await p.click('#mback'); assert.equal(await p.getAttribute('#app', 'data-view'), 'etape'); await p.click('#bigbtn');
      // tout le parcours, puis retour à l'étape, sans perdre la sélection
      const zoom = async () => { await p.waitForTimeout(1100); return p.evaluate(() => GR.map.getZoom()); }, etat = () => p.evaluate(() => [history.state.sel, history.state.big, history.state.wide].join());
      const z1 = await zoom(); await p.click('#fit'); const z2 = await zoom(); assert(z2 < z1 - 1, 'pas de vue d\'ensemble'); assert.equal(await etat(), '0,true,true'); await p.click('#fit'); assert(Math.abs(await zoom() - z1) < .1, 'pas de retour à l\'étape');
      // onglet puis retour : la grande carte est conservée
      await p.click('#t-wx'); await p.click('#t-day'); assert.equal(await p.getAttribute('#app', 'data-view'), 'grande');
      // retour et avance du navigateur
      const vue = () => p.getAttribute('#app', 'data-view');
      await p.goBack(); await p.waitForTimeout(200); assert.equal(await vue(), 'page'); await p.goBack(); await p.waitForTimeout(200); assert.equal(await vue(), 'grande'); await p.goForward(); await p.waitForTimeout(200); assert.equal(await vue(), 'page'); await p.goForward(); await p.waitForTimeout(200); assert.equal(await vue(), 'grande');
      await p.click('#mback'); await p.click('#p-day .back'); assert.equal(await vue(), 'carnet'); await p.goBack(); await p.waitForTimeout(300); assert.equal(await vue(), 'etape'); await p.goForward(); await p.waitForTimeout(300); assert.equal(await vue(), 'carnet'); await p.click('#days .d >> nth=0'); assert.equal(await vue(), 'etape'); } assert.equal(await p.getAttribute('#app', 'data-view'), 'etape'); assert.equal(await p.locator('#la').count(), 0); await p.click('[aria-label="Étape suivante"]'); assert.match(await p.textContent('#p-day .kicker'), /Jour 2/); await p.click('[aria-label="Étape précédente"]'); await p.click('[data-full]'); await p.click('[aria-label="Étape suivante"]'); assert.equal(await p.getAttribute('#app', 'data-view'), 'fiche'); await p.click('[aria-label="Étape précédente"]'); await p.fill('#la', '19:30'); await p.click('[data-log]'); assert(await p.evaluate(() => GR.days[0].done && GR.days[1].t !== GR.days[1].base));
    await p.click('#t-book'); await p.click('#sos'); await p.click('#sosg'); await p.waitForSelector('.gps'); assert.match(await p.textContent('.gps'), /42\.36221, 8\.90800/); await p.click('#sosx');
    const hautNav = () => p.evaluate(() => Math.round(document.querySelector('nav').getBoundingClientRect().top));
    if (nom === 'téléphone') { for (const t of ['plan', 'day', 'wx']) { await p.click('#t-' + t); assert.equal(await hautNav(), 0, 'onglets déplacés : ' + t); } }
    await p.click('#t-wx'); assert.match(await p.textContent('#p-wx'), /demain/); await p.click('#wset'); assert.equal(await p.getAttribute('#t-tools', 'aria-selected'), 'true'); await p.fill('#date', '2027-06-12'); await p.click('#t-wx'); assert.match(await p.textContent('#p-wx'), /Départ le/);
    await p.click('#t-tools'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#xzip')]); assert.match(d.suggestedFilename(), /9_jours\.zip/);
    await p.reload(); await p.waitForTimeout(300); assert(await p.evaluate(() => !!GR.S.log.Carrozzu), 'suivi non conservé'); console.log('ok  ', nom); await c.close();
  }
  await b.close(); assert.deepEqual(errs, []);
})().catch(e => { console.error('ÉCHEC', e.message); process.exit(1); });
