/* Trad Center — « Anniversaire du créateur » : mercredi 16 décembre 2026 (heure de l'appareil).
 * 4 gâteaux dans la journée (8 h, 12 h, 16 h, 20 h) : 1 % de la fortune chacun (1 000 € mini, 10 Md€ maxi).
 * Les 4 ouverts = le « Gâteau d'or » offert (objet de collection) + ballons et confettis toute la journée. */
(function () {
  const Y = 2026, M = 11, D = 16, SLOTS = [8, 12, 16, 20], fmt = TC.fmt, S = () => TC.Game && TC.Game.state;
  const now = () => new Date(), isDay = () => { const d = now(); return d.getFullYear() === Y && d.getMonth() === M && d.getDate() === D; };
  const avail = () => SLOTS.filter(h => now().getHours() >= h);
  const amount = () => Math.round(Math.max(1000, Math.min(10e9, Math.max(0, TC.Game.netWorth()) * 0.01)));
  const st = () => { const s = S(); if (!s.bday26 || typeof s.bday26 !== 'object') s.bday26 = { got: {} }; return s.bday26; };
  const ready = () => S() && S().owned && TC.Net && TC.Net.user;
  function open() {
    if (!isDay() || !ready()) return; const b = st(), av = avail(), next = SLOTS.find(h => now().getHours() < h);
    const todo = av.filter(h => !b.got[h]), n = Object.keys(b.got).length, total = Object.values(b.got).reduce((t, v) => t + v, 0);
    const m = TC.modal(`<div class="center"><div class="big-emoji">🎂</div><h2>Anniversaire du créateur !</h2>
      <p>${SLOTS.map(h => b.got[h] ? '🎂' : av.includes(h) ? '🎁' : '🔒').join(' ')}</p>
      <p class="muted">4 gâteaux aujourd'hui (8 h, 12 h, 16 h, 20 h). Ouvre-les tous : le <b>Gâteau d'or</b> t'est offert 🏆</p>
      ${n ? `<p>Déjà reçu : <b class="up">+${fmt.eur(total)}</b></p>` : ''}
      ${todo.length ? `<p>${todo.length} gâteau${todo.length > 1 ? 'x' : ''} à ouvrir : <b class="up">+${fmt.eur(amount() * todo.length)}</b></p>` : n === 4 ? '<p>🏆 Tout ouvert, merci d\'avoir fêté ça avec nous !</p>' : `<p class="muted">Prochain gâteau à ${next} h.</p>`}
      </div><div class="modal-actions">${todo.length ? '<button class="btn btn-gold btn-xl" id="bd-go">🎁 Ouvrir mes gâteaux</button>' : '<button class="btn btn-gold" data-close>OK</button>'}</div>`);
    const go = m.el.querySelector('#bd-go');
    if (go) go.onclick = () => {
      const b2 = st(), eur = amount(); let tot = 0;
      avail().forEach(h => { if (!b2.got[h]) { b2.got[h] = eur; tot += eur; } });
      if (!tot) return m.close();
      S().cash += tot; S().log.unshift({ t: Date.now(), kind: 'bonus', eur: tot, asset: 'Anniversaire du créateur 🎂' }); if (TC.Weekly) TC.Weekly.flow(tot);
      let gold = false;
      if (Object.keys(b2.got).length === 4 && !b2.gold) { b2.gold = 1; gold = true; S().owned.push({ uid: S().nextId++, item: 'gateaudor', price: TC.shopById.gateaudor.price, t: Date.now() }); }
      TC.Game.save(true); TC.sound && TC.sound('kaching'); TC.confetti && TC.confetti(gold ? 500 : 250);
      TC.toast(`🎂 Joyeux anniversaire ! <b>+${fmt.eur(tot)}</b>${gold ? ' · 🏆 Gâteau d\'or ajouté à ta collection !' : ''}`, 'ach', 7000); if (TC.App) TC.App.after(); m.close(); paint();
    };
  }
  /* décor : ballons + bouton flottant */
  let fab = null;
  function paint() {
    if (!isDay() || !ready()) return;
    if (!fab) {
      const css = document.createElement('style'); css.textContent = '@keyframes bdup{from{transform:translateY(0)}to{transform:translateY(-115vh)}}.bd-b{position:fixed;bottom:-60px;font-size:34px;pointer-events:none;z-index:5;animation:bdup linear infinite;opacity:.85}#bd-fab{position:fixed;right:14px;bottom:84px;z-index:50;border:0;border-radius:50%;width:56px;height:56px;font-size:30px;background:linear-gradient(135deg,#ffd54f,#ff8f00);box-shadow:0 4px 14px #0007}';
      document.head.appendChild(css);
      ['🎈', '🎉', '🎈', '🎂', '🎈', '✨'].forEach((e, i) => { const s = document.createElement('div'); s.className = 'bd-b'; s.textContent = e; s.style.cssText = `left:${8 + i * 17}%;animation-duration:${14 + i * 3}s;animation-delay:${-i * 4}s`; document.body.appendChild(s); });
      fab = document.createElement('button'); fab.id = 'bd-fab'; fab.onclick = open; document.body.appendChild(fab);
    }
    const todo = avail().filter(h => !st().got[h]).length; fab.textContent = todo ? '🎁' : '🎂'; fab.title = 'Anniversaire du créateur';
  }
  const t = setInterval(() => { if (!isDay()) return; if (ready()) { clearInterval(t); setTimeout(() => { paint(); open(); }, 4000); setInterval(paint, 60000); } }, 1500);
  TC.Birthday = { open, isDay, paint };
})();
