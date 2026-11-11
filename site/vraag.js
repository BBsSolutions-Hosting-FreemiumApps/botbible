/* Vraagpagina – Elohim YHWH Studiebijbel 2026 (testversie). Geen trackers, geen externe libs. */
(function () {
  'use strict';
  var MAX = 500, POLL_MS = 3000, STOP_MS = 10 * 60 * 1000;
  var NOTE_RE = /^Aantekening van Ben \(blok \[?(\d+)\]?\):\s?(.*)$/;
  function $(id) { return document.getElementById(id); }
  var form = $('vraagForm'), veld = $('vraagVeld'), teller = $('teller'), knop = $('vraagKnop');
  var uitvoer = $('uitvoer'), status = $('status'), antwoord = $('antwoord');
  var timer = null, bezig = false;

  function telBij() {
    var n = veld.value.length;
    teller.textContent = n + ' / ' + MAX;
    teller.classList.toggle('bijna', n > MAX - 50);
  }
  veld.addEventListener('input', telBij); telBij();

  function zetStatus(t, fout) { status.textContent = t; status.classList.toggle('fout', !!fout); }
  function klaar() { bezig = false; knop.disabled = false; knop.textContent = 'Vraag versturen'; if (timer) { clearTimeout(timer); timer = null; } }
  function resetTurnstile() { try { if (window.turnstile) window.turnstile.reset(); } catch (e) {} }

  // Antwoord tonen als platte tekst (textContent, nooit innerHTML).
  function toonAntwoord(tekst) {
    antwoord.textContent = '';
    var buf = [];
    function flush() {
      if (!buf.length) return;
      var t = buf.join('\n').replace(/^\n+|\n+$/g, '');
      buf = [];
      if (!t) return;
      var p = document.createElement('p'); p.textContent = t; antwoord.appendChild(p);
    }
    String(tekst).split(/\r?\n/).forEach(function (regel) {
      var m = NOTE_RE.exec(regel);
      if (m) {
        flush();
        var box = document.createElement('aside');
        box.className = 'aantekening';
        box.setAttribute('aria-label', 'Aantekening van Ben, blok ' + m[1] + ' (geen bijbeltekst)');
        var lbl = document.createElement('span'); lbl.className = 'lbl';
        lbl.textContent = 'Aantekening van Ben · blok ' + m[1];
        var p = document.createElement('p'); p.textContent = m[2];
        box.appendChild(lbl); box.appendChild(p); antwoord.appendChild(box);
      } else if (regel.trim() === '') { flush(); }
      else buf.push(regel);
    });
    flush();
  }

  function poll(id, start) {
    if (Date.now() - start > STOP_MS) {
      zetStatus('Het lukt nu niet om op tijd een antwoord te vinden. Probeer het later nog eens.', true);
      klaar(); return;
    }
    fetch('/api/antwoord?id=' + encodeURIComponent(id), { cache: 'no-store' })
      .then(function (r) {
        if (r.status === 404) throw new Error('verlopen');
        if (r.status === 429) return { status: 'wacht' };
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        if (d.status === 'klaar' && typeof d.antwoord === 'string') {
          zetStatus('Antwoord gevonden.');
          toonAntwoord(d.antwoord); klaar();
        } else if (d.status === 'fout') {
          zetStatus('Er ging iets mis bij het opzoeken. Probeer het later nog eens.', true); klaar();
        } else { timer = setTimeout(function () { poll(id, start); }, POLL_MS); }
      })
      .catch(function (e) {
        if (e.message === 'verlopen') { zetStatus('Deze vraag is niet (meer) bekend. Stel uw vraag opnieuw.', true); klaar(); return; }
        timer = setTimeout(function () { poll(id, start); }, POLL_MS); // tijdelijke netwerkfout: opnieuw proberen
      });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (bezig) return;
    var vraag = veld.value.trim();
    uitvoer.hidden = false; antwoord.textContent = '';
    if (!vraag) { zetStatus('Typ eerst een vraag.', true); veld.focus(); return; }
    if (vraag.length > MAX) { zetStatus('Uw vraag is te lang (maximaal ' + MAX + ' tekens).', true); veld.focus(); return; }
    var tok = form.querySelector('[name="cf-turnstile-response"]');
    var token = tok ? tok.value : '';
    if (!token) { zetStatus('Bevestig eerst dat u geen robot bent (het vakje boven de knop).', true); return; }
    bezig = true; knop.disabled = true; knop.textContent = 'Bezig…';
    zetStatus('Uw antwoord wordt opgezocht…');
    fetch('/api/vraag', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vraag: vraag, token: token })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { r: r, d: d }; });
    }).then(function (x) {
      resetTurnstile();
      if (x.r.status === 429) { zetStatus('U heeft net al een paar vragen gesteld. Wacht even en probeer het dan opnieuw.', true); klaar(); return; }
      if (!x.r.ok || !x.d.id) { zetStatus(x.d.fout || 'Uw vraag kon niet worden verstuurd. Probeer het later nog eens.', true); klaar(); return; }
      poll(x.d.id, Date.now());
    }).catch(function () {
      resetTurnstile();
      zetStatus('Geen verbinding. Controleer uw internet en probeer het opnieuw.', true); klaar();
    });
  });
})();
