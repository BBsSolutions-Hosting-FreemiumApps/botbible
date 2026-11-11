// Zet de twee bronbestanden om naar JSON per boek in data/.
//   node scripts/build-data.mjs <map-met-bronbestanden>   (of env BRON_DIR)
// Verwacht in die map: studiebijbel-v9.txt (bijbeltekst) en studynotes-v9.txt (Bens aantekeningen).
// De bronbestanden worden alleen GELEZEN. Er wordt niets verzonnen: wat niet te koppelen is, komt in data/niet-gekoppeld.txt.
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const BRON = path.resolve(process.argv[2] || process.env.BRON_DIR || path.join(ROOT, '..', 'bron'));
const OUT = path.join(ROOT, 'data');
const lees = (f) => { const p = path.join(BRON, f); if (!fs.existsSync(p)) { console.error('Bronbestand ontbreekt: ' + f + ' (geef de map mee als argument of BRON_DIR)'); process.exit(1); } return fs.readFileSync(p, 'utf8').replace(/\r\n?/g, '\n'); };

// 66 boeken in canonieke volgorde, met de schrijfwijze van de bron.
const BOEKEN = ['Genesis','Exodus','Leviticus','Numeri','Deuteronomium','Jozua','Richteren','Ruth','1 Samu-el','2 Samu-el','1 Koningen','2 Koningen','1 Kronieken','2 Kronieken','Ezra','Nehemia','Esther','Job','Psalm','Spreuken','Prediker','Hooglied','Jesaja','Jeremia','Klaagliederen','Ezechi-el','Dani-el','Hosea','Jo-el','Amos','Obadja','Jona','Micha','Nahum','Habakuk','Sefanja','Haggaï','Zacharia','Maleachi','Mattheus','Markus','Lukas','Johannes','Handelingen','Romeinen','1 Korinthie-ers','2 Korinthie-ers','Galaten','Efezie-ers','Filippie-ers','Kolossers','1 Thessalonikers','2 Thessalonikers','1 Timotheus','2 Timotheus','Titus','Filémon','Hebree-en','Jakobus','1 Petrus','2 Petrus','1 Johannes','2 Johannes','3 Johannes','Judas','Openbaring'];
export const slug = (b) => b.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ALT = BOEKEN.map((b) => b.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|');
const KOP_RE = new RegExp('^\t*(' + ALT + ') (\\d+):(\\d+[a-z]?)(?=$|[ |\\t])(.*)$');
const DEEL_RE = new RegExp('^\\s*(' + ALT + ') (\\d+):(\\d+[a-z]?)\\s*(.*?)\\s*$');
const SECTIE_RE = /^(\(#\)|\(!\)|\(\?\)|\{\*\}|#)/;

const log = [];
const tekst = lees('studiebijbel-v9.txt').split('\n');
const verzen = new Map();              // "slug|h|v" -> [voorkomens]
const boekData = Object.fromEntries(BOEKEN.map((b) => [slug(b), { naam: b, slug: slug(b), h: {} }]));
let i = 0, kopBuf = [], aantalVoorkomens = 0, splitsFout = 0, inleiding = [];
while (i < tekst.length && !KOP_RE.test(tekst[i])) { inleiding.push(tekst[i]); i++; }
while (i < tekst.length) {
  const kopregel = tekst[i];
  const delen = kopregel.split('|').map((d) => DEEL_RE.exec(d)).filter(Boolean);
  i++;
  // lichaam: tot volgende verskop, sectieregel of 2+ lege regels
  const body = []; let leeg = 0;
  while (i < tekst.length && !KOP_RE.test(tekst[i])) {
    const l = tekst[i];
    if (SECTIE_RE.test(l.trim())) break;
    if (l.trim() === '') { leeg++; if (leeg >= 2) break; } else leeg = 0;
    body.push(l); i++;
  }
  // tussenkoppen tot de volgende verskop
  const koppen = [];
  while (i < tekst.length && !KOP_RE.test(tekst[i])) { if (tekst[i].trim()) koppen.push(tekst[i].trim()); i++; }
  const schoon = body.join('\n').replace(/^\n+|\s+$/g, '');
  // segmenten: regels die met "| " beginnen starten het volgende vers (bij gecombineerde koppen)
  const seg = [[]];
  for (const l of schoon.split('\n')) { if (/^\s*\|/.test(l)) seg.push([l.replace(/^(\s*)\|\s?/, '$1')]); else seg[seg.length - 1].push(l); }
  const segTxt = seg.map((s) => s.join('\n').replace(/^\n+|\s+$/g, ''));
  let toewijzing;
  if (segTxt.length === delen.length) toewijzing = segTxt;
  else { toewijzing = delen.map((_, k) => (k === 0 ? segTxt.join('\n| ') : null)); splitsFout++; log.push('VERSDELING ' + kopregel.trim() + ' — ' + delen.length + ' verzen in kop, ' + segTxt.length + ' tekstdelen; hele tekst bij eerste vers gezet'); }
  delen.forEach((d, k) => {
    const [, boek, h, v, extra] = d; const s = slug(boek);
    const vk = { v, t: toewijzing[k], x: extra || '' };
    if (toewijzing[k] === null) vk.zie = delen[0][1] + ' ' + delen[0][2] + ':' + delen[0][3];
    if (k === 0 && kopBuf.length) vk.kop = kopBuf;
    const key = s + '|' + h + '|' + v;
    if (!verzen.has(key)) verzen.set(key, []);
    vk.n = verzen.get(key).length + 1; // het hoeveelste voorkomen van dit vers in de bron
    verzen.get(key).push(vk);
    (boekData[s].h[h] = boekData[s].h[h] || []).push(vk);
    aantalVoorkomens++;
  });
  kopBuf = koppen;
}

// Aantekeningen
const notes = lees('studynotes-v9.txt').trim().split(/\n\s*\n(?=\[\d+\]\n)/);
let gekoppeld = 0, niet = 0;
for (const b of notes) {
  const ls = b.split('\n').filter((l) => l.trim());
  const blok = +(/^\[(\d+)\]$/.exec(ls[0].trim()) || [])[1];
  const ref = ls[ls.length - 1].trim();
  const body = ls.slice(1, -1).map((l) => l.replace(/^\t/, ''));
  const tm = /^\[([#!?])\]\s?/.exec(body[0] || '');
  const type = tm ? tm[1] : '';
  if (tm) body[0] = body[0].slice(tm[0].length);
  const rm = DEEL_RE.exec(ref);
  const key = rm ? slug(rm[1]) + '|' + rm[2] + '|' + rm[3] : null;
  if (!blok || !type || !key || !verzen.has(key)) { niet++; log.push('AANTEKENING [' + (blok || '?') + '] niet gekoppeld: verwijzing "' + ref + '"' + (!type ? ' (type ontbreekt)' : '') + (key && !verzen.has(key) ? ' (vers niet in bijbeltekst v9)' : '')); continue; }
  const doel = verzen.get(key)[0];
  (doel.a = doel.a || []).push({ blok, type, t: body.join('\n').trim() });
  gekoppeld++;
}

// Schrijven
fs.rmSync(path.join(OUT, 'b'), { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'b'), { recursive: true });
const vnum = (v) => parseInt(v, 10);
const index = [], zoek = [];
for (const b of BOEKEN) {
  const d = boekData[slug(b)];
  const hs = Object.keys(d.h).map(Number).sort((a, c) => a - c);
  if (!hs.length) { log.push('BOEK zonder verzen in bron: ' + b); continue; }
  const uit = { naam: d.naam, slug: d.slug, h: {} };
  for (const h of hs) {
    // canonieke volgorde binnen het hoofdstuk; voorkomens van hetzelfde vers blijven in bronvolgorde
    uit.h[h] = d.h[h].map((x, k) => [x, k]).sort((p, q) => vnum(p[0].v) - vnum(q[0].v) || (p[0].v < q[0].v ? -1 : p[0].v > q[0].v ? 1 : p[1] - q[1])).map((p) => p[0]);
    for (const x of uit.h[h]) if (x.t && x.n === 1) zoek.push([d.slug, h, x.v, x.t.replace(/\s*\n\s*/g, ' ')]);
  }
  index.push({ naam: d.naam, slug: d.slug, h: Object.fromEntries(hs.map((h) => [h, [...new Set(uit.h[h].map((x) => x.v))]])) });
  fs.writeFileSync(path.join(OUT, 'b', d.slug + '.json'), JSON.stringify(uit));
}
fs.writeFileSync(path.join(OUT, 'boeken.json'), JSON.stringify(index));
fs.writeFileSync(path.join(OUT, 'zoek.json'), JSON.stringify(zoek));
fs.writeFileSync(path.join(OUT, 'inleiding.json'), JSON.stringify(inleiding.join('\n').trim()));
const stats = { versvoorkomens: aantalVoorkomens, unieke_verzen: verzen.size, boeken: index.length, aantekeningen_totaal: notes.length, aantekeningen_gekoppeld: gekoppeld, aantekeningen_niet_gekoppeld: niet, versdelingen_niet_gesplitst: splitsFout };
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 1));
fs.writeFileSync(path.join(OUT, 'niet-gekoppeld.txt'), '# Gegenereerd door scripts/build-data.mjs – niets hiervan is aangevuld of verzonnen\n' + log.join('\n') + '\n');
console.log(stats);
