# Publication par le dépôt ADJUVANS — décisions

Date : 2026-12-04. Version livrée : 2.0.0-rc.3. Procédure d'usage : `docs/release.md`.

## Demande

Reprendre très largement le processus de déploiement et de release de `adjuvans/wp-theodia`.

## Décisions de l'utilisateur

1. Il n'y a plus de déploiement sur des sites (ni test ni prod). Le plugin s'installe à plusieurs endroits. On publie seulement sur `repo.adjuvans.fr/wp-multisite-radar/`, et les sites se mettent à jour d'eux-mêmes.
2. Le back-office du plugin a un bouton qui force la recherche de mises à jour.
3. WordPress.org reste possible (option C) : il faut deux paquets, et le slug ne doit pas commencer par `wp-`. Le slug `multisite-radar` remplit déjà cette condition.
4. Toutes les versions sont publiées, y compris les pré-versions.

## Ce qui est repris de wp-theodia

- `make release` : il construit le paquet, écrit `releases.json` à partir de `readme.txt`, puis envoie avec lftp le ZIP, le `.sha256`, les icônes et les bannières, et `releases.json` en dernier. Il demande la confirmation « oui » et accepte `DRY=1`.
- Le `.env` lu comme un script shell, avec un bloc `REPO_*` et la cible `make env` ; les mots de passe ne sont jamais exportés et sont masqués dans les URL.
- `bin/lib/colors.sh`, l'aide de `make` en sections et le `.htaccess` du dépôt.
- `releases.json` lu par l'auto-updater, la modale « Voir les détails », le lien « Rechercher les mises à jour » dans la ligne du plugin et un interrupteur par constante.
- Les tests des scripts contre un FTP local (pyftpdlib), avec `tests/bin/assert.sh`.

## Ce qui diffère, et pourquoi

| wp-theodia | Multisite Radar | Raison |
|---|---|---|
| `deploy-dev`, `deploy-prod`, bascule, retour arrière, verrous | rien | décision 1 : pas de site à déployer |
| `pre_set_site_transient_update_plugins` | en-tête `Update URI` + filtre `update_plugins_repo.adjuvans.fr` | API du cœur depuis 5.8 ; WordPress n'interroge plus WordPress.org pour ce slug, ce qui évite une collision avec un homonyme |
| constante `WPT_UPDATE_ENABLED` pour le build WordPress.org | paquet WordPress.org sans `includes/Updates/` ni `Update URI` (`bin/package.sh wporg`) | WordPress.org refuse même un updater désactivé ; Plugin Check porte sur ce paquet |
| `releases.json` versionné, écrit par PHP | `dist/releases.json` généré (`bin/release-json.mjs`), non versionné | il ne peut pas dériver, et l'outillage du dépôt est en Node |
| aucune vérification avant l'envoi | arbre propre, tag `vX.Y.Z` sur HEAD, `sha256` cohérent, relecture HTTP à la fin | ce qui part chez tous les sites est exactement ce qui est tagué |
| dossier du dépôt créé à la main | `make release-init` | pas de commande manuelle |
| CI seulement sur un tag (quota d'un dépôt privé) | CI sur chaque push, plus un lancement manuel | le dépôt est public, les minutes ne comptent pas |
| `ssl:verify-certificate no` en ftps | `REPO_VERIFY_CERT`, `yes` par défaut | sécurité par défaut |
| lien « Rechercher » seulement dans la ligne du plugin | ce lien, plus une carte « Mises à jour » dans Réglages (REST `GET /updates`, `POST /updates/check`) | décision 2 |

## Sécurité de l'updater

- `releases.json` est lu avec `wp_safe_remote_get`.
- Le paquet et les images doivent être servis en HTTPS, sous le dossier de `releases.json`.
- La version doit suivre la forme `x.y.z[-pré]`.
- Seul qui a le droit `update_plugins` (super-admin) voit l'état des mises à jour et peut forcer la recherche.
- Le texte de confidentialité et le readme signalent la requête.
