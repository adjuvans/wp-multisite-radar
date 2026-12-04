#!/usr/bin/env bash
# ==============================================================================
# Copie les fichiers du plugin dans un dossier de paquet, pour l'un des deux
# canaux de distribution, puis contrôle le résultat.
#
#   bin/package.sh adjuvans <dossier>   paquet du dépôt repo.adjuvans.fr : avec
#                                       includes/Updates/ et l'en-tête Update URI
#   bin/package.sh wporg <dossier>      paquet WordPress.org : sans l'un ni
#                                       l'autre, WordPress.org refusant qu'un
#                                       plugin se mette à jour ailleurs
#
# Copie l'arbre tel qu'il est (build/ et languages/ compris) : bin/build-zip.sh
# compile avant, make plugin-check se contente du build. Le dossier est vidé
# d'abord. Toute entrée racine hors de ALLOWED fait échouer : à exclure dans
# .distignore.
# ==============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SLUG="multisite-radar"
ALLOWED=(LICENSE build includes languages "$SLUG.php" readme.txt uninstall.php)

# shellcheck source=bin/lib/colors.sh
source "$ROOT/bin/lib/colors.sh"

CHANNEL="${1:-}"
DEST="${2:-}"
case "$CHANNEL" in
	adjuvans | wporg) ;;
	*) die "Usage : bin/package.sh adjuvans|wporg <dossier>" ;;
esac
[[ -n "$DEST" ]] || die "Usage : bin/package.sh adjuvans|wporg <dossier>"
[[ -f "$ROOT/build/admin/sites.js" ]] || die "build/ absent : lancez npm run build."

rm -rf "$DEST"
mkdir -p "$DEST"
rsync -a --exclude-from="$ROOT/.distignore" "$ROOT/" "$DEST/"

extra=()
for entry in "$DEST"/* "$DEST"/.[!.]*; do
	[[ -e "$entry" ]] || continue
	name="${entry##*/}"
	[[ " ${ALLOWED[*]} " == *" $name "* ]] || extra+=("$name")
done
(( ${#extra[@]} == 0 )) || die "Entrées inattendues dans le paquet (à exclure dans .distignore) : ${extra[*]}"

if [[ "$CHANNEL" == wporg ]]; then
	rm -rf "$DEST/includes/Updates"
	sed -i.bak '/^ \* Update URI:/d' "$DEST/$SLUG.php"
	rm -f "$DEST/$SLUG.php.bak"
	# Le code PHP ne doit plus rien porter de l'updater. Les traductions (.po,
	# .mo, .l10n.php) gardent ses chaînes : sans code pour les appeler, elles ne
	# font rien.
	leftover="$(grep -rIl --include='*.php' --exclude-dir=languages -e 'Update URI' -e 'update_plugins_' -e 'repo\.adjuvans\.fr' "$DEST" || true)"
	[[ -z "$leftover" ]] || die "Le paquet WordPress.org contient encore l'updater : ${leftover//$DEST\//}"
else
	[[ -f "$DEST/includes/Updates/Updater.php" ]] || die "includes/Updates/Updater.php absent du paquet ADJUVANS."
	grep -q '^ \* Update URI:' "$DEST/$SLUG.php" || die "En-tête Update URI absent de $SLUG.php."
fi
