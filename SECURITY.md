# 🔒 Sécurité de Trad Center

Ce que le jeu fait (offre gratuite, sans serveur payant) :

| Protection | Où |
|---|---|
| Règles Firestore strictes : champs autorisés, tailles bornées, envois plafonnés au patrimoine, pseudo non usurpable, statut « robot » non modifiable | `firebase/firestore.rules` (à publier à la main dans la console Firebase) |
| Gel total en cas de maintenance (plus aucune écriture, même des anciennes versions) | `firebase/firestore.maintenance.rules` |
| Politique CSP : pas de script externe, pas d'objet, pas de `<base>`, formulaires limités au site, HTTPS forcé | `index.html`, `bank.html`, `occaz.html` |
| Sentinelle : repère fortunes qui explosent, doubles comptes, propos interdits, demandes abusives ; sanctions automatiques | `scripts/notify.mjs` |
| Écran de pause (maintenance) avec accès créateur contrôlé | `js/pause.js`, `maintenance.json` |
| Échappement du texte des joueurs avant affichage (`TC.esc`) | partout où un nom, un message ou un discours est affiché |
| Clé de signature Android chiffrée (AES-256, mot de passe = secret GitHub) | branche `apk-key` |

Limite connue : sans serveur (Cloud Functions, forfait payant), le solde est calculé dans le jeu. Les règles et Sentinelle limitent les dégâts mais ne remplacent pas un serveur de confiance.

Signaler un problème de sécurité : écrire au créateur (Loupdewallstreet) sans publier les détails.
