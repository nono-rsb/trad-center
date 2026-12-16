/* Trad Center — écran de mise à jour : à la première ouverture après une nouvelle annonce (announce.json), le jeu télécharge ses fichiers
 * avec une vraie barre de progression, puis affiche « Terminé » et laisse place à la fenêtre des nouveautés. Une seule fois par mise à jour. */
(function () {
  const KEY = 'tc.updated';
  let el = null;
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const TIPS = ['🧍 Ma vie : besoins, métier et salaire', '✈️ Voyages : Alpes, Riviera, domaine de chasse', '🐾 Un animal de compagnie qui te suit partout', '🔫 Fusil de chasse avec lunette', '⛷️ Ski sur une piste bien plus pentue', '🏛️ De vrais chalets, hôtels et villas', '🖥️ Appli Windows, Mac et Linux', '🔒 Sécurité renforcée'];
  function show() {
    el = document.createElement('div'); el.id = 'splash';
    el.innerHTML = '<div class="sp-card"><img src="icons/icon-192.png" alt="" class="sp-logo"><h2>Mise à jour de Trad Center</h2><p class="sp-tip"></p><div class="sp-bar"><i></i></div><div class="sp-row"><span class="sp-file">Préparation…</span><b class="sp-pct">0 %</b></div></div>';
    document.body.appendChild(el); document.documentElement.classList.add('splashing');
  }
  const bar = (p, txt) => { if (!el) return; el.querySelector('.sp-bar i').style.width = p + '%'; el.querySelector('.sp-pct').textContent = Math.round(p) + ' %'; if (txt) el.querySelector('.sp-file').textContent = txt; };
  async function run(id) {
    show(); let tipN = 0; const tip = el.querySelector('.sp-tip'); const tt = setInterval(() => { tip.textContent = TIPS[tipN++ % TIPS.length]; }, 1400); tip.textContent = TIPS[0];
    const t0 = Date.now(); let files = [];
    try {
      const sw = await (await fetch('sw.js?t=' + t0, { cache: 'no-store' })).text(), m = /FILES\s*=\s*\[\.\.\.new Set\(\[([\s\S]*?)\]\)\]/.exec(sw);
      if (m) files = (m[1].match(/'[^']+'/g) || []).map(x => x.slice(1, -1)).filter(f => f !== './' && !/^https?:/.test(f));
    } catch (e) { }
    if (!files.length) files = ['index.html', 'css/style.css', 'css/glass.css', 'js/app.js'];
    let done = 0; const total = files.length, queue = files.slice();
    const worker = async () => { while (queue.length && Date.now() - t0 < 25000) { const f = queue.shift(); try { const r = await fetch(f + (f.includes('?') ? '&' : '?') + 'v=' + id, { cache: 'reload' }); await r.arrayBuffer(); } catch (e) { } done++; bar(Math.min(99, done / total * 100), f.split('/').pop()); } };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    // la barre ne saute jamais : durée minimale pour que ce soit lisible
    const wait = Math.max(0, 2200 - (Date.now() - t0)); if (wait) await new Promise(r => setTimeout(r, wait));
    bar(100, 'Terminé'); el.classList.add('done'); el.querySelector('.sp-file').textContent = '✅ Mise à jour terminée'; clearInterval(tt); tip.textContent = 'Bon jeu ! 🎉';
    set(KEY, id); await new Promise(r => setTimeout(r, 1100));
    el.classList.add('out'); document.documentElement.classList.remove('splashing'); setTimeout(() => { if (el) el.remove(); }, 600);
  }
  async function start() {
    try {
      if (TC.Pause && TC.Pause.on) return;
      const a = await (await fetch('announce.json?t=' + Date.now(), { cache: 'no-store' })).json();
      if (!a || !a.id || get(KEY) === a.id) return;
      await new Promise(r => setTimeout(r, 400)); if (TC.Pause && TC.Pause.on) return;
      await run(a.id);
    } catch (e) { const s = document.getElementById('splash'); if (s) s.remove(); document.documentElement.classList.remove('splashing'); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
