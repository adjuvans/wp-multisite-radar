# Changelog — Multisite Radar

## [2.1.0] - 2026-12-05

### Refonte visuelle
- Vignettes devant chaque nom : icône du site (relevée par l'analyse, colonne `icon_url`, schéma 6, sans analyse complète à la mise à niveau : elle apparaît à la prochaine analyse de chaque site, ou tout de suite avec « Analyser tous les sites » ; changer l'icône marque le site à rafraîchir), icône et bannière des extensions (transient `update_plugins`), capture des thèmes, avatar des comptes (si les avatars sont activés). Sans image, ou si elle ne se charge pas, des initiales sur un aplat de couleur stable. Le serveur ne fait aucune nouvelle requête : le navigateur de l'administrateur charge les images, comme les écrans de WordPress (WordPress.org pour les extensions qui y sont hébergées, Gravatar pour les avatars, désactivables dans Réglages > Discussion du site principal).
- Tableaux illustrés : barre proportionnelle du nombre de sites (Extensions, Thèmes), pastilles qui disent le nombre de sites (« Activée · 9 sites ») et la version visée (« → 5.8 »).
- Vue d'ensemble en cockpit : cinq tuiles avec icône (la première compte les sites analysés ; mini-courbe des avertissements sur 30 jours ; trois puis deux tuiles entre 783 et 1 280 px), « À traiter maintenant », carte du réseau (`GET /overview/map`, 2 000 cases au plus, en cache ; chaque gravité a sa couleur et sa forme, reprises par la légende), santé du réseau, extensions les plus utilisées, derniers changements avec leur pastille, ligne d'analyse. Le graphique « Alertes, 30 derniers jours » quitte la Vue d'ensemble : les tendances restent dans Rapports.
- Alertes : une carte par règle (titre de niveau 2 sur l'écran Alertes), de la plus grave à la moins grave ; un clic filtre le tableau, un second clic ou la pastille retire le filtre ; la carte des mises à jour ouvre aussi Extensions, filtré sur les extensions qui ont une mise à jour, et propose ce même lien « Ouvrir Extensions » dans le cockpit et dans le widget.
- Panneaux du site, d'une extension, d'un thème et d'un compte : en-tête illustré, trois chiffres clés, détail en sections (part du réseau, sites avec alerte, jauge de stockage, capture du thème actif). Bouton « Réanalyser » dans la fiche d'un site.
- Widget du tableau de bord réseau : cinq tuiles avec icône ; les trois cartes « À traiter maintenant » remplacent la liste « Principales alertes ».
- Le texte de confidentialité et le readme nomment WordPress.org et Gravatar, et disent que le serveur n'envoie rien tandis que le navigateur charge ces images.

### Divers
- L'adresse du plugin (en-tête `Plugin URI`) mène à la page du produit : https://adjuvans.fr/produits/multisite-radar/.

## [2.0.0] - 2026-12-05

Première version publique, destinée à WordPress.org et au dépôt ADJUVANS. Elle reprend la 2.0.0-rc.5 sans changement de code ; seules la version, les captures d'écran et le journal du readme (une seule entrée pour la 2.0.0) changent.

## [2.0.0-rc.5] - 2026-12-05

### Corrections de la recette de la rc.4
- Comptes : avec toutes les colonnes affichées, le tableau tient dans l'écran dès 1280 px. La colonne « Contenus publiés » passait sous la colonne fixe « Actions » et ses chiffres semblaient absents.
- Analyse : le compteur avance aussi quand l'analyse tourne en arrière-plan (il restait à 0 jusqu'à la fin), et l'interface n'annonce plus « L'analyse continue en arrière-plan » tant que des sites sont analysés. Lots de l'interface ramenés de 8 à 3 secondes.
- Panneau d'un compte : une ligne « Sur d'autres sites (non membre) » compte les contenus publiés sur des sites dont le compte n'est pas membre, et le total du panneau est désormais celui de la liste. REST : `published_elsewhere` dans `GET /users/{id}`.

## [2.0.0-rc.4] - 2026-12-04

### Interface
- Bouton « Rechercher les mises à jour » à côté de la pastille de version, sur tous les écrans du plugin (paquet ADJUVANS, droit `update_plugins`) : le résultat s'affiche à côté (« À jour », « 2.0.0 disponible » avec un lien vers l'écran des mises à jour, ou « Échec de la vérification » avec la raison au survol). Une version plus récente déjà connue s'annonce sans clic.
- Comptes : une capacité donnée à un compte seul (`edit_posts`…) ne s'affiche plus comme un rôle ; les rôles propres à un sous-site restent affichés.

## [2.0.0-rc.3] - 2026-12-04

### Distribution par le dépôt ADJUVANS
- Les versions sont publiées sur `repo.adjuvans.fr/wp-multisite-radar/` (`make release`) et les sites se mettent à jour comme pour tout plugin : écran « Mises à jour » du réseau, mise à jour en un clic ou automatique, « Voir les détails » avec le journal des modifications. Le plugin s'appuie sur l'en-tête `Update URI` et le filtre `update_plugins_repo.adjuvans.fr` ; la réponse du dépôt est gardée 12 heures (1 heure après un échec), et le paquet doit être servi en HTTPS depuis le dossier de `releases.json`.
- Recherche immédiate : carte « Mises à jour » des réglages (versions installée et publiée, date du dernier contrôle, bouton « Rechercher les mises à jour ») et lien « Rechercher les mises à jour » sous le plugin, dans les extensions du réseau. REST : `GET /updates`, `POST /updates/check` (droit `update_plugins`).
- `MSRADAR_UPDATES` à `false` coupe la recherche ; `MSRADAR_UPDATE_URL` désigne un autre `releases.json`.
- Le texte de confidentialité et le readme signalent la requête vers `repo.adjuvans.fr`.

### Outillage de publication
- Fin du déploiement FTP sur des sites (`make deploy-test`, `make deploy-prod`, `bin/deploy.sh`).
- Deux paquets : `make dist` (ADJUVANS, avec l'updater) et `make dist-wporg` (WordPress.org, sans `includes/Updates/` ni `Update URI`, vérifié par `bin/package.sh`). Plugin Check, en CI et par `make plugin-check`, porte sur le paquet WordPress.org. Chaque ZIP a son `.sha256`.
- `make release` : paquet, `dist/releases.json` tiré de `readme.txt` (`bin/release-json.mjs`), puis envoi par lftp du ZIP, de son sha256, des images et de `releases.json` en dernier ; confirmation « oui », arbre Git propre et tag `vX.Y.Z` sur HEAD exigés ; `DRY=1` simule. `make release-init` crée le dossier du dépôt et son `.htaccess`.
- `.env` : un seul bloc `REPO_*` (`make env`) ; `make help` en sections ; `make test-release` teste les paquets et la publication contre un FTP local, aussi en CI.

## [2.0.0-rc.2] - 2026-10-05

### Remarques de la recette de la rc.1
- Un clic n'importe où sur une ligne ouvre le détail, sur tous les écrans ; Alertes ouvre le panneau du site sans quitter l'écran. L'action de détail passe dans le menu « ⋮ » : la colonne d'actions ne cache plus de colonnes.
- Les actions groupées s'affichent au-dessus du tableau dès qu'une ligne est cochée.
- Extensions et Thèmes : tri par état, version et mise à jour, couleur par état, filtre d'état toujours visible (comme la gravité dans Alertes et le niveau d'alerte dans Sites).
- Comptes : e-mail (pour qui peut gérer les utilisateurs du réseau), prénom et nom, rôles, contenus publiés, et un panneau du compte (`GET /users/{id}`). Les contenus publiés par auteur sont relevés pendant l'analyse (table `msradar_site_authors`, schéma 5).
- Widget du tableau de bord : tuiles cliquables, pastille de gravité pour chaque alerte principale.
- Bouton d'export libellé ; badge de version préliminaire en clair.

## [2.0.0-rc.1] - 2026-10-05

### Jalon M7 — Publication
- Candidate à la version 2.0.0, prête pour WordPress.org : readme complet et vérifié en CI, icône, bannière et sept captures générées par script, nouvelle icône du menu.
- Plugin Check sans erreur ni avertissement, vérifié en mode strict en CI et par `make plugin-check`. Chaque requête SQL directe porte sa justification.
- Banc de performance `make bench` ; résultats sur 1 000 et 5 000 sites dans `docs/benchmarks.md`.
- Bloc « Network sites » : les sites proposés se chargent à la demande (`GET /sites-menu/sites`), au lieu d'une liste complète injectée dans l'éditeur.
- Sites : « Analyse again » pendant une analyse le signale ; le tableau tient sur un écran de 1440 px.
- Graphiques : couleurs contrastées et un motif de trait par série, points isolés ronds, message quand aucune mesure n'existe. Journal : message propre à un filtre vide, retour à la première page quand le site change.
- Récapitulatif : un envoi manqué (WP-Cron en retard) part les jours suivants, une fois ; ses 7 jours de changements sont gardés même avec une rétention plus courte. Chaque étape de la tâche quotidienne de l'historique est indépendante.
- Accessibilité : audit de tous les onglets de la fiche et du widget du tableau de bord.
- Publication : workflow manuel « Deploy to WordPress.org », procédure `docs/release.md`, actions GitHub sur Node 24.

## [2.0.0-beta.6] - 2026-10-05

### Jalon M6 — Historique et rapports
- Journal des changements du réseau : sites créés ou supprimés, extensions activées ou désactivées (sur un site ou sur le réseau), thème changé, alertes apparues ou résolues. La première analyse d'un site sert de référence.
- Relevé quotidien des mesures de chaque site ; journal et relevés purgés au-delà de la rétention réglée (90 et 365 jours par défaut, carte « Historique » des réglages).
- Nouvelle page « Rapports » : tendances du réseau (sites, contenus et médias, sites par alerte la plus grave), « Quoi de neuf », réglage du récapitulatif hebdomadaire par e-mail et envoi d'un e-mail de test.
- Fiche d'un site : onglet « Historique » (tendances et derniers changements). Vue d'ensemble : derniers changements et alertes des 30 derniers jours.
- Widget « Multisite Radar » sur le tableau de bord réseau.
- REST : `GET /events`, `GET /reports/trends`, `POST /reports/digest/test`. Ability `multisite-radar/recent-changes`.
- Schéma version 4 (tables `msradar_events` et `msradar_snapshots`) ; la mise à jour depuis la 2.0.0-beta.5 ne relance pas d'analyse.

## [2.0.0-beta.5] - 2026-10-03

### Jalon M5 — Intégrations
- WP-CLI : nouvelles commandes `wp multisite-radar alerts`, `plugins list`, `themes list`, `export` et `settings get|set`, avec les formats habituels de WP-CLI. `export` accepte les filtres de la route REST de la ressource et écrit dans un fichier ou sur la sortie standard ; `settings set` applique la validation de la page Réglages.
- Abilities API : cinq abilities en lecture seule, `multisite-radar/network-summary`, `list-sites`, `get-site`, `find-extension-usage` et `list-alerts`, sur le site principal, réservées aux comptes qui ont le droit `msradar_view`. Aucune adresse e-mail n'est renvoyée.
- Réglages : section « Intégrations ». L'interrupteur « Permettre aux assistants IA de lire l'audit par MCP », désactivé par défaut, les propose aux clients MCP de l'extension MCP Adapter.
- REST : chaque route de lecture publie le schéma de ses éléments.

## [2.0.0-beta.4] - 2026-10-02

### Jalon M4 — Santé avancée
- Nouvelles mesures de chaque site : espace disque du dossier d'envoi (mesure bornée à 2 secondes, affichée « au moins … » si elle s'arrête avant la fin), taille des tables, poids des options chargées automatiquement, tâches planifiées en retard. Repli sur `SHOW TABLE STATUS` quand `information_schema` est refusé.
- Huit nouvelles règles d'alertes : site sans administrateur, thème actif manquant, mises à jour en attente, adresse en http sur un réseau en https, quota d'envoi presque atteint, options chargées automatiquement trop lourdes, site masqué aux moteurs de recherche, tâches planifiées en retard.
- Réglages : section « Règles d'alertes » (activer, gravité, paramètres de chaque règle, y compris les règles ajoutées par d'autres extensions) et interrupteur « Mesurer l'espace disque ». Seules les valeurs modifiées sont enregistrées.
- REST : `GET /alert-rules` ; la fiche d'un site expose `cron`, les listes `disk_is_estimate`.
- Les alertes sont recalculées dès que la liste des mises à jour disponibles, les thèmes installés, les quotas d'envoi ou l'adresse du site principal changent.
- La mise à jour relance une analyse complète du réseau pour remplir les nouvelles mesures (version de schéma 3).

## [2.0.0-beta.3] - 2026-10-02

### Jalon M3 — Inventaire croisé
- Pages Plugins, Thèmes et Utilisateurs, avec leurs routes REST (`GET /plugins`, `GET /plugins/{plugin}/sites`, `GET /themes`, `GET /themes/{stylesheet}/sites`, `GET /users`, `GET /inventory/summary`).
- Plugins : statut (activé sur le réseau, actif sur certains sites, inutilisé, introuvable), nombre de sites, mise à jour disponible ; un clic ouvre la liste des sites qui l'utilisent. MU-plugins et drop-ins exclus.
- Thèmes : thème parent, autorisation sur le réseau, sites où il est actif ou parent du thème actif ; un thème parent d'un thème actif n'est pas « inutilisé ».
- Utilisateurs : nombre de sites de chaque compte (tous réseaux), super-admins, filtres « aucun site » et « plusieurs sites » ; aucune adresse e-mail lue ni affichée. Résultats en cache objet 10 minutes.
- Vue d'ensemble : tuiles « Extensions inutilisées », « Thèmes inutilisés » et « Mises à jour disponibles ». Tant que des sites restent à analyser, les pages d'inventaire le signalent.
- Exports CSV et JSON des plugins et des thèmes. Un export interrompu en cours de flux se termine par un marqueur visible (dernière ligne CSV, clés `incomplete` et `error` en JSON).
- Fiche site : noms de rôles traduits dans l'onglet Utilisateurs, ordre stable d'une page à l'autre.
- Squelettes de chargement à la place des spinners.
- DataViews n'est plus embarqué dans chaque vue : un fichier partagé (`build/admin/dataviews.js`), gardé en cache par le navigateur d'une page à l'autre.
- `npm run plugin-zip` appelle `make dist`.

## [2.0.0-beta.2] - 2026-10-02

- Interface en français : traduction fr_FR livrée dans `languages/`, y compris les textes de DataViews (filtres, pagination, colonnes), repris de la traduction officielle de WordPress quand elle existe.
- Pastille de version à côté du titre de chaque page, orange pour une version préliminaire.
- Pied de page des pages du plugin : signature ADJUVANS (adjuvans.fr, contact@adjuvans.fr), licence GPL-3.0 ou ultérieure, licences tierces (`build/third-party-licenses.txt`, généré au build) et version du plugin.
- Auteur du plugin : ADJUVANS.
- Outillage : `Makefile` (`make dist`, `make i18n`, `make check`, `make e2e`, `make version`), déploiement FTP vers les serveurs de test et de production (`make deploy-test`, `make deploy-prod`, paramètres dans `.env`).

## [2.0.0-beta.1] - 2026-10-01

### Jalon M2 — Interface
- Interface d'administration réseau en React : Vue d'ensemble (tuiles, « À traiter », analyse pilotée par l'interface), Sites (DataViews, filtres, tri, recherche, état dans l'URL, fiche latérale avec lien profond), Alertes (site × règle, regroupées par règle), Réglages (DataForm).
- Première vue sans indicateur de chargement : données préchargées par PHP et cache `msradar/core` hydraté au démarrage ; un point d'entrée et une feuille de style par vue.
- Préférences d'affichage par utilisateur (`GET/POST /preferences`), exports CSV (UTF-8 avec BOM, formules neutralisées) et JSON en flux ; en cas d'échec avant la première sortie l'export renvoie une vraie erreur 500, et il s'arrête proprement en cours de flux.
- REST : `GET /alerts`, `GET /sites/{id}/users` (sans e-mail), sélection `include`, erreurs 500 sur lecture en échec, filtre `inactive_since` aligné sur la règle « inactive ».
- Réglages : un slug d'extension obsolète ne bloque plus l'enregistrement.
- Module « menu des sites » : cache par réseau, shortcode `[msradar_sites]`, metabox des menus, bloc `multisite-radar/sites-list`, alias 1.x pour les installations migrées. La metabox « Network sites » est masquée par défaut pour les utilisateurs qui n'ont jamais enregistré les Options de l'écran des menus (comportement de WordPress) : l'activer dans Options de l'écran.
- Socle : un seul budget de travail par requête cron, curseur de recalcul lié aux réglages d'alertes, schéma v2 (colonne `siteurl`, listes sans la colonne `data`), action `msradar_error` pour les erreurs de stockage attrapées dans les hooks.
- Outillage : `@wordpress/scripts` 36, Vitest, Playwright sur wp-env multisite avec audit axe, synchronisation des versions (`npm run version:check`).

---

## [2.0.0-alpha.1] - 2026-10-01

Réécriture complète sous le nom **Multisite Radar** (slug `multisite-radar`). Voir la spec dans `docs/superpowers/specs/`.

### Jalon M1 — Fondations
- Collecte hybride : SQL agrégé sur les tables de chaque site + relevé des types enregistrés dans le contexte du site (libellés et origines exacts).
- Tables réseau `msradar_sites` et `msradar_site_extensions`, file d'analyse WP-Cron par lots avec verrou.
- Moteur d'alertes réglable (règles `no_users`, `inactive`, `high_media`).
- Multi-réseau : chaque réseau analyse ses propres sites et recalcule leurs alertes avec ses propres réglages (cron, `POST /scan/batch`, WP-CLI) ; le verrou d'analyse reste commun.
- API REST `multisite-radar/v1` (sites, analyse, réglages, synthèse des alertes).
- Commandes `wp multisite-radar scan|probe|sites list`. `scan` exige exactement une option parmi `--all`, `--dirty` et `--site=<id>` ; `--site` n'analyse (et, avec `--probe`, ne relève) que ce site, sans vider le reste de la file.
- Migration automatique des réglages et des éléments de menu de la 1.x.
- Outillage : PHPUnit multisite, WPCS, PHPStan niveau 6, CI GitHub Actions, Plugin Check, test d'acceptation E2E sur un multisite neuf (`bin/e2e.sh`).

---

## [1.6.0] - 2025-12-10

### 🐛 Correction critique
- **Erreur fatale PHP** : Correction des apostrophes non échappées dans les chaînes de traduction i18n
  - Remplacement des guillemets simples par des guillemets doubles dans toutes les fonctions `__()`
  - Affectait : NPU_Network_Overview.php et NPU_Core.php

### 🚀 Nouvelles fonctionnalités
- **Système de cache intelligent** : Les données des sites sont maintenant mises en cache (durée configurable)
- **Bouton de rafraîchissement** : Permet de rafraîchir manuellement le cache avec rate limiting
- **Export de données** :
  - Export CSV : Toutes les données des sites dans un format Excel/Google Sheets
  - Export JSON : Format structuré pour intégration avec d'autres outils
  - Boutons directement dans l'interface d'administration
- **Système d'alertes intelligent** :
  - Détection automatique des sites nécessitant de l'attention
  - Sites sans utilisateurs (orphelins)
  - Sites inactifs depuis X mois (configurable)
  - Sites avec quota de médias élevé (configurable)
  - Panneau de résumé en haut de page
  - Badges colorés sur chaque site avec détails au survol
  - 3 niveaux de sévérité : erreur (rouge), avertissement (orange), info (bleu)
- **Colonnes personnalisables** : Options de l'écran permettant d'afficher/masquer les colonnes
  - Personnalisation du nombre de sites par page
  - Préférences sauvegardées par utilisateur
  - CPT personnalisés et taxonomies personnalisées masqués par défaut
- **Configuration centralisée** : Nouveau fichier `config.php` pour gérer tous les paramètres
- **Gestion d'erreurs améliorée** : Try/catch autour des opérations critiques avec logging

### ⚡ Améliorations de performance
- **Optimisation de la pagination** : Ne charge que les sites de la page courante au lieu de tous les sites
- **Réduction drastique des requêtes SQL** : Sur un réseau de 50 sites, passage de ~500 requêtes à ~20 requêtes par page
- **Temps de chargement** : Amélioration de 80-90% sur les gros réseaux (après le premier chargement)

### 🔧 Refactoring du code
- Refactoring complet de `NPU_Network_Overview::prepare_items()` :
  - Extraction de `format_site_data()`
  - Extraction de `format_post_types()`
  - Extraction de `format_taxonomies()`
- Nouvelle classe `NPU_Cache` pour gérer tout le système de cache
- Meilleure séparation des responsabilités

### 🐛 Corrections de bugs
- **CSS jamais chargé** : Correction du hook `admin_enqueue_scripts` (mauvais slug de page)
- **Double initialisation** : Suppression de l'appel en double de `NPU_Network_Sites_Menu::init()`
- **Text domain incohérent** : Uniformisation à `npu-core`
- **Code mort** : Suppression de la méthode `render_stat_page()` non utilisée
- **Avertissement PHP** : Vérification de l'existence de la propriété `publish` avant accès

### 📦 Nouveaux fichiers
- `network-plugin-utilities/config.php` - Configuration centralisée
- `network-plugin-utilities/src/NPU_Cache.php` - Classe de gestion du cache
- `network-plugin-utilities/src/NPU_Export.php` - Classe de gestion des exports (CSV/JSON)
- `network-plugin-utilities/src/NPU_Alerts.php` - Système de détection d'alertes
- `network-plugin-utilities/CHANGELOG.md` - Historique des modifications

### 🔄 Hooks automatiques ajoutés
Le cache est automatiquement invalidé lors de :
- Création d'un nouveau site (`wpmu_new_blog`)
- Archivage/désarchivage d'un site (`archive_blog`, `unarchive_blog`)
- Suppression d'un site (`delete_blog`)

---

## [1.5.1] - 2025-12-10

### 🐛 Corrections de bugs
- Correction du hook CSS qui empêchait le chargement des styles
- Correction du text domain incohérent
- Suppression de la double initialisation de NPU_Network_Sites_Menu

---

## [1.5.0] - Versions antérieures

Version initiale stable avec :
- Vue d'ensemble des sites du réseau
- Tracking des CPT et taxonomies personnalisés
- Intégration dans les menus WordPress
- Affichage des plugins locaux, utilisateurs, statistiques
