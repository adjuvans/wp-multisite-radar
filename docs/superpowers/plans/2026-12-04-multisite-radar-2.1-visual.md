# Multisite Radar 2.1 — refonte visuelle : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** livrer la **2.1.0**, une interface qui se lit d'un coup d'œil : vignettes devant chaque nom, tableaux illustrés, cockpit avec carte du réseau, fil d'attention sur l'écran Alertes, panneaux de détail illustrés, widget du tableau de bord en tuiles et cartes.

**Architecture :**
- **Données.** Le serveur ne fait aucune nouvelle requête vers l'extérieur. Il renvoie des adresses d'images qu'il a déjà : icône et bannière des plugins (transient `update_plugins`), capture des thèmes installés, avatar des comptes (`get_avatar_url()`), icône des sites relevée par l'analyse et gardée dans la colonne `icon_url` (schéma 6). Une route `GET /overview/map` donne une case par site pour la carte du réseau, en cache objet.
- **Interface.** Neuf composants partagés dans `src/components/` (`Thumb`, `PanelHeader`, `KpiTiles`, `PanelSection`, `AttentionCard`, `Sparkline`, `Donut`, `BarList`, `SiteMap`), en SVG et CSS maison, toutes les couleurs en variables CSS. Les écrans existants les assemblent ; le comportement des tableaux de la rc.2 ne change pas.
- **Widget.** Toujours rendu en PHP sans JavaScript, styles en ligne : cinq tuiles avec icône, puis les trois cartes « À traiter maintenant ».

**Tech Stack :** inchangée depuis la 2.0.0.
- PHP 7.4 à 8.4, WordPress ≥ 6.9 multisite, PHPUnit 9.6 + wp-phpunit, WPCS 3, PHPStan 2 niveau 6.
- Node 24, `@wordpress/scripts` 36.0.0 (Vitest), React 18.3, `@wordpress/dataviews` 19.1.0 (épinglé), `@wordpress/components` 41, `@wordpress/icons` 17.
- Playwright 1.63 + `@wordpress/e2e-test-utils-playwright` + `@axe-core/playwright` sur `@wordpress/env` 11.16 (multisite).

**Spec :** `docs/superpowers/specs/2026-12-04-multisite-radar-2.1-visual-design.md`. Pour le reste, la spec v2 (`docs/superpowers/specs/2026-10-01-multisite-radar-v2-design.md`) reste la référence, en particulier § 6 (interface) et § 9 (sécurité et confidentialité).

**Prérequis :**
- La 2.0.0 est publiée (rc.5 puis 2.0.0, dont la ligne « Sur d'autres sites (non membre) » du panneau du compte). Créer la branche `v2.1` depuis le tag `v2.0.0`.
- Les extraits de ce plan ont été relevés sur `main` à 4b07bb1 (2.0.0-rc.4). Si la 2.0.0 a changé un fichier touché ici (panneau du compte, panneau d'analyse, colonne « Contenus publiés »), garder ses changements et y appliquer ceux de la tâche ; les numéros de ligne cités sont indicatifs.

## Global Constraints

- **Langue :** documentation, commentaires de code et messages à l'utilisateur en français ; identifiants, messages de commit et chaînes de l'interface en anglais.
- **PHP ≥ 7.4** (`composer.json` : plateforme `php 7.4.33`). Interdits :
  - `enum`, `readonly`, `match`, types union, promotion de propriétés, type `mixed`, `str_contains`, `str_starts_with`, `str_ends_with` ;
  - arguments nommés, opérateur nullsafe `?->`, ternaire court `?:`, déstructuration courte `[ $a, $b ] = …`.

  Autorisés : propriétés typées, fonctions fléchées `fn`, `??` et `??=`.
- **WordPress ≥ 6.9, multisite obligatoire.** L'interface n'existe que dans l'administration réseau.
- **Noms :** text domain `multisite-radar`, namespace `MultisiteRadar\`, préfixe `msradar_` (options, hooks, groupes de cache, handles, classes CSS `msradar-`) ; routes REST sous `multisite-radar/v1`.
- **Droits :** toute nouvelle route REST a `permission_callback => [ $this, 'can_view' ]` (droit `msradar_view`) ; rien ne change pour les routes existantes.
- **Aucune nouvelle requête HTTP du serveur vers l'extérieur.** Les images sont chargées par le navigateur de l'administrateur, comme les écrans Extensions, Mises à jour et Utilisateurs de WordPress. Jamais de `wp_remote_*`, de `download_url()`, de `wp_safe_remote_*`.
- **Aucune nouvelle dépendance** JS ni PHP (`package.json`, `composer.json` inchangés hors `make version`). Graphiques en SVG écrit à la main, comme `src/components/trend-chart.jsx`.
- **Couleurs :** toutes les couleurs des nouveaux styles passent par des variables CSS `--msradar-*` (définies sur `.msradar-app`, et sur `.msradar-widget` pour le widget) ; accent : `var(--wp-admin-theme-color)`. Jamais l'information par la couleur seule : chaque gravité est aussi écrite.
- **Sorties échappées :** PHP `esc_html()`, `esc_attr()`, `esc_url()` (adresses venues d'un transient ou d'un filtre : `esc_url_raw()` à la lecture, protocoles `http`/`https`) ; JS : jamais de `dangerouslySetInnerHTML`, pas d'emojis (une croix de fermeture est l'icône `closeSmall`).
- **Chaînes :**
  - en anglais dans le code ; PHP `__()` / `esc_html__()` / `_n()`, JS `__` / `_n` / `_x` / `sprintf` de `@wordpress/i18n` ;
  - toujours le domaine `multisite-radar` et un commentaire `translators:` dès qu'il y a un placeholder ;
  - une tâche qui ajoute une chaîne ne touche ni au `.pot` ni aux `.po` : la tâche 13 lance `make i18n`, qui **échoue tant qu'une chaîne n'est pas traduite** ; on traduit alors dans `languages/multisite-radar-fr_FR.po`, puis on relance jusqu'au succès.
- **SQL :** `$wpdb->prepare()` partout, `%i` pour les identifiants ; requêtes directes seulement dans `includes/Storage/`, `includes/Install/`, `includes/Collector/` ; une lecture qui échoue lève `\RuntimeException` (`check_read()`).
- **Annotations phpcs :** code précis et justification **en anglais** après ` -- ` ; jamais `phpcs:ignoreFile`.
- **Garde d'accès direct :** `defined( 'ABSPATH' ) || exit;` dans les 50 premières lignes de chaque fichier PHP livré (vérifié par `DirectAccessGuardTest`).
- **Style PHP :** WPCS ; tableau associatif de plus d'un élément sur plusieurs lignes ; commentaires en français.
- **JS :**
  - `.jsx` pour tout fichier qui contient du JSX, imports sans extension ;
  - feuilles de style importées seulement par les points d'entrée (`src/admin/<vue>.js`) : tout le style va dans `src/admin/style.scss` ;
  - uniquement des exports publics de `@wordpress/components` présents dans WordPress 6.9, jamais `__experimental*` ;
  - DataViews et DataForm importés seulement dans `src/components/data-views/` ;
  - jamais de `prettier --write` nu : `npx eslint --fix <fichiers>`.
- **Mise en page :** les rangées passent sur une colonne sous 782 px (point de rupture de l'administration WordPress), sans défilement horizontal de la page.
- **Tests PHP :** toujours sur un préfixe de tables neuf (la base locale garde une ligne `site_id` 101 qui fait échouer 11 tests connus). Une fois par session :

  ```bash
  sed "s/'wptests_'/'wp21_'/" tests/php/wp-tests-config.php > /tmp/msradar-wp21-tests-config.php
  ```

  puis `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh [--filter …]` (`bin/test.sh` lit lui-même le mot de passe de la base ; ne jamais l'afficher). Ne jamais lever d'exception dans `set_up()`/`tear_down()` après `parent::set_up()`. Pas de DDL (`ALTER`, `DROP`) dans un test : il valide la transaction.
- **Tests JS :** `npx wp-scripts test-unit-js <chemin>`. **Lint :** `make lint` (PHPCS, PHPStan, ESLint, Stylelint, shellcheck, versions, readme).
- **E2E :** `WP_ENV_PORT=8890 WP_ENV_TESTS_PORT=8891 WP_BASE_URL=http://localhost:8890 npx wp-scripts test-playwright --config playwright.config.js [fichier]` (le port 8888 est pris) ; wp-env démarré à part (`npm run wp-env -- start`, puis `npm run e2e:setup`).
- **Environnement local :** aucune commande d'écriture sur `/home/dev/wp` (le dossier du plugin y est un lien symbolique vers le dépôt) ; ne jamais déplacer ni modifier `.claude/`.
- **Commits :**
  - messages conventionnels en anglais (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`) ;
  - **jamais de ligne `Co-authored-by`**, même en premier essai : le hook du dépôt la refuse ;
  - jamais `--no-verify`, jamais de push ni de tag : le contrôleur les propose après la tâche 14.
- **Version :** à la fin seulement, `make version VERSION=2.1.0` ; `CHANGELOG.md` en français, journal de `readme.txt` en anglais.

## Review Focus

Cas que la spec implique sans qu'un test existant les couvre. Chacun a son test dans la tâche indiquée.

1. **Image qui ne se charge pas** (icône retirée de WordPress.org, avatar bloqué par un bloqueur de publicité, capture supprimée, bannière en 404) : la vignette bascule sur les initiales colorées, la bannière disparaît sans laisser de cadre vide, et une nouvelle adresse est retentée. Tests : tâche 4 (`Thumb`), tâche 9 (`PanelHeader`).
2. **Icône de site inutilisable** (adresse de plus de 255 caractères donnée par un CDN signé, protocole `javascript:` renvoyé par un filtre tiers) : aucune icône plutôt qu'une adresse tronquée ou dangereuse. Test : tâche 1.
3. **Taille du réseau aux extrêmes** (aucun site, un seul, plus de 2 000) : la carte reste bornée à 2 000 cases, dit « + N sites », garde des cases de 10 à 28 px, et l'encadré vide le dit en une phrase. Tests : tâches 3, 6 et 8.
4. **Avatars désactivés** (`show_avatars` décoché) alors que la liste des comptes est déjà en cache : aucune adresse Gravatar n'est plus servie. Test : tâche 2.
5. **Filtre de règle venu d'ailleurs** (lien `&rule=no_users` de la Vue d'ensemble ou du widget, plusieurs règles cochées dans le filtre DataViews) : les cartes concernées sont en surbrillance, une pastille par règle, et retirer une pastille garde les autres. Test : tâche 7.

## Écarts assumés

| N° | Référence | Écart | Raison |
|---|---|---|---|
| E1 | Spec § 6, « la phrase de la règle » | La phrase est `RuleInterface::description()`, ajoutée à chaque entrée `by_rule` de `GET /alerts/summary` (clé `description`). | `by_rule` ne portait que le libellé ; la description existe déjà pour chaque règle. |
| E2 | Spec § 5.1, tuile « sites à surveiller » | Ce sont les sites dont l'alerte la plus haute est un avertissement (tuile existante « Sites with warnings ») ; la mini-courbe suit `alerts_warning`. Les sites en simple information restent visibles dans l'anneau « Santé du réseau ». | Cinq tuiles imposées : erreur et avertissement gardent chacune la leur. |
| E3 | Spec § 7, « part du réseau (calculée côté client) » | Le dénominateur est `total_sites`, ajouté à `GET /inventory/summary` (déjà préchargé sur Extensions et Thèmes). | Le client n'avait pas le nombre de sites du réseau sur ces écrans. |
| E4 | Spec § 7, tuile « alertes liées » d'une extension | Nombre de sites qui l'utilisent et ont au moins une alerte : `X-WP-Total` de `GET /sites?plugin=<fichier>&alert_level=error,warning,info&per_page=1` (route et filtres existants). | Aucune donnée « alerte par extension » n'existe ; ce compte est fidèle et sans nouvelle route. |
| E5 | Spec § 7, tuile « thèmes enfants » | `parent_count` : les sites dont le thème actif est un enfant de ce thème (libellé « Through a child theme »). | Donnée du panneau actuel (« Parent of the active theme … ») ; compter les thèmes enfants installés demanderait une nouvelle donnée. |
| E6 | Spec § 2, « l'option réseau `show_avatars` » | Lue sur le site principal (`get_blog_option( get_main_site_id(), 'show_avatars' )`), celui de l'administration du réseau. | Le cœur n'a pas d'option réseau `show_avatars`. |
| E7 | Spec § 5.2, `level` de 0 à 3 | Un site jamais analysé a `level` 0. Les sites sans nom (jamais analysés) viennent après les autres, nommés « Site #N ». | La spec fixe l'échelle 0–3 ; le tri par nom brut mettait les noms vides en tête. |
| E8 | Spec § 5.1, disposition du cockpit | Le graphique « Alerts, last 30 days » quitte la Vue d'ensemble (la mini-courbe le remplace) ; l'écran Rapports garde les tendances. | La disposition de la spec ne le contient pas. |
| E9 | Spec § 5.1, « Tout voir (N) » | N est le nombre de règles qui ont au moins un site (le nombre de cartes de l'écran Alertes). | Le lien mène au fil d'attention complet. |
| E10 | Spec § 7, « jauge fichiers et base » | Barre partagée entre fichiers et base, en proportion de leur total, avec légende ; les valeurs restent écrites dessous. | Pas de quota de base de données ; le quota d'envoi n'existe que sur certains réseaux. |
| E11 | Spec § 5.2, « en cache (groupe des sites, invalidée comme les autres résumés) » | Cache objet 10 minutes (groupe `msradar`) dont la clé suit une génération `last_changed` du groupe `msradar_sites`, renouvelée à chaque écriture d'une ligne de la table des sites. | Aucun résumé n'était encore mis en cache côté serveur ; même mécanisme que `AuthorsRepository`. |
| E12 | Spec § 7, panneau du site | Adresse, lien d'administration et statut passent de la liste « Résumé » à l'en-tête (sous-titre, bouton, pastille) ; le Résumé garde tout le reste, rangé en quatre sections. | Ne rien perdre des données du panneau actuel. |
| E13 | Spec § 8, widget | Les tuiles du widget prennent les libellés du cockpit (« Sites with errors »…) ; la liste « Main alerts » est remplacée par les trois cartes. | « Mêmes chiffres que le cockpit ». |

## Ordre des tâches

| Tâche | Contenu | Dépend de |
|---|---|---|
| 1 | Schéma 6 : icône des sites (relevé, stockage, identité) | — |
| 2 | Images d'inventaire, avatars et petites données (`description`, `total_sites`) | 1 |
| 3 | Route `GET /overview/map` et préchargement de la Vue d'ensemble | 1 |
| 4 | Variables de couleur et composant `Thumb` | — |
| 5 | Tableaux illustrés | 2, 4 |
| 6 | Graphiques SVG : `Sparkline`, `Donut`, `BarList`, `SiteMap` | 4 |
| 7 | `AttentionCard` et fil d'attention de l'écran Alertes | 2, 4 |
| 8 | Vue d'ensemble en cockpit | 3, 5, 6, 7 |
| 9 | `PanelHeader`, `KpiTiles`, `PanelSection` et panneau du site | 1, 2, 4 |
| 10 | Panneaux d'une extension et d'un thème | 5, 9 |
| 11 | Panneau du compte | 2, 9 |
| 12 | Widget du tableau de bord réseau | 2 |
| 13 | Confidentialité, readme, traductions | 1 à 12 |
| 14 | Tests de bout en bout, captures, version 2.1.0 | 1 à 13 |

---

### Task 1: Schéma 6 — icône des sites (relevé, stockage, identité)

Spec § 2 (ligne « Site », schéma 6), § 9.1 (« relevé de l'icône d'un site par l'analyse, migration au schéma 6 »).

**Files:**
- Modify : `includes/Install/Schema.php` (docblock de `VERSION`, `VERSION`, table des sites)
- Modify : `includes/Storage/SiteRecord.php` (constantes, propriété)
- Modify : `includes/Storage/SitesRepository.php` (`LIST_COLUMNS`)
- Modify : `includes/Collector/SiteCollector.php` (`collect()`, nouvelle méthode `read_icon()`)
- Modify : `includes/Scan/Queue.php:274-280` (commentaire de `on_upgraded()`, aucun changement de code)
- Modify : `includes/Query/SitesQuery.php` (`identity()`)
- Modify : `includes/Query/EventsQuery.php` (`site()`, identité d'un site supprimé)
- Modify : `includes/Query/Schemas.php` (`identity()`, `user_detail()`)
- Modify : `includes/Storage/UsersRepository.php` (`sites_of()`, `memberships_of()`)
- Modify : `includes/Query/UsersQuery.php` (`get()`)
- Test : `tests/php/Install/SchemaTest.php`, `tests/php/Scan/QueueTest.php`, `tests/php/Collector/SiteCollectorTest.php`, `tests/php/Query/SitesQueryTest.php`, `tests/php/Query/UsersQueryTest.php`, `tests/php/Query/AlertsQueryTest.php`

**Interfaces:**
- Produces :
  - `Schema::VERSION === 6` ; colonne `icon_url varchar(255) NOT NULL DEFAULT ''` de `{base_prefix}msradar_sites`.
  - `SiteRecord::$icon_url` (`string`, `''` sans icône).
  - Toute identité de site (`SitesQuery::identity()`, donc `GET /sites`, `GET /sites/{id}`, `GET /alerts` → `site`, `GET /events` → `site`, `GET /plugins/{id}/sites`, `GET /themes/{stylesheet}/sites`) porte `icon_url` : `string|null`.
  - `GET /users/{id}` : chaque entrée de `sites` porte `icon_url` : `string|null`.
- Consumes : rien de nouveau.

- [ ] **Step 1: Write the failing tests**

`tests/php/Install/SchemaTest.php` : dans `test_the_current_version_has_the_siteurl_column()`, remplacer les deux assertions sur 5 :

```php
		$this->assertSame( 6, Schema::VERSION );
		$this->assertSame( 6, (int) get_site_option( Schema::OPTION ) );
```

puis ajouter à la fin de la classe :

```php
	public function test_version_6_adds_the_icon_of_each_site(): void {
		global $wpdb;

		$column = $wpdb->get_row( $wpdb->prepare( 'SHOW COLUMNS FROM %i LIKE %s', Schema::sites_table(), 'icon_url' ), ARRAY_A );

		$this->assertIsArray( $column );
		$this->assertSame( 'varchar(255)', $column['Type'] );
		$this->assertSame( 'NO', $column['Null'] );
		$this->assertSame( '', $column['Default'] );
	}
```

`tests/php/Scan/QueueTest.php`, à la fin de la classe (garde-fou : la règle `previous < 5` le fait déjà passer) :

```php
	public function test_upgrading_from_version_5_to_6_requests_no_full_scan(): void {
		$site_id = self::factory()->blog->create();
		$this->plugin()->sites()->seed_from_blogs( get_current_network_id() );
		$this->mark_all_clean();

		$this->queue->on_upgraded( 6, 5 );

		$this->assertFalse( $this->plugin()->sites()->find( $site_id )->dirty, 'The icon waits for the next analysis of each site.' );
	}
```

`tests/php/Collector/SiteCollectorTest.php`, après `test_the_site_name_is_stored_as_plain_text_not_as_the_escaped_option()` :

```php
	public function test_the_icon_of_the_site_is_read_in_its_context_at_64_px(): void {
		$site_id = self::factory()->blog->create();
		$current = get_current_blog_id();
		$seen    = [];
		$filter  = static function ( $url, $size ) use ( &$seen ) {
			$seen[] = [ get_current_blog_id(), (int) $size ];
			return 'https://cdn.example.test/icon-' . get_current_blog_id() . '.png';
		};
		add_filter( 'get_site_icon_url', $filter, 10, 2 );
		try {
			$record = $this->collect( $site_id );
		} finally {
			remove_filter( 'get_site_icon_url', $filter, 10 );
		}

		$this->assertSame( 'https://cdn.example.test/icon-' . $site_id . '.png', $record->icon_url );
		$this->assertContains( [ $site_id, 64 ], $seen );
		$this->assertSame( $current, get_current_blog_id(), 'The collector goes back to the current site.' );
	}

	public function test_a_site_without_icon_or_with_an_unusable_address_stores_none(): void {
		$site_id = self::factory()->blog->create();
		$this->assertSame( '', $this->collect( $site_id )->icon_url );

		$addresses = [
			'javascript:alert(1)',
			'https://cdn.example.test/' . str_repeat( 'a', 260 ) . '.png',
		];
		foreach ( $addresses as $address ) {
			$filter = static fn () => $address;
			add_filter( 'get_site_icon_url', $filter );
			try {
				$this->assertSame( '', $this->collect( $site_id )->icon_url, $address );
			} finally {
				remove_filter( 'get_site_icon_url', $filter );
			}
		}
	}
```

`tests/php/Query/SitesQueryTest.php`, à la fin de la classe :

```php
	public function test_the_identity_of_a_site_carries_its_icon(): void {
		$this->make_record(
			171,
			[
				'name'       => 'With icon',
				'icon_url'   => 'https://cdn.example.test/icon.png',
				'scanned_at' => '2026-09-01 00:00:00',
			]
		);
		$this->make_record( 172, [ 'name' => 'Without icon' ] );

		$this->assertSame( 'https://cdn.example.test/icon.png', $this->query->get( 171 )['icon_url'] );
		$this->assertNull( $this->query->get( 172 )['icon_url'] );
		$listed = $this->query->list( [ 'include' => [ 171 ] ] )['items'];
		$this->assertSame( 'https://cdn.example.test/icon.png', $listed[0]['icon_url'], 'Lists read the column too.' );
	}
```

`tests/php/Query/UsersQueryTest.php`, à la fin de la classe :

```php
	public function test_the_sites_of_an_account_carry_their_icon(): void {
		$this->make_record(
			$this->site_a,
			[
				'name'       => 'Site A',
				'icon_url'   => 'https://cdn.example.test/a.png',
				'scanned_at' => '2026-09-01 00:00:00',
			]
		);

		$icons = array_column( $this->query()->get( $this->multi, false )['sites'], 'icon_url', 'id' );

		$this->assertSame( 'https://cdn.example.test/a.png', $icons[ $this->site_a ] );
		$this->assertNull( $icons[ $this->site_b ], 'A site never analysed has no icon.' );
	}
```

`tests/php/Query/AlertsQueryTest.php` : dans le tableau attendu de `site` (vers la ligne 92), ajouter après `'admin_url' => 'https://beta.test/wp-admin/',` :

```php
					'icon_url'  => null,
```

- [ ] **Step 2: Run them to verify they fail**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter 'SchemaTest|QueueTest|SiteCollectorTest|SitesQueryTest|UsersQueryTest|AlertsQueryTest'`
Expected: FAIL — `Failed asserting that 5 is identical to 6`, colonne `icon_url` absente, propriété `icon_url` inconnue ; `test_upgrading_from_version_5_to_6_requests_no_full_scan` passe déjà.

- [ ] **Step 3: Add the column**

`includes/Install/Schema.php` — docblock et constante :

```php
	/**
	 * 1 : tables de M1 ; 2 : colonne siteurl (M2) ; 3 : mesures de M4, remplies par une analyse complète ;
	 * 4 : tables msradar_events et msradar_snapshots (M6), sans nouvelle analyse (écart E2 du plan M6) ;
	 * 5 : table msradar_site_authors (rc.2), remplie par une analyse complète ;
	 * 6 : colonne icon_url de msradar_sites (2.1), remplie à l'analyse suivante de chaque site, sans analyse complète.
	 */
	public const VERSION = 6;
```

Dans le `CREATE TABLE {$sites}`, juste après la ligne `siteurl varchar(255) NOT NULL DEFAULT '',` :

```sql
icon_url varchar(255) NOT NULL DEFAULT '',
```

`includes/Scan/Queue.php`, dans `on_upgraded()`, remplacer le commentaire par :

```php
		// 3 : mesures de M4 ; 5 : contenus publiés par auteur (rc.2). Une analyse complète les remplit.
		// 6 : l'icône du site (2.1) attend l'analyse suivante de chaque site, sans analyse complète.
```

- [ ] **Step 4: Store it**

`includes/Storage/SiteRecord.php` :

```php
	private const STRING_FIELDS          = [ 'name', 'url', 'siteurl', 'icon_url', 'theme_stylesheet', 'theme_template', 'alert_rules', 'registry_status' ];
```

Dans `STRING_WIDTHS`, après `'siteurl'          => 255,` :

```php
		'icon_url'         => 255,
```

Après `public string $siteurl            = '';` :

```php
	/**
	 * Adresse de l'icône du site en 64 px, relevée par l'analyse ; vide sans icône.
	 */
	public string $icon_url = '';
```

`includes/Storage/SitesRepository.php`, `LIST_COLUMNS` : insérer `icon_url, ` après `siteurl, ` :

```php
	private const LIST_COLUMNS = 'site_id, network_id, name, url, siteurl, icon_url, is_public, is_archived, is_spam, is_deleted, theme_stylesheet, theme_template, users_count, admins_count, content_count, media_count, disk_bytes, disk_is_estimate, db_bytes, autoload_bytes, last_activity_gmt, alert_level, alerts_count, alert_rules, registry_status, dirty, dirty_since, scanned_at';
```

- [ ] **Step 5: Read it during the analysis**

`includes/Collector/SiteCollector.php`, dans `collect()`, après `$record->siteurl           = $siteurl;` :

```php
		$record->icon_url          = $this->read_icon( $site_id );
```

Nouvelle méthode, juste avant `measure_disk()` :

```php
	/**
	 * Adresse de l'icône du site en 64 px (réglage « Icône du site »), lue dans son contexte comme measure_disk().
	 * Chaîne vide sans icône, pour une adresse qui n'est pas en http(s), ou si elle dépasse la colonne : jamais une
	 * adresse tronquée.
	 */
	private function read_icon( int $site_id ): string {
		switch_to_blog( $site_id );
		try {
			$url = esc_url_raw( (string) get_site_icon_url( 64 ), [ 'http', 'https' ] );
		} finally {
			restore_current_blog();
		}
		return mb_strlen( $url ) <= 255 ? $url : '';
	}
```

- [ ] **Step 6: Expose it**

`includes/Query/SitesQuery.php`, `identity()` : type de retour du docblock et clé :

```php
	 * @return array{id: int, name: string, url: string, admin_url: string, icon_url: string|null}
```

```php
		return [
			'id'        => $record->site_id,
			'name'      => $name,
			'url'       => self::absolute( $record->url ),
			'admin_url' => '' !== $base ? trailingslashit( $base ) . 'wp-admin/' : '',
			'icon_url'  => '' !== $record->icon_url ? $record->icon_url : null,
		];
```

`includes/Query/EventsQuery.php`, `site()`, identité d'un site supprimé : ajouter après `'admin_url' => '',` :

```php
			'icon_url'  => null,
```

`includes/Query/Schemas.php`, `identity()` :

```php
		return [
			'id'        => self::type( 'integer' ),
			'name'      => self::type( 'string' ),
			'url'       => self::type( 'string' ),
			'admin_url' => self::type( 'string' ),
			'icon_url'  => self::type( [ 'string', 'null' ] ),
		];
```

et dans `user_detail()`, l'objet d'un site, après `'admin_url' => self::type( 'string' ),` :

```php
					'icon_url'  => self::type( [ 'string', 'null' ] ),
```

`includes/Storage/UsersRepository.php` : dans les deux docblocks de `sites_of()` et `memberships_of()`, ajouter `icon_url: string` après `siteurl: string` ; dans la requête de `memberships_of()`, remplacer `s.name, s.siteurl,` par `s.name, s.siteurl, s.icon_url,` ; dans la ligne construite :

```php
			$out[ $user ][ $site ] = [
				'site_id'  => $site,
				'name'     => (string) ( $row['name'] ?? '' ),
				'siteurl'  => (string) ( $row['siteurl'] ?? '' ),
				'icon_url' => (string) ( $row['icon_url'] ?? '' ),
				'domain'   => (string) $row['domain'],
				'path'     => (string) $row['path'],
				'roles'    => self::role_slugs( $row['meta_value'], $known ),
			];
```

`includes/Query/UsersQuery.php`, `get()`, entrée d'un site, après `'admin_url' => …,` :

```php
				'icon_url'  => '' !== $site['icon_url'] ? $site['icon_url'] : null,
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter 'SchemaTest|QueueTest|SiteCollectorTest|SitesQueryTest|UsersQueryTest|AlertsQueryTest|ItemSchemasTest|EventsQueryTest|Abilities'`
Expected: PASS.

- [ ] **Step 8: Run the whole PHP suite and the lint**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh && make lint`
Expected: PASS, aucune erreur PHPCS ni PHPStan.

- [ ] **Step 9: Commit**

```bash
git add includes/Install/Schema.php includes/Storage/SiteRecord.php includes/Storage/SitesRepository.php includes/Collector/SiteCollector.php includes/Scan/Queue.php includes/Query/SitesQuery.php includes/Query/EventsQuery.php includes/Query/Schemas.php includes/Storage/UsersRepository.php includes/Query/UsersQuery.php tests/php
git commit -m "feat: read the icon of each site during the analysis (schema 6)"
```

---

### Task 2: Images d'inventaire, avatars et petites données

Spec § 2 (lignes Extension, Thème, Compte), § 6 (phrase de la règle, écart E1), § 7 (part du réseau, écart E3), § 9.1.

**Files:**
- Modify : `includes/Query/InventoryList.php` (nouvelles `plugin_images()` et `first_url()`)
- Modify : `includes/Query/PluginsQuery.php` (`all()`)
- Modify : `includes/Query/ThemesQuery.php` (`installed()`, `all()`)
- Modify : `includes/Query/SitesQuery.php` (`theme()`)
- Modify : `includes/Query/UsersQuery.php` (`list()`, `get()`, nouvelles `avatar()` et `avatars_shown()`)
- Modify : `includes/Query/AlertsQuery.php` (`summary()`)
- Modify : `includes/Query/InventoryQuery.php` (`summary()`)
- Modify : `includes/Query/Schemas.php` (`plugin()`, `theme()`, `user()`, `alerts_summary()`, `inventory_summary()`)
- Create : `tests/php/fixtures/themes/msradar-fixture-theme/screenshot.png` (PNG de 1 px)
- Test : `tests/php/Query/PluginsQueryTest.php`, `tests/php/Query/ThemesQueryTest.php`, `tests/php/Query/SitesQueryTest.php`, `tests/php/Query/UsersQueryTest.php`, `tests/php/Query/AlertsQueryTest.php`, `tests/php/Rest/InventoryControllerTest.php`

**Interfaces:**
- Consumes : rien des autres tâches (les tests utilisent `make_record()` du `TestCase`).
- Produces (REST) :
  - `GET /plugins`, `GET /plugins` items : `icon_url: string|null`, `banner_url: string|null` (après `update_version`).
  - `GET /themes` items : `screenshot_url: string|null` (après `update_version`).
  - `GET /sites/{id}` → `extensions.theme.screenshot_url: string|null`.
  - `GET /users` items et `GET /users/{id}` : `avatar_url: string|null` (après `edit_url`).
  - `GET /alerts/summary` → `by_rule[]` : `description: string` (après `label`).
  - `GET /inventory/summary` : `total_sites: int` (après `pending_sites`).
- Produces (PHP) : `InventoryList::plugin_images(): array<string, array{icon_url: ?string, banner_url: ?string}>`.

- [ ] **Step 1: Add the screenshot fixture**

Run:

```bash
echo 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' | base64 -d > tests/php/fixtures/themes/msradar-fixture-theme/screenshot.png
file tests/php/fixtures/themes/msradar-fixture-theme/screenshot.png
```

Expected: `PNG image data, 1 x 1`.

- [ ] **Step 2: Write the failing tests**

`tests/php/Query/PluginsQueryTest.php` : dans `test_every_plugin_with_its_status_and_number_of_sites()`, la liste des clés devient :

```php
		$this->assertSame( [ 'id', 'file', 'name', 'version', 'installed', 'network_active', 'sites_count', 'status', 'update_version', 'icon_url', 'banner_url' ], array_keys( $ghost ) );
```

puis, à la fin de la classe :

```php
	public function test_icons_and_banners_come_from_the_update_check_without_any_request(): void {
		set_site_transient(
			'update_plugins',
			(object) [
				'response'  => [
					'alpha/alpha.php' => (object) [
						'new_version' => '1.1',
						'icons'       => [
							'1x'  => 'https://ps.w.org/alpha/assets/icon-128x128.png',
							'svg' => 'https://ps.w.org/alpha/assets/icon.svg',
						],
						'banners'     => [
							'high' => 'https://ps.w.org/alpha/assets/banner-1544x500.png',
							'low'  => 'https://ps.w.org/alpha/assets/banner-772x250.png',
						],
					],
				],
				'no_update' => [
					'beta/beta.php' => (object) [
						'icons'   => [
							'default' => 'https://s.w.org/plugins/geopattern-icon/beta.svg',
							'2x'      => 'https://ps.w.org/beta/assets/icon-256x256.png',
						],
						'banners' => [ 'high' => 'https://ps.w.org/beta/assets/banner-1544x500.png' ],
					],
					'hello.php'     => [ 'icons' => [ 'default' => 'javascript:alert(1)' ] ],
				],
			]
		);
		$requests = 0;
		$count    = static function ( $pre ) use ( &$requests ) {
			++$requests;
			return $pre;
		};
		add_filter( 'pre_http_request', $count );
		try {
			$items = $this->query()->all();
		} finally {
			remove_filter( 'pre_http_request', $count );
		}

		$this->assertSame( 0, $requests );
		$this->assertSame( 'https://ps.w.org/alpha/assets/icon.svg', $items['alpha/alpha.php']['icon_url'], 'SVG first.' );
		$this->assertSame( 'https://ps.w.org/alpha/assets/banner-772x250.png', $items['alpha/alpha.php']['banner_url'], 'Low resolution banner first.' );
		$this->assertSame( 'https://ps.w.org/beta/assets/icon-256x256.png', $items['beta/beta.php']['icon_url'], '2x before default.' );
		$this->assertSame( 'https://ps.w.org/beta/assets/banner-1544x500.png', $items['beta/beta.php']['banner_url'] );
		$this->assertNull( $items['hello.php']['icon_url'], 'Only http and https addresses.' );
		$this->assertNull( $items['gamma/gamma.php']['icon_url'], 'Absent from the update check.' );
		$this->assertNull( $items['gamma/gamma.php']['banner_url'] );
	}
```

`tests/php/Query/ThemesQueryTest.php` : la liste des clés de `test_counts_active_themes_and_parents_of_this_network()` devient :

```php
		$this->assertSame( [ 'id', 'stylesheet', 'name', 'version', 'installed', 'parent', 'allowed_on_network', 'active_count', 'parent_count', 'sites_count', 'status', 'update_version', 'screenshot_url' ], array_keys( $parent ) );
```

puis, à la fin de la classe :

```php
	public function test_the_screenshot_of_an_installed_theme(): void {
		$themes = $this->themes();

		$this->assertStringEndsWith( '/msradar-fixture-theme/screenshot.png', (string) $themes['msradar-fixture-theme']['screenshot_url'] );
		$this->assertNull( $themes['msradar-fixture-spare']['screenshot_url'], 'No screenshot file.' );
		$this->assertNull( $themes['msradar-gone']['screenshot_url'], 'Not installed.' );
	}
```

`tests/php/Query/SitesQueryTest.php`, dans `test_theme_names_are_served_as_plain_text()`, après `$this->assertSame( 'R&D Studio', $theme['name'] );` :

```php
			$this->assertStringEndsWith( '/msradar-fixture-theme/screenshot.png', (string) $theme['screenshot_url'] );
```

et, dans `test_get_returns_details_and_applies_the_plugin_filter()` (thème non installé), à la fin :

```php
		$this->assertNull( $detail['extensions']['theme']['screenshot_url'] );
```


`tests/php/Query/UsersQueryTest.php` : la liste des clés de `test_counts_the_sites_of_every_account_without_email()` devient :

```php
		$this->assertSame( [ 'id', 'login', 'display_name', 'first_name', 'last_name', 'roles', 'published', 'super_admin', 'sites_count', 'registered_gmt', 'edit_url', 'avatar_url' ], array_keys( $multi ) );
```

puis, à la fin de la classe :

```php
	public function test_the_avatar_follows_the_show_avatars_option_even_when_the_list_is_cached(): void {
		$main = get_main_site_id();
		update_blog_option( $main, 'show_avatars', '1' );

		$shown = $this->find( 'radar_solo' )['avatar_url'];
		$this->assertIsString( $shown );
		$this->assertStringContainsString( 's=96', $shown );
		$this->assertSame( $shown, $this->query()->get( $this->solo, false )['avatar_url'] );

		update_blog_option( $main, 'show_avatars', '' );

		$this->assertNull( $this->find( 'radar_solo' )['avatar_url'], 'The cached list follows the option.' );
		$this->assertNull( $this->query()->get( $this->solo, false )['avatar_url'] );
	}
```

`tests/php/Query/AlertsQueryTest.php`, à la fin de la classe :

```php
	public function test_each_rule_of_the_summary_carries_its_sentence(): void {
		$summary = $this->plugin()->alerts_query()->summary( get_current_network_id() );

		$sentences = array_column( $summary['by_rule'], 'description', 'rule' );
		$this->assertSame( $this->plugin()->rules()->get( 'no_users' )->description(), $sentences['no_users'] );
		$this->assertSame( [ 'rule', 'label', 'description', 'severity', 'enabled', 'count' ], array_keys( $summary['by_rule'][0] ) );
	}
```

`tests/php/Rest/InventoryControllerTest.php`, ligne 34 :

```php
		$this->assertSame( [ 'pending_sites', 'total_sites', 'networks', 'plugins', 'themes' ], array_keys( $data ) );
		$this->assertSame( $this->plugin()->sites()->count_all( get_current_network_id() ), $data['total_sites'] );
```

- [ ] **Step 3: Run them to verify they fail**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter 'PluginsQueryTest|ThemesQueryTest|SitesQueryTest|UsersQueryTest|AlertsQueryTest|InventoryControllerTest'`
Expected: FAIL — clés `icon_url`, `screenshot_url`, `avatar_url`, `description`, `total_sites` absentes.

- [ ] **Step 4: Plugin images**

`includes/Query/InventoryList.php`, à la fin de la classe :

```php
	/**
	 * Icônes et bannières des plugins, lues dans le transient réseau update_plugins (entrées response et no_update),
	 * une fois par appel : le navigateur de l'administrateur les charge depuis WordPress.org, comme l'écran Extensions
	 * du cœur ; le serveur ne fait aucune requête. Icône : svg, puis 2x, 1x, default ; bannière : low, puis high.
	 *
	 * @return array<string, array{icon_url: ?string, banner_url: ?string}> Fichier du plugin => images.
	 */
	public static function plugin_images(): array {
		$value  = get_site_transient( 'update_plugins' );
		$data   = is_object( $value ) ? get_object_vars( $value ) : [];
		$images = [];
		foreach ( [ 'no_update', 'response' ] as $group ) {
			$entries = isset( $data[ $group ] ) && is_array( $data[ $group ] ) ? $data[ $group ] : [];
			foreach ( $entries as $file => $entry ) {
				$fields                   = is_object( $entry ) ? get_object_vars( $entry ) : ( is_array( $entry ) ? $entry : [] );
				$images[ (string) $file ] = [
					'icon_url'   => self::first_url( $fields['icons'] ?? null, [ 'svg', '2x', '1x', 'default' ] ),
					'banner_url' => self::first_url( $fields['banners'] ?? null, [ 'low', 'high' ] ),
				];
			}
		}
		return $images;
	}

	/**
	 * Première adresse http(s) non vide parmi les clés données, dans l'ordre.
	 *
	 * @param mixed    $values Tableau ou objet de l'API des plugins (clé => adresse).
	 * @param string[] $keys   Clés par ordre de préférence.
	 */
	private static function first_url( $values, array $keys ): ?string {
		$values = is_object( $values ) ? get_object_vars( $values ) : ( is_array( $values ) ? $values : [] );
		foreach ( $keys as $key ) {
			$url = $values[ $key ] ?? '';
			if ( ! is_string( $url ) || '' === $url ) {
				continue;
			}
			$clean = esc_url_raw( $url, [ 'http', 'https' ] );
			if ( '' !== $clean ) {
				return $clean;
			}
		}
		return null;
	}
```

`includes/Query/PluginsQuery.php`, `all()` : après `$updates    = InventoryList::updates( 'update_plugins' );` :

```php
		$images     = InventoryList::plugin_images();
```

et, dans `$items[ $file ] = [ … ]`, après `'update_version' => …,` :

```php
				'icon_url'       => $images[ $file ]['icon_url'] ?? null,
				'banner_url'     => $images[ $file ]['banner_url'] ?? null,
```

- [ ] **Step 5: Theme screenshots**

`includes/Query/ThemesQuery.php`, `installed()` : docblock `@return array<string, array{name: string, version: string, template: string, screenshot: string}>` et :

```php
			$themes[ (string) $stylesheet ] = [
				'name'       => PlainText::from_html( wp_strip_all_tags( (string) $theme->get( 'Name' ) ) ),
				'version'    => (string) $theme->get( 'Version' ),
				'template'   => (string) $theme->get_template(),
				'screenshot' => (string) $theme->get_screenshot(),
			];
```

Dans `all()`, après `'update_version'     => …,` :

```php
				'screenshot_url'     => null !== $theme && '' !== $theme['screenshot'] ? esc_url_raw( $theme['screenshot'] ) : null,
```

`includes/Query/SitesQuery.php`, `theme()` :

```php
	private function theme( string $stylesheet ): array {
		$theme = '' !== $stylesheet ? wp_get_theme( $stylesheet ) : null;
		if ( null === $theme || ! $theme->exists() ) {
			return [
				'name'           => $stylesheet,
				'version'        => '',
				'installed'      => false,
				'screenshot_url' => null,
			];
		}
		$screenshot = (string) $theme->get_screenshot();
		return [
			'name'           => PlainText::from_html( wp_strip_all_tags( (string) $theme->get( 'Name' ) ) ),
			'version'        => (string) $theme->get( 'Version' ),
			'installed'      => true,
			'screenshot_url' => '' !== $screenshot ? esc_url_raw( $screenshot ) : null,
		];
	}
```

- [ ] **Step 6: Avatars**

`includes/Query/UsersQuery.php` — docblock de la classe : ajouter à la fin de la première phrase « … et son avatar si l'option show_avatars du site principal l'autorise (écart E6 du plan 2.1) ».

Dans `list()`, après `$supers     = self::super_admins();` :

```php
		$avatars    = self::avatars_shown();
```

La clé de cache inclut ce choix :

```php
		$key    = 'users:' . md5( (string) wp_json_encode( [ $query, $supers, determine_locale(), $avatars ] ) ) . ':' . wp_cache_get_last_changed( 'users' ) . ':' . wp_cache_get_last_changed( 'sites' ) . ':' . wp_cache_get_last_changed( AuthorsRepository::CACHE_GROUP );
```

Après `$labels  = self::role_labels();` :

```php
		if ( $avatars && [] !== $ids ) {
			cache_users( $ids );
		}
```

Dans `$item = [ … ]`, après `'edit_url'       => …,` :

```php
				'avatar_url'     => self::avatar( $row['id'], $avatars ),
```

Dans `get()`, dans `$detail = [ … ]`, après `'edit_url'       => …,` :

```php
			'avatar_url'     => self::avatar( $user['id'], self::avatars_shown() ),
```

Nouvelles méthodes, avant `super_admins()` :

```php
	/**
	 * Avatar en 96 px, construit par WordPress sans requête (Gravatar par défaut) : le navigateur charge l'image.
	 */
	private static function avatar( int $user_id, bool $shown ): ?string {
		if ( ! $shown ) {
			return null;
		}
		$url = get_avatar_url( $user_id, [ 'size' => 96 ] );
		return is_string( $url ) && '' !== $url ? $url : null;
	}

	/**
	 * Réglage « Afficher les avatars » du site principal, celui de l'administration du réseau (écart E6 du plan 2.1).
	 */
	private static function avatars_shown(): bool {
		return (bool) get_blog_option( get_main_site_id(), 'show_avatars' );
	}
```

- [ ] **Step 7: Rule sentence and network size**

`includes/Query/AlertsQuery.php`, `summary()` :

```php
			$by_rule[] = [
				'rule'        => $id,
				'label'       => $rule->label(),
				'description' => $rule->description(),
				'severity'    => $config['severity'],
				'enabled'     => $config['enabled'],
				'count'       => $counts['rules'][ $id ] ?? 0,
			];
```

`includes/Query/InventoryQuery.php`, `summary()` (docblock `@return array{pending_sites: int, total_sites: int, networks: int, plugins: array, themes: array}`) :

```php
		$network_id = get_current_network_id();
		return [
			'pending_sites' => $this->sites->count_pending( $network_id ),
			'total_sites'   => $this->sites->count_all( $network_id ),
			'networks'      => (int) get_networks( [ 'count' => true ] ),
			'plugins'       => $this->plugins->summary(),
			'themes'        => $this->themes->summary(),
		];
```

- [ ] **Step 8: Schemas**

`includes/Query/Schemas.php` :
- `plugin()`, après `'update_version' => …` : `'icon_url'       => self::type( [ 'string', 'null' ] ),` et `'banner_url'     => self::type( [ 'string', 'null' ] ),` ;
- `theme()`, après `'update_version'     => …` : `'screenshot_url'     => self::type( [ 'string', 'null' ] ),` ;
- `user()`, après `'edit_url'       => …` : `'avatar_url'     => self::type( [ 'string', 'null' ] ),` (le docblock de la classe dit déjà que `user_detail()` hérite de `user()`) ;
- `alerts_summary()`, objet de `by_rule`, après `'label'    => …` : `'description' => self::type( 'string' ),` (réaligner les flèches) ;
- `inventory_summary()`, après `'pending_sites' => …` : `'total_sites'   => self::type( 'integer' ),`.

- [ ] **Step 9: Run the tests to verify they pass**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter 'PluginsQueryTest|ThemesQueryTest|SitesQueryTest|UsersQueryTest|AlertsQueryTest|InventoryControllerTest|ItemSchemasTest|UsersControllerTest|Abilities|DashboardWidgetTest'`
Expected: PASS.

- [ ] **Step 10: Whole suite and lint**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh && make lint`
Expected: PASS.

- [ ] **Step 11: Commit**

```bash
git add includes/Query tests/php
git commit -m "feat: serve plugin icons and banners, theme screenshots and avatars without any request"
```

---
### Task 3: Route `GET /overview/map` et préchargement de la Vue d'ensemble

Spec § 5.2, § 9.1 (« route overview/map (droits, tri, plafond de 2 000, cache) »), écarts E7 et E11.

**Files:**
- Modify : `includes/Storage/SitesRepository.php` (constante `CACHE_GROUP`, `touch()`, `map_rows()`, appels de `touch()` dans les écritures)
- Create : `includes/Query/OverviewQuery.php`
- Create : `includes/Rest/OverviewController.php`
- Modify : `includes/Query/Schemas.php` (nouvelle `overview_map()`)
- Modify : `includes/Plugin.php` (imports, propriété, `overview_query()`, contrôleur dans `register_rest_routes()`)
- Modify : `includes/Admin/Preload.php` (vue `overview`)
- Test : `tests/php/Rest/OverviewControllerTest.php` (nouveau), `tests/php/Rest/ItemSchemasTest.php`, `tests/php/Admin/PreloadTest.php`

**Interfaces:**
- Consumes : `SitesQuery::identity( SiteRecord ): array{…, name: string, …}` (nom décodé, repli « Site #N ») ; `SitesRepository::count_all( int ): int`.
- Produces :
  - `GET /multisite-radar/v1/overview/map` (droit `msradar_view`) → `{ "sites": [ [ int id, string name, int level ], … ], "total": int }`, `level` de 0 à 3.
  - `OverviewQuery::MAP_LIMIT = 2000` ; `OverviewQuery::map( int $limit = self::MAP_LIMIT ): array{sites: array<int, array{0: int, 1: string, 2: int}>, total: int}`.
  - `SitesRepository::CACHE_GROUP = 'msradar_sites'` (génération `last_changed` renouvelée à chaque écriture d'une ligne).
  - `Plugin::overview_query(): OverviewQuery`.
  - Préchargement de la Vue d'ensemble : `/multisite-radar/v1/overview/map` et `/multisite-radar/v1/plugins?order=desc&orderby=sites_count&page=1&per_page=5` (les deux chemins que la tâche 8 demande).

- [ ] **Step 1: Write the failing tests**

`tests/php/Rest/OverviewControllerTest.php` :

```php
<?php
namespace MultisiteRadar\Tests\Rest;

use MultisiteRadar\Query\OverviewQuery;
use MultisiteRadar\Tests\RestTestCase;

final class OverviewControllerTest extends RestTestCase {

	public function set_up(): void {
		parent::set_up();
		$scanned = '2026-09-01 00:00:00';
		$this->make_record(
			9301,
			[
				'name'        => 'Charlie',
				'alert_level' => 3,
				'scanned_at'  => $scanned,
			]
		);
		$this->make_record(
			9302,
			[
				'name'       => 'alpha',
				'scanned_at' => $scanned,
			]
		);
		$this->make_record(
			9303,
			[
				'name'        => 'Bravo &amp; Co',
				'alert_level' => 2,
				'scanned_at'  => $scanned,
			]
		);
		$this->make_record( 9304 );
		$this->make_record(
			9305,
			[
				'name'       => 'Other network',
				'network_id' => 2,
			]
		);
	}

	/**
	 * Les sites créés par ce test, dans l'ordre de la carte.
	 *
	 * @param array[] $sites
	 */
	private function ours( array $sites ): array {
		return array_values( array_filter( $sites, static fn ( array $site ): bool => $site[0] >= 9301 && $site[0] <= 9305 ) );
	}

	public function test_the_map_needs_the_view_capability(): void {
		$this->assertSame( 401, $this->request( 'GET', '/overview/map' )->get_status() );
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'administrator' ] ) );
		$this->assertSame( 403, $this->request( 'GET', '/overview/map' )->get_status() );

		$this->login_as_super_admin();
		$this->assertSame( 200, $this->request( 'GET', '/overview/map' )->get_status() );
	}

	public function test_one_entry_per_site_of_the_network_sorted_by_name_unnamed_last(): void {
		$this->login_as_super_admin();

		$data = $this->request( 'GET', '/overview/map' )->get_data();

		$this->assertSame(
			[
				[ 9302, 'alpha', 0 ],
				[ 9303, 'Bravo & Co', 2 ],
				[ 9301, 'Charlie', 3 ],
				[ 9304, 'Site #9304', 0 ],
			],
			$this->ours( $data['sites'] ),
			'Plain text names; another network is not drawn.'
		);
		$this->assertSame( $this->plugin()->sites()->count_all( get_current_network_id() ), $data['total'] );
	}

	public function test_the_map_stops_at_its_limit_and_still_counts_every_site(): void {
		$this->assertSame( 2000, OverviewQuery::MAP_LIMIT );

		$map = $this->plugin()->overview_query()->map( 2 );

		$this->assertCount( 2, $map['sites'] );
		$this->assertGreaterThan( 2, $map['total'] );
		$this->assertCount( 1, $this->plugin()->overview_query()->map( 0 )['sites'], 'A limit below 1 reads one site.' );
	}

	public function test_the_map_is_cached_until_a_row_of_the_sites_table_changes(): void {
		global $wpdb;
		$query = $this->plugin()->overview_query();
		$query->map();
		$queries = $wpdb->num_queries;

		$query->map();
		$this->assertSame( $queries, $wpdb->num_queries, 'Served from the object cache.' );

		$this->make_record(
			9302,
			[
				'name'        => 'alpha',
				'alert_level' => 1,
				'scanned_at'  => '2026-09-01 00:00:00',
			]
		);
		$this->assertSame( [ 9302, 'alpha', 1 ], $this->ours( $query->map()['sites'] )[0], 'A saved analysis renews the map.' );

		$record              = $this->plugin()->sites()->find( 9301 );
		$record->alert_level = 2;
		$this->plugin()->sites()->save_alerts( $record );
		$this->assertSame( [ 9301, 'Charlie', 2 ], $this->ours( $query->map()['sites'] )[2], 'A recomputed alert renews the map.' );
	}
}
```

`tests/php/Rest/ItemSchemasTest.php`, `routes()`, après `'trends'` :

```php
			'overview map'      => [ '/overview/map', false ],
```

`tests/php/Admin/PreloadTest.php`, ligne 13 :

```php
		$this->assertSame( [ '/multisite-radar/v1/preferences', '/multisite-radar/v1/alerts/summary', '/multisite-radar/v1/inventory/summary', '/multisite-radar/v1/scan/status', '/multisite-radar/v1/events?page=1&per_page=5', '/multisite-radar/v1/reports/trends?days=30', '/multisite-radar/v1/overview/map', '/multisite-radar/v1/plugins?order=desc&orderby=sites_count&page=1&per_page=5' ], Preload::paths( 'overview', [], $prefs ) );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter 'OverviewControllerTest|ItemSchemasTest|PreloadTest'`
Expected: FAIL — `Class "MultisiteRadar\Query\OverviewQuery" not found`, route inconnue (404), chemins préchargés différents.

- [ ] **Step 3: Repository: generation and rows**

`includes/Storage/SitesRepository.php` — après la constante `ORDERBY` :

```php
	/**
	 * Groupe de cache dont la génération (last_changed) change à chaque écriture d'une ligne : la carte du réseau
	 * (OverviewQuery) s'y rattache (écart E11 du plan 2.1).
	 */
	public const CACHE_GROUP = 'msradar_sites';
```

Appeler `self::touch();` :
- dans `save()`, juste avant la fin, après le `if ( false === $result ) { throw … }` ;
- dans `save_alerts()`, avant `return false !== $result;` : `if ( false !== $result ) { self::touch(); }` ;
- dans `delete()`, après le `$wpdb->delete( … )` ;
- dans `insert_pending()`, après le `$wpdb->query( … )`.

`seed_from_blogs()` et `delete_orphans()` deviennent :

```php
	public function seed_from_blogs( int $network_id ): int {
		global $wpdb;
		$inserted = (int) $wpdb->query(
			$wpdb->prepare(
				'INSERT IGNORE INTO %i (site_id, network_id, url, dirty, dirty_since) SELECT blog_id, site_id, CONCAT(domain, path), 1, %s FROM %i WHERE site_id = %d',
				Schema::sites_table(),
				self::now(),
				$wpdb->blogs,
				$network_id
			)
		);
		if ( $inserted > 0 ) {
			self::touch();
		}
		return $inserted;
	}

	public function delete_orphans(): int {
		global $wpdb;
		$deleted = (int) $wpdb->query(
			$wpdb->prepare( 'DELETE s FROM %i s LEFT JOIN %i b ON b.blog_id = s.site_id WHERE b.blog_id IS NULL', Schema::sites_table(), $wpdb->blogs )
		);
		if ( $deleted > 0 ) {
			self::touch();
		}
		return $deleted;
	}
```

Avant `check_read()` :

```php
	/**
	 * Les sites du réseau pour la carte : identifiant, nom brut et gravité ; par nom, les sites sans nom en dernier ;
	 * $limit lignes au plus.
	 *
	 * @return array<int, array{site_id: int, name: string, alert_level: int}>
	 * @throws \RuntimeException Si la lecture échoue.
	 */
	public function map_rows( int $network_id, int $limit ): array {
		global $wpdb;
		$rows = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT site_id, name, alert_level FROM %i WHERE network_id = %d ORDER BY name = '' ASC, name ASC, site_id ASC LIMIT %d",
				Schema::sites_table(),
				$network_id,
				max( 1, $limit )
			),
			ARRAY_A
		);
		self::check_read();
		return array_map(
			static fn ( array $row ): array => [
				'site_id'     => (int) $row['site_id'],
				'name'        => (string) $row['name'],
				'alert_level' => (int) $row['alert_level'],
			],
			(array) $rows
		);
	}

	private static function touch(): void {
		wp_cache_set_last_changed( self::CACHE_GROUP );
	}
```

- [ ] **Step 4: Query service**

`includes/Query/OverviewQuery.php` :

```php
<?php
namespace MultisiteRadar\Query;

use MultisiteRadar\Storage\SiteRecord;
use MultisiteRadar\Storage\SitesRepository;

defined( 'ABSPATH' ) || exit;

/**
 * Carte du réseau de la Vue d'ensemble (spec 2.1 § 5.2) : une case par site, 2 000 au plus, avec le nombre total de
 * sites. La réponse reste 10 minutes en cache objet ; la clé change à chaque écriture dans la table des sites
 * (génération SitesRepository::CACHE_GROUP) et avec la langue du lecteur (nom de repli « Site #N »).
 */
final class OverviewQuery {

	public const MAP_LIMIT   = 2000;
	public const CACHE_GROUP = 'msradar';
	public const CACHE_TTL   = 600;

	private SitesRepository $sites;

	public function __construct( SitesRepository $sites ) {
		$this->sites = $sites;
	}

	/**
	 * @param int $limit Cases au plus (MAP_LIMIT par défaut, au moins 1).
	 * @return array{sites: array<int, array{0: int, 1: string, 2: int}>, total: int} Chaque case : identifiant, nom en
	 *         texte brut, gravité la plus haute de 0 (aucune alerte, ou site pas encore analysé) à 3 (erreur).
	 * @throws \RuntimeException Si la lecture échoue.
	 */
	public function map( int $limit = self::MAP_LIMIT ): array {
		$network_id = get_current_network_id();
		$limit      = max( 1, min( self::MAP_LIMIT, $limit ) );
		$key        = 'overview_map:' . $network_id . ':' . $limit . ':' . determine_locale() . ':' . wp_cache_get_last_changed( SitesRepository::CACHE_GROUP );
		$cached     = wp_cache_get( $key, self::CACHE_GROUP );
		if ( is_array( $cached ) ) {
			return $cached;
		}

		$sites = [];
		foreach ( $this->sites->map_rows( $network_id, $limit ) as $row ) {
			$record          = new SiteRecord();
			$record->site_id = $row['site_id'];
			$record->name    = $row['name'];
			$sites[]         = [ $row['site_id'], SitesQuery::identity( $record )['name'], max( 0, min( 3, $row['alert_level'] ) ) ];
		}
		$map = [
			'sites' => $sites,
			'total' => $this->sites->count_all( $network_id ),
		];
		wp_cache_set( $key, $map, self::CACHE_GROUP, self::CACHE_TTL );
		return $map;
	}
}
```

- [ ] **Step 5: Schema and route**

`includes/Query/Schemas.php`, après `trends()` :

```php
	/**
	 * Carte du réseau (OverviewQuery::map()) : chaque case est [ identifiant, nom, gravité de 0 à 3 ].
	 */
	public static function overview_map(): array {
		return self::object(
			[
				'sites' => self::list_of(
					[
						'type'     => 'array',
						'items'    => self::type( [ 'integer', 'string' ] ),
						'minItems' => 3,
						'maxItems' => 3,
					]
				),
				'total' => self::type( 'integer' ),
			]
		);
	}
```

`includes/Rest/OverviewController.php` :

```php
<?php
namespace MultisiteRadar\Rest;

use MultisiteRadar\Query\OverviewQuery;
use MultisiteRadar\Query\Schemas;
use WP_Error;
use WP_REST_Response;
use WP_REST_Server;

defined( 'ABSPATH' ) || exit;

/**
 * GET /overview/map : la carte du réseau de la Vue d'ensemble (spec 2.1 § 5.2).
 */
final class OverviewController extends Controller {

	/**
	 * @var string
	 */
	protected $rest_base = 'overview';

	private OverviewQuery $overview;

	public function __construct( OverviewQuery $overview ) {
		$this->overview = $overview;
	}

	public function register_routes(): void {
		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/map',
			[
				[
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => [ $this, 'get_map' ],
					'permission_callback' => [ $this, 'can_view' ],
				],
				'schema' => [ $this, 'get_map_schema' ],
			]
		);
	}

	/**
	 * @return WP_REST_Response|WP_Error
	 */
	public function get_map() {
		return $this->guard(
			function (): WP_REST_Response {
				return new WP_REST_Response( $this->overview->map() );
			}
		);
	}

	public function get_map_schema(): array {
		return Schemas::for_rest( 'msradar-overview-map', Schemas::overview_map() );
	}
}
```

- [ ] **Step 6: Wire it**

`includes/Plugin.php` :
- imports : `use MultisiteRadar\Query\OverviewQuery;` (après `use MultisiteRadar\Query\InventoryQuery;`, ordre alphabétique du bloc) et `use MultisiteRadar\Rest\OverviewController;` (après `use MultisiteRadar\Rest\InventoryController;`) ;
- propriété, après `private ?InventoryQuery $inventory_query = null;` :

```php
	private ?OverviewQuery $overview_query = null;
```

- méthode, après `inventory_query()` :

```php
	public function overview_query(): OverviewQuery {
		return $this->overview_query ??= new OverviewQuery( $this->sites() );
	}
```

- dans `register_rest_routes()`, après `new InventoryController( $this->inventory_query() ),` :

```php
			new OverviewController( $this->overview_query() ),
```

`includes/Admin/Preload.php`, `case 'overview':`, après le chemin `/reports/trends` :

```php
				$paths[] = ViewQuery::path( '/overview/map' );
				$paths[] = ViewQuery::path(
					'/plugins',
					[
						'order'    => 'desc',
						'orderby'  => 'sites_count',
						'page'     => 1,
						'per_page' => 5,
					]
				);
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter 'OverviewControllerTest|ItemSchemasTest|PreloadTest|SitesRepositoryTest|QueueTest|PluginTest'`
Expected: PASS.

- [ ] **Step 8: Whole suite and lint**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh && make lint`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add includes/Storage/SitesRepository.php includes/Query/OverviewQuery.php includes/Rest/OverviewController.php includes/Query/Schemas.php includes/Plugin.php includes/Admin/Preload.php tests/php
git commit -m "feat: add the network map route, cached until a site row changes"
```

---

### Task 4: Variables de couleur et composant `Thumb`

Spec § 2 (« Couleur des initiales »), § 3 (`Thumb`, variables CSS), § 9.1 (« Thumb (image, erreur de chargement, initiales, couleur stable) »).

**Files:**
- Create : `src/components/thumb.jsx`
- Modify : `src/admin/style.scss` (variables en tête de fichier, badges en variables, styles de `Thumb`)
- Test : `src/components/test/thumb.test.jsx` (nouveau), `src/components/test/palette.test.js` (nouveau)

**Interfaces:**
- Produces :
  - `import Thumb, { colorIndex, hash, initials, INITIALS_COLORS } from '../components/thumb'` (chemin relatif selon l'appelant).
  - `<Thumb src={ ?string } name={ string } id={ string|number } size={ 24|36|48 } shape={ 'square'|'round'|'wide' } />` : `<img alt="" loading="lazy" decoding="async">` ou, sans image ou après une erreur de chargement, `<span aria-hidden="true" class="msradar-thumb … msradar-thumb--initials msradar-thumb--tone-N">` (N de 0 à 7). `wide` : format 4:3 recadré (largeur = 4/3 de la taille).
  - `hash( string ): number` (FNV-1a 32 bits), `colorIndex( string ): number` (0 à 7), `initials( string ): string` (deux lettres au plus, en capitales).
  - Variables CSS sur `.msradar-app` : `--msradar-surface`, `--msradar-border`, `--msradar-track`, `--msradar-text`, `--msradar-muted`, `--msradar-{error,warning,info,success}`, `--msradar-{error,warning,info,success}-bg`, `--msradar-{error,warning,info,success}-text`, `--msradar-none`, `--msradar-initials-0` à `--msradar-initials-7` ; map SCSS `$msradar-initials`.
  - Classe utilitaire `.msradar-with-thumb` (vignette + texte alignés).

- [ ] **Step 1: Write the failing tests**

`src/components/test/thumb.test.jsx` :

```jsx
import { expect, test } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import Thumb, { colorIndex, hash, initials, INITIALS_COLORS } from '../thumb';

test( 'an image is decorative, lazy and sized', () => {
	const { container } = render(
		<Thumb src="https://ps.w.org/akismet/icon.svg" name="Akismet" />
	);
	const img = container.querySelector( 'img' );

	expect( img ).toHaveAttribute( 'alt', '' );
	expect( img ).toHaveAttribute( 'loading', 'lazy' );
	expect( img ).toHaveAttribute( 'decoding', 'async' );
	expect( img ).toHaveAttribute( 'width', '36' );
	expect( img ).toHaveAttribute( 'height', '36' );
	expect( img ).toHaveClass( 'msradar-thumb--square' );
} );

test( 'an image that fails to load falls back to the initials, and a new address is tried again', () => {
	const { container, rerender } = render(
		<Thumb src="https://example.test/gone.png" name="Blog RH" />
	);

	fireEvent.error( container.querySelector( 'img' ) );

	expect( container.querySelector( 'img' ) ).toBeNull();
	const fallback = container.querySelector( '.msradar-thumb--initials' );
	expect( fallback ).toHaveTextContent( 'BR' );
	expect( fallback ).toHaveAttribute( 'aria-hidden', 'true' );

	rerender( <Thumb src="https://example.test/new.png" name="Blog RH" /> );
	expect( container.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://example.test/new.png'
	);
} );

test( 'two initials at most, in capitals', () => {
	expect( initials( 'blog des ressources humaines' ) ).toBe( 'BD' );
	expect( initials( 'Akismet' ) ).toBe( 'A' );
	expect( initials( 'éditions-du-sud' ) ).toBe( 'ÉD' );
	expect( initials( 'akismet/akismet' ) ).toBe( 'AA' );
	expect( initials( '   ' ) ).toBe( '' );
} );

test( 'the colour is stable and follows the name, or the id when the name is empty', () => {
	expect( hash( 'Blog RH' ) ).toBe( hash( 'Blog RH' ) );
	expect( colorIndex( 'Blog RH' ) ).toBeGreaterThanOrEqual( 0 );
	expect( colorIndex( 'Blog RH' ) ).toBeLessThan( INITIALS_COLORS );

	const { container, rerender } = render( <Thumb name="Blog RH" id={ 2 } /> );
	expect(
		container.querySelector(
			`.msradar-thumb--tone-${ colorIndex( 'Blog RH' ) }`
		)
	).not.toBeNull();

	rerender( <Thumb name="" id={ 42 } /> );
	const byId = container.querySelector( '.msradar-thumb--initials' );
	expect( byId ).toHaveClass( `msradar-thumb--tone-${ colorIndex( '42' ) }` );
	expect( byId ).toHaveTextContent( '4' );
} );

test( 'names spread over the palette', () => {
	const tones = new Set(
		Array.from( { length: 60 }, ( _, index ) =>
			colorIndex( `Site ${ index }` )
		)
	);
	expect( tones.size ).toBeGreaterThanOrEqual( 6 );
} );

test( 'shapes and sizes, with a 4:3 crop for screenshots', () => {
	const { container, rerender } = render(
		<Thumb src="https://example.test/a.png" name="A" shape="round" size={ 24 } />
	);
	expect( container.querySelector( 'img' ) ).toHaveClass(
		'msradar-thumb--round',
		'msradar-thumb--size-24'
	);

	rerender(
		<Thumb src="https://example.test/a.png" name="A" shape="wide" size={ 48 } />
	);
	expect( container.querySelector( 'img' ) ).toHaveAttribute( 'width', '64' );

	rerender( <Thumb src="https://example.test/a.png" name="A" size={ 40 } shape="hexagon" /> );
	const img = container.querySelector( 'img' );
	expect( img ).toHaveClass( 'msradar-thumb--square', 'msradar-thumb--size-36' );
} );
```

`src/components/test/palette.test.js` :

```js
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { INITIALS_COLORS } from '../thumb';

// Les tests tournent depuis la racine du dépôt (import.meta.url n'est pas un fichier sous jsdom).
const scss = readFileSync(
	resolve( process.cwd(), 'src/admin/style.scss' ),
	'utf8'
);
const start = scss.indexOf( '$msradar-initials:' );
const block = scss.slice( start, scss.indexOf( ');', start ) );
const colors = [ ...block.matchAll( /\d+: (#[0-9a-f]{6})/gi ) ].map(
	( match ) => match[ 1 ]
);

function channel( value ) {
	const c = value / 255;
	return c <= 0.03928 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;
}

function luminance( hex ) {
	const [ r, g, b ] = [ 1, 3, 5 ].map( ( index ) =>
		channel( parseInt( hex.slice( index, index + 2 ), 16 ) )
	);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test( 'the initials palette has one colour per tone', () => {
	expect( colors ).toHaveLength( INITIALS_COLORS );
} );

test.each( colors )(
	'white initials on %s have a contrast of at least 4.5:1 (WCAG 1.4.3)',
	( hex ) => {
		expect( 1.05 / ( luminance( hex ) + 0.05 ) ).toBeGreaterThanOrEqual(
			4.5
		);
	}
);

test( 'every colour variable used by the stylesheet is defined', () => {
	const used = new Set(
		[ ...scss.matchAll( /var\(\s*(--msradar-[a-z0-9-]+)/g ) ].map(
			( match ) => match[ 1 ]
		)
	);
	const defined = new Set(
		[ ...scss.matchAll( /(--msradar-[a-z0-9-]+)\s*:/g ) ].map(
			( match ) => match[ 1 ]
		)
	);
	// --msradar-initials-#{$index} et --msradar-cell (taille des cases de la carte) sont posées dynamiquement.
	const dynamic = ( name ) =>
		name.startsWith( '--msradar-initials-' ) || name === '--msradar-cell';
	expect(
		[ ...used ].filter( ( name ) => ! defined.has( name ) && ! dynamic( name ) )
	).toEqual( [] );
} );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx wp-scripts test-unit-js src/components/test/thumb.test.jsx src/components/test/palette.test.js`
Expected: FAIL — `../thumb` introuvable.

- [ ] **Step 3: Write the component**

`src/components/thumb.jsx` :

```jsx
import { useState } from '@wordpress/element';

export const INITIALS_COLORS = 8;
const SIZES = [ 24, 36, 48 ];
const SHAPES = [ 'square', 'round', 'wide' ];

/**
 * Hachage FNV-1a 32 bits : le même nom donne la même couleur d'un chargement et d'un navigateur à l'autre.
 *
 * @param {string} text Texte haché.
 * @return {number} Entier non signé.
 */
export function hash( text ) {
	let value = 0x811c9dc5;
	for ( let index = 0; index < text.length; index++ ) {
		value ^= text.charCodeAt( index );
		value = Math.imul( value, 0x01000193 ) >>> 0;
	}
	return value >>> 0;
}

/**
 * Teinte des initiales, de 0 à INITIALS_COLORS - 1 (variables --msradar-initials-N de style.scss).
 *
 * @param {string} text Nom, ou identifiant si le nom est vide.
 */
export function colorIndex( text ) {
	return hash( text ) % INITIALS_COLORS;
}

/**
 * Deux lettres au plus : la première de chacun des deux premiers mots, en capitales.
 *
 * @param {string} text Nom ou identifiant.
 */
export function initials( text ) {
	return text
		.trim()
		.split( /[\s\-_./]+/u )
		.filter( Boolean )
		.slice( 0, 2 )
		.map( ( word ) => Array.from( word )[ 0 ] )
		.join( '' )
		.toLocaleUpperCase();
}

/**
 * Vignette d'un site, d'une extension, d'un thème ou d'un compte (spec 2.1 § 3) : l'image, décorative (le nom est
 * écrit à côté), ou des initiales sur un aplat de couleur stable. Une image qui échoue bascule sur les initiales ;
 * une autre adresse est de nouveau essayée.
 *
 * @param {Object}        props
 * @param {?string}       props.src   Adresse de l'image, null sans image.
 * @param {string}        props.name  Nom affiché à côté (initiales et couleur).
 * @param {string|number} props.id    Identifiant, si le nom est vide.
 * @param {number}        props.size  24, 36 ou 48 (36 sinon).
 * @param {string}        props.shape square, round (compte) ou wide (capture 4:3).
 */
export default function Thumb( {
	src = null,
	name = '',
	id = '',
	size = 36,
	shape = 'square',
} ) {
	const [ failed, setFailed ] = useState( null );
	const pixels = SIZES.includes( size ) ? size : 36;
	const form = SHAPES.includes( shape ) ? shape : 'square';
	const className = `msradar-thumb msradar-thumb--${ form } msradar-thumb--size-${ pixels }`;

	if ( src && failed !== src ) {
		return (
			<img
				className={ className }
				src={ src }
				alt=""
				width={ form === 'wide' ? Math.round( ( pixels * 4 ) / 3 ) : pixels }
				height={ pixels }
				loading="lazy"
				decoding="async"
				onError={ () => setFailed( src ) }
			/>
		);
	}
	const key = String( name || '' ).trim() || String( id );
	return (
		<span
			className={ `${ className } msradar-thumb--initials msradar-thumb--tone-${ colorIndex(
				key
			) }` }
			aria-hidden="true"
		>
			{ initials( key ) }
		</span>
	);
}
```

- [ ] **Step 4: Colour variables and styles**

`src/admin/style.scss`, tout en haut du fichier :

```scss
// Jetons de couleur (spec 2.1 § 3) : toutes les couleurs des composants passent
// par ces variables. Initiales : texte blanc, contraste d'au moins 4,5:1
// (vérifié par src/components/test/palette.test.js).
$msradar-initials: (
	0: #2271b1,
	1: #b32d2e,
	2: #996800,
	3: #007017,
	4: #6b47c8,
	5: #9d2a76,
	6: #00727a,
	7: #50575e,
);

.msradar-app {
	--msradar-surface: #fff;
	--msradar-border: #dcdcde;
	--msradar-track: #f0f0f1;
	--msradar-text: #1e1e1e;
	--msradar-muted: #50575e;
	--msradar-error: #d63638;
	--msradar-error-bg: #fcf0f1;
	--msradar-error-text: #8a2424;
	--msradar-warning: #dba617;
	--msradar-warning-bg: #fcf9e8;
	--msradar-warning-text: #6d4c00;
	--msradar-info: #2271b1;
	--msradar-info-bg: #f0f6fc;
	--msradar-info-text: #0a4b78;
	--msradar-success: #00a32a;
	--msradar-success-bg: #edfaef;
	--msradar-success-text: #005c12;
	--msradar-none: #c3c4c7;

	@each $index, $color in $msradar-initials {
		--msradar-initials-#{$index}: #{$color};
	}
}
```

Garder la règle `.msradar-app { margin-top: 16px; }` existante. Dans `.msradar-badge`, remplacer les couleurs écrites en dur :

```scss
.msradar-badge {
	display: inline-block;
	padding: 2px 8px;
	border-radius: 2px;
	background: var(--msradar-track);
	color: var(--msradar-text);
	font-size: 12px;
	line-height: 1.5;
	white-space: nowrap;

	&--error {
		background: var(--msradar-error-bg);
		color: var(--msradar-error-text);
	}

	&--warning {
		background: var(--msradar-warning-bg);
		color: var(--msradar-warning-text);
	}

	&--info {
		background: var(--msradar-info-bg);
		color: var(--msradar-info-text);
	}

	&--success {
		background: var(--msradar-success-bg);
		color: var(--msradar-success-text);
	}

	&--unverified {
		border: 1px dashed #8c8f94;
		background: #f6f7f7;
		color: var(--msradar-muted);
	}
}
```

À la fin du fichier :

```scss
// Vignette (src/components/thumb.jsx) : image ou initiales.
.msradar-thumb {
	display: inline-flex;
	flex: none;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	overflow: hidden;
	border: 1px solid var(--msradar-border);
	border-radius: 4px;
	background: var(--msradar-track);
	color: var(--msradar-surface);
	font-weight: 600;
	line-height: 1;
	object-fit: cover;

	&--round {
		border-radius: 50%;
	}

	&--initials {
		border-color: transparent;
	}

	&--size-24 {
		width: 24px;
		height: 24px;
		font-size: 10px;
	}

	&--size-36 {
		width: 36px;
		height: 36px;
		font-size: 13px;
	}

	&--size-48 {
		width: 48px;
		height: 48px;
		font-size: 17px;
	}

	&--wide.msradar-thumb--size-24 {
		width: 32px;
	}

	&--wide.msradar-thumb--size-36 {
		width: 48px;
	}

	&--wide.msradar-thumb--size-48 {
		width: 64px;
	}
}

@each $index, $color in $msradar-initials {
	.msradar-thumb--tone-#{$index} {
		background: var(--msradar-initials-#{$index});
	}
}

.msradar-with-thumb {
	display: flex;
	align-items: center;
	gap: 10px;
	min-width: 0;
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx wp-scripts test-unit-js src/components`
Expected: PASS (dont `trend-tones` et `components`, inchangés).

- [ ] **Step 6: Lint**

Run: `npx eslint src/components/thumb.jsx src/components/test/thumb.test.jsx src/components/test/palette.test.js && npm run lint:css`
Expected: aucune erreur (sinon `npx eslint --fix <fichiers>`).

- [ ] **Step 7: Commit**

```bash
git add src/components/thumb.jsx src/components/test/thumb.test.jsx src/components/test/palette.test.js src/admin/style.scss
git commit -m "feat: add colour variables and a thumbnail with stable coloured initials"
```

---

### Task 5: Tableaux illustrés

Spec § 4. Le comportement des tableaux de la rc.2 ne change pas (clic sur la ligne, actions, filtres, tri, export).

**Files:**
- Modify : `src/views/sites/fields.jsx` (`SiteTitle`, partagé par Sites et Alertes)
- Modify : `src/views/inventory/fields.jsx` (réécrit en entier ci-dessous)
- Modify : `src/views/inventory/index.jsx` (données avec `page_max`)
- Modify : `src/views/plugins/fields.jsx`, `src/views/themes/fields.jsx`, `src/views/users/fields.jsx`
- Modify : `src/admin/style.scss` (fin du fichier)
- Test : `src/views/inventory/test/fields.test.jsx`, `src/views/sites/test/site-title.test.jsx` (nouveau), `src/views/users/test/fields.test.jsx` (nouveau), `src/views/plugins/test/plugins-view.test.jsx`, `src/views/themes/test/themes-view.test.jsx`

**Interfaces:**
- Consumes : `Thumb` (tâche 4) ; champs REST `icon_url` (sites, tâche 1 ; plugins, tâche 2), `screenshot_url` (thèmes), `avatar_url` (comptes).
- Produces (`src/views/inventory/fields.jsx`) :
  - `ExtensionTitle( { name, detail, thumb = null } )` ;
  - `statusText( label: string, item: Object, used: string[] ): string` ;
  - `StatusBadge( { item, labels, tones, used = [] } )` ;
  - `UpdateBadge( { version } )` (« → 5.8 », et « Version 5.8 available » pour les lecteurs d'écran) ;
  - `SitesBar( { count, max, children } )`, `withPageMax( items ): items` (ajoute `page_max` à chaque élément) ;
  - `statusField( labels, tones, badgeLabels = labels, used = [] )`, `sitesCountField( render = null )`, `updateField()`, `versionField()`.
- Produces (`src/views/plugins/fields.jsx`) : `PLUGIN_TONES`, `PLUGIN_USED = [ 'network', 'local' ]`, `pluginBadgeLabels()`, `pluginStatusLabels()` (inchangée).
- Produces (`src/views/themes/fields.jsx`) : `THEME_TONES`, `THEME_USED = [ 'used' ]`, `themeStatusLabels()` (inchangée).

- [ ] **Step 1: Write the failing tests**

`src/views/inventory/test/fields.test.jsx` : remplacer la ligne d'import des champs par

```jsx
import { getPluginsFields } from '../../plugins/fields';
import { getThemesFields } from '../../themes/fields';
import { UpdateBadge, withPageMax } from '../fields';
```

puis ajouter à la fin :

```jsx
test( 'the sites bar is proportional to the largest number of the page, grey and empty when unused', () => {
	const items = withPageMax( [
		{ id: 'a', sites_count: 9 },
		{ id: 'b', sites_count: 3 },
		{ id: 'c', sites_count: 0 },
	] );
	expect( items.map( ( item ) => item.page_max ) ).toEqual( [ 9, 9, 9 ] );

	const field = getPluginsFields().find( ( f ) => f.id === 'sites_count' );
	const { container: third } = render(
		field.render( { item: items[ 1 ], field } )
	);
	expect(
		third.querySelector( '.msradar-sites-bar__fill' )
	).toHaveStyle( { width: '33%' } );
	expect( third ).toHaveTextContent( '3' );

	const { container: unused } = render(
		field.render( { item: items[ 2 ], field } )
	);
	expect(
		unused.querySelector( '.msradar-sites-bar__track' )
	).toHaveClass( 'is-empty' );
	expect(
		unused.querySelector( '.msradar-sites-bar__fill' )
	).toHaveStyle( { width: '0%' } );
} );

test( 'a used plugin or theme says on how many sites, and an update names its version', () => {
	const plugins = getPluginsFields();
	expect(
		badge( plugins, 'status', { status: 'local', sites_count: 9 } )
	).toHaveTextContent( 'Active · 9 sites' );
	expect(
		badge( plugins, 'status', { status: 'network', sites_count: 1 } )
	).toHaveTextContent( 'Network activated · 1 site' );
	expect(
		badge( plugins, 'status', { status: 'unused', sites_count: 0 } )
	).toHaveTextContent( /^Unused$/ );
	expect(
		badge( getThemesFields(), 'status', { status: 'used', sites_count: 2 } )
	).toHaveTextContent( 'Used · 2 sites' );

	const { container } = render( <UpdateBadge version="5.8" /> );
	expect( container ).toHaveTextContent( '→ 5.8' );
	expect(
		container.querySelector( '.screen-reader-text' )
	).toHaveTextContent( 'Version 5.8 available' );
} );

test( 'plugins and themes show their icon or screenshot in front of their name', () => {
	const name = getPluginsFields().find( ( f ) => f.id === 'name' );
	const { container } = render(
		name.render( {
			item: {
				id: 'akismet/akismet',
				name: 'Akismet',
				file: 'akismet/akismet.php',
				icon_url: 'https://ps.w.org/akismet/assets/icon.svg',
			},
			field: name,
		} )
	);
	expect( container.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://ps.w.org/akismet/assets/icon.svg'
	);

	const themeName = getThemesFields().find( ( f ) => f.id === 'name' );
	const { container: theme } = render(
		themeName.render( {
			item: {
				id: 'tt5',
				name: 'Twenty Twenty-Five',
				stylesheet: 'tt5',
				screenshot_url: null,
			},
			field: themeName,
		} )
	);
	expect(
		theme.querySelector( '.msradar-thumb--wide' )
	).toHaveTextContent( 'TT' );
} );
```

`src/views/sites/test/site-title.test.jsx` :

```jsx
import { expect, test } from 'vitest';
import { render } from '@testing-library/react';
import { SiteTitle } from '../fields';

test( 'a site shows its icon, or its initials, in front of its name', () => {
	const { container, rerender } = render(
		<SiteTitle
			item={ {
				id: 2,
				name: 'Blog RH',
				url: 'https://example.test/rh/',
				icon_url: 'https://example.test/rh/icon-64.png',
			} }
		/>
	);
	expect( container.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://example.test/rh/icon-64.png'
	);
	expect(
		container.querySelector( '.msradar-site-title__name' )
	).toHaveTextContent( 'Blog RH' );

	rerender(
		<SiteTitle
			item={ {
				id: 3,
				name: 'Site vide',
				url: 'https://example.test/vide/',
				icon_url: null,
			} }
		/>
	);
	expect(
		container.querySelector( '.msradar-thumb--initials' )
	).toHaveTextContent( 'SV' );
} );
```

`src/views/users/test/fields.test.jsx` :

```jsx
import { expect, test } from 'vitest';
import { render } from '@testing-library/react';
import { getUsersFields } from '../fields';

test( 'an account shows its round avatar, or its initials, in front of its login', () => {
	const login = getUsersFields().find( ( field ) => field.id === 'login' );
	const { container, rerender } = render(
		login.render( {
			item: {
				id: 7,
				login: 'jo',
				display_name: 'Jo Martin',
				avatar_url: 'https://secure.gravatar.com/avatar/abc?s=96',
			},
			field: login,
		} )
	);
	expect( container.querySelector( 'img' ) ).toHaveClass(
		'msradar-thumb--round'
	);
	expect( container ).toHaveTextContent( 'jo' );

	rerender(
		login.render( {
			item: { id: 8, login: 'sam', display_name: '', avatar_url: null },
			field: login,
		} )
	);
	expect(
		container.querySelector( '.msradar-thumb--initials' )
	).toHaveTextContent( 'S' );
} );
```

`src/views/plugins/test/plugins-view.test.jsx`, `renders the preloaded plugins…` : remplacer les deux attentes d'état par

```jsx
	expect(
		screen.getByText( 'Network activated · 12 sites' )
	).toBeInTheDocument();
	expect( screen.getByText( 'Active · 1 site' ) ).toBeInTheDocument();
	expect( screen.getByText( '→ 2.0' ) ).toBeInTheDocument();
```

(garder `expect( screen.getByText( 'Version 2.0 available' ) )…`, servi aux lecteurs d'écran.)

`src/views/themes/test/themes-view.test.jsx`, `renders the preloaded themes…`, après l'attente `'3 (1 as parent)'` :

```jsx
	expect( screen.getByText( 'Used · 3 sites' ) ).toBeInTheDocument();
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx wp-scripts test-unit-js src/views/inventory src/views/sites/test/site-title.test.jsx src/views/users/test/fields.test.jsx src/views/plugins src/views/themes`
Expected: FAIL — `withPageMax` et `UpdateBadge` introuvables, pas d'image ni d'initiales.

- [ ] **Step 3: Shared inventory fields**

`src/views/inventory/fields.jsx`, contenu complet :

```jsx
import { __, _n, sprintf } from '@wordpress/i18n';
import { formatNumber } from '../../utils/format';
import { UPDATE_AVAILABLE } from './query';

/**
 * Nom d'un plugin ou d'un thème, avec son fichier ou son dossier en dessous et sa vignette devant.
 *
 * @param {Object}   props
 * @param {string}   props.name   Nom.
 * @param {string}   props.detail Fichier ou dossier.
 * @param {?Element} props.thumb  Vignette (Thumb), ou null.
 */
export function ExtensionTitle( { name, detail, thumb = null } ) {
	return (
		<span className="msradar-with-thumb">
			{ thumb }
			<span className="msradar-site-title">
				<span className="msradar-site-title__name">{ name }</span>
				<span className="msradar-site-title__url">{ detail }</span>
			</span>
		</span>
	);
}

export function versionField() {
	return {
		id: 'version',
		type: 'text',
		label: __( 'Version', 'multisite-radar' ),
		filterBy: false,
		render: ( { item } ) => item.version || '—',
	};
}

/**
 * Texte d'une pastille d'état : l'état seul, ou suivi du nombre de sites pour un élément utilisé (« Active · 9 sites »).
 *
 * @param {string}   label Libellé de l'état.
 * @param {Object}   item  Plugin ou thème.
 * @param {string[]} used  États dont la pastille dit le nombre de sites.
 */
export function statusText( label, item, used = [] ) {
	if ( ! used.includes( item.status ) ) {
		return label;
	}
	const count = item.sites_count || 0;
	return sprintf(
		/* translators: 1: state of a plugin or theme, 2: number of sites. */
		_n( '%1$s · %2$s site', '%1$s · %2$s sites', count, 'multisite-radar' ),
		label,
		formatNumber( count )
	);
}

/**
 * Pastille d'état : couleur et texte, jamais la couleur seule.
 *
 * @param {Object}                 props
 * @param {Object}                 props.item   Plugin ou thème.
 * @param {Object<string, string>} props.labels État => libellé de la pastille.
 * @param {Object<string, string>} props.tones  État => ton (success, warning, error, info) ; neutre sinon.
 * @param {string[]}               props.used   États dont la pastille dit le nombre de sites.
 */
export function StatusBadge( { item, labels, tones, used = [] } ) {
	const tone = tones[ item.status ];
	return (
		<span
			className={
				tone ? `msradar-badge msradar-badge--${ tone }` : 'msradar-badge'
			}
		>
			{ statusText( labels[ item.status ] || item.status, item, used ) }
		</span>
	);
}

/**
 * Mise à jour disponible : la version visée (« → 5.8 »), écrite en entier pour les lecteurs d'écran.
 *
 * @param {Object} props
 * @param {string} props.version Version proposée.
 */
export function UpdateBadge( { version } ) {
	const full = sprintf(
		/* translators: %s: version number. */
		__( 'Version %s available', 'multisite-radar' ),
		version
	);
	return (
		<span className="msradar-badge msradar-badge--info" title={ full }>
			<span aria-hidden="true">
				{ sprintf(
					/* translators: %s: version number of an available update. */
					__( '→ %s', 'multisite-radar' ),
					version
				) }
			</span>
			<span className="screen-reader-text">{ full }</span>
		</span>
	);
}

/**
 * Statut avec sa pastille.
 *
 * @param {Object<string, string>} labels      Statut => libellé, dans l'ordre des filtres.
 * @param {Object<string, string>} tones       Statut => ton de la pastille ; neutre sinon.
 * @param {Object<string, string>} badgeLabels Statut => libellé plus court dans la pastille (labels sinon).
 * @param {string[]}               used        Statuts dont la pastille dit le nombre de sites.
 */
export function statusField( labels, tones, badgeLabels = labels, used = [] ) {
	return {
		id: 'status',
		type: 'text',
		label: __( 'Status', 'multisite-radar' ),
		elements: Object.entries( labels ).map( ( [ value, label ] ) => ( {
			value,
			label,
		} ) ),
		filterBy: { operators: [ 'isAny' ], isPrimary: true },
		render: ( { item } ) => (
			<StatusBadge
				item={ item }
				labels={ { ...labels, ...badgeLabels } }
				tones={ tones }
				used={ used }
			/>
		),
	};
}

/**
 * Barre proportionnelle au plus grand nombre de sites de la page, puis le nombre ; grise et vide à zéro.
 *
 * @param {Object}  props
 * @param {number}  props.count    Nombre de sites de l'élément.
 * @param {number}  props.max      Plus grand nombre de la page.
 * @param {Element} props.children Nombre écrit.
 */
export function SitesBar( { count, max, children } ) {
	const width =
		max > 0 ? Math.round( ( Math.min( count, max ) / max ) * 100 ) : 0;
	return (
		<span className="msradar-sites-bar">
			<span
				className={
					count > 0
						? 'msradar-sites-bar__track'
						: 'msradar-sites-bar__track is-empty'
				}
				aria-hidden="true"
			>
				<span
					className="msradar-sites-bar__fill"
					style={ { width: `${ width }%` } }
				/>
			</span>
			<span className="msradar-sites-bar__value">{ children }</span>
		</span>
	);
}

/**
 * Ajoute à chaque élément de la page le plus grand nombre de sites de la page (page_max), pour SitesBar.
 *
 * @param {Array} items Éléments de la page.
 */
export function withPageMax( items ) {
	const max = items.reduce(
		( top, item ) => Math.max( top, item.sites_count || 0 ),
		0
	);
	return items.map( ( item ) => ( { ...item, page_max: max } ) );
}

/**
 * Nombre de sites, triable, avec sa barre.
 *
 * @param {?Function} render Rendu particulier du nombre ({ item }) => contenu.
 */
export function sitesCountField( render = null ) {
	return {
		id: 'sites_count',
		type: 'integer',
		label: __( 'Sites', 'multisite-radar' ),
		filterBy: false,
		render: ( { item } ) => (
			<SitesBar count={ item.sites_count || 0 } max={ item.page_max || 0 }>
				{ render
					? render( { item } )
					: formatNumber( item.sites_count ) }
			</SitesBar>
		),
	};
}

export function updateField() {
	return {
		id: 'update_version',
		type: 'text',
		label: __( 'Update', 'multisite-radar' ),
		elements: [
			{
				value: UPDATE_AVAILABLE,
				label: __( 'Update available', 'multisite-radar' ),
			},
		],
		filterBy: { operators: [ 'is' ] },
		getValue: ( { item } ) =>
			item.update_version ? UPDATE_AVAILABLE : '',
		render: ( { item } ) =>
			item.update_version ? (
				<UpdateBadge version={ item.update_version } />
			) : (
				'—'
			),
	};
}
```

`src/views/inventory/index.jsx` : importer `withPageMax` (`import { withPageMax } from './fields';`), puis, après la déclaration de `list` :

```jsx
	const data = useMemo( () => withPageMax( list.data || [] ), [ list.data ] );
```

et passer `data={ data }` à `DataViews` (au lieu de `data={ list.data || [] }`).

- [ ] **Step 4: Plugins, themes, users and sites**

`src/views/plugins/fields.jsx` : importer `Thumb` (`import Thumb from '../../components/thumb';`) ; ajouter après `pluginStatusLabels()` :

```jsx
export const PLUGIN_TONES = {
	network: 'success',
	local: 'success',
	unused: 'warning',
	missing: 'error',
};

export const PLUGIN_USED = [ 'network', 'local' ];

/**
 * Libellés courts des pastilles : « Active · 9 sites » plutôt que « Active on some sites · 9 sites ».
 */
export function pluginBadgeLabels() {
	return {
		local: _x( 'Active', 'plugin status', 'multisite-radar' ),
	};
}
```

et, dans `getPluginsFields()`, le champ `name` et l'état :

```jsx
		{
			id: 'name',
			type: 'text',
			label: __( 'Plugin', 'multisite-radar' ),
			enableHiding: false,
			filterBy: false,
			render: ( { item } ) => (
				<ExtensionTitle
					name={ item.name }
					detail={ item.file }
					thumb={
						<Thumb
							src={ item.icon_url }
							name={ item.name }
							id={ item.id }
						/>
					}
				/>
			),
		},
		versionField(),
		statusField(
			pluginStatusLabels(),
			PLUGIN_TONES,
			pluginBadgeLabels(),
			PLUGIN_USED
		),
```

`src/views/themes/fields.jsx` : importer `Thumb` ; ajouter après `themeStatusLabels()` :

```jsx
export const THEME_TONES = {
	used: 'success',
	unused: 'warning',
	missing: 'error',
};

export const THEME_USED = [ 'used' ];
```

et, dans `getThemesFields()` :

```jsx
			render: ( { item } ) => (
				<ExtensionTitle
					name={ item.name }
					detail={ item.stylesheet }
					thumb={
						<Thumb
							src={ item.screenshot_url }
							name={ item.name }
							id={ item.id }
							shape="wide"
						/>
					}
				/>
			),
```

```jsx
		statusField( themeStatusLabels(), THEME_TONES, themeStatusLabels(), THEME_USED ),
```

`src/views/users/fields.jsx` : importer `Thumb` ; le champ `login` :

```jsx
		{
			id: 'login',
			type: 'text',
			label: __( 'Login', 'multisite-radar' ),
			enableHiding: false,
			filterBy: false,
			render: ( { item } ) => (
				<span className="msradar-with-thumb">
					<Thumb
						src={ item.avatar_url }
						name={ item.display_name || item.login }
						id={ item.id }
						shape="round"
					/>
					<span>{ item.login }</span>
				</span>
			),
		},
```

`src/views/sites/fields.jsx` : importer `Thumb` ; `SiteTitle` :

```jsx
export function SiteTitle( { item } ) {
	return (
		<span className="msradar-with-thumb">
			<Thumb src={ item.icon_url } name={ item.name } id={ item.id } />
			<span className="msradar-site-title">
				<span className="msradar-site-title__name">{ item.name }</span>
				<span className="msradar-site-title__url">
					{ displayUrl( item.url ) }
				</span>
			</span>
		</span>
	);
}
```

`src/admin/style.scss`, à la fin :

```scss
// Colonne « Sites » d'Extensions et de Thèmes : barre proportionnelle au plus
// grand nombre de la page, puis le nombre.
.msradar-sites-bar {
	display: inline-flex;
	align-items: center;
	gap: 8px;

	&__track {
		width: 64px;
		height: 6px;
		overflow: hidden;
		border-radius: 3px;
		background: var(--msradar-track);

		&.is-empty {
			box-shadow: inset 0 0 0 1px var(--msradar-border);
		}
	}

	&__fill {
		display: block;
		height: 100%;
		background: var(--wp-admin-theme-color, #3858e9);
	}
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx wp-scripts test-unit-js src/views src/components`
Expected: PASS.

- [ ] **Step 6: Lint**

Run: `npx eslint src/views && npm run lint:css`
Expected: aucune erreur.

- [ ] **Step 7: Commit**

```bash
git add src/views src/admin/style.scss
git commit -m "feat: illustrate the tables with thumbnails, proportional site bars and explicit badges"
```

---

### Task 6: Graphiques SVG — `Sparkline`, `Donut`, `BarList`, `SiteMap`

Spec § 3 (`Sparkline`, `Donut`, `BarList`, `SiteMap`), § 5.2 (carte : cases de 10 à 28 px, survol et focus, liste de boutons, « + N sites », lien vers la liste), § 9.1.

**Files:**
- Create : `src/components/sparkline.jsx`, `src/components/donut.jsx`, `src/components/bar-list.jsx`, `src/components/site-map.jsx`
- Modify : `src/admin/style.scss` (fin du fichier)
- Test : `src/components/test/charts.test.jsx` (nouveau)

**Interfaces:**
- Consumes : `severityLabels()` de `src/components/badges.jsx` (`{ error, warning, info, none }`) ; `formatNumber()` de `src/utils/format.js`.
- Produces :
  - `<Sparkline values={ Array<?number> } days={ number } tone={ 'accent'|'error'|'warning'|'info' } />` : `null` avec moins de deux valeurs ; sinon `<svg role="img" aria-label="From 38 to 42 over 30 days">`.
  - `<Donut label={ string } center={ string } centerLabel={ string } segments={ [ { key, label, value, tone: 'error'|'warning'|'info'|'none' } ] } />` : anneau décoratif, légende en texte « <label>: <nombre> ».
  - `<BarList label={ string } items={ [ { key, label, value, valueText?, href?, thumb? } ] } />` : `<ul aria-label>`, barres proportionnelles à la plus grande valeur.
  - `<SiteMap sites={ Array<[ id, name, level ]> } total={ number } listUrl={ string } onOpen={ ( id ) => void } />` ; `cellSize( count ): number` (28 jusqu'à 50 sites, 10 à partir de 2 000, décroissant entre les deux) ; `SITE_LEVELS = [ 'none', 'info', 'warning', 'error' ]`. La liste s'appelle « Sites by highest alert » ; chaque bouton « <site>: <gravité> ».

- [ ] **Step 1: Write the failing tests**

`src/components/test/charts.test.jsx` :

```jsx
import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { formatNumber } from '../../utils/format';
import BarList from '../bar-list';
import Donut from '../donut';
import SiteMap, { cellSize } from '../site-map';
import Sparkline from '../sparkline';

test( 'Sparkline draws the series and names it with a text summary', () => {
	const { container } = render(
		<Sparkline values={ [ 38, null, 40, 42 ] } days={ 30 } tone="warning" />
	);

	const chart = screen.getByRole( 'img', {
		name: 'From 38 to 42 over 30 days',
	} );
	expect( chart ).toHaveClass( 'msradar-sparkline--warning' );
	expect(
		container.querySelector( 'polyline' ).getAttribute( 'points' ).split( ' ' )
	).toHaveLength( 3 );
} );

test( 'Sparkline draws nothing with less than two values', () => {
	const { container } = render(
		<Sparkline values={ [ null, 4 ] } days={ 30 } />
	);
	expect( container ).toBeEmptyDOMElement();
} );

test( 'Donut writes each part in its legend and the share in its centre', () => {
	const { container } = render(
		<Donut
			label="Analysed sites by highest alert"
			center="60%"
			centerLabel="without alert"
			segments={ [
				{ key: 'error', label: 'Error', value: 1, tone: 'error' },
				{ key: 'warning', label: 'Warning', value: 2, tone: 'warning' },
				{ key: 'info', label: 'Info', value: 1, tone: 'info' },
				{ key: 'none', label: 'No alert', value: 6, tone: 'none' },
			] }
		/>
	);

	expect( screen.getByText( 'Error: 1' ) ).toBeInTheDocument();
	expect( screen.getByText( 'No alert: 6' ) ).toBeInTheDocument();
	expect( screen.getByText( '60%' ) ).toBeInTheDocument();
	expect(
		container.querySelectorAll( '.msradar-donut__segment' )
	).toHaveLength( 4 );
	expect( container.querySelector( 'svg' ) ).toHaveAttribute(
		'aria-hidden',
		'true'
	);
} );

test( 'Donut without any site draws only its track', () => {
	const { container } = render(
		<Donut
			label="Analysed sites by highest alert"
			center="—"
			centerLabel="without alert"
			segments={ [
				{ key: 'none', label: 'No alert', value: 0, tone: 'none' },
			] }
		/>
	);
	expect(
		container.querySelectorAll( '.msradar-donut__segment' )
	).toHaveLength( 0 );
	expect(
		container.querySelector( '.msradar-donut__track' )
	).not.toBeNull();
} );

test( 'BarList draws bars proportional to the largest value, with label and value in text', () => {
	render(
		<BarList
			label="Most used plugins"
			items={ [
				{
					key: 'a',
					label: 'Akismet',
					value: 8,
					valueText: '8 sites',
					href: 'https://example.test/a',
					thumb: <span>A</span>,
				},
				{ key: 'b', label: 'Hello Dolly', value: 2, valueText: '2 sites' },
			] }
		/>
	);

	const rows = within(
		screen.getByRole( 'list', { name: 'Most used plugins' } )
	).getAllByRole( 'listitem' );
	expect(
		within( rows[ 0 ] ).getByRole( 'link', { name: 'Akismet' } )
	).toHaveAttribute( 'href', 'https://example.test/a' );
	expect(
		rows[ 0 ].querySelector( '.msradar-barlist__fill' )
	).toHaveStyle( { width: '100%' } );
	expect(
		rows[ 1 ].querySelector( '.msradar-barlist__fill' )
	).toHaveStyle( { width: '25%' } );
	expect( within( rows[ 1 ] ).getByText( '2 sites' ) ).toBeInTheDocument();
} );

const SITES = [
	[ 2, 'Blog RH', 3 ],
	[ 3, 'Site vide', 0 ],
	[ 4, 'Atelier', 2 ],
];

test( 'SiteMap is a list of buttons named after each site and its severity', () => {
	const onOpen = vi.fn();
	render(
		<SiteMap
			sites={ SITES }
			total={ 3 }
			listUrl="https://example.test/sites"
			onOpen={ onOpen }
		/>
	);

	const map = screen.getByRole( 'list', { name: 'Sites by highest alert' } );
	expect(
		within( map )
			.getAllByRole( 'button' )
			.map( ( button ) => button.getAttribute( 'aria-label' ) )
	).toEqual( [ 'Blog RH: Error', 'Site vide: No alert', 'Atelier: Warning' ] );
	expect(
		screen.getByRole( 'link', { name: 'See the list of sites' } )
	).toHaveAttribute( 'href', 'https://example.test/sites' );

	fireEvent.click( screen.getByRole( 'button', { name: 'Atelier: Warning' } ) );
	expect( onOpen ).toHaveBeenCalledWith( 4 );
	expect( screen.queryByText( /^\+ / ) ).toBeNull();
} );

test( 'SiteMap names the focused site and says how many sites are left out', () => {
	const { container } = render(
		<SiteMap sites={ SITES } total={ 2003 } listUrl="" onOpen={ vi.fn() } />
	);

	fireEvent.focus( screen.getByRole( 'button', { name: 'Blog RH: Error' } ) );

	expect(
		container.querySelector( '.msradar-sitemap__caption' )
	).toHaveTextContent( 'Blog RH: Error' );
	expect(
		screen.getByText( `+ ${ formatNumber( 2000 ) } sites` )
	).toBeInTheDocument();
	expect(
		screen.queryByRole( 'link', { name: 'See the list of sites' } )
	).toBeNull();
} );

test( 'SiteMap cells shrink from 28 to 10 px as the network grows', () => {
	expect( cellSize( 1 ) ).toBe( 28 );
	expect( cellSize( 50 ) ).toBe( 28 );
	expect( cellSize( 2000 ) ).toBe( 10 );
	expect( cellSize( 5000 ) ).toBe( 10 );
	const sizes = [ 50, 100, 300, 1000, 2000 ].map( cellSize );
	expect( [ ...sizes ].sort( ( a, b ) => b - a ) ).toEqual( sizes );

	render( <SiteMap sites={ SITES } total={ 3 } listUrl="" onOpen={ vi.fn() } /> );
	expect(
		screen
			.getByRole( 'list', { name: 'Sites by highest alert' } )
			.style.getPropertyValue( '--msradar-cell' )
	).toBe( '28px' );
} );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx wp-scripts test-unit-js src/components/test/charts.test.jsx`
Expected: FAIL — modules `../sparkline`, `../donut`, `../bar-list`, `../site-map` introuvables.

- [ ] **Step 3: Sparkline**

`src/components/sparkline.jsx` :

```jsx
import { _n, sprintf } from '@wordpress/i18n';
import { formatNumber } from '../utils/format';

const WIDTH = 120;
const HEIGHT = 32;
const PAD = 2;

/**
 * Mini-courbe SVG (spec 2.1 § 3), de 0 au maximum de la période. Le résumé texte (« From 38 to 42 over 30 days »)
 * nomme l'image ; rien n'est tracé avec moins de deux valeurs (pas encore d'historique).
 *
 * @param {Object}         props
 * @param {Array<?number>} props.values Valeurs par jour, du plus ancien au plus récent ; null : jour sans relevé.
 * @param {number}         props.days   Durée de la période, en jours.
 * @param {string}         props.tone   accent, error, warning ou info.
 */
export default function Sparkline( { values, days, tone = 'accent' } ) {
	const known = values.filter( ( value ) => typeof value === 'number' );
	if ( known.length < 2 ) {
		return null;
	}
	const max = Math.max( 1, ...known );
	const step = ( WIDTH - 2 * PAD ) / ( known.length - 1 );
	const points = known
		.map(
			( value, index ) =>
				`${ ( PAD + index * step ).toFixed( 1 ) },${ (
					HEIGHT -
					PAD -
					( value / max ) * ( HEIGHT - 2 * PAD )
				).toFixed( 1 ) }`
		)
		.join( ' ' );
	const summary = sprintf(
		/* translators: 1: first value of the period, 2: last value, 3: number of days. */
		_n(
			'From %1$s to %2$s over %3$d day',
			'From %1$s to %2$s over %3$d days',
			days,
			'multisite-radar'
		),
		formatNumber( known[ 0 ] ),
		formatNumber( known[ known.length - 1 ] ),
		days
	);
	return (
		<svg
			className={ `msradar-sparkline msradar-sparkline--${ tone }` }
			viewBox={ `0 0 ${ WIDTH } ${ HEIGHT }` }
			preserveAspectRatio="none"
			role="img"
			aria-label={ summary }
			focusable="false"
		>
			<title>{ summary }</title>
			<polyline points={ points } />
		</svg>
	);
}
```

- [ ] **Step 4: Donut**

`src/components/donut.jsx` :

```jsx
import { __, sprintf } from '@wordpress/i18n';
import { formatNumber } from '../utils/format';

// Rayon d'un cercle de circonférence 100 : les longueurs d'arc sont des pourcentages.
const RADIUS = 15.9155;

/**
 * Anneau SVG (spec 2.1 § 3) : une part par segment, en partant du haut, dans le sens des aiguilles d'une montre.
 * L'anneau est décoratif ; la légende écrit chaque valeur et le centre la part principale.
 *
 * @param {Object} props
 * @param {string} props.label       Titre du graphique (lu par les lecteurs d'écran).
 * @param {string} props.center      Valeur au centre (« 60% »).
 * @param {string} props.centerLabel Ce que mesure le centre.
 * @param {Array}  props.segments    { key, label, value, tone } ; tone : error, warning, info ou none.
 */
export default function Donut( { label, center, centerLabel, segments } ) {
	const total = segments.reduce( ( sum, segment ) => sum + segment.value, 0 );
	const arcs = [];
	let before = 0;
	if ( total > 0 ) {
		segments.forEach( ( segment ) => {
			if ( segment.value <= 0 ) {
				return;
			}
			const length = ( segment.value / total ) * 100;
			arcs.push( { ...segment, length, offset: 25 - before } );
			before += length;
		} );
	}
	return (
		<figure className="msradar-donut">
			<div className="msradar-donut__ring">
				<svg viewBox="0 0 42 42" aria-hidden="true" focusable="false">
					<circle
						className="msradar-donut__track"
						cx="21"
						cy="21"
						r={ RADIUS }
					/>
					{ arcs.map( ( arc ) => (
						<circle
							key={ arc.key }
							className={ `msradar-donut__segment msradar-donut__segment--${ arc.tone }` }
							cx="21"
							cy="21"
							r={ RADIUS }
							strokeDasharray={ `${ arc.length.toFixed( 2 ) } ${ (
								100 - arc.length
							).toFixed( 2 ) }` }
							strokeDashoffset={ arc.offset.toFixed( 2 ) }
						/>
					) ) }
				</svg>
				<p className="msradar-donut__center">
					<strong>{ center }</strong>
					<span>{ centerLabel }</span>
				</p>
			</div>
			<figcaption className="screen-reader-text">{ label }</figcaption>
			<ul className="msradar-donut__legend">
				{ segments.map( ( segment ) => (
					<li key={ segment.key }>
						<span
							className={ `msradar-donut__swatch msradar-donut__swatch--${ segment.tone }` }
							aria-hidden="true"
						/>
						{ sprintf(
							/* translators: 1: a severity or a site category, 2: its value. */
							__( '%1$s: %2$s', 'multisite-radar' ),
							segment.label,
							formatNumber( segment.value )
						) }
					</li>
				) ) }
			</ul>
		</figure>
	);
}
```

- [ ] **Step 5: BarList**

`src/components/bar-list.jsx` :

```jsx
import { formatNumber } from '../utils/format';

/**
 * Barres horizontales (spec 2.1 § 3) : vignette, libellé (lien s'il y a une adresse), barre proportionnelle à la plus
 * grande valeur, puis la valeur écrite. La barre est décorative.
 *
 * @param {Object} props
 * @param {string} props.label Nom de la liste.
 * @param {Array}  props.items { key, label, value, valueText?, href?, thumb? }.
 */
export default function BarList( { label, items } ) {
	const max = items.reduce( ( top, item ) => Math.max( top, item.value ), 0 );
	return (
		<ul className="msradar-barlist" aria-label={ label }>
			{ items.map( ( item ) => (
				<li key={ item.key } className="msradar-barlist__item">
					<span className="msradar-barlist__thumb">{ item.thumb }</span>
					<span className="msradar-barlist__label">
						{ item.href ? (
							<a href={ item.href }>{ item.label }</a>
						) : (
							item.label
						) }
					</span>
					<span className="msradar-barlist__bar" aria-hidden="true">
						<span
							className="msradar-barlist__fill"
							style={ {
								width: `${
									max > 0
										? Math.round( ( item.value / max ) * 100 )
										: 0
								}%`,
							} }
						/>
					</span>
					<span className="msradar-barlist__value">
						{ item.valueText ?? formatNumber( item.value ) }
					</span>
				</li>
			) ) }
		</ul>
	);
}
```

- [ ] **Step 6: SiteMap**

`src/components/site-map.jsx` :

```jsx
import { useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import { formatNumber } from '../utils/format';
import { severityLabels } from './badges';

/**
 * Gravité d'une case selon level (0 à 3) de GET /overview/map.
 */
export const SITE_LEVELS = [ 'none', 'info', 'warning', 'error' ];

const LARGEST = 28;
const SMALLEST = 10;
const FEW = 50;
const MANY = 2000;

/**
 * Côté d'une case, en pixels : 28 jusqu'à 50 sites, 10 à partir de 2 000, en échelle logarithmique entre les deux.
 *
 * @param {number} count Nombre de cases.
 */
export function cellSize( count ) {
	if ( count <= FEW ) {
		return LARGEST;
	}
	if ( count >= MANY ) {
		return SMALLEST;
	}
	const ratio =
		( Math.log( count ) - Math.log( FEW ) ) /
		( Math.log( MANY ) - Math.log( FEW ) );
	return Math.round( LARGEST - ratio * ( LARGEST - SMALLEST ) );
}

/**
 * Carte du réseau (spec 2.1 § 5.2) : une case par site, colorée selon sa gravité la plus haute, dans une liste de
 * boutons. Chaque bouton s'appelle « <site>: <gravité> » ; survol et focus l'écrivent sous la carte ; clic ou Entrée
 * ouvre la fiche. Un lien vers la liste des sites précède la carte ; une légende écrit les gravités.
 *
 * @param {Object}               props
 * @param {Array}                props.sites   Cases [ id, nom, level ] de GET /overview/map.
 * @param {number}               props.total   Nombre de sites du réseau.
 * @param {string}               props.listUrl Adresse de la liste des sites ('' : pas de lien).
 * @param {(id: number) => void} props.onOpen  Ouvre la fiche d'un site.
 */
export default function SiteMap( { sites, total, listUrl, onOpen } ) {
	const [ active, setActive ] = useState( null );
	const labels = severityLabels();
	const level = ( site ) => SITE_LEVELS[ site[ 2 ] ] || 'none';
	const name = ( site ) =>
		sprintf(
			/* translators: 1: site name, 2: highest alert severity of the site. */
			__( '%1$s: %2$s', 'multisite-radar' ),
			site[ 1 ],
			labels[ level( site ) ]
		);
	const rest = Math.max( 0, total - sites.length );

	return (
		<div className="msradar-sitemap">
			{ listUrl && (
				<p className="msradar-sitemap__list-link">
					<a href={ listUrl }>
						{ __( 'See the list of sites', 'multisite-radar' ) }
					</a>
				</p>
			) }
			<ul
				className="msradar-sitemap__grid"
				aria-label={ __( 'Sites by highest alert', 'multisite-radar' ) }
				style={ { '--msradar-cell': `${ cellSize( sites.length ) }px` } }
			>
				{ sites.map( ( site ) => (
					<li key={ site[ 0 ] }>
						<button
							type="button"
							className={ `msradar-sitemap__cell msradar-sitemap__cell--${ level(
								site
							) }` }
							aria-label={ name( site ) }
							title={ name( site ) }
							onClick={ () => onOpen( site[ 0 ] ) }
							onFocus={ () => setActive( site ) }
							onMouseEnter={ () => setActive( site ) }
						/>
					</li>
				) ) }
			</ul>
			<p className="msradar-sitemap__caption" aria-hidden="true">
				{ active ? name( active ) : ' ' }
			</p>
			{ rest > 0 && (
				<p className="msradar-sitemap__more">
					{ sprintf(
						/* translators: %s: number of sites not drawn on the map. */
						_n( '+ %s site', '+ %s sites', rest, 'multisite-radar' ),
						formatNumber( rest )
					) }
				</p>
			) }
			<ul className="msradar-sitemap__legend">
				{ [ 'error', 'warning', 'info', 'none' ].map( ( key ) => (
					<li key={ key }>
						<span
							className={ `msradar-sitemap__swatch msradar-sitemap__cell--${ key }` }
							aria-hidden="true"
						/>
						{ labels[ key ] }
					</li>
				) ) }
			</ul>
		</div>
	);
}
```

- [ ] **Step 7: Styles**

`src/admin/style.scss` : dans le bloc de variables de `.msradar-app` (tâche 4), remplacer `--msradar-warning: #dba617;` par `--msradar-warning: #996800;` (ton des tracés, contraste 4,8:1 sur blanc, comme `$msradar-tones`). Puis, à la fin du fichier :

```scss
// Mini-courbe (src/components/sparkline.jsx).
.msradar-sparkline {
	display: block;
	width: 100%;
	max-width: 160px;
	height: 32px;

	polyline {
		fill: none;
		stroke: var(--wp-admin-theme-color, #3858e9);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	&--error polyline {
		stroke: var(--msradar-error);
	}

	&--warning polyline {
		stroke: var(--msradar-warning);
	}

	&--info polyline {
		stroke: var(--msradar-info);
	}
}

// Anneau (src/components/donut.jsx).
.msradar-donut {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 16px;
	margin: 0;

	&__ring {
		position: relative;
		flex: none;
		width: 140px;
		height: 140px;

		svg {
			width: 100%;
			height: 100%;
		}
	}

	&__track,
	&__segment {
		fill: none;
		stroke-width: 6;
	}

	&__track {
		stroke: var(--msradar-track);
	}

	&__segment--error {
		stroke: var(--msradar-error);
	}

	&__segment--warning {
		stroke: var(--msradar-warning);
	}

	&__segment--info {
		stroke: var(--msradar-info);
	}

	&__segment--none {
		stroke: var(--msradar-none);
	}

	&__center {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		margin: 0;
		text-align: center;

		strong {
			font-size: 22px;
			line-height: 1.2;
		}

		span {
			color: var(--msradar-muted);
			font-size: 12px;
		}
	}

	&__legend {
		margin: 0;
		padding: 0;
		list-style: none;

		li {
			display: flex;
			align-items: center;
			gap: 6px;
			margin: 0 0 4px;
		}
	}

	&__swatch {
		width: 10px;
		height: 10px;
		border-radius: 2px;
	}

	&__swatch--error {
		background: var(--msradar-error);
	}

	&__swatch--warning {
		background: var(--msradar-warning);
	}

	&__swatch--info {
		background: var(--msradar-info);
	}

	&__swatch--none {
		background: var(--msradar-none);
	}
}

// Barres horizontales (src/components/bar-list.jsx).
.msradar-barlist {
	margin: 0;
	padding: 0;
	list-style: none;

	&__item {
		display: grid;
		grid-template-columns: 24px minmax(0, 1fr) minmax(60px, 30%) auto;
		align-items: center;
		gap: 8px;
		margin: 0 0 8px;
	}

	&__label {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	&__bar {
		height: 8px;
		overflow: hidden;
		border-radius: 4px;
		background: var(--msradar-track);
	}

	&__fill {
		display: block;
		height: 100%;
		background: var(--wp-admin-theme-color, #3858e9);
	}

	&__value {
		color: var(--msradar-muted);
		font-size: 12px;
		white-space: nowrap;
	}
}

// Carte du réseau (src/components/site-map.jsx). L'erreur porte aussi un point
// blanc : la couleur n'est pas le seul signe (WCAG 1.4.1).
.msradar-sitemap {
	&__grid {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		margin: 8px 0;
		padding: 0;
		list-style: none;

		li {
			margin: 0;
		}
	}

	&__cell {
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		width: var(--msradar-cell, 20px);
		height: var(--msradar-cell, 20px);
		padding: 0;
		border: 1px solid var(--msradar-surface);
		border-radius: 2px;
		background: var(--msradar-none);
		cursor: pointer;

		&:hover,
		&:focus-visible {
			outline: 2px solid var(--wp-admin-theme-color, #3858e9);
			outline-offset: 1px;
		}

		&--info {
			background: var(--msradar-info);
		}

		&--warning {
			background: var(--msradar-warning);
		}

		&--error {
			background: var(--msradar-error);

			&::after {
				content: "";
				width: 30%;
				height: 30%;
				border-radius: 50%;
				background: var(--msradar-surface);
			}
		}
	}

	&__caption {
		min-height: 1.5em;
		margin: 0;
		color: var(--msradar-muted);
	}

	&__more {
		margin: 4px 0 0;
		font-weight: 600;
	}

	&__legend {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin: 8px 0 0;
		padding: 0;
		font-size: 12px;
		list-style: none;

		li {
			display: flex;
			align-items: center;
			gap: 4px;
		}
	}

	&__swatch {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 12px;
		height: 12px;
		border-radius: 2px;
	}
}
```

- [ ] **Step 8: Run the tests to verify they pass**

Run: `npx wp-scripts test-unit-js src/components`
Expected: PASS (dont `palette.test.js` : chaque `var(--msradar-…)` est définie).

- [ ] **Step 9: Lint**

Run: `npx eslint src/components && npm run lint:css`
Expected: aucune erreur.

- [ ] **Step 10: Commit**

```bash
git add src/components src/admin/style.scss
git commit -m "feat: add sparkline, donut, bar list and network map components in plain SVG and CSS"
```

---

### Task 7: `AttentionCard` et fil d'attention de l'écran Alertes

Spec § 3 (`AttentionCard`), § 6, § 9.1 (« AttentionCard et le filtre des Alertes »), écart E1.

**Files:**
- Create : `src/components/attention-card.jsx`
- Modify : `src/views/alerts/index.jsx`
- Modify : `src/admin/style.scss` (fin du fichier)
- Test : `src/components/test/attention-card.test.jsx` (nouveau), `src/views/alerts/test/alerts-view.test.jsx`

**Interfaces:**
- Consumes : `by_rule[]` de `GET /alerts/summary` : `{ rule, label, description, severity, enabled, count }` (tâche 2) ; `SeverityBadge` ; `formatNumber` ; `pageUrl( view, args )`.
- Produces :
  - `attentionRules( rules = [], limit = Infinity ): Array` : règles activées avec au moins un site, de la plus grave à la moins grave, puis par nombre de sites décroissant, puis par identifiant (même ordre que `AlertsQuery::attention()` de la tâche 12) ; ne modifie pas le tableau reçu.
  - `<AttentionCard rule={ Object } selected={ bool } onSelect={ ?Function } href={ string } extra={ ?Element } />` : avec `onSelect`, l'action « See the sites » est un bouton bascule (`aria-pressed`) ; sinon un lien vers `href`. Racine `div.msradar-attention.msradar-attention--<severity>` (+ `is-selected`), titre `h3` « <règle> · <nombre> ».
  - Écran Alertes : `ul[aria-label="Alert rules with sites"]` de cartes ; une pastille `Button` « <règle> » nommée « Remove the filter: <règle> » par règle filtrée ; carte `updates_pending` : lien « Open Plugins » vers `pageUrl( 'plugins', { has_update: '1' } )`.

- [ ] **Step 1: Write the failing tests**

`src/components/test/attention-card.test.jsx` :

```jsx
import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { formatNumber } from '../../utils/format';
import AttentionCard, { attentionRules } from '../attention-card';

const NO_USERS = {
	rule: 'no_users',
	label: 'Site without users',
	description: 'No user account is attached to the site.',
	severity: 'error',
	enabled: true,
	count: 1200,
};

test( 'attentionRules keeps enabled rules with sites, the most severe first, then the most sites', () => {
	const rules = [
		{ rule: 'b', severity: 'warning', enabled: true, count: 2 },
		{ rule: 'a', severity: 'warning', enabled: true, count: 2 },
		{ rule: 'c', severity: 'error', enabled: true, count: 1 },
		{ rule: 'd', severity: 'info', enabled: true, count: 9 },
		{ rule: 'e', severity: 'error', enabled: false, count: 5 },
		{ rule: 'f', severity: 'error', enabled: true, count: 0 },
		{ rule: 'g', severity: 'warning', enabled: true, count: 7 },
	];

	expect( attentionRules( rules ).map( ( rule ) => rule.rule ) ).toEqual( [
		'c',
		'g',
		'a',
		'b',
		'd',
	] );
	expect( attentionRules( rules, 3 ).map( ( rule ) => rule.rule ) ).toEqual( [
		'c',
		'g',
		'a',
	] );
	expect( rules[ 0 ].rule ).toBe( 'b' );
	expect( attentionRules() ).toEqual( [] );
} );

test( 'a card writes its severity, its rule with the number of sites, and its sentence', () => {
	render(
		<AttentionCard
			rule={ NO_USERS }
			href="https://example.test/alerts&rule=no_users"
		/>
	);

	expect( screen.getByText( 'Error' ) ).toHaveClass( 'msradar-badge--error' );
	expect(
		screen.getByRole( 'heading', {
			name: `Site without users · ${ formatNumber( 1200 ) }`,
		} )
	).toBeInTheDocument();
	expect(
		screen.getByText( 'No user account is attached to the site.' )
	).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: 'See the sites' } )
	).toHaveAttribute( 'href', 'https://example.test/alerts&rule=no_users' );
} );

test( 'a selectable card is a toggle button and shows that it is selected', () => {
	const onSelect = vi.fn();
	const { container } = render(
		<AttentionCard rule={ NO_USERS } selected onSelect={ onSelect } />
	);

	const button = screen.getByRole( 'button', { name: 'See the sites' } );
	expect( button ).toHaveAttribute( 'aria-pressed', 'true' );
	expect( container.firstChild ).toHaveClass(
		'msradar-attention--error',
		'is-selected'
	);
	fireEvent.click( button );
	expect( onSelect ).toHaveBeenCalledTimes( 1 );
} );
```

`src/views/alerts/test/alerts-view.test.jsx` : ajouter `within` à l'import de `@testing-library/react`, puis à la fin du fichier :

```jsx
const PLUGINS_URL =
	'https://example.test/wp-admin/network/admin.php?page=multisite-radar-plugins';

const RULES = [
	{
		rule: 'high_media',
		label: 'Many media files',
		description: 'The site holds many media files.',
		severity: 'info',
		enabled: true,
		count: 2,
	},
	{
		rule: 'inactive',
		label: 'Inactive site',
		description: 'Nothing was published for months.',
		severity: 'warning',
		enabled: true,
		count: 4,
	},
	{
		rule: 'no_users',
		label: 'Site without users',
		description: 'No user account is attached to the site.',
		severity: 'error',
		enabled: true,
		count: 1,
	},
	{
		rule: 'updates_pending',
		label: 'Pending updates',
		description: 'A plugin or theme has an update available.',
		severity: 'warning',
		enabled: true,
		count: 6,
	},
	{
		rule: 'search_hidden',
		label: 'Hidden from search engines',
		description: 'Disabled rule.',
		severity: 'error',
		enabled: false,
		count: 3,
	},
	{
		rule: 'no_admin',
		label: 'Site without administrator',
		description: 'No site has it.',
		severity: 'error',
		enabled: true,
		count: 0,
	},
];

function cardsPreload() {
	const preload = alertsPreload();
	preload[ '/multisite-radar/v1/alerts/summary' ] = {
		body: { by_rule: RULES },
		headers: {},
	};
	return preload;
}

function renderAlerts( preload, query = '' ) {
	window.history.replaceState(
		null,
		'',
		`/wp-admin/network/admin.php?page=multisite-radar-alerts${ query }`
	);
	window.msradarAdmin = {
		view: 'alerts',
		canManage: true,
		pages: { plugins: PLUGINS_URL },
		preload,
	};
	const registry = createRegistry();
	registry.register( noticesStore );
	registry.register( createCoreStore( preload ) );
	return render(
		<RegistryProvider value={ registry }>
			<AlertsView />
		</RegistryProvider>
	);
}

async function settle() {
	await act( async () => {
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
	} );
}

function cardOf( title ) {
	return screen
		.getByRole( 'heading', { name: title } )
		.closest( '.msradar-attention' );
}

test( 'the attention cards show the rules with sites, the most severe first', async () => {
	renderAlerts( cardsPreload() );

	const grid = screen.getByRole( 'list', { name: 'Alert rules with sites' } );
	expect(
		within( grid )
			.getAllByRole( 'heading' )
			.map( ( heading ) => heading.textContent )
	).toEqual( [
		'Site without users · 1',
		'Pending updates · 6',
		'Inactive site · 4',
		'Many media files · 2',
	] );
	expect(
		within( grid ).getByText( 'No user account is attached to the site.' )
	).toBeInTheDocument();
	await settle();
} );

test( 'a card filters the table by its rule; a second click, or its pill, removes the filter', async () => {
	renderAlerts( cardsPreload() );
	const card = cardOf( 'Site without users · 1' );
	const button = within( card ).getByRole( 'button', {
		name: 'See the sites',
	} );

	fireEvent.click( button );
	expect( window.location.search ).toContain( 'rule=no_users' );
	expect( button ).toHaveAttribute( 'aria-pressed', 'true' );
	expect( card ).toHaveClass( 'is-selected' );
	expect(
		screen.getByRole( 'button', {
			name: 'Remove the filter: Site without users',
		} )
	).toHaveTextContent( 'Site without users' );

	fireEvent.click( button );
	expect( window.location.search ).not.toContain( 'rule=' );
	expect(
		screen.queryByRole( 'button', { name: /^Remove the filter/ } )
	).toBeNull();

	fireEvent.click( button );
	fireEvent.click(
		screen.getByRole( 'button', {
			name: 'Remove the filter: Site without users',
		} )
	);
	expect( window.location.search ).not.toContain( 'rule=' );
	expect( button ).not.toHaveAttribute( 'aria-pressed', 'true' );
	await settle();
} );

test( 'a rule filter from the address highlights its cards, one pill per rule, and removing one keeps the other', async () => {
	renderAlerts( cardsPreload(), '&rule=inactive,no_users' );

	expect(
		screen
			.getAllByRole( 'button', { name: 'See the sites' } )
			.filter(
				( button ) => button.getAttribute( 'aria-pressed' ) === 'true'
			)
	).toHaveLength( 2 );
	expect(
		screen.getByRole( 'button', { name: 'Remove the filter: Inactive site' } )
	).toBeInTheDocument();

	fireEvent.click(
		screen.getByRole( 'button', {
			name: 'Remove the filter: Site without users',
		} )
	);

	expect( window.location.search ).toContain( 'rule=inactive' );
	expect( window.location.search ).not.toContain( 'no_users' );
	expect( cardOf( 'Inactive site · 4' ) ).toHaveClass( 'is-selected' );
	await settle();
} );

test( 'the pending updates card also opens the plugins that have an update', async () => {
	renderAlerts( cardsPreload() );

	expect(
		within( cardOf( 'Pending updates · 6' ) ).getByRole( 'link', {
			name: 'Open Plugins',
		} )
	).toHaveAttribute( 'href', `${ PLUGINS_URL }&has_update=1` );
	expect(
		screen.getAllByRole( 'link', { name: 'Open Plugins' } )
	).toHaveLength( 1 );
	await settle();
} );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx wp-scripts test-unit-js src/components/test/attention-card.test.jsx src/views/alerts`
Expected: FAIL — `../attention-card` introuvable ; pas de liste « Alert rules with sites ».

- [ ] **Step 3: Write the card**

`src/components/attention-card.jsx` :

```jsx
import { Button } from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';
import { __, sprintf } from '@wordpress/i18n';
import { formatNumber } from '../utils/format';
import { SeverityBadge } from './badges';

const RANK = { error: 3, warning: 2, info: 1 };

function byId( a, b ) {
	if ( a.rule === b.rule ) {
		return 0;
	}
	return a.rule < b.rule ? -1 : 1;
}

/**
 * Règles du fil d'attention (spec 2.1 § 6) : activées, avec au moins un site, de la plus grave à la moins grave, puis
 * du plus grand nombre de sites au plus petit, puis par identifiant. Même ordre que AlertsQuery::attention() (PHP).
 *
 * @param {Array}  rules by_rule de GET /alerts/summary.
 * @param {number} limit Nombre de règles au plus.
 * @return {Array} Nouveau tableau.
 */
export function attentionRules( rules = [], limit = Infinity ) {
	return rules
		.filter( ( rule ) => rule.enabled !== false && rule.count > 0 )
		.sort(
			( a, b ) =>
				( RANK[ b.severity ] || 0 ) - ( RANK[ a.severity ] || 0 ) ||
				b.count - a.count ||
				byId( a, b )
		)
		.slice( 0, limit );
}

/**
 * Carte du fil d'attention (spec 2.1 § 3) : bord de la couleur de la gravité, gravité écrite, « <règle> · <nombre> »,
 * la phrase de la règle (écart E1 du plan 2.1) et l'action « See the sites ».
 *
 * @param {Object}    props
 * @param {Object}    props.rule     Entrée de by_rule.
 * @param {boolean}   props.selected La règle filtre le tableau.
 * @param {?Function} props.onSelect Bascule le filtre (écran Alertes) ; sans elle, l'action est un lien.
 * @param {string}    props.href     Adresse de l'action quand elle est un lien.
 * @param {?Element}  props.extra    Action supplémentaire.
 */
export default function AttentionCard( {
	rule,
	selected = false,
	onSelect = null,
	href = '',
	extra = null,
} ) {
	const titleId = useInstanceId( AttentionCard, 'msradar-attention-title' );
	const action = __( 'See the sites', 'multisite-radar' );
	return (
		<div
			className={ `msradar-attention msradar-attention--${ rule.severity }${
				selected ? ' is-selected' : ''
			}` }
		>
			<SeverityBadge level={ rule.severity } />
			<h3 id={ titleId } className="msradar-attention__title">
				{ sprintf(
					/* translators: 1: alert rule, 2: number of sites concerned. */
					__( '%1$s · %2$s', 'multisite-radar' ),
					rule.label,
					formatNumber( rule.count )
				) }
			</h3>
			{ rule.description && (
				<p className="msradar-attention__text">{ rule.description }</p>
			) }
			<div className="msradar-attention__actions">
				{ onSelect ? (
					<Button
						variant="secondary"
						size="compact"
						aria-pressed={ selected }
						aria-describedby={ titleId }
						onClick={ onSelect }
					>
						{ action }
					</Button>
				) : (
					<a href={ href } aria-describedby={ titleId }>
						{ action }
					</a>
				) }
				{ extra }
			</div>
		</div>
	);
}
```

- [ ] **Step 4: Wire the Alerts screen**

`src/views/alerts/index.jsx` — imports :

```jsx
import { Button } from '@wordpress/components';
import { useCallback, useMemo, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { closeSmall, info, wordpress } from '@wordpress/icons';
import { pageUrl } from '../../admin/config';
import AttentionCard, {
	attentionRules,
} from '../../components/attention-card';
```

(les autres imports restent.) Après la fonction `actions()` :

```jsx
/**
 * Règle des mises à jour en attente (Alerts\Rules\UpdatesPendingRule) : sa carte ouvre aussi Extensions.
 */
const UPDATES_RULE = 'updates_pending';
```

Dans `AlertsView()`, après `const sites = useMemo( … );` :

```jsx
	const cards = useMemo( () => attentionRules( rules || [] ), [ rules ] );
	const ruleLabel = ( id ) =>
		( rules || [] ).find( ( rule ) => rule.rule === id )?.label || id;
	// Une carte remplace le filtre par sa règle ; sur une règle déjà filtrée, elle la retire (comme sa pastille).
	const toggleRule = useCallback(
		( id ) =>
			setState( ( current ) => ( {
				...current,
				page: 1,
				rule: current.rule.includes( id )
					? current.rule.filter( ( value ) => value !== id )
					: [ id ],
			} ) ),
		[ setState ]
	);
	const pluginsWithUpdate = pageUrl( 'plugins', { has_update: '1' } );
```

Dans le rendu, juste après `<div className="msradar-alerts">` :

```jsx
			{ cards.length > 0 && (
				<ul
					className="msradar-attention-grid"
					aria-label={ __( 'Alert rules with sites', 'multisite-radar' ) }
				>
					{ cards.map( ( rule ) => (
						<li key={ rule.rule }>
							<AttentionCard
								rule={ rule }
								selected={ state.rule.includes( rule.rule ) }
								onSelect={ () => toggleRule( rule.rule ) }
								extra={
									rule.rule === UPDATES_RULE &&
									pluginsWithUpdate ? (
										<a href={ pluginsWithUpdate }>
											{ __(
												'Open Plugins',
												'multisite-radar'
											) }
										</a>
									) : null
								}
							/>
						</li>
					) ) }
				</ul>
			) }
			{ state.rule.length > 0 && (
				<p className="msradar-filter-pills">
					{ state.rule.map( ( id ) => (
						<Button
							key={ id }
							variant="secondary"
							size="compact"
							icon={ closeSmall }
							iconPosition="right"
							label={ sprintf(
								/* translators: %s: alert rule. */
								__( 'Remove the filter: %s', 'multisite-radar' ),
								ruleLabel( id )
							) }
							showTooltip={ false }
							onClick={ () => toggleRule( id ) }
						>
							{ ruleLabel( id ) }
						</Button>
					) ) }
				</p>
			) }
```

`src/admin/style.scss`, à la fin :

```scss
// Fil d'attention (src/components/attention-card.jsx), écran Alertes et Vue
// d'ensemble.
.msradar-attention-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
	gap: 12px;
	margin: 0 0 16px;
	padding: 0;
	list-style: none;

	> li {
		margin: 0;
	}
}

.msradar-attention {
	display: flex;
	flex-direction: column;
	gap: 6px;
	box-sizing: border-box;
	height: 100%;
	padding: 12px 14px;
	border: 1px solid var(--msradar-border);
	border-inline-start-width: 4px;
	border-radius: 4px;
	background: var(--msradar-surface);

	&--error {
		border-inline-start-color: var(--msradar-error);
	}

	&--warning {
		border-inline-start-color: var(--msradar-warning);
	}

	&--info {
		border-inline-start-color: var(--msradar-info);
	}

	&.is-selected {
		box-shadow: 0 0 0 2px var(--wp-admin-theme-color, #3858e9);
	}

	.msradar-badge {
		align-self: flex-start;
	}

	&__title {
		margin: 0;
		font-size: 14px;
	}

	&__text {
		flex: 1;
		margin: 0;
		color: var(--msradar-muted);
	}

	&__actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
}

.msradar-filter-pills {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin: 0 0 12px;
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx wp-scripts test-unit-js src/components src/views/alerts`
Expected: PASS (les tests existants de l'écran Alertes inclus).

- [ ] **Step 6: Lint**

Run: `npx eslint src/components/attention-card.jsx src/views/alerts && npm run lint:css`
Expected: aucune erreur.

- [ ] **Step 7: Commit**

```bash
git add src/components/attention-card.jsx src/components/test/attention-card.test.jsx src/views/alerts src/admin/style.scss
git commit -m "feat: open the Alerts screen on attention cards that filter the table"
```

---

### Task 8: Vue d'ensemble en cockpit

Spec § 5.1 (disposition, phrases des encadrés vides), § 5.2 (carte), écarts E2, E8, E9. Les rangées passent sur une colonne sous 782 px.

**Files:**
- Modify : `src/views/overview/index.jsx` (réécrit en entier)
- Modify : `src/views/overview/tiles.jsx` (réécrit en entier ; `ToReview` disparaît)
- Create : `src/views/overview/panels.jsx`
- Modify : `src/views/overview/history.jsx` (retirer `AlertsTrend`)
- Modify : `src/components/events-list.jsx` (pastille de type en version compacte)
- Modify : `src/admin/style.scss` (blocs des tuiles et de la Vue d'ensemble)
- Test : `src/views/overview/test/overview.test.jsx` (réécrit en entier), `src/components/test/events-list.test.jsx`

**Interfaces:**
- Consumes : `GET /overview/map` et le préchargement de `/plugins?order=desc&orderby=sites_count&page=1&per_page=5` (tâche 3) ; `Sparkline`, `Donut`, `BarList`, `SiteMap` (tâche 6) ; `AttentionCard`, `attentionRules` (tâche 7) ; `Thumb` (tâche 4) ; `inventory.total_sites`, `by_rule[].description` (tâche 2).
- Produces :
  - `Tiles( { summary, inventory = null, trend = null } )` : cinq tuiles `li.msradar-tile.msradar-tile--{sites,error,warning,updates,unused}`, chacune un lien avec une icône `svg.msradar-tile__icon`.
  - `src/views/overview/panels.jsx` : `TOP_PLUGINS_ARGS = { order: 'desc', orderby: 'sites_count', page: 1, per_page: 5 }`, `NeedsAttention( { rules } )`, `NetworkMap()`, `NetworkHealth( { summary } )`, `TopPlugins()`.
  - `eventBadges(): Object<type, [ label, tone ]>` exporté par `src/components/events-list.jsx`.

- [ ] **Step 1: Write the failing tests**

`src/views/overview/test/overview.test.jsx`, contenu complet :

```jsx
import { beforeEach, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRegistry, RegistryProvider } from '@wordpress/data';
import { store as noticesStore } from '@wordpress/notices';
import apiFetch from '@wordpress/api-fetch';
import { createCoreStore } from '../../../store';
import OverviewView from '..';

vi.mock( '@wordpress/api-fetch', () => ( {
	default: vi.fn( () => new Promise( () => {} ) ),
} ) );
vi.mock( '@wordpress/a11y', () => ( { speak: vi.fn() } ) );

const BASE = 'https://example.test/wp-admin/network/admin.php?page=';
const SITES_URL = `${ BASE }multisite-radar-sites`;
const PLUGINS_URL = `${ BASE }multisite-radar-plugins`;
const THEMES_URL = `${ BASE }multisite-radar-themes`;
const ALERTS_URL = `${ BASE }multisite-radar-alerts`;
const REPORTS_URL = `${ BASE }multisite-radar-reports`;

const MAP_PATH = '/multisite-radar/v1/overview/map';
const TOP_PATH =
	'/multisite-radar/v1/plugins?order=desc&orderby=sites_count&page=1&per_page=5';
const TRENDS_PATH = '/multisite-radar/v1/reports/trends?days=30';
const INVENTORY_PATH = '/multisite-radar/v1/inventory/summary';

function rule( id, label, severity, count, enabled = true ) {
	return {
		rule: id,
		label,
		description: `${ label }: why it matters.`,
		severity,
		enabled,
		count,
	};
}

function summary( overrides = {} ) {
	return {
		total_sites: 12,
		scanned_sites: 10,
		pending_sites: 2,
		sites_with_alerts: 4,
		by_severity: { error: 1, warning: 2, info: 1 },
		by_rule: [
			rule( 'high_media', 'Many media files', 'info', 1 ),
			rule( 'inactive', 'Inactive site', 'warning', 3 ),
			rule( 'no_users', 'Site without users', 'error', 1 ),
			rule( 'updates_pending', 'Pending updates', 'warning', 2 ),
			rule( 'disabled', 'Disabled rule', 'error', 5, false ),
		],
		...overrides,
	};
}

function inventory( overrides = {} ) {
	return {
		pending_sites: 2,
		total_sites: 12,
		networks: 1,
		plugins: { installed: 9, network: 2, unused: 3, missing: 0, updates: 0 },
		themes: { installed: 4, unused: 2, missing: 0, updates: 1 },
		...overrides,
	};
}

function plugin( id, name, sitesCount, iconUrl = null ) {
	return {
		id,
		file: `${ id }.php`,
		name,
		version: '1.0',
		installed: true,
		network_active: false,
		sites_count: sitesCount,
		status: sitesCount > 0 ? 'local' : 'unused',
		update_version: null,
		icon_url: iconUrl,
		banner_url: null,
	};
}

function renderView( {
	canManage = true,
	data = summary(),
	stock = inventory(),
	preload: extra = {},
	without = [],
} = {} ) {
	const preload = {
		'/multisite-radar/v1/preferences': { body: {}, headers: {} },
		'/multisite-radar/v1/alerts/summary': { body: data, headers: {} },
		[ INVENTORY_PATH ]: { body: stock, headers: {} },
		'/multisite-radar/v1/scan/status': {
			body: {
				total: 12,
				remaining: 2,
				pending: 2,
				locked: false,
				last_full_scan_gmt: null,
				next_run_gmt: null,
			},
			headers: {},
		},
		'/multisite-radar/v1/events?page=1&per_page=5': {
			body: [],
			headers: { 'X-WP-Total': '0', 'X-WP-TotalPages': '0' },
		},
		[ TRENDS_PATH ]: {
			body: { days: 30, since: '2026-08-18', site: null, points: [] },
			headers: {},
		},
		[ MAP_PATH ]: {
			body: {
				sites: [
					[ 2, 'Blog RH', 3 ],
					[ 3, 'Site vide', 0 ],
				],
				total: 2,
			},
			headers: {},
		},
		[ TOP_PATH ]: {
			body: [
				plugin(
					'akismet/akismet',
					'Akismet',
					7,
					'https://ps.w.org/akismet/assets/icon.svg'
				),
				plugin( 'hello', 'Hello Dolly', 0 ),
			],
			headers: { 'X-WP-Total': '2', 'X-WP-TotalPages': '1' },
		},
		...extra,
	};
	without.forEach( ( path ) => delete preload[ path ] );
	window.msradarAdmin = {
		view: 'overview',
		canManage,
		pages: {
			sites: SITES_URL,
			plugins: PLUGINS_URL,
			themes: THEMES_URL,
			alerts: ALERTS_URL,
			reports: REPORTS_URL,
		},
		preload,
	};
	const registry = createRegistry();
	registry.register( noticesStore );
	registry.register( createCoreStore( preload ) );
	return render(
		<RegistryProvider value={ registry }>
			<OverviewView />
		</RegistryProvider>
	);
}

async function settle() {
	await act( () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) ) );
}

beforeEach( () => {
	apiFetch.mockClear();
} );

test( 'five tiles with an icon lead to the filtered screens, from preloaded data only', async () => {
	renderView();

	expect(
		screen.getByRole( 'link', { name: /^10\s*Sites analysed/ } )
	).toHaveAttribute( 'href', SITES_URL );
	expect( screen.getByText( '2 awaiting analysis' ) ).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: /Sites with errors/ } )
	).toHaveAttribute( 'href', `${ SITES_URL }&alert_level=error` );
	expect(
		screen.getByRole( 'link', { name: /Sites with warnings/ } )
	).toHaveAttribute( 'href', `${ SITES_URL }&alert_level=warning` );
	const updates = screen.getByRole( 'link', {
		name: /1\s*Updates available/,
	} );
	expect( updates ).toHaveAttribute( 'href', `${ THEMES_URL }&has_update=1` );
	expect(
		within( updates ).getByText( 'Plugins: 0 · Themes: 1' )
	).toBeInTheDocument();
	const unused = screen.getByRole( 'link', {
		name: /5\s*Unused plugins and themes/,
	} );
	expect( unused ).toHaveAttribute( 'href', `${ PLUGINS_URL }&status=unused` );
	expect(
		within( unused ).getByText( 'Plugins: 3 · Themes: 2' )
	).toBeInTheDocument();
	expect(
		document.querySelectorAll( '.msradar-tile .msradar-tile__icon' )
	).toHaveLength( 5 );
	await settle();
	expect( apiFetch ).not.toHaveBeenCalled();
} );

test( 'the warnings tile draws its 30-day curve once there is history', () => {
	renderView( {
		preload: {
			[ TRENDS_PATH ]: {
				body: {
					days: 30,
					since: '2026-08-18',
					site: null,
					points: [
						{ day: '2026-09-15', alerts_warning: 1 },
						{ day: '2026-09-16', alerts_warning: 2 },
					],
				},
				headers: {},
			},
		},
	} );

	const warnings = screen.getByRole( 'link', { name: /Sites with warnings/ } );
	expect(
		within( warnings ).getByRole( 'img', {
			name: 'From 1 to 2 over 30 days',
		} )
	).toBeInTheDocument();
} );

test( 'without history, the tiles keep their figure without a curve', () => {
	renderView();

	expect( screen.queryByRole( 'img', { name: /^From / } ) ).toBeNull();
	expect(
		screen.getByRole( 'link', { name: /2\s*Sites with warnings/ } )
	).toBeInTheDocument();
} );

test( 'unused items lead to the themes when no plugin is unused', () => {
	renderView( {
		stock: inventory( {
			plugins: {
				installed: 9,
				network: 2,
				unused: 0,
				missing: 0,
				updates: 1,
			},
		} ),
	} );

	expect(
		screen.getByRole( 'link', { name: /2\s*Unused plugins and themes/ } )
	).toHaveAttribute( 'href', `${ THEMES_URL }&status=unused` );
	expect(
		screen.getByRole( 'link', { name: /2\s*Updates available/ } )
	).toHaveAttribute( 'href', `${ PLUGINS_URL }&has_update=1` );
} );

test( 'needs attention now shows the three most severe rules and a link to all of them', () => {
	renderView();

	const box = screen
		.getByRole( 'heading', { name: 'Needs attention now' } )
		.closest( '.components-card' );
	expect(
		within( box )
			.getAllByRole( 'heading', { level: 3 } )
			.map( ( heading ) => heading.textContent )
	).toEqual( [
		'Site without users · 1',
		'Inactive site · 3',
		'Pending updates · 2',
	] );
	expect(
		within( box ).getAllByRole( 'link', { name: 'See the sites' } )[ 0 ]
	).toHaveAttribute( 'href', `${ ALERTS_URL }&rule=no_users` );
	expect(
		within( box ).getByRole( 'link', { name: 'See all (4)' } )
	).toHaveAttribute( 'href', ALERTS_URL );
} );

test( 'with no alert, the attention box says so in one sentence', () => {
	renderView( {
		data: summary( {
			sites_with_alerts: 0,
			by_severity: { error: 0, warning: 0, info: 0 },
			by_rule: [ rule( 'no_users', 'Site without users', 'error', 0 ) ],
		} ),
	} );

	expect(
		screen.getByText( 'Nothing needs attention: no site has an alert.' )
	).toBeInTheDocument();
	expect( screen.queryByRole( 'link', { name: /^See all/ } ) ).toBeNull();
} );

test( 'the network map draws one button per site and leads to the list', () => {
	renderView( {
		preload: {
			[ MAP_PATH ]: {
				body: {
					sites: [
						[ 2, 'Blog RH', 3 ],
						[ 3, 'Site vide', 0 ],
					],
					total: 5,
				},
				headers: {},
			},
		},
	} );

	const map = screen.getByRole( 'list', { name: 'Sites by highest alert' } );
	expect(
		within( map ).getByRole( 'button', { name: 'Blog RH: Error' } )
	).toBeInTheDocument();
	expect(
		within( map ).getByRole( 'button', { name: 'Site vide: No alert' } )
	).toBeInTheDocument();
	expect( screen.getByText( '+ 3 sites' ) ).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: 'See the list of sites' } )
	).toHaveAttribute( 'href', SITES_URL );
} );

test( 'an empty network says so instead of drawing an empty map', () => {
	renderView( {
		preload: {
			[ MAP_PATH ]: { body: { sites: [], total: 0 }, headers: {} },
		},
	} );

	expect( screen.getByText( 'No site to draw yet.' ) ).toBeInTheDocument();
	expect(
		screen.queryByRole( 'list', { name: 'Sites by highest alert' } )
	).toBeNull();
} );

test( 'network health shows the share of analysed sites without alert', () => {
	renderView();

	expect( screen.getByText( '60%' ) ).toBeInTheDocument();
	expect( screen.getByText( 'Error: 1' ) ).toBeInTheDocument();
	expect( screen.getByText( 'No alert: 6' ) ).toBeInTheDocument();
} );

test( 'the most used plugins are bars with their icon, unused plugins left out', () => {
	renderView();

	const list = screen.getByRole( 'list', { name: 'Most used plugins' } );
	expect(
		within( list ).getByRole( 'link', { name: 'Akismet' } )
	).toHaveAttribute( 'href', `${ PLUGINS_URL }&s=Akismet` );
	expect( within( list ).getByText( '7 sites' ) ).toBeInTheDocument();
	expect( list.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://ps.w.org/akismet/assets/icon.svg'
	);
	expect( within( list ).queryByText( 'Hello Dolly' ) ).toBeNull();
} );

test( 'a failed inventory read shows a Retry notice and keeps the rest of the overview', async () => {
	apiFetch.mockRejectedValueOnce( {
		code: 'x',
		message: 'Inventory failed',
	} );
	const { container } = renderView( { without: [ INVENTORY_PATH ] } );

	expect(
		await within( container ).findByText( 'Inventory failed' )
	).toBeInTheDocument();
	expect(
		within( container ).getAllByRole( 'button', { name: 'Retry' } ).length
	).toBeGreaterThanOrEqual( 1 );
	expect( screen.getByText( '2 awaiting analysis' ) ).toBeInTheDocument();
} );

test( 'the first launch explains the initial analysis', () => {
	const { container } = renderView( {
		data: summary( {
			scanned_sites: 0,
			pending_sites: 12,
			by_severity: { error: 0, warning: 0, info: 0 },
			by_rule: [],
		} ),
	} );

	expect(
		within( container ).getByText( /has not analysed your 12 sites yet/ )
	).toBeInTheDocument();
	expect(
		screen.getByRole( 'button', { name: 'Start the analysis' } )
	).toBeInTheDocument();
} );

test( 'starting an analysis is reserved to managers', () => {
	renderView( { canManage: false } );
	expect(
		screen.queryByRole( 'button', { name: 'Analyse all sites' } )
	).toBeNull();
} );

test( 'Analyse all sites starts a full analysis', () => {
	renderView();

	fireEvent.click(
		screen.getByRole( 'button', { name: 'Analyse all sites' } )
	);

	expect( apiFetch ).toHaveBeenCalledWith( {
		path: '/multisite-radar/v1/scan',
		method: 'POST',
		data: { scope: 'all' },
	} );
} );

test( 'during an analysis, the first-run button stays visible but disabled, and only the analysis line shows progress', async () => {
	renderView( {
		data: summary( {
			scanned_sites: 0,
			pending_sites: 12,
			by_severity: { error: 0, warning: 0, info: 0 },
			by_rule: [],
		} ),
	} );

	await act( async () => {
		fireEvent.click(
			screen.getByRole( 'button', { name: 'Start the analysis' } )
		);
	} );

	expect(
		screen.getByRole( 'button', { name: 'Start the analysis' } )
	).toBeDisabled();
	expect( screen.getAllByRole( 'progressbar' ) ).toHaveLength( 1 );
} );

test( 'the recent changes keep their link to the reports', () => {
	renderView();

	expect(
		screen.getByRole( 'heading', { name: 'Recent changes' } )
	).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: 'See all changes' } )
	).toHaveAttribute( 'href', REPORTS_URL );
	expect( screen.getByText( 'No change recorded yet.' ) ).toBeInTheDocument();
} );
```

`src/components/test/events-list.test.jsx`, à la fin :

```jsx
test( 'the compact list shows a badge for each kind of change', () => {
	setup(
		EVENTS,
		{ perPage: 5, compact: true },
		'/multisite-radar/v1/events?page=1&per_page=5'
	);

	expect( screen.getByText( 'Plugin activated' ) ).toHaveClass(
		'msradar-badge--success'
	);
	expect( screen.getByText( 'New alert' ) ).toHaveClass(
		'msradar-badge--warning'
	);
	expect(
		screen.getByText( 'Plugin Akismet network activated.' )
	).toBeInTheDocument();
} );

test( 'the full list keeps a plain change column', () => {
	setup();

	expect( screen.queryByText( 'Plugin activated' ) ).toBeNull();
} );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx wp-scripts test-unit-js src/views/overview src/components/test/events-list.test.jsx`
Expected: FAIL — « Sites analysed », « Needs attention now », carte, anneau et barres absents ; pas de pastille de type.

- [ ] **Step 3: Tiles**

`src/views/overview/tiles.jsx`, contenu complet :

```jsx
import { __, _n, sprintf } from '@wordpress/i18n';
import { archive, caution, error, globe, Icon, update } from '@wordpress/icons';
import { pageUrl } from '../../admin/config';
import Sparkline from '../../components/sparkline';
import { formatNumber } from '../../utils/format';

function pair( plugins, themes ) {
	return sprintf(
		/* translators: 1: number of plugins, 2: number of themes. */
		__( 'Plugins: %1$d · Themes: %2$d', 'multisite-radar' ),
		plugins,
		themes
	);
}

/**
 * Les cinq tuiles du cockpit (spec 2.1 § 5.1), chacune un lien vers l'écran filtré. La tuile des avertissements
 * porte la mini-courbe des 30 derniers jours (écart E2 du plan 2.1), absente tant qu'il n'y a pas d'historique.
 *
 * @param {Object}  props
 * @param {Object}  props.summary   GET /alerts/summary.
 * @param {?Object} props.inventory GET /inventory/summary, null pendant le chargement.
 * @param {?Object} props.trend     GET /reports/trends?days=30, null pendant le chargement.
 */
export function Tiles( { summary, inventory = null, trend = null } ) {
	const tiles = [
		{
			key: 'sites',
			icon: globe,
			label: __( 'Sites analysed', 'multisite-radar' ),
			value: summary.scanned_sites,
			detail:
				summary.pending_sites > 0
					? sprintf(
							/* translators: %d: number of sites not analysed yet. */
							_n(
								'%d awaiting analysis',
								'%d awaiting analysis',
								summary.pending_sites,
								'multisite-radar'
							),
							summary.pending_sites
						)
					: __( 'All analysed', 'multisite-radar' ),
			href: pageUrl( 'sites' ),
		},
		{
			key: 'error',
			icon: error,
			label: __( 'Sites with errors', 'multisite-radar' ),
			value: summary.by_severity.error,
			href: pageUrl( 'sites', { alert_level: 'error' } ),
		},
		{
			key: 'warning',
			icon: caution,
			label: __( 'Sites with warnings', 'multisite-radar' ),
			value: summary.by_severity.warning,
			href: pageUrl( 'sites', { alert_level: 'warning' } ),
			chart: trend ? (
				<Sparkline
					values={ trend.points.map(
						( point ) => point.alerts_warning ?? null
					) }
					days={ trend.days }
					tone="warning"
				/>
			) : null,
		},
	];
	if ( inventory ) {
		const { plugins, themes } = inventory;
		tiles.push(
			{
				key: 'updates',
				icon: update,
				label: __( 'Updates available', 'multisite-radar' ),
				value: plugins.updates + themes.updates,
				detail: pair( plugins.updates, themes.updates ),
				href: pageUrl(
					plugins.updates === 0 && themes.updates > 0
						? 'themes'
						: 'plugins',
					{ has_update: '1' }
				),
			},
			{
				key: 'unused',
				icon: archive,
				label: __( 'Unused plugins and themes', 'multisite-radar' ),
				value: plugins.unused + themes.unused,
				detail: pair( plugins.unused, themes.unused ),
				href: pageUrl(
					plugins.unused === 0 && themes.unused > 0
						? 'themes'
						: 'plugins',
					{ status: 'unused' }
				),
			}
		);
	}
	return (
		<ul className="msradar-tiles">
			{ tiles.map( ( tile ) => (
				<li
					key={ tile.key }
					className={ `msradar-tile msradar-tile--${ tile.key }` }
				>
					<a className="msradar-tile__link" href={ tile.href }>
						<Icon icon={ tile.icon } className="msradar-tile__icon" />
						<span className="msradar-tile__value">
							{ formatNumber( tile.value ) }
						</span>
						<span className="msradar-tile__label">
							{ tile.label }
						</span>
						{ tile.detail && (
							<span className="msradar-tile__detail">
								{ tile.detail }
							</span>
						) }
						{ tile.chart }
					</a>
				</li>
			) ) }
		</ul>
	);
}
```

- [ ] **Step 4: Panels of the cockpit**

`src/views/overview/panels.jsx` :

```jsx
import { Card, CardBody, CardHeader } from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';
import { pageUrl } from '../../admin/config';
import AttentionCard, {
	attentionRules,
} from '../../components/attention-card';
import { severityLabels } from '../../components/badges';
import BarList from '../../components/bar-list';
import Donut from '../../components/donut';
import ErrorNotice from '../../components/error-notice';
import SiteMap from '../../components/site-map';
import Skeleton from '../../components/skeleton';
import Thumb from '../../components/thumb';
import { useResource } from '../../hooks/use-resource';
import { buildPath } from '../../store/paths';
import { formatNumber } from '../../utils/format';

/**
 * Les cinq extensions les plus utilisées (même chemin que Admin\Preload, vue overview).
 */
export const TOP_PLUGINS_ARGS = {
	order: 'desc',
	orderby: 'sites_count',
	page: 1,
	per_page: 5,
};

const ATTENTION_PREVIEW = 3;

/**
 * « À traiter maintenant » : les trois cartes les plus graves du fil d'attention et « Tout voir (N) » (écart E9).
 *
 * @param {Object} props
 * @param {Array}  props.rules by_rule de GET /alerts/summary.
 */
export function NeedsAttention( { rules } ) {
	const all = attentionRules( rules );
	const alerts = pageUrl( 'alerts' );
	return (
		<Card className="msradar-needs-attention">
			<CardHeader>
				<h2>{ __( 'Needs attention now', 'multisite-radar' ) }</h2>
				{ all.length > 0 && alerts && (
					<a href={ alerts }>
						{ sprintf(
							/* translators: %s: number of alert rules with sites. */
							__( 'See all (%s)', 'multisite-radar' ),
							formatNumber( all.length )
						) }
					</a>
				) }
			</CardHeader>
			<CardBody>
				{ all.length === 0 ? (
					<p>
						{ __(
							'Nothing needs attention: no site has an alert.',
							'multisite-radar'
						) }
					</p>
				) : (
					<ul className="msradar-attention-grid msradar-attention-grid--compact">
						{ all.slice( 0, ATTENTION_PREVIEW ).map( ( rule ) => (
							<li key={ rule.rule }>
								<AttentionCard
									rule={ rule }
									href={ pageUrl( 'alerts', {
										rule: rule.rule,
									} ) }
								/>
							</li>
						) ) }
					</ul>
				) }
			</CardBody>
		</Card>
	);
}

/**
 * Carte du réseau (GET /overview/map) : une case par site ; un clic ouvre sa fiche dans l'écran Sites.
 */
export function NetworkMap() {
	const map = useResource( buildPath( '/overview/map' ) );
	return (
		<Card className="msradar-network-map">
			<CardHeader>
				<h2>{ __( 'Network map', 'multisite-radar' ) }</h2>
			</CardHeader>
			<CardBody>
				<ErrorNotice error={ map.error } onRetry={ map.retry } />
				{ ! map.data && ! map.error && (
					<Skeleton
						lines={ 3 }
						label={ __(
							'Loading the network map…',
							'multisite-radar'
						) }
					/>
				) }
				{ map.data && map.data.sites.length === 0 && (
					<p>{ __( 'No site to draw yet.', 'multisite-radar' ) }</p>
				) }
				{ map.data && map.data.sites.length > 0 && (
					<SiteMap
						sites={ map.data.sites }
						total={ map.data.total }
						listUrl={ pageUrl( 'sites' ) }
						onOpen={ ( id ) =>
							window.location.assign(
								pageUrl( 'sites', { site: id } )
							)
						}
					/>
				) }
			</CardBody>
		</Card>
	);
}

/**
 * Santé du réseau : sites analysés par gravité la plus haute, et la part des sites sans alerte au centre.
 *
 * @param {Object} props
 * @param {Object} props.summary GET /alerts/summary.
 */
export function NetworkHealth( { summary } ) {
	const labels = severityLabels();
	const scanned = summary.scanned_sites;
	const clean = Math.max( 0, scanned - summary.sites_with_alerts );
	const share = scanned > 0 ? Math.round( ( clean / scanned ) * 100 ) : null;
	return (
		<Card className="msradar-network-health">
			<CardHeader>
				<h2>{ __( 'Network health', 'multisite-radar' ) }</h2>
			</CardHeader>
			<CardBody>
				<Donut
					label={ __(
						'Analysed sites by highest alert',
						'multisite-radar'
					) }
					center={
						share === null
							? '—'
							: sprintf(
									/* translators: %s: a percentage. */
									__( '%s%%', 'multisite-radar' ),
									formatNumber( share )
								)
					}
					centerLabel={ __( 'without alert', 'multisite-radar' ) }
					segments={ [
						{
							key: 'error',
							label: labels.error,
							value: summary.by_severity.error,
							tone: 'error',
						},
						{
							key: 'warning',
							label: labels.warning,
							value: summary.by_severity.warning,
							tone: 'warning',
						},
						{
							key: 'info',
							label: labels.info,
							value: summary.by_severity.info,
							tone: 'info',
						},
						{
							key: 'none',
							label: labels.none,
							value: clean,
							tone: 'none',
						},
					] }
				/>
			</CardBody>
		</Card>
	);
}

/**
 * Les cinq extensions les plus utilisées, en barres avec leur icône ; une extension inutilisée n'y figure pas.
 */
export function TopPlugins() {
	const plugins = useResource( buildPath( '/plugins', TOP_PLUGINS_ARGS ) );
	const used = ( plugins.data || [] ).filter(
		( item ) => item.sites_count > 0
	);
	return (
		<Card className="msradar-top-plugins">
			<CardHeader>
				<h2>{ __( 'Most used plugins', 'multisite-radar' ) }</h2>
			</CardHeader>
			<CardBody>
				<ErrorNotice error={ plugins.error } onRetry={ plugins.retry } />
				{ ! plugins.data && ! plugins.error && (
					<Skeleton
						lines={ 5 }
						label={ __( 'Loading plugins…', 'multisite-radar' ) }
					/>
				) }
				{ plugins.data && used.length === 0 && (
					<p>
						{ __(
							'No analysed site uses a plugin yet.',
							'multisite-radar'
						) }
					</p>
				) }
				{ used.length > 0 && (
					<BarList
						label={ __( 'Most used plugins', 'multisite-radar' ) }
						items={ used.map( ( item ) => ( {
							key: item.id,
							label: item.name,
							value: item.sites_count,
							valueText: sprintf(
								/* translators: %s: number of sites. */
								_n(
									'%s site',
									'%s sites',
									item.sites_count,
									'multisite-radar'
								),
								formatNumber( item.sites_count )
							),
							href: pageUrl( 'plugins', { s: item.name } ),
							thumb: (
								<Thumb
									src={ item.icon_url }
									name={ item.name }
									id={ item.id }
									size={ 24 }
								/>
							),
						} ) ) }
					/>
				) }
			</CardBody>
		</Card>
	);
}
```

`src/views/overview/history.jsx` : supprimer la fonction `AlertsTrend` et les imports devenus inutiles (`ErrorNotice`, `Skeleton`, `TrendChart`, `useResource`, `buildPath`) ; `RecentChanges` ne change pas.

- [ ] **Step 5: The cockpit**

`src/views/overview/index.jsx`, contenu complet (`FirstRun` inchangée, recopiée) :

```jsx
import { Button, Notice } from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';
import { getConfig } from '../../admin/config';
import ErrorNotice from '../../components/error-notice';
import Skeleton from '../../components/skeleton';
import { useResource } from '../../hooks/use-resource';
import { useScan } from '../../hooks/use-scan';
import { buildPath } from '../../store/paths';
import { RecentChanges } from './history';
import {
	NeedsAttention,
	NetworkHealth,
	NetworkMap,
	TopPlugins,
} from './panels';
import { ScanPanel } from './scan-panel';
import { Tiles } from './tiles';

function FirstRun( { total, scan, canManage } ) {
	return (
		<Notice
			status="info"
			isDismissible={ false }
			className="msradar-first-run"
		>
			<p>
				{ sprintf(
					/* translators: %d: number of sites in the network. */
					_n(
						'Multisite Radar has not analysed your %d site yet. The analysis runs in the background; you can also start it now.',
						'Multisite Radar has not analysed your %d sites yet. The analysis runs in the background; you can also start it now.',
						total,
						'multisite-radar'
					),
					total
				) }
			</p>
			{ canManage && (
				<Button
					variant="primary"
					isBusy={ scan.running }
					disabled={ scan.running }
					onClick={ () => scan.start( { scope: 'all' } ) }
				>
					{ __( 'Start the analysis', 'multisite-radar' ) }
				</Button>
			) }
		</Notice>
	);
}

/**
 * Vue d'ensemble en cockpit (spec 2.1 § 5.1) : cinq tuiles ; « À traiter maintenant » et la carte du réseau ;
 * santé du réseau, extensions les plus utilisées et derniers changements ; puis la ligne d'analyse.
 */
export default function OverviewView() {
	const { canManage } = getConfig();
	const summary = useResource( buildPath( '/alerts/summary' ) );
	const status = useResource( buildPath( '/scan/status' ) );
	const inventory = useResource( buildPath( '/inventory/summary' ) );
	const trends = useResource( buildPath( '/reports/trends', { days: 30 } ) );
	const scan = useScan();
	const data = summary.data;
	const firstRun =
		!! data && data.total_sites > 0 && data.scanned_sites === 0;

	return (
		<div className="msradar-overview">
			<ErrorNotice error={ summary.error } onRetry={ summary.retry } />
			<ErrorNotice error={ status.error } onRetry={ status.retry } />
			<ErrorNotice
				error={ inventory.error }
				onRetry={ inventory.retry }
			/>
			{ firstRun && (
				<FirstRun
					total={ data.total_sites }
					scan={ scan }
					canManage={ canManage }
				/>
			) }
			{ ! data && ! summary.error && (
				<Skeleton
					lines={ 2 }
					label={ __( 'Loading the overview…', 'multisite-radar' ) }
				/>
			) }
			{ data && (
				<Tiles
					summary={ data }
					inventory={ inventory.data }
					trend={ trends.data }
				/>
			) }
			<div className="msradar-overview__row msradar-overview__row--two">
				{ data && <NeedsAttention rules={ data.by_rule } /> }
				<NetworkMap />
			</div>
			<div className="msradar-overview__row msradar-overview__row--three">
				{ data && <NetworkHealth summary={ data } /> }
				<TopPlugins />
				<RecentChanges />
			</div>
			<ScanPanel
				status={ status.data }
				scan={ scan }
				canManage={ canManage }
			/>
		</div>
	);
}
```

- [ ] **Step 6: Badges of the recent changes**

`src/components/events-list.jsx` : ajouter après `eventTypes()` :

```jsx
/**
 * Pastille de chaque type de changement (version compacte : Vue d'ensemble, fiche d'un site) : libellé et ton.
 *
 * @return {Object<string, Array<string>>} Type => [ libellé, ton ].
 */
export function eventBadges() {
	return {
		site_created: [ __( 'Site created', 'multisite-radar' ), 'success' ],
		site_deleted: [ __( 'Site deleted', 'multisite-radar' ), 'error' ],
		plugin_activated: [
			__( 'Plugin activated', 'multisite-radar' ),
			'success',
		],
		plugin_deactivated: [
			__( 'Plugin deactivated', 'multisite-radar' ),
			'',
		],
		theme_switched: [ __( 'Theme switched', 'multisite-radar' ), 'info' ],
		alert_raised: [ __( 'New alert', 'multisite-radar' ), 'warning' ],
		alert_resolved: [ __( 'Alert resolved', 'multisite-radar' ), 'success' ],
	};
}

function EventBadge( { type } ) {
	const badge = eventBadges()[ type ];
	if ( ! badge ) {
		return null;
	}
	return (
		<span
			className={
				badge[ 1 ]
					? `msradar-badge msradar-badge--${ badge[ 1 ] }`
					: 'msradar-badge'
			}
		>
			{ badge[ 0 ] }
		</span>
	);
}
```

Dans le tableau, la cellule du changement devient :

```jsx
								<td>
									{ compact && (
										<>
											<EventBadge type={ event.type } />{ ' ' }
										</>
									) }
									<span>{ event.message }</span>
								</td>
```

- [ ] **Step 7: Styles of the cockpit**

`src/admin/style.scss` : remplacer les blocs `.msradar-tiles`, `.msradar-tile`, `.msradar-overview__columns` et `.msradar-to-review__list li` par :

```scss
.msradar-tiles {
	display: grid;
	grid-template-columns: repeat(5, minmax(0, 1fr));
	gap: 16px;
	margin: 0 0 16px;
	padding: 0;
	list-style: none;

	@media (max-width: 1280px) {
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
	}

	@media (max-width: 782px) {
		grid-template-columns: minmax(0, 1fr);
	}
}

.msradar-tile {
	margin: 0;
	border: 1px solid var(--msradar-border);
	border-left-width: 4px;
	border-radius: 2px;
	background: var(--msradar-surface);

	&--error {
		border-left-color: var(--msradar-error);
	}

	&--warning {
		border-left-color: var(--msradar-warning);
	}

	&--updates {
		border-left-color: var(--msradar-info);
	}

	&__link {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 2px 12px;
		box-sizing: border-box;
		height: 100%;
		padding: 16px;
		color: inherit;
		text-decoration: none;

		&:focus {
			box-shadow: 0 0 0 2px var(--wp-admin-theme-color, #3858e9);
			outline: none;
		}

		> :not(.msradar-tile__icon) {
			grid-column: 2;
		}
	}

	&__icon {
		grid-row: 1 / span 4;
		align-self: start;
		box-sizing: border-box;
		width: 36px;
		height: 36px;
		padding: 6px;
		border-radius: 50%;
		background: var(--msradar-track);
		fill: var(--msradar-muted);
	}

	&--error &__icon {
		background: var(--msradar-error-bg);
		fill: var(--msradar-error-text);
	}

	&--warning &__icon {
		background: var(--msradar-warning-bg);
		fill: var(--msradar-warning-text);
	}

	&--updates &__icon {
		background: var(--msradar-info-bg);
		fill: var(--msradar-info-text);
	}

	&__value {
		font-size: 28px;
		font-weight: 600;
		line-height: 1.2;
	}

	&__detail {
		color: var(--msradar-muted);
		font-size: 12px;
	}
}

// Rangées du cockpit : deux puis trois encadrés côte à côte, une colonne sous
// 782 px (point de rupture de l'administration WordPress).
.msradar-overview__row {
	display: grid;
	align-items: stretch;
	gap: 16px;
	margin: 0 0 16px;

	&--two {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	&--three {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	> .components-card {
		height: 100%;
	}

	@media (max-width: 782px) {
		&--two,
		&--three {
			grid-template-columns: minmax(0, 1fr);
		}
	}
}

.msradar-attention-grid--compact {
	grid-template-columns: minmax(0, 1fr);
	margin: 0;
}

// Ligne d'analyse : les trois faits côte à côte, en colonne sous 782 px.
.msradar-scan .msradar-facts {
	grid-template-columns: repeat(3, max-content minmax(0, 1fr));

	@media (max-width: 782px) {
		grid-template-columns: max-content minmax(0, 1fr);
	}
}
```

- [ ] **Step 8: Run the tests to verify they pass**

Run: `npx wp-scripts test-unit-js src`
Expected: PASS.

- [ ] **Step 9: Lint and build**

Run: `npx eslint src && npm run lint:css && npm run build`
Expected: aucune erreur ; `build/` régénéré (non versionné).

- [ ] **Step 10: Commit**

```bash
git add src/views/overview src/components/events-list.jsx src/components/test/events-list.test.jsx src/admin/style.scss
git commit -m "feat: turn the overview into a cockpit with tiles, attention cards, network map and charts"
```

---

### Task 9: `PanelHeader`, `KpiTiles`, `PanelSection` et panneau du site

Spec § 3 (`PanelHeader`, `KpiTiles`, `PanelSection`), § 7 (ordre commun, ligne « Site »), § 9.1 (« panneaux »), écarts E10 et E12.

**Files:**
- Create : `src/components/panel-header.jsx`, `src/components/kpi-tiles.jsx`, `src/components/panel-section.jsx`
- Modify : `src/components/side-panel.jsx` (réécrit en entier ci-dessous)
- Modify : `src/views/site-panel/index.jsx` (réécrit en entier), `src/views/site-panel/summary-tab.jsx` (réécrit en entier)
- Modify : `src/views/sites/index.jsx`, `src/views/alerts/index.jsx` (bouton « Analyse again » du panneau)
- Modify : `src/admin/style.scss` (bloc `.msradar-panel`, fin du fichier)
- Test : `src/components/test/panel.test.jsx` (nouveau), `src/views/site-panel/test/site-panel.test.jsx`, `src/views/sites/test/sites-view.test.jsx`

**Interfaces:**
- Consumes : `Thumb` (tâche 4) ; `icon_url` (tâche 1) ; `extensions.theme.screenshot_url` (tâche 2) ; `useScan().start( { scope: 'ids', ids } )`, `useScan().running`.
- Produces :
  - `<PanelHeader title titleRef={ ?Ref } banner={ ?string } thumb={ ?Element } subtitle={ ?string } badges={ ?Element } actions={ ?Element } />` : rend `h2#msradar-panel-title.msradar-panel__title` (focus du panneau) ; racine `div.msradar-panel-header` (+ `has-banner` quand une bannière s'affiche) ; une bannière qui échoue disparaît.
  - `<KpiTiles items={ [ { key, label, value } ] } />` : `ul.msradar-kpis > li.msradar-kpis__item` (valeur puis libellé).
  - `<PanelSection title className? >` : `section[aria-labelledby]` (rôle `region`) avec un `h3`.
  - `SidePanel` : nouvelles props `banner`, `thumb`, `subtitle`, `badges`, `headerActions` (les props existantes `title`, `focusKey`, `actions`, `onClose`, `children` ne changent pas ; `actions` reste la navigation, en haut à droite à côté de « Close »).
  - `SitePanel` : nouvelles props `onRescan = null` (`( id: number ) => void`) et `isScanning = false` ; `topAlert( alerts ): ?Object` exporté.
  - `StorageGauge( { files, database } )` exporté par `summary-tab.jsx`.

- [ ] **Step 1: Write the failing tests**

`src/components/test/panel.test.jsx` :

```jsx
import { expect, test } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import KpiTiles from '../kpi-tiles';
import PanelHeader from '../panel-header';
import PanelSection from '../panel-section';

test( 'PanelHeader shows the banner, the thumbnail, the title, the subtitle, the badges and the actions', () => {
	const { container } = render(
		<PanelHeader
			title="Akismet"
			banner="https://ps.w.org/akismet/assets/banner-772x250.png"
			thumb={ <span className="thumb">A</span> }
			subtitle="akismet/akismet.php · version 5.3"
			badges={ <span className="msradar-badge">Active</span> }
			actions={ <button type="button">Open</button> }
		/>
	);

	expect(
		screen.getByRole( 'heading', { level: 2, name: 'Akismet' } )
	).toHaveAttribute( 'id', 'msradar-panel-title' );
	expect(
		container.querySelector( '.msradar-panel-header__banner' )
	).toHaveAttribute( 'alt', '' );
	expect( container.firstChild ).toHaveClass( 'has-banner' );
	expect(
		screen.getByText( 'akismet/akismet.php · version 5.3' )
	).toBeInTheDocument();
	expect( screen.getByText( 'Active' ) ).toBeInTheDocument();
	expect( screen.getByRole( 'button', { name: 'Open' } ) ).toBeInTheDocument();
} );

test( 'a banner that fails to load disappears without leaving an empty frame', () => {
	const { container } = render(
		<PanelHeader title="Akismet" banner="https://ps.w.org/gone.png" />
	);

	fireEvent.error( container.querySelector( 'img' ) );

	expect( container.querySelector( 'img' ) ).toBeNull();
	expect( container.firstChild ).not.toHaveClass( 'has-banner' );
} );

test( 'KpiTiles writes each figure with its label', () => {
	render(
		<KpiTiles
			items={ [
				{ key: 'sites', label: 'Sites', value: '12' },
				{ key: 'share', label: 'Share of the network', value: '40%' },
				{ key: 'alerts', label: 'Sites with alerts', value: '3' },
			] }
		/>
	);

	const items = screen.getAllByRole( 'listitem' );
	expect( items ).toHaveLength( 3 );
	expect( items[ 1 ] ).toHaveTextContent( '40%Share of the network' );
} );

test( 'PanelSection is a titled region', () => {
	render(
		<PanelSection title="Storage">
			<p>2 MB</p>
		</PanelSection>
	);

	expect(
		screen.getByRole( 'region', { name: 'Storage' } )
	).toHaveTextContent( '2 MB' );
	expect(
		screen.getByRole( 'heading', { level: 3, name: 'Storage' } )
	).toBeInTheDocument();
} );
```

`src/views/site-panel/test/site-panel.test.jsx` : la fonction `setup()` accepte des props en plus :

```jsx
function setup( {
	siteId = 12,
	preload = { '/multisite-radar/v1/sites/12': { body: DETAIL, headers: {} } },
	extra = {},
} = {} ) {
	const registry = createRegistry();
	registry.register( noticesStore );
	registry.register( createCoreStore( preload ) );
	const props = { onNavigate: vi.fn(), onClose: vi.fn() };
	render(
		<RegistryProvider value={ registry }>
			<SitePanel
				siteId={ siteId }
				items={ ITEMS }
				{ ...props }
				{ ...extra }
			/>
		</RegistryProvider>
	);
	return props;
}
```

puis, à la fin du fichier :

```jsx
test( 'the header shows the icon, the address, the badges and the site actions', () => {
	setup( {
		siteId: 17,
		preload: {
			'/multisite-radar/v1/sites/17': {
				body: {
					...DETAIL,
					id: 17,
					icon_url: 'https://example.test/rh/icon-64.png',
				},
				headers: {},
			},
		},
	} );

	const dialog = screen.getByRole( 'dialog', { name: 'Blog RH' } );
	const header = dialog.querySelector( '.msradar-panel-header' );
	expect( header.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://example.test/rh/icon-64.png'
	);
	expect( within( header ).getByText( 'example.test/rh' ) ).toBeInTheDocument();
	expect( within( header ).getByText( 'Warning' ) ).toHaveClass(
		'msradar-badge--warning'
	);
	expect( within( header ).getByText( 'Inactive site' ) ).toHaveClass(
		'msradar-badge'
	);
	expect( within( header ).getByText( 'Public' ) ).toHaveClass(
		'msradar-badge'
	);
	expect(
		within( header ).getByRole( 'link', { name: 'Site dashboard' } )
	).toHaveAttribute( 'href', 'https://example.test/rh/wp-admin/' );
	const visit = within( header ).getByRole( 'link', { name: /Visit site/ } );
	expect( visit ).toHaveAttribute( 'href', 'https://example.test/rh/' );
	expect( visit ).toHaveAttribute( 'target', '_blank' );
	expect(
		within( header ).queryByRole( 'button', { name: 'Analyse again' } )
	).toBeNull();
} );

test( 'Analyse again is offered when the screen can start an analysis', () => {
	const onRescan = vi.fn();
	setup( { extra: { onRescan } } );

	fireEvent.click( screen.getByRole( 'button', { name: 'Analyse again' } ) );

	expect( onRescan ).toHaveBeenCalledWith( 12 );
} );

test( 'three key figures sit under the header', () => {
	setup();

	const tiles = document.querySelector( '.msradar-kpis' );
	const texts = within( tiles )
		.getAllByRole( 'listitem' )
		.map( ( item ) => item.textContent );
	expect( texts.slice( 0, 2 ) ).toEqual( [ '5Published content', '3Users' ] );
	expect( texts[ 2 ] ).toMatch( /Last activity$/ );
} );

test( 'the summary is arranged in sections, with the screenshot of the active theme and a storage gauge', () => {
	setup( {
		siteId: 18,
		preload: {
			'/multisite-radar/v1/sites/18': {
				body: {
					...DETAIL,
					id: 18,
					disk_bytes: 3145728,
					db_bytes: 1048576,
					extensions: {
						...DETAIL.extensions,
						theme: {
							...DETAIL.extensions.theme,
							screenshot_url:
								'https://example.test/wp-content/themes/tt5/screenshot.png',
						},
					},
				},
				headers: {},
			},
		},
	} );

	for ( const name of [ 'Alerts', 'Appearance', 'Storage', 'Activity' ] ) {
		expect( screen.getByRole( 'region', { name } ) ).toBeInTheDocument();
	}
	expect(
		within( screen.getByRole( 'region', { name: 'Alerts' } ) ).getByText(
			'Inactive for 8 months'
		)
	).toBeInTheDocument();
	expect(
		screen
			.getByRole( 'region', { name: 'Appearance' } )
			.querySelector( 'img' )
	).toHaveAttribute(
		'src',
		'https://example.test/wp-content/themes/tt5/screenshot.png'
	);
	expect(
		document.querySelector( '.msradar-gauge__files' )
	).toHaveStyle( { width: '75%' } );
	expect(
		within( screen.getByRole( 'region', { name: 'Storage' } ) ).getByText(
			'3 MB'
		)
	).toBeInTheDocument();
} );
```

`src/views/sites/test/sites-view.test.jsx` : ajouter `within` à l'import de `@testing-library/react`, puis à la fin :

```jsx
test( 'the site panel offers Analyse again to managers', async () => {
	renderView( {
		'/multisite-radar/v1/sites/1': {
			body: {
				...site( 1, 'Blog RH' ),
				icon_url: null,
				alerts: [],
				post_types: [],
				taxonomies: [],
				users: { by_role: {}, privileged: [] },
				last_content: null,
				options: {},
				cron: null,
				scan_error: null,
				extensions: {
					plugins_local: [],
					network_plugins_count: 0,
					theme: {
						stylesheet: 'twentytwentyfive',
						template: 'twentytwentyfive',
						name: 'Twenty Twenty-Five',
						version: '1.0',
						installed: true,
						screenshot_url: null,
					},
				},
			},
			headers: {},
		},
	} );

	fireEvent.click( screen.getByText( 'Blog RH' ) );
	fireEvent.click(
		within( screen.getByRole( 'dialog' ) ).getByRole( 'button', {
			name: 'Analyse again',
		} )
	);

	expect( apiFetch ).toHaveBeenCalledWith(
		expect.objectContaining( {
			path: '/multisite-radar/v1/scan',
			method: 'POST',
		} )
	);
	await settle();
} );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx wp-scripts test-unit-js src/components/test/panel.test.jsx src/views/site-panel src/views/sites`
Expected: FAIL — composants introuvables, pas d'en-tête illustré, pas de sections.

- [ ] **Step 3: Shared panel components**

`src/components/panel-header.jsx` :

```jsx
import { useState } from '@wordpress/element';

/**
 * En-tête d'un panneau de détail (spec 2.1 § 3) : bannière facultative, vignette, nom, sous-titre (adresse, fichier,
 * e-mail), pastilles d'état et boutons d'action. Le titre porte l'identifiant qui nomme le dialogue et reçoit le
 * focus (SidePanel). Une bannière qui ne se charge pas disparaît.
 *
 * @param {Object}   props
 * @param {string}   props.title    Nom.
 * @param {?Object}  props.titleRef Référence posée sur le titre.
 * @param {?string}  props.banner   Adresse de la bannière.
 * @param {?Element} props.thumb    Vignette.
 * @param {?string}  props.subtitle Sous-titre.
 * @param {?Element} props.badges   Pastilles.
 * @param {?Element} props.actions  Boutons.
 */
export default function PanelHeader( {
	title,
	titleRef = null,
	banner = null,
	thumb = null,
	subtitle = null,
	badges = null,
	actions = null,
} ) {
	const [ failed, setFailed ] = useState( null );
	const showBanner = !! banner && failed !== banner;
	return (
		<div
			className={
				showBanner
					? 'msradar-panel-header has-banner'
					: 'msradar-panel-header'
			}
		>
			{ showBanner && (
				<img
					className="msradar-panel-header__banner"
					src={ banner }
					alt=""
					decoding="async"
					onError={ () => setFailed( banner ) }
				/>
			) }
			<div className="msradar-panel-header__identity">
				{ thumb }
				<div className="msradar-panel-header__text">
					<h2
						id="msradar-panel-title"
						className="msradar-panel__title"
						tabIndex={ -1 }
						ref={ titleRef }
					>
						{ title }
					</h2>
					{ subtitle && (
						<p className="msradar-panel-header__subtitle">
							{ subtitle }
						</p>
					) }
					{ badges && (
						<p className="msradar-panel-header__badges">{ badges }</p>
					) }
				</div>
			</div>
			{ actions && (
				<div className="msradar-panel-header__actions">{ actions }</div>
			) }
		</div>
	);
}
```

`src/components/kpi-tiles.jsx` :

```jsx
/**
 * Trois chiffres clés d'un panneau (spec 2.1 § 3), chacun avec son libellé.
 *
 * @param {Object} props
 * @param {Array}  props.items { key, label, value } ; value est déjà mise en forme.
 */
export default function KpiTiles( { items } ) {
	return (
		<ul className="msradar-kpis">
			{ items.map( ( item ) => (
				<li key={ item.key } className="msradar-kpis__item">
					<span className="msradar-kpis__value">{ item.value }</span>
					<span className="msradar-kpis__label">{ item.label }</span>
				</li>
			) ) }
		</ul>
	);
}
```

`src/components/panel-section.jsx` :

```jsx
import { useInstanceId } from '@wordpress/compose';

/**
 * Section titrée d'un panneau (spec 2.1 § 3) : une région nommée par son titre.
 *
 * @param {Object}  props
 * @param {string}  props.title     Titre.
 * @param {string}  props.className Classe en plus.
 * @param {Element} props.children  Contenu.
 */
export default function PanelSection( { title, className = '', children } ) {
	const id = useInstanceId( PanelSection, 'msradar-panel-section' );
	return (
		<section
			className={ `msradar-panel-section ${ className }`.trim() }
			aria-labelledby={ id }
		>
			<h3 id={ id } className="msradar-panel-section__title">
				{ title }
			</h3>
			{ children }
		</section>
	);
}
```

`src/components/side-panel.jsx`, contenu complet :

```jsx
import { Button } from '@wordpress/components';
import { useEffect, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { closeSmall } from '@wordpress/icons';
import PanelHeader from './panel-header';

/**
 * Panneau latéral au-dessus de la liste (fiche d'un site, d'une extension, d'un thème ou d'un compte), avec son
 * en-tête illustré (PanelHeader). Le focus va sur le titre à l'ouverture et à chaque changement de contenu, puis
 * revient à l'élément d'origine à la fermeture ; Échap ferme.
 *
 * @param {Object}        props
 * @param {string}        props.title         Titre, qui nomme le dialogue.
 * @param {string|number} props.focusKey      Change avec le contenu (autre site) : le focus revient alors au titre.
 * @param {?Element}      props.actions       Navigation, placée avant « Close » en haut à droite.
 * @param {() => void}    props.onClose       Ferme le panneau.
 * @param {Element}       props.children      Contenu.
 * @param {?string}       props.banner        Bannière de l'en-tête.
 * @param {?Element}      props.thumb         Vignette de l'en-tête.
 * @param {?string}       props.subtitle      Sous-titre de l'en-tête.
 * @param {?Element}      props.badges        Pastilles de l'en-tête.
 * @param {?Element}      props.headerActions Boutons d'action de l'en-tête.
 */
export default function SidePanel( {
	title,
	focusKey,
	actions = null,
	onClose,
	children,
	banner = null,
	thumb = null,
	subtitle = null,
	badges = null,
	headerActions = null,
} ) {
	const heading = useRef();
	const opener = useRef( null );

	useEffect( () => {
		const node = heading.current;
		// Capturé avant le premier déplacement du focus, pour le rendre à la fermeture.
		if ( opener.current === null ) {
			opener.current = node.ownerDocument.activeElement;
		}
		node.focus();
	}, [ focusKey ] );
	useEffect(
		() => () => {
			if ( opener.current?.isConnected ) {
				opener.current.focus();
			}
		},
		[]
	);

	const onKeyDown = ( event ) => {
		if ( event.key === 'Escape' ) {
			event.stopPropagation();
			onClose();
		}
	};

	return (
		// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape closes the dialog.
		<div
			className="msradar-panel"
			role="dialog"
			aria-modal="false"
			aria-labelledby="msradar-panel-title"
			onKeyDown={ onKeyDown }
		>
			<div className="msradar-panel__header">
				<PanelHeader
					title={ title }
					titleRef={ heading }
					banner={ banner }
					thumb={ thumb }
					subtitle={ subtitle }
					badges={ badges }
					actions={ headerActions }
				/>
				<div className="msradar-panel__controls">
					{ actions }
					<Button
						icon={ closeSmall }
						label={ __( 'Close', 'multisite-radar' ) }
						onClick={ onClose }
					/>
				</div>
			</div>
			<div className="msradar-panel__body">{ children }</div>
		</div>
	);
}
```

- [ ] **Step 4: Site panel**

`src/views/site-panel/index.jsx`, contenu complet :

```jsx
import { Button, TabPanel } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import {
	chevronLeft,
	chevronRight,
	external,
	update,
	wordpress,
} from '@wordpress/icons';
import { SeverityBadge } from '../../components/badges';
import ErrorNotice from '../../components/error-notice';
import KpiTiles from '../../components/kpi-tiles';
import SidePanel from '../../components/side-panel';
import Skeleton from '../../components/skeleton';
import Thumb from '../../components/thumb';
import { useResource } from '../../hooks/use-resource';
import { buildPath } from '../../store/paths';
import { displayUrl, formatNumber, formatRelative } from '../../utils/format';
import { siteStatuses, statusLabels } from '../sites/labels';
import AlertsTab from './alerts-tab';
import ContentTab from './content-tab';
import ExtensionsTab from './extensions-tab';
import HistoryTab from './history-tab';
import SummaryTab from './summary-tab';
import UsersTab from './users-tab';

const RANK = { error: 3, warning: 2, info: 1 };

function tabs() {
	return [
		{ name: 'summary', title: __( 'Summary', 'multisite-radar' ) },
		{ name: 'content', title: __( 'Content', 'multisite-radar' ) },
		{ name: 'users', title: __( 'Users', 'multisite-radar' ) },
		{ name: 'extensions', title: __( 'Extensions', 'multisite-radar' ) },
		{ name: 'alerts', title: __( 'Alerts', 'multisite-radar' ) },
		{ name: 'history', title: __( 'History', 'multisite-radar' ) },
	];
}

function Tab( { name, site } ) {
	switch ( name ) {
		case 'content':
			return <ContentTab site={ site } />;
		case 'users':
			return <UsersTab key={ site.id } siteId={ site.id } />;
		case 'extensions':
			return <ExtensionsTab site={ site } />;
		case 'alerts':
			return <AlertsTab site={ site } />;
		case 'history':
			return <HistoryTab key={ site.id } siteId={ site.id } />;
		default:
			return <SummaryTab site={ site } />;
	}
}

/**
 * L'alerte la plus grave du site (la première à gravité égale), ou null.
 *
 * @param {Array} alerts Alertes de la fiche (rule, severity, label, message).
 */
export function topAlert( alerts = [] ) {
	return alerts.reduce(
		( top, alert ) =>
			! top ||
			( RANK[ alert.severity ] || 0 ) > ( RANK[ top.severity ] || 0 )
				? alert
				: top,
		null
	);
}

function HeaderBadges( { site } ) {
	const statuses = statusLabels();
	const top = topAlert( site.alerts || [] );
	return (
		<>
			<SeverityBadge level={ site.alert_level } />
			{ top && (
				<>
					{ ' ' }
					<span className="msradar-badge">{ top.label }</span>
				</>
			) }{ ' ' }
			<span className="msradar-badge">
				{ siteStatuses( site )
					.map( ( key ) => statuses[ key ] )
					.join( ', ' ) }
			</span>
		</>
	);
}

function HeaderActions( { site, onRescan, isScanning } ) {
	return (
		<>
			{ site.admin_url && (
				<Button
					variant="secondary"
					size="compact"
					icon={ wordpress }
					href={ site.admin_url }
				>
					{ __( 'Site dashboard', 'multisite-radar' ) }
				</Button>
			) }
			{ site.url && (
				<Button
					variant="secondary"
					size="compact"
					icon={ external }
					href={ site.url }
					target="_blank"
					rel="noopener noreferrer"
				>
					{ __( 'Visit site', 'multisite-radar' ) }
					<span className="screen-reader-text">
						{ __( '(opens in a new tab)', 'multisite-radar' ) }
					</span>
				</Button>
			) }
			{ onRescan && (
				<Button
					variant="secondary"
					size="compact"
					icon={ update }
					isBusy={ isScanning }
					disabled={ isScanning }
					accessibleWhenDisabled
					onClick={ () => onRescan( site.id ) }
				>
					{ __( 'Analyse again', 'multisite-radar' ) }
				</Button>
			) }
		</>
	);
}

/**
 * Fiche d'un site, en panneau latéral au-dessus de la liste (lien profond &site=<id>) : en-tête illustré, trois
 * chiffres clés, puis les onglets (spec 2.1 § 7).
 *
 * @param {Object}                props
 * @param {number}                props.siteId     Site affiché.
 * @param {Array}                 props.items      Sites de la page courante, pour « précédent » et « suivant ».
 * @param {(id: number) => void}  props.onNavigate Reçoit l'identifiant du site à afficher.
 * @param {() => void}            props.onClose    Ferme le panneau.
 * @param {?(id: number) => void} props.onRescan   Réanalyse le site (droit msradar_manage) ; null : pas de bouton.
 * @param {boolean}               props.isScanning Une analyse est en cours.
 */
export default function SitePanel( {
	siteId,
	items,
	onNavigate,
	onClose,
	onRescan = null,
	isScanning = false,
} ) {
	const site = useResource( buildPath( `/sites/${ siteId }` ) );
	const data = site.isFresh ? site.data : null;

	const index = items.findIndex( ( item ) => item.id === siteId );
	const row = index >= 0 ? items[ index ] : null;
	const previous = index > 0 ? items[ index - 1 ] : null;
	const next =
		index >= 0 && index < items.length - 1 ? items[ index + 1 ] : null;
	const title =
		data?.name ||
		row?.name ||
		/* translators: %d: site ID. */
		sprintf( __( 'Site #%d', 'multisite-radar' ), siteId );

	return (
		<SidePanel
			title={ title }
			focusKey={ siteId }
			onClose={ onClose }
			actions={
				<>
					<Button
						icon={ chevronLeft }
						label={ __( 'Previous site', 'multisite-radar' ) }
						disabled={ ! previous }
						onClick={ () => previous && onNavigate( previous.id ) }
					/>
					<Button
						icon={ chevronRight }
						label={ __( 'Next site', 'multisite-radar' ) }
						disabled={ ! next }
						onClick={ () => next && onNavigate( next.id ) }
					/>
				</>
			}
			thumb={
				<Thumb
					src={ data ? data.icon_url : row?.icon_url }
					name={ title }
					id={ siteId }
					size={ 48 }
				/>
			}
			subtitle={ data ? displayUrl( data.url ) : null }
			badges={ data ? <HeaderBadges site={ data } /> : null }
			headerActions={
				data ? (
					<HeaderActions
						site={ data }
						onRescan={ onRescan }
						isScanning={ isScanning }
					/>
				) : null
			}
		>
			<ErrorNotice error={ site.error } onRetry={ site.retry } />
			{ ! data && ! site.error && (
				<Skeleton
					lines={ 6 }
					label={ __( 'Loading the site…', 'multisite-radar' ) }
				/>
			) }
			{ data && (
				<>
					<KpiTiles
						items={ [
							{
								key: 'content',
								label: __( 'Published content', 'multisite-radar' ),
								value: formatNumber( data.content_count ),
							},
							{
								key: 'users',
								label: __( 'Users', 'multisite-radar' ),
								value: formatNumber( data.users_count ),
							},
							{
								key: 'activity',
								label: __( 'Last activity', 'multisite-radar' ),
								value: data.last_activity_gmt
									? formatRelative( data.last_activity_gmt )
									: '—',
							},
						] }
					/>
					<TabPanel className="msradar-panel__tabs" tabs={ tabs() }>
						{ ( tab ) => <Tab name={ tab.name } site={ data } /> }
					</TabPanel>
				</>
			) }
		</SidePanel>
	);
}
```

`src/views/site-panel/summary-tab.jsx`, contenu complet (`cronSummary()` inchangée, recopiée) :

```jsx
import { Notice } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import { SeverityBadge } from '../../components/badges';
import PanelSection from '../../components/panel-section';
import {
	formatBytes,
	formatDateTime,
	formatDisk,
	formatNumber,
} from '../../utils/format';

/**
 * Tâches planifiées en retard lors de la dernière analyse.
 *
 * @param {?Object} cron { overdue_count, oldest_overdue_gmt }, null pour une ligne analysée avant la 2.0.0-beta.4.
 */
function cronSummary( cron ) {
	if ( ! cron ) {
		return '—';
	}
	if ( cron.overdue_count === 0 ) {
		return __( 'None overdue', 'multisite-radar' );
	}
	return sprintf(
		/* translators: 1: number of overdue scheduled tasks, 2: date the oldest one was due. */
		_n(
			'%1$s overdue at the last analysis, due since %2$s',
			'%1$s overdue at the last analysis, the oldest due since %2$s',
			cron.overdue_count,
			'multisite-radar'
		),
		formatNumber( cron.overdue_count ),
		formatDateTime( cron.oldest_overdue_gmt )
	);
}

/**
 * Capture du thème actif, cachée si elle ne se charge pas.
 *
 * @param {Object}  props
 * @param {?string} props.src Adresse de la capture.
 */
function Screenshot( { src } ) {
	const [ failed, setFailed ] = useState( null );
	if ( ! src || failed === src ) {
		return null;
	}
	return (
		<img
			className="msradar-appearance__shot"
			src={ src }
			alt=""
			loading="lazy"
			decoding="async"
			onError={ () => setFailed( src ) }
		/>
	);
}

/**
 * Répartition du stockage entre fichiers et base (écart E10 du plan 2.1), avec sa légende ; rien sans mesure.
 *
 * @param {Object}  props
 * @param {?number} props.files    Octets des fichiers envoyés.
 * @param {?number} props.database Octets des tables du site.
 */
export function StorageGauge( { files, database } ) {
	const total = ( files || 0 ) + ( database || 0 );
	if ( total === 0 ) {
		return null;
	}
	const share = Math.round( ( ( files || 0 ) / total ) * 100 );
	return (
		<div className="msradar-gauge">
			<div className="msradar-gauge__bar" aria-hidden="true">
				<span
					className="msradar-gauge__files"
					style={ { width: `${ share }%` } }
				/>
				<span
					className="msradar-gauge__database"
					style={ { width: `${ 100 - share }%` } }
				/>
			</div>
			<p className="msradar-gauge__legend" aria-hidden="true">
				<span className="msradar-gauge__swatch msradar-gauge__swatch--files" />
				{ __( 'Files', 'multisite-radar' ) }
				<span className="msradar-gauge__swatch msradar-gauge__swatch--database" />
				{ __( 'Database', 'multisite-radar' ) }
			</p>
		</div>
	);
}

/**
 * Résumé du site en quatre sections (spec 2.1 § 7) : Alertes (cartes courtes), Apparence (capture du thème actif),
 * Stockage (jauge et mesures), Activité. Adresse, administration et statut sont dans l'en-tête (écart E12).
 *
 * @param {Object} props
 * @param {Object} props.site Fiche du site (GET /sites/{id}).
 */
export default function SummaryTab( { site } ) {
	const theme = site.extensions?.theme;
	const alerts = site.alerts || [];
	return (
		<>
			{ site.scan_error && (
				<Notice status="warning" isDismissible={ false }>
					{ sprintf(
						/* translators: 1: date of the failed analysis, 2: error message. */
						__(
							'The last analysis failed on %1$s: %2$s',
							'multisite-radar'
						),
						formatDateTime( site.scan_error.at_gmt ),
						site.scan_error.message
					) }
				</Notice>
			) }
			{ site.registry_status !== 'fresh' && (
				<Notice status="info" isDismissible={ false }>
					{ __(
						'The content types of this site have not yet been read in its own context, so their labels and origins are not verified. Run "wp multisite-radar scan --probe" to read them now.',
						'multisite-radar'
					) }
				</Notice>
			) }
			<PanelSection title={ __( 'Alerts', 'multisite-radar' ) }>
				{ alerts.length === 0 ? (
					<p>{ __( 'No alert for this site.', 'multisite-radar' ) }</p>
				) : (
					<ul className="msradar-alert-cards">
						{ alerts.map( ( alert ) => (
							<li
								key={ alert.rule }
								className={ `msradar-alert-card msradar-alert-card--${ alert.severity }` }
							>
								<SeverityBadge level={ alert.severity } />{ ' ' }
								<strong>{ alert.label }</strong>
								<p>{ alert.message }</p>
							</li>
						) ) }
					</ul>
				) }
			</PanelSection>
			<PanelSection title={ __( 'Appearance', 'multisite-radar' ) }>
				<div className="msradar-appearance">
					<Screenshot src={ theme?.screenshot_url } />
					<dl className="msradar-facts">
						<dt>{ __( 'Theme', 'multisite-radar' ) }</dt>
						<dd>{ theme?.name || site.theme?.stylesheet || '—' }</dd>
					</dl>
				</div>
			</PanelSection>
			<PanelSection title={ __( 'Storage', 'multisite-radar' ) }>
				<StorageGauge files={ site.disk_bytes } database={ site.db_bytes } />
				<dl className="msradar-facts">
					<dt>{ __( 'Disk', 'multisite-radar' ) }</dt>
					<dd>
						{ formatDisk( site.disk_bytes, site.disk_is_estimate ) }
					</dd>
					<dt>{ __( 'Database', 'multisite-radar' ) }</dt>
					<dd>{ formatBytes( site.db_bytes ) }</dd>
					<dt>{ __( 'Autoloaded options', 'multisite-radar' ) }</dt>
					<dd>{ formatBytes( site.autoload_bytes ) }</dd>
					<dt>{ __( 'Media', 'multisite-radar' ) }</dt>
					<dd>{ formatNumber( site.media_count ) }</dd>
				</dl>
			</PanelSection>
			<PanelSection title={ __( 'Activity', 'multisite-radar' ) }>
				<dl className="msradar-facts">
					<dt>{ __( 'Last activity', 'multisite-radar' ) }</dt>
					<dd>
						{ formatDateTime( site.last_activity_gmt ) }
						{ site.last_content?.title
							? ` — ${ site.last_content.title }`
							: '' }
					</dd>
					<dt>{ __( 'Published content', 'multisite-radar' ) }</dt>
					<dd>{ formatNumber( site.content_count ) }</dd>
					<dt>{ __( 'Users', 'multisite-radar' ) }</dt>
					<dd>
						{ sprintf(
							/* translators: 1: number of users, 2: number of administrators. */
							_n(
								'%1$s, including %2$s administrator',
								'%1$s, including %2$s administrators',
								site.admins_count,
								'multisite-radar'
							),
							formatNumber( site.users_count ),
							formatNumber( site.admins_count )
						) }
					</dd>
					<dt>{ __( 'Scheduled tasks', 'multisite-radar' ) }</dt>
					<dd>{ cronSummary( site.cron ) }</dd>
					<dt>{ __( 'Analysed', 'multisite-radar' ) }</dt>
					<dd>
						{ site.pending
							? __( 'Pending', 'multisite-radar' )
							: formatDateTime( site.scanned_at_gmt ) }
					</dd>
				</dl>
			</PanelSection>
		</>
	);
}
```

- [ ] **Step 5: Analyse again from the panel**

`src/views/sites/index.jsx`, dans le `<SitePanel … />` :

```jsx
					onRescan={
						canManage
							? ( id ) => startScan( { scope: 'ids', ids: [ id ] } )
							: null
					}
					isScanning={ isScanning }
```

`src/views/alerts/index.jsx` : importer `getConfig` (`import { getConfig, pageUrl } from '../../admin/config';`) et `useScan` (`import { useScan } from '../../hooks/use-scan';`) ; au début de `AlertsView()` :

```jsx
	const { canManage } = getConfig();
	const scan = useScan();
```

et, dans son `<SitePanel … />` :

```jsx
					onRescan={
						canManage
							? ( id ) => scan.start( { scope: 'ids', ids: [ id ] } )
							: null
					}
					isScanning={ scan.running }
```

- [ ] **Step 6: Styles of the panels**

`src/admin/style.scss` : dans le bloc `.msradar-panel`, remplacer `border-left: 1px solid #dcdcde;` par `border-left: 1px solid var(--msradar-border);`, `background: #fff;` par `background: var(--msradar-surface);`, et les sous-blocs `&__header` et `&__title` par :

```scss
	&__header {
		position: relative;
		border-bottom: 1px solid var(--msradar-border);
	}

	&__controls {
		position: absolute;
		top: 8px;
		right: 8px;
		display: flex;
		gap: 4px;
		border-radius: 2px;
		background: var(--msradar-surface);
	}

	&__title {
		margin: 0;
		font-size: 18px;
		overflow-wrap: anywhere;

		&:focus {
			outline: 2px solid var(--wp-admin-theme-color, #3858e9);
			outline-offset: 2px;
		}
	}
```

À la fin du fichier :

```scss
// En-tête, chiffres clés et sections des panneaux (spec 2.1 § 7).
.msradar-panel-header {
	&__banner {
		display: block;
		width: 100%;
		height: 120px;
		object-fit: cover;
	}

	&__identity {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 12px 16px 8px;
		padding-inline-end: 132px;
	}

	&.has-banner &__identity {
		padding-inline-end: 16px;
	}

	&__text {
		flex: 1;
		min-width: 0;
	}

	&__subtitle {
		margin: 2px 0 0;
		color: var(--msradar-muted);
		overflow-wrap: anywhere;
	}

	&__badges {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin: 6px 0 0;
	}

	&__actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 0 16px 12px;
	}
}

.msradar-kpis {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 8px;
	margin: 0 0 16px;
	padding: 0;
	list-style: none;

	&__item {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 10px 12px;
		border: 1px solid var(--msradar-border);
		border-radius: 4px;
		background: var(--msradar-surface);
	}

	&__value {
		font-size: 20px;
		font-weight: 600;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}

	&__label {
		color: var(--msradar-muted);
		font-size: 12px;
	}
}

.msradar-panel-section {
	margin: 0 0 20px;

	&__title {
		margin: 0 0 8px;
		font-size: 14px;
	}

	.msradar-facts {
		margin: 8px 0 0;
	}
}

.msradar-alert-cards {
	margin: 0;
	padding: 0;
	list-style: none;
}

.msradar-alert-card {
	margin: 0 0 8px;
	padding: 8px 12px;
	border: 1px solid var(--msradar-border);
	border-inline-start-width: 4px;
	border-radius: 4px;

	&--error {
		border-inline-start-color: var(--msradar-error);
	}

	&--warning {
		border-inline-start-color: var(--msradar-warning);
	}

	&--info {
		border-inline-start-color: var(--msradar-info);
	}

	p {
		margin: 4px 0 0;
	}
}

.msradar-appearance {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: 16px;

	&__shot {
		width: 160px;
		height: 120px;
		border: 1px solid var(--msradar-border);
		border-radius: 4px;
		object-fit: cover;
	}

	.msradar-facts {
		margin: 0;
	}
}

.msradar-gauge {
	&__bar {
		display: flex;
		height: 10px;
		overflow: hidden;
		border-radius: 5px;
		background: var(--msradar-track);
	}

	&__files,
	&__database {
		display: block;
		height: 100%;
	}

	&__files,
	&__swatch--files {
		background: var(--wp-admin-theme-color, #3858e9);
	}

	&__database,
	&__swatch--database {
		background: var(--msradar-info-text);
	}

	&__legend {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 6px 0 0;
		color: var(--msradar-muted);
		font-size: 12px;
	}

	&__swatch {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 2px;
	}
}
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `npx wp-scripts test-unit-js src`
Expected: PASS (les tests existants du panneau du site, de `SidePanel` et d'`ExtensionSitesPanel` inclus).

- [ ] **Step 8: Lint**

Run: `npx eslint src && npm run lint:css`
Expected: aucune erreur.

- [ ] **Step 9: Commit**

```bash
git add src/components src/views/site-panel src/views/sites src/views/alerts src/admin/style.scss
git commit -m "feat: give the side panels an illustrated header, key figures and sections, starting with the site"
```

---

### Task 10: Panneaux d'une extension et d'un thème

Spec § 7 (lignes « Extension » et « Thème »), écarts E3, E4, E5.

**Files:**
- Modify : `src/components/extension-sites-panel.jsx` (réécrit en entier)
- Modify : `src/views/inventory/fields.jsx` (nouvelle `networkShare()`)
- Modify : `src/views/inventory/index.jsx` (prop `panel` au lieu de `panelNote` / `describeSite`)
- Create : `src/views/plugins/panel.jsx`, `src/views/themes/panel.jsx`
- Modify : `src/views/plugins/index.jsx`, `src/views/themes/index.jsx`
- Modify : `src/admin/style.scss` (`.msradar-site-list li`)
- Test : `src/components/test/components.test.jsx`, `src/views/plugins/test/plugins-view.test.jsx`, `src/views/themes/test/themes-view.test.jsx`

**Interfaces:**
- Consumes : `SidePanel` (props d'en-tête), `KpiTiles`, `PanelSection` (tâche 9) ; `StatusBadge`, `UpdateBadge`, `PLUGIN_TONES`, `PLUGIN_USED`, `pluginBadgeLabels()`, `THEME_TONES`, `THEME_USED` (tâche 5) ; `icon_url`, `banner_url`, `screenshot_url`, `total_sites` (tâche 2) ; `icon_url` des sites (tâche 1) ; route existante `GET /sites` (`plugin`, `alert_level`).
- Produces :
  - `ExtensionSitesPanel` : nouvelles props `banner`, `thumb`, `subtitle`, `badges`, `kpis` (tableau pour `KpiTiles`, ou null) ; liste des sites dans une section « Sites using it », une vignette de 24 px par site.
  - `networkShare( count: number, total: number ): string` (« 25% », « — » sans total) dans `src/views/inventory/fields.jsx`.
  - `InventoryView` : prop `panel` (composant `( { item, totalSites, onClose } ) => Element`) à la place de `panelNote` et `describeSite`.
  - `PluginPanel( { item, totalSites, onClose } )`, `panelNote( plugin )` dans `src/views/plugins/panel.jsx` ; `ThemePanel( { item, totalSites, onClose } )`, `describeSite( theme, site )` dans `src/views/themes/panel.jsx`.

- [ ] **Step 1: Write the failing tests**

`src/components/test/components.test.jsx`, à la fin :

```jsx
test( 'ExtensionSitesPanel shows its key figures and the icon of each site', () => {
	const path = ( args ) =>
		`/multisite-radar/v1/plugins/akismet/akismet/sites?page=${ args.page }&per_page=${ args.per_page }`;
	const preload = {
		[ path( { page: 1, per_page: 20 } ) ]: {
			body: [
				{
					id: 2,
					name: 'Blog RH',
					url: 'https://example.test/rh/',
					icon_url: 'https://example.test/rh/icon-64.png',
				},
				{
					id: 3,
					name: 'Atelier',
					url: 'https://example.test/atelier/',
					icon_url: null,
				},
			],
			headers: { 'X-WP-Total': '2', 'X-WP-TotalPages': '1' },
		},
	};
	window.msradarAdmin = { pages: {} };
	const registry = createRegistry();
	registry.register( createCoreStore( preload ) );
	render(
		<RegistryProvider value={ registry }>
			<ExtensionSitesPanel
				title="Akismet"
				path={ path }
				kpis={ [
					{ key: 'sites', label: 'Sites', value: '2' },
					{ key: 'share', label: 'Share of the network', value: '17%' },
					{ key: 'alerts', label: 'Sites with alerts', value: '1' },
				] }
				onClose={ vi.fn() }
			/>
		</RegistryProvider>
	);

	const dialog = screen.getByRole( 'dialog', { name: 'Akismet' } );
	expect(
		within( dialog.querySelector( '.msradar-kpis' ) ).getAllByRole(
			'listitem'
		)
	).toHaveLength( 3 );
	const section = within( dialog ).getByRole( 'region', {
		name: 'Sites using it',
	} );
	const rows = section.querySelectorAll( '.msradar-site-list li' );
	expect( rows[ 0 ].querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://example.test/rh/icon-64.png'
	);
	expect(
		rows[ 1 ].querySelector( '.msradar-thumb--initials' )
	).toHaveTextContent( 'A' );
} );
```

`src/views/plugins/test/plugins-view.test.jsx` :
- dans le corps de `/multisite-radar/v1/inventory/summary`, ajouter `total_sites: 12,` après `pending_sites: pending,` ;
- l'élément « My plugin » devient :

```jsx
					plugin( 'my plugin/my.plugin', 'My plugin', {
						update_version: '2.0',
						icon_url: 'https://ps.w.org/my-plugin/assets/icon.svg',
						banner_url:
							'https://ps.w.org/my-plugin/assets/banner-772x250.png',
					} ),
```

- à la fin du fichier :

```jsx
test( 'the panel of a plugin shows its banner, icon, badges and three key figures', async () => {
	renderView();

	fireEvent.click( screen.getByText( 'My plugin' ) );

	const dialog = screen.getByRole( 'dialog', { name: 'My plugin' } );
	const header = dialog.querySelector( '.msradar-panel-header' );
	expect(
		header.querySelector( '.msradar-panel-header__banner' )
	).toHaveAttribute(
		'src',
		'https://ps.w.org/my-plugin/assets/banner-772x250.png'
	);
	expect(
		header.querySelector( '.msradar-panel-header__identity img' )
	).toHaveAttribute( 'src', 'https://ps.w.org/my-plugin/assets/icon.svg' );
	expect(
		within( header ).getByText( 'my plugin/my.plugin.php · version 1.0' )
	).toBeInTheDocument();
	expect( within( header ).getByText( 'Active · 1 site' ) ).toBeInTheDocument();
	expect( within( header ).getByText( '→ 2.0' ) ).toBeInTheDocument();
	expect(
		within( dialog.querySelector( '.msradar-kpis' ) )
			.getAllByRole( 'listitem' )
			.map( ( item ) => item.textContent )
	).toEqual( [ '1Sites', '8%Share of the network', '…Sites with alerts' ] );
	await settle();
	expect( apiFetch ).toHaveBeenCalledWith( {
		path: '/multisite-radar/v1/sites?alert_level=error%2Cwarning%2Cinfo&page=1&per_page=1&plugin=my%20plugin%2Fmy.plugin.php',
		parse: false,
	} );
} );
```

`src/views/themes/test/themes-view.test.jsx` :
- `THEME` reçoit `screenshot_url: 'https://example.test/wp-content/themes/parent-theme/screenshot.png',` ; le thème « Spare » reçoit `screenshot_url: null,` ;
- le corps de `/multisite-radar/v1/inventory/summary` reçoit `total_sites: 12,` ;
- à la fin du fichier :

```jsx
test( 'the panel of a theme shows its screenshot as a banner and three key figures', () => {
	renderView();

	fireEvent.click( screen.getByText( 'Parent Theme' ) );

	const dialog = screen.getByRole( 'dialog', { name: 'Parent Theme' } );
	expect(
		dialog.querySelector( '.msradar-panel-header__banner' )
	).toHaveAttribute(
		'src',
		'https://example.test/wp-content/themes/parent-theme/screenshot.png'
	);
	expect( within( dialog ).getByText( 'Version 1.0' ) ).toBeInTheDocument();
	expect(
		within( dialog.querySelector( '.msradar-panel-header' ) ).getByText(
			'Used · 3 sites'
		)
	).toBeInTheDocument();
	expect(
		within( dialog.querySelector( '.msradar-kpis' ) )
			.getAllByRole( 'listitem' )
			.map( ( item ) => item.textContent )
	).toEqual( [ '3Sites', '25%Share of the network', '1Through a child theme' ] );
} );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx wp-scripts test-unit-js src/components/test/components.test.jsx src/views/plugins src/views/themes`
Expected: FAIL — pas de chiffres clés, pas de section « Sites using it », pas de bannière.

- [ ] **Step 3: The sites panel of an extension**

`src/components/extension-sites-panel.jsx`, contenu complet :

```jsx
import { Notice } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import { pageUrl } from '../admin/config';
import { useResource } from '../hooks/use-resource';
import { displayUrl, formatNumber } from '../utils/format';
import ErrorNotice from './error-notice';
import KpiTiles from './kpi-tiles';
import Pager from './pager';
import PanelSection from './panel-section';
import SidePanel from './side-panel';
import Skeleton from './skeleton';
import Thumb from './thumb';

const PER_PAGE = 20;

/**
 * Panneau d'un plugin ou d'un thème (spec 2.1 § 7) : en-tête illustré, chiffres clés, puis les sites qui l'utilisent
 * (GET /plugins/{id}/sites, GET /themes/{stylesheet}/sites), paginés, chacun avec son icône et un lien vers sa fiche.
 *
 * @param {Object}                    props
 * @param {string}                    props.title    Nom du plugin ou du thème.
 * @param {(args: Object) => string}  props.path     Chemin REST d'une page de sites ({ page, per_page }).
 * @param {?string}                   props.note     Précision affichée au-dessus de la liste.
 * @param {(site: Object) => ?string} props.describe Précision sur un site.
 * @param {() => void}                props.onClose  Ferme le panneau.
 * @param {?string}                   props.banner   Bannière de l'en-tête.
 * @param {?Element}                  props.thumb    Vignette de l'en-tête.
 * @param {?string}                   props.subtitle Sous-titre de l'en-tête.
 * @param {?Element}                  props.badges   Pastilles de l'en-tête.
 * @param {?Array}                    props.kpis     Chiffres clés ({ key, label, value }).
 */
export default function ExtensionSitesPanel( {
	title,
	path,
	note = null,
	describe = () => null,
	onClose,
	banner = null,
	thumb = null,
	subtitle = null,
	badges = null,
	kpis = null,
} ) {
	const [ page, setPage ] = useState( 1 );
	const sites = useResource( path( { page, per_page: PER_PAGE } ) );
	const total = sites.total || 0;
	const pages = sites.totalPages || 1;

	return (
		<SidePanel
			title={ title }
			focusKey={ title }
			onClose={ onClose }
			banner={ banner }
			thumb={ thumb }
			subtitle={ subtitle }
			badges={ badges }
		>
			{ kpis && <KpiTiles items={ kpis } /> }
			{ note && (
				<Notice status="info" isDismissible={ false }>
					{ note }
				</Notice>
			) }
			<PanelSection title={ __( 'Sites using it', 'multisite-radar' ) }>
				<ErrorNotice error={ sites.error } onRetry={ sites.retry } />
				{ ! sites.data && ! sites.error && (
					<Skeleton
						lines={ 5 }
						label={ __( 'Loading sites…', 'multisite-radar' ) }
					/>
				) }
				{ sites.data && sites.data.length === 0 && (
					<p>
						{ __( 'No analysed site uses it.', 'multisite-radar' ) }
					</p>
				) }
				{ sites.data && sites.data.length > 0 && (
					<>
						<p>
							{ sprintf(
								/* translators: %s: number of sites. */
								_n(
									'%s site',
									'%s sites',
									total,
									'multisite-radar'
								),
								formatNumber( total )
							) }
						</p>
						<ul
							className="msradar-site-list"
							aria-busy={ sites.isLoading }
						>
							{ sites.data.map( ( site ) => {
								const detail = describe( site );
								return (
									<li key={ site.id }>
										<Thumb
											src={ site.icon_url }
											name={ site.name }
											id={ site.id }
											size={ 24 }
										/>
										<a
											href={ pageUrl( 'sites', {
												site: site.id,
											} ) }
										>
											{ site.name }
										</a>
										<span className="msradar-site-list__url">
											{ displayUrl( site.url ) }
										</span>
										{ detail && (
											<span className="msradar-site-list__detail">
												{ detail }
											</span>
										) }
									</li>
								);
							} ) }
						</ul>
						{ pages > 1 && (
							<Pager
								page={ page }
								pages={ pages }
								onChange={ setPage }
							/>
						) }
					</>
				) }
			</PanelSection>
		</SidePanel>
	);
}
```

`src/admin/style.scss`, bloc `.msradar-site-list li` : ajouter `align-items: center;` et remplacer `border-bottom: 1px solid #f0f0f1;` par `border-bottom: 1px solid var(--msradar-track);` ; dans `&__url, &__detail`, remplacer `color: #50575e;` par `color: var(--msradar-muted);`.

- [ ] **Step 4: Share of the network**

`src/views/inventory/fields.jsx`, à la fin :

```jsx
/**
 * Part des sites du réseau qui utilisent l'élément (écart E3 du plan 2.1), plafonnée à 100 %.
 *
 * @param {number} count Sites qui l'utilisent.
 * @param {number} total Sites du réseau (total_sites de GET /inventory/summary).
 */
export function networkShare( count, total ) {
	if ( ! total ) {
		return '—';
	}
	return sprintf(
		/* translators: %s: a percentage. */
		__( '%s%%', 'multisite-radar' ),
		formatNumber( Math.min( 100, Math.round( ( count / total ) * 100 ) ) )
	);
}
```

- [ ] **Step 5: Plugin and theme panels**

`src/views/plugins/panel.jsx` :

```jsx
import { __, sprintf } from '@wordpress/i18n';
import ExtensionSitesPanel from '../../components/extension-sites-panel';
import Thumb from '../../components/thumb';
import { useResource } from '../../hooks/use-resource';
import { buildPath } from '../../store/paths';
import { formatNumber } from '../../utils/format';
import { networkShare, StatusBadge, UpdateBadge } from '../inventory/fields';
import { extensionSitesPath } from '../inventory/query';
import {
	PLUGIN_TONES,
	PLUGIN_USED,
	pluginBadgeLabels,
	pluginStatusLabels,
} from './fields';

/**
 * Précision du panneau d'un plugin activé sur tout le réseau.
 *
 * @param {Object} plugin Plugin.
 */
export function panelNote( plugin ) {
	return plugin.network_active
		? __(
				'Network activated: every site of the network loads this plugin.',
				'multisite-radar'
			)
		: null;
}

/**
 * Panneau d'un plugin (spec 2.1 § 7) : bannière et icône, fichier et version, état et mise à jour ; chiffres clés :
 * sites, part du réseau (écart E3), sites qui l'utilisent et ont une alerte (écart E4).
 *
 * @param {Object}     props
 * @param {Object}     props.item       Plugin (GET /plugins).
 * @param {number}     props.totalSites Sites du réseau.
 * @param {() => void} props.onClose    Ferme le panneau.
 */
export default function PluginPanel( { item, totalSites, onClose } ) {
	const alerts = useResource(
		buildPath( '/sites', {
			alert_level: 'error,warning,info',
			page: 1,
			per_page: 1,
			plugin: item.file,
		} )
	);
	let withAlerts = '…';
	if ( alerts.error ) {
		withAlerts = '—';
	} else if ( alerts.data ) {
		withAlerts = formatNumber( alerts.total || 0 );
	}
	return (
		<ExtensionSitesPanel
			title={ item.name }
			path={ ( args ) => extensionSitesPath( 'plugins', item.id, args ) }
			note={ panelNote( item ) }
			banner={ item.banner_url }
			thumb={
				<Thumb
					src={ item.icon_url }
					name={ item.name }
					id={ item.id }
					size={ 48 }
				/>
			}
			subtitle={
				item.version
					? sprintf(
							/* translators: 1: plugin file, 2: version number. */
							__( '%1$s · version %2$s', 'multisite-radar' ),
							item.file,
							item.version
						)
					: item.file
			}
			badges={
				<>
					<StatusBadge
						item={ item }
						labels={ {
							...pluginStatusLabels(),
							...pluginBadgeLabels(),
						} }
						tones={ PLUGIN_TONES }
						used={ PLUGIN_USED }
					/>
					{ item.update_version && (
						<>
							{ ' ' }
							<UpdateBadge version={ item.update_version } />
						</>
					) }
				</>
			}
			kpis={ [
				{
					key: 'sites',
					label: __( 'Sites', 'multisite-radar' ),
					value: formatNumber( item.sites_count ),
				},
				{
					key: 'share',
					label: __( 'Share of the network', 'multisite-radar' ),
					value: networkShare( item.sites_count, totalSites ),
				},
				{
					key: 'alerts',
					label: __( 'Sites with alerts', 'multisite-radar' ),
					value: withAlerts,
				},
			] }
			onClose={ onClose }
		/>
	);
}
```

`src/views/themes/panel.jsx` :

```jsx
import { __, sprintf } from '@wordpress/i18n';
import ExtensionSitesPanel from '../../components/extension-sites-panel';
import Thumb from '../../components/thumb';
import { formatNumber } from '../../utils/format';
import { networkShare, StatusBadge, UpdateBadge } from '../inventory/fields';
import { extensionSitesPath } from '../inventory/query';
import { THEME_TONES, THEME_USED, themeStatusLabels } from './fields';

/**
 * Sur un site dont le thème actif est un enfant de ce thème, le dit.
 *
 * @param {Object} theme Thème du panneau.
 * @param {Object} site  Site de la liste.
 */
export function describeSite( theme, site ) {
	const active = site.theme?.stylesheet;
	return active && active !== theme.stylesheet
		? sprintf(
				/* translators: %s: folder of the active child theme. */
				__( 'Parent of the active theme %s', 'multisite-radar' ),
				active
			)
		: null;
}

/**
 * Panneau d'un thème (spec 2.1 § 7) : capture en bannière (initiales sans capture), version, état et mise à jour ;
 * chiffres clés : sites, part du réseau (écart E3), sites qui l'utilisent par un thème enfant (écart E5).
 *
 * @param {Object}     props
 * @param {Object}     props.item       Thème (GET /themes).
 * @param {number}     props.totalSites Sites du réseau.
 * @param {() => void} props.onClose    Ferme le panneau.
 */
export default function ThemePanel( { item, totalSites, onClose } ) {
	return (
		<ExtensionSitesPanel
			title={ item.name }
			path={ ( args ) => extensionSitesPath( 'themes', item.id, args ) }
			describe={ ( site ) => describeSite( item, site ) }
			banner={ item.screenshot_url }
			thumb={
				item.screenshot_url ? null : (
					<Thumb
						name={ item.name }
						id={ item.id }
						size={ 48 }
						shape="wide"
					/>
				)
			}
			subtitle={
				item.version
					? sprintf(
							/* translators: %s: version number. */
							__( 'Version %s', 'multisite-radar' ),
							item.version
						)
					: item.stylesheet
			}
			badges={
				<>
					<StatusBadge
						item={ item }
						labels={ themeStatusLabels() }
						tones={ THEME_TONES }
						used={ THEME_USED }
					/>
					{ item.update_version && (
						<>
							{ ' ' }
							<UpdateBadge version={ item.update_version } />
						</>
					) }
				</>
			}
			kpis={ [
				{
					key: 'sites',
					label: __( 'Sites', 'multisite-radar' ),
					value: formatNumber( item.sites_count ),
				},
				{
					key: 'share',
					label: __( 'Share of the network', 'multisite-radar' ),
					value: networkShare( item.sites_count, totalSites ),
				},
				{
					key: 'children',
					label: __( 'Through a child theme', 'multisite-radar' ),
					value: formatNumber( item.parent_count ),
				},
			] }
			onClose={ onClose }
		/>
	);
}
```

- [ ] **Step 6: Wire the inventory screens**

`src/views/inventory/index.jsx` :
- retirer les imports de `ExtensionSitesPanel` et de `extensionSitesPath` ;
- dans le docblock, remplacer les lignes `panelNote` et `describeSite` par ` * @param {Function} props.panel         Panneau d'un élément : ( { item, totalSites, onClose } ) => élément.` ;
- signature : remplacer `panelNote = () => null, describeSite = () => null,` par `panel: Panel,` ;
- remplacer le bloc `{ open && ( <ExtensionSitesPanel … /> ) }` par :

```jsx
			{ open && (
				<Panel
					key={ open.id }
					item={ open }
					totalSites={ summary.data?.total_sites || 0 }
					onClose={ () => setOpen( null ) }
				/>
			) }
```

`src/views/plugins/index.jsx`, contenu complet :

```jsx
import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import InventoryView from '../inventory';
import {
	DEFAULT_PLUGIN_FIELDS,
	getPluginsFields,
	PLUGIN_EXPORT_COLUMNS,
} from './fields';
import PluginPanel from './panel';

export default function PluginsView() {
	const fields = useMemo( () => getPluginsFields(), [] );
	return (
		<InventoryView
			resource="plugins"
			fields={ fields }
			defaultFields={ DEFAULT_PLUGIN_FIELDS }
			exportColumns={ PLUGIN_EXPORT_COLUMNS }
			labels={ {
				search: __( 'Search plugins', 'multisite-radar' ),
				empty: __( 'No plugin matches this view.', 'multisite-radar' ),
				loading: __( 'Loading plugins…', 'multisite-radar' ),
			} }
			panel={ PluginPanel }
		/>
	);
}
```

`src/views/themes/index.jsx`, contenu complet :

```jsx
import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import InventoryView from '../inventory';
import {
	DEFAULT_THEME_FIELDS,
	getThemesFields,
	THEME_EXPORT_COLUMNS,
} from './fields';
import ThemePanel from './panel';

export default function ThemesView() {
	const fields = useMemo( () => getThemesFields(), [] );
	return (
		<InventoryView
			resource="themes"
			fields={ fields }
			defaultFields={ DEFAULT_THEME_FIELDS }
			exportColumns={ THEME_EXPORT_COLUMNS }
			labels={ {
				search: __( 'Search themes', 'multisite-radar' ),
				empty: __( 'No theme matches this view.', 'multisite-radar' ),
				loading: __( 'Loading themes…', 'multisite-radar' ),
			} }
			panel={ ThemePanel }
		/>
	);
}
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `npx wp-scripts test-unit-js src`
Expected: PASS (dont `a plugin opens the panel of its sites with an encoded path`, `a network activated plugin says so in its panel`, `the panel tells which sites use the theme as a parent`).

- [ ] **Step 8: Lint**

Run: `npx eslint src && npm run lint:css`
Expected: aucune erreur.

- [ ] **Step 9: Commit**

```bash
git add src/components src/views/inventory src/views/plugins src/views/themes src/admin/style.scss
git commit -m "feat: illustrate the plugin and theme panels with banner, badges and key figures"
```

---

### Task 11: Panneau du compte

Spec § 7 (ligne « Compte »), § 2 (avatar rond).

**Files:**
- Modify : `src/views/user-panel/index.jsx` (réécrit en entier, en gardant la ligne « Sur d'autres sites (non membre) » de la 2.0.0)
- Test : `src/views/user-panel/test/user-panel.test.jsx`

**Interfaces:**
- Consumes : `GET /users/{id}` avec `avatar_url` (tâche 2) et `sites[].icon_url` (tâche 1) ; `SidePanel` (props d'en-tête), `KpiTiles`, `PanelSection` (tâche 9) ; `Thumb` (tâche 4).
- Produces : `roleNames( sites ): string[]` (rôles sans doublon, dans l'ordre de première apparition) et `registeredYear( gmt: ?string ): string` exportés par `src/views/user-panel/index.jsx`.

- [ ] **Step 1: Write the failing tests**

`src/views/user-panel/test/user-panel.test.jsx` : importer `within` (`import { render, screen, within } from '@testing-library/react';`) ; dans le premier test, remplacer `expect( screen.getByText( /Editor/ ) ).toBeInTheDocument();` par

```jsx
	expect( screen.getAllByText( /Editor/ ).length ).toBeGreaterThanOrEqual( 2 );
```

(la pastille de l'en-tête et la ligne du site). À la fin du fichier :

```jsx
test( 'the header shows the round avatar, the e-mail and the role badges; three key figures follow', () => {
	renderPanel( {
		...ACCOUNT,
		super_admin: true,
		avatar_url: 'https://secure.gravatar.com/avatar/abc?s=96',
	} );

	const dialog = screen.getByRole( 'dialog', { name: 'Jo Martin' } );
	const header = dialog.querySelector( '.msradar-panel-header' );
	expect( header.querySelector( 'img' ) ).toHaveClass( 'msradar-thumb--round' );
	expect( within( header ).getByText( 'jo@example.test' ) ).toBeInTheDocument();
	expect( within( header ).getByText( 'Super admin' ) ).toHaveClass(
		'msradar-badge'
	);
	expect( within( header ).getByText( 'Editor' ) ).toHaveClass(
		'msradar-badge'
	);
	expect( within( header ).getByText( 'Subscriber' ) ).toHaveClass(
		'msradar-badge'
	);
	expect(
		within( dialog.querySelector( '.msradar-kpis' ) )
			.getAllByRole( 'listitem' )
			.map( ( item ) => item.textContent )
	).toEqual( [ '4Sites', '5Published content', '2026Registered in' ] );
} );

test( 'each site of the account shows its icon, its role and its published content', () => {
	renderPanel( {
		...ACCOUNT,
		sites: ACCOUNT.sites.map( ( site, index ) => ( {
			...site,
			icon_url: index === 0 ? 'https://example.test/rh/icon-64.png' : null,
		} ) ),
	} );

	const items = within(
		screen.getByRole( 'region', { name: 'Sites' } )
	).getAllByRole( 'listitem' );
	expect( items[ 0 ].querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://example.test/rh/icon-64.png'
	);
	expect( items[ 0 ] ).toHaveTextContent( 'Editor · 5 published' );
	expect(
		items[ 1 ].querySelector( '.msradar-thumb--initials' )
	).toHaveTextContent( 'A' );
} );

test( 'without avatar the header shows round initials', () => {
	renderPanel( { ...ACCOUNT, avatar_url: null } );

	const initials = document.querySelector(
		'.msradar-panel-header .msradar-thumb--initials'
	);
	expect( initials ).toHaveClass( 'msradar-thumb--round' );
	expect( initials ).toHaveTextContent( 'JM' );
} );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx wp-scripts test-unit-js src/views/user-panel`
Expected: FAIL — pas d'en-tête illustré, pas de chiffres clés, pas de région « Sites ».

- [ ] **Step 3: Rewrite the panel**

`src/views/user-panel/index.jsx`, contenu complet :

```jsx
import { Button } from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';
import ErrorNotice from '../../components/error-notice';
import KpiTiles from '../../components/kpi-tiles';
import PanelSection from '../../components/panel-section';
import SidePanel from '../../components/side-panel';
import Skeleton from '../../components/skeleton';
import Thumb from '../../components/thumb';
import { useResource } from '../../hooks/use-resource';
import { buildPath } from '../../store/paths';
import { formatNumber } from '../../utils/format';
import { DateCell } from '../sites/fields';

/**
 * Rôles du compte sur les sites listés, sans doublon, dans l'ordre de première apparition (pastilles de l'en-tête).
 *
 * @param {Array} sites Sites de la fiche (roles : { role, label }).
 */
export function roleNames( sites = [] ) {
	return [
		...new Set(
			sites.flatMap( ( site ) => site.roles.map( ( role ) => role.label ) )
		),
	];
}

/**
 * Année d'inscription (UTC), ou « — ».
 *
 * @param {?string} gmt Date d'inscription (Y-m-d\TH:i:s, UTC).
 */
export function registeredYear( gmt ) {
	return gmt ? String( new Date( `${ gmt }Z` ).getUTCFullYear() ) : '—';
}

/**
 * Fiche d'un compte (GET /users/{id}), spec 2.1 § 7 : avatar rond, nom public, e-mail si le compte connecté peut le
 * voir, pastilles (super-admin, rôles) ; chiffres clés ; le compte ; ses sites avec leur icône, son rôle et ses
 * contenus publiés sur chacun, puis la ligne « Sur d'autres sites (non membre) » de la 2.0.0.
 *
 * @param {Object}     props
 * @param {number}     props.userId  Identifiant du compte.
 * @param {string}     props.title   Titre en attendant la fiche (nom de la ligne).
 * @param {() => void} props.onClose Ferme le panneau.
 */
export default function UserPanel( { userId, title, onClose } ) {
	const user = useResource( buildPath( `/users/${ userId }` ) );
	// Pendant le chargement d'un autre compte, useResource garde la fiche précédente : on ne l'affiche pas.
	const data = user.isFresh ? user.data : null;
	const name = data ? data.display_name || data.login : title;
	const fullName = data
		? [ data.first_name, data.last_name ].filter( Boolean ).join( ' ' )
		: '';
	const more = data ? data.sites_total - data.sites.length : 0;

	return (
		<SidePanel
			title={ name }
			focusKey={ userId }
			onClose={ onClose }
			thumb={
				<Thumb
					src={ data ? data.avatar_url : null }
					name={ name }
					id={ userId }
					size={ 48 }
					shape="round"
				/>
			}
			subtitle={ data && data.email ? data.email : null }
			badges={
				data ? (
					<>
						{ data.super_admin && (
							<span className="msradar-badge msradar-badge--info">
								{ __( 'Super admin', 'multisite-radar' ) }
							</span>
						) }
						{ roleNames( data.sites ).map( ( role ) => (
							<span key={ role } className="msradar-badge">
								{ role }
							</span>
						) ) }
					</>
				) : null
			}
			headerActions={
				data ? (
					<Button
						variant="secondary"
						size="compact"
						href={ data.edit_url }
					>
						{ __( 'Edit the account', 'multisite-radar' ) }
					</Button>
				) : null
			}
		>
			<ErrorNotice error={ user.error } onRetry={ user.retry } />
			{ ! data && ! user.error && (
				<Skeleton
					lines={ 5 }
					label={ __( 'Loading the account…', 'multisite-radar' ) }
				/>
			) }
			{ data && (
				<>
					<KpiTiles
						items={ [
							{
								key: 'sites',
								label: __( 'Sites', 'multisite-radar' ),
								value: formatNumber( data.sites_total ),
							},
							{
								key: 'published',
								label: __( 'Published content', 'multisite-radar' ),
								value:
									data.published === null
										? '—'
										: formatNumber( data.published ),
							},
							{
								key: 'registered',
								label: __( 'Registered in', 'multisite-radar' ),
								value: registeredYear( data.registered_gmt ),
							},
						] }
					/>
					<PanelSection title={ __( 'Account', 'multisite-radar' ) }>
						<dl className="msradar-facts">
							<dt>{ __( 'Login', 'multisite-radar' ) }</dt>
							<dd>{ data.login }</dd>
							{ fullName && (
								<>
									<dt>
										{ __(
											'First and last name',
											'multisite-radar'
										) }
									</dt>
									<dd>{ fullName }</dd>
								</>
							) }
							<dt>{ __( 'Registered', 'multisite-radar' ) }</dt>
							<dd>
								<DateCell value={ data.registered_gmt } />
							</dd>
						</dl>
					</PanelSection>
					<PanelSection title={ __( 'Sites', 'multisite-radar' ) }>
						{ data.sites.length === 0 ? (
							<p>{ __( 'No site', 'multisite-radar' ) }</p>
						) : (
							<ul className="msradar-site-list">
								{ data.sites.map( ( site ) => (
									<li key={ site.id }>
										<Thumb
											src={ site.icon_url }
											name={ site.name }
											id={ site.id }
											size={ 24 }
										/>
										<a href={ site.admin_url }>{ site.name }</a>
										{ ' — ' }
										{ site.roles
											.map( ( role ) => role.label )
											.join( ', ' ) || '—' }
										{ site.published !== null &&
											` · ${ sprintf(
												/* translators: %s: number of published posts. */
												_n(
													'%s published',
													'%s published',
													site.published,
													'multisite-radar'
												),
												formatNumber( site.published )
											) }` }
									</li>
								) ) }
							</ul>
						) }
						{ more > 0 && (
							<p>
								{ sprintf(
									/* translators: %d: number of sites not listed. */
									_n(
										'And %d more site.',
										'And %d more sites.',
										more,
										'multisite-radar'
									),
									more
								) }
							</p>
						) }
					</PanelSection>
				</>
			) }
		</SidePanel>
	);
}
```

Puis reporter la ligne « Sur d'autres sites (non membre) » livrée par la 2.0.0 : déplacer son bloc JSX tel qu'il est dans la 2.0.0 (avec ses imports et son test, inchangés) à la fin de la `PanelSection` « Sites », juste après le paragraphe « And N more sites. ». L'e-mail n'est plus une ligne de la liste : il est le sous-titre de l'en-tête (le test « without the e-mail the panel shows no e-mail row » reste valable).

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx wp-scripts test-unit-js src/views/user-panel src/views/users`
Expected: PASS (dont le test de la ligne « Sur d'autres sites » de la 2.0.0).

- [ ] **Step 5: Lint**

Run: `npx eslint src/views/user-panel`
Expected: aucune erreur.

- [ ] **Step 6: Commit**

```bash
git add src/views/user-panel
git commit -m "feat: illustrate the account panel with avatar, role badges, key figures and site icons"
```

---

### Task 12: Widget du tableau de bord réseau

Spec § 8, § 9.1 (« widget (tuiles et cartes) »), écart E13. Rendu PHP sans JavaScript, styles en ligne.

**Files:**
- Modify : `includes/Query/AlertsQuery.php` (nouvelle `attention()`)
- Modify : `includes/Reports/DashboardWidget.php` (`STYLE`, `render()`, nouvelle `render_attention()`)
- Test : `tests/php/Query/AlertsQueryTest.php`, `tests/php/Reports/DashboardWidgetTest.php`

**Interfaces:**
- Consumes : `AlertsQuery::summary()` avec `by_rule[].description` (tâche 2) ; `InventoryQuery::summary()` ; `Menu::url( string $view, array $args ): string`.
- Produces : `AlertsQuery::attention( array $by_rule, int $limit ): array` (même ordre que `attentionRules()` de la tâche 7) ; widget `div.msradar-widget` : `ul.msradar-widget__tiles` de cinq `li.msradar-widget__tile.msradar-widget__tile--{sites,error,warning,updates,unused}` avec une icône Dashicons, `h3` « Needs attention now », `ul.msradar-widget__cards` (trois `li.msradar-widget__card` au plus), lien « Open Multisite Radar ».

- [ ] **Step 1: Write the failing tests**

`tests/php/Query/AlertsQueryTest.php` : ajouter `use MultisiteRadar\Query\AlertsQuery;` après le `namespace`, puis à la fin de la classe :

```php
	public function test_attention_keeps_enabled_rules_with_sites_by_severity_then_number_of_sites(): void {
		$rule    = static fn ( string $id, string $severity, int $count, bool $enabled = true ): array => [
			'rule'     => $id,
			'severity' => $severity,
			'count'    => $count,
			'enabled'  => $enabled,
		];
		$by_rule = [
			$rule( 'b', 'warning', 2 ),
			$rule( 'a', 'warning', 2 ),
			$rule( 'c', 'error', 1 ),
			$rule( 'd', 'info', 9 ),
			$rule( 'e', 'error', 5, false ),
			$rule( 'f', 'error', 0 ),
			$rule( 'g', 'warning', 7 ),
		];

		$this->assertSame( [ 'c', 'g', 'a', 'b', 'd' ], array_column( AlertsQuery::attention( $by_rule, 10 ), 'rule' ) );
		$this->assertSame( [ 'c', 'g', 'a' ], array_column( AlertsQuery::attention( $by_rule, 3 ), 'rule' ) );
		$this->assertSame( [], AlertsQuery::attention( [], 3 ) );
	}
```

`tests/php/Reports/DashboardWidgetTest.php` : remplacer les méthodes `test_it_shows_the_key_figures_and_the_main_alerts_escaped()`, `test_the_links_inside_a_sentence_are_underlined()`, `test_each_tile_leads_to_the_filtered_screen()` et `test_main_alerts_carry_their_severity()` par :

```php
	public function test_five_tiles_with_an_icon_lead_to_the_filtered_screens(): void {
		$html = $this->render();

		$this->assertStringContainsString( '<div class="msradar-widget">', $html );
		$this->assertSame( 5, substr_count( $html, 'class="msradar-widget__tile ' ) );
		$this->assertSame( 5, preg_match_all( '/<span class="dashicons dashicons-[a-z0-9-]+" aria-hidden="true"><\/span>/', $html ) );
		foreach ( [ 'Sites analysed', 'Sites with errors', 'Sites with warnings', 'Updates available', 'Unused plugins and themes' ] as $label ) {
			$this->assertStringContainsString( $label, $html );
		}
		foreach ( [ 'alert_level=error', 'alert_level=warning', 'status=unused', 'has_update=1', 'page=multisite-radar-sites' ] as $fragment ) {
			$this->assertStringContainsString( $fragment, $html );
		}
		$this->assertStringContainsString( 'page=multisite-radar', $html );
	}

	public function test_needs_attention_shows_the_most_severe_rules_as_cards(): void {
		$rule = $this->plugin()->rules()->get( 'no_users' );

		$html = $this->render();

		$this->assertStringContainsString( 'Needs attention now', $html );
		$this->assertMatchesRegularExpression( '/<strong>' . preg_quote( esc_html( $rule->label() ), '/' ) . ' · \d+<\/strong>/', $html );
		$this->assertStringContainsString( esc_html( $rule->description() ), $html );
		$this->assertMatchesRegularExpression( '/<span class="msradar-widget__severity msradar-widget__severity--error">[^<]+<\/span>/', $html );
		$this->assertLessThanOrEqual( 3, substr_count( $html, 'class="msradar-widget__card ' ) );
		$this->assertStringNotContainsString( '<script>', $html, 'Site names are not printed by the widget.' );
	}

	public function test_the_links_inside_a_card_are_underlined_and_lead_to_the_alerts_of_the_rule(): void {
		$html = $this->render();

		$this->assertMatchesRegularExpression( '/<a href="[^"]*page=multisite-radar-alerts[^"]*rule=no_users[^"]*" style="text-decoration: underline;">/', $html );
	}

	public function test_without_alert_the_widget_says_so_in_one_sentence(): void {
		$this->plugin()->sites()->delete( 5201 );

		$html = $this->render();

		$this->assertStringContainsString( 'Nothing needs attention: no site has an alert.', $html );
		$this->assertSame( 0, substr_count( $html, 'class="msradar-widget__card ' ) );
	}
```

et, dans `test_its_style_is_loaded_with_the_widget_only()`, ajouter :

```php
		$this->assertStringContainsString( '--msradar-error', implode( '', (array) wp_styles()->get_data( DashboardWidget::STYLE_HANDLE, 'after' ) ) );
```

- [ ] **Step 2: Run them to verify they fail**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter 'AlertsQueryTest|DashboardWidgetTest'`
Expected: FAIL — `AlertsQuery::attention` inconnue, libellés et cartes absents.

- [ ] **Step 3: Attention order on the server**

`includes/Query/AlertsQuery.php`, après `summary()` :

```php
	/**
	 * Règles du fil d'attention (spec 2.1 § 6) : activées, avec au moins un site, de la plus grave à la moins grave,
	 * puis du plus grand nombre de sites au plus petit, puis par identifiant. Même ordre que attentionRules() (JS).
	 *
	 * @param array[] $by_rule by_rule de summary().
	 * @param int     $limit   Règles au plus.
	 * @return array[]
	 */
	public static function attention( array $by_rule, int $limit ): array {
		$rules = array_values(
			array_filter(
				$by_rule,
				static fn ( array $rule ): bool => ! empty( $rule['enabled'] ) && (int) ( $rule['count'] ?? 0 ) > 0
			)
		);
		usort(
			$rules,
			static function ( array $a, array $b ): int {
				$by_level = Severity::level( (string) $b['severity'] ) <=> Severity::level( (string) $a['severity'] );
				if ( 0 !== $by_level ) {
					return $by_level;
				}
				$by_count = (int) $b['count'] <=> (int) $a['count'];
				return 0 !== $by_count ? $by_count : strcmp( (string) $a['rule'], (string) $b['rule'] );
			}
		);
		return array_slice( $rules, 0, max( 0, $limit ) );
	}
```

- [ ] **Step 4: The widget**

`includes/Reports/DashboardWidget.php` — docblock de la classe : « Widget du tableau de bord réseau (spec 2.1 § 8), rendu en PHP sans JavaScript : cinq tuiles avec icône, mêmes chiffres que le cockpit, puis les trois cartes « À traiter maintenant ». ». Remplacer `private const TOP = 5;` par :

```php
	private const CARDS = 3;
```

Remplacer `STYLE` par :

```php
	/**
	 * Style du widget (écart E4 du plan rc.2) : couleurs en variables CSS, tuiles en grille, cartes bordées de la
	 * couleur de leur gravité, pastilles aux couleurs de l'écran Alertes.
	 */
	private const STYLE = '.msradar-widget{--msradar-border:#dcdcde;--msradar-text:#1d2327;--msradar-muted:#50575e;--msradar-accent:var(--wp-admin-theme-color,#2271b1);--msradar-error:#d63638;--msradar-error-bg:#fcf0f1;--msradar-error-text:#8a2424;--msradar-warning:#996800;--msradar-warning-bg:#fcf9e8;--msradar-warning-text:#6d4c00;--msradar-info:#2271b1;--msradar-info-bg:#f0f6fc;--msradar-info-text:#0a4b78}'
		. '.msradar-widget__tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;margin:0 0 16px;padding:0;list-style:none}'
		. '.msradar-widget__tile{margin:0}'
		. '.msradar-widget__tile a{display:block;height:100%;box-sizing:border-box;padding:10px 12px;border:1px solid var(--msradar-border);border-radius:4px;color:var(--msradar-text);text-decoration:none}'
		. '.msradar-widget__tile a:hover,.msradar-widget__tile a:focus{border-color:var(--msradar-accent)}'
		. '.msradar-widget__tile .dashicons{color:var(--msradar-muted)}'
		. '.msradar-widget__tile--error .dashicons{color:var(--msradar-error)}'
		. '.msradar-widget__tile--warning .dashicons{color:var(--msradar-warning)}'
		. '.msradar-widget__tile--updates .dashicons{color:var(--msradar-info)}'
		. '.msradar-widget__value{display:block;font-size:20px;font-weight:600;line-height:1.3}'
		. '.msradar-widget__label,.msradar-widget__detail{display:block;color:var(--msradar-muted);font-size:12px}'
		. '.msradar-widget__cards{margin:0;padding:0;list-style:none}'
		. '.msradar-widget__card{margin:0 0 8px;padding:8px 12px;border:1px solid var(--msradar-border);border-inline-start-width:4px;border-radius:4px}'
		. '.msradar-widget__card--error{border-inline-start-color:var(--msradar-error)}'
		. '.msradar-widget__card--warning{border-inline-start-color:var(--msradar-warning)}'
		. '.msradar-widget__card--info{border-inline-start-color:var(--msradar-info)}'
		. '.msradar-widget__card p{margin:4px 0}'
		. '.msradar-widget__severity{display:inline-block;margin-inline-end:6px;padding:0 6px;border-radius:2px;font-size:12px}'
		. '.msradar-widget__severity--error{background:var(--msradar-error-bg);color:var(--msradar-error-text)}'
		. '.msradar-widget__severity--warning{background:var(--msradar-warning-bg);color:var(--msradar-warning-text)}'
		. '.msradar-widget__severity--info{background:var(--msradar-info-bg);color:var(--msradar-info-text)}'
		. '.msradar-widget__more{margin:12px 0 0;text-align:end}';
```

Remplacer `render()` par :

```php
	public function render(): void {
		try {
			$summary   = $this->alerts->summary( get_current_network_id() );
			$inventory = $this->inventory->summary();
		} catch ( \Throwable $error ) {
			do_action( 'msradar_error', __METHOD__, $error );
			echo '<p>' . esc_html__( 'Multisite Radar could not read its data. Try again in a moment.', 'multisite-radar' ) . '</p>';
			return;
		}

		$pending = (int) $summary['pending_sites'];
		if ( $pending > 0 ) {
			/* translators: %d: number of sites not analysed yet. */
			$waiting = sprintf( _n( '%d awaiting analysis', '%d awaiting analysis', $pending, 'multisite-radar' ), $pending );
		} else {
			$waiting = __( 'All analysed', 'multisite-radar' );
		}
		/* translators: 1: number of plugins, 2: number of themes. */
		$pair    = __( 'Plugins: %1$d · Themes: %2$d', 'multisite-radar' );
		$plugins = $inventory['plugins'];
		$themes  = $inventory['themes'];
		$tiles   = [
			[
				'key'    => 'sites',
				'icon'   => 'dashicons-admin-multisite',
				'label'  => __( 'Sites analysed', 'multisite-radar' ),
				'value'  => (int) $summary['scanned_sites'],
				'detail' => $waiting,
				'url'    => Menu::url( 'sites' ),
			],
			[
				'key'    => 'error',
				'icon'   => 'dashicons-dismiss',
				'label'  => __( 'Sites with errors', 'multisite-radar' ),
				'value'  => (int) $summary['by_severity']['error'],
				'detail' => '',
				'url'    => Menu::url( 'sites', [ 'alert_level' => 'error' ] ),
			],
			[
				'key'    => 'warning',
				'icon'   => 'dashicons-warning',
				'label'  => __( 'Sites with warnings', 'multisite-radar' ),
				'value'  => (int) $summary['by_severity']['warning'],
				'detail' => '',
				'url'    => Menu::url( 'sites', [ 'alert_level' => 'warning' ] ),
			],
			[
				'key'    => 'updates',
				'icon'   => 'dashicons-update',
				'label'  => __( 'Updates available', 'multisite-radar' ),
				'value'  => (int) $plugins['updates'] + (int) $themes['updates'],
				'detail' => sprintf( $pair, (int) $plugins['updates'], (int) $themes['updates'] ),
				'url'    => Menu::url( 0 === (int) $plugins['updates'] && (int) $themes['updates'] > 0 ? 'themes' : 'plugins', [ 'has_update' => '1' ] ),
			],
			[
				'key'    => 'unused',
				'icon'   => 'dashicons-archive',
				'label'  => __( 'Unused plugins and themes', 'multisite-radar' ),
				'value'  => (int) $plugins['unused'] + (int) $themes['unused'],
				'detail' => sprintf( $pair, (int) $plugins['unused'], (int) $themes['unused'] ),
				'url'    => Menu::url( 0 === (int) $plugins['unused'] && (int) $themes['unused'] > 0 ? 'themes' : 'plugins', [ 'status' => 'unused' ] ),
			],
		];

		echo '<div class="msradar-widget"><ul class="msradar-widget__tiles">';
		foreach ( $tiles as $tile ) {
			printf(
				'<li class="msradar-widget__tile msradar-widget__tile--%1$s"><a href="%2$s"><span class="dashicons %3$s" aria-hidden="true"></span> <span class="msradar-widget__value">%4$s</span> <span class="msradar-widget__label">%5$s</span>',
				esc_attr( $tile['key'] ),
				esc_url( $tile['url'] ),
				esc_attr( $tile['icon'] ),
				esc_html( number_format_i18n( $tile['value'] ) ),
				esc_html( $tile['label'] )
			);
			if ( '' !== $tile['detail'] ) {
				printf( ' <span class="msradar-widget__detail">%s</span>', esc_html( $tile['detail'] ) );
			}
			echo '</a></li>';
		}
		echo '</ul>';

		$this->render_attention( (array) $summary['by_rule'] );

		printf( '<p class="msradar-widget__more"><a href="%1$s">%2$s</a></p></div>', esc_url( Menu::url( 'overview' ) ), esc_html__( 'Open Multisite Radar', 'multisite-radar' ) );
	}

	/**
	 * « À traiter maintenant » : les trois cartes les plus graves du fil d'attention (spec 2.1 § 8).
	 *
	 * @param array[] $by_rule by_rule de AlertsQuery::summary().
	 */
	private function render_attention( array $by_rule ): void {
		echo '<h3>' . esc_html__( 'Needs attention now', 'multisite-radar' ) . '</h3>';
		$cards = AlertsQuery::attention( $by_rule, self::CARDS );
		if ( [] === $cards ) {
			echo '<p>' . esc_html__( 'Nothing needs attention: no site has an alert.', 'multisite-radar' ) . '</p>';
			return;
		}
		$severities = [
			'error'   => __( 'Error', 'multisite-radar' ),
			'warning' => __( 'Warning', 'multisite-radar' ),
			'info'    => __( 'Info', 'multisite-radar' ),
		];
		echo '<ul class="msradar-widget__cards">';
		foreach ( $cards as $card ) {
			$severity = isset( $severities[ $card['severity'] ] ) ? (string) $card['severity'] : 'info';
			$title    = sprintf(
				/* translators: 1: alert rule, 2: number of sites concerned. */
				__( '%1$s · %2$s', 'multisite-radar' ),
				(string) $card['label'],
				number_format_i18n( (int) $card['count'] )
			);
			// Lien souligné : au milieu d'un texte, la couleur seule ne le distingue pas (WCAG 1.4.1).
			printf(
				'<li class="msradar-widget__card msradar-widget__card--%1$s"><span class="msradar-widget__severity msradar-widget__severity--%1$s">%2$s</span> <strong>%3$s</strong><p>%4$s</p><a href="%5$s" style="text-decoration: underline;">%6$s<span class="screen-reader-text"> (%3$s)</span></a></li>',
				esc_attr( $severity ),
				esc_html( $severities[ $severity ] ),
				esc_html( $title ),
				esc_html( (string) ( $card['description'] ?? '' ) ),
				esc_url( Menu::url( 'alerts', [ 'rule' => (string) $card['rule'] ] ) ),
				esc_html__( 'See the sites', 'multisite-radar' )
			);
		}
		echo '</ul>';
	}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter 'AlertsQueryTest|DashboardWidgetTest'`
Expected: PASS (dont `a failed read shows a message…` et `an exception thrown by a third party filter…`, inchangés).

- [ ] **Step 6: Whole suite and lint**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh && make lint`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add includes/Query/AlertsQuery.php includes/Reports/DashboardWidget.php tests/php
git commit -m "feat: show the network dashboard widget as five tiles with icons and three attention cards"
```

---

### Task 13: Confidentialité, readme et traductions

Spec § 2 (« Confidentialité »), § 9.1 (« readme.txt à jour (confidentialité) »). Constante globale : `make i18n` échoue tant qu'une chaîne n'est pas traduite.

**Files:**
- Modify : `includes/Admin/Privacy.php` (`text()`)
- Modify : `readme.txt` (section « = Privacy = »)
- Modify : `languages/multisite-radar.pot`, `languages/multisite-radar-fr_FR.po` et fichiers compilés (via `make i18n`)
- Test : `tests/php/Admin/PrivacyTest.php`

**Interfaces:**
- Consumes : toutes les chaînes ajoutées par les tâches 1 à 12.
- Produces : texte de confidentialité suggéré et readme qui nomment WordPress.org et Gravatar ; catalogue français complet.

- [ ] **Step 1: Write the failing test**

`tests/php/Admin/PrivacyTest.php`, à la fin de la classe :

```php
	public function test_the_text_names_the_images_loaded_by_the_browser(): void {
		$text = Privacy::text();

		$this->assertStringContainsString( 'served by WordPress.org', $text );
		$this->assertStringContainsString( 'served by Gravatar', $text );
		$this->assertStringContainsString( 'the server makes no request for them', $text );
	}
```

- [ ] **Step 2: Run it to verify it fails**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter PrivacyTest`
Expected: FAIL — `Failed asserting that '…' contains "served by WordPress.org"`.

- [ ] **Step 3: Privacy text and readme**

`includes/Admin/Privacy.php`, `text()` : dans la chaîne, juste après `it is read from WordPress, never copied.`, insérer (une espace avant) :

```text
Its screens show the icons and banners of plugins, served by WordPress.org, and the avatars of user accounts, served by Gravatar unless the network uses another avatar service: the browser of the network administrator loads them, as on the Plugins, Updates and Users screens of WordPress, and the server makes no request for them.
```

`readme.txt`, section `= Privacy =` : après la phrase `The Users screen shows the e-mail address of each account to the network administrators who can manage users, without copying it.`, insérer (une espace avant) :

```text
The screens of the plugin show the icons and banners of plugins, served by WordPress.org, and the avatars of user accounts, served by Gravatar: the browser of the administrator loads them, as on the Plugins, Updates and Users screens of WordPress, and the server makes no request for them.
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter PrivacyTest && npm run readme:check`
Expected: PASS.

- [ ] **Step 5: Translations**

Run: `make i18n`
Expected: échec, avec la liste des chaînes sans traduction (celles des tâches 1 à 13).

Les traduire dans `languages/multisite-radar-fr_FR.po`, dans le style du fichier : apostrophe typographique ’, espace insécable avant `:` `;` `?` `!` et `%`, vocabulaire existant (« Extensions » pour *Plugins*, « site », « fiche », « compte », « analyse ») :

| Anglais | Français |
|---|---|
| Sites analysed | Sites analysés |
| Unused plugins and themes | Extensions et thèmes inutilisés |
| Needs attention now | À traiter maintenant |
| See all (%s) | Tout voir (%s) |
| Nothing needs attention: no site has an alert. | Aucun point à traiter : tous les sites sont sans alerte. |
| See the sites | Voir les sites |
| %1$s · %2$s | %1$s · %2$s |
| Alert rules with sites | Règles d’alerte avec des sites |
| Open Plugins | Ouvrir Extensions |
| Remove the filter: %s | Retirer le filtre : %s |
| Network map | Carte du réseau |
| Loading the network map… | Chargement de la carte du réseau… |
| No site to draw yet. | Aucun site à afficher pour l’instant. |
| See the list of sites | Voir la liste des sites |
| %1$s: %2$s | %1$s : %2$s |
| + %s site / + %s sites | + %s site / + %s sites |
| Network health | Santé du réseau |
| Analysed sites by highest alert | Sites analysés par alerte la plus haute |
| %s%% | %s %% (espace insécable) |
| without alert | sans alerte |
| Most used plugins | Extensions les plus utilisées |
| No analysed site uses a plugin yet. | Aucun site analysé n’utilise encore d’extension. |
| From %1$s to %2$s over %3$d day / days | De %1$s à %2$s sur %3$d jour / jours |
| Site created | Site créé |
| Site deleted | Site supprimé |
| Plugin activated | Extension activée |
| Plugin deactivated | Extension désactivée |
| Theme switched | Thème changé |
| New alert | Nouvelle alerte |
| Alert resolved | Alerte résolue |
| Active (contexte « plugin status ») | Activée |
| %1$s · %2$s site / %1$s · %2$s sites | %1$s · %2$s site / %1$s · %2$s sites |
| → %s | → %s |
| (opens in a new tab) | (s’ouvre dans un nouvel onglet) |
| Appearance | Apparence |
| Storage | Stockage |
| Activity | Activité |
| Files | Fichiers |
| Sites using it | Sites qui l’utilisent |
| Share of the network | Part du réseau |
| Sites with alerts | Sites avec alerte |
| %1$s · version %2$s | %1$s · version %2$s |
| Version %s | Version %s |
| Through a child theme | Via un thème enfant |
| Registered in | Inscrit en |

Texte de confidentialité : la chaîne entière change. Reprendre l’ancienne traduction (elle reste dans le `.po` en entrée obsolète `#~` ou dans `git show HEAD:languages/multisite-radar-fr_FR.po`) et insérer, après « … elle est lue dans WordPress, jamais copiée. » (la phrase qui traduit *it is read from WordPress, never copied.*) :

```text
Ses écrans affichent les icônes et bannières des extensions, servies par WordPress.org, et les avatars des comptes, servis par Gravatar sauf si le réseau utilise un autre service d’avatars : le navigateur de l’administrateur du réseau les charge, comme sur les écrans Extensions, Mises à jour et Utilisateurs de WordPress, et le serveur ne fait aucune requête pour les obtenir.
```

Si `make i18n` liste une chaîne absente de ce tableau, la traduire dans le même style. Relancer jusqu'au succès.

Run: `make i18n && WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh --filter TranslationsTest`
Expected: `make i18n` se termine sans erreur ; PASS.

- [ ] **Step 6: Commit**

```bash
git add includes/Admin/Privacy.php readme.txt tests/php/Admin/PrivacyTest.php languages
git commit -m "docs: name the images loaded by the browser in the privacy text and translate 2.1"
```

---

### Task 14: Tests de bout en bout, captures et version 2.1.0

Spec § 9.1 (Playwright : carte d'Alertes qui filtre puis défiltre ; carte du réseau qui ouvre une fiche ; captures relues à 1440 et 782 px), § 9.2 (version, captures WordPress.org), critères de succès § 1.3.

**Files:**
- Create : `tests/e2e/specs/visual.spec.js`
- Modify : `tests/e2e/specs/preload.spec.js`, `tests/e2e/specs/journey.spec.js`, `tests/e2e/screenshots/wporg.spec.js`
- Modify : `readme.txt` (légendes des captures, journal), `CHANGELOG.md` ; `multisite-radar.php`, `readme.txt`, `package.json`, `package-lock.json` (via `make version`) ; `.wordpress-org/screenshot-*.png` (via `npm run screenshots`)

**Interfaces:**
- Consumes : le réseau de démonstration de `tests/e2e/setup.sh` (« Blog RH », « Site vide » sans compte, donc alerte `no_users` de gravité erreur) ; tout le plan.

- [ ] **Step 1: Write the end-to-end tests**

`tests/e2e/specs/visual.spec.js` :

```js
import { expect, test } from '@wordpress/e2e-test-utils-playwright';

test.describe( 'Visual redesign (2.1 spec)', () => {
	test( 'an attention card filters the Alerts table, a second click removes the filter (spec 6)', async ( {
		admin,
		page,
	} ) => {
		await admin.visitAdminPage(
			'network/admin.php',
			'page=multisite-radar-alerts'
		);
		const app = page.locator( '#msradar-app' );
		const table = app.locator( '.dataviews-view-table' );
		const card = app
			.locator( '.msradar-attention' )
			.filter( { hasText: 'Site without users' } );
		const button = card.getByRole( 'button', { name: 'See the sites' } );

		await button.click();

		await expect( page ).toHaveURL( /rule=no_users/ );
		await expect( button ).toHaveAttribute( 'aria-pressed', 'true' );
		await expect(
			app.getByRole( 'button', {
				name: 'Remove the filter: Site without users',
			} )
		).toBeVisible();
		await expect(
			table.getByText( 'Site vide', { exact: true } ).first()
		).toBeVisible();
		await expect(
			table.getByText( 'Blog RH', { exact: true } )
		).toHaveCount( 0 );

		await button.click();

		await expect( page ).not.toHaveURL( /rule=/ );
		await expect(
			app.getByRole( 'button', { name: /^Remove the filter/ } )
		).toHaveCount( 0 );
		await expect(
			table.getByText( 'Blog RH', { exact: true } ).first()
		).toBeVisible();
	} );

	test( 'the network map opens the panel of a site (spec 5.2)', async ( {
		admin,
		page,
	} ) => {
		await admin.visitAdminPage( 'network/admin.php', 'page=multisite-radar' );
		const map = page.getByRole( 'list', { name: 'Sites by highest alert' } );

		await map.getByRole( 'button', { name: /^Blog RH: / } ).focus();
		await page.keyboard.press( 'Enter' );

		await expect( page ).toHaveURL(
			/page=multisite-radar-sites.*site=\d+/
		);
		await expect(
			page.getByRole( 'dialog', { name: 'Blog RH' } )
		).toBeVisible();
	} );

	for ( const width of [ 1440, 782 ] ) {
		test( `screens at ${ width } px: captures to review, and no horizontal scroll on the cockpit and the Alerts screen`, async ( {
			admin,
			page,
		} ) => {
			await page.setViewportSize( { width, height: 900 } );
			const pages = [
				[ 'multisite-radar', true ],
				[ 'multisite-radar-alerts', true ],
				[ 'multisite-radar-sites', false ],
				[ 'multisite-radar-plugins', false ],
				[ 'multisite-radar-themes', false ],
				[ 'multisite-radar-users', false ],
			];
			for ( const [ slug, checkOverflow ] of pages ) {
				await admin.visitAdminPage(
					'network/admin.php',
					`page=${ slug }`
				);
				await expect(
					page.locator( '#msradar-app .msradar-skeleton' )
				).toHaveCount( 0 );
				if ( checkOverflow ) {
					const overflow = await page.evaluate(
						() =>
							document.documentElement.scrollWidth -
							document.documentElement.clientWidth
					);
					expect( overflow, slug ).toBeLessThanOrEqual( 0 );
				}
				await page.screenshot( {
					path: test.info().outputPath( `${ slug }-${ width }.png` ),
					fullPage: true,
				} );
			}

			await admin.visitAdminPage( 'network/admin.php', 'page=multisite-radar' );
			await page
				.getByRole( 'list', { name: 'Sites by highest alert' } )
				.getByRole( 'button', { name: /^Blog RH: / } )
				.click();
			await expect(
				page.getByRole( 'dialog', { name: 'Blog RH' } )
			).toBeVisible();
			await page.screenshot( {
				path: test.info().outputPath( `site-panel-${ width }.png` ),
				fullPage: true,
			} );
		} );
	}
} );
```

`tests/e2e/specs/preload.spec.js` : la première entrée de `PAGES` devient `[ 'multisite-radar', 'Needs attention now' ],`.

`tests/e2e/specs/journey.spec.js`, premier test : la Vue d'ensemble mène maintenant aux sites filtrés par sa tuile. Remplacer

```js
		await page.getByRole( 'link', { name: 'Site without users' } ).click();
		await expect( page ).toHaveURL(
			/page=multisite-radar-sites.*rule=no_users/
		);
```

par

```js
		await page.getByRole( 'link', { name: /Sites with errors/ } ).click();
		await expect( page ).toHaveURL(
			/page=multisite-radar-sites.*alert_level=error/
		);
```

(dans le réseau de démonstration, seul « Site vide » a une erreur : le reste du test ne change pas.)

`tests/e2e/screenshots/wporg.spec.js`, test `1. Overview` : remplacer l'attente du graphique par

```js
	await expect(
		page.locator( '#msradar-app .msradar-sitemap__grid' )
	).toBeVisible();
```

- [ ] **Step 2: Run the end-to-end suite**

Run: `npm run build && export WP_ENV_PORT=8890 WP_ENV_TESTS_PORT=8891 WP_BASE_URL=http://localhost:8890 && npm run wp-env -- start && npm run e2e:setup && npx wp-scripts test-playwright --config playwright.config.js`
Expected: PASS (les spécifications existantes, dont `a11y.spec.js` sans violation sérieuse ni critique, `layout.spec.js`, `rows.spec.js`, `preload.spec.js`, plus les quatre tests de `visual.spec.js`).

- [ ] **Step 3: Review the captures**

Ouvrir les captures de `test-results/` (`*-1440.png`, `*-782.png`, `site-panel-*.png`) et vérifier, écran par écran, les critères de succès de la spec § 1.3 :
- ce qui demande de l'attention se voit en moins de trois secondes, par la couleur et la forme, avec la gravité écrite ;
- chaque site, extension, thème et compte a son image ou des initiales colorées ;
- la Vue d'ensemble ne laisse pas de zone vide à 1440 px ; à 782 px, les rangées sont sur une colonne.

Noter tout défaut dans le rapport de la tâche ; un défaut de mise en page se corrige dans `src/admin/style.scss` avant de continuer (nouveau commit `fix: …`).

- [ ] **Step 4: WordPress.org captures and their captions**

Run: `npm run screenshots:seed && WP_ENV_TESTS_PORT=8891 npm run screenshots`
Expected: PASS ; `.wordpress-org/screenshot-1.png` à `screenshot-7.png` régénérées.

`readme.txt`, section `== Screenshots ==`, légendes 1 et 4 :

```text
1. Overview: key figures, what needs attention now, a map of the whole network, network health, most used plugins and recent changes.
```

```text
4. Alerts: one card per rule with sites, which filters the table of sites below.
```

- [ ] **Step 5: Version and changelogs**

Run: `make version VERSION=2.1.0`
Expected: `Version 2.1.0 is consistent.`

`readme.txt`, en tête de `== Changelog ==` :

```text
= 2.1.0 =
* Every site, plugin, theme and account is shown with its icon, screenshot or avatar, or with coloured initials. Your browser loads the images, as on the WordPress screens; the server makes no request for them.
* Plugins and themes: a bar shows how many sites use each one, and the badges say on how many sites and to which version.
* The overview becomes a cockpit: five tiles, what needs attention now, a map of the whole network, network health, the most used plugins and the recent changes.
* The Alerts screen opens on one card per rule; a click filters the table, a second click removes the filter.
* The panels of sites, plugins, themes and accounts have an illustrated header, three key figures and sections.
* The network dashboard widget shows five tiles with icons and the three most severe alert rules.
```

`CHANGELOG.md`, sous le titre :

```markdown
## [2.1.0] - <date du jour, AAAA-MM-JJ>

### Refonte visuelle
- Vignettes devant chaque nom : icône du site (relevée par l'analyse, colonne `icon_url`, schéma 6, sans analyse complète à la mise à niveau), icône et bannière des extensions (transient `update_plugins`), capture des thèmes, avatar des comptes (si les avatars sont activés). Sans image, des initiales sur un aplat de couleur stable. Le serveur ne fait aucune nouvelle requête : le navigateur charge les images, comme les écrans de WordPress.
- Tableaux illustrés : barre proportionnelle du nombre de sites (Extensions, Thèmes), pastilles qui disent le nombre de sites (« Activée · 9 sites ») et la version visée (« → 5.8 »).
- Vue d'ensemble en cockpit : cinq tuiles avec icône (mini-courbe des avertissements sur 30 jours), « À traiter maintenant », carte du réseau (`GET /overview/map`, 2 000 cases au plus, en cache), santé du réseau, extensions les plus utilisées, derniers changements avec leur pastille, ligne d'analyse.
- Alertes : une carte par règle, de la plus grave à la moins grave ; un clic filtre le tableau, un second clic ou la pastille retire le filtre ; la carte des mises à jour ouvre aussi Extensions.
- Panneaux du site, d'une extension, d'un thème et d'un compte : en-tête illustré, trois chiffres clés, détail en sections (part du réseau, sites avec alerte, jauge de stockage, capture du thème actif). Bouton « Réanalyser » dans la fiche d'un site.
- Widget du tableau de bord réseau : cinq tuiles avec icône et les trois cartes « À traiter maintenant ».
- Le texte de confidentialité et le readme nomment WordPress.org et Gravatar.
```

Run: `npm run readme:check && npm run version:check`
Expected: PASS.

- [ ] **Step 6: Final checks on the real package**

Run: `make lint && WP_PHPUNIT__TESTS_CONFIG=/tmp/msradar-wp21-tests-config.php bin/test.sh && npx wp-scripts test-unit-js`
Expected: PASS.

Run: `export WP_ENV_PORT=8890 WP_ENV_TESTS_PORT=8891 WP_BASE_URL=http://localhost:8890 && make plugin-check`
Expected: aucune erreur ni avertissement.

Run: `make dist && make dist-wporg && ls dist/ dist/wporg/`
Expected: `multisite-radar-2.1.0.zip` dans les deux dossiers.

- [ ] **Step 7: Commit**

```bash
git add tests/e2e readme.txt CHANGELOG.md multisite-radar.php package.json package-lock.json .wordpress-org languages
git commit -m "chore: release 2.1.0"
```

---

## Après le plan (hors exécution)

Le contrôleur propose à l'utilisateur, chacun sur son accord explicite, et lance lui-même ce qui est accepté :
1. fusion en avance rapide de `v2.1` dans `main`, push de `main` seul et suivi de la CI ;
2. si la CI est verte, recette en production (les écrans à 1440 et 782 px, le widget, le guide de confidentialité, un réseau de plusieurs centaines de sites pour la carte) ;
3. après la recette, tag annoté `v2.1.0`, push du tag, puis `make release`.
