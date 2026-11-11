// Maakt kv-upload/data-v9-bulk.json: de bijbeldata uit data/ als KV-bulkbestand met sleutels v9/...
// Dit is ALLEEN een bestand; uploaden naar KV DATA doet degene die deployt, na Bens OK (zie docs/deploy.md).
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const D = path.join(ROOT, 'data'); const items = [];
const add = (rel) => items.push({ key: 'v9/' + rel, value: fs.readFileSync(path.join(D, rel), 'utf8') });
add('boeken.json'); add('zoek.json');
for (const f of fs.readdirSync(path.join(D, 'b')).sort()) add('b/' + f);
fs.mkdirSync(path.join(ROOT, 'kv-upload'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'kv-upload', 'data-v9-bulk.json'), JSON.stringify(items));
console.log('kv-upload/data-v9-bulk.json:', items.length, 'sleutels,', (items.reduce((n, i) => n + i.value.length, 0) / 1048576).toFixed(1), 'MB; grootste waarde', (Math.max(...items.map((i) => i.value.length)) / 1048576).toFixed(2), 'MB');
