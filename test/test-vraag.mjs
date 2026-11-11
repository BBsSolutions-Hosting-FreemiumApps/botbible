import fs from 'node:fs';
// Testrun: API-checks + browser (Playwright-core met /usr/bin/google-chrome) + screenshots.
// Verwacht dat test/local-server.mjs draait op poort 8799 (zie test/run-all.sh).
import { chromium } from 'playwright-core';
import { kiesBrowser } from './browser.mjs';
const B = 'http://127.0.0.1:8799';
const KEY = 'test-antwoord-sleutel-NIET-ECHT';
const res = []; let fails = 0;
function check(naam, ok, info = '') { res.push((ok ? 'OK   ' : 'FOUT ') + naam + (info ? '  (' + info + ')' : '')); if (!ok) fails++; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (p, body, h = {}) => fetch(B + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const UUID = /^[0-9a-f-]{36}$/;

// --- API ---
let r = await fetch(B + '/vraag');
check('/vraag geeft vraag.html (200 + CSP)', r.status === 200 && !!r.headers.get('content-security-policy') && (await r.text()).includes('id="vraagForm"'));
{ const ZIN = 'Uw vraag en het antwoord worden zonder persoonsgegevens bewaard om de studiebijbel te verbeteren.';
  const h = await (await fetch(B + '/vraag')).text();
  const info = (/<p class="eerlijk" id="infoblok">([\s\S]*?)<\/p>/.exec(h) || [])[1] || '';
  check('bewaarzin staat in het infoblok op /vraag', info.includes(ZIN) && info.includes('Wij bewaren geen naam, e-mailadres of IP-adres') && info.includes('Zet geen persoonlijke gegevens in uw vraag'));
  { const zicht = (h + (await (await fetch(B + '/vraag.js')).text()) + (await (await fetch(B + '/vraag.css')).text())).replace(/<!--[\s\S]*?-->/g, '');
    const jj = zicht.match(/(^|[^\p{L}])(je|jij|jouw|jou|Je|Jij|Jouw|Jou)(?=[^\p{L}]|$)/gu) || [];
    check("aanspreekvorm overal 'u': geen je/jij/jouw/jou in pagina, script en API-meldingen", jj.length === 0 && !/(^|[^\p{L}])(je|jij|jouw|jou)(?=[^\p{L}])/iu.test(fs.readFileSync(new URL('../src/worker.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')), jj.join('|')); }
  check("oude 'na een uur gewist'-zin is weg en geen losse zin onder het vak", !/gewist/.test(h) && !h.includes('bewaarZin') && h.split(ZIN).length === 2); }
r = await post('/api/vraag', { vraag: 'Origin-test', token: 'T' }, { 'X-Test-IP': '10.0.0.5', Origin: 'https://studiebot.bbss.pro' }); check('Origin https://studiebot.bbss.pro toegestaan', r.status === 200, r.status);
r = await fetch(B + '/vraag'); check('Turnstile-sitekey uit var TURNSTILE_SITEKEY ingevuld bij serveren', (await r.text()).includes('data-sitekey="NEP-SITEKEY-alleen-voor-test"'));
r = await post('/api/vraag', { vraag: 'x'.repeat(501), token: 'T' }, { 'X-Test-IP': '10.0.0.1' }); check('vraag van 501 tekens geweigerd', r.status === 400, r.status);
r = await post('/api/vraag', { vraag: '   ', token: 'T' }, { 'X-Test-IP': '10.0.0.1' }); check('lege vraag geweigerd', r.status === 400, r.status);
r = await post('/api/vraag', { vraag: 'Test?' }, { 'X-Test-IP': '10.0.0.2' }); check('zonder Turnstile-token geweigerd', r.status === 403, r.status);
r = await post('/api/vraag', { vraag: 'Test?', token: 'FAIL' }, { 'X-Test-IP': '10.0.0.2' }); check('mislukte Turnstile geweigerd', r.status === 403, r.status);
r = await fetch(B + '/api/vraag', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-Test-IP': '10.0.0.3' }, body: '{"vraag":"a","token":"T"}' }); check('geen JSON content-type geweigerd', r.status === 415, r.status);
r = await post('/api/vraag', { vraag: 'Test?', token: 'T' }, { 'X-Test-IP': '10.0.0.3', Origin: 'https://evil.example' }); check('vreemde Origin geweigerd', r.status === 403, r.status);
r = await post('/api/vraag', { vraag: 'Wat is een testvraag? (precies 500 tekens)'.padEnd(500, '.'), token: 'TEST-TOKEN' }, { 'X-Test-IP': '10.0.0.4' });
let d = await r.json(); const id = d.id;
check('geldige vraag van 500 tekens -> {id}', r.status === 200 && UUID.test(id || ''), JSON.stringify(d));
r = await fetch(B + '/api/antwoord?id=' + id); d = await r.json(); check('direct daarna status wacht', d.status === 'wacht' && !('antwoord' in d), JSON.stringify(d));
let log = await (await fetch(B + '/__test/log')).json();
const wh = log.filter((x) => x.soort === 'webhook').at(-1);
check('webhook kreeg alleen {id, vraag}', JSON.stringify(wh.velden) === '["id","vraag"]', JSON.stringify(wh.velden));
check('webhook had juiste sender key in header uit SENDER_KEY_HEADER', wh.senderKeyOk === true);
check('webhook stuurt geen IP/forwarded-headers door', !wh.headers.some((h) => /ip|forwarded|cf-/i.test(h)), wh.headers.join(','));
const sv = log.filter((x) => x.soort === 'siteverify').at(-1);
check('siteverify kreeg geen remoteip', JSON.stringify(sv.velden) === '["secret","response"]', JSON.stringify(sv.velden));
await sleep(3800);
r = await fetch(B + '/api/antwoord?id=' + id); d = await r.json();
check('na ~3 s: status klaar met VOORBEELD-antwoord', d.status === 'klaar' && d.antwoord.startsWith('VOORBEELD'), d.status);
r = await post('/api/antwoord', { id, antwoord: 'x' }); check('POST /api/antwoord zonder sleutel -> 401', r.status === 401, r.status);
r = await post('/api/antwoord', { id, antwoord: 'x' }, { Authorization: 'Bearer fout' }); check('POST /api/antwoord met foute sleutel -> 401', r.status === 401, r.status);
r = await post('/api/antwoord', { id, antwoord: 'x' }, { Authorization: 'Basic ' + KEY }); check('POST /api/antwoord zonder Bearer-schema -> 401', r.status === 401, r.status);
r = await post('/api/antwoord', { id: crypto.randomUUID(), antwoord: 'x' }, { Authorization: 'Bearer ' + KEY }); check('POST /api/antwoord onbekend id -> 404', r.status === 404, r.status);
r = await post('/api/antwoord', { id, antwoord: 'y'.repeat(4001) }, { Authorization: 'Bearer ' + KEY }); check('antwoord van 4001 tekens -> 413', r.status === 413, r.status);
r = await fetch(B + '/api/antwoord?id=' + crypto.randomUUID()); check('GET onbekend id -> 404', r.status === 404, r.status);
r = await fetch(B + '/api/antwoord?id=../../x'); check('GET ongeldig id -> 404', r.status === 404, r.status);
r = await fetch(B + '/api/vraag'); check('GET /api/vraag -> 405', r.status === 405, r.status);
// 10 min pollen (elke 3 s = 200 GET's) mag niet door de rate limit geblokkeerd worden
{ const codes = new Set(); for (let i = 0; i < 210; i++) { const x = await fetch(B + '/api/antwoord?id=' + id, { headers: { 'X-Test-IP': '10.0.0.77' } }); codes.add(x.status); }
  check("210 GET's /api/antwoord van één bezoeker (10 min pollen) zonder 429", !codes.has(429), [...codes].join(',')); }
// rate limit
const codes = [];
for (let i = 0; i < 6; i++) { r = await post('/api/vraag', { vraag: 'Rate-limit-test ' + i + ' [NIET-ANTWOORDEN]', token: 'T' }, { 'X-Test-IP': '10.0.0.99' }); codes.push(r.status); }
check('rate limit: 5x toegestaan, 6e -> 429', codes.slice(0, 5).every((c) => c === 200) && codes[5] === 429, codes.join(','));
r = await post('/api/vraag', { vraag: 'Ander IP', token: 'T' }, { 'X-Test-IP': '10.0.0.100' }); check('ander IP nog wel toegestaan', r.status === 200, r.status);
const kv = await (await fetch(B + '/__test/kv')).json();
check('KV bevat geen IP-adressen (alleen hashes)', !JSON.stringify(kv).includes('10.0.0.'), kv.filter((e) => e.k.startsWith('rl:'))[0]?.k);
check('alle vraag-sleutels in KV hebben TTL 3600', kv.filter((e) => e.k.startsWith('v:')).every((e) => e.ttl === 3600));
check('KV-vraagrecords bevatten alleen status/antwoord', kv.filter((e) => e.k.startsWith('v:')).every((e) => Object.keys(JSON.parse(e.v)).every((k) => ['status', 'antwoord'].includes(k))));

// --- Browser ---
const browser = await chromium.launch(kiesBrowser());
async function pagina(breedte, ip, mobiel) {
  const ctx = await browser.newContext({ viewport: { width: breedte, height: mobiel ? 844 : 900 }, deviceScaleFactor: mobiel ? 2 : 1, isMobile: !!mobiel, hasTouch: !!mobiel, extraHTTPHeaders: { 'X-Test-IP': ip } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  return { ctx, p, errs };
}
for (const [naam, w, mob, ip] of [['mobiel', 390, true, '10.1.0.1'], ['desktop', 1280, false, '10.1.0.2']]) {
  const { ctx, p, errs } = await pagina(w, ip, mob);
  await p.goto(B + '/vraag');
  await p.fill('#vraagVeld', 'Wat betekent de naam Elohim? (testvraag)');
  check(naam + ': teller telt mee', (await p.textContent('#teller')) === 'Wat betekent de naam Elohim? (testvraag)'.length + ' / 500', await p.textContent('#teller'));
  await p.click('#vraagKnop');
  await p.waitForFunction(() => document.getElementById('status').textContent.includes('opgezocht'), null, { timeout: 3000 });
  check(naam + ": status 'Uw antwoord wordt opgezocht…' getoond", (await p.textContent('#status')) === 'Uw antwoord wordt opgezocht…');
  await p.waitForSelector('.aantekening', { timeout: 15000 });
  check(naam + ': aantekening apart getoond met label', (await p.textContent('.aantekening .lbl')) === 'Aantekening van Ben · blok 1');
  check(naam + ': aantekening staat niet in gewone tekst', !(await p.$$eval('#antwoord > p', (ps) => ps.some((x) => x.textContent.includes('Aantekening')))));
  check(naam + ': aria-live op status en antwoord', (await p.getAttribute('#status', 'aria-live')) === 'polite' && (await p.getAttribute('#antwoord', 'aria-live')) === 'polite');
  check(naam + ': geen horizontale scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  check(naam + ': geen JS-fouten', errs.length === 0, errs.join(' | '));
  await p.locator('#vraagKnop').focus();
  await p.screenshot({ path: 'screenshots/vraag-' + naam + '.png', fullPage: true });
  await ctx.close();
}
// textContent-test: HTML in antwoord wordt niet uitgevoerd
{ const { ctx, p } = await pagina(390, '10.1.0.3', true);
  await p.goto(B + '/vraag'); await p.fill('#vraagVeld', '[HTML-TEST]'); await p.click('#vraagKnop');
  await p.waitForSelector('.aantekening', { timeout: 15000 });
  const x = await p.evaluate(() => ({ xss: window.__xss, img: document.querySelectorAll('#antwoord img,#antwoord b,#antwoord script').length, txt: document.getElementById('antwoord').textContent.includes('<b>dit mag niet vet zijn</b>') }));
  check('HTML in antwoord wordt als platte tekst getoond (geen uitvoering)', !x.xss && x.img === 0 && x.txt, JSON.stringify(x));
  await ctx.close(); }
// te lange vraag in UI kan niet (maxlength) + lege vraag melding
{ const { ctx, p } = await pagina(390, '10.1.0.4', true);
  await p.goto(B + '/vraag'); await p.fill('#vraagVeld', 'a'.repeat(600));
  check('UI: tekstvak kapt af op 500 tekens', (await p.inputValue('#vraagVeld')).length === 500);
  await p.fill('#vraagVeld', ''); await p.click('#vraagKnop');
  check('UI: lege vraag geeft nette melding', (await p.textContent('#status')) === 'Typ eerst een vraag.');
  await ctx.close(); }
// pollinterval in echte tijd
{ const { ctx, p } = await pagina(390, '10.1.0.6', true);
  const t = []; p.on('request', (q) => { if (q.url().includes('/api/antwoord?id=')) t.push(Date.now()); });
  await p.goto(B + '/vraag'); await p.fill('#vraagVeld', 'Intervaltest [NIET-ANTWOORDEN]'); await p.click('#vraagKnop');
  await sleep(10000);
  const iv = t.slice(1).map((x, i) => x - t[i]);
  check('pollt elke ~3 s', t.length >= 4 && iv.every((x) => x > 2900 && x < 3400), t.length + ' polls in 10 s, intervallen ' + iv.join('/') + ' ms');
  await ctx.close(); }
// stoppen na ~10 min (nepklok), niet al na 3 min
{ const { ctx, p } = await pagina(390, '10.1.0.5', true);
  await p.clock.install();
  await p.goto(B + '/vraag'); await p.fill('#vraagVeld', 'Tijdtest [NIET-ANTWOORDEN]'); await p.click('#vraagKnop');
  await p.waitForFunction(() => document.getElementById('status').textContent.includes('opgezocht'));
  let polls = 0; p.on('request', (q) => { if (q.url().includes('/api/antwoord?id=')) polls++; });
  const stap = async () => { await p.clock.fastForward('01:05'); await sleep(400); await p.clock.runFor(3100); await sleep(400); };
  for (let i = 0; i < 4; i++) await stap();   // ~4,5 min
  const st4 = await p.textContent('#status'); const polls4 = polls;
  check('stopt NIET al na 3-4 min (blijft opzoeken en pollen)', st4.includes('opgezocht') && polls4 >= 4, st4 + ', ' + polls4 + ' polls');
  for (let i = 0; i < 4; i++) await stap();   // ~9 min
  check('stopt nog niet rond 9 min', (await p.textContent('#status')).includes('opgezocht'));
  for (let i = 0; i < 2; i++) await stap();   // ~11 min
  const st = await p.textContent('#status');
  check('stopt na ~10 min met nette melding', st.startsWith('Het lukt nu niet'), st);
  const voor = polls; await p.clock.runFor(30000); await sleep(500);
  check('na stoppen geen polls meer', polls === voor, (polls - voor) + ' extra');
  await ctx.close(); }
await browser.close();
console.log(res.join('\n')); console.log('VRAAGPAGINA: ' + (res.length - fails) + '/' + res.length + ' geslaagd');
process.exit(fails ? 1 : 0);
