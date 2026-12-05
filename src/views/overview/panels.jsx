import { Card, CardBody, CardHeader } from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';
import { pageUrl } from '../../admin/config';
import AttentionCard, {
	attentionExtra,
	attentionRules,
} from '../../components/attention-card';
import { severityLabels } from '../../components/badges';
import BarList from '../../components/bar-list';
import Donut from '../../components/donut';
import ErrorNotice from '../../components/error-notice';
import SiteMap from '../../components/site-map';
import Skeleton from '../../components/skeleton';
import Thumb from '../../components/thumb';
import { useResource } from '../../hooks/use-resource';
import { buildPath } from '../../store/paths';
import { formatNumber } from '../../utils/format';

/**
 * Les cinq extensions les plus utilisées (même chemin que Admin\Preload, vue overview).
 */
export const TOP_PLUGINS_ARGS = {
	order: 'desc',
	orderby: 'sites_count',
	page: 1,
	per_page: 5,
};

const ATTENTION_PREVIEW = 3;

/**
 * « À traiter maintenant » : les trois cartes les plus graves du fil d'attention et « Tout voir (N) » (écart E9).
 *
 * @param {Object} props
 * @param {Array}  props.rules by_rule de GET /alerts/summary.
 */
export function NeedsAttention( { rules } ) {
	const all = attentionRules( rules );
	const alerts = pageUrl( 'alerts' );
	return (
		<Card className="msradar-needs-attention">
			<CardHeader>
				<h2>{ __( 'Needs attention now', 'multisite-radar' ) }</h2>
				{ all.length > 0 && alerts && (
					<a href={ alerts }>
						{ sprintf(
							/* translators: %s: number of alert rules with sites. */
							__( 'See all (%s)', 'multisite-radar' ),
							formatNumber( all.length )
						) }
					</a>
				) }
			</CardHeader>
			<CardBody>
				{ all.length === 0 ? (
					<p>
						{ __(
							'Nothing needs attention: no site has an alert.',
							'multisite-radar'
						) }
					</p>
				) : (
					<ul className="msradar-attention-grid msradar-attention-grid--compact">
						{ all.slice( 0, ATTENTION_PREVIEW ).map( ( rule ) => (
							<li key={ rule.rule }>
								<AttentionCard
									rule={ rule }
									href={ pageUrl( 'alerts', {
										rule: rule.rule,
									} ) }
									extra={ attentionExtra( rule ) }
								/>
							</li>
						) ) }
					</ul>
				) }
			</CardBody>
		</Card>
	);
}

/**
 * Carte du réseau (GET /overview/map) : une case par site ; un clic ouvre sa fiche dans l'écran Sites.
 */
export function NetworkMap() {
	const map = useResource( buildPath( '/overview/map' ) );
	return (
		<Card className="msradar-network-map">
			<CardHeader>
				<h2>{ __( 'Network map', 'multisite-radar' ) }</h2>
			</CardHeader>
			<CardBody>
				<ErrorNotice error={ map.error } onRetry={ map.retry } />
				{ ! map.data && ! map.error && (
					<Skeleton
						lines={ 3 }
						label={ __(
							'Loading the network map…',
							'multisite-radar'
						) }
					/>
				) }
				{ map.data && map.data.sites.length === 0 && (
					<p>{ __( 'No site to draw yet.', 'multisite-radar' ) }</p>
				) }
				{ map.data && map.data.sites.length > 0 && (
					<SiteMap
						sites={ map.data.sites }
						total={ map.data.total }
						listUrl={ pageUrl( 'sites' ) }
						onOpen={ ( id ) =>
							window.location.assign(
								pageUrl( 'sites', { site: id } )
							)
						}
					/>
				) }
			</CardBody>
		</Card>
	);
}

/**
 * Santé du réseau : sites analysés par gravité la plus haute, et la part des sites sans alerte au centre.
 *
 * @param {Object} props
 * @param {Object} props.summary GET /alerts/summary.
 */
export function NetworkHealth( { summary } ) {
	const labels = severityLabels();
	const scanned = summary.scanned_sites;
	const clean = Math.max( 0, scanned - summary.sites_with_alerts );
	const share = scanned > 0 ? Math.round( ( clean / scanned ) * 100 ) : null;
	return (
		<Card className="msradar-network-health">
			<CardHeader>
				<h2>{ __( 'Network health', 'multisite-radar' ) }</h2>
			</CardHeader>
			<CardBody>
				<Donut
					label={ __(
						'Analysed sites by highest alert',
						'multisite-radar'
					) }
					center={
						share === null
							? '—'
							: sprintf(
									/* translators: %s: a percentage. */
									__( '%s%%', 'multisite-radar' ),
									formatNumber( share )
								)
					}
					centerLabel={ __( 'without alert', 'multisite-radar' ) }
					segments={ [
						{
							key: 'error',
							label: labels.error,
							value: summary.by_severity.error,
							tone: 'error',
						},
						{
							key: 'warning',
							label: labels.warning,
							value: summary.by_severity.warning,
							tone: 'warning',
						},
						{
							key: 'info',
							label: labels.info,
							value: summary.by_severity.info,
							tone: 'info',
						},
						{
							key: 'none',
							label: labels.none,
							value: clean,
							tone: 'none',
						},
					] }
				/>
			</CardBody>
		</Card>
	);
}

/**
 * Les cinq extensions les plus utilisées, en barres avec leur icône ; une extension inutilisée n'y figure pas.
 */
export function TopPlugins() {
	const plugins = useResource( buildPath( '/plugins', TOP_PLUGINS_ARGS ) );
	const used = ( plugins.data || [] ).filter(
		( item ) => item.sites_count > 0
	);
	return (
		<Card className="msradar-top-plugins">
			<CardHeader>
				<h2>{ __( 'Most used plugins', 'multisite-radar' ) }</h2>
			</CardHeader>
			<CardBody>
				<ErrorNotice
					error={ plugins.error }
					onRetry={ plugins.retry }
				/>
				{ ! plugins.data && ! plugins.error && (
					<Skeleton
						lines={ 5 }
						label={ __( 'Loading plugins…', 'multisite-radar' ) }
					/>
				) }
				{ plugins.data && used.length === 0 && (
					<p>
						{ __(
							'No analysed site uses a plugin yet.',
							'multisite-radar'
						) }
					</p>
				) }
				{ used.length > 0 && (
					<BarList
						label={ __( 'Most used plugins', 'multisite-radar' ) }
						items={ used.map( ( item ) => ( {
							key: item.id,
							label: item.name,
							value: item.sites_count,
							valueText: sprintf(
								/* translators: %s: number of sites. */
								_n(
									'%s site',
									'%s sites',
									item.sites_count,
									'multisite-radar'
								),
								formatNumber( item.sites_count )
							),
							href: pageUrl( 'plugins', { s: item.name } ),
							thumb: (
								<Thumb
									src={ item.icon_url }
									name={ item.name }
									id={ item.id }
									size={ 24 }
								/>
							),
						} ) ) }
					/>
				) }
			</CardBody>
		</Card>
	);
}
