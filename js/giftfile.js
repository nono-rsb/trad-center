/* Trad Center — cadeaux du créateur par fichier (gifts.json) : { "gifts": [ { "id", "pseudo", "eur", "msg" } ] }
 * Seul le joueur dont le pseudo correspond peut l'encaisser (les pseudos sont uniques et non modifiables), une seule fois par id.
 * Le fichier est publié avec le jeu : seul le propriétaire du dépôt peut y ajouter un cadeau. */
(function () {
  const S = () => TC.Game.state, fmt = TC.fmt, esc = TC.esc, NN = () => TC.Net; // TC.Game et TC.Net sont chargés après ce script
  let G = null, N = null;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_]/g, '');
  let busy = false;
  async function check() {
    G = TC.Game; N = NN();
    if (busy || !N || !G || !N.user || !N.profile || !G.state || !S().owned) return; busy = true;
    try {
      const j = await (await fetch('gifts.json?t=' + Date.now(), { cache: 'no-store' })).json(), list = (j && j.gifts) || [];
      const me = norm(N.profile.pseudoLower || N.profile.pseudo), done = S().fileGifts || (S().fileGifts = {}), got = [];
      list.forEach(g => {
        if (!g || !g.id || done[g.id] || norm(g.pseudo) !== me) return;
        const eur = Math.max(0, +g.eur || 0); if (!eur) return;
        done[g.id] = Date.now(); S().cash += eur; if (TC.Weekly) TC.Weekly.flow(eur);
        S().log.unshift({ t: Date.now(), kind: 'bonus', eur, asset: 'Cadeau du créateur 🎁' }); got.push({ eur, msg: g.msg });
      });
      if (got.length) {
        G.save(true); if (N.flush) N.flush(); TC.sound && TC.sound('kaching'); TC.confetti && TC.confetti(260);
        const tot = got.reduce((t, g) => t + g.eur, 0);
        TC.modal(`<div class="center"><div class="big-emoji">🎁</div><h2>Cadeau du créateur du jeu !</h2><p>Tu reçois <b class="up">+${fmt.eur(tot)}</b> 🎉</p>${got.filter(g => g.msg).map(g => `<p class="muted">« ${esc(g.msg)} »</p>`).join('')}<div class="modal-actions"><button class="btn btn-gold btn-xl" data-close>Merci ! 💰</button></div></div>`);
        if (TC.App) TC.App.after();
      }
    } catch (e) { }
    busy = false;
  }
  TC.GiftFile = { check };
  const hook = setInterval(() => { if (TC.Net && TC.Net.on) { clearInterval(hook); TC.Net.on(t => { if (t === 'linked') setTimeout(check, 2500); }); } }, 500);
  setInterval(() => { if (!document.hidden) check(); }, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(check, 1500); });
  setTimeout(check, 6000);
})();
