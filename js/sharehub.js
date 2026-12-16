/* Trad Center — « Partager partout » : une image prête pour les stories (Snapchat, Instagram, TikTok) avec QR code et lien d'invitation,
 * et des boutons directs vers WhatsApp, Telegram, Messenger, X, SMS… Le message met en avant le Grand concours du recruteur. */
(function () {
  const { esc } = TC, G = TC.Game, N = TC.Net;
  const H = TC.ShareHub = {};
  const link = () => (N && N.user && N.inviteLink) ? N.inviteLink() : location.origin + location.pathname;
  const me = () => (N && N.profile && N.profile.pseudo) || 'Un joueur';
  const msg = () => `🏆 GRAND CONCOURS sur Trad Center : 10 000 000 000 € (+ jet privé + yacht) pour celui qui invite le plus de joueurs ! Rejoins-moi, c'est gratuit (tu reçois 30 € de bienvenue) 👉 ${link()}`;
  const loadQR = () => new Promise(res => { if (window.qrcode) return res(true); const s = document.createElement('script'); s.src = 'js/vendor/qr/qrcode.js'; s.onload = () => res(true); s.onerror = () => res(false); document.head.appendChild(s); });
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  // image 1080 × 1920 (format story)
  H.card = async function () {
    const W = 1080, Hh = 1920, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, W, Hh); bg.addColorStop(0, '#1a1050'); bg.addColorStop(.5, '#3a1f7a'); bg.addColorStop(1, '#0b6cc8'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + (i % 5) * 0.015})`; g.beginPath(); g.arc((i * 337) % W, (i * 521) % Hh, 14 + (i % 7) * 12, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.fillStyle = '#ffd23f'; g.font = '800 54px Inter, system-ui, sans-serif'; g.fillText('TRAD CENTER', W / 2, 120);
    g.font = '170px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.fillStyle = '#fff'; g.fillText('🏆', W / 2, 330);
    g.font = '900 104px Inter, system-ui, sans-serif'; g.fillText('GRAND CONCOURS', W / 2, 470);
    g.fillStyle = '#ffd23f'; g.font = '900 150px Inter, system-ui, sans-serif'; g.fillText('10 MILLIARDS', W / 2, 640);
    g.fillStyle = '#fff'; g.font = '700 50px Inter, system-ui, sans-serif'; g.fillText('+ 🛩️ jet privé + 🛥️ yacht + titre 👑', W / 2, 725);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 46px Inter, system-ui, sans-serif'; g.fillText('pour celui qui invite le plus de joueurs', W / 2, 805);
    g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, 120, 870, W - 240, 120, 60); g.fill();
    g.fillStyle = '#fff'; g.font = '800 52px Inter, system-ui, sans-serif'; g.fillText('Invité par ' + me(), W / 2, 948);
    // QR code
    const ok = await loadQR(); const box = 520, bx = (W - box) / 2, by = 1040;
    g.fillStyle = '#fff'; rr(g, bx - 30, by - 30, box + 60, box + 60, 40); g.fill();
    if (ok) { try { const q = window.qrcode(0, 'M'); q.addData(link()); q.make(); const n = q.getModuleCount(), cs = box / n; g.fillStyle = '#14141f'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(bx + k * cs, by + r * cs, Math.ceil(cs), Math.ceil(cs)); } catch (e) { } }
    g.fillStyle = '#fff'; g.font = '700 46px Inter, system-ui, sans-serif'; g.fillText('Scanne le code et rejoins-moi 👆', W / 2, by + box + 120);
    g.fillStyle = '#ffd23f'; g.font = '700 38px Inter, system-ui, sans-serif'; g.fillText('nono-rsb.github.io/trad-center', W / 2, by + box + 190);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '500 32px Inter, system-ui, sans-serif'; g.fillText('Gratuit · argent fictif · 30 € de bienvenue', W / 2, Hh - 90);
    return c;
  };
  const wealth = () => Math.max(0, Math.round(G.netWorth()));
  const wmsg = () => `💰 J'ai ${TC.fmt.eur(wealth(), true)} sur Trad Center ! Tu crois pouvoir me battre ? Rejoins-moi, c'est gratuit (30 € de bienvenue) 👉 ${link()}`;
  H.wealthCard = async function () {
    const W = 1080, Hh = 1920, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, W, Hh); bg.addColorStop(0, '#0b1d12'); bg.addColorStop(.55, '#12532e'); bg.addColorStop(1, '#c9a227'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + (i % 5) * 0.012})`; g.beginPath(); g.arc((i * 337) % W, (i * 521) % Hh, 12 + (i % 7) * 11, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.fillStyle = '#ffd23f'; g.font = '800 54px Inter, system-ui, sans-serif'; g.fillText('TRAD CENTER', W / 2, 120);
    g.font = '150px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.fillStyle = '#fff'; g.fillText('💰', W / 2, 300);
    g.font = '800 64px Inter, system-ui, sans-serif'; g.fillText(me(), W / 2, 410);
    g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '600 44px Inter, system-ui, sans-serif'; g.fillText('Ma fortune', W / 2, 480);
    const txt = TC.fmt.eur(wealth(), true); let fs = 190; g.font = `900 ${fs}px Inter, system-ui, sans-serif`; while (g.measureText(txt).width > W - 120 && fs > 60) { fs -= 8; g.font = `900 ${fs}px Inter, system-ui, sans-serif`; }
    g.fillStyle = '#ffd23f'; g.fillText(txt, W / 2, 660);
    // 4 plus beaux objets
    const owned = ((G.state && G.state.owned) || []).map(o => TC.shopById[o.item]).filter(Boolean).sort((x, y) => y.price - x.price);
    const seen = new Set(), top = owned.filter(i => !seen.has(i.id) && seen.add(i.id)).slice(0, 4);
    g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, 90, 740, W - 180, top.length ? 300 : 150, 50); g.fill();
    g.fillStyle = '#fff'; g.font = '700 42px Inter, system-ui, sans-serif'; g.fillText(top.length ? 'Mes plus belles possessions' : 'Je débute, bats-moi tant que tu peux !', W / 2, 805);
    if (top.length) { g.font = '120px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif'; const step = (W - 180) / top.length; top.forEach((it, i) => g.fillText(it.emoji, 90 + step * (i + .5), 950)); }
    g.fillStyle = '#fff'; g.font = '900 78px Inter, system-ui, sans-serif'; g.fillText('Tu peux me battre ? 😏', W / 2, 1150);
    const ok = await loadQR(); const box = 420, bx = (W - box) / 2, by = 1225;
    g.fillStyle = '#fff'; rr(g, bx - 28, by - 28, box + 56, box + 56, 36); g.fill();
    if (ok) { try { const q = window.qrcode(0, 'M'); q.addData(link()); q.make(); const n = q.getModuleCount(), cs = box / n; g.fillStyle = '#14141f'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(bx + k * cs, by + r * cs, cs + 0.6, cs + 0.6); } catch (e) { } }
    g.fillStyle = '#fff'; g.font = '700 44px Inter, system-ui, sans-serif'; g.fillText('Scanne et relève le défi 👆', W / 2, by + box + 95);
    g.fillStyle = '#ffd23f'; g.font = '700 38px Inter, system-ui, sans-serif'; g.fillText('nono-rsb.github.io/trad-center', W / 2, by + box + 150);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '500 30px Inter, system-ui, sans-serif'; g.fillText('Gratuit · argent fictif · 30 € de bienvenue', W / 2, Hh - 40);
    return c;
  };
  const blobOf = c => new Promise(r => c.toBlob(r, 'image/png'));
  const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name || 'trad-center-concours.png'; document.body.appendChild(a); a.click(); a.remove(); };
  const openApp = (deep, web) => { const t = Date.now(); location.href = deep; setTimeout(() => { if (Date.now() - t < 2200 && web && !document.hidden) window.open(web, '_blank', 'noopener'); }, 1200); };
  H.open = async function () {
    const md = TC.modal(`<h2>📣 Partager partout</h2><div class="modal-body">
      <div class="hub-grid"><button class="btn btn-gold" data-h="m-w">💰 Ma fortune</button><button class="btn" data-h="m-c">🏆 Concours</button></div>
      <p class="hint">Invite un max de monde : plus tu as d'amis qui s'inscrivent avec ton lien, plus tu montes au classement du <b>Grand concours (10 Md€)</b> !</p>
      <div class="hub-prev"><img id="hub-img" alt="Image à partager"><small>Image prête pour tes stories</small></div>
      <div class="hub-grid">
        <button class="btn btn-gold btn-xl hub-wide" data-h="native">📲 Partager l'image (Snap, Insta, TikTok, WhatsApp…)</button>
        <button class="btn" data-h="wa">💬 WhatsApp</button><button class="btn" data-h="snap">👻 Snapchat</button>
        <button class="btn" data-h="insta">📸 Instagram</button><button class="btn" data-h="tiktok">🎵 TikTok</button>
        <button class="btn" data-h="tg">✈️ Telegram</button><button class="btn" data-h="msn">💙 Messenger</button>
        <button class="btn" data-h="x">𝕏 X / Twitter</button><button class="btn" data-h="sms">📱 SMS</button>
        <button class="btn" data-h="copy">📋 Copier le message</button><button class="btn" data-h="dl">💾 Enregistrer l'image</button>
      </div><p class="hint" id="hub-hint"></p></div><div class="modal-actions"><button class="btn btn-ghost" data-close>Fermer</button></div>`, { cls: 'wide' });
    const el = md.el, hint = t => { el.querySelector('#hub-hint').textContent = t; };
    let blob, file, text; const enc = encodeURIComponent, lk = link();
    const build = async mode => { const card = mode === 'c' ? await H.card() : await H.wealthCard(); blob = await blobOf(card); file = new File([blob], mode === 'c' ? 'trad-center-concours.png' : 'trad-center-fortune.png', { type: 'image/png' }); text = mode === 'c' ? msg() : wmsg(); el.querySelector('#hub-img').src = URL.createObjectURL(blob); el.querySelectorAll('[data-h^="m-"]').forEach(b => b.classList.toggle('btn-gold', b.dataset.h === 'm-' + mode)); };
    await build('w');
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-h]'); if (!b) return; const k = b.dataset.h;
      if (k === 'm-w' || k === 'm-c') return build(k.slice(2));
      if (k === 'native') {
        try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; } else if (navigator.share) { await navigator.share({ text, url: lk }); return; } } catch (x) { if (x && x.name === 'AbortError') return; }
        save(blob); hint('Image enregistrée : ouvre ton appli (Snapchat, Instagram, TikTok…) et ajoute-la à ta story.');
      } else if (k === 'wa') window.open('https://wa.me/?text=' + enc(text), '_blank', 'noopener');
      else if (k === 'tg') window.open('https://t.me/share/url?url=' + enc(lk) + '&text=' + enc(text.replace(lk, '')), '_blank', 'noopener');
      else if (k === 'msn') openApp('fb-messenger://share?link=' + enc(lk), 'https://www.facebook.com/sharer/sharer.php?u=' + enc(lk));
      else if (k === 'x') window.open('https://twitter.com/intent/tweet?text=' + enc(text.replace(lk, '')) + '&url=' + enc(lk), '_blank', 'noopener');
      else if (k === 'sms') location.href = 'sms:?&body=' + enc(text);
      else if (k === 'copy') { try { await navigator.clipboard.writeText(text); TC.toast('📋 Message copié : colle-le où tu veux.', 'ok'); } catch (x) { prompt('Copie ce message :', text); } }
      else if (k === 'dl') { save(blob); hint('Image enregistrée dans tes téléchargements / ta galerie.'); }
      else if (['snap', 'insta', 'tiktok'].includes(k)) {
        try { if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ files: [file], text }); return; } } catch (x) { if (x && x.name === 'AbortError') return; }
        save(blob); hint("Image enregistrée : j'ouvre l'appli. Crée une story, ajoute l'image et colle ton lien (sticker 🔗). Lien copié.");
        try { await navigator.clipboard.writeText(lk); } catch (x) { }
        setTimeout(() => { if (k === 'snap') openApp('snapchat://', 'https://www.snapchat.com/'); else if (k === 'insta') openApp('instagram://story-camera', 'https://www.instagram.com/'); else openApp('snssdk1233://', 'https://www.tiktok.com/'); }, 700);
      }
    });
  };
  document.addEventListener('click', e => { if (e.target.closest('[data-sharehub]')) H.open(); });
})();
