import { Notice } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import { SeverityBadge } from '../../components/badges';
import PanelSection from '../../components/panel-section';
import {
	formatBytes,
	formatDateTime,
	formatDisk,
	formatNumber,
} from '../../utils/format';

/**
 * Tâches planifiées en retard lors de la dernière analyse.
 *
 * @param {?Object} cron { overdue_count, oldest_overdue_gmt }, null pour une ligne analysée avant la 2.0.0-beta.4.
 */
function cronSummary( cron ) {
	if ( ! cron ) {
		return '—';
	}
	if ( cron.overdue_count === 0 ) {
		return __( 'None overdue', 'multisite-radar' );
	}
	return sprintf(
		/* translators: 1: number of overdue scheduled tasks, 2: date the oldest one was due. */
		_n(
			'%1$s overdue at the last analysis, due since %2$s',
			'%1$s overdue at the last analysis, the oldest due since %2$s',
			cron.overdue_count,
			'multisite-radar'
		),
		formatNumber( cron.overdue_count ),
		formatDateTime( cron.oldest_overdue_gmt )
	);
}

/**
 * Capture du thème actif, cachée si elle ne se charge pas.
 *
 * @param {Object}  props
 * @param {?string} props.src Adresse de la capture.
 */
function Screenshot( { src } ) {
	const [ failed, setFailed ] = useState( null );
	if ( ! src || failed === src ) {
		return null;
	}
	return (
		<img
			className="msradar-appearance__shot"
			src={ src }
			alt=""
			loading="lazy"
			decoding="async"
			onError={ () => setFailed( src ) }
		/>
	);
}

/**
 * Répartition du stockage entre fichiers et base (écart E10 du plan 2.1), avec sa légende ; rien tant qu'une des deux mesures manque.
 *
 * @param {Object}  props
 * @param {?number} props.files    Octets des fichiers envoyés.
 * @param {?number} props.database Octets des tables du site.
 */
export function StorageGauge( { files, database } ) {
	if ( ! Number.isFinite( files ) || ! Number.isFinite( database ) ) {
		return null;
	}
	const total = files + database;
	if ( total === 0 ) {
		return null;
	}
	const share = Math.round( ( files / total ) * 100 );
	return (
		<div className="msradar-gauge">
			<div className="msradar-gauge__bar" aria-hidden="true">
				<span
					className="msradar-gauge__files"
					style={ { width: `${ share }%` } }
				/>
				<span
					className="msradar-gauge__database"
					style={ { width: `${ 100 - share }%` } }
				/>
			</div>
			<p className="msradar-gauge__legend" aria-hidden="true">
				<span className="msradar-gauge__swatch msradar-gauge__swatch--files" />
				{ __( 'Files', 'multisite-radar' ) }
				<span className="msradar-gauge__swatch msradar-gauge__swatch--database" />
				{ __( 'Database', 'multisite-radar' ) }
			</p>
		</div>
	);
}

/**
 * Résumé du site en quatre sections (spec 2.1 § 7) : Alertes (cartes courtes), Apparence (capture du thème actif),
 * Stockage (jauge et mesures), Activité. Adresse, administration et statut sont dans l'en-tête (écart E12).
 *
 * @param {Object} props
 * @param {Object} props.site Fiche du site (GET /sites/{id}).
 */
export default function SummaryTab( { site } ) {
	const theme = site.extensions?.theme;
	const alerts = site.alerts || [];
	return (
		<>
			{ site.scan_error && (
				<Notice status="warning" isDismissible={ false }>
					{ sprintf(
						/* translators: 1: date of the failed analysis, 2: error message. */
						__(
							'The last analysis failed on %1$s: %2$s',
							'multisite-radar'
						),
						formatDateTime( site.scan_error.at_gmt ),
						site.scan_error.message
					) }
				</Notice>
			) }
			{ site.registry_status !== 'fresh' && (
				<Notice status="info" isDismissible={ false }>
					{ __(
						'The content types of this site have not yet been read in its own context, so their labels and origins are not verified. Run "wp multisite-radar scan --probe" to read them now.',
						'multisite-radar'
					) }
				</Notice>
			) }
			<PanelSection title={ __( 'Alerts', 'multisite-radar' ) }>
				{ alerts.length === 0 ? (
					<p>
						{ __( 'No alert for this site.', 'multisite-radar' ) }
					</p>
				) : (
					<ul className="msradar-alert-cards">
						{ alerts.map( ( alert ) => (
							<li
								key={ alert.rule }
								className={ `msradar-alert-card msradar-alert-card--${ alert.severity }` }
							>
								<SeverityBadge level={ alert.severity } />{ ' ' }
								<strong>{ alert.label }</strong>
								<p>{ alert.message }</p>
							</li>
						) ) }
					</ul>
				) }
			</PanelSection>
			<PanelSection title={ __( 'Appearance', 'multisite-radar' ) }>
				<div className="msradar-appearance">
					<Screenshot src={ theme?.screenshot_url } />
					<dl className="msradar-facts">
						<dt>{ __( 'Theme', 'multisite-radar' ) }</dt>
						<dd>
							{ theme?.name || site.theme?.stylesheet || '—' }
						</dd>
					</dl>
				</div>
			</PanelSection>
			<PanelSection title={ __( 'Storage', 'multisite-radar' ) }>
				<StorageGauge
					files={ site.disk_bytes }
					database={ site.db_bytes }
				/>
				<dl className="msradar-facts">
					<dt>{ __( 'Disk', 'multisite-radar' ) }</dt>
					<dd>
						{ formatDisk( site.disk_bytes, site.disk_is_estimate ) }
					</dd>
					<dt>{ __( 'Database', 'multisite-radar' ) }</dt>
					<dd>{ formatBytes( site.db_bytes ) }</dd>
					<dt>{ __( 'Autoloaded options', 'multisite-radar' ) }</dt>
					<dd>{ formatBytes( site.autoload_bytes ) }</dd>
					<dt>{ __( 'Media', 'multisite-radar' ) }</dt>
					<dd>{ formatNumber( site.media_count ) }</dd>
				</dl>
			</PanelSection>
			<PanelSection title={ __( 'Activity', 'multisite-radar' ) }>
				<dl className="msradar-facts">
					<dt>{ __( 'Last activity', 'multisite-radar' ) }</dt>
					<dd>
						{ formatDateTime( site.last_activity_gmt ) }
						{ site.last_content?.title
							? ` — ${ site.last_content.title }`
							: '' }
					</dd>
					<dt>{ __( 'Published content', 'multisite-radar' ) }</dt>
					<dd>{ formatNumber( site.content_count ) }</dd>
					<dt>{ __( 'Users', 'multisite-radar' ) }</dt>
					<dd>
						{ sprintf(
							/* translators: 1: number of users, 2: number of administrators. */
							_n(
								'%1$s, including %2$s administrator',
								'%1$s, including %2$s administrators',
								site.admins_count,
								'multisite-radar'
							),
							formatNumber( site.users_count ),
							formatNumber( site.admins_count )
						) }
					</dd>
					<dt>{ __( 'Scheduled tasks', 'multisite-radar' ) }</dt>
					<dd>{ cronSummary( site.cron ) }</dd>
					<dt>{ __( 'Analysed', 'multisite-radar' ) }</dt>
					<dd>
						{ site.pending
							? __( 'Pending', 'multisite-radar' )
							: formatDateTime( site.scanned_at_gmt ) }
					</dd>
				</dl>
			</PanelSection>
		</>
	);
}
