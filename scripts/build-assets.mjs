// Bettet site/*.html|css|js in als src/assets.js (ingebouwd in de Worker, geen static-assets-upload nodig).
// De Turnstile-sitekey blijft hier een plekhouder; de Worker vult hem bij het serveren in uit de var TURNSTILE_SITEKEY.
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8' };
const out = {};
for (const f of fs.readdirSync(path.join(ROOT, 'site')).sort()) {
  const ext = path.extname(f); if (!TYPES[ext]) continue;
  out['/' + f] = [fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'), TYPES[ext]];
}
fs.writeFileSync(path.join(ROOT, 'src', 'assets.js'), '// GEGENEREERD door scripts/build-assets.mjs – niet met de hand wijzigen\nexport const ASSETS = ' + JSON.stringify(out, null, 0) + ';\n');
if (!process.env.TURNSTILE_SITEKEY) console.warn('Let op: TURNSTILE_SITEKEY is niet gezet; in de HTML blijft [TURNSTILE-SITEKEY] staan. De Worker vult hem in vanuit de var TURNSTILE_SITEKEY.');
console.log('src/assets.js:', Object.keys(out).join(', '));
