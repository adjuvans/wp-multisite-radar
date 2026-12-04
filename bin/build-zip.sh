#!/usr/bin/env bash
# ==============================================================================
# Fabrique un paquet installable : contrôle des versions, build, traductions
# compilées, dossier du paquet (bin/package.sh), ZIP et son sha256.
#
#   bin/build-zip.sh adjuvans   dist/multisite-radar/ et dist/multisite-radar-X.Y.Z.zip,
#                               publiés sur repo.adjuvans.fr par bin/release.sh
#   bin/build-zip.sh wporg      dist/wporg/multisite-radar/ et son ZIP, pour
#                               WordPress.org (workflow wporg-deploy.yml)
#
# Le ZIP contient un seul dossier, multisite-radar/ : WordPress installe et met
# à jour le plugin sous ce nom, quel que soit celui du dépôt Git.
# ==============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SLUG="multisite-radar"

# shellcheck source=bin/lib/colors.sh
source "$ROOT/bin/lib/colors.sh"

CHANNEL="${1:-}"
case "$CHANNEL" in
	adjuvans) DIST="$ROOT/dist" ;;
	wporg) DIST="$ROOT/dist/wporg" ;;
	*) die "Usage : bin/build-zip.sh adjuvans|wporg" ;;
esac

cd "$ROOT"
step "Versions"
npm run --silent version:check
VERSION="$(sed -n "s/^define( 'MSRADAR_VERSION', '\([^']*\)' );$/\1/p" "$SLUG.php")"
[[ -n "$VERSION" ]] || die "MSRADAR_VERSION introuvable dans $SLUG.php."
ZIP="$DIST/$SLUG-$VERSION.zip"

step "Build"
npm run --silent build
step "Traductions"
bin/i18n.sh

step "Paquet $CHANNEL"
rm -f "$DIST/$SLUG"-*.zip "$DIST/$SLUG"-*.zip.sha256
bin/package.sh "$CHANNEL" "$DIST/$SLUG"

step "Archive ${ZIP#"$ROOT"/}"
if command -v zip >/dev/null 2>&1; then
	(cd "$DIST" && zip -qrX "$(basename "$ZIP")" "$SLUG")
else
	(cd "$DIST" && python3 -m zipfile -c "$(basename "$ZIP")" "$SLUG")
fi
# Empreinte avec le seul nom de fichier : « sha256sum -c » marche à côté du ZIP.
if command -v sha256sum >/dev/null 2>&1; then
	(cd "$DIST" && sha256sum "$(basename "$ZIP")" > "$(basename "$ZIP").sha256")
else
	(cd "$DIST" && shasum -a 256 "$(basename "$ZIP")" > "$(basename "$ZIP").sha256")
fi

ok "$SLUG $VERSION ($CHANNEL) : ${ZIP#"$ROOT"/} ($(du -h "$ZIP" | cut -f1)) et son .sha256"
