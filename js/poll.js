/* Trad Center — sondage « tu joues sur quoi ? » : une seule question, une seule fois par compte.
 * Réponse stockée dans le profil du joueur (champ poll1) ; le créateur voit les résultats dans 🛡️ Mode créateur › 📊 Sondage. */
(function () {
  const P = TC.Poll = {};
  const ID = 'plateforme-1', esc = TC.esc;
  P.OPTIONS = [
    ['a', '🤖', 'Android', 'Téléphone Android seulement'],
    ['i', '🍎', 'iPhone', 'iPhone seulement'],
    ['aw', '🤖🪟', 'Android + PC Windows', 'Je joue aussi sur un ordinateur Windows'],
    ['am', '🤖💻', 'Android + Mac', 'Ex. Samsung + MacBook'],
    ['iw', '🍎🪟', 'iPhone + PC Windows', 'iPhone et ordinateur Windows'],
    ['im', '🍎💻', 'iPhone + Mac', 'iPhone et Mac'],
  ];
  const N = () => TC.Net;
  const hint = () => { const u = navigator.userAgent || ''; return /iPhone|iPad|iPod/i.test(u) ? 'i' : /Android/i.test(u) ? 'a' : null; };
  const answered = () => { const p = N() && N().profile; return !!(p && p.poll1) || (() => { try { return localStorage.getItem('tc.poll.' + ID) === '1'; } catch (e) { return false; } })(); };
  P.open = function () {
    const h = hint();
    const md = TC.modal(`<div class="center"><div class="big-emoji">📊</div><h2>Petit sondage</h2><p>Tu joues à Trad Center sur quoi ? <small>(une seule réponse, ça nous aide à choisir quoi améliorer)</small></p></div>
      <div class="poll-opts">${P.OPTIONS.map(o => `<button class="btn ${o[0] === h ? 'btn-gold' : ''}" data-poll-a="${o[0]}"><span class="poll-e">${o[1]}</span><b>${esc(o[2])}</b><small>${esc(o[3])}</small></button>`).join('')}</div>
      <div class="modal-actions"><button class="btn btn-ghost" data-close>Plus tard</button></div>`);
    md.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-poll-a]'); if (!b) return;
      const v = b.dataset.pollA; b.disabled = true;
      try {
        const n = N(); if (n && n.user && n.db && n.db()) { await n.db().collection('users').doc(n.user.uid).update({ poll1: v, pollAt: Date.now() }); if (n.profile) n.profile.poll1 = v; }
        try { localStorage.setItem('tc.poll.' + ID, '1'); } catch (x) { }
        md.close(); TC.toast('📊 Merci pour ta réponse !', 'ok', 3500);
      } catch (x) { b.disabled = false; TC.toast('Réponse non enregistrée, réessaie plus tard.', 'bad', 3500); }
    });
  };
  // résultats (créateur seulement) : comptage de tous les profils
  P.results = async function () {
    const n = N(); if (!n || !n.user || n.user.uid !== TC.ADMIN_UID) return;
    const md = TC.modal('<h2>📊 Sondage : tu joues sur quoi ?</h2><div class="modal-body" id="poll-res"><div class="empty">Chargement…</div></div><div class="modal-actions"><button class="btn btn-ghost" data-close>Fermer</button></div>');
    try {
      const snap = await n.db().collection('users').get(), cnt = {}; let tot = 0, all = 0;
      snap.forEach(d => { const x = d.data(); if (x.bot || x.deleted) return; all++; if (x.poll1) { cnt[x.poll1] = (cnt[x.poll1] || 0) + 1; tot++; } });
      const max = Math.max(1, ...Object.values(cnt)), line = o => { const c = cnt[o[0]] || 0; return `<div class="poll-row"><span>${o[1]} ${esc(o[2])}</span><div class="poll-bar"><i style="width:${Math.round(c / max * 100)}%"></i></div><b>${c}${tot ? ' · ' + Math.round(c / tot * 100) + ' %' : ''}</b></div>`; };
      const phones = (cnt.a || 0) + (cnt.aw || 0) + (cnt.am || 0), ios = (cnt.i || 0) + (cnt.iw || 0) + (cnt.im || 0), win = (cnt.aw || 0) + (cnt.iw || 0), mac = (cnt.am || 0) + (cnt.im || 0);
      md.el.querySelector('#poll-res').innerHTML = P.OPTIONS.map(line).join('') + `<p class="hint">${tot} réponse(s) sur ${all} joueurs · 🤖 Android : ${phones} · 🍎 iPhone : ${ios} · 🪟 avec PC Windows : ${win} · 💻 avec Mac : ${mac}</p>`;
    } catch (e) { md.el.querySelector('#poll-res').innerHTML = '<div class="empty">Erreur de lecture : ' + esc(String(e.message || e)) + '</div>'; }
  };
  document.addEventListener('click', e => { if (e.target.closest('[data-poll]')) P.results(); });
  // propose le sondage une fois : compte connecté, rien d'autre d'ouvert, jamais pendant la pause
  // (pas de limite de temps : on réessaie tant que le jeu est ouvert, dès qu'aucune autre fenêtre ne gêne)
  let shown = false;
  const iv = setInterval(() => {
    if (shown) return clearInterval(iv);
    const n = N(); if (!n || !n.user || !n.profile) return;
    if (answered()) return clearInterval(iv);
    if ((TC.Pause && TC.Pause.on) || document.getElementById('splash') || document.hidden) return;
    if (document.querySelector('#modal.open') || document.body.classList.contains('wk-on')) return;
    shown = true; clearInterval(iv); setTimeout(() => { if (!answered() && !document.querySelector('#modal.open')) P.open(); else { shown = false; } }, 2500);
  }, 6000);
  // bouton dans les Paramètres : répondre (ou changer sa réponse) à tout moment
  P.settingsHtml = () => `<h4>📊 Sondage</h4><p class="hint">Tu joues sur quoi ? <button class="btn btn-sm btn-gold" data-pollopen>${answered() ? 'Changer ma réponse' : 'Répondre'}</button></p>`;
  document.addEventListener('click', e => { if (e.target.closest('[data-pollopen]')) { const m = document.querySelector('#modal'); if (m) { m.classList.remove('open'); } P.open(); } });
})();
