import apiFetch from '@wordpress/api-fetch';
import {
	Button,
	Card,
	CardBody,
	CardHeader,
	Notice,
} from '@wordpress/components';
import { dateI18n, getSettings } from '@wordpress/date';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { buildPath } from '../../store/paths';

const CHECK_PATH = buildPath( '/updates/check' );

function formatCheckedAt( timestamp ) {
	return timestamp
		? dateI18n(
				getSettings().formats.datetime,
				new Date( timestamp * 1000 )
			)
		: __( 'never', 'multisite-radar' );
}

function Result( { status } ) {
	if ( status.error ) {
		return (
			<Notice status="error" isDismissible={ false }>
				{ sprintf(
					/* translators: %s: error message. */
					__( 'The last check failed: %s', 'multisite-radar' ),
					status.error
				) }
			</Notice>
		);
	}
	if ( status.updateAvailable ) {
		return (
			<Notice status="warning" isDismissible={ false }>
				{ sprintf(
					/* translators: %s: version number. */
					__( 'Version %s is available.', 'multisite-radar' ),
					status.latest
				) }{ ' ' }
				<a href={ status.updateUrl }>
					{ __( 'Go to the updates screen', 'multisite-radar' ) }
				</a>
			</Notice>
		);
	}
	if ( status.latest ) {
		return (
			<Notice status="success" isDismissible={ false }>
				{ __( 'Multisite Radar is up to date.', 'multisite-radar' ) }
			</Notice>
		);
	}
	return null;
}

/**
 * Mises à jour du paquet ADJUVANS : version installée, dernière version publiée sur repo.adjuvans.fr, et recherche
 * immédiate. Absente du paquet WordPress.org (status null).
 *
 * @param {Object} props
 * @param {Object} props.initial État calculé par PHP (Updates\Updater::status()).
 */
export default function UpdatesCard( { initial } ) {
	const [ status, setStatus ] = useState( initial );
	const [ checking, setChecking ] = useState( false );
	const [ failure, setFailure ] = useState( null );

	const check = async () => {
		setChecking( true );
		setFailure( null );
		try {
			setStatus( await apiFetch( { path: CHECK_PATH, method: 'POST' } ) );
		} catch ( error ) {
			setFailure(
				error?.message ||
					__(
						'The check for updates could not run.',
						'multisite-radar'
					)
			);
		} finally {
			setChecking( false );
		}
	};

	return (
		<Card className="msradar-updates">
			<CardHeader>
				<h2>{ __( 'Updates', 'multisite-radar' ) }</h2>
			</CardHeader>
			<CardBody>
				<p>
					{ sprintf(
						/* translators: %s: version number. */
						__( 'Installed version: %s', 'multisite-radar' ),
						status.installed
					) }
					<br />
					{ sprintf(
						/* translators: %s: version number, or "unknown". */
						__( 'Latest published version: %s', 'multisite-radar' ),
						status.latest || __( 'unknown', 'multisite-radar' )
					) }
					<br />
					{ sprintf(
						/* translators: %s: date and time, or "never". */
						__( 'Last check: %s', 'multisite-radar' ),
						formatCheckedAt( status.checkedAt )
					) }
				</p>
				{ failure ? (
					<Notice status="error" isDismissible={ false }>
						{ failure }
					</Notice>
				) : (
					<Result status={ status } />
				) }
				<p>
					<Button
						variant="secondary"
						type="button"
						isBusy={ checking }
						disabled={ checking }
						onClick={ check }
					>
						{ __( 'Check for updates now', 'multisite-radar' ) }
					</Button>
				</p>
			</CardBody>
		</Card>
	);
}
