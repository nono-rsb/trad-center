/* Trad Center — mode en ligne : comptes e-mail, sauvegarde cloud, amis, envois d'argent / crypto, classement.
 * Backend : Firebase Authentication + Cloud Firestore (voir js/config.js et firebase/firestore.rules).
 */
(function () {
  const N = TC.Net = {
    enabled: !!TC.FIREBASE, ready: false, user: null, profile: null, needPseudo: false,
    friends: [], incoming: [], outgoing: [], board: null, boardScope: 'week', error: null,
  };
  const G = TC.Game;
  const subs = [];
  N.on = f => subs.push(f);
  const emit = (type, data) => subs.forEach(f => { try { f(type, data); } catch (e) { console.error(e); } });
  N.AVATARS = ['🦁', '🐺', '🦊', '🐯', '🦈', '🐋', '🐉', '🦅', '🐂', '🐎', '👑', '💎', '🚀', '🔥', '😎', '🤑', '🐸', '🐶', '🐱', '🦄'];

  let auth = null, db = null, unsubs = [], syncT = null, linked = false;
  const pairId = (a, b) => a < b ? a + '_' + b : b + '_' + a;
  // Pseudo affiché : lettres (accents compris), chiffres et _ ; identifiant unique : sans accents, en minuscules
  const PSEUDO_RE = /^[\p{L}0-9_]{3,16}$/u;
  const KEY_RE = /^[a-z0-9_]{3,16}$/;
  const keyOf = p => (p || '').trim().replace(/^@/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[œ]/gi, 'oe').replace(/[æ]/gi, 'ae').replace(/ß/g, 'ss').toLowerCase();
  const PSEUDO_ERR = 'Pseudo : 3 à 16 caractères, lettres, chiffres ou _ (pas d\'espace ni de symbole).';
  function checkPseudo(p) {
    p = (p || '').trim().replace(/\s+/g, '_');
    if (!PSEUDO_RE.test(p) || !KEY_RE.test(keyOf(p))) throw userErr(PSEUDO_ERR);
    return p;
  }
  N.keyOf = keyOf;
  // Profil tel qu'affiché : un pseudo changé (displayName) remplace le pseudo d'origine
  const prof = (id, data) => Object.assign({ uid: id }, data, { pseudo: (data && data.displayName) || (data && data.pseudo) });
  N.prof = prof;
  N.db = () => db;
  // Demande au serveur de notifications de prévenir un autre joueur (même appli fermée).
  // Le message est rangé dans la « boîte d'envoi » de son propre profil ; le serveur rédige le texte lui-même.
  N.notifyPlayer = async function (to, kind, extra) {
    if (!db || !N.user) return;
    try {
      const ref = db.collection('users').doc(N.user.uid);
      const snap = await ref.get();
      const now = Date.now();
      const box = ((snap.exists && snap.data().outbox) || []).filter(m => now - m.at < 24 * 3600000).slice(-29);
      box.push(Object.assign({ id: Math.random().toString(36).slice(2, 12), to, kind, at: now }, extra || {}));
      await ref.update({ outbox: box, updatedAt: now });
    } catch (e) { console.warn('notify', e); }
  };
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('script ' + src)); document.head.appendChild(s); });
  }

  N.errMsg = function (e) {
    const c = (e && (e.code || e.message)) || '';
    const M = {
      'auth/email-already-in-use': 'Cette adresse e-mail a déjà un compte. Connectez-vous.',
      'auth/invalid-email': 'Adresse e-mail invalide.',
      'auth/weak-password': 'Mot de passe trop faible (6 caractères minimum).',
      'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
      'auth/invalid-login-credentials': 'E-mail ou mot de passe incorrect.',
      'auth/wrong-password': 'E-mail ou mot de passe incorrect.',
      'auth/user-not-found': 'Aucun compte avec cette adresse e-mail.',
      'auth/too-many-requests': 'Trop de tentatives. Réessayez dans quelques minutes.',
      'auth/network-request-failed': 'Pas de connexion internet.',
      'auth/missing-password': 'Entrez un mot de passe.',
      'permission-denied': 'Action refusée par le serveur.',
      'unavailable': 'Serveur injoignable, réessayez.',
    };
    for (const k in M) if (c.includes(k)) return M[k];
    return e && e.userMsg ? e.userMsg : 'Erreur : ' + (e && e.message ? e.message : c);
  };
  const userErr = msg => Object.assign(new Error(msg), { userMsg: msg });

  /* ---------------- Initialisation ---------------- */
  N.init = async function () {
    if (!N.enabled) return;
    try {
      if (!window.firebase) {
        await loadScript('js/vendor/firebase/firebase-app-compat.js');
        await loadScript('js/vendor/firebase/firebase-auth-compat.js');
        await loadScript('js/vendor/firebase/firebase-firestore-compat.js');
      }
      firebase.initializeApp(TC.FIREBASE);
      auth = firebase.auth(); db = firebase.firestore();
      auth.languageCode = 'fr';
      if (TC.FIREBASE_EMULATOR) {
        auth.useEmulator('http://' + TC.FIREBASE_EMULATOR + ':9099', { disableWarnings: true });
        db.useEmulator(TC.FIREBASE_EMULATOR, 8080);
      }
      auth.onAuthStateChanged(onAuth);
    } catch (e) {
      console.error(e); N.error = 'Impossible de charger le mode en ligne'; N.ready = true; emit('change');
    }
  };

  async function onAuth(user) {
    unsubs.forEach(u => u()); unsubs = []; linked = false;
    N.user = user; N.profile = null; N.needPseudo = false; N.friends = []; N.incoming = []; N.outgoing = [];
    if (!user) { N.ready = true; emit('change'); return; }
    if (N.creating) { N.ready = true; return; } // l'inscription en cours s'occupe du reste
    try {
      const snap = await db.collection('users').doc(user.uid).get();
      if (!snap.exists) { N.needPseudo = true; N.ready = true; emit('change'); return; }
      N.profile = prof(user.uid, snap.data());
      N.ready = true; emit('change');
      await linkSave();
    } catch (e) { console.error(e); N.error = N.errMsg(e); N.ready = true; emit('change'); }
  }

  /* ---------------- Comptes ---------------- */
  N.pseudoFree = async function (pseudo) {
    const s = await db.collection('usernames').doc(keyOf(pseudo)).get();
    return !s.exists;
  };
  async function createProfile(uid, pseudo, extra) {
    pseudo = checkPseudo(pseudo);
    const lower = keyOf(pseudo);
    const prof = Object.assign({ pseudo, pseudoLower: lower, avatar: N.AVATARS[Math.floor(Math.random() * N.AVATARS.length)], nw: G.netWorth(), rank: G.rank().r[1], items: 0, topItem: null, createdAt: Date.now(), updatedAt: Date.now() }, extra || {});
    const b = db.batch();
    b.set(db.collection('usernames').doc(lower), { uid });
    b.set(db.collection('users').doc(uid), prof);
    try { await b.commit(); } catch (e) {
      if (String(e.code).includes('permission-denied')) throw userErr('Ce pseudo est déjà pris.');
      throw e;
    }
    return prof;
  }
  N.signUp = async function (email, pw, pseudo) {
    pseudo = checkPseudo(pseudo);
    if (!(await N.pseudoFree(pseudo))) throw userErr('Ce pseudo est déjà pris.');
    N.creating = true;
    try {
      const cred = await auth.createUserWithEmailAndPassword(email.trim(), pw);
      try { N.profile = await createProfile(cred.user.uid, pseudo); await applyReferral(); }
      catch (e) { N.needPseudo = true; emit('change'); throw e; }
      N.needPseudo = false;
      try { await cred.user.sendEmailVerification(); } catch (e) { }
      emit('change');
      await linkSave();
    } finally { N.creating = false; }
  };
  N.choosePseudo = async function (pseudo) {
    pseudo = checkPseudo(pseudo);
    if (!(await N.pseudoFree(pseudo))) throw userErr('Ce pseudo est déjà pris.');
    N.profile = await createProfile(N.user.uid, pseudo); await applyReferral();
    N.needPseudo = false; emit('change');
    await linkSave();
  };
  N.signIn = (email, pw) => auth.signInWithEmailAndPassword(email.trim(), pw);
  /* ---------------- Invités : compte en ligne anonyme (sans e-mail) ----------------
   * L'invité apparaît dans les classements et participe au championnat. Il peut ensuite créer son vrai compte
   * (e-mail + mot de passe) : même compte, même partie, rien n'est perdu. */
  N.isGuest = () => !!(N.user && N.user.isAnonymous);
  N.playGuest = async function () {
    if (!auth) throw userErr('Mode en ligne indisponible');
    N.creating = true;
    try {
      const cred = N.user && N.user.isAnonymous ? { user: N.user } : await auth.signInAnonymously();
      const uid = cred.user.uid, have = await db.collection('users').doc(uid).get();
      if (have.exists) N.profile = prof(uid, have.data());
      else {
        for (let i = 0; i < 6 && !N.profile; i++) {
          const p = 'Invité' + Math.floor(1000 + Math.random() * 9000);
          if (!(await N.pseudoFree(p))) continue;
          try { N.profile = Object.assign({ uid }, await createProfile(uid, p, { guest: true })); } catch (e) { if (!/pris/.test(e.message || '')) throw e; }
        }
        if (!N.profile) throw userErr('Impossible de créer le compte invité, réessaie.');
      }
      N.needPseudo = false; N.ready = true; emit('change');
      await linkSave();
    } finally { N.creating = false; }
  };
  N.upgradeGuest = async function (email, pw) {
    if (!N.isGuest()) throw userErr('Tu as déjà un compte.');
    const cred = firebase.auth.EmailAuthProvider.credential(String(email || '').trim(), pw);
    await auth.currentUser.linkWithCredential(cred); // même compte : la partie, l'argent et les amis sont gardés
    await db.collection('users').doc(N.user.uid).update({ guest: false, updatedAt: Date.now() });
    N.user = auth.currentUser; if (N.profile) N.profile.guest = false;
    try { await N.user.sendEmailVerification(); } catch (e) { }
    try { localStorage.removeItem('tradcenter.guest'); } catch (e) { }
    emit('change');
  };
  N.resetPassword = email => auth.sendPasswordResetEmail(email.trim());
  // Changer de mot de passe : Firebase demande de confirmer l'ancien juste avant
  N.changePassword = async function (current, next) {
    if (!N.user || !N.user.email) throw userErr('Connecte-toi d\'abord.');
    if (!next || next.length < 6) throw userErr('Le nouveau mot de passe doit faire au moins 6 caractères.');
    const cred = firebase.auth.EmailAuthProvider.credential(N.user.email, current || '');
    await N.user.reauthenticateWithCredential(cred);
    await N.user.updatePassword(next);
  };
  N.resendVerification = () => N.user.sendEmailVerification();
  N.refreshUser = async () => { await N.user.reload(); N.user = auth.currentUser; emit('change'); };
  // Supprimer son compte (RGPD) : partie, amis, demandes, pseudo réservé et e-mail effacés ;
  // le profil public est anonymisé (« Compte supprimé ») et retiré des classements.
  N.deleteAccount = async function (password) {
    if (!N.user || !N.user.email) throw userErr('Connecte-toi d\'abord.');
    const cred = firebase.auth.EmailAuthProvider.credential(N.user.email, password || '');
    try { await N.user.reauthenticateWithCredential(cred); } catch (e) { throw userErr('Mot de passe incorrect.'); }
    const uid = N.user.uid, p = N.profile || {};
    if (TC.Clan && p.clanId) { try { await TC.Clan.leave(); } catch (e) { } }
    const safe = async f => { try { await f(); } catch (e) { console.warn('suppression', e); } };
    await safe(() => db.collection('saves').doc(uid).delete());
    for (const f of (N.friends || [])) await safe(() => db.collection('friendships').doc(pairId(uid, f.uid)).delete());
    for (const r of (N.incoming || []).concat(N.outgoing || [])) await safe(() => db.collection('friendRequests').doc(r.id).delete());
    for (const k of [...new Set([p.nameKey, p.pseudoLower].filter(Boolean))]) await safe(() => db.collection('usernames').doc(k).delete());
    await safe(() => db.collection('users').doc(uid).update({ deleted: true, displayName: 'Compte supprimé', avatar: '👤', nw: 0, rank: '', items: 0, topItem: null, push: {}, devs: [], outbox: [], look: {}, plusUntil: 0, city: null, clanId: null, clanTag: null, clanDef: null, shareClaims: null, plusGiftTo: [], plusGifts: {}, drop: null, speech: null, updatedAt: Date.now() }));
    linked = false;
    await N.user.delete();
    try { localStorage.removeItem('tradcenter.guest'); } catch (e) { }
    G.reset(false); location.reload();
  };
  N.signOut = async function () {
    await N.flush();
    await auth.signOut();
    G.reset(false); // l'appareil repart sur une partie invité ; la partie du compte reste en ligne
    location.reload();
  };
  // Changer de pseudo : le nouveau nom est réservé dans « usernames » (unique), puis l'ancien est libéré.
  // Le pseudo d'origine du profil ne change pas (règles Firestore) : le nouveau va dans displayName.
  N.PSEUDO_COOLDOWN = 24 * 3600000;
  N.changePseudo = async function (p) {
    p = checkPseudo(p);
    const uid = N.user.uid, key = keyOf(p);
    const oldKey = N.profile.nameKey || N.profile.pseudoLower;
    if (p === N.profile.pseudo) throw userErr('C\'est déjà ton pseudo.');
    const last = N.profile.pseudoChangedAt || 0;
    const forced = TC.Admin && ((TC.Admin.botBlocked && (TC.Admin.botBlocked(uid) || {}).need === 'pseudo') || ((TC.Admin.bans || {})[uid] || {}).need === 'pseudo'); // pseudo refusé (robot ou créateur) : pas d'attente
    if (!forced && Date.now() - last < N.PSEUDO_COOLDOWN) throw userErr('Tu pourras rechanger de pseudo dans ' + TC.fmt.dur(N.PSEUDO_COOLDOWN - (Date.now() - last)) + '.');
    const ref = db.collection('users').doc(uid);
    if (key !== oldKey) {
      try { await db.collection('usernames').doc(key).set({ uid }); } // échoue si le pseudo appartient déjà à quelqu'un
      catch (e) { if (String(e.code).includes('permission-denied')) throw userErr('Ce pseudo est déjà pris.'); throw e; }
      try { await ref.update({ displayName: p, nameKey: key, pseudoChangedAt: Date.now(), updatedAt: Date.now() }); }
      catch (e) { await db.collection('usernames').doc(key).delete().catch(() => { }); throw e; }
      if (oldKey) await db.collection('usernames').doc(oldKey).delete().catch(() => { });
    } else {
      await ref.update({ displayName: p, pseudoChangedAt: Date.now(), updatedAt: Date.now() }); // même nom, accents ou majuscules
    }
    Object.assign(N.profile, { pseudo: p, displayName: p, nameKey: key, pseudoChangedAt: Date.now() });
    emit('change');
  };

  N.setAvatar = async function (a) {
    await db.collection('users').doc(N.user.uid).update({ avatar: a, updatedAt: Date.now() });
    N.profile.avatar = a; emit('change');
  };

  /* ---------------- Sauvegarde cloud ---------------- */
  function pristine(s) { return !s.log.length && !s.owned.length && Math.abs(s.cash - G.START_CASH) < 1e-9; }
  /* Un seul appareil écrit la partie à la fois. Sinon deux appareils (ou deux onglets, ou le jeu et Trad Banque)
   * écrasent chacun la sauvegarde de l'autre et l'argent fait le yo-yo (ex. 3 M puis 247 000) à chaque rechargement.
   * Chaque page a son identifiant ; avant d'écrire, on vérifie (transaction) que personne d'autre n'a sauvegardé
   * depuis la dernière version connue. Si c'est le cas, cette page se met en pause et propose de reprendre ici. */
  const DEV = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  let knownAt = 0, passive = false, staleCloud = false;
  function goPassive() {
    if (passive) return; passive = true; clearTimeout(syncT); syncT = null; try { sessionStorage.setItem('tc.passive', '1'); } catch (e) { } emit('passive');
    if (document.getElementById('tc-passive')) return;
    const d = document.createElement('div'); d.id = 'tc-passive';
    d.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:rgba(8,4,20,.88);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);padding:20px;font-family:inherit';
    d.innerHTML = '<div style="max-width:420px;text-align:center;color:#fff;background:#1d1433;border:1px solid rgba(255,255,255,.15);border-radius:22px;padding:24px"><div style="font-size:46px">📱💻</div><h2 style="margin:8px 0">Ta partie est ouverte ailleurs</h2><p style="opacity:.85;line-height:1.5">C’est le même compte, ouvert aussi sur un autre appareil, un autre onglet, ou dans Trad Banque. Pour que ton argent ne soit pas écrasé, cette page est en pause ici.<br><br>Ferme le jeu sur l’autre appareil, puis touche « Jouer ici ».</p><button id="tc-passive-go" style="margin-top:10px;padding:12px 22px;border-radius:14px;border:0;font-weight:800;font-size:16px;background:linear-gradient(135deg,#ffd23f,#ff9f1c);color:#2a1a00;cursor:pointer">Jouer ici</button></div>';
    document.body.appendChild(d);
    d.querySelector('#tc-passive-go').onclick = () => location.reload();
  }
  N.isPassive = () => passive;
  // Adopter la version du cloud. On recharge une fois pour tout réafficher, mais jamais en boucle :
  // si on a déjà rechargé plusieurs fois en quelques secondes, on se met en pause au lieu de recharger encore.
  // Renvoie true si la page est en train de se recharger.
  // Une version du cloud n'est adoptée avec rechargement qu'UNE fois par session : si on revient avec la même version
  // (stockage plein, horloges décalées…), on garde la partie en mémoire et on continue sans recharger.
  function applyCloud(state) {
    const key = (N.user ? N.user.uid : '') + ':' + (state.updatedAt || 0);
    let seen = null; try { seen = sessionStorage.getItem('tc.applied'); } catch (e) { }
    G.adopt(state);
    if (seen === key) return false;
    try { sessionStorage.setItem('tc.applied', key); } catch (e) { }
    let n = 0; try { const now = Date.now(); const rec = (JSON.parse(sessionStorage.getItem('tc.reloads') || '[]')).filter(x => now - x < 15000); rec.push(now); sessionStorage.setItem('tc.reloads', JSON.stringify(rec)); n = rec.length; } catch (e) { }
    if (n > 2) { goPassive(); return true; }
    location.reload();
    return true;
  }
  async function linkSave() {
    const uid = N.user.uid; const local = G.state;
    const snap = await db.collection('saves').doc(uid).get();
    if (!snap.exists) {
      if (local.owner && local.owner !== uid) { G.reset(true); }
      G.state.owner = uid; linked = true; G.save(true); await N.flush(); startListeners(); emit('linked'); return;
    }
    const cloud = JSON.parse(snap.data().state);
    const d = snap.data(); cloud.owner = uid; knownAt = d.updatedAt || 0;
    if (local.owner === uid) {
      if ((cloud.updatedAt || 0) > (local.updatedAt || 0) + 1000 && applyCloud(cloud)) return;
    } else if (local.owner || pristine(local)) {
      if (applyCloud(cloud)) return;
    } else {
      const choice = await emitAsk(cloud, local);
      if (choice === 'cloud') return applyCloud(cloud);
      local.owner = uid;
    }
    linked = true; G.save(true); await N.flush(); startListeners(); emit('linked');
  }
  function emitAsk(cloud, local) { return new Promise(res => emit('askSave', { cloud, local, res })); }

  /* Économie du forfait gratuit Firebase (20 000 écritures / jour pour tout le jeu) :
   * la partie part en ligne au plus toutes les 90 s pendant qu'on joue, tout de suite quand on quitte l'appli
   * ou après une action importante (N.flushSoon), et jamais si rien n'a changé. */
  const SYNC_EVERY = 90000, PUB_EVERY = 5 * 60000;
  let lastSave = 0, lastPub = 0, lastJson = '', lastPubKey = '';
  N.queueSync = function () {
    if (!linked || !N.user) return;
    if (syncT) return; // déjà prévue
    syncT = setTimeout(N.flush, Math.max(4000, lastSave + SYNC_EVERY - Date.now()));
  };
  N.flushSoon = function () { // action importante (achat, gain, réglage) : bientôt en ligne, mais pas plus d'une fois toutes les 15 s
    if (!linked || !N.user) return; clearTimeout(syncT);
    syncT = setTimeout(N.flush, Math.max(1500, lastSave + 15000 - Date.now()));
  };
  N.flush = async function () {
    clearTimeout(syncT); syncT = null;
    if (!linked || !N.user || !db || passive) return;
    if (document.hidden && !leaving) return; // page en arrière-plan : elle n'écrit plus (sinon elle écrase la partie jouée sur l'autre appareil)
    const s = G.state; const nw = G.netWorth();
    const top = s.owned.slice().sort((a, b) => b.price - a.price)[0];
    try {
      const json = JSON.stringify(s);
      if (json !== lastJson) {
        const ref = db.collection('saves').doc(N.user.uid), at = Math.max(s.updatedAt || Date.now(), knownAt + 1);
        const ok = await db.runTransaction(async tx => {
          const d = await tx.get(ref), cur = d.exists ? d.data() : null;
          if (cur && cur.dev !== DEV && (cur.updatedAt || 0) > knownAt) return false; // un autre appareil a sauvegardé entre-temps
          tx.set(ref, { state: json, updatedAt: at, nw, dev: DEV }); return true;
        });
        if (!ok) { goPassive(); return; }
        knownAt = at; s.updatedAt = Math.max(s.updatedAt || 0, at); lastJson = json; lastSave = Date.now();
      }
      const pub = { nw, rank: G.rank(nw).r[1], items: s.owned.length, topItem: top ? top.item : null, updatedAt: Date.now() };
      if (TC.Weekly) pub[TC.Weekly.current().field] = TC.Weekly.gain();
      if (TC.Style) { const m = TC.Style.mine(); pub.look = m.look || {}; pub.plusUntil = m.plusUntil || 0; }
      if (TC.Play) { pub.playMs = Math.round(TC.Play.ms()); pub.playSince = TC.Play.since(); }
      if (TC.City) pub.city = TC.City.pub();
      if (TC.Progress) { pub.lvl = TC.Progress.level(); pub.streak = (s.prog && s.prog.streak && s.prog.streak.n) || 0; }
      if (TC.Duel) pub.dl = TC.Duel.pub();
      if (N.refN != null) pub.refN = N.refN;
      if (TC.Corp) { const c = TC.Corp.pub(); if (c) pub.co = c; else if (N.profile && N.profile.co) pub.co = firebase.firestore.FieldValue.delete(); } // entreprise du joueur (résumé public)
      if (TC.Xmas && TC.Xmas.raceGain() != null) { pub.xmasGain = TC.Xmas.raceGain(); pub.xmasYear = new Date().getFullYear(); }
      // profil public (classements, amis) : toutes les 5 min, ou tout de suite si l'apparence, la ville ou le rang changent
      const key = JSON.stringify([pub.rank, pub.items, pub.topItem, pub.look, pub.plusUntil, pub.city, pub.lvl, pub.streak, pub.dl && [pub.dl.id, pub.dl.state, Math.round(pub.dl.g || 0), pub.dl.fin], pub.refN, pub.co && pub.co.n !== undefined ? [pub.co.n, pub.co.st, pub.co.lv, pub.co.em, pub.co.tok && pub.co.tok.y] : !!pub.co]); // pendant un duel, le score part à chaque sauvegarde
      if (key !== lastPubKey || Date.now() - lastPub > PUB_EVERY || document.hidden) {
        await db.collection('users').doc(N.user.uid).update(pub); lastPub = Date.now(); lastPubKey = key;
        Object.assign(N.profile || {}, pub); if (pub.co && pub.co.n === undefined) delete N.profile.co;
      }
      N.lastSync = Date.now(); emit('synced');
    } catch (e) { console.warn('sync', e); }
  };
  let leaving = false;
  const flushLeaving = async () => { leaving = true; try { await N.flush(); } finally { leaving = false; } };
  window.addEventListener('pagehide', () => { if (linked && !passive) flushLeaving(); });
  // Retour sur la page : si un autre appareil a sauvegardé entre-temps, on reprend sa version (la partie « se met à jour »)
  async function catchUp() {
    if (!linked || !N.user || !db || document.hidden) return;
    try {
      const snap = await db.collection('saves').doc(N.user.uid).get(); if (!snap.exists) return;
      const d = snap.data();
      if (d.dev !== DEV && (d.updatedAt || 0) > knownAt) { const cloud = JSON.parse(d.state); cloud.owner = N.user.uid; knownAt = d.updatedAt || 0; applyCloud(cloud); }
      else if (passive && d.dev === DEV) { passive = false; const el = document.getElementById('tc-passive'); if (el) el.remove(); }
    } catch (e) { console.warn('catchUp', e); }
  }
  N.catchUp = catchUp;
  document.addEventListener('visibilitychange', () => { if (!linked) return; if (document.hidden) { if (!passive) flushLeaving(); } else catchUp(); });

  /* ---------------- Écoutes temps réel ---------------- */
  function startListeners() {
    const uid = N.user.uid;
    // un autre appareil sauvegarde une partie plus récente : on se met en pause tout de suite
    unsubs.push(db.collection('saves').doc(uid).onSnapshot(snap => { const d = snap.exists ? snap.data() : null; if (d && d.dev !== DEV && (d.updatedAt || 0) > knownAt) { if (document.hidden) staleCloud = true; else goPassive(); } }, e => console.warn(e)));
    unsubs.push(db.collection('friendships').where('members', 'array-contains', uid).onSnapshot(async snap => {
      const ids = snap.docs.map(d => d.data().members.find(m => m !== uid));
      N.friends = await loadProfiles(ids);
      emit('change');
    }, e => console.warn(e)));
    unsubs.push(db.collection('friendRequests').where('to', '==', uid).onSnapshot(snap => {
      const before = N.incoming.length;
      N.incoming = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      if (N.incoming.length > before && before >= 0 && N._reqInit) emit('request', N.incoming[N.incoming.length - 1]);
      N._reqInit = true; emit('change');
    }, e => console.warn(e)));
    unsubs.push(db.collection('friendRequests').where('from', '==', uid).onSnapshot(snap => {
      N.outgoing = snap.docs.map(d => Object.assign({ id: d.id }, d.data())); emit('change');
    }, e => console.warn(e)));
    unsubs.push(db.collection('transfers').where('to', '==', uid).where('claimed', '==', false).onSnapshot(snap => {
      snap.docChanges().forEach(ch => { if (ch.type === 'added') claimWhen(ch.doc); });
    }, e => console.warn(e)));
    unsubs.push(db.collection('transfers').where('from', '==', uid).where('claimed', '==', false).onSnapshot(snap => { // mes virements encore en route
      N.sentLater = snap.docs.map(d => d.data()).filter(x => (x.availAt || 0) > Date.now()); emit('change');
    }, e => console.warn(e)));
    const t = setInterval(() => { if (N.friends.length && !document.hidden) loadProfiles(N.friends.map(f => f.uid)).then(f => { N.friends = f; emit('change'); }); }, 5 * 60000);
    unsubs.push(() => clearInterval(t));
  }
  async function loadProfiles(ids) {
    const out = await Promise.all(ids.map(id => db.collection('users').doc(id).get().then(s => s.exists ? prof(id, s.data()) : null).catch(() => null)));
    return out.filter(Boolean).sort((a, b) => (b.nw || 0) - (a.nw || 0));
  }
  const claiming = new Set(), waiting = new Set();
  // virement avec délai : l'argent n'est encaissé qu'à l'heure d'arrivée (mémorisé en N.incomingLater pour l'affichage)
  function claimWhen(doc) {
    const a = doc.data().availAt || 0, wait = a - Date.now();
    if (wait <= 0) return claim(doc.ref);
    if (waiting.has(doc.id)) return; waiting.add(doc.id);
    (N.incomingLater = N.incomingLater || {})[doc.id] = { at: a, eur: doc.data().eur, from: doc.data().fromPseudo };
    emit('change');
    setTimeout(() => { waiting.delete(doc.id); if (N.incomingLater) delete N.incomingLater[doc.id]; claim(doc.ref); }, Math.min(wait + 500, 2e9));
  }
  async function claim(ref) {
    if (claiming.has(ref.id)) return; claiming.add(ref.id);
    try {
      const data = await db.runTransaction(async tx => {
        const s = await tx.get(ref);
        if (!s.exists || s.data().claimed) return null;
        tx.update(ref, { claimed: true, claimedAt: Date.now() });
        return s.data();
      });
      if (data) { G.receive(data); try { const now = Date.now(), r0 = N._recv && now - N._recv.t < 3 * 86400000 ? N._recv.eur : 0; N._recv = { t: now, eur: Math.round(r0 + (+data.eur || 0)) }; db.collection('users').doc(N.user.uid).update({ recv: N._recv }).catch(() => { }); } catch (e) { } emit('received', data); N.flush(); if (TC.haptic) TC.haptic([60, 40, 60, 40, 140]); } // argent reçu : vibration
    } catch (e) { console.warn('claim', e); }
    claiming.delete(ref.id);
  }

  /* ---------------- Amis ---------------- */
  N.addFriend = async function (pseudo) {
    pseudo = (pseudo || '').trim().replace(/^@/, '');
    if (!pseudo) throw userErr('Entrez un pseudo.');
    const k = keyOf(pseudo);
    if (!KEY_RE.test(k)) throw userErr(`Aucun joueur nommé « ${pseudo} ».`);
    const u = await db.collection('usernames').doc(k).get();
    if (!u.exists) throw userErr(`Aucun joueur nommé « ${pseudo} ».`);
    const other = u.data().uid; const me = N.user.uid;
    if (other === me) throw userErr('C\'est vous 😄');
    if (N.friends.some(f => f.uid === other)) throw userErr('Vous êtes déjà amis.');
    const reverse = N.incoming.find(r => r.from === other);
    if (reverse) { await N.accept(reverse); return 'accepted'; }
    const op = await db.collection('users').doc(other).get();
    await db.collection('friendRequests').doc(me + '_' + other).set({ from: me, to: other, fromPseudo: N.profile.pseudo, fromAvatar: N.profile.avatar, toPseudo: op.exists ? prof(other, op.data()).pseudo : pseudo, createdAt: Date.now() });
    N.notifyPlayer(other, 'friend');
    return 'sent';
  };
  N.accept = async function (req) {
    const me = N.user.uid; const b = db.batch();
    b.set(db.collection('friendships').doc(pairId(req.from, me)), { members: [req.from, me], createdAt: Date.now() });
    b.delete(db.collection('friendRequests').doc(req.id));
    await b.commit();
    N.notifyPlayer(req.from, 'accept');
  };
  N.decline = req => db.collection('friendRequests').doc(req.id).delete();
  N.removeFriend = uid => db.collection('friendships').doc(pairId(uid, N.user.uid)).delete();

  /* ---------------- Envois ---------------- */
  // opts.mode (virements en €) : 'sepa' = gratuit mais reçu en 1 jour ouvré ; 'instant' = tout de suite pour 1 % de frais ; rien = tout de suite, gratuit (Trad Drop)
  N.send = async function (friend, kind, asset, amount, msg, opts) {
    if (TC.haptic) TC.haptic([25]); // « tic » dès qu'on appuie sur Envoyer
    const q = kind === 'cash' && TC.Fr && opts && opts.mode ? TC.Fr.quote(+amount, opts.mode) : { fee: 0, availAt: 0 };
    if (q.fee > 0 && +amount + q.fee > G.state.cash + 1e-9) throw userErr('Cash insuffisant (frais de virement instantané : ' + TC.fmt.eur(q.fee) + ')');
    const t = G.takeForTransfer(kind, asset, amount);
    if (!t.ok) throw userErr(t.msg);
    try {
      await db.collection('transfers').add({
        from: N.user.uid, to: friend.uid, fromPseudo: N.profile.pseudo, fromAvatar: N.profile.avatar, toPseudo: friend.pseudo,
        kind: t.kind, asset: t.asset, qty: t.qty, eur: t.eur, msg: (msg || '').slice(0, 120), createdAt: Date.now(), claimed: false, ...(q.availAt ? { availAt: q.availAt } : {}),
      });
    } catch (e) { G.refundTransfer(t); throw e; }
    G.logSent(t, friend.pseudo);
    if (q.fee > 0) TC.Fr.charge(q.fee);
    t.availAt = q.availAt; t.fee = q.fee;
    N.flush();
    if (!q.availAt) N.notifyPlayer(friend.uid, 'transfer', { asset: t.asset || null, qty: t.qty, eur: t.eur, msg: (msg || '').slice(0, 120) });
    if (TC.haptic) TC.haptic([40, 60, 40]); // argent parti : double vibration
    return t;
  };

  /* ---------------- Parrainage ---------------- */
  N.REF_BONUS = 20;
  /* Événement Parrainage : 20 amis qui créent un vrai compte avec mon lien → je choisis ma récompense par e-mail au créateur.
   * Un filleul compte s'il a un vrai compte (ni invité, ni double compte, ni mon propre appareil) créé pendant l'événement.
   * Le classement lit le champ public refN ; la preuve se recompte dans le mode créateur à partir des vrais comptes. */
  N.REFEVENT = { goal: 20, start: new Date(2026, 10, 19).getTime(), end: new Date(2027, 0, 1).getTime(), mail: 'contact.nohamh@gmail.com' };
  // Grand concours du recruteur : récompenses en euros du jeu (et objets), podium vérifié à la fin
  N.REFPRIZES = [{ eur: 10e9, items: ['jetprive', 'yacht'], title: '👑 Roi du recrutement' }, { eur: 3e9, items: ['yacht'], title: '🥈 Grand recruteur' }, { eur: 1e9, items: [], title: '🥉 Recruteur d\'élite' }];
  N.REFSTEPS = [[1, 5e6], [3, 25e6], [5, 60e6], [10, 250e6], [20, 1e9]];
  N.refEventOn = () => { const t = Date.now(); return t >= N.REFEVENT.start && t < N.REFEVENT.end; };
  N.inviteLink = () => location.origin + location.pathname + '?ref=' + encodeURIComponent(N.user.uid);
  // Nouveau joueur arrivé par un lien : on note le parrain et on lui envoie une demande d'ami
  async function applyReferral() {
    let ref = null; try { ref = localStorage.getItem('tradcenter.ref'); } catch (e) { }
    if (!ref || !N.user || !N.profile || ref === N.user.uid || N.profile.referredBy) return;
    if (Date.now() - (N.profile.createdAt || 0) > 24 * 3600000) return; // seulement pour un compte tout neuf
    try {
      const p = await db.collection('users').doc(ref).get(); if (!p.exists || p.data().bot) return;
      await db.collection('users').doc(N.user.uid).update({ referredBy: ref, updatedAt: Date.now() });
      N.profile.referredBy = ref;
      await db.collection('friendRequests').doc(N.user.uid + '_' + ref).set({ from: N.user.uid, to: ref, fromPseudo: N.profile.pseudo, fromAvatar: N.profile.avatar, toPseudo: prof(ref, p.data()).pseudo, createdAt: Date.now() });
      N.notifyPlayer(ref, 'friend');
    } catch (e) { console.warn('ref', e); }
  }
  // Appelé quand le filleul a activé les notifications : le parrain peut toucher sa prime
  N.referralDone = async function () {
    if (!N.profile || !N.profile.referredBy || N.profile.refOk) return;
    try {
      await db.collection('users').doc(N.user.uid).update({ refOk: true, updatedAt: Date.now() });
      N.profile.refOk = true;
      G.state.cash += 30; G.state.log.unshift({ t: Date.now(), kind: 'bonus', eur: 30, who: 'Cadeau de bienvenue' }); G.save(true); // le filleul aussi est récompensé
      TC.toast('🎁 Cadeau de bienvenue : +30 € !', 'ok', 6000);
      N.notifyPlayer(N.profile.referredBy, 'referral');
    } catch (e) { console.warn('ref', e); }
  };
  // Le parrain encaisse 20 € par filleul validé (une seule fois chacun)
  N.checkReferrals = async function () {
    if (!db || !N.user || !linked) return;
    try {
      const snap = await db.collection('users').where('referredBy', '==', N.user.uid).get();
      const paid = G.state.refPaid || (G.state.refPaid = {});
      // Prime seulement pour un vrai compte (pas un invité anonyme, créé sans limite) qui n'a pas servi sur un de mes appareils
      const myDevs = (N.profile && N.profile.devs) || [];
      const valid = x => !x.guest && !x.bot && !(x.dupOf && x.dupOf.length) && !(x.devs || []).some(v => myDevs.includes(v));
      N.referrals = snap.docs.map(d => ({ uid: d.id, pseudo: prof(d.id, d.data()).pseudo, ok: !!d.data().refOk && valid(d.data()), guest: !!d.data().guest, paid: !!paid[d.id], real: valid(d.data()), at: d.data().createdAt || 0, notif: !!d.data().refOk }));
      const E = N.REFEVENT; N.refN = N.referrals.filter(x => x.real && x.at >= E.start && x.at < E.end).length; // filleuls de l'événement
      if (N.profile && N.profile.refN !== N.refN && N.flushSoon) N.flushSoon(); // publie le compteur (classement) sans attendre
      { const steps = G.state.refSteps || (G.state.refSteps = {}); // paliers du concours : récompense automatique, une seule fois chacun
        for (const [k, eur] of N.REFSTEPS) { if (N.refN >= k && !steps[k]) { steps[k] = Date.now(); G.state.cash += eur; G.state.log.unshift({ t: Date.now(), kind: 'bonus', eur, asset: '🏆 Concours du recruteur : palier ' + k + ' ami' + (k > 1 ? 's' : '') }); G.save(true); TC.toast(`🏆 Palier ${k} ami${k > 1 ? 's' : ''} atteint : <b>+${TC.fmt.eur(eur)}</b> !`, 'ach', 8000); if (TC.confetti) TC.confetti(120); } } }
      for (const d of snap.docs) {
        if (!d.data().refOk || paid[d.id] || !valid(d.data())) continue;
        paid[d.id] = Date.now();
        G.state.cash += N.REF_BONUS;
        G.state.log.unshift({ t: Date.now(), kind: 'bonus', eur: N.REF_BONUS, who: prof(d.id, d.data()).pseudo });
        G.save(true);
        emit('referral', { pseudo: prof(d.id, d.data()).pseudo, eur: N.REF_BONUS });
      }
      emit('change');
    } catch (e) { console.warn('ref', e); }
  };
  N.loadRefBoard = async function () {
    if (!db || !N.user || N._refLoading || (N.refBoardRows && Date.now() - (N.refBoardAt || 0) < 120000)) return;
    N._refLoading = true; N.refBoardAt = Date.now();
    try {
      const snap = await db.collection('users').where('refN', '>', 0).orderBy('refN', 'desc').limit(40).get();
      N.refBoardRows = snap.docs.map(d => prof(d.id, d.data())).filter(u => !u.bot && !u.deleted && u.uid !== TC.ADMIN_UID && u.uid !== TC.CLAUDE_UID && !(TC.Admin && TC.Admin.isBanned(u.uid)));
      // vérification : on recompte les vrais filleuls des 12 premiers (un compteur public peut être falsifié)
      const E = N.REFEVENT, top = N.refBoardRows.slice(0, 12);
      await Promise.all(top.map(async u => {
        try {
          const q = await db.collection('users').where('referredBy', '==', u.uid).get(), devs = u.devs || [];
          u.refV = q.docs.map(d => d.data()).filter(x => !x.guest && !x.bot && !(x.dupOf && x.dupOf.length) && !(x.devs || []).some(v => devs.includes(v)) && (x.createdAt || 0) >= E.start && (x.createdAt || 0) < E.end).length;
        } catch (e) { u.refV = 0; }
      }));
      N.refBoardRows = top.filter(u => u.refV > 0).sort((a, b) => b.refV - a.refV).concat(N.refBoardRows.slice(12).filter(u => !u.refV).map(u => Object.assign(u, { refV: 0 })).slice(0, 0));
    } catch (e) { console.warn('classement parrainage', e); N.refBoardRows = N.refBoardRows || []; }
    N._refLoading = false; emit('change');
  };
  // fin du concours : le podium (classement vérifié) réclame son prix, une seule fois
  N.refRank = () => (N.refBoardRows || []).findIndex(x => x.uid === (N.user && N.user.uid));
  N.claimRefPrize = function () {
    const E = N.REFEVENT, i = N.refRank();
    if (Date.now() < E.end) return { ok: false, msg: 'Le concours n\'est pas terminé (fin le 31 décembre à minuit).' };
    if (G.state.refPrize) return { ok: false, msg: 'Tu as déjà réclamé ton prix.' };
    if (i < 0 || i > 2) return { ok: false, msg: 'Tu n\'es pas sur le podium vérifié.' };
    const P = N.REFPRIZES[i]; G.state.refPrize = { rank: i + 1, at: Date.now() };
    G.state.cash += P.eur; G.state.log.unshift({ t: Date.now(), kind: 'bonus', eur: P.eur, asset: '🏆 Prix du concours du recruteur (' + (i + 1) + 'er)' });
    (P.items || []).forEach(id => { const it = TC.shopById[id]; if (it) G.state.owned.push({ uid: G.state.nextId++, item: id, price: it.price, t: Date.now() }); });
    G.state.refTitle = P.title; G.save(true);
    return { ok: true, prize: P, rank: i + 1 };
  };
  N.on(t => { if (t === 'linked') { N.checkReferrals(); applyReferral(); } });
  setInterval(() => { if (!document.hidden) N.checkReferrals(); }, 10 * 60000);

  /* ---------------- Noël ---------------- */
  // Père Noël secret : 25 € offerts par la banque du jeu (le donneur ne paie rien)
  N.santaGift = async function (friend, amount, msg) {
    await db.collection('transfers').add({ from: N.user.uid, to: friend.uid, fromPseudo: N.profile.pseudo, fromAvatar: '🎅', toPseudo: friend.pseudo, kind: 'cash', asset: null, qty: amount, eur: amount, msg: msg || '🎅 Cadeau du Père Noël secret', createdAt: Date.now(), claimed: false });
    N.notifyPlayer(friend.uid, 'santa', { eur: amount });
  };
  N.loadXmasBoard = async function () {
    const y = new Date().getFullYear();
    const snap = await db.collection('users').orderBy('xmasGain', 'desc').limit(30).get();
    N.xmasBoard = snap.docs.map(d => prof(d.id, d.data())).filter(u => !u.bot && u.uid !== TC.ADMIN_UID && u.uid !== TC.CLAUDE_UID && u.xmasYear === y && !(TC.Admin && TC.Admin.isBanned(u.uid))).slice(0, 10);
    N.xmasChamp = N.xmasBoard.length ? N.xmasBoard[0].uid : null;
    return N.xmasBoard;
  };

  /* ---------------- Classement ---------------- */
  N.loadBoard = async function (scope) {
    N.boardScope = scope;
    if (scope === 'friends') { N.board = null; emit('change'); return; }
    if (N.board && Date.now() - (N.boardAt || 0) < 120000) { emit('change'); return; }
    N.boardAt = Date.now();
    const snap = await db.collection('users').orderBy('nw', 'desc').limit(50).get();
    N.board = snap.docs.map(d => prof(d.id, d.data())).filter(u => !u.bot && !u.deleted && u.uid !== TC.ADMIN_UID && u.uid !== TC.CLAUDE_UID && !(TC.Admin && TC.Admin.isBanned(u.uid))); // créateur et Claude : hors concours
    emit('change');
  };
})();
