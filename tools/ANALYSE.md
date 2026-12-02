# Boucle d'analyse (tous les 2 jours, 9 h Paris)

But : relever les stats, croiser contenu → site → ventes, écrire un rapport et 3 itérations dans /admin, résumer à Yanis en français.

1. **TikTok** : dans le navigateur intégré, ouvrir https://www.tiktok.com/tiktokstudio/content, exécuter `tools/tiktok-collect.js`
   (la fonction renvoie `{ posts, account }`). Ne jamais saisir d'identifiants ; si captcha ou déconnexion : s'arrêter et prévenir Yanis.
2. **YouTube Shorts** : YouTube Studio > Contenu (lecture du texte de la page) : vues, J'aime, commentaires, « Ont continué à regarder »
   si affiché. Format identique (`platform: "youtube"`).
3. **Envoi** : ouvrir https://lenas-sternenbuch.de/admin (session déjà connectée), puis dans la page :
   `fetch("/api/admin/ingest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "posts", items: posts }) })`
   et `{ type: "account", items: [account] }`.
4. **Lecture** : `fetch("/api/admin/data?p=7").then(r => r.json())` (et `p=30` pour la tendance).
5. **Analyse** avec la grille `/mnt/project-files/tiktok/qa/grille_analyse_crea.md` : hook (reste après 2 s, cible ≥ 60 %), vues complètes
   (≥ 15 %), engagement, abonnés gagnés, angle des pubs AD01–AD07 (visites site et ventes dans les 24 h), tunnel (où ça perd), argent
   (bénéfice, coût IA par livre, budget 200 €), alertes.
6. **Rapport** : `{ type: "report", title: "Analyse du JJ/MM", summary: "5 lignes max", body_md: "…", iterations: ["…", "…", "…"] }`.
7. Résumé à Yanis dans le fil « Construire le tableau de bord business » ; le fil contenu lit le même rapport dans /admin.
