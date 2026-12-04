#!/usr/bin/env bash
# Régénère languages/multisite-radar.pot, fusionne les .po, vérifie qu'aucune chaîne n'est sans traduction,
# puis compile les fichiers chargés par WordPress (.mo, .l10n.php, .json). Requiert WP-CLI et un build à jour.
#
# Le JS est lu dans build/ : les traductions JS sont associées au fichier compilé que WordPress charge, et
# DataViews, embarqué dans les bundles, y apporte ses propres textes (domaine « default »). Ils sont extraits
# avec ceux du plugin ; Admin\Assets les recopie dans le domaine « default » au chargement de la page.
set -euo pipefail
cd "$(dirname "$0")/.."

fail() {
	echo "$*" >&2
	exit 1
}

WP_BIN="$(command -v wp)" || fail "WP-CLI est requis (https://wp-cli.org)."
[ -f build/admin/sites.js ] || fail "build/ absent : lancer « npm run build » d'abord."

# Les bundles font environ 2 Mo : le parseur JS de WP-CLI dépasse la limite de mémoire par défaut.
wp_cli() { php -d memory_limit=4G "$WP_BIN" "$@"; }

POT=languages/multisite-radar.pot
mkdir -p languages
JS_POT="$(mktemp)"
PREVIOUS_POT="$(mktemp)"
trap 'rm -f "$JS_POT" "$PREVIOUS_POT"' EXIT
[ ! -f "$POT" ] || cp "$POT" "$PREVIOUS_POT"

# Textes du JS compilé, quel que soit leur domaine, puis PHP et block.json du plugin, fusionnés.
wp_cli i18n make-pot . "$JS_POT" --include=build --exclude=dist,node_modules --ignore-domain --skip-php --skip-block-json --skip-theme-json --skip-audit --quiet
wp_cli i18n make-pot . "$POT" --slug=multisite-radar --domain=multisite-radar --skip-js --merge="$JS_POT" \
	--exclude=src,node_modules,vendor,tests,dist,docs,bin,artifacts,languages --skip-audit --quiet

# Seule la date de création a changé : l'ancien catalogue est gardé, pour qu'un build ne modifie pas l'arbre.
without_date() { grep -v '^"POT-Creation-Date: ' "$1" || true; }
if [ -s "$PREVIOUS_POT" ] && [ "$(without_date "$PREVIOUS_POT")" = "$(without_date "$POT")" ]; then
	cp "$PREVIOUS_POT" "$POT"
fi

# WP-CLI 3 réécrit la date de révision de chaque .po : même règle que pour le catalogue.
PREVIOUS_PO="$(mktemp -d)"
trap 'rm -rf "$JS_POT" "$PREVIOUS_POT" "$PREVIOUS_PO"' EXIT
cp languages/multisite-radar-*.po "$PREVIOUS_PO/" 2>/dev/null || true
wp_cli i18n update-po "$POT" languages/ --quiet
without_revision() { grep -v '^"PO-Revision-Date: ' "$1" || true; }
for po in languages/multisite-radar-*.po; do
	previous="$PREVIOUS_PO/$(basename "$po")"
	if [ -f "$previous" ] && [ "$(without_revision "$previous")" = "$(without_revision "$po")" ]; then
		cp "$previous" "$po"
	fi
done

# Une chaîne sans traduction a un msgstr vide qui n'est pas suivi d'une ligne de continuation.
missing=0
for po in languages/multisite-radar-*.po; do
	[ -e "$po" ] || continue
	count="$(awk '
		pending && !/^"/ { missing++ }
		{ pending = 0 }
		/^msgstr(\[[0-9]+\])? ""$/ { pending = 1 }
		END { if (pending) missing++; print missing + 0 }
	' "$po")"
	fuzzy="$(grep -c '^#, .*fuzzy' "$po" || true)"
	if [ "$count" != 0 ] || [ "$fuzzy" != 0 ]; then
		echo "$po : $count chaîne(s) sans traduction, $fuzzy à revoir (fuzzy)." >&2
		missing=1
	fi
done
[ "$missing" = 0 ] || fail "Traduire ces chaînes dans le .po, puis relancer « make i18n »."

rm -f languages/*.mo languages/*.l10n.php languages/*.json
wp_cli i18n make-mo languages/ --quiet
wp_cli i18n make-php languages/ --quiet
# WP-CLI 3 ne retire plus les chaînes JS du .po (son option --no-purge a disparu).
wp_cli i18n make-json languages/ --quiet
echo "Traductions compilées dans languages/ : $(find languages -name '*.json' | wc -l | tr -d ' ') fichiers JSON, $(find languages -name '*.mo' | wc -l | tr -d ' ') .mo."
