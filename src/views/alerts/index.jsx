import { Button } from '@wordpress/components';
import { useCallback, useMemo, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { closeSmall, info, wordpress } from '@wordpress/icons';
import { pageUrl } from '../../admin/config';
import AttentionCard, { attentionRules } from '../../components/attention-card';
import { DataViews } from '../../components/data-views';
import ErrorNotice from '../../components/error-notice';
import Skeleton from '../../components/skeleton';
import { useDebouncedSave, usePreferences } from '../../hooks/use-preferences';
import { useResource } from '../../hooks/use-resource';
import { useUrlState } from '../../hooks/use-url-state';
import { buildPath } from '../../store/paths';
import { samePrefs } from '../../utils/view-query';
import SitePanel from '../site-panel';
import { getAlertsFields } from './fields';
import {
	alertSites,
	alertsPath,
	alertsPrefsFromView,
	fromAlertsView,
	parseAlertsQuery,
	serializeAlertsState,
	toAlertsView,
} from './query';

function actions( onOpen ) {
	return [
		{
			id: 'open',
			label: __( 'View the site', 'multisite-radar' ),
			icon: info,
			callback: ( [ item ] ) => onOpen( item ),
		},
		{
			id: 'admin',
			label: __( 'Site dashboard', 'multisite-radar' ),
			icon: wordpress,
			isEligible: ( item ) => !! item.site.admin_url,
			callback: ( [ item ] ) =>
				window.location.assign( item.site.admin_url ),
		},
	];
}

/**
 * Règle des mises à jour en attente (Alerts\Rules\UpdatesPendingRule) : sa carte ouvre aussi Extensions.
 */
const UPDATES_RULE = 'updates_pending';

export default function AlertsView() {
	const [ state, setState ] = useUrlState(
		parseAlertsQuery,
		serializeAlertsState
	);
	const { prefs, save } = usePreferences();
	const savePrefs = useDebouncedSave( save, 'alerts' );
	const [ localPrefs, setLocalPrefs ] = useState( null );
	const alertsPrefs = localPrefs || prefs?.alerts || null;

	const summary = useResource( buildPath( '/alerts/summary' ) );
	const list = useResource(
		alertsPrefs ? alertsPath( state, { alerts: alertsPrefs } ) : null
	);
	const rules = summary.data?.by_rule;
	const fields = useMemo( () => getAlertsFields( rules || [] ), [ rules ] );
	const view = useMemo(
		() => toAlertsView( state, alertsPrefs ),
		[ state, alertsPrefs ]
	);
	const openSite = useCallback(
		( item ) =>
			setState( ( current ) => ( { ...current, site: item.site.id } ) ),
		[ setState ]
	);
	const rowActions = useMemo( () => actions( openSite ), [ openSite ] );
	const sites = useMemo( () => alertSites( list.data || [] ), [ list.data ] );
	const cards = useMemo( () => attentionRules( rules || [] ), [ rules ] );
	const ruleLabel = ( id ) =>
		( rules || [] ).find( ( rule ) => rule.rule === id )?.label || id;
	// Une carte remplace le filtre par sa règle ; sur une règle déjà filtrée, elle la retire (comme sa pastille).
	const toggleRule = useCallback(
		( id ) =>
			setState( ( current ) => ( {
				...current,
				page: 1,
				rule: current.rule.includes( id )
					? current.rule.filter( ( value ) => value !== id )
					: [ id ],
			} ) ),
		[ setState ]
	);
	const pluginsWithUpdate = pageUrl( 'plugins', { has_update: '1' } );

	const onChangeView = ( next ) => {
		setState( ( current ) => fromAlertsView( next, current ) );
		const nextPrefs = alertsPrefsFromView( next );
		if ( ! samePrefs( nextPrefs, alertsPrefs ) ) {
			setLocalPrefs( nextPrefs );
			savePrefs( nextPrefs );
		}
	};

	return (
		<div className="msradar-alerts">
			{ cards.length > 0 && (
				<ul
					className="msradar-attention-grid"
					aria-label={ __(
						'Alert rules with sites',
						'multisite-radar'
					) }
				>
					{ cards.map( ( rule ) => (
						<li key={ rule.rule }>
							<AttentionCard
								rule={ rule }
								selected={ state.rule.includes( rule.rule ) }
								onSelect={ () => toggleRule( rule.rule ) }
								extra={
									rule.rule === UPDATES_RULE &&
									pluginsWithUpdate ? (
										<a href={ pluginsWithUpdate }>
											{ __(
												'Open Plugins',
												'multisite-radar'
											) }
										</a>
									) : null
								}
							/>
						</li>
					) ) }
				</ul>
			) }
			{ state.rule.length > 0 && (
				<p className="msradar-filter-pills">
					{ state.rule.map( ( id ) => (
						<Button
							key={ id }
							variant="secondary"
							size="compact"
							icon={ closeSmall }
							iconPosition="right"
							label={ sprintf(
								/* translators: %s: alert rule. */
								__(
									'Remove the filter: %s',
									'multisite-radar'
								),
								ruleLabel( id )
							) }
							showTooltip={ false }
							onClick={ () => toggleRule( id ) }
						>
							{ ruleLabel( id ) }
						</Button>
					) ) }
				</p>
			) }
			<ErrorNotice error={ list.error } onRetry={ list.retry } />
			<DataViews
				data={ list.data || [] }
				fields={ fields }
				view={ view }
				onChangeView={ onChangeView }
				actions={ rowActions }
				onClickItem={ openSite }
				defaultLayouts={ { table: {} } }
				paginationInfo={ {
					totalItems: list.total || 0,
					totalPages: list.totalPages || 0,
				} }
				isLoading={ false }
				getItemId={ ( item ) => item.id }
				searchLabel={ __( 'Search sites', 'multisite-radar' ) }
				empty={
					list.isLoading ? (
						<Skeleton
							lines={ 5 }
							label={ __( 'Loading alerts…', 'multisite-radar' ) }
						/>
					) : (
						<p className="msradar-empty">
							{ __(
								'No alert matches this view.',
								'multisite-radar'
							) }
						</p>
					)
				}
			/>
			{ state.site > 0 && (
				<SitePanel
					siteId={ state.site }
					items={ sites }
					onNavigate={ ( id ) =>
						setState( ( current ) => ( { ...current, site: id } ) )
					}
					onClose={ () =>
						setState( ( current ) => ( { ...current, site: 0 } ) )
					}
				/>
			) }
		</div>
	);
}
