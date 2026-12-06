/* Trad Center — objectif 100 joueurs : une fois par jour, un pop-up invite à partager le jeu
 * (compteur de joueurs, barre de progression, lien d'invitation). Une notification quotidienne est
 * envoyée par le serveur (scripts/notify.mjs). À 100 joueurs : grosse surprise.
 */
(function () {
  const { $, esc, fmt } = TC;
  const G = TC.Game, N = TC.Net, S = () => G.state;
  const SH = TC.Share = { GOAL: 100 };
  // récompenses de partage, validées à la main par le créateur (mode créateur → Demandes de récompense)
  // Système v2 : le créateur valide la capture (20 % tout de suite), les 80 % restants sont versés automatiquement dès qu'un NOUVEAU joueur
  // s'inscrit avec ton lien dans les 7 jours après ta publication. Plus de « story privée » : elle ne rapporte rien et ne peut pas être vérifiée.
  SH.REWARDS = {
    snap_pub: { e: '👻', label: 'Story Snap publique', eur: 40e6 },
    insta: { e: '📸', label: 'Story ou post Instagram public', eur: 40e6 },
    tiktok: { e: '🎵', label: 'Vidéo TikTok publique', eur: 80e6 },
    whatsapp: { e: '💬', label: 'Statut WhatsApp', eur: 20e6 },
  };
  SH.PART = 0.2;
  const bigE = v => v >= 1e9 ? (v / 1e9) + ' Md€' : v >= 1e6 ? (v / 1e6) + ' M€' : fmt.eur(v);
  const mkCode = () => 'TC-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  // capture d'écran obligatoire, réduite (≈ 700 px, JPEG) pour rester légère
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const k = Math.min(1, 700 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.62)); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Image illisible')); };
      img.src = url;
    });
  }
  function askProof(r, code) {
    return new Promise(resolve => {
      let data = null, done = false;
      const md = TC.modal(`<h2>${r.e} ${r.label}</h2><div class="modal-body">
        <p>Récompense : <b>${bigE(r.eur)}</b> (${Math.round(SH.PART * 100)} % après vérification, le reste quand <b>un nouveau joueur s'inscrit avec ton lien</b>).</p>
        <div class="nbox warn">1️⃣ Écris ce code dans ta publication : <b style="font-size:1.4rem;letter-spacing:2px">${code}</b><br>2️⃣ Mets ton <b>lien d'invitation</b> ou le nom du jeu.<br>3️⃣ La publication doit être <b>PUBLIQUE</b> (pas « moi seul » ni « amis proches »).<br>4️⃣ Fais une <b>capture</b> où l'on voit le <b>code</b>, que c'est <b>public</b> (🌍 ou compteur de vues) et l'heure.</div>
        <label class="pf-pick"><input type="file" accept="image/*" id="pf-file"><span id="pf-txt">📷 Choisir la capture d'écran</span></label>
        <img id="pf-img" class="pf-img" alt="" hidden>
        <p class="hint">Une demande par jour pour chaque type. Captures sans le code, privées ou réutilisées : refusées. Sans nouveau joueur inscrit, tu ne reçois que ${Math.round(SH.PART * 100)} %.</p>
        <div class="modal-actions"><button class="btn btn-ghost" data-close>Annuler</button><button class="btn btn-gold" id="pf-ok" disabled>Envoyer ma demande</button></div></div>`, { onClose: () => { if (!done) resolve(null); } });
      md.el.querySelector('#pf-file').onchange = async e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        try { data = await shrink(f); const im = md.el.querySelector('#pf-img'); im.src = data; im.hidden = false; md.el.querySelector('#pf-txt').textContent = '📷 Changer de capture'; md.el.querySelector('#pf-ok').disabled = false; }
        catch (x) { TC.toast('Impossible de lire cette image', 'bad'); }
      };
      md.el.querySelector('#pf-ok').onclick = () => { done = true; md.close(); resolve(data); };
    });
  }
  // suivi des demandes : appelé quand le créateur valide (ok) ou refuse (no)
  SH.decided = function (claimId, ok) {
    const m = (S().myClaims || []).find(x => x.id === claimId); if (!m) return;
    m.status = ok ? 'ok' : 'no';
    if (!ok && S().claimDay) delete S().claimDay[m.kind]; // refusée : on peut renvoyer une capture tout de suite
    G.save(true); SH.chip();
  };
  const ST = { wait: '⏳ en attente', ok: '✅ payée', no: '❌ refusée' };
  SH.myClaimsHtml = () => { const L = (S().myClaims || []).slice(0, 6); return L.length ? `<div class="sh-mine"><b>Mes demandes</b>${L.map(m => { const r = SH.REWARDS[m.kind] || {}; return `<div class="${m.status}"><span>${r.e || ''} ${r.label || m.kind} · ${new Date(m.at).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}</span><b>${fmt.eur(m.eur, true)} ${ST[m.status] || ''}</b></div>`; }).join('')}${L.some(m => m.status === 'no') ? '<small>Refusée ? Tu peux renvoyer une meilleure capture (on doit voir le jeu et ton nom).</small>' : ''}</div>` : ''; };
  // encart pour l'onglet Amis
  SH.block = () => !SH.claimOpen() || !N || !N.user ? '' : `<div class="panel sh-panel"><h3>📣 Gagne de l'argent en partageant <small>jusqu'au 31 décembre</small></h3>
    <div class="sh-claims">${Object.entries(SH.REWARDS).map(([k, r]) => `<button class="btn btn-sm" data-claim="${k}">${r.e} ${r.label} : <b>jusqu'à ${bigE(r.eur)}</b></button>`).join('')}</div>
    <small class="muted">Publie le jeu <b>en public</b> avec ton code, fais une capture, puis touche le bouton. 20 % tout de suite, le reste quand un nouveau joueur s'inscrit avec ton lien.</small>${SH.myClaimsHtml()}</div>`;
  // petit bouton toujours visible jusqu'à dimanche
  SH.chip = function () {
    let c = document.getElementById('sh-chip');
    if (!SH.claimOpen() || !N || !N.user || document.body.classList.contains('gated')) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('button'); c.id = 'sh-chip'; c.onclick = () => SH.popup(true); document.body.appendChild(c); }
    const wait = (S().myClaims || []).filter(m => m.status === 'wait').length;
    c.innerHTML = wait ? `⏳ ${wait} demande${wait > 1 ? 's' : ''} en attente` : '📣 Partage public = <b>jusqu\'à 80 M€</b>';
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-claim]'); if (b && !b.closest('.modal')) SH.claim(b.dataset.claim); });
  SH.CLAIM_END = Date.parse('2026-12-31T23:59:59+01:00'); // offre valable jusqu'au 31 décembre au soir
  SH.claimOpen = () => Date.now() <= SH.CLAIM_END;
  SH.claim = async function (kind) {
    if (!SH.claimOpen()) return TC.toast('📣 L\'offre de partage est terminée (elle durait jusqu\'au 31 décembre).', 'info', 5000);
    const r = SH.REWARDS[kind]; if (!r || !N || !N.user || !N.profile) return TC.toast('Connecte-toi pour réclamer', 'bad');
    const day = S().claimDay || (S().claimDay = {});
    if (day[kind] === today()) return TC.toast(`Tu as déjà réclamé « ${r.label} » aujourd'hui. Reviens demain !`, 'info', 5000);
    const code = mkCode(), proof = await askProof(r, code); if (!proof) return;
    const part = Math.round(r.eur * SH.PART), c = { id: Math.random().toString(36).slice(2, 12), kind, eur: part, total: r.eur, code, at: Date.now(), proof: true };
    // la capture est rangée dans la sauvegarde privée (lisible seulement par le joueur et le créateur)
    const pr = S().proofs || (S().proofs = {}); pr[c.id] = proof;
    Object.keys(pr).sort().slice(0, Math.max(0, Object.keys(pr).length - 4)).forEach(k => delete pr[k]); // garder les 4 dernières
    G.save(true); if (N.flush) await N.flush();
    const list = (N.profile.shareClaims || []).filter(x => Date.now() - x.at < 14 * 86400000).slice(-19).concat(c);
    try { await N.db().collection('users').doc(N.user.uid).update({ shareClaims: list, updatedAt: Date.now() }); N.profile.shareClaims = list; }
    catch (e) { return TC.toast(N.errMsg(e), 'bad'); }
    day[kind] = today();
    (S().myClaims || (S().myClaims = [])).unshift({ id: c.id, kind, eur: part, total: r.eur, code, at: c.at, status: 'wait' }); S().myClaims.length = Math.min(S().myClaims.length, 20);
    G.save(true); SH.chip();
    N.notifyPlayer(TC.ADMIN_UID, 'claim', { label: r.label, eur: part });
    TC.sound('ach'); TC.toast(`📣 Demande envoyée (code ${code}) : ${bigE(part)} dès que le créateur a vérifié, puis ${bigE(r.eur - part)} quand un nouveau joueur s'inscrit avec ton lien !`, 'ok', 9000);
  };
  // bonus : 80 % versés quand un vrai nouveau joueur s'est inscrit avec ton lien dans les 7 jours après ta demande validée
  SH.bonusCheck = function () {
    if (!N || !N.user || !G.state || !S().owned) return;
    const refs = (N.referrals || []).filter(x => x.real), list = S().myClaims || []; let paid = 0;
    list.forEach(m => {
      if (m.status !== 'ok' || m.bonusPaid || !m.total || m.total <= m.eur) return;
      if (!refs.some(x => x.at >= m.at && x.at <= m.at + 7 * 86400000)) return;
      const bonus = m.total - m.eur; m.bonusPaid = Date.now(); S().cash += bonus; if (TC.Weekly) TC.Weekly.flow(bonus);
      S().log.unshift({ t: Date.now(), kind: 'bonus', eur: bonus, asset: '📣 Bonus de partage (nouveau joueur inscrit)' }); paid += bonus;
    });
    if (paid) { G.save(true); TC.sound && TC.sound('kaching'); TC.confetti && TC.confetti(120); TC.toast(`📣 Un nouveau joueur s'est inscrit grâce à toi : bonus de partage <b>+${bigE(paid)}</b> !`, 'ach', 8000); if (TC.App) TC.App.after(); }
  };
  if (N && N.on) N.on(t => { if (t === 'change' || t === 'linked' || t === 'referral') setTimeout(SH.bonusCheck, 800); });
  setInterval(() => { if (!document.hidden) SH.bonusCheck(); }, 10 * 60000);
  const today = () => new Date().toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });

  SH.count = async function () {
    const c = S().playerCount;
    if (c && Date.now() - c.at < 6 * 3600000) return c.n;
    let n;
    try { // comptage côté serveur : ~1 lecture au lieu d'une par joueur
      const all = await N.db().collection('users').count().get(), bots = await N.db().collection('users').where('bot', '==', true).count().get();
      n = all.data().count - bots.data().count;
    } catch (e) { const snap = await N.db().collection('users').get(); n = snap.docs.filter(d => !d.data().bot).length; }
    S().playerCount = { n, at: Date.now() }; G.save();
    return n;
  };
  SH.share = async function () {
    const link = N && N.user && N.inviteLink ? N.inviteLink() : location.origin + location.pathname;
    const text = '🚀 Viens jouer à Trad Center : pars de 10 €, trouve un métier, voyage aux Alpes, chasse, adopte un animal et achète des Lamborghini ! On vise 100 joueurs pour débloquer une grosse surprise 🎁';
    try { if (navigator.share) { await navigator.share({ title: 'Trad Center', text, url: link }); return true; } } catch (e) { if (e && e.name === 'AbortError') return false; }
    try { await navigator.clipboard.writeText(text + ' ' + link); TC.toast('📋 Lien copié : colle-le à tes amis !', 'ok'); return true; } catch (e) { prompt('Copie ce lien et envoie-le à tes amis :', link); return true; }
  };
  SH.popup = async function (force) {
    let n = null; try { n = await SH.count(); } catch (e) { }
    const pct = n != null ? Math.min(100, n / SH.GOAL * 100) : 0, done = n != null && n >= SH.GOAL;
    const md = TC.modal(`<div class="center sh-pop"><div class="big-emoji">${done ? '🎉' : '🎁'}</div>
      <h2>${done ? 'On est 100 !' : 'Objectif : 100 joueurs'}</h2>
      <p>${done ? 'La grosse surprise arrive… reste connecté 👀' : `À <b>100 joueurs</b>, une <b>grosse surprise</b> est débloquée pour tout le monde !`}</p>
      ${n != null ? `<div class="sh-bar"><i style="width:${pct.toFixed(1)}%"></i><span>${n} / ${SH.GOAL} joueurs</span></div>` : ''}
      ${!done && n != null ? `<p class="muted">Plus que <b>${SH.GOAL - n}</b> joueur${SH.GOAL - n > 1 ? 's' : ''} !</p>` : ''}
      <p class="sh-bonus">🤝 Et toi, tu gagnes <b>+${fmt.eur((N && N.REF_BONUS) || 20)}</b> pour chaque ami qui s'inscrit avec ton lien.</p>
      ${SH.claimOpen() ? `<div class="sh-claims"><b>📣 Gagne de l'argent en partageant</b><small class="sh-end">⏳ Jusqu'à <b>dimanche 15 novembre</b> au soir</small>${Object.entries(SH.REWARDS).map(([k, r]) => `<button class="btn btn-sm" data-claim="${k}">${r.e} ${r.label} : <b>+${fmt.eur(r.eur, true)}</b></button>`).join('')}
        <small class="muted">Poste le jeu, puis touche le bouton correspondant. Le créateur vérifie et te verse l'argent.</small>${SH.myClaimsHtml()}</div>` : ''}
      <div class="modal-actions"><button class="btn btn-ghost" data-close>Plus tard</button><button class="btn btn-gold btn-xl" id="sh-go">📤 Partager le jeu</button></div></div>`);
    md.el.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { md.close(); SH.claim(b.dataset.claim); });
    md.el.querySelector('#sh-go').onclick = async () => { if (await SH.share()) { md.close(); S().shareCount = (S().shareCount || 0) + 1; G.save(); } };
  };
  // une fois par jour, quand rien d'autre n'est ouvert
  function maybe() {
    if (!N || !N.user || !N.profile || S().sharePop === today()) return;
    if ($('#modal').classList.contains('open') || $('#teddy') || $('#quiz') || document.body.classList.contains('gated') || document.hidden) return setTimeout(maybe, 15000);
    S().sharePop = today(); G.save(); SH.popup();
  }
  const fromPush = new URLSearchParams(location.search).get('share'); // ouvert depuis la notification
  if (N && N.on) N.on(t => { if (t === 'linked') { if (fromPush) { S().sharePop = today(); setTimeout(() => SH.popup(true), 1500); } else setTimeout(maybe, 25000); } });
  setInterval(maybe, 30 * 60000);
  if (N && N.on) N.on(t => { if (t === 'linked' || t === 'change') SH.chip(); });
  setInterval(() => { if (!document.hidden) SH.chip(); }, 5 * 60000);
  document.addEventListener('click', e => { if (e.target.closest('[data-sharepop]')) SH.popup(true); });
})();
