// Repo-checks: geen box-paden, geen sleutel-achtige waarden, DATA alleen-lezen, dist/worker.js zelfstandig, grootte, script maak-wrangler.sh.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const res = []; let fails = 0;
function check(naam, ok, info = '') { res.push((ok ? 'OK   ' : 'FOUT ') + naam + (info !== '' ? '  (' + info + ')' : '')); if (!ok) fails++; }
const SKIP = new Set(['node_modules', '.git', 'kv-upload', 'screenshots', 'test-uitvoer.txt', 'server.log', 'wrangler.toml', '.dev.vars']); // gitignored uitvoer
function bestanden(d, rel = '') { let out = []; for (const e of fs.readdirSync(path.join(d, rel), { withFileTypes: true })) { if (SKIP.has(e.name)) continue; const r = path.join(rel, e.name); if (e.isDirectory()) out = out.concat(bestanden(d, r)); else out.push(r); } return out; }
const alle = bestanden(ROOT);
// Uitzondering: ALLEEN het bewust meegecommitte sleutelbestand geheim/sleutels.env (privé repo, Bens OK 11-11-2026) wordt niet gescand.
// Alle andere .env-bestanden worden wél gescand en laten de test falen als er sleutels in staan.
const SLEUTELBESTAND = path.join('geheim', 'sleutels.env');
const tekst = alle.filter((f) => /\.(m?js|json|md|html|css|toml|sh|txt|example|env)$|^\.gitignore$|\.dev\.vars\.example$/.test(f) && f !== 'test/test-repo.mjs' && f !== SLEUTELBESTAND);

// 1. geen box-paden (dit testbestand zelf bevat de patronen en is uitgezonderd)
const PAD = new RegExp(['/work' + 'space', '/home' + '/box'].join('|'));
const metPad = tekst.filter((f) => PAD.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
check('geen /workspace- of /home/box-paden in code, data of docs', metPad.length === 0, metPad.join(','));

// 2. geen sleutel-achtige waarden (code/docs; data/ is bijbeltekst en wordt apart op hex-ids gecontroleerd)
const PATRONEN = [['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/], ['Turnstile-key (0x4AAAA…)', /0x4AAAA[0-9A-Za-z_-]{8,}/], ['Cloudflare-id/hex-32', /(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/], ['GitHub-token', /gh[pousr]_[A-Za-z0-9]{20,}/], ['API-key sk-/re_/xox', /\b(sk-[A-Za-z0-9]{20,}|re_[A-Za-z0-9]{20,}|xox[abprs]-[A-Za-z0-9-]{10,})/], ['AWS-key', /AKIA[0-9A-Z]{16}/], ['Bearer met waarde', /Bearer [A-Za-z0-9._~+\/-]{24,}/], ['secret=waarde', /(SECRET|SLEUTEL|SENDER_KEY|RL_ZOUT|API_TOKEN)\s*=\s*["']?(?!\[)[A-Za-z0-9_\-]{12,}/]];
const hits = [];
for (const f of tekst) { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); for (const [n, re] of PATRONEN) if (re.test(s)) hits.push(f + ': ' + n); }
check('geen echte sleutels/ids (simpele patronen)', hits.length === 0, hits.join('; '));
check('geen RTF-bestanden in de repo', !alle.some((f) => /\.rtf$/i.test(f)));
check('geen wrangler.toml of .dev.vars meegecommit', !fs.existsSync(path.join(ROOT, '.dev.vars')) || fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').includes('.dev.vars'));
const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
check('.gitignore bevat .dev.vars, node_modules, .wrangler, wrangler.toml', ['.dev.vars', 'node_modules', '.wrangler', 'wrangler.toml'].every((x) => gi.includes(x)));

// 3. DATA alleen-lezen
for (const f of ['src/worker.js', 'dist/worker.js']) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
  check(f + ': schrijft nooit naar DATA (geen DATA.put/delete)', !/DATA\s*(\.|\[\s*['"])\s*(put|delete)\b/.test(s) && !/\[\s*['"]DATA['"]\s*\]/.test(s));
}
try { const r = await fetch('http://127.0.0.1:8799/__test/data-schrijf'); const l = await r.json(); check('tijdens alle tests geen schrijfpoging op DATA', l.length === 0, l.join(',')); } catch (e) { check('tijdens alle tests geen schrijfpoging op DATA', false, 'testserver niet bereikbaar'); }

// 4. dist/worker.js zelfstandig + actueel + grootte
const dist = fs.readFileSync(path.join(ROOT, 'dist/worker.js'), 'utf8');
check('dist/worker.js heeft geen imports, require of node:-API', !/^\s*import[\s{]/m.test(dist) && !/\brequire\s*\(/.test(dist) && !/['"]node:/.test(dist) && !/\bprocess\./.test(dist));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'botbible-dist-')); fs.copyFileSync(path.join(ROOT, 'dist/worker.js'), path.join(tmp, 'worker.mjs'));
const mod = await import(pathToFileURL(path.join(tmp, 'worker.mjs')).href);
check('dist/worker.js los importeerbaar met export default { fetch }', typeof mod.default?.fetch === 'function');
const gz = zlib.gzipSync(dist, { level: 9 }).length, raw = Buffer.byteLength(dist);
check('dist/worker.js onder 3 MB gzip', gz < 3 * 1024 * 1024, (raw / 1024).toFixed(1) + ' KB ongecomprimeerd, ' + (gz / 1024).toFixed(1) + ' KB gzip');
if (fs.existsSync(path.join(ROOT, '.git'))) {
  let schoon = true; try { execFileSync('git', ['diff', '--quiet', '--', 'dist/worker.js', 'src/assets.js'], { cwd: ROOT }); } catch { schoon = false; }
  check('gecommitte dist/worker.js en src/assets.js zijn actueel (opnieuw bouwen geeft geen verschil)', schoon);
}

// 5. aanspreekvorm u in de site-teksten (bijbeltekst/aantekeningen in data/ tellen niet mee)
const zicht = ['site/index.html', 'site/app.js', 'site/vraag.html', 'site/vraag.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')).join('\n');
const jj = zicht.match(/(?<![\p{L}])(je|jij|jouw|jou)(?![\p{L}])/giu) || [];
check("aanspreekvorm 'u' in site en vraagpagina (geen je/jij/jouw/jou)", jj.length === 0, jj.join('|'));

// 6. documentatie
const docs = ['README.md', 'docs/open-plekken.md'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'));
const PLEK = ['[TURNSTILE-SITEKEY]', '[TURNSTILE-SECRET]', '[VRAAGBOT-WEBHOOK-URL]', '[SENDER-KEY-HEADER]', '[VRAAGBOT-SENDER-KEY]', '[ANTWOORD-SLEUTEL]', '[VRAGEN-KV-ID]', '[DATA-KV-ID]', '[WORKER-NAAM]', '[COMPATIBILITY-DATUM]', '[ZONE-NAAM]', '[RL-ZOUT]'];
check('alle plekhouders staan in README en docs/open-plekken.md', PLEK.every((p) => docs.every((d) => d.includes(p))), PLEK.filter((p) => !docs.every((d) => d.includes(p))).join(','));
const cl = fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8');
check('CLAUDE.md: aanspreekvorm u, RTF nooit aanraken, npm test', /aanspreekvorm: u/i.test(cl) && /RTF/.test(cl) && /npm test/.test(cl));

// 7. maak-wrangler.sh met NEP-env-bestanden in een tijdelijke map
const t2 = fs.mkdtempSync(path.join(os.tmpdir(), 'botbible-wr-'));
const nepId1 = 'nep0'.repeat(8), nepId2 = 'nep1'.repeat(8);
fs.writeFileSync(path.join(t2, 'cloudflare.env'), `# NEPWAARDEN voor test\nDATA_KV_ID=${nepId1}\nVRAGEN_KV_ID="${nepId2}"\nCOMPATIBILITY_DATUM=2026-11-01\nTURNSTILE_SITEKEY=NEP-SITEKEY\nTURNSTILE_SECRET=NEP-GEHEIM-turnstile-mag-niet-in-toml\nCLOUDFLARE_API_TOKEN=NEP-TOKEN-mag-niet-in-toml\n`);
fs.writeFileSync(path.join(t2, 'antwoord.env'), `VRAAGBOT_WEBHOOK_URL=https://nep.example/webhook\nSENDER_KEY_HEADER=X-Nep-Header\nVRAAGBOT_SENDER_KEY=NEP-GEHEIM-sender\nANTWOORD_SLEUTEL=NEP-GEHEIM-antwoord\nRL_ZOUT=NEP-GEHEIM-zout\n`);
const uit = path.join(t2, 'wrangler.toml');
execFileSync('bash', [path.join(ROOT, 'scripts/maak-wrangler.sh'), path.join(t2, 'cloudflare.env'), path.join(t2, 'antwoord.env')], { env: { ...process.env, WRANGLER_UIT: uit }, stdio: 'pipe' });
const toml = fs.readFileSync(uit, 'utf8');
check('maak-wrangler.sh: ids, vars en workernaam studiebot ingevuld', toml.includes(`id = "${nepId1}"`) && toml.includes(`id = "${nepId2}"`) && toml.includes('name = "studiebot"') && toml.includes('X-Nep-Header') && toml.includes('NEP-SITEKEY') && toml.includes('custom_domain = true'));
check('maak-wrangler.sh: geen geheimen in wrangler.toml', !/NEP-GEHEIM|NEP-TOKEN/.test(toml));
fs.writeFileSync(path.join(t2, 'leeg.env'), '');
execFileSync('bash', [path.join(ROOT, 'scripts/maak-wrangler.sh'), path.join(t2, 'leeg.env'), path.join(t2, 'bestaat-niet.env')], { env: { ...process.env, WRANGLER_UIT: uit }, stdio: 'pipe' });
check('maak-wrangler.sh: zonder waarden blijven plekhouders staan', fs.readFileSync(uit, 'utf8').includes('[DATA-KV-ID]'));
fs.rmSync(t2, { recursive: true, force: true }); fs.rmSync(tmp, { recursive: true, force: true });

console.log(res.join('\n')); console.log('REPO: ' + (res.length - fails) + '/' + res.length + ' geslaagd');
process.exit(fails ? 1 : 0);
