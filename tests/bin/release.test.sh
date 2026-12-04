#!/usr/bin/env bash
# ==============================================================================
# Tests des paquets (bin/package.sh) et de la publication (bin/release.sh).
# Lancé par make test-release, après un build.
#
# La publication est testée dans un bac à sable : une copie de bin/ et des
# images dans un dépôt Git jetable, avec un faux paquet, contre un serveur FTP
# local (pyftpdlib). Sans lftp ni pyftpdlib (apt install lftp
# python3-pyftpdlib), cette partie est sautée. Le mot de passe du faux compte
# contient « & » : lftp met alors ses URL entre guillemets.
# ==============================================================================
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=tests/bin/assert.sh
source "$ROOT/tests/bin/assert.sh"

TMPD="$(mktemp -d)"
SERVER=""
trap '[[ -z "$SERVER" ]] || kill "$SERVER" 2>/dev/null; rm -rf "$TMPD"' EXIT

echo "▸ Paquet ADJUVANS"
out="$("$ROOT/bin/package.sh" adjuvans "$TMPD/adjuvans/multisite-radar" 2>&1)"; assert_eq "adjuvans : succès" 0 "$?"
assert_ok "adjuvans : updater présent" test -f "$TMPD/adjuvans/multisite-radar/includes/Updates/Updater.php"
assert_contains "adjuvans : en-tête Update URI" "$(cat "$TMPD/adjuvans/multisite-radar/multisite-radar.php")" '^ \* Update URI: +https://repo\.adjuvans\.fr/wp-multisite-radar/$'
assert_eq "adjuvans : entrées racine" "LICENSE build includes languages multisite-radar.php readme.txt uninstall.php" \
	"$(find "$TMPD/adjuvans/multisite-radar" -mindepth 1 -maxdepth 1 -printf '%f\n' | LC_ALL=C sort | tr '\n' ' ' | sed 's/ $//')"

echo "▸ Paquet WordPress.org"
out="$("$ROOT/bin/package.sh" wporg "$TMPD/wporg/multisite-radar" 2>&1)"; assert_eq "wporg : succès" 0 "$?"
assert_ko "wporg : pas d'updater" test -e "$TMPD/wporg/multisite-radar/includes/Updates"
assert_lacks "wporg : pas d'en-tête Update URI" "$(cat "$TMPD/wporg/multisite-radar/multisite-radar.php")" 'Update URI'
assert_contains "wporg : le reste de l'en-tête" "$(cat "$TMPD/wporg/multisite-radar/multisite-radar.php")" '^ \* Network: +true$'
assert_eq "wporg : même fichiers hors updater" \
	"$(cd "$TMPD/adjuvans/multisite-radar" && find . -type f ! -path './includes/Updates/*' | sort)" \
	"$(cd "$TMPD/wporg/multisite-radar" && find . -type f | sort)"
# Le paquet WordPress.org doit pouvoir démarrer sans includes/Updates/.
if command -v php >/dev/null 2>&1; then
	assert_ok "wporg : PHP valide" php -l "$TMPD/wporg/multisite-radar/multisite-radar.php"
fi

if ! command -v lftp >/dev/null 2>&1 || ! python3 -c 'import pyftpdlib' 2>/dev/null; then
	echo "⚠ release : lftp ou pyftpdlib absent (apt install lftp python3-pyftpdlib), publication non testée"
	assert_done "release"
	exit 0
fi

# ------------------------------------------------------------------------------
# Bac à sable de publication
# ------------------------------------------------------------------------------
V="9.8.7-rc.1"
BOX="$TMPD/box"
mkdir -p "$BOX/bin" "$BOX/.wordpress-org" "$BOX/dist/multisite-radar"
cp -R "$ROOT/bin/release.sh" "$ROOT/bin/repo.htaccess" "$ROOT/bin/lib" "$BOX/bin/"
cp "$ROOT"/.wordpress-org/{icon-128x128,icon-256x256,banner-772x250,banner-1544x500}.png "$BOX/.wordpress-org/"
printf "<?php\n/**\n * Plugin Name: Multisite Radar\n * Update URI:  https://repo.adjuvans.fr/wp-multisite-radar/\n */\ndefine( 'MSRADAR_VERSION', '%s' );\n" "$V" > "$BOX/dist/multisite-radar/multisite-radar.php"
(cd "$BOX/dist" && python3 -m zipfile -c "multisite-radar-$V.zip" multisite-radar && sha256sum "multisite-radar-$V.zip" > "multisite-radar-$V.zip.sha256")
printf '{\n\t"slug": "multisite-radar",\n\t"version": "%s"\n}\n' "$V" > "$BOX/dist/releases.json"
git -C "$BOX" init -q
git -C "$BOX" -c user.name=t -c user.email=t@t add -A
git -C "$BOX" -c user.name=t -c user.email=t@t commit -qm box
git -C "$BOX" tag "v$V"

FTP="$TMPD/ftp"
mkdir -p "$FTP/www"
PORT="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
python3 - "$FTP" "$PORT" > "$TMPD/ftpd.log" 2>&1 <<'PY' &
import sys
from pyftpdlib.authorizers import DummyAuthorizer
from pyftpdlib.handlers import FTPHandler
from pyftpdlib.servers import FTPServer
auth = DummyAuthorizer()
auth.add_user("release@test", "p&w", sys.argv[1], perm="elradfmwMT")
FTPHandler.authorizer = auth
FTPServer(("127.0.0.1", int(sys.argv[2])), FTPHandler).serve_forever()
PY
SERVER=$!
for _ in $(seq 50); do
	(exec 3<> "/dev/tcp/127.0.0.1/$PORT") 2>/dev/null && break
	sleep 0.1
done

cat > "$TMPD/env" <<EOF
REPO_PROTOCOL=ftp
REPO_HOST=127.0.0.1
REPO_USER=release@test
REPO_PASS='p&w'
REPO_PORT=$PORT
REPO_PATH=/www/wp-multisite-radar/
EOF
# run <réponse au « oui »> <arguments...>
run() {
	local answer="$1"
	shift
	MSRADAR_RELEASE_ENV="$TMPD/env" MSRADAR_RELEASE_PUBLIC_URL='' NO_COLOR=1 "$BOX/bin/release.sh" "$@" <<< "$answer" 2>&1
}
tree() { (cd "$FTP" && find . | sort); }
REPO="$FTP/www/wp-multisite-radar"

echo "▸ Dépôt absent"
before="$(tree)"
out="$(run oui)"; assert_eq "publication sans dépôt : échec" 1 "$?"
assert_contains "publication sans dépôt : piste make release-init" "$out" "make release-init"
out="$(run oui --init --dry-run)"; assert_eq "init simulé : succès" 0 "$?"
assert_eq "init simulé : rien écrit" "$before" "$(tree)"

echo "▸ Création du dépôt"
out="$(run non --init)"; assert_eq "init refusé : échec" 1 "$?"
assert_eq "init refusé : rien écrit" "$before" "$(tree)"
out="$(run oui --init)"; assert_eq "init : succès" 0 "$?"
assert_eq "init : .htaccess posé" "$(cat "$BOX/bin/repo.htaccess")" "$(cat "$REPO/.htaccess" 2>/dev/null)"
out="$(run oui --init)"; assert_eq "init relancé : échec (dossier existant)" 1 "$?"
sed 's#^REPO_PATH=.*#REPO_PATH=/#' "$TMPD/env" > "$TMPD/env-root"
out="$(MSRADAR_RELEASE_ENV="$TMPD/env-root" MSRADAR_RELEASE_PUBLIC_URL='' NO_COLOR=1 "$BOX/bin/release.sh" --init <<< oui 2>&1)"
assert_eq "init à la racine du compte : succès" 0 "$?"
assert_ok "init à la racine du compte : .htaccess posé" test -f "$FTP/.htaccess"
rm "$FTP/.htaccess"

echo "▸ Garde-fous"
before="$(tree)"
out="$(run oui --dry-run)"; assert_eq "simulation : succès" 0 "$?"
assert_contains "simulation : ordre d'envoi, releases.json en dernier" "$out" "dist/multisite-radar-$V\.zip dist/multisite-radar-$V\.zip\.sha256 .* dist/releases\.json$"
assert_lacks "simulation : mot de passe masqué" "$out" 'p&w'
assert_eq "simulation : rien écrit" "$before" "$(tree)"
out="$(run non)"; assert_eq "publication refusée : échec" 1 "$?"
assert_eq "publication refusée : rien écrit" "$before" "$(tree)"

touch "$BOX/untracked"
out="$(run oui)"; assert_eq "arbre sale : échec" 1 "$?"
assert_contains "arbre sale : motif" "$out" "non commitées"
out="$(run oui --dry-run)"; assert_eq "arbre sale en simulation : succès" 0 "$?"
assert_contains "arbre sale en simulation : averti" "$out" "Publication réelle refusée"
rm "$BOX/untracked"

git -C "$BOX" tag -d "v$V" >/dev/null
out="$(run oui)"; assert_eq "sans tag : échec" 1 "$?"
assert_contains "sans tag : motif" "$out" "tag v$V"
git -C "$BOX" tag "v$V"

cp "$BOX/dist/releases.json" "$TMPD/releases.json"
sed -i 's/"version": ".*"/"version": "0.0.1"/' "$BOX/dist/releases.json"
out="$(run oui)"; assert_eq "releases.json décalé : échec" 1 "$?"
assert_contains "releases.json décalé : motif" "$out" "n'annonce pas la version $V"
cp "$TMPD/releases.json" "$BOX/dist/releases.json"

cp "$BOX/dist/multisite-radar-$V.zip.sha256" "$TMPD/sha"
echo "0000  multisite-radar-$V.zip" > "$BOX/dist/multisite-radar-$V.zip.sha256"
out="$(run oui)"; assert_eq "sha256 faux : échec" 1 "$?"
cp "$TMPD/sha" "$BOX/dist/multisite-radar-$V.zip.sha256"
assert_eq "garde-fous : rien écrit" "$before" "$(tree)"

echo "▸ Publication"
out="$(run oui)"; assert_eq "publication : succès" 0 "$?"
for f in "multisite-radar-$V.zip" "multisite-radar-$V.zip.sha256" icon-128x128.png icon-256x256.png banner-772x250.png banner-1544x500.png releases.json; do
	assert_ok "publication : $f" test -f "$REPO/$f"
done
assert_ok "publication : ZIP intact" cmp "$BOX/dist/multisite-radar-$V.zip" "$REPO/multisite-radar-$V.zip"
assert_eq "publication : releases.json envoyé en dernier" "releases.json" \
	"$(grep -oE 'STOR [^ ]+' "$TMPD/ftpd.log" | tail -n1 | sed 's#.*/##')"

assert_done "release"
