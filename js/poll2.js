/* Trad Center — 2e sondage : « Tu as installé l'appli Android ? ». Réponse dans le profil (champ poll2).
 * Les joueurs qui ouvrent le jeu DANS l'appli Android sont comptés automatiquement (« oui »), sans question. */
(function () {
  const ID = 'apk-1', F = 'poll2', esc = TC.esc, N = () => TC.Net;
  const P2 = TC.Poll2 = {};
  P2.OPTIONS = [
    ['oui', '✅', 'Oui, je l\'ai installée', 'Je joue avec l\'appli Android (APK)'],
    ['non', '🌐', 'Non, je joue dans le navigateur', 'Pas d\'appli installée'],
    ['bientot', '⏳', 'Pas encore, je vais l\'installer', 'Je vais le faire bientôt'],
    ['ios', '🍎', 'Je ne suis pas sur Android', 'iPhone, ordinateur…'],
  ];
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const answered = () => { const p = N() && N().profile; return !!(p && p[F]) || lsGet('tc.poll.' + ID) === '1'; };
  const hint = () => /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ? 'ios' : (TC.Apk && TC.Apk.installed) ? 'oui' : null;
  async function save(v) {
    lsSet('tc.poll.' + ID, '1'); lsSet('tc.poll2.ans', v);
    const n = N(); if (n && n.user && n.db && n.db()) { await n.db().collection('users').doc(n.user.uid).update({ [F]: v, poll2At: Date.now() }); if (n.profile) n.profile[F] = v; lsSet('tc.poll2.sync', '1'); }
  }
  P2.open = function () {
    if (document.getElementById('poll-ov')) return;
    const h = hint(), el = document.createElement('div'); el.id = 'poll-ov';
    el.innerHTML = `<div class="poll-card"><div class="big-emoji">📲</div><h2>Sondage : l'appli Android</h2><p>Tu as installé l'<b>appli Android</b> de Trad Center ?<br><small>Une seule réponse, ça nous aide à savoir si elle sert.</small></p>
      <div class="poll-opts">${P2.OPTIONS.map(o => `<button class="btn ${o[0] === h ? 'btn-gold' : ''}" data-p2="${o[0]}"><span class="poll-e">${o[1]}</span><b>${esc(o[2])}</b><small>${esc(o[3])}</small></button>`).join('')}</div>
      <button class="btn btn-ghost btn-sm" data-p2-later>Plus tard</button></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', async e => {
      if (e.target.closest('[data-p2-later]')) { shown = true; return el.remove(); }
      const b = e.target.closest('[data-p2]'); if (!b) return; b.disabled = true;
      try { await save(b.dataset.p2); } catch (x) { lsSet('tc.poll.' + ID, '1'); lsSet('tc.poll2.ans', b.dataset.p2); }
      el.remove(); TC.toast('📲 Merci pour ta réponse !' + (b.dataset.p2 === 'bientot' ? ' Lien : android.html' : ''), 'ok', 4000);
    });
  };
  // résultats : ajoutés à la fenêtre « Sondage » du créateur
  const wrap = () => {
    const P = TC.Poll; if (!P || !P.results || P._r2) return; P._r2 = true; const old = P.results;
    P.results = async function () {
      await old.apply(this, arguments);
      try {
        const n = N(), snap = await n.db().collection('users').get(), cnt = {}; let tot = 0;
        snap.forEach(d => { const x = d.data(); if (x.bot || x.deleted) return; if (x[F]) { cnt[x[F]] = (cnt[x[F]] || 0) + 1; tot++; } });
        const max = Math.max(1, ...Object.values(cnt)), el = [...document.querySelectorAll('#poll-res')].pop(); if (!el) return;
        el.insertAdjacentHTML('beforeend', `<h4 style="margin-top:14px">📲 Appli Android installée ?</h4>` + P2.OPTIONS.map(o => { const c = cnt[o[0]] || 0; return `<div class="poll-row"><span>${o[1]} ${esc(o[2])}</span><div class="poll-bar"><i style="width:${Math.round(c / max * 100)}%"></i></div><b>${c}${tot ? ' · ' + Math.round(c / tot * 100) + ' %' : ''}</b></div>`; }).join('') + `<p class="hint">${tot} réponse(s)</p>`);
      } catch (e) { }
    };
  };
  let shown = false, waited = 0;
  const iv = setInterval(() => {
    wrap(); waited++;
    const n = N(), P = TC.Poll;
    if (n && n.user && n.profile && !n.profile[F] && lsGet('tc.poll2.ans') && lsGet('tc.poll2.sync') !== '1' && n.db && n.db()) { lsSet('tc.poll2.sync', '1'); n.db().collection('users').doc(n.user.uid).update({ [F]: lsGet('tc.poll2.ans'), poll2At: Date.now() }).then(() => { n.profile[F] = lsGet('tc.poll2.ans'); }).catch(() => lsSet('tc.poll2.sync', '0')); }
    if (n && n.user && n.profile && !n.profile[F] && TC.Apk && TC.Apk.installed && !lsGet('tc.poll.' + ID)) { save('oui').catch(() => { }); return; } // dans l'appli Android : compté automatiquement
    if (shown || answered()) return;
    if ((TC.Pause && TC.Pause.on) || document.getElementById('splash') || document.getElementById('poll-ov') || document.hidden) return;
    if (P && P.answered && !P.answered()) return; // le 1er sondage d'abord
    if (n && n.user && !n.profile && waited < 12) return;
    if (waited < 8) return;
    shown = true; P2.open();
  }, 1000);
})();
