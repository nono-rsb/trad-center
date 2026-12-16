/* Trad Center — 3e sondage : « Quel bug t'embête le plus ? ». Réponse dans le profil (champ poll3). */
(function () {
  const ID = 'bugs-1', F = 'poll3', esc = TC.esc, N = () => TC.Net;
  const P3 = TC.Poll3 = {};
  P3.OPTIONS = [
    ['lent', '🐌', 'Ça rame / ça rame au chargement', 'Lenteurs, saccades, longs chargements'],
    ['plante', '💥', 'Ça plante / écran blanc', 'L\'appli se ferme ou reste bloquée'],
    ['sauv', '💾', 'Sauvegarde / argent perdu', 'Progression ou cash qui disparaît'],
    ['3d', '🗺️', 'Ville ou zones 3D', 'Carte, ski, chasse, jet ski, déplacement'],
    ['net', '🌐', 'Connexion, amis, transferts', 'Amis, messages, envois d\'argent'],
    ['boutique', '🛍️', 'Boutique, images, prix', 'Achats, photos, revenus'],
    ['notif', '🔔', 'Notifications', 'Notifications absentes ou en double'],
    ['aucun', '😎', 'Aucun bug', 'Tout marche bien pour moi'],
  ];
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const answered = () => { const p = N() && N().profile; return !!(p && p[F]) || lsGet('tc.poll.' + ID) === '1'; };
  async function save(v) {
    lsSet('tc.poll.' + ID, '1'); lsSet('tc.poll3.ans', v);
    const n = N(); if (n && n.user && n.db && n.db()) { await n.db().collection('users').doc(n.user.uid).update({ [F]: v, poll3At: Date.now() }); if (n.profile) n.profile[F] = v; lsSet('tc.poll3.sync', '1'); }
  }
  P3.open = function () {
    if (document.getElementById('poll-ov')) return;
    const el = document.createElement('div'); el.id = 'poll-ov';
    el.innerHTML = `<div class="poll-card"><div class="big-emoji">🐞</div><h2>Sondage : les bugs</h2><p>Quel est le <b>problème</b> qui t'embête le plus dans le jeu ?<br><small>Une seule réponse : on s'en occupe en priorité.</small></p>
      <div class="poll-opts">${P3.OPTIONS.map(o => `<button class="btn" data-p3="${o[0]}"><span class="poll-e">${o[1]}</span><b>${esc(o[2])}</b><small>${esc(o[3])}</small></button>`).join('')}</div>
      <button class="btn btn-ghost btn-sm" data-p3-later>Plus tard</button></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', async e => {
      if (e.target.closest('[data-p3-later]')) { shown = true; return el.remove(); }
      const b = e.target.closest('[data-p3]'); if (!b) return; b.disabled = true;
      try { await save(b.dataset.p3); } catch (x) { lsSet('tc.poll.' + ID, '1'); lsSet('tc.poll3.ans', b.dataset.p3); }
      el.remove(); TC.toast('🐞 Merci, c\'est noté !', 'ok', 4000);
    });
  };
  const wrap = () => {
    const P = TC.Poll; if (!P || !P.results || P._r3) return; P._r3 = true; const old = P.results;
    P.results = async function () {
      await old.apply(this, arguments);
      try {
        const n = N(), snap = await n.db().collection('users').get(), cnt = {}; let tot = 0;
        snap.forEach(d => { const x = d.data(); if (x.bot || x.deleted) return; if (x[F]) { cnt[x[F]] = (cnt[x[F]] || 0) + 1; tot++; } });
        const max = Math.max(1, ...Object.values(cnt)), el = [...document.querySelectorAll('#poll-res')].pop(); if (!el) return;
        el.insertAdjacentHTML('beforeend', `<h4 style="margin-top:14px">🐞 Le bug qui embête le plus</h4>` + P3.OPTIONS.map(o => { const c = cnt[o[0]] || 0; return `<div class="poll-row"><span>${o[1]} ${esc(o[2])}</span><div class="poll-bar"><i style="width:${Math.round(c / max * 100)}%"></i></div><b>${c}${tot ? ' · ' + Math.round(c / tot * 100) + ' %' : ''}</b></div>`; }).join('') + `<p class="hint">${tot} réponse(s)</p>`);
      } catch (e) { }
    };
  };
  let shown = false, waited = 0;
  const iv = setInterval(() => {
    wrap(); waited++;
    const n = N();
    if (n && n.user && n.profile && !n.profile[F] && lsGet('tc.poll3.ans') && lsGet('tc.poll3.sync') !== '1' && n.db && n.db()) { lsSet('tc.poll3.sync', '1'); n.db().collection('users').doc(n.user.uid).update({ [F]: lsGet('tc.poll3.ans'), poll3At: Date.now() }).catch(() => lsSet('tc.poll3.sync', '0')); }
    if (shown || answered()) return;
    if ((TC.Pause && TC.Pause.on) || document.getElementById('splash') || document.getElementById('poll-ov') || document.getElementById('modal') && document.getElementById('modal').classList.contains('open') || document.hidden) return;
    if (!(n && n.user && n.profile) || waited < 20) return;
    shown = true; P3.open();
  }, 1000);
})();
