import { Button } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { update } from '@wordpress/icons';
import { checkForUpdates } from '../utils/updates';

function Outcome( { status, checking, checked, failure } ) {
	if ( checking ) {
		return __( 'Checking…', 'multisite-radar' );
	}
	const error = failure || ( checked ? status.error : null );
	if ( error ) {
		return (
			<span title={ error }>
				{ __( 'Check failed', 'multisite-radar' ) }
			</span>
		);
	}
	if ( status.updateAvailable ) {
		return (
			<a href={ status.updateUrl }>
				{ sprintf(
					/* translators: %s: version number. */
					__( '%s available', 'multisite-radar' ),
					status.latest
				) }
			</a>
		);
	}
	return checked ? __( 'Up to date', 'multisite-radar' ) : null;
}

/**
 * Bouton « Rechercher les mises à jour » à côté de la pastille de version (Admin\Menu::render()), et son résultat en
 * clair. Une version plus récente déjà connue s'annonce sans clic ; l'erreur d'un contrôle automatique, elle, attend
 * qu'on vérifie. Paquet ADJUVANS seulement (getConfig().updates est null ailleurs).
 *
 * @param {Object} props
 * @param {Object} props.initial État calculé par PHP (Updates\Updater::status()).
 */
export default function VersionCheck( { initial } ) {
	const [ status, setStatus ] = useState( initial );
	const [ checking, setChecking ] = useState( false );
	const [ checked, setChecked ] = useState( false );
	const [ failure, setFailure ] = useState( null );

	const check = async () => {
		setChecking( true );
		setFailure( null );
		try {
			setStatus( await checkForUpdates() );
		} catch ( error ) {
			setFailure(
				error?.message ||
					__(
						'The check for updates could not run.',
						'multisite-radar'
					)
			);
		} finally {
			setChecked( true );
			setChecking( false );
		}
	};

	return (
		<>
			<Button
				className="msradar-version-check__button"
				size="small"
				icon={ update }
				label={ __( 'Check for updates', 'multisite-radar' ) }
				showTooltip
				isBusy={ checking }
				disabled={ checking }
				onClick={ check }
			/>
			<span className="msradar-version-check__status" aria-live="polite">
				<Outcome
					status={ status }
					checking={ checking }
					checked={ checked }
					failure={ failure }
				/>
			</span>
		</>
	);
}
