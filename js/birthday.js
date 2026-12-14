/* Trad Center — événement « Anniversaire du créateur » : mercredi 16 décembre 2026.
 * Ce jour-là, chaque joueur ouvre une fois un gâteau-cadeau (1,6 % de sa fortune, entre 1 000 € et 16 Md€). */
(function () {
  const Y = 2026, M = 11, D = 16; // 16 décembre 2026
  const fmt = TC.fmt, S = () => TC.Game && TC.Game.state;
  const isDay = () => { const d = new Date(); return d.getFullYear() === Y && d.getMonth() === M && d.getDate() === D; };
  const amount = () => Math.round(Math.max(1000, Math.min(16e9, Math.max(0, TC.Game.netWorth()) * 0.016)));
  let shown = false;
  function open() {
    const s = S(); if (!s || !s.owned || shown || !isDay()) return; shown = true;
    const got = s.bday2026;
    const m = TC.modal(`<div class="center"><div class="big-emoji">🎂</div><h2>C'est l'anniversaire du créateur !</h2>
      <p>Aujourd'hui, mercredi 16 décembre, le jeu fête ça avec toi 🎉</p>
      ${got ? `<p class="muted">Tu as déjà ouvert ton cadeau : <b class="up">+${fmt.eur(got)}</b>. À demain !</p>` : `<p>Ton gâteau-cadeau t'attend : <b class="up">+${fmt.eur(amount())}</b></p>`}
      </div><div class="modal-actions">${got ? '<button class="btn btn-gold" data-close>Super !</button>' : '<button class="btn btn-gold btn-xl" id="bd-go">🎁 Ouvrir mon cadeau</button>'}</div>`);
    const go = m.el.querySelector('#bd-go');
    if (go) go.onclick = () => {
      if (S().bday2026) return m.close();
      const eur = amount(); S().bday2026 = eur; S().cash += eur;
      S().log.unshift({ t: Date.now(), kind: 'bonus', eur, asset: 'Anniversaire du créateur 🎂' });
      if (TC.Weekly) TC.Weekly.flow(eur);
      TC.Game.save(true); TC.sound && TC.sound('kaching'); TC.confetti && TC.confetti(300);
      TC.toast(`🎂 Joyeux anniversaire ! <b>+${fmt.eur(eur)}</b>`, 'ach', 6000); if (TC.App) TC.App.after(); m.close();
    };
  }
  const t = setInterval(() => { if (!isDay()) return clearInterval(t); const n = TC.Net; if (S() && S().owned && n && n.user) { clearInterval(t); setTimeout(open, 4000); } }, 1500);
  TC.Birthday = { open: () => { shown = false; open(); }, isDay };
})();
