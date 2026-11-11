// Maakt dist/worker.js: één zelfstandig ESM-bestand (assets ingebouwd, geen imports, geen node-API's).
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const assets = fs.readFileSync(path.join(ROOT, 'src', 'assets.js'), 'utf8').replace(/^export const ASSETS/m, 'const ASSETS');
let worker = fs.readFileSync(path.join(ROOT, 'src', 'worker.js'), 'utf8');
if (!/^import \{ ASSETS \} from '\.\/assets\.js';$/m.test(worker)) throw new Error('verwachte import van ./assets.js niet gevonden');
worker = worker.replace(/^import \{ ASSETS \} from '\.\/assets\.js';$/m, '// (assets hieronder ingebouwd)');
if (/^\s*import\s/m.test(worker)) throw new Error('src/worker.js heeft nog andere imports');
const out = '// GEBUNDELD door scripts/bundle.mjs – niet met de hand wijzigen. main_module: worker.js\n' + assets + '\n' + worker;
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist', 'worker.js'), out);
const raw = Buffer.byteLength(out), gz = zlib.gzipSync(out, { level: 9 }).length;
fs.writeFileSync(path.join(ROOT, 'dist', 'grootte.txt'), `dist/worker.js: ${raw} bytes ongecomprimeerd, ${gz} bytes gzip\n`);
console.log(`dist/worker.js: ${(raw / 1024).toFixed(1)} KB ongecomprimeerd, ${(gz / 1024).toFixed(1)} KB gzip`);
