// LOKALE TEST – draait dist/worker.js (of het pad uit WORKER) in Node, zonder echte Cloudflare.
// - in-memory KV met TTL (VRAGEN_KV)
// - nep-DATA-KV: leest data/ als sleutels v9/...; put/delete op DATA worden geweigerd en geteld
// - Turnstile-stub: siteverify wordt onderschept en slaagt in testmodus (behalve token 'FAIL')
// - nep-vraagbot op /nep-vraagbot: ontvangt de webhook en post na 3 s een VOORBEELD-antwoord terug
// Alle sleutels hieronder zijn TESTWAARDEN, geen echte sleutels.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = +(process.argv[2] || 8799);
const BASE = 'http://127.0.0.1:' + PORT;
const TEST = { sender: 'test-sender-key-NIET-ECHT', header: 'X-Test-Sender-Key', antwoord: 'test-antwoord-sleutel-NIET-ECHT' };

globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
function memKV() {
  const m = new Map();
  return {
    _m: m,
    async get(k) { const e = m.get(k); if (!e) return null; if (e.exp && e.exp < Date.now()) { m.delete(k); return null; } return e.v; },
    async put(k, v, o = {}) { if (o.expirationTtl !== undefined && o.expirationTtl < 60) throw new Error('KV: expirationTtl moet >= 60 zijn'); m.set(k, { v: String(v), exp: o.expirationTtl ? Date.now() + o.expirationTtl * 1000 : 0, ttl: o.expirationTtl }); },
  };
}
const DATA_SCHRIJF = [];
const env = {
  DATA: {
    get: async (key, o = {}) => { if (!key.startsWith('v9/')) return null; const f = path.join(ROOT, 'data', key.slice(3)); if (!f.startsWith(path.join(ROOT, 'data')) || !fs.existsSync(f)) return null; const b = fs.readFileSync(f); return (o.type || o) === 'arrayBuffer' ? b.buffer.slice(b.byteOffset, b.byteOffset + b.length) : b.toString('utf8'); },
    put: async (k) => { DATA_SCHRIJF.push('put ' + k); throw new Error('DATA is alleen-lezen'); },
    delete: async (k) => { DATA_SCHRIJF.push('delete ' + k); throw new Error('DATA is alleen-lezen'); },
  },
  TURNSTILE_SITEKEY: 'NEP-SITEKEY-alleen-voor-test',
  VRAGEN_KV: memKV(),
  TURNSTILE_SECRET: 'test-turnstile-secret-NIET-ECHT',
  VRAAGBOT_WEBHOOK_URL: BASE + '/nep-vraagbot',
  VRAAGBOT_SENDER_KEY: TEST.sender,
  SENDER_KEY_HEADER: TEST.header,
  ANTWOORD_SLEUTEL: TEST.antwoord,
  RL_ZOUT: 'test-zout',
};

// Turnstile-stub
const echteFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const u = typeof input === 'string' ? input : input.url;
  if (u === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
    const fd = init.body; const tok = fd.get('response');
    const ok = fd.get('secret') === env.TURNSTILE_SECRET && tok && tok !== 'FAIL';
    WEBLOG.push({ soort: 'siteverify', velden: [...fd.keys()] });
    return new Response(JSON.stringify({ success: !!ok }), { headers: { 'Content-Type': 'application/json' } });
  }
  return echteFetch(input, init);
};

const WEBLOG = [];
function voorbeeldAntwoord(vraag) {
  if (vraag.includes('[HTML-TEST]')) return 'VOORBEELD – HTML-test: <img src=x onerror="window.__xss=1"><b>dit mag niet vet zijn</b>\nAantekening van Ben (blok [2]): VOORBEELD <script>window.__xss=2</script>';
  return [
    'VOORBEELD – dit is een testantwoord van de nep-vraagbot, geen echt antwoord.',
    'Uw vraag was: “' + vraag + '”.',
    'In het echte antwoord staan hier de gevonden passages uit de studiebijbel, met verwijzingen. In dit voorbeeld staat bewust geen bijbeltekst.',
    '',
    'Aantekening van Ben (blok [1]): VOORBEELD – zo wordt een aantekening van Ben apart getoond. Dit is geen bijbeltekst.',
    '',
    'VOORBEELD – einde van het testantwoord.',
  ].join('\n');
}

const worker = (await import(pathToFileURL(path.resolve(ROOT, process.env.WORKER || 'dist/worker.js')).href)).default;
const STUB = "(function(){document.querySelectorAll('.cf-turnstile').forEach(function(d){var i=document.createElement('input');i.type='hidden';i.name='cf-turnstile-response';i.value='TEST-TOKEN';d.appendChild(i);var s=document.createElement('p');s.className='uitleg';s.textContent='Robotcontrole: teststub (lokaal, geen echte Turnstile)';d.appendChild(s);});window.turnstile={reset:function(){}};})();";

http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  const url = new URL(req.url, BASE);
  // --- testhulpjes (bestaan niet in de echte worker) ---
  if (url.pathname === '/turnstile-stub.js') { res.writeHead(200, { 'Content-Type': 'application/javascript' }); return res.end(STUB); }
  if (url.pathname === '/__test/log') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(WEBLOG)); }
  if (url.pathname === '/__test/data-schrijf') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(DATA_SCHRIJF)); }
  if (url.pathname === '/__test/kv') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify([...env.VRAGEN_KV._m].map(([k, e]) => ({ k, v: e.v, ttl: e.ttl })))); }
  if (url.pathname === '/nep-vraagbot' && req.method === 'POST') {
    const d = JSON.parse(body.toString());
    WEBLOG.push({ soort: 'webhook', velden: Object.keys(d), senderKeyOk: req.headers[TEST.header.toLowerCase()] === TEST.sender, headers: Object.keys(req.headers) });
    res.writeHead(202); res.end();
    if (!d.vraag.includes('[NIET-ANTWOORDEN]')) setTimeout(async () => {
      const r = await echteFetch(BASE + '/api/antwoord', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TEST.antwoord }, body: JSON.stringify({ id: d.id, antwoord: voorbeeldAntwoord(d.vraag) }) });
      WEBLOG.push({ soort: 'nep-vraagbot-antwoord', status: r.status });
    }, 3000);
    return;
  }
  // --- echte worker-logica ---
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (k !== 'x-test-ip') headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  headers.set('CF-Connecting-IP', req.headers['x-test-ip'] || req.socket.remoteAddress); // zoals Cloudflare dat zet
  const r = await worker.fetch(new Request(BASE + req.url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), env, { waitUntil() {} });
  let out = Buffer.from(await r.arrayBuffer());
  if (url.pathname === '/vraag' || url.pathname === '/vraag/') // testmodus: echte Turnstile-script vervangen door stub
    out = Buffer.from(out.toString().replace('https://challenges.cloudflare.com/turnstile/v0/api.js', '/turnstile-stub.js'));
  const h = Object.fromEntries(r.headers); delete h['content-length'];
  res.writeHead(r.status, h); res.end(out);
}).listen(PORT, '127.0.0.1', () => console.log('testserver luistert op', BASE));
