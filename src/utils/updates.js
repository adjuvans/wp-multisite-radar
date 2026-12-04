import apiFetch from '@wordpress/api-fetch';
import { buildPath } from '../store/paths';

const CHECK_PATH = buildPath( '/updates/check' );

/**
 * Recherche immédiate d'une version sur le dépôt ADJUVANS (Updates\Updater::check_now()).
 *
 * @return {Promise<Object>} État des mises à jour, voir Updates\Updater::status().
 */
export function checkForUpdates() {
	return apiFetch( { path: CHECK_PATH, method: 'POST' } );
}
