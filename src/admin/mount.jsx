import { createRoot, StrictMode } from '@wordpress/element';
import VersionCheck from '../components/version-check';
import { registerCoreStore } from '../store';
import App from './app';
import { getConfig } from './config';

/**
 * Monte une vue dans le conteneur rendu par PHP (Admin\Menu::render()), avec le store hydraté par les données
 * préchargées : la première vue s'affiche sans requête.
 *
 * @param {import( "react" ).ComponentType} View Composant de la vue.
 */
export function mount( View ) {
	mountVersionCheck();
	const container = document.getElementById( 'msradar-app' );
	if ( ! container ) {
		return;
	}
	registerCoreStore( getConfig().preload );
	createRoot( container ).render(
		<StrictMode>
			<App>
				<View />
			</App>
		</StrictMode>
	);
}

/**
 * Bouton « Rechercher les mises à jour » de l'en-tête, à côté de la pastille de version : seulement quand PHP fournit
 * l'état des mises à jour (paquet ADJUVANS, droit update_plugins).
 */
function mountVersionCheck() {
	const container = document.getElementById( 'msradar-version-check' );
	const updates = getConfig().updates;
	if ( ! container || ! updates ) {
		return;
	}
	createRoot( container ).render(
		<StrictMode>
			<VersionCheck initial={ updates } />
		</StrictMode>
	);
}
