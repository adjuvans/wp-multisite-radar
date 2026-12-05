import { SelectControl } from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { pageUrl } from '../admin/config';
import { useResource } from '../hooks/use-resource';
import { buildPath } from '../store/paths';
import { formatDateTime, formatRelative } from '../utils/format';
import ErrorNotice from './error-notice';
import Pager from './pager';
import Skeleton from './skeleton';

/**
 * Options du filtre par type de changement (types de la spec §3.1).
 */
export function eventTypes() {
	return [
		{ value: '', label: __( 'All changes', 'multisite-radar' ) },
		{
			value: 'site_created',
			label: __( 'Sites created', 'multisite-radar' ),
		},
		{
			value: 'site_deleted',
			label: __( 'Sites deleted', 'multisite-radar' ),
		},
		{
			value: 'plugin_activated',
			label: __( 'Plugins activated', 'multisite-radar' ),
		},
		{
			value: 'plugin_deactivated',
			label: __( 'Plugins deactivated', 'multisite-radar' ),
		},
		{
			value: 'theme_switched',
			label: __( 'Themes switched', 'multisite-radar' ),
		},
		{ value: 'alert_raised', label: __( 'New alerts', 'multisite-radar' ) },
		{
			value: 'alert_resolved',
			label: __( 'Resolved alerts', 'multisite-radar' ),
		},
	];
}

/**
 * Pastille de chaque type de changement (version compacte : Vue d'ensemble, fiche d'un site) : libellé et ton.
 *
 * @return {Object<string, Array<string>>} Type => [ libellé, ton ].
 */
export function eventBadges() {
	return {
		site_created: [ __( 'Site created', 'multisite-radar' ), 'success' ],
		site_deleted: [ __( 'Site deleted', 'multisite-radar' ), 'error' ],
		plugin_activated: [
			__( 'Plugin activated', 'multisite-radar' ),
			'success',
		],
		plugin_deactivated: [
			__( 'Plugin deactivated', 'multisite-radar' ),
			'',
		],
		theme_switched: [ __( 'Theme switched', 'multisite-radar' ), 'info' ],
		alert_raised: [ __( 'New alert', 'multisite-radar' ), 'warning' ],
		alert_resolved: [
			__( 'Alert resolved', 'multisite-radar' ),
			'success',
		],
	};
}

function EventBadge( { type } ) {
	const badge = eventBadges()[ type ];
	if ( ! badge ) {
		return null;
	}
	return (
		<span
			className={
				badge[ 1 ]
					? `msradar-badge msradar-badge--${ badge[ 1 ] }`
					: 'msradar-badge'
			}
		>
			{ badge[ 0 ] }
		</span>
	);
}

function SiteCell( { site } ) {
	if ( ! site ) {
		return __( 'Whole network', 'multisite-radar' );
	}
	// Un site supprimé n'a plus d'administration : son nom reste, sans lien.
	return site.admin_url ? (
		<a href={ pageUrl( 'sites', { site: site.id } ) }>{ site.name }</a>
	) : (
		site.name
	);
}

/**
 * Phrase d'un changement dans le fil du cockpit, sans répéter la pastille : la règle d'une alerte, rien pour un site
 * créé ou supprimé (le lien du site suffit), le message complet ailleurs (activation réseau, ancien thème).
 *
 * @param {Object} event Changement (GET /events).
 * @return {string} Phrase, vide s'il n'y a rien à ajouter à la pastille.
 */
export function feedText( event ) {
	switch ( event.type ) {
		case 'alert_raised':
		case 'alert_resolved':
			return event.label;
		case 'site_created':
		case 'site_deleted':
			return '';
		default:
			return event.message;
	}
}

/**
 * Fil compact du cockpit (spec 2.1 § 5.1) : une ligne par changement, avec sa pastille, son site, sa date relative
 * (la date complète en infobulle) et sa phrase.
 *
 * @param {Object}        props
 * @param {Array<Object>} props.events Changements (GET /events).
 */
function EventsFeed( { events } ) {
	const now = new Date();
	return (
		<ul className="msradar-feed">
			{ events.map( ( event ) => {
				const text = feedText( event );
				return (
					<li key={ event.id } className="msradar-feed__item">
						<span className="msradar-feed__head">
							<EventBadge type={ event.type } />
							<span className="msradar-feed__site">
								<SiteCell site={ event.site } />
							</span>
						</span>
						<time
							className="msradar-feed__time"
							dateTime={ event.created_gmt }
							title={ formatDateTime( event.created_gmt ) }
						>
							{ formatRelative( event.created_gmt, now ) }
						</time>
						{ text && (
							<span className="msradar-feed__text">{ text }</span>
						) }
					</li>
				);
			} ) }
		</ul>
	);
}

/**
 * Le journal des changements (GET /events) : date, site et changement, les plus récents d'abord. La version
 * compacte (fiche d'un site) n'a ni filtre ni pagination ; la liste d'un site n'a pas de colonne Site. Le fil
 * (cockpit) est une version compacte en liste plutôt qu'en tableau.
 *
 * @param {Object}  props
 * @param {number}  props.site    ID du site, 0 pour tout le réseau.
 * @param {number}  props.perPage Changements par page.
 * @param {boolean} props.compact Sans filtre ni pagination.
 * @param {boolean} props.feed    Fil compact du cockpit, sans filtre ni pagination.
 */
export default function EventsList( {
	site = 0,
	perPage = 20,
	compact: compactProp = false,
	feed = false,
} ) {
	const compact = compactProp || feed;
	const typeId = useInstanceId( EventsList, 'msradar-events-type' );
	// La page suit le site affiché : un autre site repart de la première page, sans lire la page de l'ancien.
	const [ paging, setPaging ] = useState( { site, page: 1 } );
	const page = paging.site === site ? paging.page : 1;
	const setPage = ( next ) => setPaging( { site, page: next } );
	const [ type, setType ] = useState( '' );
	const events = useResource(
		buildPath( '/events', {
			page,
			per_page: perPage,
			site: site || undefined,
			type,
		} )
	);

	const filter = ! compact && (
		<SelectControl
			id={ typeId }
			__next40pxDefaultSize
			__nextHasNoMarginBottom
			label={ __( 'Kind of change', 'multisite-radar' ) }
			value={ type }
			options={ eventTypes() }
			onChange={ ( value ) => {
				setType( value );
				setPage( 1 );
			} }
		/>
	);

	let body;
	if ( events.error ) {
		body = <ErrorNotice error={ events.error } onRetry={ events.retry } />;
	} else if ( ! events.data ) {
		body = (
			<Skeleton
				lines={ 3 }
				label={ __( 'Loading the changes…', 'multisite-radar' ) }
			/>
		);
	} else if ( events.data.length === 0 ) {
		body = (
			<p>
				{ type
					? __(
							'No change of this kind recorded yet.',
							'multisite-radar'
						)
					: __( 'No change recorded yet.', 'multisite-radar' ) }
			</p>
		);
	} else if ( feed ) {
		body = <EventsFeed events={ events.data } />;
	} else {
		body = (
			<>
				<table
					className="widefat striped msradar-table msradar-events"
					aria-busy={ events.isLoading }
				>
					<thead>
						<tr>
							<th scope="col">
								{ __( 'Date', 'multisite-radar' ) }
							</th>
							{ ! site && (
								<th scope="col">
									{ __( 'Site', 'multisite-radar' ) }
								</th>
							) }
							<th scope="col">
								{ __( 'Change', 'multisite-radar' ) }
							</th>
						</tr>
					</thead>
					<tbody>
						{ events.data.map( ( event ) => (
							<tr key={ event.id }>
								<td>{ formatDateTime( event.created_gmt ) }</td>
								{ ! site && (
									<td>
										<SiteCell site={ event.site } />
									</td>
								) }
								<td>
									{ compact && (
										<>
											<EventBadge
												type={ event.type }
											/>{ ' ' }
										</>
									) }
									<span>{ event.message }</span>
								</td>
							</tr>
						) ) }
					</tbody>
				</table>
				{ ! compact && (
					<Pager
						page={ page }
						pages={ events.totalPages || 1 }
						onChange={ setPage }
					/>
				) }
			</>
		);
	}

	return (
		<div className="msradar-events-list">
			{ filter }
			{ body }
		</div>
	);
}
