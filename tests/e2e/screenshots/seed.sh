#!/bin/sh
# Réseau de démonstration des captures de WordPress.org (npm run screenshots:seed), sur l'environnement de test de
# wp-env, jamais sur celui des tests E2E. Rejouable : un site existant n'est pas recréé, l'historique est réécrit.
set -eu

URL="$(wp option get siteurl)"
URL="${URL%/}"
DIR="$(dirname "$0")"

# Plugin Check, installé ici par make plugin-check, apparaîtrait dans la capture de l'écran Plugins.
if wp plugin is-installed plugin-check; then
	wp plugin uninstall plugin-check --deactivate
fi

wp plugin activate multisite-radar --network
wp plugin activate akismet --network
wp theme enable twentytwentyfour --network
wp theme enable twentytwentythree --network

# site <chemin> <titre> <articles> <médias> <thème>
site() {
	if ! wp site list --field=path | grep -qx "/$1/"; then
		wp site create --slug="$1" --title="$2" --porcelain >/dev/null
		wp post generate --count="$3" --url="$URL/$1/"
		wp post generate --post_type=attachment --post_status=inherit --count="$4" --url="$URL/$1/"
		wp theme activate "$5" --url="$URL/$1/"
	fi
}

site marketing 'Marketing' 42 60 twentytwentyfive
site hr 'Human Resources' 18 12 twentytwentyfour
site engineering 'Engineering Blog' 120 85 twentytwentyfive
site events 'Events 2026' 9 40 twentytwentythree
site support 'Customer Support' 64 20 twentytwentyfour
site careers 'Careers' 12 6 twentytwentyfive
site press 'Press Room' 27 48 twentytwentythree
site lab 'Innovation Lab' 3 2 twentytwentyfive
site intranet 'Intranet' 88 30 twentytwentyfour

# Le reste du réseau (42 sites en tout, comme la maquette du cockpit) : assez de cases pour que la carte du réseau et
# les chiffres ressemblent à un vrai réseau. Sauf mention plus bas, ces sites sont sans alerte.
site academy 'Academy' 34 18 twentytwentyfive
site alumni 'Alumni' 11 4 twentytwentyfour
site berlin 'Berlin Office' 16 9 twentytwentyfive
site brand 'Brand Guidelines' 6 22 twentytwentythree
site brussels 'Brussels Office' 14 7 twentytwentyfive
site community 'Community Forum' 52 10 twentytwentyfour
site design 'Design System' 21 35 twentytwentythree
site developers 'Developer Portal' 47 12 twentytwentyfive
site finance 'Finance' 8 3 twentytwentyfour
site foundation 'Foundation' 13 16 twentytwentyfive
site help 'Help Center' 73 25 twentytwentyfour
site investors 'Investors' 10 5 twentytwentythree
site legal 'Legal' 5 1 twentytwentyfour
site lisbon 'Lisbon Office' 12 8 twentytwentyfive
site london 'London Office' 25 14 twentytwentyfive
site madrid 'Madrid Office' 15 9 twentytwentyfour
site milan 'Milan Office' 11 6 twentytwentyfive
site montreal 'Montreal Office' 17 11 twentytwentythree
site paris 'Paris Office' 29 19 twentytwentyfive
site partners 'Partners' 19 8 twentytwentyfour
site podcast 'Podcast' 36 40 twentytwentythree
site procurement 'Procurement' 4 2 twentytwentyfour
site docs 'Product Docs' 96 44 twentytwentyfive
site recruiting 'Recruiting Campus' 7 12 twentytwentyfive
site sales 'Sales' 22 10 twentytwentyfour
site spring 'Spring Launch' 9 26 twentytwentythree
site status 'Status Page' 31 0 twentytwentyfour
site locator 'Store Locator' 3 1 twentytwentyfive
site summer 'Summer Campaign' 5 18 twentytwentythree
site sustainability 'Sustainability' 14 15 twentytwentyfive
site warsaw 'Warsaw Office' 10 5 twentytwentyfour
site webinars 'Webinars' 26 30 twentytwentyfive

wp plugin activate msradar-demo-cpt --url="$URL/events/"
wp plugin activate msradar-demo-cpt --url="$URL/hr/"
# Hello Dolly reste installé mais inutilisé (capture de l'écran Plugins) ; on le désactive si un seed précédent l'a activé.
wp plugin deactivate hello --url="$URL/lab/" || true

# demo_event <chemin> <nombre> : des contenus du type de démonstration, une seule fois par site.
demo_event() {
	if [ "$(wp post list --post_type=demo_event --format=count --url="$URL/$1/")" = 0 ]; then
		wp post generate --post_type=demo_event --count="$2" --url="$URL/$1/"
	fi
}

demo_event events 14
demo_event hr 5

# Noms neutres pour le site principal et le réseau (visibles dans les captures).
wp option update blogname 'Acme Corporate'
wp network meta update 1 site_name 'Acme Network'

# member <identifiant> <rôle> <chemin du site>
member() {
	wp user get "$1" >/dev/null 2>&1 || wp user create "$1" "$1@example.test" --porcelain >/dev/null
	wp eval "add_user_to_blog( get_current_blog_id(), get_user_by( 'login', '$1' )->ID, '$2' );" --url="$URL/$3/"
}

member alice editor marketing
member alice editor press
member bruno author engineering
member chloe editor hr
member chloe editor careers
member david administrator support
member emma author events
member farid editor intranet
member farid editor engineering

# Alertes : trois sites sans aucun utilisateur (erreur), cinq sans administrateur (avertissement), quatre masqués aux
# moteurs de recherche (information). Les sites d'origine gardent aussi leurs tâches planifiées en retard (information).
for slug in lab brand summer; do
	wp eval 'remove_user_from_blog( 1, get_current_blog_id() );' --url="$URL/$slug/"
done
member gabriel editor alumni
member gabriel editor foundation
member hugo author podcast
member ines editor locator
member ines editor warsaw
for slug in alumni foundation podcast locator warsaw; do
	wp eval 'remove_user_from_blog( 1, get_current_blog_id() );' --url="$URL/$slug/"
done
for slug in intranet recruiting spring status; do
	wp option update blog_public 0 --url="$URL/$slug/"
done

# Les sites ajoutés pour la carte restent sans tâche en retard, même si l'on rejoue l'amorce plus de 24 heures après.
for slug in academy alumni berlin brand brussels community design developers finance foundation help investors legal \
	lisbon london madrid milan montreal paris partners podcast procurement docs recruiting sales spring status locator \
	summer sustainability warsaw webinars; do
	wp cron event run --due-now --url="$URL/$slug/" >/dev/null
done

# Les tâches planifiées en retard du banc de test ne doivent pas déclencher d'alerte dans les captures.
wp cron event run --due-now
wp multisite-radar scan --all --probe
wp eval-file "$DIR/history.php"
