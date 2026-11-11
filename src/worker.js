// Elohim YHWH Studiebijbel 2026 – Worker "studiebot" (site + vraagpagina + API).
// Alle HTML/CSS/JS zit ingebouwd (src/assets.js, gemaakt door scripts/build-assets.mjs).
// Bijbeldata komt ALLEEN-LEZEN uit KV-binding DATA (sleutels v9/...). Deze code schrijft nooit naar DATA.
// Bindings / env (zie docs/deploy.md):
//   DATA          KV  namespace studiebot-data met de v9-data (binding DATA, alleen lezen)
//   VRAGEN_KV     KV  vragen/antwoorden met TTL 3600 + rate-limit-tellers
//   vars:    VRAAGBOT_WEBHOOK_URL, SENDER_KEY_HEADER, TURNSTILE_SITEKEY
//   secrets: TURNSTILE_SECRET, VRAAGBOT_SENDER_KEY, ANTWOORD_SLEUTEL, RL_ZOUT
import { ASSETS } from './assets.js';

const DATA_PREFIX = 'v9/';
const DATA_RE = /^\/data\/(boeken\.json|zoek\.json|b\/[a-z0-9-]{2,40}\.json)$/;
const SITE_RE = /^\/[a-z0-9-]{2,40}(\/\d{1,3})?\/?$/;   // /genesis, /genesis/6 -> index.html
const TOEGESTAAN = 'https://studiebot.bbss.pro'; // doeldomein; API is same-origin, dus geen CORS-headers nodig
const TTL = 3600;                 // seconden dat vraag/antwoord in KV blijft
const MAX_VRAAG = 500;            // tekens
const MAX_ANTWOORD = 4000;        // tekens
const MAX_BODY = 20000;           // bytes per request-body
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// Rate limits per endpoint: [max, venster in s, opslag]
const LIMITS = {
  'vraag':        [5, 600, 'kv'],     // POST /api/vraag: 5 vragen per 10 min per (gehasht) IP
  'antwoord-get': [300, 600, 'mem'],  // GET /api/antwoord: polling elke 3 s, max 10 min (~200 per vraag) + marge; per isolate in geheugen
  'antwoord-post':[60, 60, 'mem'],    // POST /api/antwoord: alleen vraagbot, extra rem
};
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' };
const CSP_SITE = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const CSP = "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { ...SEC, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
}
async function sha256(str) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)));
}
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

// Constant-time vergelijking: beide kanten eerst hashen (gelijke lengte), dan XOR over alle bytes.
async function gelijkeSleutel(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !b) return false;
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// Rate limit. IP wordt NIET opgeslagen of doorgestuurd: alleen een SHA-256 van (IP|endpoint|tijdvenster|zout),
// ingekort tot 16 bytes, als teller-sleutel die vanzelf verloopt na het venster.
const MEM = new Map();
async function rateLimited(env, endpoint, request) {
  const [max, win, store] = LIMITS[endpoint];
  const ip = request.headers.get('CF-Connecting-IP') || 'onbekend';
  const venster = Math.floor(Date.now() / 1000 / win);
  const key = 'rl:' + endpoint + ':' + hex((await sha256(ip + '|' + endpoint + '|' + venster + '|' + (env.RL_ZOUT || ''))).slice(0, 16));
  if (store === 'kv' && env.VRAGEN_KV) {
    const n = parseInt((await env.VRAGEN_KV.get(key)) || '0', 10);
    if (n >= max) return true;
    await env.VRAGEN_KV.put(key, String(n + 1), { expirationTtl: Math.max(60, win) });
    return false;
  }
  const now = Date.now();
  if (MEM.size > 5000) for (const [k, v] of MEM) if (v.tot < now) MEM.delete(k);
  const e = MEM.get(key);
  if (!e || e.tot < now) { MEM.set(key, { n: 1, tot: now + win * 1000 }); return false; }
  if (e.n >= max) return true;
  e.n++; return false;
}

async function leesJSON(request) {
  const cl = parseInt(request.headers.get('Content-Length') || '0', 10);
  if (cl > MAX_BODY) return { fout: 413 };
  if (!/^application\/json/i.test(request.headers.get('Content-Type') || '')) return { fout: 415 };
  const t = await request.text();
  if (t.length > MAX_BODY) return { fout: 413 };
  try { const d = JSON.parse(t); return d && typeof d === 'object' ? { d } : { fout: 400 }; } catch { return { fout: 400 }; }
}
const schoon = (s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

async function turnstileOk(env, token) {
  if (!env.TURNSTILE_SECRET || typeof token !== 'string' || !token || token.length > 2048) return false;
  const fd = new FormData();
  fd.append('secret', env.TURNSTILE_SECRET);
  fd.append('response', token);   // bewust GEEN remoteip meesturen
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd });
    const d = await r.json();
    return d.success === true;
  } catch { return false; }
}

async function postVraag(request, env) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin && origin !== TOEGESTAAN) return json({ fout: 'Niet toegestaan.' }, 403);
  if (await rateLimited(env, 'vraag', request)) return json({ fout: 'Te veel vragen. Wacht even en probeer het opnieuw.' }, 429, { 'Retry-After': '600' });
  const { d, fout } = await leesJSON(request);
  if (fout) return json({ fout: 'Ongeldig verzoek.' }, fout);
  const vraag = typeof d.vraag === 'string' ? schoon(d.vraag).trim() : '';
  if (vraag.length < 1 || vraag.length > MAX_VRAAG) return json({ fout: 'Uw vraag moet 1 tot ' + MAX_VRAAG + ' tekens zijn.' }, 400);
  if (!(await turnstileOk(env, d.token))) return json({ fout: 'De robotcontrole is mislukt. Probeer het opnieuw.' }, 403);
  if (!env.VRAAGBOT_WEBHOOK_URL || !env.VRAAGBOT_SENDER_KEY || !env.SENDER_KEY_HEADER) return json({ fout: 'De vraagdienst is nog niet ingesteld.' }, 503);
  const id = crypto.randomUUID();
  await env.VRAGEN_KV.put('v:' + id, JSON.stringify({ status: 'wacht' }), { expirationTtl: TTL });
  // Alleen id + vraag naar de vraagbot. Geen IP, user-agent, naam of andere bezoekersdata.
  let ok = false;
  try {
    const r = await fetch(env.VRAAGBOT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [env.SENDER_KEY_HEADER]: env.VRAAGBOT_SENDER_KEY },
      body: JSON.stringify({ id, vraag }),
      signal: AbortSignal.timeout(10000),
    });
    ok = r.ok;
  } catch { ok = false; }
  if (!ok) {
    await env.VRAGEN_KV.put('v:' + id, JSON.stringify({ status: 'fout' }), { expirationTtl: TTL });
    return json({ fout: 'Uw vraag kon nu niet worden doorgegeven. Probeer het later nog eens.' }, 502);
  }
  return json({ id });
}

async function postAntwoord(request, env) {
  if (await rateLimited(env, 'antwoord-post', request)) return json({ fout: 'te veel verzoeken' }, 429);
  const auth = request.headers.get('Authorization') || '';
  const m = /^Bearer (.+)$/.exec(auth);
  if (!m || !(await gelijkeSleutel(m[1], env.ANTWOORD_SLEUTEL))) return json({ fout: 'niet geautoriseerd' }, 401, { 'WWW-Authenticate': 'Bearer' });
  const { d, fout } = await leesJSON(request);
  if (fout) return json({ fout: 'ongeldig verzoek' }, fout);
  if (typeof d.id !== 'string' || !UUID_RE.test(d.id)) return json({ fout: 'onbekend id' }, 404);
  if (typeof d.antwoord !== 'string') return json({ fout: 'antwoord ontbreekt' }, 400);
  const antwoord = schoon(d.antwoord).trim();
  if (!antwoord) return json({ fout: 'antwoord is leeg' }, 400);
  if (antwoord.length > MAX_ANTWOORD) return json({ fout: 'antwoord te lang (max ' + MAX_ANTWOORD + ' tekens)' }, 413);
  if (!(await env.VRAGEN_KV.get('v:' + d.id))) return json({ fout: 'onbekend id' }, 404);
  await env.VRAGEN_KV.put('v:' + d.id, JSON.stringify({ status: 'klaar', antwoord }), { expirationTtl: TTL });
  return json({ ok: true });
}

async function getAntwoord(request, env, url) {
  if (await rateLimited(env, 'antwoord-get', request)) return json({ fout: 'te veel verzoeken' }, 429, { 'Retry-After': '10' });
  const id = url.searchParams.get('id') || '';
  if (!UUID_RE.test(id)) return json({ fout: 'onbekend id' }, 404);
  const raw = await env.VRAGEN_KV.get('v:' + id);
  if (!raw) return json({ fout: 'onbekend id' }, 404);
  const v = JSON.parse(raw);
  return json(v.status === 'klaar' ? { status: 'klaar', antwoord: v.antwoord } : { status: v.status });
}

async function uitKV(request, env, ctx, sleutel) {
  const url = new URL(request.url);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const ck = new Request(url.origin + url.pathname, { method: 'GET' });
  let res = cache ? await cache.match(ck) : undefined;
  if (!res) {
    const data = await env.DATA.get(DATA_PREFIX + sleutel, { type: 'arrayBuffer', cacheTtl: 3600 });
    if (!data) return new Response('Niet gevonden', { status: 404, headers: { ...SEC, 'Content-Type': 'text/plain; charset=utf-8' } });
    res = new Response(data, { headers: { ...SEC, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
    if (cache) ctx.waitUntil(cache.put(ck, res.clone()));
  }
  return request.method === 'HEAD' ? new Response(null, res) : res;
}

function asset(pad, env, method) {
  const [body0, type] = ASSETS[pad];
  let body = body0;
  const h = { ...SEC, 'Content-Type': type, 'Cache-Control': pad.endsWith('.html') ? 'no-cache' : 'public, max-age=300' };
  if (pad === '/vraag.html') {
    // Turnstile-sitekey wordt bij het serveren ingevuld uit de var TURNSTILE_SITEKEY (geen rebuild nodig).
    if (env.TURNSTILE_SITEKEY) body = body.replace('data-sitekey="[TURNSTILE-SITEKEY]"', 'data-sitekey="' + String(env.TURNSTILE_SITEKEY).replace(/[^A-Za-z0-9_-]/g, '') + '"');
    h['Content-Security-Policy'] = CSP;
  } else if (pad === '/index.html') h['Content-Security-Policy'] = CSP_SITE;
  return new Response(method === 'HEAD' ? null : body, { headers: h });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    const m = request.method;
    if (p === '/api/vraag') return m === 'POST' ? postVraag(request, env) : json({ fout: 'methode niet toegestaan' }, 405, { Allow: 'POST' });
    if (p === '/api/antwoord') {
      if (m === 'POST') return postAntwoord(request, env);
      if (m === 'GET') return getAntwoord(request, env, url);
      return json({ fout: 'methode niet toegestaan' }, 405, { Allow: 'GET, POST' });
    }
    if (p.startsWith('/api/')) return json({ fout: 'niet gevonden' }, 404);
    if (m !== 'GET' && m !== 'HEAD') return new Response('Methode niet toegestaan', { status: 405, headers: { ...SEC, Allow: 'GET, HEAD' } });
    if (p === '/favicon.ico') return new Response(null, { status: 204, headers: SEC });
    const dm = DATA_RE.exec(p);
    if (dm) return uitKV(request, env, ctx, dm[1]);
    if (p === '/vraag' || p === '/vraag/') return asset('/vraag.html', env, m);
    if (p === '/vraag.html') return Response.redirect(url.origin + '/vraag', 301);
    if (p === '/' || p === '/index.html') return asset('/index.html', env, m);
    if (ASSETS[p] && !p.endsWith('.html')) return asset(p, env, m);
    if (SITE_RE.test(p)) return asset('/index.html', env, m);
    return new Response('Niet gevonden', { status: 404, headers: { ...SEC, 'Content-Type': 'text/plain; charset=utf-8' } });
  },
};
