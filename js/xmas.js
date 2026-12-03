/* Trad Center — événement de Noël (actif en décembre, aperçu : ?theme=noel&jour=N sans gains)
 *  1. Calendrier de l'Avent (1er → 24) : une case par jour, qui rapporte un pourcentage de la fortune (0,02 % × le numéro du jour, ×2 les jours 6, 12, 18 et 24), 5 € × le jour au minimum
 *  2. Cadeau sous le sapin (25) : cash selon la fortune, lingot d'or ou, rarement, une voiture de luxe
 *  3. Père Noël secret (25) : offrir 25 € (payés par la banque du jeu) à un ami
 *  4. Course de Noël (1er → 24) : plus gros gain du mois, badge 🏆🎄 au champion
 *  5. Traîneau du Père Noël : édition limitée, achetable le 25 (Boutique → Luxe)
 *  6. Succès « Joyeux Noël » (jouer le 25) et « Calendrier complet »
 *  7. Pari spécial du 25 : pile ou face de Noël, résultat tout de suite, gain x2
 */
(function () {
  const { $, esc, fmt } = TC;
  const G = TC.Game, N = TC.Net, D = TC.Data;
  const S = () => G.state;
  const X = TC.Xmas = {};
  const preview = () => TC.season.preview;
  X.day = () => (TC.season.noel ? TC.season.day : 0);
  X.isDay = d => X.day() === d;
  const year = () => new Date().getFullYear();
  const wealthNow = () => Math.max(0, G.netWorth());
  // case du jour : 0,02 % de la fortune × le numéro du jour (×2 les jours 6, 12, 18, 24), au moins 5 € × le jour, plafonné à 250 M€
  const ADVENT = d => d * 5;
  X.adventAmt = d => Math.round(Math.max(ADVENT(d), Math.min(250e6, wealthNow() * d * 0.0002)) * (d % 6 === 0 ? 2 : 1));
  const SANTA = 25, BET_X = 2;

  let pv = null; // état d'aperçu, jamais sauvegardé
  function xs() {
    if (preview()) return pv || (pv = { year: 0, advent: {}, adventAmt: {} });
    if (!S().xmas || S().xmas.year !== year()) S().xmas = { year: year(), advent: {}, adventAmt: {} };
    if (!S().xmas.adventAmt) S().xmas.adventAmt = {};
    return S().xmas;
  }
  function credit(eur, label) {
    if (preview()) return;
    S().cash += eur;
    S().log.unshift({ t: Date.now(), kind: 'bonus', eur, asset: label });
    G.save(true);
  }
  const party = (n = 140) => { TC.sound('kaching'); TC.confetti(n); };
  const after = () => { if (TC.App) TC.App.after(); };

  /* ---------- 1. Calendrier de l'Avent ---------- */
  X.openAdvent = function (d) {
    const s = xs();
    if (d !== X.day() || d > 24 || s.advent[d]) return;
    s.advent[d] = Date.now(); const amt = X.adventAmt(d); (s.adventAmt || (s.adventAmt = {}))[d] = amt;
    credit(amt, `Calendrier de l'Avent (${d} déc.)`);
    if (!preview()) G.save(true);
    party(d % 6 === 0 ? 200 : 90);
    TC.toast(`🗓️ Case du ${d} décembre${d % 6 === 0 ? ' ⭐ (case bonus ×2)' : ''} : <b>+${fmt.eur(amt)}</b>${preview() ? ' (aperçu)' : ''}`, 'ach', 6000);
    after(); X.open();
  };

  /* ---------- 2. Cadeau sous le sapin ---------- */
  function rollGift() {
    const r = Math.random(), w = wealthNow();
    if (r < 0.03) { const cars = ['clio', 'model3', '911'].concat(w > 1e6 ? ['huracan', 'urus', 'gt3rs'] : [], w > 5e7 ? ['sf90', 'revuelto', 'chiron'] : []); return { kind: 'car', item: cars[(Math.random() * cars.length) | 0] }; }
    if (r < 0.2) return { kind: 'gold', eur: Math.max(25, Math.round(w * (0.002 + Math.random() * 0.006))) };
    return { kind: 'cash', eur: Math.max(Math.round(50 + Math.pow(Math.random(), 2) * 450), Math.round(w * (0.001 + Math.random() * 0.004))) };
  }
  X.openGift = function () {
    const s = xs(); if (!X.isDay(25) || s.gift) return;
    const g = rollGift(); s.gift = g;
    if (!preview()) {
      if (g.kind === 'car') { S().owned.push({ uid: S().nextId++, item: g.item, price: TC.shopById[g.item].price, t: Date.now() }); S().log.unshift({ t: Date.now(), kind: 'bonus', eur: 0, asset: 'Cadeau de Noël : ' + TC.shopById[g.item].model }); }
      else if (g.kind === 'btc' && D.eur('BTC')) { const p = D.eur('BTC'), h = S().holdings.BTC || { qty: 0, cost: 0 }; h.qty += g.eur / p; h.cost += g.eur; S().holdings.BTC = h; S().log.unshift({ t: Date.now(), kind: 'bonus', eur: g.eur, asset: 'Cadeau de Noël en Bitcoin' }); }
      else { S().cash += g.eur; S().log.unshift({ t: Date.now(), kind: 'bonus', eur: g.eur, asset: g.kind === 'gold' ? 'Cadeau de Noël : lingot d\'or' : 'Cadeau de Noël' }); }
      G.save(true);
    }
    const it = g.kind === 'car' && TC.shopById[g.item];
    const box = $('#xg-box');
    if (box) { box.classList.add('open'); }
    setTimeout(() => {
      party(g.kind === 'car' ? 260 : 160);
      TC.modal(`<div class="center"><div class="big-emoji">${g.kind === 'car' ? it.emoji : g.kind === 'gold' ? '🪙' : '💶'}</div>
        <h2>${g.kind === 'car' ? '🚨 GROS LOT ! 🚨' : 'Joyeux Noël !'}</h2>
        <p>Le Père Noël t'offre <b>${g.kind === 'car' ? it.brand + ' ' + it.model : g.kind === 'gold' ? 'un lingot d\'or de ' + fmt.eur(g.eur) : fmt.eur(g.eur)}</b>${preview() ? ' (aperçu : rien n\'est crédité)' : ''} 🎁</p>
        ${g.kind === 'car' ? '<p>Elle t\'attend dans ta Collection.</p>' : g.kind === 'gold' ? '<p>Il a été ajouté tout de suite à ton cash.</p>' : ''}
        <div class="modal-actions"><button class="btn btn-gold btn-xl" id="xg-back">Voir l'événement 🎄</button></div></div>`);
      $('#xg-back').onclick = () => X.open();
      after();
    }, 900);
  };

  /* ---------- 3. Père Noël secret ---------- */
  X.santa = async function (uid) {
    const s = xs(); if (!X.isDay(25) || s.santa) return;
    const f = (N.friends || []).find(x => x.uid === uid); if (!f) return;
    if (preview()) { s.santa = f.pseudo; TC.toast('🎅 Aperçu : le cadeau n\'est pas envoyé', 'info'); return X.open(); }
    try { await N.santaGift(f, SANTA); s.santa = f.pseudo; G.save(true); party(80); TC.toast(`🎅 Tu as offert ${fmt.eur(SANTA)} à ${esc(f.pseudo)} (c'est le Père Noël qui paie !)`, 'ok', 6000); X.open(); }
    catch (e) { TC.toast('⛔ ' + N.errMsg(e), 'bad'); }
  };

  /* ---------- 4. Course de Noël ---------- */
  X.raceGain = function () {
    if (preview() || !TC.season.noel) return null;
    const d = X.day(), s = xs();
    if (d < 1 || d > 24) return null; // classement figé après le 24
    if (s.start == null) { s.start = G.netWorth(); G.save(); }
    return Math.round((G.netWorth() - s.start) * 100) / 100;
  };

  /* ---------- 7. Pari spécial du 25 : pile ou face de Noël (résultat tout de suite) ---------- */
  X.placeBet = async function (dir, stake) {
    const s = xs(); stake = +stake;
    if (!X.isDay(25) || s.bet) return;
    if (!(stake >= 1)) return TC.toast('Mise minimum : 1 €', 'bad');
    if (stake > S().cash) return TC.toast('Cash insuffisant', 'bad');
    if (preview()) return TC.toast('Aperçu : pari non enregistré', 'info');
    const flip = Math.random() < 0.5 ? 'up' : 'down', win = flip === dir, pay = win ? stake * BET_X : 0;
    S().cash += pay - stake;
    s.bet = { dir, stake, flip, result: win ? 'win' : 'lose', at: Date.now() };
    if (win) S().stats.betsWon++; else S().stats.betsLost++;
    S().log.unshift({ t: Date.now(), kind: 'bonus', eur: Math.abs(pay - stake), asset: win ? 'Pari de Noël gagné' : 'Pari de Noël perdu' });
    G.save(true); TC.sound(win ? 'win' : 'lose'); if (win) party();
    TC.toast(win ? `🎄 ${flip === 'up' ? '🌟 Étoile' : '❄️ Flocon'} ! Pari gagné : <b>+${fmt.eur(stake * BET_X)}</b>` : `🎄 ${flip === 'up' ? '🌟 Étoile' : '❄️ Flocon'}… pari perdu.`, win ? 'ach' : 'bad', 7000); after(); X.open();
  };
  // anciens paris sur le Bitcoin (plus de cours) : la mise est simplement remboursée
  async function resolveBet() {
    const s = preview() ? null : (S().xmas && S().xmas.year === year() ? S().xmas : null);
    const b = s && s.bet; if (!b || b.result || b.start == null || Date.now() < b.end) return;
    b.result = 'push'; S().cash += b.stake; G.save(true); TC.toast('🎄 Pari de Noël annulé (le Bitcoin n\'est plus dans le jeu) : mise remboursée.', 'info', 7000); after();
  }

  /* ---------- Fenêtre de l'événement ---------- */
  X.open = async function () {
    if (!TC.season.noel) return;
    const d = X.day(), s = xs();
    let html = `<h2>🎄 Événement de Noël</h2>${preview() ? `<div class="nbox warn">👀 Aperçu du ${d} décembre : rien n'est crédité. Change le jour avec <b>?theme=noel&jour=25</b>.</div>` : ''}`;
    // calendrier
    if (d > 24) { const n = Object.keys(s.advent).length; html += `<div class="nbox">🗓️ Calendrier de l'Avent terminé : <b>${n}/24</b> case(s) ouverte(s), ${fmt.eur(Object.keys(s.advent).reduce((t, k) => t + ((s.adventAmt || {})[k] || ADVENT(+k)), 0))} gagnés.</div>`; }
    else html += `<h4>🗓️ Calendrier de l'Avent</h4><div class="advent">${Array.from({ length: 24 }, (_, i) => {
      const n = i + 1, opened = s.advent[n], today = n === d && !opened, past = n < d && !opened;
      return `<button class="adv ${opened ? 'done' : today ? 'today' : past ? 'missed' : 'locked'}" ${today ? `data-adv="${n}"` : 'disabled'}>
        <b>${n}${n % 6 === 0 ? ' ⭐' : ''}</b><i>${opened ? '✅' : today ? '🎁' : past ? '✖' : '🔒'}</i><small>${opened ? fmt.eur((s.adventAmt || {})[n] || ADVENT(n)) : today ? '≈ ' + fmt.eur(X.adventAmt(n)) : (n * 0.02 * (n % 6 === 0 ? 2 : 1)).toFixed(2).replace('.', ',') + ' %'}</small></button>`;
    }).join('')}</div><p class="hint">Une case par jour du 1er au 24 : elle rapporte <b>un pourcentage de ta fortune</b> (0,02 % × le numéro du jour, <b>×2 les jours ⭐ 6, 12, 18 et 24</b>) et au moins 5 € × le jour. Case manquée = perdue !</p>`;
    // le 25
    if (d === 25) {
      html += `<h4>🎁 Le cadeau sous le sapin</h4>` + (s.gift
        ? `<div class="nbox ok">Déjà ouvert : ${s.gift.kind === 'car' ? TC.shopById[s.gift.item].brand + ' ' + TC.shopById[s.gift.item].model + ' 🚗' : fmt.eur(s.gift.eur) + (s.gift.kind === 'gold' ? ' (lingot d\'or)' : '')}</div>`
        : `<div class="xgift"><div id="xg-box" class="xg-box">🎁</div><button class="btn btn-gold btn-xl" data-x="gift">Ouvrir mon cadeau</button><small>Cash selon ta fortune, lingot d'or… ou 3 chances sur 100 de gagner une voiture de luxe !</small></div>`);
      const fr = N.friends || [];
      html += `<h4>🎅 Père Noël secret</h4>` + (s.santa ? `<div class="nbox ok">Tu as offert ${fmt.eur(SANTA)} à <b>${esc(s.santa)}</b>. Merci Père Noël !</div>`
        : !N.user ? `<div class="nbox">Connecte-toi (onglet Amis) pour offrir ${fmt.eur(SANTA)} à un ami, gratuitement.</div>`
        : !fr.length ? `<div class="nbox">Ajoute un ami pour lui offrir ${fmt.eur(SANTA)} gratuitement.</div>`
        : `<div class="nbox">Offre <b>${fmt.eur(SANTA)}</b> à un ami : c'est le Père Noël qui paie, pas toi ! (une seule fois)</div><div class="xsanta"><select id="x-friend" class="sel">${fr.map(f => `<option value="${f.uid}">${esc(f.avatar || '')} ${esc(f.pseudo)}</option>`).join('')}</select><button class="btn btn-gold" data-x="santa">Offrir 🎅</button></div>`);
      const b = s.bet;
      html += `<h4>🎲 Pari de Noël : pile ou face (gain x${BET_X})</h4>` + (b
        ? `<div class="nbox">${b.dir === 'up' ? '🌟 Étoile' : '❄️ Flocon'} · mise ${fmt.eur(b.stake)} · tirage : ${b.flip === 'up' ? '🌟 Étoile' : b.flip === 'down' ? '❄️ Flocon' : '—'} : <b class="${b.result === 'win' ? 'up' : 'down'}">${b.result === 'win' ? 'gagné +' + fmt.eur(b.stake * BET_X) : b.result === 'push' ? 'remboursé' : 'perdu'}</b></div>`
        : `<div class="nbox">Étoile ou Flocon ? Une chance sur deux, résultat immédiat, gain <b>x${BET_X}</b>. Un seul pari.</div>
          <div class="inp"><input id="x-stake" type="number" min="1" step="any" inputmode="decimal" placeholder="Mise"><span>€</span></div>
          <div class="bet-btns"><button class="btn btn-buy" data-x="up">🌟 Étoile</button><button class="btn btn-sell" data-x="down">❄️ Flocon</button></div>`);
      html += `<h4>🛷 Édition limitée</h4><div class="nbox">Le <b>Traîneau du Père Noël</b> est en vente aujourd'hui seulement (Boutique → Luxe, ${fmt.eur(TC.shopById.traineau.price)}).</div><button class="btn" data-x="shop">Voir le traîneau</button>`;
    } else if (d < 25) {
      html += `<h4>🎅 Le 25 décembre</h4><div class="nbox">Cadeau sous le sapin, Père Noël secret entre amis, pile ou face de Noël x${BET_X} et le Traîneau du Père Noël en édition limitée. Reviens le 25 !</div>`;
    }
    // course
    html += `<h4>🏆 Course de Noël ${d <= 24 ? '(jusqu\'au 24)' : '(terminée)'}</h4><p class="hint">Le plus gros gain depuis le 1er décembre devient <b>Champion de Noël 🏆🎄</b> dans le classement.</p>`;
    const g = X.raceGain(); if (g != null) html += `<div class="nbox">Ton gain de décembre : <b class="${g >= 0 ? 'up' : 'down'}">${g >= 0 ? '+' : ''}${fmt.eur(g)}</b></div>`;
    html += `<div id="x-race" class="board"><div class="empty">${N.user ? 'Chargement…' : 'Connecte-toi pour participer au classement.'}</div></div>`;
    const md = TC.modal(`<div class="xmas-hub">${html}</div>`, { cls: 'wide' });
    md.el.querySelector('.modal-card').addEventListener('click', e => {
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.dataset.adv) return X.openAdvent(+btn.dataset.adv);
      const a = btn.dataset.x;
      if (a === 'gift') return X.openGift();
      if (a === 'santa') return X.santa($('#x-friend').value);
      if (a === 'up' || a === 'down') return X.placeBet(a, $('#x-stake').value);
      if (a === 'shop') { md.close(); UI.shopType = 'luxury'; TC.App.setTab('shop'); }
    });
    if (N.user && N.loadXmasBoard) {
      try {
        const rows = await N.loadXmasBoard(); const el = $('#x-race'); if (!el) return;
        el.innerHTML = rows.length ? rows.map((r, i) => `<div class="brow ${r.uid === N.user.uid ? 'me' : ''}"><span class="pos">${['🥇', '🥈', '🥉'][i] || i + 1}</span>${TC.Style.avatar(r, 's')}<b>${esc(r.pseudo || '')}${TC.Style.badge(r)}</b><small></small><span class="bnw ${r.xmasGain >= 0 ? 'up' : 'down'}">${r.xmasGain >= 0 ? '+' : ''}${fmt.eur(r.xmasGain || 0, true)}</span></div>`).join('') : '<div class="empty">Personne encore : sois le premier !</div>';
      } catch (e) { const el = $('#x-race'); if (el) el.innerHTML = '<div class="empty">Classement indisponible</div>'; }
    }
  };
  const UI = TC.UI;

  /* ---------- Démarrage ---------- */
  function init() {
    if (!TC.season.noel) return;
    const d = X.day(), s = xs();
    const gtaEl = $('#gta'); if (gtaEl) { gtaEl.classList.add('clickable'); gtaEl.addEventListener('click', () => X.open()); }
    if (d === 25 && !preview() && !s.played25) { s.played25 = true; G.save(true); setTimeout(after, 500); }
    if (d >= 1 && d <= 24 && !s.advent[d]) {
      if (gtaEl) gtaEl.classList.add('pulse');
      setTimeout(() => TC.toast('🗓️ Ta case du calendrier de l\'Avent t\'attend ! Touche le bandeau en haut.', 'ach', 7000), 4500);
    }
    if (d === 25 && !s.gift) setTimeout(function tryOpen() { if ($('#modal').classList.contains('open')) return setTimeout(tryOpen, 3000); X.open(); }, 3500);
    setTimeout(resolveBet, 8000); setInterval(resolveBet, 60000);
    N.on(t => { if (t === 'linked' && N.loadXmasBoard) N.loadXmasBoard().then(() => { if (UI.tab === 'social' && TC.Social) TC.Social.render(); }).catch(() => { }); });
  }
  init();
})();
