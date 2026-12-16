/* Trad Center — journal d'erreurs anonyme : les dernières erreurs JavaScript du joueur sont rangées dans son profil (champ errs)
 * pour que le créateur puisse corriger les vrais bugs. Aucune donnée personnelle : message, fichier, ligne, plateforme. Au plus une écriture toutes les 15 min. */
(function () {
  const KEY = 'tc.errs', seen = new Set(); let timer = 0;
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const plat = /Android/i.test(navigator.userAgent) ? 'A' : /iPhone|iPad/i.test(navigator.userAgent) ? 'i' : 'P';
  function add(msg, src) {
    msg = String(msg || '').replace(/\s+/g, ' ').slice(0, 140); if (!msg || /ResizeObserver|Script error|Non-Error promise|ERR_TUNNEL|Load failed|Failed to fetch|NetworkError/i.test(msg)) return;
    const k = msg + '|' + (src || ''); if (seen.has(k)) return; seen.add(k);
    const l = lsGet(KEY) || []; l.push({ t: Date.now(), m: msg, s: String(src || '').replace(/^.*\//, '').slice(0, 40), p: plat }); lsSet(KEY, l.slice(-6));
    if (!timer) timer = setTimeout(flush, 20000);
  }
  async function flush() {
    timer = 0; const n = TC.Net, l = lsGet(KEY); if (!l || !l.length) return;
    if (!(n && n.user && n.db && n.db())) { timer = setTimeout(flush, 60000); return; }
    const last = +localStorage.getItem('tc.errs.at') || 0; if (Date.now() - last < 15 * 60000) { timer = setTimeout(flush, 15 * 60000); return; }
    try { await n.db().collection('users').doc(n.user.uid).update({ errs: l, errsAt: Date.now() }); localStorage.setItem('tc.errs.at', String(Date.now())); } catch (e) { }
  }
  window.addEventListener('error', e => add(e.message, (e.filename || '') + ':' + (e.lineno || '')));
  window.addEventListener('unhandledrejection', e => add((e.reason && (e.reason.message || e.reason)) || 'rejet', 'promise'));
  if ((lsGet(KEY) || []).length) timer = setTimeout(flush, 30000);
  TC.Errlog = { add, list: () => lsGet(KEY) || [] };
})();
