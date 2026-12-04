#!/usr/bin/env bash
# ==============================================================================
# Publie la version construite sur le dépôt de releases ADJUVANS
# (repo.adjuvans.fr/wp-multisite-radar/), que les sites installés interrogent
# pour se mettre à jour (includes/Updates/).
#
#   bin/release.sh [--dry-run]          ZIP, sha256, images, puis releases.json
#   bin/release.sh --init [--dry-run]   crée le dossier du dépôt et y pose son
#                                       .htaccess (bin/repo.htaccess), une fois
#
# Part de ce que « make release » vient de produire : dist/multisite-radar/,
# son ZIP et dist/releases.json. releases.json passe en dernier : les sites ne
# doivent jamais voir annoncée une version dont le ZIP n'est pas en ligne.
#
# Accès lus dans .env : REPO_PROTOCOL, REPO_HOST, REPO_USER, REPO_PASS,
# REPO_PORT, REPO_PATH, REPO_VERIFY_CERT, REPO_CA_FILE (voir .env.example et
# docs/release.md).
# MSRADAR_RELEASE_ENV désigne un autre fichier que .env, et une
# MSRADAR_RELEASE_PUBLIC_URL vide saute le contrôle HTTP final (tests).
#
# Une publication réelle demande de taper « oui », un arbre Git propre et un
# HEAD qui porte le tag vX.Y.Z de la version : ce qui part est exactement ce
# qui est tagué. --dry-run construit, se connecte, liste le dossier distant et
# affiche l'ordre d'envoi, sans rien écrire.
# ==============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SLUG="multisite-radar"
PAYLOAD="$ROOT/dist/$SLUG"
PUBLIC_URL="${MSRADAR_RELEASE_PUBLIC_URL-https://repo.adjuvans.fr/wp-multisite-radar/}"
ENV_FILE="${MSRADAR_RELEASE_ENV:-$ROOT/.env}"

# shellcheck source=bin/lib/colors.sh
source "$ROOT/bin/lib/colors.sh"

usage="Usage : bin/release.sh [--init] [--dry-run]"
ACTION=publish
DRY=0
for arg in "$@"; do
	case "$arg" in
		--dry-run) DRY=1 ;;
		--init) ACTION=init ;;
		*) die "Argument inconnu : $arg. $usage" ;;
	esac
done

# ------------------------------------------------------------------------------
# Prérequis, avant toute connexion
# ------------------------------------------------------------------------------
command -v lftp >/dev/null 2>&1 || die "lftp n'est pas installé (apt install lftp / brew install lftp)."
[[ -f "$ENV_FILE" ]] || die "Fichier .env absent. Créez-le avec make env puis renseignez le bloc REPO_*."

# Pré-contrôle muet : une erreur de syntaxe afficherait un fragment de la ligne
# fautive, donc peut-être d'un mot de passe.
if ! (cd "$ROOT" && bash -euc '. "$1"' _ "$ENV_FILE") >/dev/null 2>&1; then
	die "Le .env ne se lit pas comme un script shell. Un mot de passe contenant \$, espace, #, \" ou ' doit être entre apostrophes : REPO_PASS='a\$b c#d'. Une apostrophe s'écrit '\\'' : pour abc'def, REPO_PASS='abc'\\''def'."
fi
# Sans `set -a` : rien n'est exporté vers les processus enfants.
# shellcheck source=/dev/null
. "$ENV_FILE"

PROTOCOL="${REPO_PROTOCOL:-}"
HOST="${REPO_HOST:-}"
LOGIN="${REPO_USER:-}"
PASS="${REPO_PASS:-}"
PORT="${REPO_PORT:-}"
RPATH="${REPO_PATH:-}"
VERIFY_CERT="${REPO_VERIFY_CERT:-yes}"
CA_FILE="${REPO_CA_FILE:-}"

case "$PROTOCOL" in
	sftp | ftps | ftp) ;;
	'') die "REPO_PROTOCOL vide (attendu : sftp, ftps ou ftp)." ;;
	*) die "REPO_PROTOCOL invalide : « $PROTOCOL » (attendu : sftp, ftps ou ftp)." ;;
esac
[[ -n "$HOST" ]] || die "REPO_HOST vide."
[[ -n "$LOGIN" ]] || die "REPO_USER vide."
[[ -n "$RPATH" ]] || die "REPO_PATH vide (/ ou . si le compte s'ouvre directement sur le dossier du dépôt)."
if [[ "$PROTOCOL" != sftp && -z "$PASS" ]]; then
	die "REPO_PASS obligatoire en $PROTOCOL (seul sftp peut s'en passer, via clé SSH ou agent)."
fi
[[ -n "$PORT" ]] || { [[ "$PROTOCOL" == sftp ]] && PORT=22 || PORT=21; }
[[ "$PORT" =~ ^[0-9]+$ ]] || die "REPO_PORT non numérique : « $PORT »."
case "$VERIFY_CERT" in yes | no) ;; *) die "REPO_VERIFY_CERT doit valoir yes ou no." ;; esac
# Chemin relatif à la racine du dépôt Git, ou absolu.
[[ -z "$CA_FILE" || "$CA_FILE" == /* ]] || CA_FILE="$ROOT/$CA_FILE"
[[ -z "$CA_FILE" || -f "$CA_FILE" ]] || die "REPO_CA_FILE introuvable : $CA_FILE."

# Chemin relatif à la racine du compte, sans barre oblique de tête ni de fin ;
# « / » ou « . » : la racine du compte.
RPATH="${RPATH#"${RPATH%%[!/]*}"}"
RPATH="${RPATH%"${RPATH##*[!/]}"}"
[[ -n "$RPATH" ]] || RPATH="."

# ftps désigne le TLS explicite (AUTH TLS sur le port 21, celui des hébergeurs
# mutualisés) : lftp l'obtient par une URL ftp:// et ftp:ssl-force. Une URL
# ftps:// lui demanderait du TLS implicite (port 990).
if [[ "$PROTOCOL" == ftps ]]; then URL="ftp://$HOST"; else URL="$PROTOCOL://$HOST"; fi

# ------------------------------------------------------------------------------
# Fichiers à publier
# ------------------------------------------------------------------------------
if [[ "$ACTION" == publish ]]; then
	[[ -f "$PAYLOAD/$SLUG.php" ]] || die "Paquet absent : dist/$SLUG/. Lancez make release."
	VERSION="$(sed -n "s/^define( 'MSRADAR_VERSION', '\([^']*\)' );$/\1/p" "$PAYLOAD/$SLUG.php")"
	[[ -n "$VERSION" ]] || die "Version introuvable dans dist/$SLUG/$SLUG.php."
	grep -q '^ \* Update URI:' "$PAYLOAD/$SLUG.php" || die "dist/$SLUG/ est un paquet sans updater : seul le paquet ADJUVANS se publie ici."
	ZIP="dist/$SLUG-$VERSION.zip"
	# Ordre d'envoi : releases.json en dernier.
	FILES=(
		"$ZIP"
		"$ZIP.sha256"
		.wordpress-org/icon-128x128.png
		.wordpress-org/icon-256x256.png
		.wordpress-org/banner-772x250.png
		.wordpress-org/banner-1544x500.png
		dist/releases.json
	)
	for f in "${FILES[@]}"; do
		[[ -f "$ROOT/$f" ]] || die "Fichier à publier absent : $f. Lancez make release."
	done
	grep -qE "\"version\"[[:space:]]*:[[:space:]]*\"$VERSION\"" "$ROOT/dist/releases.json" \
		|| die "dist/releases.json n'annonce pas la version $VERSION. Lancez make release."
	(cd "$ROOT/dist" && sha256sum -c --quiet "$SLUG-$VERSION.zip.sha256" >/dev/null 2>&1) \
		|| die "$ZIP ne correspond plus à son .sha256. Lancez make release."
fi

# ------------------------------------------------------------------------------
# Récapitulatif et garde-fous Git
# ------------------------------------------------------------------------------
COMMIT="$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo '?')"
field Action "$([[ "$ACTION" == init ]] && echo "création du dépôt" || echo "publication")$( (( DRY )) && echo " (simulation)")"
TLS_LABEL=""
[[ "$PROTOCOL" == ftps ]] && TLS_LABEL=", TLS explicite"
field URL "$URL:$PORT (utilisateur $LOGIN$TLS_LABEL)"
field Distant "$RPATH/"
if [[ "$ACTION" == publish ]]; then
	field Version "$VERSION (lue dans le paquet)"
	field Commit "$COMMIT"
	problems=()
	[[ -z "$(git -C "$ROOT" status --porcelain 2>/dev/null)" ]] || problems+=("l'arbre Git contient des modifications non commitées")
	git -C "$ROOT" tag --points-at HEAD 2>/dev/null | grep -qxF "v$VERSION" || problems+=("HEAD ne porte pas le tag v$VERSION")
	for problem in ${problems[@]+"${problems[@]}"}; do
		if (( DRY )); then warn "Publication réelle refusée : $problem."; else die "Publication refusée : $problem. Committez et taguez v$VERSION, puis relancez."; fi
	done
fi
[[ "$PROTOCOL" != ftp ]] || warn "FTP en clair : identifiants et fichiers circulent sans chiffrement."

# ------------------------------------------------------------------------------
# Session lftp
# ------------------------------------------------------------------------------
case "$PROTOCOL" in
	sftp) SETTINGS="set sftp:auto-confirm yes" ;;
	ftps) SETTINGS="set ftp:ssl-force true
set ftp:ssl-protect-data true
set ssl:verify-certificate $VERIFY_CERT${CA_FILE:+
set ssl:ca-file \"$CA_FILE\"}" ;;
	ftp) SETTINGS="set ftp:ssl-allow no" ;;
esac
AUTH=(-u "$LOGIN,")
[[ -n "$PASS" ]] && AUTH+=(--env-password)

# Passe à lftp les commandes reçues sur stdin ; la session s'arrête à la
# première commande en échec.
lftp_session() {
	local cmds
	cmds="$(cat)"
	LFTP_PASSWORD="$PASS" lftp "${AUTH[@]}" -p "$PORT" "$URL" <<EOF
set cmd:fail-exit yes
set net:max-retries 2
set net:timeout 15
$SETTINGS
$cmds
EOF
}
# Masque les identifiants que lftp injecte dans ses URL.
mask() { sed -E 's#(s?ftps?)://[^@ /]*@#\1://***@#g'; }
ftp_run() { lftp_session 2>&1 | mask | color_lftp; }

confirm() {
	(( DRY )) && return 0
	read -r -p "${C_YELLOW}${C_BOLD}$1, réel.${C_RESET} Tapez « oui » pour continuer : " answer || answer=""
	[[ "$answer" == oui ]] || die "Annulé."
}

TRANSFER_HINT="Pistes : REPO_PATH « $RPATH » inexistant (créez-le avec make release-init) ; accès refusé (utilisateur, mot de passe, clé SSH) ; hôte ou port injoignable ; certificat qui ne se vérifie pas (REPO_HOST au nom du certificat, REPO_CA_FILE pour un intermédiaire que le serveur n'envoie pas)."

# ------------------------------------------------------------------------------
# Création du dépôt
# ------------------------------------------------------------------------------
# REPO_PATH à la racine du compte (compte FTP dédié) : le dossier existe, seul
# le .htaccess est posé.
if [[ "$ACTION" == init ]]; then
	MKDIR=""
	[[ "$RPATH" == . ]] || MKDIR="mkdir \"$RPATH\""
	confirm "Préparation de $RPATH/ sur $HOST"
	if (( DRY )); then
		step "Lecture du dossier"
		ftp_run <<< "cls -1ad \"$RPATH\"" || true
		ok "Simulation : ${MKDIR:+$RPATH/ serait créé (son parent doit exister) et }$RPATH/ recevrait bin/repo.htaccess sous le nom .htaccess."
		exit 0
	fi
	step "Préparation de $RPATH/"
	ftp_run <<EOF || die "Préparation impossible. $TRANSFER_HINT"
$MKDIR
put "$ROOT/bin/repo.htaccess" -o "$RPATH/.htaccess"
cls -1a "$RPATH"
EOF
	ok "Dépôt prêt : $RPATH/. Publiez avec make release."
	exit 0
fi

# ------------------------------------------------------------------------------
# Publication
# ------------------------------------------------------------------------------
note "Envoi, dans cet ordre : ${FILES[*]}"
confirm "Publication de $SLUG $VERSION sur $HOST"
if (( DRY )); then
	COMMANDS="cls -1"
else
	COMMANDS=""
	for f in "${FILES[@]}"; do COMMANDS+="put \"$ROOT/$f\""$'\n'; done
fi
step "Transfert vers $URL"
ftp_run <<EOF || die "Échec du transfert. $TRANSFER_HINT"
cd "$RPATH"
$COMMANDS
EOF
if (( DRY )); then
	ok "Simulation : accès et chemin valides (contenu distant ci-dessus) ; rien n'a été transféré."
	exit 0
fi
ok "Release $VERSION publiée dans $RPATH/."

# Contrôle par HTTP, comme le verront les sites. Un cache intermédiaire peut
# servir l'ancienne version un moment : avertissement seulement.
if [[ -n "$PUBLIC_URL" ]] && command -v curl >/dev/null 2>&1; then
	online="$(curl -fsSL --max-time 15 "${PUBLIC_URL}releases.json?ts=$(date +%s)" 2>/dev/null | sed -nE 's/^[[:space:]]*"version":[[:space:]]*"([^"]+)".*/\1/p' | head -n1 || true)"
	if [[ "$online" == "$VERSION" ]]; then
		ok "${PUBLIC_URL}releases.json annonce $VERSION."
	else
		warn "${PUBLIC_URL}releases.json annonce « ${online:-illisible} » au lieu de $VERSION : vérifiez REPO_PATH, ou attendez la fin d'un cache."
	fi
fi
note "Les sites verront la mise à jour à leur prochain contrôle (deux fois par jour), ou tout de suite par « Rechercher les mises à jour »."
