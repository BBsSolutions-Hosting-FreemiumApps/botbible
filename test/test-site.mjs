// Site-checks (Playwright-core + Chrome/Chromium). Verwacht test/local-server.mjs op poort 8799.
import fs from 'node:fs'; import { chromium } from 'playwright-core';
import { kiesBrowser } from './browser.mjs';
const B = 'http://127.0.0.1:8799';
const res = []; let fails = 0;
function check(naam, ok, info = '') { res.push((ok ? 'OK   ' : 'FOUT ') + naam + (info !== '' ? '  (' + info + ')' : '')); if (!ok) fails++; }
const gen = JSON.parse(fs.readFileSync(new URL('../data/b/genesis.json', import.meta.url)));
const boeken = JSON.parse(fs.readFileSync(new URL('../data/boeken.json', import.meta.url)));
const idx = Object.fromEntries(boeken.map((b) => [b.slug, b]));
const g67 = gen.h['6'].find((x) => x.v === '7');

let r = await fetch(B + '/genesis/6'); check('/genesis/6 geeft de site (SPA-route)', r.status === 200 && (await r.text()).includes('id="zoekForm"'));
r = await fetch(B + '/data/b/genesis.json'); check('data komt uit KV DATA (v9/b/genesis.json)', r.status === 200 && (await r.json()).naam === 'Genesis');
r = await fetch(B + '/data/b/..%2Fgeheim.json'); check('data-pad zonder geldige sleutel -> 404', r.status === 404, r.status);
r = await fetch(B + '/bestaat/niet/echt'); check('onbekend pad -> 404', r.status === 404, r.status);
r = await fetch(B + '/'); check('hoofdpagina heeft CSP', !!r.headers.get('content-security-policy'));

const browser = await chromium.launch(kiesBrowser());
async function pagina(w, mob, ip) {
  const ctx = await browser.newContext({ viewport: { width: w, height: mob ? 844 : 900 }, deviceScaleFactor: mob ? 2 : 1, isMobile: mob, hasTouch: mob, extraHTTPHeaders: { 'X-Test-IP': ip } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  return { ctx, p, errs };
}
const geenScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const [naam, w, mob, ip] of [['mobiel', 390, true, '10.2.0.1'], ['desktop', 1280, false, '10.2.0.2']]) {
  const { ctx, p, errs } = await pagina(w, mob, ip);
  await p.goto(B + '/'); await p.waitForSelector('.boekenlijst a');
  check(naam + ': hoofdpagina toont 66 boeken', (await p.$$('.boekenlijst a')).length === 66);
  check(naam + ': knop "Stel een vraag over de tekst" -> /vraag', (await p.getAttribute('.vraagknop', 'href')) === '/vraag' && (await p.textContent('.vraagknop')) === 'Stel een vraag over de tekst');
  check(naam + ': hoofdpagina geen horizontale scroll', await geenScroll(p));
  await p.screenshot({ path: 'screenshots/site-home-' + naam + '.png', fullPage: false });
  // Genesis 6:7 via zoeken op vers
  await p.fill('#zoekVeld', 'Genesis 6:7'); await Promise.all([p.waitForURL('**/genesis/6#7'), p.press('#zoekVeld', 'Enter')]);
  await p.waitForSelector('#v7');
  check(naam + ': zoeken op vers springt naar /genesis/6#7', p.url().endsWith('/genesis/6#7'));
  check(naam + ': vers 7 toont exact de brontekst', (await p.textContent('#v7 .tekst')) === g67.t);
  const n = await p.$$eval('#v7 .aantekening', (ds) => ds.map((d) => d.querySelector('summary').textContent));
  check(naam + ': aantekening bij Genesis 6:7 met label en bloknummer', n.length === g67.a.length && n[0].includes('Aantekening van Ben (blok [' + g67.a[0].blok + '])'), n[0]);
  const st = await p.evaluate(() => { const t = document.querySelector('#v7 .tekst'), a = document.querySelector('#v7 .aantekening'); const cs = (e) => getComputedStyle(e); return { tf: cs(t).fontFamily, af: cs(a).fontFamily, ab: cs(a).backgroundColor, tb: cs(t).backgroundColor, bl: cs(a).borderLeftWidth, inTekst: !!t.querySelector('.aantekening'), tr: t.getBoundingClientRect().toJSON(), ar: a.getBoundingClientRect().toJSON() }; });
  check(naam + ': aantekening visueel apart (ander lettertype, achtergrond, rand) en niet in de bijbeltekst', st.tf !== st.af && st.ab !== st.tb && parseFloat(st.bl) >= 4 && !st.inTekst, st.af + ' / ' + st.ab);
  if (mob) {
    check('mobiel: aantekening staat ONDER het vers', st.ar.top >= st.tr.bottom - 1, Math.round(st.ar.top) + ' >= ' + Math.round(st.tr.bottom));
    const dicht = await p.$eval('#v7 .aantekening', (d) => !d.open);
    await p.click('#v7 .aantekening summary');
    check('mobiel: aantekening is uitklapbaar (dicht -> open)', dicht && (await p.$eval('#v7 .aantekening', (d) => d.open)));
  } else {
    check('desktop: aantekening staat NAAST het vers (kolom rechts)', st.ar.left >= st.tr.right - 1 && st.ar.top < st.tr.bottom, Math.round(st.ar.left) + ' >= ' + Math.round(st.tr.right));
    check('desktop: aantekening staat open', await p.$eval('#v7 .aantekening', (d) => d.open));
  }
  check(naam + ': hoofdstuk geen horizontale scroll', await geenScroll(p));
  await p.$eval('#v7', (e) => e.scrollIntoView({ block: 'start' }));
  await p.screenshot({ path: 'screenshots/site-genesis-6-' + naam + '.png', fullPage: false });
  check(naam + ': geen JS-fouten', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

{ const { ctx, p, errs } = await pagina(390, true, '10.2.0.3');
  // woord zoeken
  await p.goto(B + '/'); await p.waitForSelector('.boekenlijst a');
  await p.fill('#zoekVeld', 'Nephilim'); await p.press('#zoekVeld', 'Enter');
  await p.waitForSelector('#treffersKop', { timeout: 20000 });
  const items = await p.$$eval('#zoekResultaten li', (ls) => ls.map((l) => ({ ref: l.querySelector('a').textContent, href: l.querySelector('a').getAttribute('href'), mark: (l.querySelector('mark') || {}).textContent })));
  check('woordzoeken "Nephilim": treffers met boek en vers', items.length > 0 && items.every((i) => /^[^:]+ \d+:\d+[a-z]?$/.test(i.ref) && /^\/[a-z0-9-]+\/\d+#\d+/.test(i.href) && /nephilim/i.test(i.mark)), items.length + ' treffers, eerste ' + (items[0] || {}).ref);
  await Promise.all([p.waitForURL('**#*'), p.click('#zoekResultaten li a')]);
  const h = new URL(p.url()).hash.slice(1); await p.waitForSelector('#v' + h);
  check('klik op treffer opent het vers', /nephilim/i.test(await p.textContent('#v' + h + ' .tekst')));
  await p.fill('#zoekVeld', 'Elohim'); await p.press('#zoekVeld', 'Enter');
  await p.waitForFunction(() => /Elohim/.test((document.getElementById('treffersKop') || {}).textContent || ''), null, { timeout: 20000 });
  const n = await p.$$eval('#zoekResultaten li', (l) => l.length);
  check('woordzoeken: maximaal 100 treffers getoond', n === 100 && (await p.textContent('#treffersKop')).includes('de eerste 100 getoond'), n + ' / ' + (await p.textContent('#treffersKop')));
  await p.fill('#zoekVeld', 'xyzqwv'); await p.press('#zoekVeld', 'Enter');
  await p.waitForFunction(() => /^0 treffers/.test((document.getElementById('treffersKop') || {}).textContent || ''));
  check('woordzoeken zonder treffers geeft nette melding', true);
  // {Boek h:v}-verwijzingen
  await p.goto(B + '/genesis/2#7'); await p.waitForSelector('#v7');
  const link = await p.$eval('#v7 .extra a.verw', (a) => ({ t: a.textContent, h: a.getAttribute('href') })).catch(() => null);
  check('{Genesis 1:27} in Genesis 2:7 wordt een link', link && link.t === 'Genesis 1:27' && link.h === '/genesis/1#27', JSON.stringify(link));
  await Promise.all([p.waitForURL('**/genesis/1#27'), p.click('#v7 .extra a.verw')]);
  await p.waitForSelector('#v27');
  check('klikken op de verwijzing opent Genesis 1:27', p.url().endsWith('/genesis/1#27') && !!(await p.$('#v27 .tekst')));
  await p.goto(B + '/genesis/3#1'); await p.waitForSelector('#v1');
  const g31 = await p.$eval('#v1 .extra', (e) => ({ t: e.textContent, links: [...e.querySelectorAll('a')].map((a) => a.textContent) }));
  check('{Henoch 69:6} (boek niet in v9) blijft gewone tekst, geen dode link', g31.t.includes('{Henoch 69:6}') && !g31.links.some((l) => /Henoch/.test(l)), JSON.stringify(g31.links));
  check("[{'Gadre-el'}] blijft gewone tekst", /\[\{.Gadre-el.\}\]/.test(g31.t) && !g31.links.some((l) => /Gadre/.test(l)));
  // geen enkele link op een paar hoofdstukken wijst naar een niet-bestaand vers
  let dood = [];
  for (const u of ['/genesis/1', '/genesis/2', '/genesis/3', '/genesis/6', '/exodus/20', '/mattheus/5']) {
    await p.goto(B + u); await p.waitForSelector('.vers');
    const hs = await p.$$eval('a.verw', (as) => as.map((a) => a.getAttribute('href')));
    for (const x of hs) { const m = /^\/([a-z0-9-]+)\/(\d+)#(.+)$/.exec(x); if (!m || !idx[m[1]] || !(idx[m[1]].h[m[2]] || []).includes(m[3])) dood.push(x); }
  }
  check('geen dode verwijzingslinks (6 hoofdstukken)', dood.length === 0, dood.slice(0, 5).join(','));
  // niet-bestaande verwijzing in zoekveld
  await p.goto(B + '/'); await p.waitForSelector('.boekenlijst a');
  check('niet-bestaand hoofdstuk wordt niet als verwijzing gezien', await p.evaluate(() => window.SB.leesVerwijzing('Genesis 99:1') === null));
  await p.goto(B + '/genesis/99'); await p.waitForFunction(() => /bestaat niet/.test(document.getElementById('status').textContent));
  check('/genesis/99 geeft nette melding', true);
  // knop naar /vraag werkt
  await Promise.all([p.waitForURL('**/vraag'), p.click('.vraagknop')]);
  check('knop opent de vraagpagina', !!(await p.$('#vraagForm')));
  check('geen JS-fouten (zoeken/verwijzingen)', errs.length === 0, errs.join(' | '));
  await ctx.close(); }
// toetsenbord
{ const { ctx, p } = await pagina(1280, false, '10.2.0.4');
  await p.goto(B + '/'); await p.waitForSelector('.boekenlijst a');
  await p.keyboard.press('Tab'); const f1 = await p.evaluate(() => document.activeElement.className);
  check('toetsenbord: eerste Tab gaat naar "Naar de inhoud"', f1 === 'skip', f1);
  await ctx.close(); }
await browser.close();
console.log(res.join('\n')); console.log('SITE: ' + (res.length - fails) + '/' + res.length + ' geslaagd');
process.exit(fails ? 1 : 0);
