# Publier une version de Multisite Radar

Le plugin est distribué par le dépôt de releases ADJUVANS, `https://repo.adjuvans.fr/wp-multisite-radar/`. Les sites qui l'ont installé depuis ce dépôt se mettent à jour seuls : chaque version publiée, pré-versions comprises, leur est proposée. La publication sur WordPress.org reste prête, en sommeil (dernière section).

**Pour Claude : lire ce fichier à chaque demande de release, et suivre la checklist point par point.** Tag, push et `make release` ne se lancent qu'après l'accord explicite de l'utilisateur.

## Comment les sites se mettent à jour

- L'en-tête `Update URI: https://repo.adjuvans.fr/wp-multisite-radar/` de `multisite-radar.php` fait que WordPress n'interroge pas WordPress.org pour ce plugin. Il appelle à la place le filtre `update_plugins_repo.adjuvans.fr`.
- `includes/Updates/` répond à ce filtre :
  - `ReleaseFeed` lit `releases.json` et garde la réponse 12 heures pour tout le réseau, ou 1 heure après un échec ;
  - `Updater` la transmet à WordPress, alimente la modale « Voir les détails » (`plugins_api`) et propose la recherche immédiate ;
  - `UpdatesController` porte `GET /updates` et `POST /updates/check`.
- Le paquet annoncé doit être servi en HTTPS depuis le dossier de `releases.json` ; sinon il est refusé.
- WordPress contrôle deux fois par jour. Pour contrôler tout de suite :
  - « Rechercher les mises à jour maintenant », dans Multisite Radar > Réglages ;
  - ou « Rechercher les mises à jour », sous le plugin dans Réseau > Extensions.
- La mise à jour se fait ensuite dans Réseau > Mises à jour, en un clic, ou automatiquement si les mises à jour automatiques sont activées pour le plugin.
- Dans `wp-config.php` :
  - `define( 'MSRADAR_UPDATES', false );` coupe la recherche sur une installation ;
  - `define( 'MSRADAR_UPDATE_URL', 'https://…/releases.json' );` pointe vers un dépôt de test.

Le ZIP contient un seul dossier, `multisite-radar/`. WordPress installe et met à jour le plugin sous ce nom, qui sera aussi son slug sur WordPress.org.

## Mise en place (une fois)

1. Outils locaux : `lftp`, `zip` (sinon Python), WP-CLI, et pour `make test-release` : `python3-pyftpdlib`.
2. Accès : `make env` crée `.env` (droits 600) à partir de `.env.example`. Ensuite, remplir le bloc `REPO_*`. Le compte FTP est celui de `repo.adjuvans.fr`, le même que pour wp-theodia ; le dossier est différent.
   - `REPO_PATH` est relatif à la racine du compte. Il désigne le dossier que sert `https://repo.adjuvans.fr/wp-multisite-radar/`. On écrit `/` si le compte s'ouvre directement dessus.
   - En sftp, `REPO_PASS` peut rester vide (agent SSH ou `~/.ssh/config`).
   - Un mot de passe avec `$`, une espace, `#`, `"` ou `'` s'écrit entre apostrophes.
   - repo.adjuvans.fr est chez o2switch : `REPO_PROTOCOL=ftps` et `REPO_HOST=saga.o2switch.net`, le nom du certificat (`ftp.decy8378.odns.fr` ne figure pas dedans). Le serveur n'envoie pas l'intermédiaire Let's Encrypt, d'où `REPO_CA_FILE=bin/certs/lets-encrypt-yr1.pem` (valable jusqu'en 2028). Le compte `wp-multisite-radar@repo.adjuvans.fr` s'ouvre directement sur le dossier du dépôt : `REPO_PATH=/`.
3. Dossier du dépôt : `make release-init DRY=1`, puis `make release-init` (demande « oui »).
   - La cible crée `REPO_PATH`, dont le parent doit exister.
   - Elle y pose `bin/repo.htaccess` sous le nom `.htaccess` : pas de listing, seuls les ZIP, JSON, images et sha256 sont servis.
   - Pour une mise à jour du `.htaccess`, passer par `lftp`.

## Checklist d'une version

1. **Contrôles**, avec wp-env démarré. Si le port 8888 est pris : `export WP_ENV_PORT=8890 WP_ENV_TESTS_PORT=8891 WP_BASE_URL=http://localhost:8890`.

   ```bash
   make check            # lint (dont shellcheck et le readme) + PHPUnit + Vitest
   make e2e              # Playwright
   make plugin-check     # paquet WordPress.org : zéro erreur, zéro avertissement
   make test-release     # paquets et publication contre un FTP local
   ```

   Lancer aussi `bin/e2e.sh` (WP-CLI de bout en bout ; variables `E2E_DB_*`). Avant une version majeure : `make bench`, résultats dans `docs/benchmarks.md`.
2. **« Tested up to »** : la dernière version majeure publiée de WordPress (`https://api.wordpress.org/core/version-check/1.7/`). Plugin Check en CI échoue quand le readme n'a pas suivi.
3. **Traductions** : `make i18n`, traduire les nouvelles chaînes dans `languages/multisite-radar-fr_FR.po`, relancer `make i18n`.
4. **Version** : `make version VERSION=x.y.z` (constante, en-tête, `readme.txt`, `package.json` et lock). Ensuite :
   - `CHANGELOG.md`, en français ;
   - dans `readme.txt`, l'entrée du journal, en anglais. Elle devient l'onglet « Changelog » de la modale « Voir les détails » ;
   - l'« Upgrade Notice » si la mise à jour demande une action.
5. **Captures**, si l'interface a changé, **après** la version : `npm run screenshots:seed && npm run screenshots`. Si l'identité visuelle a changé : `npm run wporg:assets`. L'icône et la bannière de `.wordpress-org/` sont aussi celles du dépôt ADJUVANS.
6. **Commit, tag et push** : un commit, puis le tag annoté `vx.y.z` sur ce commit. Pousser `main`, puis le tag, et attendre la CI verte sur `main`.
7. **Publication** :

   ```bash
   make release DRY=1    # paquet réel, connexion, liste du dossier distant ; rien n'est envoyé
   make release          # demande « oui »
   ```

   `make release` enchaîne les étapes suivantes :
   - il construit le paquet ADJUVANS (`make dist`) : contrôle des versions, build, traductions, `dist/multisite-radar/`, ZIP et `.sha256` ;
   - il écrit `dist/releases.json` à partir de `readme.txt` et de l'en-tête (`bin/release-json.mjs`) ;
   - il envoie le ZIP, son `.sha256`, les icônes et les bannières, puis `releases.json` **en dernier**. Ainsi, un site ne voit jamais annoncée une version dont le ZIP n'est pas en ligne.

   L'envoi est refusé dans ces cas :
   - l'arbre Git n'est pas propre ;
   - HEAD ne porte pas le tag `vx.y.z` de la version ;
   - `releases.json` n'annonce pas la version du paquet ;
   - le ZIP ne correspond plus à son `.sha256`.

   À la fin, le script relit `releases.json` en HTTP, comme le feront les sites.
8. **Vérification** : sur un site, « Rechercher les mises à jour maintenant » doit annoncer la version, puis la mise à jour doit s'installer depuis Réseau > Mises à jour.

## Retour arrière

Il n'y a pas de dépublication : on publie une version plus récente qui corrige. Un site déjà mis à jour ne redescend pas tout seul. Pour revenir en arrière sur un site, réinstaller l'ancien ZIP, resté dans le dépôt, depuis Extensions > Ajouter > Téléverser.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| `Publication refusée : l'arbre Git contient des modifications` | fichiers non commités. Un `make dist` ne doit rien modifier : si les traductions changent, les committer |
| `Publication refusée : HEAD ne porte pas le tag` | tag absent ou posé sur un autre commit |
| `Échec du transfert` dès `cd` | `REPO_PATH` inexistant (`make release-init`) ou chemin absolu au lieu de relatif |
| `Login failed` / `Access failed` | utilisateur ou mot de passe faux, clé SSH absente de l'agent |
| `Certificate verification` / `issuer is unknown` | `REPO_HOST` différent du nom du certificat, ou intermédiaire non envoyé par le serveur : `REPO_CA_FILE` (télécharger l'intermédiaire depuis l'URL « CA Issuers » du certificat) |
| `Le .env ne se lit pas comme un script shell` | mot de passe à caractères spéciaux sans apostrophes |
| `releases.json annonce « … » au lieu de …` après l'envoi | `REPO_PATH` n'est pas le dossier servi par l'URL publique, ou un cache intermédiaire : vérifier l'URL dans un navigateur |
| Un site ne voit pas la nouvelle version | réponse en cache (12 h) : « Rechercher les mises à jour maintenant » ; sinon l'erreur affichée par la carte « Mises à jour » |
| `lftp n'est pas installé` | `apt install lftp` / `brew install lftp` |

## WordPress.org (en sommeil)

Le paquet WordPress.org (`make dist-wporg`, `dist/wporg/`) n'a ni `includes/Updates/` ni l'en-tête `Update URI`, que WordPress.org refuse. `bin/package.sh` vérifie qu'aucun fichier PHP n'en garde trace, et c'est ce paquet que Plugin Check contrôle, en CI comme avec `make plugin-check`.

Le slug `multisite-radar` est libre et ne commence pas par `wp-` (préfixe refusé par WordPress.org). Seul le dépôt GitHub et le dossier du dépôt de releases portent `wp-multisite-radar`.

### Soumission (une fois)

1. Connecté à WordPress.org avec le compte `adjuvans`, `make dist-wporg`, puis envoyer `dist/wporg/multisite-radar-x.y.z.zip` sur <https://wordpress.org/plugins/developers/add/>. Vérifier que le slug proposé est `multisite-radar`.
2. L'équipe de revue répond par e-mail (plugins@wordpress.org), en général sous quelques semaines. Corriger, puis renvoyer un zip depuis la même page.
3. Une fois le plugin accepté :
   - le dépôt SVN `https://plugins.svn.wordpress.org/multisite-radar/` est ouvert au compte `adjuvans` ;
   - ajouter `cyrilledegourcy` comme committer (onglet « Advanced », section « Committers ») ;
   - pour faire passer les sites ADJUVANS sur WordPress.org, publier une dernière version ADJUVANS dont l'en-tête n'a plus d'`Update URI`. WordPress les mettra ensuite à jour depuis WordPress.org.

Note pour l'équipe de revue, à coller dans le formulaire ou la première réponse :

> Notes for the review team:
> - The 1.x aliases (`rdc_network_sites_menu()` and the `[network_sites_menu]` shortcode) are registered only after a migration from Network Plugin Utilities 1.x, and kept for backward compatibility.
> - `Menu::ICON` is the base64 encoding of `bin/wporg-assets/menu-icon.svg`, readable in the public repository.
> - `load_plugin_textdomain()` is intentional: the plugin ships its compiled translations in `languages/` until WordPress.org language packs exist.
> - Direct database queries are limited to a few files and each one is justified in place with a `phpcs:ignore` comment.

### Publier une version dans le SVN

1. Une fois : dans GitHub, Settings > Secrets and variables > Actions, créer `SVN_USERNAME` (`adjuvans`) et `SVN_PASSWORD` (mot de passe SVN, profil WordPress.org, onglet « Account & Security »). L'environnement `wordpress.org` peut exiger une approbation (Settings > Environments).
2. Actions > « Deploy to WordPress.org » > Run workflow, avec le tag `vx.y.z`. Lancer d'abord avec « Simulate only » coché et lire le journal, puis relancer avec la case décochée.
3. Vérifier <https://wordpress.org/plugins/multisite-radar/> : version, bannière, icône, captures.

Le workflow construit le paquet par `make dist-wporg`. Il refuse une pré-version et un tag qui n'est pas la version du plugin.

### Traductions

Elles se font sur <https://translate.wordpress.org/projects/wp-plugins/multisite-radar/>, où un éditeur de traduction (PTE) peut importer `languages/multisite-radar-fr_FR.po`. Tant qu'aucun paquet de langue n'existe, WordPress charge les traductions livrées dans `languages/`.
