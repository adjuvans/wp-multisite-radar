# shellcheck shell=bash
# ==============================================================================
# Couleurs et messages des scripts de bin/ (paquets, release, contrôles).
#
# À sourcer : `source "$ROOT/bin/lib/colors.sh"`. Les couleurs ne s'allument
# que dans un terminal : une sortie redirigée (fichier, CI, `| tee`) reste en
# texte brut. NO_COLOR (https://no-color.org) les coupe, FORCE_COLOR=1 les
# impose.
# ==============================================================================

if [[ -n "${FORCE_COLOR:-}" ]] || { [[ -t 1 ]] && [[ -z "${NO_COLOR:-}" ]] && [[ "${TERM:-}" != dumb ]]; }; then
	C_RESET=$'\033[0m'
	C_BOLD=$'\033[1m'
	C_DIM=$'\033[2m'
	C_RED=$'\033[31m'
	C_GREEN=$'\033[32m'
	C_YELLOW=$'\033[33m'
	C_CYAN=$'\033[36m'
else
	C_RESET='' C_BOLD='' C_DIM='' C_RED='' C_GREEN='' C_YELLOW='' C_CYAN=''
fi

# Messages : échec (et sortie), avertissement, étape, réussite, détail.
die() { echo "${C_RED}${C_BOLD}✗${C_RESET} ${C_RED}$*${C_RESET}" >&2; exit 1; }
warn() { echo "${C_YELLOW}⚠ $*${C_RESET}"; }
step() { echo "${C_CYAN}${C_BOLD}▸${C_RESET} ${C_BOLD}$*${C_RESET}"; }
ok() { echo "${C_GREEN}${C_BOLD}✓${C_RESET} ${C_GREEN}$*${C_RESET}"; }
note() { echo "${C_DIM}$*${C_RESET}"; }

# Une ligne « Libellé : valeur », libellé estompé, valeur en gras.
field() { printf '%s%-8s:%s %s%s%s\n' "$C_DIM" "$1" "$C_RESET" "$C_BOLD" "$2" "$C_RESET"; }

# Les lignes d'un transfert lftp, colorées selon ce qu'elles disent.
color_lftp() {
	local line
	while IFS= read -r line; do
		case "$line" in
			*[Ee]rror* | *[Ff]atal* | *failed* | *denied* | *refused*) echo "${C_RED}${line}${C_RESET}" ;;
			Removing* | *rm\ * | *"Removing old"*) echo "${C_YELLOW}${line}${C_RESET}" ;;
			Transferring* | *put\ * | *"Making directory"*) echo "${C_GREEN}${line}${C_RESET}" ;;
			*) echo "${C_DIM}${line}${C_RESET}" ;;
		esac
	done
}
