import { Button, TabPanel } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import {
	chevronLeft,
	chevronRight,
	external,
	update,
	wordpress,
} from '@wordpress/icons';
import { SEVERITY_RANK, SeverityBadge } from '../../components/badges';
import ErrorNotice from '../../components/error-notice';
import KpiTiles from '../../components/kpi-tiles';
import SidePanel from '../../components/side-panel';
import Skeleton from '../../components/skeleton';
import Thumb from '../../components/thumb';
import { useResource } from '../../hooks/use-resource';
import { buildPath } from '../../store/paths';
import { displayUrl, formatNumber, formatRelative } from '../../utils/format';
import { siteStatuses, statusLabels } from '../sites/labels';
import AlertsTab from './alerts-tab';
import ContentTab from './content-tab';
import ExtensionsTab from './extensions-tab';
import HistoryTab from './history-tab';
import SummaryTab from './summary-tab';
import UsersTab from './users-tab';

function tabs() {
	return [
		{ name: 'summary', title: __( 'Summary', 'multisite-radar' ) },
		{ name: 'content', title: __( 'Content', 'multisite-radar' ) },
		{ name: 'users', title: __( 'Users', 'multisite-radar' ) },
		{ name: 'extensions', title: __( 'Extensions', 'multisite-radar' ) },
		{ name: 'alerts', title: __( 'Alerts', 'multisite-radar' ) },
		{ name: 'history', title: __( 'History', 'multisite-radar' ) },
	];
}

function Tab( { name, site } ) {
	switch ( name ) {
		case 'content':
			return <ContentTab site={ site } />;
		case 'users':
			return <UsersTab key={ site.id } siteId={ site.id } />;
		case 'extensions':
			return <ExtensionsTab site={ site } />;
		case 'alerts':
			return <AlertsTab site={ site } />;
		case 'history':
			return <HistoryTab key={ site.id } siteId={ site.id } />;
		default:
			return <SummaryTab site={ site } />;
	}
}

/**
 * L'alerte la plus grave du site (la première à gravité égale), ou null.
 *
 * @param {Array} alerts Alertes de la fiche (rule, severity, label, message).
 */
export function topAlert( alerts = [] ) {
	return alerts.reduce(
		( top, alert ) =>
			! top ||
			( SEVERITY_RANK[ alert.severity ] || 0 ) >
				( SEVERITY_RANK[ top.severity ] || 0 )
				? alert
				: top,
		null
	);
}

function HeaderBadges( { site } ) {
	const statuses = statusLabels();
	const top = topAlert( site.alerts || [] );
	return (
		<>
			<SeverityBadge level={ top ? top.severity : site.alert_level } />
			{ top && (
				<>
					{ ' ' }
					<span className="msradar-badge">{ top.label }</span>
				</>
			) }{ ' ' }
			<span className="msradar-badge">
				{ siteStatuses( site )
					.map( ( key ) => statuses[ key ] )
					.join( ', ' ) }
			</span>
		</>
	);
}

function HeaderActions( { site, onRescan, isScanning } ) {
	return (
		<>
			{ site.admin_url && (
				<Button
					variant="secondary"
					size="compact"
					icon={ wordpress }
					href={ site.admin_url }
				>
					{ __( 'Site dashboard', 'multisite-radar' ) }
				</Button>
			) }
			{ site.url && (
				<Button
					variant="secondary"
					size="compact"
					icon={ external }
					href={ site.url }
					target="_blank"
					rel="noopener noreferrer"
				>
					{ __( 'Visit site', 'multisite-radar' ) }
					<span className="screen-reader-text">
						{ __( '(opens in a new tab)', 'multisite-radar' ) }
					</span>
				</Button>
			) }
			{ onRescan && (
				<Button
					variant="secondary"
					size="compact"
					icon={ update }
					isBusy={ isScanning }
					disabled={ isScanning }
					accessibleWhenDisabled
					onClick={ () => onRescan( site.id ) }
				>
					{ __( 'Analyse again', 'multisite-radar' ) }
				</Button>
			) }
		</>
	);
}

/**
 * Fiche d'un site, en panneau latéral au-dessus de la liste (lien profond &site=<id>) : en-tête illustré, trois
 * chiffres clés, puis les onglets (spec 2.1 § 7).
 *
 * @param {Object}                props
 * @param {number}                props.siteId     Site affiché.
 * @param {Array}                 props.items      Sites de la page courante, pour « précédent » et « suivant ».
 * @param {(id: number) => void}  props.onNavigate Reçoit l'identifiant du site à afficher.
 * @param {() => void}            props.onClose    Ferme le panneau.
 * @param {?(id: number) => void} props.onRescan   Réanalyse le site (droit msradar_manage) ; null : pas de bouton.
 * @param {boolean}               props.isScanning Une analyse est en cours.
 */
export default function SitePanel( {
	siteId,
	items,
	onNavigate,
	onClose,
	onRescan = null,
	isScanning = false,
} ) {
	const site = useResource( buildPath( `/sites/${ siteId }` ) );
	// Après une réanalyse (invalidate), la réponse du même site reste affichée jusqu'à la nouvelle : l'en-tête, le
	// focus et l'onglet courant ne bougent pas. Un autre site, lui, repasse par le squelette.
	const data =
		site.data && ( site.isFresh || site.data.id === siteId )
			? site.data
			: null;

	const index = items.findIndex( ( item ) => item.id === siteId );
	const row = index >= 0 ? items[ index ] : null;
	const previous = index > 0 ? items[ index - 1 ] : null;
	const next =
		index >= 0 && index < items.length - 1 ? items[ index + 1 ] : null;
	const title =
		data?.name ||
		row?.name ||
		/* translators: %d: site ID. */
		sprintf( __( 'Site #%d', 'multisite-radar' ), siteId );

	return (
		<SidePanel
			title={ title }
			focusKey={ siteId }
			onClose={ onClose }
			actions={
				<>
					<Button
						icon={ chevronLeft }
						label={ __( 'Previous site', 'multisite-radar' ) }
						disabled={ ! previous }
						onClick={ () => previous && onNavigate( previous.id ) }
					/>
					<Button
						icon={ chevronRight }
						label={ __( 'Next site', 'multisite-radar' ) }
						disabled={ ! next }
						onClick={ () => next && onNavigate( next.id ) }
					/>
				</>
			}
			thumb={
				<Thumb
					src={ data ? data.icon_url : row?.icon_url }
					name={ title }
					id={ siteId }
					size={ 48 }
				/>
			}
			subtitle={ data ? displayUrl( data.url ) : null }
			badges={ data ? <HeaderBadges site={ data } /> : null }
			headerActions={
				data ? (
					<HeaderActions
						site={ data }
						onRescan={ onRescan }
						isScanning={ isScanning }
					/>
				) : null
			}
		>
			<ErrorNotice error={ site.error } onRetry={ site.retry } />
			{ ! data && ! site.error && (
				<Skeleton
					lines={ 6 }
					label={ __( 'Loading the site…', 'multisite-radar' ) }
				/>
			) }
			{ data && (
				<>
					<KpiTiles
						items={ [
							{
								key: 'content',
								label: __(
									'Published content',
									'multisite-radar'
								),
								value: formatNumber( data.content_count ),
							},
							{
								key: 'users',
								label: __( 'Users', 'multisite-radar' ),
								value: formatNumber( data.users_count ),
							},
							{
								key: 'activity',
								label: __( 'Last activity', 'multisite-radar' ),
								value: data.last_activity_gmt
									? formatRelative( data.last_activity_gmt )
									: '—',
							},
						] }
					/>
					<TabPanel className="msradar-panel__tabs" tabs={ tabs() }>
						{ ( tab ) => <Tab name={ tab.name } site={ data } /> }
					</TabPanel>
				</>
			) }
		</SidePanel>
	);
}
