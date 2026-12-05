# Multisite Radar

Multisite Radar donne aux administrateurs d'un réseau WordPress multisite une vue de tout le réseau d'un coup d'œil : chaque site, extension, thème et compte, et les sites qui demandent de l'attention. Il ne fait que lire et analyse le réseau en arrière-plan, par petits lots, sans le ralentir. Son serveur n'envoie rien à l'extérieur (hors contrôle des mises à jour du paquet ADJUVANS) ; le navigateur de l'administrateur charge les images des écrans : icônes et bannières des extensions (depuis WordPress.org pour celles qui y sont hébergées) et avatars Gravatar, que l'on peut désactiver dans Réglages > Discussion du site principal. Il succède à Network Plugin Utilities 1.x.

- Page du produit : https://adjuvans.fr/produits/multisite-radar/
- Distribué par le dépôt de releases ADJUVANS ; une version pour WordPress.org est prévue.

![Vue d'ensemble de Multisite Radar : tuiles de chiffres clés, points à traiter, carte du réseau, santé du réseau, extensions les plus utilisées et derniers changements](.wordpress-org/screenshot-1.png)

## Fonctionnalités

Tout se trouve dans l'administration du réseau, menu « Multisite Radar » : Vue d'ensemble, Sites, Extensions, Thèmes, Comptes, Alertes, Rapports, Réglages.

- **Vue d'ensemble en cockpit** : cinq tuiles (sites analysés, sites en erreur, sites avec avertissements et leur courbe sur 30 jours, mises à jour disponibles, éléments inutilisés), « À traiter maintenant » (les trois règles les plus graves), carte du réseau (une case par site, avec la couleur et la forme de son alerte la plus haute), santé du réseau, extensions les plus utilisées, derniers changements et état de l'analyse.
- **Sites** : un tableau de tous les sites (thème, comptes, contenus, médias, disque et base, dernière activité, alertes), avec recherche, filtres, tri et export CSV ou JSON de la vue. Le panneau d'un site montre ses chiffres clés, ses alertes, son thème, son stockage, ses types de contenu avec l'extension ou le thème qui les déclare, ses comptes, ses extensions et son historique.
- **Extensions et Thèmes** : qui utilise quoi (barre du nombre de sites), extensions activées sur le réseau, thèmes parents et enfants, éléments inutilisés, mises à jour avec la version visée, part du réseau.
- **Comptes** : les comptes de tout le réseau, leurs rôles sur chaque site et leurs contenus publiés ; filtres super-admins et comptes sans site ; e-mail pour qui peut gérer les utilisateurs du réseau.
- **Alertes** : une carte par règle, de la plus grave à la moins grave ; un clic filtre le tableau des alertes. Onze règles livrées : site sans utilisateurs, site sans administrateur, site inactif, beaucoup de médias, thème actif manquant, mises à jour en attente, adresse en http sur un réseau en https, quota d'envoi presque atteint, autoload trop lourd, masqué aux moteurs de recherche, tâches planifiées en retard. Chacune se désactive, change de gravité et se règle ; d'autres extensions peuvent en ajouter avec le filtre `msradar_alert_rules`.
- **Images** : icône du site, icône de l'extension, capture du thème, avatar du compte, ou à défaut des initiales sur un aplat de couleur stable. Le navigateur charge les images, comme sur les écrans de WordPress ; le serveur ne fait aucune requête pour elles.
- **Historique et rapports** : journal des changements, relevés quotidiens, courbes de tendance, récapitulatif hebdomadaire par e-mail, widget du tableau de bord réseau (cinq tuiles et trois cartes « À traiter maintenant »).
- **Ligne de commande et assistants IA** : commandes WP-CLI et abilities en lecture seule (détail ci-dessous).
- **Menu des sites du réseau** (module facultatif) : bloc « Sites du réseau », shortcode et éléments de menu de navigation, avec les alias de la 1.x.

## Prérequis et installation

WordPress 6.9 ou plus en multisite, PHP 7.4 ou plus.

**Paquet ADJUVANS (recommandé)** : prendre le ZIP du paquet ADJUVANS (publié sur https://repo.adjuvans.fr/wp-multisite-radar/, voir aussi la [page du produit](https://adjuvans.fr/produits/multisite-radar/), ou construit par `make dist`), puis Administration du réseau > Extensions > Ajouter une extension > Téléverser une extension, et activer l'extension sur le réseau. Les mises à jour arrivent ensuite comme pour toute extension : écran « Mises à jour » du réseau, en un clic ou automatiquement.

**Installation manuelle** : copier le dossier `multisite-radar` contenu dans le ZIP dans `wp-content/plugins/`, puis l'activer sur le réseau. Depuis une copie du dépôt cloné, construire d'abord l'interface avec `npm install && npm run build`, puis compiler les traductions françaises avec `make i18n` (WP-CLI requis) ; Composer n'est pas nécessaire à l'exécution, le plugin ayant son propre chargeur de classes. Plus simple : `make dist` produit le ZIP.

Ouvrir ensuite Administration du réseau > Multisite Radar : la première analyse se lance depuis la Vue d'ensemble et continue en arrière-plan (WP-Cron) ; `wp multisite-radar scan --all` la fait d'une traite.

Depuis Network Plugin Utilities 1.x : supprimer l'extension obligatoire 1.x (son dossier et son fichier de chargement dans `wp-content/mu-plugins`), puis activer Multisite Radar sur le réseau ; les réglages et les éléments de menu sont convertis.

## Ligne de commande et Abilities

Ligne de commande (`wp help multisite-radar` pour le détail) :

| Commande | Rôle |
|---|---|
| `wp multisite-radar scan --all\|--dirty\|--site=<id> [--probe]` | Analyse |
| `wp multisite-radar sites list` | Sites, filtrables par alerte, thème, extension |
| `wp multisite-radar alerts [--severity] [--rule]` | Alertes, une ligne par site et par règle |
| `wp multisite-radar plugins list [--unused]`, `themes list [--unused]` | Inventaire |
| `wp multisite-radar export --resource=sites\|plugins\|themes [--format=csv\|json] [--output=<fichier>]` | Export, avec les filtres de la route REST |
| `wp multisite-radar settings get [<clé>]`, `settings set <clé> <valeur>` | Réglages (clé en chemin pointé, valeur JSON) |

Historique : le journal des changements (`msradar_events`) et les relevés quotidiens (`msradar_snapshots`) sont écrits par les analyses et par la tâche quotidienne `msradar_daily`, puis purgés selon la rétention des réglages (90 et 365 jours par défaut). Le récapitulatif hebdomadaire part le jour réglé, un e-mail par destinataire.

Abilities (Abilities API de WordPress, lecture seule, droit `msradar_view`) : `multisite-radar/network-summary`, `list-sites`, `get-site`, `find-extension-usage`, `list-alerts`, `recent-changes`. Elles sont exposées en REST (`/wp-abilities/v1/abilities/<nom>/run`, en GET) et, si le réglage « Intégrations » l'autorise (désactivé par défaut), aux clients MCP de l'extension MCP Adapter.

Droits : `msradar_view` (lecture, `manage_network` par défaut) et `msradar_manage` (réglages et analyse, `manage_network_options` par défaut), à redéfinir avec le filtre `msradar_capability_map`.

## Distribution

Les versions sont publiées sur le dépôt de releases ADJUVANS, `https://repo.adjuvans.fr/wp-multisite-radar/` (`make release`). Les sites qui ont installé ce paquet se mettent à jour comme pour tout plugin : l'en-tête `Update URI` du plugin désigne ce dépôt, et `includes/Updates/` répond à WordPress avec son `releases.json`. « Rechercher les mises à jour maintenant » (Réglages) et « Rechercher les mises à jour » (ligne du plugin, extensions du réseau) forcent le contrôle.

La publication sur WordPress.org est prête : `make dist-wporg` produit un paquet sans `includes/Updates/` ni `Update URI`, le seul que vérifie Plugin Check.

- `readme.txt` est la page du plugin sur WordPress.org et la source de la modale « Voir les détails » ; `npm run readme:check` le vérifie (CI et `make lint`).
- `.wordpress-org/` contient l'icône, la bannière et les captures, publiées dans le dossier `assets` du SVN et jamais dans le zip. `npm run wporg:assets` régénère l'icône et la bannière depuis `bin/wporg-assets/`. `npm run screenshots:seed` puis `npm run screenshots` (wp-env démarré) régénèrent les captures.
- Procédure complète : `docs/release.md`.

## Développement

Le `Makefile` regroupe les commandes ci-dessous (`make` seul affiche l'aide) :

```bash
make install          # dépendances npm et Composer
make i18n             # catalogue .pot, vérification et compilation des traductions (WP-CLI)
make dist             # paquet ADJUVANS : dist/multisite-radar-<version>.zip et son .sha256
make dist-wporg       # paquet WordPress.org, sans l'updater : dist/wporg/multisite-radar-<version>.zip
make plugin-check     # Plugin Check (wp-env démarré) sur le paquet WordPress.org : zéro erreur et zéro avertissement
make release DRY=1    # publication sur repo.adjuvans.fr, simulée ; sans DRY, demande « oui »
make check            # lint + tests PHPUnit et Vitest
make e2e WP_ENV_PORT=8890   # bout en bout ; make e2e-stop pour arrêter wp-env
make bench            # banc de performance (BENCH_DB_*, BENCH_SITES=1000) ; résultats dans docs/benchmarks.md
make version VERSION=x.y.z  # en-tête, constante, readme.txt, package.json et lock
```

Le paquet WordPress.org contient le même arbre que celui validé par Plugin Check en CI ; le paquet ADJUVANS y ajoute `includes/Updates/` et l'en-tête `Update URI`. `npm run plugin-zip` appelle `make dist`.

Traductions : les textes source sont en anglais ; `languages/multisite-radar-fr_FR.po` fournit le français. `make i18n` régénère `languages/multisite-radar.pot` à partir du PHP et du JS compilé, y compris les textes de DataViews, fusionne les `.po`, puis compile les fichiers chargés par WordPress (`.mo`, `.l10n.php`, `.json`, non versionnés). Il échoue tant qu'une chaîne n'est pas traduite : la compléter dans le `.po` et relancer. `make dist` passe par la même étape.

Publication (requiert `lftp`) : `make env` crée `.env` à partir de `.env.example`, puis renseigner le bloc `REPO_*`. Procédure complète, garde-fous et dépannage : `docs/release.md`.

PHP :

```bash
composer install
bin/test-db.sh        # une fois : crée la base wordpress_test
bin/test.sh           # tests PHPUnit (multisite)
composer lint         # WPCS
composer analyse      # PHPStan niveau 6
```

Interface (Node 24, voir `.nvmrc`) :

```bash
npm install
npm run build         # build/ (livré, ignoré par git)
npm run start         # build en continu
npm run test:unit     # Vitest
npm run lint:js && npm run lint:css
npm run version:check # MSRADAR_VERSION = en-tête = readme.txt = package.json
```

Tests de bout en bout (Docker) :

```bash
npm run wp-env -- start && npm run e2e:setup && npm run test:e2e
npm run wp-env -- stop
```

Le port par défaut est 8888 ; s'il est occupé, le surcharger avec `WP_ENV_PORT`, `WP_ENV_TESTS_PORT` et `WP_BASE_URL` :

```bash
WP_ENV_PORT=8890 WP_ENV_TESTS_PORT=8891 WP_BASE_URL=http://localhost:8890 npm run wp-env -- start
WP_ENV_PORT=8890 WP_ENV_TESTS_PORT=8891 WP_BASE_URL=http://localhost:8890 npm run e2e:setup
WP_ENV_PORT=8890 WP_ENV_TESTS_PORT=8891 WP_BASE_URL=http://localhost:8890 npm run test:e2e
```

## Documentation

- Spec de la 2.0 : `docs/superpowers/specs/2026-10-01-multisite-radar-v2-design.md`
- Spec de la 2.1 (refonte visuelle) : `docs/superpowers/specs/2026-12-04-multisite-radar-2.1-visual-design.md`
- Plans : `docs/superpowers/plans/`
- Publication : `docs/release.md` ; performances : `docs/benchmarks.md`
- Journal des versions : `CHANGELOG.md`

## Licence

GPL-3.0 ou ultérieure (`LICENSE`). © ADJUVANS — https://adjuvans.fr
