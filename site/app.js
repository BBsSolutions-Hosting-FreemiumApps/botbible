/* Elohim YHWH Studiebijbel 2026 – site v3. Alles wordt als platte tekst getoond (textContent).
   Bijbeltekst en Bens aantekeningen blijven altijd gescheiden. Geen trackers, geen externe bronnen. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var MAX_TREFFERS = 100;
  var TYPE_UITLEG = { '#': 'aantekeningtype #', '!': 'aantekeningtype !', '?': 'aantekeningtype ?' };
  var BOEKEN = [], BY_SLUG = {}, BOEKCACHE = {}, ZOEK = null;

  function fold(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function sleutel(s) { return fold(s).replace(/[^a-z0-9]/g, ''); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' gaf HTTP ' + r.status); return r.json(); }); }
  function status(t) { $('status').textContent = t || ''; }
  function boekData(slug) { return BOEKCACHE[slug] || (BOEKCACHE[slug] = getJSON('/data/b/' + slug + '.json')); }
  function versUrl(slug, h, v) { return '/' + slug + '/' + h + (v ? '#' + v : ''); }

  function zoekBoek(naam) {
    var k = sleutel(naam); if (k.length < 2) return null;
    var i;
    for (i = 0; i < BOEKEN.length; i++) if (sleutel(BOEKEN[i].naam) === k || sleutel(BOEKEN[i].slug) === k) return BOEKEN[i];
    if (k === 'psalmen') return BY_SLUG.psalm || null;
    for (i = 0; i < BOEKEN.length; i++) if (sleutel(BOEKEN[i].naam).indexOf(k) === 0) return BOEKEN[i];
    return null;
  }
  function versBestaat(b, h, v) { var l = b && b.h[h]; return !!(l && l.indexOf(String(v)) >= 0); }
  // "Genesis 6:7", "gen 6", "1 Kronieken 1:1"
  function leesVerwijzing(s) {
    var m = /^\s*((?:[1-4]\s*)?[^\d:]+?)\s*(\d+)(?:\s*[:.,]\s*(\d+[a-z]?))?\s*$/i.exec(s);
    if (!m) return null;
    var b = zoekBoek(m[1]); if (!b || !b.h[m[2]]) return null;
    return { b: b, h: m[2], v: m[3] || '' };
  }

  // Tekst met {Boek h:v}-verwijzingen: bestaande verzen worden links, de rest blijft gewone tekst.
  var REF_RE = /\{([^{}]+)\}/g;
  var REF_INHOUD = /^\s*((?:[1-4] )?[A-Za-zÀ-ÿ'’\- ]+?) (\d+):(\d+[a-z]?)(?:\s*-\s*[\d:]+[a-z]?)?\s*$/;
  function vulTekst(doel, tekst) {
    var pos = 0, m; REF_RE.lastIndex = 0;
    while ((m = REF_RE.exec(tekst))) {
      var r = REF_INHOUD.exec(m[1]); var b = r && zoekBoek(r[1]);
      if (b && sleutel(b.naam) !== sleutel(r[1])) b = null; // alleen exacte boeknaam, geen gok
      if (b && versBestaat(b, r[2], r[3])) {
        doel.appendChild(document.createTextNode(tekst.slice(pos, m.index) + '{'));
        var a = el('a', 'verw', m[1]); a.href = versUrl(b.slug, r[2], r[3]); doel.appendChild(a);
        doel.appendChild(document.createTextNode('}'));
        pos = m.index + m[0].length;
      }
    }
    doel.appendChild(document.createTextNode(tekst.slice(pos)));
    return doel;
  }

  function vulKiezer(slug, h) {
    var bk = $('boekKeuze'), hk = $('hstKeuze');
    if (bk.options.length === 1) BOEKEN.forEach(function (b) { var o = el('option', null, b.naam); o.value = b.slug; bk.appendChild(o); });
    bk.value = slug || '';
    hk.textContent = ''; hk.appendChild(el('option', null, '–')).value = '';
    if (slug && BY_SLUG[slug]) { Object.keys(BY_SLUG[slug].h).forEach(function (n) { var o = el('option', null, n); o.value = n; hk.appendChild(o); }); hk.disabled = false; hk.value = h || ''; }
    else hk.disabled = true;
  }

  function toonHome() {
    var p = $('pagina'); p.textContent = '';
    p.appendChild(el('h2', null, 'Boeken'));
    var ul = el('ul', 'boekenlijst');
    BOEKEN.forEach(function (b) { var li = el('li'); var a = el('a', null, b.naam); a.href = '/' + b.slug; li.appendChild(a); ul.appendChild(li); });
    p.appendChild(ul); document.title = 'Elohim YHWH Studiebijbel 2026';
  }
  function toonBoek(b) {
    var p = $('pagina'); p.textContent = '';
    p.appendChild(el('h2', null, b.naam + ' – hoofdstukken'));
    var ul = el('ul', 'hstlijst');
    Object.keys(b.h).forEach(function (h) { var li = el('li'); var a = el('a', null, h); a.href = versUrl(b.slug, h); a.setAttribute('aria-label', b.naam + ' ' + h); li.appendChild(a); ul.appendChild(li); });
    p.appendChild(ul); document.title = b.naam + ' – Elohim YHWH Studiebijbel 2026';
  }
  function hstNav(b, h) {
    var hs = Object.keys(b.h), i = hs.indexOf(String(h)), nav = el('nav', 'hstnav'); nav.setAttribute('aria-label', 'Vorig en volgend hoofdstuk');
    var vorig = el('span'), volg = el('span');
    if (i > 0) { var a = el('a', null, '◀ ' + b.naam + ' ' + hs[i - 1]); a.href = versUrl(b.slug, hs[i - 1]); vorig.appendChild(a); }
    if (i < hs.length - 1) { var c = el('a', null, b.naam + ' ' + hs[i + 1] + ' ▶'); c.href = versUrl(b.slug, hs[i + 1]); volg.appendChild(c); }
    nav.appendChild(vorig); nav.appendChild(volg); return nav;
  }
  function aantekeningEl(b, h, v, a) {
    var d = el('details', 'aantekening');
    var s = el('summary');
    var ic = el('span', 'type-icoon', a.type); ic.setAttribute('aria-hidden', 'true'); ic.title = TYPE_UITLEG[a.type] || '';
    s.appendChild(ic);
    s.appendChild(document.createTextNode('Aantekening van Ben (blok [' + a.blok + '])'));
    s.appendChild(el('span', 'sr', ', ' + (TYPE_UITLEG[a.type] || '') + ', bij ' + b.naam + ' ' + h + ':' + v + ' – geen bijbeltekst'));
    d.appendChild(s);
    d.appendChild(vulTekst(el('p'), a.t));
    return d;
  }
  function toonHoofdstuk(b, h, data) {
    var p = $('pagina'); p.textContent = '';
    p.appendChild(el('h2', null, b.naam + ' ' + h));
    p.appendChild(hstNav(b, h));
    var gezien = {}, breed = window.matchMedia('(min-width: 900px)').matches;
    (data.h[h] || []).forEach(function (x) {
      (x.kop || []).forEach(function (k) { p.appendChild(el('div', 'kop', k)); });
      var art = el('article', 'vers' + (x.a ? ' met-aantekening' : ''));
      art.id = gezien[x.v] ? 'v' + x.v + '-' + x.n : 'v' + x.v; gezien[x.v] = 1;
      art.setAttribute('aria-label', b.naam + ' ' + h + ':' + x.v);
      var vt = el('div', 'vers-tekst');
      var nr = el('a', 'vnr', x.v); nr.href = '#' + x.v; nr.title = b.naam + ' ' + h + ':' + x.v; vt.appendChild(nr);
      var kol = el('div');
      if (x.x) kol.appendChild(vulTekst(el('span', 'extra'), x.x));
      if (x.t) kol.appendChild(vulTekst(el('p', 'tekst'), x.t));
      else if (x.zie) kol.appendChild(el('p', 'zie', '(De tekst van dit vers staat in de bron samen met ' + x.zie + '.)'));
      vt.appendChild(kol); art.appendChild(vt);
      if (x.a) {
        var as = el('aside', 'notes'); as.setAttribute('aria-label', 'Aantekeningen van Ben bij ' + b.naam + ' ' + h + ':' + x.v);
        x.a.forEach(function (a) { var d = aantekeningEl(b, h, x.v, a); if (breed) d.open = true; as.appendChild(d); });
        art.appendChild(as);
      }
      p.appendChild(art);
    });
    p.appendChild(hstNav(b, h));
    document.title = b.naam + ' ' + h + ' – Elohim YHWH Studiebijbel 2026';
    springNaarHash();
  }
  function springNaarHash() {
    var v = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (!v) return;
    var t = document.getElementById('v' + v);
    if (t) { t.scrollIntoView({ block: 'start' }); t.classList.add('doel'); setTimeout(function () { t.classList.remove('doel'); }, 2500); var n = t.querySelector('.vnr'); if (n) n.focus({ preventScroll: true }); }
  }
  window.addEventListener('hashchange', springNaarHash);

  function route() {
    var parts = location.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
    var b = parts[0] ? BY_SLUG[parts[0]] : null, h = parts[1];
    if (!parts.length) { vulKiezer(); toonHome(); status(''); return; }
    if (!b || (h && !b.h[h])) { vulKiezer(); status('Deze pagina bestaat niet. Kies hieronder een boek.'); toonHome(); return; }
    vulKiezer(b.slug, h);
    if (!h) { toonBoek(b); status(''); return; }
    status('Hoofdstuk wordt geladen…');
    boekData(b.slug).then(function (d) { status(''); toonHoofdstuk(b, h, d); })
      .catch(function (e) { status('Het hoofdstuk kon niet worden geladen (' + e.message + '). Herlaad de pagina.'); });
  }

  // Zoeken
  function zoekWoord(q) {
    var box = $('zoekResultaten'); box.hidden = false; box.textContent = '';
    box.appendChild(el('p', null, 'Bezig met zoeken…'));
    (ZOEK || (ZOEK = getJSON('/data/zoek.json'))).then(function (z) {
      var fq = fold(q).trim(), hits = [], totaal = 0;
      for (var i = 0; i < z.length; i++) { var t = fold(z[i][3]), j = t.indexOf(fq); if (j >= 0) { totaal++; if (hits.length < MAX_TREFFERS) hits.push([z[i], j]); } }
      box.textContent = '';
      var kop = el('h2', null, totaal + ' ' + (totaal === 1 ? 'treffer' : 'treffers') + ' voor “' + q + '”' + (totaal > MAX_TREFFERS ? ' (de eerste ' + MAX_TREFFERS + ' getoond)' : ''));
      kop.id = 'treffersKop'; kop.tabIndex = -1; box.appendChild(kop);
      if (!totaal) { box.appendChild(el('p', null, 'Geen verzen gevonden. Probeer een ander woord of een verwijzing zoals Genesis 6:7.')); kop.focus(); return; }
      var ol = el('ol');
      hits.forEach(function (hj) {
        var r = hj[0], j = hj[1], b = BY_SLUG[r[0]], li = el('li');
        var a = el('a', 'ref', b.naam + ' ' + r[1] + ':' + r[2]); a.href = versUrl(r[0], r[1], r[2]); li.appendChild(a);
        var s = Math.max(0, j - 60), e = Math.min(r[3].length, j + fq.length + 60), sn = el('div');
        sn.appendChild(document.createTextNode((s > 0 ? '…' : '') + r[3].slice(s, j)));
        sn.appendChild(el('mark', null, r[3].slice(j, j + fq.length)));
        sn.appendChild(document.createTextNode(r[3].slice(j + fq.length, e) + (e < r[3].length ? '…' : '')));
        li.appendChild(sn); ol.appendChild(li);
      });
      box.appendChild(ol); kop.focus();
    }).catch(function (e) { box.textContent = ''; box.appendChild(el('p', null, 'Zoeken lukt nu niet (' + e.message + ').')); });
  }
  $('zoekForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('zoekVeld').value.trim(); if (!q) return;
    var r = leesVerwijzing(q);
    if (r) { location.href = versUrl(r.b.slug, r.h, r.v); return; }
    if (q.length < 2) { status('Typ minstens 2 tekens.'); return; }
    zoekWoord(q);
  });
  $('boekKeuze').addEventListener('change', function () { if (this.value) location.href = '/' + this.value; });
  $('hstKeuze').addEventListener('change', function () { if (this.value) location.href = versUrl($('boekKeuze').value, this.value); });

  getJSON('/data/boeken.json').then(function (lijst) {
    BOEKEN = lijst; lijst.forEach(function (b) { BY_SLUG[b.slug] = b; });
    window.SB = { leesVerwijzing: leesVerwijzing }; // voor tests
    route();
  }).catch(function (e) { status('De studiebijbel kon niet worden geladen (' + e.message + '). Herlaad de pagina.'); });
})();
