import { __, _n, sprintf } from '@wordpress/i18n';
import { archive, caution, error, globe, Icon, update } from '@wordpress/icons';
import { pageUrl } from '../../admin/config';
import Sparkline from '../../components/sparkline';
import { formatNumber } from '../../utils/format';

function pair( plugins, themes ) {
	return sprintf(
		/* translators: 1: number of plugins, 2: number of themes. */
		__( 'Plugins: %1$d · Themes: %2$d', 'multisite-radar' ),
		plugins,
		themes
	);
}

/**
 * Les cinq tuiles du cockpit (spec 2.1 § 5.1), chacune un lien vers l'écran filtré. La tuile des avertissements
 * porte la mini-courbe des 30 derniers jours (écart E2 du plan 2.1), absente tant qu'il n'y a pas d'historique.
 *
 * @param {Object}  props
 * @param {Object}  props.summary   GET /alerts/summary.
 * @param {?Object} props.inventory GET /inventory/summary, null pendant le chargement.
 * @param {?Object} props.trend     GET /reports/trends?days=30, null pendant le chargement.
 */
export function Tiles( { summary, inventory = null, trend = null } ) {
	const tiles = [
		{
			key: 'sites',
			icon: globe,
			label: __( 'Sites analysed', 'multisite-radar' ),
			value: summary.scanned_sites,
			detail:
				summary.pending_sites > 0
					? sprintf(
							/* translators: %d: number of sites not analysed yet. */
							_n(
								'%d awaiting analysis',
								'%d awaiting analysis',
								summary.pending_sites,
								'multisite-radar'
							),
							summary.pending_sites
						)
					: __( 'All analysed', 'multisite-radar' ),
			href: pageUrl( 'sites' ),
		},
		{
			key: 'error',
			icon: error,
			label: __( 'Sites with errors', 'multisite-radar' ),
			value: summary.by_severity.error,
			href: pageUrl( 'sites', { alert_level: 'error' } ),
		},
		{
			key: 'warning',
			icon: caution,
			label: __( 'Sites with warnings', 'multisite-radar' ),
			value: summary.by_severity.warning,
			href: pageUrl( 'sites', { alert_level: 'warning' } ),
			chart: trend ? (
				<Sparkline
					values={ trend.points.map(
						( point ) => point.alerts_warning ?? null
					) }
					days={ trend.days }
					tone="warning"
				/>
			) : null,
		},
	];
	if ( inventory ) {
		const { plugins, themes } = inventory;
		tiles.push(
			{
				key: 'updates',
				icon: update,
				label: __( 'Updates available', 'multisite-radar' ),
				value: plugins.updates + themes.updates,
				detail: pair( plugins.updates, themes.updates ),
				href: pageUrl(
					plugins.updates === 0 && themes.updates > 0
						? 'themes'
						: 'plugins',
					{ has_update: '1' }
				),
			},
			{
				key: 'unused',
				icon: archive,
				label: __( 'Unused plugins and themes', 'multisite-radar' ),
				value: plugins.unused + themes.unused,
				detail: pair( plugins.unused, themes.unused ),
				href: pageUrl(
					plugins.unused === 0 && themes.unused > 0
						? 'themes'
						: 'plugins',
					{ status: 'unused' }
				),
			}
		);
	}
	return (
		<ul className="msradar-tiles">
			{ tiles.map( ( tile ) => (
				<li
					key={ tile.key }
					className={ `msradar-tile msradar-tile--${ tile.key }` }
				>
					<a className="msradar-tile__link" href={ tile.href }>
						<Icon
							icon={ tile.icon }
							className="msradar-tile__icon"
						/>
						<span className="msradar-tile__value">
							{ formatNumber( tile.value ) }
						</span>
						<span className="msradar-tile__label">
							{ tile.label }
						</span>
						{ tile.detail && (
							<span className="msradar-tile__detail">
								{ tile.detail }
							</span>
						) }
						{ tile.chart }
					</a>
				</li>
			) ) }
		</ul>
	);
}
