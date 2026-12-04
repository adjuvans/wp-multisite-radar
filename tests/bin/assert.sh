# shellcheck shell=bash
# ==============================================================================
# Assertions minimales des tests de bin/, sourcées par tests/bin/*.test.sh.
# Chaque échec est compté et décrit ; assert_done conclut et sort en échec s'il
# y en a eu.
# ==============================================================================

ASSERT_RUN=0
ASSERT_FAILED=0

# Un échec : son libellé et ce qui a été obtenu.
assert_fail() {
	ASSERT_FAILED=$((ASSERT_FAILED + 1))
	printf '  ✗ %s\n' "$1"
	[[ -z "${2:-}" ]] || printf '%s\n' "$2" | sed 's/^/      /' | head -n 15
}

# assert_eq <libellé> <attendu> <obtenu>
assert_eq() {
	ASSERT_RUN=$((ASSERT_RUN + 1))
	[[ "$2" == "$3" ]] || assert_fail "$1" "attendu : « $2 »"$'\n'"obtenu  : « $3 »"
}

# assert_ok <libellé> <commande...> : la commande réussit.
assert_ok() {
	local label="$1"
	shift
	ASSERT_RUN=$((ASSERT_RUN + 1))
	"$@" >/dev/null 2>&1 || assert_fail "$label" "échec de : $*"
}

# assert_ko <libellé> <commande...> : la commande échoue.
assert_ko() {
	local label="$1"
	shift
	ASSERT_RUN=$((ASSERT_RUN + 1))
	! "$@" >/dev/null 2>&1 || assert_fail "$label" "réussite inattendue de : $*"
}

# assert_contains <libellé> <texte> <motif grep -E>
assert_contains() {
	ASSERT_RUN=$((ASSERT_RUN + 1))
	grep -qE -- "$3" <<< "$2" || assert_fail "$1" "motif absent : $3"$'\n'"$2"
}

# assert_lacks <libellé> <texte> <motif grep -E>
assert_lacks() {
	ASSERT_RUN=$((ASSERT_RUN + 1))
	! grep -qE -- "$3" <<< "$2" || assert_fail "$1" "motif présent : $3"$'\n'"$2"
}

assert_done() {
	if (( ASSERT_FAILED )); then
		printf '✗ %s : %d échec(s) sur %d contrôles\n' "$1" "$ASSERT_FAILED" "$ASSERT_RUN"
		exit 1
	fi
	printf '✓ %s : %d contrôles\n' "$1" "$ASSERT_RUN"
}
