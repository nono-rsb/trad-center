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
  P.answered = () => answered();
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  async function save(v) {
    lsSet('tc.poll.' + ID, '1'); lsSet('tc.poll.ans', v);
    const n = N(); if (n && n.user && n.db && n.db()) { await n.db().collection('users').doc(n.user.uid).update({ poll1: v, pollAt: Date.now() }); if (n.profile) n.profile.poll1 = v; lsSet('tc.poll.sync', '1'); }
  }
  // pop-up plein écran, au-dessus de tout (sauf l'écran de mise à jour et la pause) : impossible à rater
  P.open = function () {
    if (document.getElementById('poll-ov')) return;
    const h = hint(), el = document.createElement('div'); el.id = 'poll-ov';
    el.innerHTML = `<div class="poll-card"><div class="big-emoji">📊</div><h2>Petit sondage</h2><p>Tu joues à Trad Center sur quoi ?<br><small>Une seule réponse, ça nous aide à choisir quoi améliorer.</small></p>
      <div class="poll-opts">${P.OPTIONS.map(o => `<button class="btn ${o[0] === h ? 'btn-gold' : ''}" data-poll-a="${o[0]}"><span class="poll-e">${o[1]}</span><b>${esc(o[2])}</b><small>${esc(o[3])}</small></button>`).join('')}</div>
      <button class="btn btn-ghost btn-sm" data-poll-later>Plus tard</button></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', async e => {
      if (e.target.closest('[data-poll-later]')) { shown = true; return el.remove(); }
      const b = e.target.closest('[data-poll-a]'); if (!b) return;
      b.disabled = true;
      try { await save(b.dataset.pollA); el.remove(); TC.toast('📊 Merci pour ta réponse !', 'ok', 3500); }
      catch (x) { lsSet('tc.poll.' + ID, '1'); lsSet('tc.poll.ans', b.dataset.pollA); el.remove(); TC.toast('📊 Merci ! (réponse enregistrée sur cet appareil)', 'ok', 3500); }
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
  // déclenchement : 3 s après l'ouverture (sans attendre les autres fenêtres) ; si le joueur est connecté, on attend son profil pour ne pas redemander à qui a déjà répondu
  let shown = false, waited = 0;
  const iv = setInterval(() => {
    const n = N(); waited += 1;
    // une réponse donnée en invité est transmise au compte dès qu'il est connecté
    if (n && n.user && n.profile && !n.profile.poll1 && lsGet('tc.poll.ans') && lsGet('tc.poll.sync') !== '1' && n.db && n.db()) { lsSet('tc.poll.sync', '1'); n.db().collection('users').doc(n.user.uid).update({ poll1: lsGet('tc.poll.ans'), pollAt: Date.now() }).then(() => { n.profile.poll1 = lsGet('tc.poll.ans'); }).catch(() => lsSet('tc.poll.sync', '0')); }
    if (shown) return;
    if (answered()) { if (waited > 20) clearInterval(iv); return; }
    if ((TC.Pause && TC.Pause.on) || document.getElementById('splash') || document.hidden) return;
    if (n && n.user && !n.profile && waited < 10) return; // connecté : on laisse le temps de charger le profil
    if (waited < 3) return;
    shown = true; P.open();
  }, 1000);
  // bouton dans les Paramètres : répondre (ou changer sa réponse) à tout moment
  P.settingsHtml = () => `<h4>📊 Sondage</h4><p class="hint">Tu joues sur quoi ? <button class="btn btn-sm btn-gold" data-pollopen>${answered() ? 'Changer ma réponse' : 'Répondre'}</button></p>`;
  document.addEventListener('click', e => { if (e.target.closest('[data-pollopen]')) { const m = document.querySelector('#modal'); if (m) { m.classList.remove('open'); } P.open(); } });
})();
