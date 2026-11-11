// GEBUNDELD door scripts/bundle.mjs – niet met de hand wijzigen. main_module: worker.js
// GEGENEREERD door scripts/build-assets.mjs – niet met de hand wijzigen
const ASSETS = {"/app.js":["/* Elohim YHWH Studiebijbel 2026 – site v3. Alles wordt als platte tekst getoond (textContent).\n   Bijbeltekst en Bens aantekeningen blijven altijd gescheiden. Geen trackers, geen externe bronnen. */\n(function () {\n  'use strict';\n  var $ = function (id) { return document.getElementById(id); };\n  var MAX_TREFFERS = 100;\n  var TYPE_UITLEG = { '#': 'aantekeningtype #', '!': 'aantekeningtype !', '?': 'aantekeningtype ?' };\n  var BOEKEN = [], BY_SLUG = {}, BOEKCACHE = {}, ZOEK = null;\n\n  function fold(s) { return String(s).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase(); }\n  function sleutel(s) { return fold(s).replace(/[^a-z0-9]/g, ''); }\n  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }\n  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' gaf HTTP ' + r.status); return r.json(); }); }\n  function status(t) { $('status').textContent = t || ''; }\n  function boekData(slug) { return BOEKCACHE[slug] || (BOEKCACHE[slug] = getJSON('/data/b/' + slug + '.json')); }\n  function versUrl(slug, h, v) { return '/' + slug + '/' + h + (v ? '#' + v : ''); }\n\n  function zoekBoek(naam) {\n    var k = sleutel(naam); if (k.length < 2) return null;\n    var i;\n    for (i = 0; i < BOEKEN.length; i++) if (sleutel(BOEKEN[i].naam) === k || sleutel(BOEKEN[i].slug) === k) return BOEKEN[i];\n    if (k === 'psalmen') return BY_SLUG.psalm || null;\n    for (i = 0; i < BOEKEN.length; i++) if (sleutel(BOEKEN[i].naam).indexOf(k) === 0) return BOEKEN[i];\n    return null;\n  }\n  function versBestaat(b, h, v) { var l = b && b.h[h]; return !!(l && l.indexOf(String(v)) >= 0); }\n  // \"Genesis 6:7\", \"gen 6\", \"1 Kronieken 1:1\"\n  function leesVerwijzing(s) {\n    var m = /^\\s*((?:[1-4]\\s*)?[^\\d:]+?)\\s*(\\d+)(?:\\s*[:.,]\\s*(\\d+[a-z]?))?\\s*$/i.exec(s);\n    if (!m) return null;\n    var b = zoekBoek(m[1]); if (!b || !b.h[m[2]]) return null;\n    return { b: b, h: m[2], v: m[3] || '' };\n  }\n\n  // Tekst met {Boek h:v}-verwijzingen: bestaande verzen worden links, de rest blijft gewone tekst.\n  var REF_RE = /\\{([^{}]+)\\}/g;\n  var REF_INHOUD = /^\\s*((?:[1-4] )?[A-Za-zÀ-ÿ'’\\- ]+?) (\\d+):(\\d+[a-z]?)(?:\\s*-\\s*[\\d:]+[a-z]?)?\\s*$/;\n  function vulTekst(doel, tekst) {\n    var pos = 0, m; REF_RE.lastIndex = 0;\n    while ((m = REF_RE.exec(tekst))) {\n      var r = REF_INHOUD.exec(m[1]); var b = r && zoekBoek(r[1]);\n      if (b && sleutel(b.naam) !== sleutel(r[1])) b = null; // alleen exacte boeknaam, geen gok\n      if (b && versBestaat(b, r[2], r[3])) {\n        doel.appendChild(document.createTextNode(tekst.slice(pos, m.index) + '{'));\n        var a = el('a', 'verw', m[1]); a.href = versUrl(b.slug, r[2], r[3]); doel.appendChild(a);\n        doel.appendChild(document.createTextNode('}'));\n        pos = m.index + m[0].length;\n      }\n    }\n    doel.appendChild(document.createTextNode(tekst.slice(pos)));\n    return doel;\n  }\n\n  function vulKiezer(slug, h) {\n    var bk = $('boekKeuze'), hk = $('hstKeuze');\n    if (bk.options.length === 1) BOEKEN.forEach(function (b) { var o = el('option', null, b.naam); o.value = b.slug; bk.appendChild(o); });\n    bk.value = slug || '';\n    hk.textContent = ''; hk.appendChild(el('option', null, '–')).value = '';\n    if (slug && BY_SLUG[slug]) { Object.keys(BY_SLUG[slug].h).forEach(function (n) { var o = el('option', null, n); o.value = n; hk.appendChild(o); }); hk.disabled = false; hk.value = h || ''; }\n    else hk.disabled = true;\n  }\n\n  function toonHome() {\n    var p = $('pagina'); p.textContent = '';\n    p.appendChild(el('h2', null, 'Boeken'));\n    var ul = el('ul', 'boekenlijst');\n    BOEKEN.forEach(function (b) { var li = el('li'); var a = el('a', null, b.naam); a.href = '/' + b.slug; li.appendChild(a); ul.appendChild(li); });\n    p.appendChild(ul); document.title = 'Elohim YHWH Studiebijbel 2026';\n  }\n  function toonBoek(b) {\n    var p = $('pagina'); p.textContent = '';\n    p.appendChild(el('h2', null, b.naam + ' – hoofdstukken'));\n    var ul = el('ul', 'hstlijst');\n    Object.keys(b.h).forEach(function (h) { var li = el('li'); var a = el('a', null, h); a.href = versUrl(b.slug, h); a.setAttribute('aria-label', b.naam + ' ' + h); li.appendChild(a); ul.appendChild(li); });\n    p.appendChild(ul); document.title = b.naam + ' – Elohim YHWH Studiebijbel 2026';\n  }\n  function hstNav(b, h) {\n    var hs = Object.keys(b.h), i = hs.indexOf(String(h)), nav = el('nav', 'hstnav'); nav.setAttribute('aria-label', 'Vorig en volgend hoofdstuk');\n    var vorig = el('span'), volg = el('span');\n    if (i > 0) { var a = el('a', null, '◀ ' + b.naam + ' ' + hs[i - 1]); a.href = versUrl(b.slug, hs[i - 1]); vorig.appendChild(a); }\n    if (i < hs.length - 1) { var c = el('a', null, b.naam + ' ' + hs[i + 1] + ' ▶'); c.href = versUrl(b.slug, hs[i + 1]); volg.appendChild(c); }\n    nav.appendChild(vorig); nav.appendChild(volg); return nav;\n  }\n  function aantekeningEl(b, h, v, a) {\n    var d = el('details', 'aantekening');\n    var s = el('summary');\n    var ic = el('span', 'type-icoon', a.type); ic.setAttribute('aria-hidden', 'true'); ic.title = TYPE_UITLEG[a.type] || '';\n    s.appendChild(ic);\n    s.appendChild(document.createTextNode('Aantekening van Ben (blok [' + a.blok + '])'));\n    s.appendChild(el('span', 'sr', ', ' + (TYPE_UITLEG[a.type] || '') + ', bij ' + b.naam + ' ' + h + ':' + v + ' – geen bijbeltekst'));\n    d.appendChild(s);\n    d.appendChild(vulTekst(el('p'), a.t));\n    return d;\n  }\n  function toonHoofdstuk(b, h, data) {\n    var p = $('pagina'); p.textContent = '';\n    p.appendChild(el('h2', null, b.naam + ' ' + h));\n    p.appendChild(hstNav(b, h));\n    var gezien = {}, breed = window.matchMedia('(min-width: 900px)').matches;\n    (data.h[h] || []).forEach(function (x) {\n      (x.kop || []).forEach(function (k) { p.appendChild(el('div', 'kop', k)); });\n      var art = el('article', 'vers' + (x.a ? ' met-aantekening' : ''));\n      art.id = gezien[x.v] ? 'v' + x.v + '-' + x.n : 'v' + x.v; gezien[x.v] = 1;\n      art.setAttribute('aria-label', b.naam + ' ' + h + ':' + x.v);\n      var vt = el('div', 'vers-tekst');\n      var nr = el('a', 'vnr', x.v); nr.href = '#' + x.v; nr.title = b.naam + ' ' + h + ':' + x.v; vt.appendChild(nr);\n      var kol = el('div');\n      if (x.x) kol.appendChild(vulTekst(el('span', 'extra'), x.x));\n      if (x.t) kol.appendChild(vulTekst(el('p', 'tekst'), x.t));\n      else if (x.zie) kol.appendChild(el('p', 'zie', '(De tekst van dit vers staat in de bron samen met ' + x.zie + '.)'));\n      vt.appendChild(kol); art.appendChild(vt);\n      if (x.a) {\n        var as = el('aside', 'notes'); as.setAttribute('aria-label', 'Aantekeningen van Ben bij ' + b.naam + ' ' + h + ':' + x.v);\n        x.a.forEach(function (a) { var d = aantekeningEl(b, h, x.v, a); if (breed) d.open = true; as.appendChild(d); });\n        art.appendChild(as);\n      }\n      p.appendChild(art);\n    });\n    p.appendChild(hstNav(b, h));\n    document.title = b.naam + ' ' + h + ' – Elohim YHWH Studiebijbel 2026';\n    springNaarHash();\n  }\n  function springNaarHash() {\n    var v = decodeURIComponent(location.hash.replace(/^#/, ''));\n    if (!v) return;\n    var t = document.getElementById('v' + v);\n    if (t) { t.scrollIntoView({ block: 'start' }); t.classList.add('doel'); setTimeout(function () { t.classList.remove('doel'); }, 2500); var n = t.querySelector('.vnr'); if (n) n.focus({ preventScroll: true }); }\n  }\n  window.addEventListener('hashchange', springNaarHash);\n\n  function route() {\n    var parts = location.pathname.replace(/^\\/+|\\/+$/g, '').split('/').filter(Boolean);\n    var b = parts[0] ? BY_SLUG[parts[0]] : null, h = parts[1];\n    if (!parts.length) { vulKiezer(); toonHome(); status(''); return; }\n    if (!b || (h && !b.h[h])) { vulKiezer(); status('Deze pagina bestaat niet. Kies hieronder een boek.'); toonHome(); return; }\n    vulKiezer(b.slug, h);\n    if (!h) { toonBoek(b); status(''); return; }\n    status('Hoofdstuk wordt geladen…');\n    boekData(b.slug).then(function (d) { status(''); toonHoofdstuk(b, h, d); })\n      .catch(function (e) { status('Het hoofdstuk kon niet worden geladen (' + e.message + '). Herlaad de pagina.'); });\n  }\n\n  // Zoeken\n  function zoekWoord(q) {\n    var box = $('zoekResultaten'); box.hidden = false; box.textContent = '';\n    box.appendChild(el('p', null, 'Bezig met zoeken…'));\n    (ZOEK || (ZOEK = getJSON('/data/zoek.json'))).then(function (z) {\n      var fq = fold(q).trim(), hits = [], totaal = 0;\n      for (var i = 0; i < z.length; i++) { var t = fold(z[i][3]), j = t.indexOf(fq); if (j >= 0) { totaal++; if (hits.length < MAX_TREFFERS) hits.push([z[i], j]); } }\n      box.textContent = '';\n      var kop = el('h2', null, totaal + ' ' + (totaal === 1 ? 'treffer' : 'treffers') + ' voor “' + q + '”' + (totaal > MAX_TREFFERS ? ' (de eerste ' + MAX_TREFFERS + ' getoond)' : ''));\n      kop.id = 'treffersKop'; kop.tabIndex = -1; box.appendChild(kop);\n      if (!totaal) { box.appendChild(el('p', null, 'Geen verzen gevonden. Probeer een ander woord of een verwijzing zoals Genesis 6:7.')); kop.focus(); return; }\n      var ol = el('ol');\n      hits.forEach(function (hj) {\n        var r = hj[0], j = hj[1], b = BY_SLUG[r[0]], li = el('li');\n        var a = el('a', 'ref', b.naam + ' ' + r[1] + ':' + r[2]); a.href = versUrl(r[0], r[1], r[2]); li.appendChild(a);\n        var s = Math.max(0, j - 60), e = Math.min(r[3].length, j + fq.length + 60), sn = el('div');\n        sn.appendChild(document.createTextNode((s > 0 ? '…' : '') + r[3].slice(s, j)));\n        sn.appendChild(el('mark', null, r[3].slice(j, j + fq.length)));\n        sn.appendChild(document.createTextNode(r[3].slice(j + fq.length, e) + (e < r[3].length ? '…' : '')));\n        li.appendChild(sn); ol.appendChild(li);\n      });\n      box.appendChild(ol); kop.focus();\n    }).catch(function (e) { box.textContent = ''; box.appendChild(el('p', null, 'Zoeken lukt nu niet (' + e.message + ').')); });\n  }\n  $('zoekForm').addEventListener('submit', function (e) {\n    e.preventDefault();\n    var q = $('zoekVeld').value.trim(); if (!q) return;\n    var r = leesVerwijzing(q);\n    if (r) { location.href = versUrl(r.b.slug, r.h, r.v); return; }\n    if (q.length < 2) { status('Typ minstens 2 tekens.'); return; }\n    zoekWoord(q);\n  });\n  $('boekKeuze').addEventListener('change', function () { if (this.value) location.href = '/' + this.value; });\n  $('hstKeuze').addEventListener('change', function () { if (this.value) location.href = versUrl($('boekKeuze').value, this.value); });\n\n  getJSON('/data/boeken.json').then(function (lijst) {\n    BOEKEN = lijst; lijst.forEach(function (b) { BY_SLUG[b.slug] = b; });\n    window.SB = { leesVerwijzing: leesVerwijzing }; // voor tests\n    route();\n  }).catch(function (e) { status('De studiebijbel kon niet worden geladen (' + e.message + '). Herlaad de pagina.'); });\n})();\n","application/javascript; charset=utf-8"],"/index.html":["<!DOCTYPE html>\n<html lang=\"nl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"referrer\" content=\"no-referrer\">\n<title>Elohim YHWH Studiebijbel 2026</title>\n<link rel=\"stylesheet\" href=\"/style.css\">\n</head>\n<body>\n<a class=\"skip\" href=\"#inhoud\">Naar de inhoud</a>\n<header id=\"top\">\n  <div class=\"balk\">\n    <h1><a href=\"/\">Elohim YHWH Studiebijbel 2026</a></h1>\n    <a class=\"vraagknop\" href=\"/vraag\">Stel een vraag over de tekst</a>\n  </div>\n  <form id=\"zoekForm\" role=\"search\" autocomplete=\"off\">\n    <label for=\"zoekVeld\">Zoek op vers of woord</label>\n    <div class=\"zoekrij\">\n      <input id=\"zoekVeld\" type=\"search\" placeholder=\"bijv. Genesis 6:7 of genade\" aria-describedby=\"zoekHulp\">\n      <button type=\"submit\">Zoek</button>\n    </div>\n    <span id=\"zoekHulp\" class=\"uitleg\">Typt u een verwijzing (Genesis 6:7), dan springt de site naar dat vers. Een woord geeft een lijst met treffers.</span>\n  </form>\n  <nav id=\"kiezer\" aria-label=\"Boek en hoofdstuk kiezen\">\n    <label for=\"boekKeuze\">Boek</label>\n    <select id=\"boekKeuze\"><option value=\"\">Kies een boek…</option></select>\n    <label for=\"hstKeuze\">Hoofdstuk</label>\n    <select id=\"hstKeuze\" disabled><option value=\"\">–</option></select>\n  </nav>\n</header>\n<main id=\"inhoud\" tabindex=\"-1\">\n  <p id=\"status\" role=\"status\" aria-live=\"polite\">De studiebijbel wordt geladen…</p>\n  <section id=\"zoekResultaten\" aria-live=\"polite\" hidden></section>\n  <div id=\"pagina\"></div>\n</main>\n<footer id=\"voet\">\n  <p>Bijbeltekst: Elohim YHWH Studie-Bijbel 2026, © Jan Smit. Aantekeningen van Ben staan altijd apart en zijn geen bijbeltekst.</p>\n</footer>\n<script src=\"/app.js\"></script>\n</body>\n</html>\n","text/html; charset=utf-8"],"/style.css":["/* Elohim YHWH Studiebijbel 2026 – site v3. Basis: website/style.css (kleuren #1f2a44, #f7f6f2, aantekeningen #b9a36a/#fbf8ec) */\n*{box-sizing:border-box}\nhtml,body{margin:0}\nbody{font-family:Georgia,\"Times New Roman\",Times,serif;background:#f7f6f2;color:#000;line-height:1.45;font-size:17px}\n.skip{position:absolute;left:-9999px;top:0;background:#fff;color:#1f2a44;padding:8px 12px;z-index:9}\n.skip:focus{left:8px;top:8px}\n:focus-visible{outline:3px solid #c25e00;outline-offset:2px}\na{color:#1f2a44}\n#top{background:#1f2a44;color:#fff;padding:10px 14px}\n#top a{color:#fff}\n.balk{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;justify-content:space-between}\n#top h1{font-size:19px;margin:0}\n#top h1 a{text-decoration:none}\n.vraagknop{display:inline-block;background:#fff;color:#1f2a44!important;text-decoration:none;padding:8px 12px;border-radius:6px;font-weight:bold;font-size:15px}\n.vraagknop:hover{background:#fff6d8}\n#zoekForm{margin-top:10px}\n#zoekForm label,#kiezer label{font-size:14px;font-weight:bold}\n.zoekrij{display:flex;gap:6px;margin:3px 0}\n#zoekVeld{flex:1;min-width:0;font:inherit;font-size:16px;padding:7px 8px;border:2px solid #6b6b6b;border-radius:4px}\nbutton,select{font:inherit;font-size:16px}\n#zoekForm button{padding:7px 14px;border:2px solid #fff;background:#2c3b60;color:#fff;border-radius:4px;cursor:pointer}\n#top .uitleg{color:#e8e8f0;font-size:13px;display:block}\n#kiezer{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin-top:10px}\n#kiezer select{padding:5px;border-radius:4px;border:1px solid #6b6b6b;max-width:100%}\n#inhoud{max-width:1180px;margin:0 auto;padding:12px 14px 50px}\n#inhoud:focus{outline:none}\n#status{font-style:italic;color:#333;margin:4px 0}\n#status:empty{display:none}\n.uitleg{font-size:14px;color:#4a4a4a}\nh2{color:#1f2a44;font-size:22px;margin:10px 0}\n.boekenlijst{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;padding:0;list-style:none}\n.boekenlijst a,.hstlijst a{display:block;padding:7px 8px;border:1px solid #d0ccbf;background:#fff;border-radius:4px;text-decoration:none;color:#1f2a44}\n.boekenlijst a:hover,.hstlijst a:hover{background:#fff6d8}\n.hstlijst{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:5px;padding:0;list-style:none}\n.hstlijst a{text-align:center}\n.hstnav{display:flex;justify-content:space-between;gap:8px;margin:8px 0;font-size:15px}\n/* verzen */\n.kop{font-family:Georgia,serif;color:#1f2a44;font-weight:bold;margin:18px 0 6px;white-space:pre-wrap}\n.vers{display:grid;grid-template-columns:1fr;gap:4px;padding:8px 0;border-bottom:1px solid #e3e0d6;scroll-margin-top:12px}\n.vers.doel{background:#fff3a0;transition:background 2s}\n.vers-tekst{display:flex;gap:10px}\n.vnr{font-weight:bold;min-width:2.2em;color:#1f2a44;text-decoration:none;font-size:15px;padding-top:2px}\n.vnr:hover{text-decoration:underline}\n.tekst{white-space:pre-wrap;word-wrap:break-word;font-family:\"Times New Roman\",Times,\"Liberation Serif\",serif;font-size:18px;tab-size:4;margin:0}\n.extra{display:block;font-size:13px;color:#4a4a4a;font-family:Arial,Helvetica,sans-serif;margin-bottom:2px}\n.zie{font-style:italic;color:#4a4a4a}\n.notes{min-width:0}\n.aantekening{border-left:6px solid #b9a36a;background:#fbf8ec;margin:4px 0;border-radius:0 4px 4px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px}\n.aantekening summary{cursor:pointer;padding:6px 8px;font-weight:bold;color:#5c4a12;font-size:13px;list-style-position:inside}\n.aantekening p{margin:0;padding:0 10px 8px;white-space:pre-wrap;word-wrap:break-word}\n.type-icoon{display:inline-block;min-width:1.5em;text-align:center;border:1px solid #8a7330;border-radius:3px;margin-right:4px;font-family:monospace;color:#5c4a12;background:#fff}\n.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}\n/* zoeken */\n#zoekResultaten{background:#fff;border:1px solid #d0ccbf;border-radius:6px;padding:8px 12px;margin:8px 0 14px}\n#zoekResultaten ol{padding-left:1.4em;margin:6px 0}\n#zoekResultaten li{margin:6px 0}\n.ref{font-weight:bold}\nmark{background:#ffe14d;color:inherit}\n#voet{max-width:1180px;margin:0 auto;padding:10px 14px 30px;font-size:14px;color:#4a4a4a}\n@media (min-width:900px){\n  #top{padding:12px 24px}\n  #inhoud{padding:16px 24px 60px}\n  .vers{grid-template-columns:minmax(0,1fr) 360px;gap:18px}\n  .vers:not(.met-aantekening){grid-template-columns:minmax(0,1fr) 360px}\n}\n","text/css; charset=utf-8"],"/vraag.css":["/* Vraagpagina – sluit aan op website/style.css (kleuren #1f2a44, #f7f6f2, aantekeningen #b9a36a/#fbf8ec) */\n*{box-sizing:border-box}\nhtml,body{margin:0}\nbody{font-family:Georgia,\"Times New Roman\",Times,serif;background:#f7f6f2;color:#000;line-height:1.5;font-size:17px}\n.skip{position:absolute;left:-9999px;top:0;background:#fff;color:#1f2a44;padding:8px 12px;z-index:9}\n.skip:focus{left:8px;top:8px}\n#top{padding:10px 14px;background:#1f2a44;color:#fff}\n#top h1{font-size:19px;margin:0;font-weight:bold}\n#top a{color:#fff;text-decoration:none}\n#top a:hover{text-decoration:underline}\n#inhoud{max-width:760px;margin:0 auto;padding:14px 14px 60px}\nh2{font-size:21px;margin:10px 0 8px;color:#1f2a44}\n.eerlijk{font-size:15px;background:#eef4ff;border:1px solid #b9cdf3;padding:8px 10px;margin:0 0 14px;border-radius:4px}\nlabel{display:block;font-weight:bold;margin-bottom:4px}\ntextarea{width:100%;font:inherit;font-size:17px;padding:8px;border:2px solid #6b6b6b;border-radius:4px;background:#fff;color:#000;resize:vertical}\n.regel{display:flex;justify-content:space-between;gap:8px;margin:4px 0 10px}\n.uitleg{font-size:14px;color:#4a4a4a}\n#teller.bijna{color:#8a1c00;font-weight:bold}\n.cf-turnstile{min-height:0;margin:6px 0 12px}\n.grote-knop{display:inline-block;width:100%;padding:12px 18px;background:#1f2a44;color:#fff;border:0;border-radius:6px;font:inherit;font-size:17px;cursor:pointer}\n.grote-knop:hover{background:#2c3b60}\n.grote-knop[disabled]{background:#5c6478;cursor:wait}\n:focus-visible{outline:3px solid #c25e00;outline-offset:2px}\ntextarea:focus-visible{outline:3px solid #c25e00;outline-offset:1px;border-color:#1f2a44}\n#uitvoer{margin-top:22px;background:#fff;border:1px solid #d0ccbf;border-radius:6px;padding:10px 14px}\n#uitvoerKop{margin-top:4px}\n#status{font-style:italic;color:#333;margin:4px 0 8px}\n#status.fout{font-style:normal;color:#8a1c00;font-weight:bold}\n#antwoord p{white-space:pre-wrap;word-wrap:break-word;margin:0 0 10px}\n.aantekening{border-left:6px solid #b9a36a;background:#fbf8ec;padding:8px 10px;margin:12px 0;border-radius:0 4px 4px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px}\n.aantekening .lbl{display:block;font-weight:bold;color:#5c4a12;font-size:13px;text-transform:uppercase;letter-spacing:.04em;margin-bottom:2px}\n.aantekening p{white-space:pre-wrap;margin:0}\n@media (min-width:700px){\n  #inhoud{padding:24px 24px 60px}\n  .grote-knop{width:auto}\n  h2{font-size:23px}\n}\n","text/css; charset=utf-8"],"/vraag.html":["<!DOCTYPE html>\n<html lang=\"nl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"referrer\" content=\"no-referrer\">\n<title>Stel een vraag – Elohim YHWH Studiebijbel 2026</title>\n<link rel=\"stylesheet\" href=\"/vraag.css\">\n<!-- Turnstile (Cloudflare). [TURNSTILE-SITEKEY] hieronder wordt door de Worker bij het serveren ingevuld uit de var TURNSTILE_SITEKEY. -->\n<script src=\"https://challenges.cloudflare.com/turnstile/v0/api.js\" async defer></script>\n</head>\n<body>\n<a class=\"skip\" href=\"#vraagVeld\">Naar het vraagveld</a>\n<header id=\"top\">\n  <h1><a href=\"/\">Elohim YHWH Studiebijbel 2026</a></h1>\n</header>\n<main id=\"inhoud\">\n  <h2>Stel een vraag over de studiebijbel</h2>\n  <p class=\"eerlijk\" id=\"infoblok\">ℹ️ Uw vraag wordt opgezocht in de studiebijbel. Lees de genoemde teksten altijd zelf na. Wij bewaren geen naam, e-mailadres of IP-adres. Uw vraag en het antwoord worden zonder persoonsgegevens bewaard om de studiebijbel te verbeteren. Zet geen persoonlijke gegevens in uw vraag.</p>\n\n  <form id=\"vraagForm\" novalidate>\n    <label for=\"vraagVeld\">Uw vraag</label>\n    <textarea id=\"vraagVeld\" name=\"vraag\" rows=\"5\" maxlength=\"500\" required aria-describedby=\"teller vraagHulp\"></textarea>\n    <div class=\"regel\">\n      <span id=\"vraagHulp\" class=\"uitleg\">Maximaal 500 tekens.</span>\n      <span id=\"teller\" class=\"uitleg\" aria-live=\"polite\">0 / 500</span>\n    </div>\n    <div class=\"cf-turnstile\" data-sitekey=\"[TURNSTILE-SITEKEY]\" data-language=\"nl\"></div>\n    <button type=\"submit\" id=\"vraagKnop\" class=\"grote-knop\">Vraag versturen</button>\n  </form>\n\n  <section id=\"uitvoer\" aria-labelledby=\"uitvoerKop\" hidden>\n    <h2 id=\"uitvoerKop\" tabindex=\"-1\">Antwoord</h2>\n    <p id=\"status\" role=\"status\" aria-live=\"polite\"></p>\n    <div id=\"antwoord\" aria-live=\"polite\"></div>\n  </section>\n</main>\n<script src=\"/vraag.js\"></script>\n</body>\n</html>\n","text/html; charset=utf-8"],"/vraag.js":["/* Vraagpagina – Elohim YHWH Studiebijbel 2026 (testversie). Geen trackers, geen externe libs. */\n(function () {\n  'use strict';\n  var MAX = 500, POLL_MS = 3000, STOP_MS = 10 * 60 * 1000;\n  var NOTE_RE = /^Aantekening van Ben \\(blok \\[?(\\d+)\\]?\\):\\s?(.*)$/;\n  function $(id) { return document.getElementById(id); }\n  var form = $('vraagForm'), veld = $('vraagVeld'), teller = $('teller'), knop = $('vraagKnop');\n  var uitvoer = $('uitvoer'), status = $('status'), antwoord = $('antwoord');\n  var timer = null, bezig = false;\n\n  function telBij() {\n    var n = veld.value.length;\n    teller.textContent = n + ' / ' + MAX;\n    teller.classList.toggle('bijna', n > MAX - 50);\n  }\n  veld.addEventListener('input', telBij); telBij();\n\n  function zetStatus(t, fout) { status.textContent = t; status.classList.toggle('fout', !!fout); }\n  function klaar() { bezig = false; knop.disabled = false; knop.textContent = 'Vraag versturen'; if (timer) { clearTimeout(timer); timer = null; } }\n  function resetTurnstile() { try { if (window.turnstile) window.turnstile.reset(); } catch (e) {} }\n\n  // Antwoord tonen als platte tekst (textContent, nooit innerHTML).\n  function toonAntwoord(tekst) {\n    antwoord.textContent = '';\n    var buf = [];\n    function flush() {\n      if (!buf.length) return;\n      var t = buf.join('\\n').replace(/^\\n+|\\n+$/g, '');\n      buf = [];\n      if (!t) return;\n      var p = document.createElement('p'); p.textContent = t; antwoord.appendChild(p);\n    }\n    String(tekst).split(/\\r?\\n/).forEach(function (regel) {\n      var m = NOTE_RE.exec(regel);\n      if (m) {\n        flush();\n        var box = document.createElement('aside');\n        box.className = 'aantekening';\n        box.setAttribute('aria-label', 'Aantekening van Ben, blok ' + m[1] + ' (geen bijbeltekst)');\n        var lbl = document.createElement('span'); lbl.className = 'lbl';\n        lbl.textContent = 'Aantekening van Ben · blok ' + m[1];\n        var p = document.createElement('p'); p.textContent = m[2];\n        box.appendChild(lbl); box.appendChild(p); antwoord.appendChild(box);\n      } else if (regel.trim() === '') { flush(); }\n      else buf.push(regel);\n    });\n    flush();\n  }\n\n  function poll(id, start) {\n    if (Date.now() - start > STOP_MS) {\n      zetStatus('Het lukt nu niet om op tijd een antwoord te vinden. Probeer het later nog eens.', true);\n      klaar(); return;\n    }\n    fetch('/api/antwoord?id=' + encodeURIComponent(id), { cache: 'no-store' })\n      .then(function (r) {\n        if (r.status === 404) throw new Error('verlopen');\n        if (r.status === 429) return { status: 'wacht' };\n        if (!r.ok) throw new Error('HTTP ' + r.status);\n        return r.json();\n      })\n      .then(function (d) {\n        if (d.status === 'klaar' && typeof d.antwoord === 'string') {\n          zetStatus('Antwoord gevonden.');\n          toonAntwoord(d.antwoord); klaar();\n        } else if (d.status === 'fout') {\n          zetStatus('Er ging iets mis bij het opzoeken. Probeer het later nog eens.', true); klaar();\n        } else { timer = setTimeout(function () { poll(id, start); }, POLL_MS); }\n      })\n      .catch(function (e) {\n        if (e.message === 'verlopen') { zetStatus('Deze vraag is niet (meer) bekend. Stel uw vraag opnieuw.', true); klaar(); return; }\n        timer = setTimeout(function () { poll(id, start); }, POLL_MS); // tijdelijke netwerkfout: opnieuw proberen\n      });\n  }\n\n  form.addEventListener('submit', function (e) {\n    e.preventDefault();\n    if (bezig) return;\n    var vraag = veld.value.trim();\n    uitvoer.hidden = false; antwoord.textContent = '';\n    if (!vraag) { zetStatus('Typ eerst een vraag.', true); veld.focus(); return; }\n    if (vraag.length > MAX) { zetStatus('Uw vraag is te lang (maximaal ' + MAX + ' tekens).', true); veld.focus(); return; }\n    var tok = form.querySelector('[name=\"cf-turnstile-response\"]');\n    var token = tok ? tok.value : '';\n    if (!token) { zetStatus('Bevestig eerst dat u geen robot bent (het vakje boven de knop).', true); return; }\n    bezig = true; knop.disabled = true; knop.textContent = 'Bezig…';\n    zetStatus('Uw antwoord wordt opgezocht…');\n    fetch('/api/vraag', {\n      method: 'POST', headers: { 'Content-Type': 'application/json' },\n      body: JSON.stringify({ vraag: vraag, token: token })\n    }).then(function (r) {\n      return r.json().catch(function () { return {}; }).then(function (d) { return { r: r, d: d }; });\n    }).then(function (x) {\n      resetTurnstile();\n      if (x.r.status === 429) { zetStatus('U heeft net al een paar vragen gesteld. Wacht even en probeer het dan opnieuw.', true); klaar(); return; }\n      if (!x.r.ok || !x.d.id) { zetStatus(x.d.fout || 'Uw vraag kon niet worden verstuurd. Probeer het later nog eens.', true); klaar(); return; }\n      poll(x.d.id, Date.now());\n    }).catch(function () {\n      resetTurnstile();\n      zetStatus('Geen verbinding. Controleer uw internet en probeer het opnieuw.', true); klaar();\n    });\n  });\n})();\n","application/javascript; charset=utf-8"]};

// Elohim YHWH Studiebijbel 2026 – Worker "studiebot" (site + vraagpagina + API).
// Alle HTML/CSS/JS zit ingebouwd (src/assets.js, gemaakt door scripts/build-assets.mjs).
// Bijbeldata komt ALLEEN-LEZEN uit KV-binding DATA (sleutels v9/...). Deze code schrijft nooit naar DATA.
// Bindings / env (zie docs/deploy.md):
//   DATA          KV  namespace studiebot-data met de v9-data (binding DATA, alleen lezen)
//   VRAGEN_KV     KV  vragen/antwoorden met TTL 3600 + rate-limit-tellers
//   vars:    VRAAGBOT_WEBHOOK_URL, SENDER_KEY_HEADER, TURNSTILE_SITEKEY
//   secrets: TURNSTILE_SECRET, VRAAGBOT_SENDER_KEY, ANTWOORD_SLEUTEL, RL_ZOUT
// (assets hieronder ingebouwd)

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
