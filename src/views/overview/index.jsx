import { Button, Notice } from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';
import { getConfig } from '../../admin/config';
import ErrorNotice from '../../components/error-notice';
import Skeleton from '../../components/skeleton';
import { useResource } from '../../hooks/use-resource';
import { useScan } from '../../hooks/use-scan';
import { buildPath } from '../../store/paths';
import { RecentChanges } from './history';
import {
	NeedsAttention,
	NetworkHealth,
	NetworkMap,
	TopPlugins,
} from './panels';
import { ScanPanel } from './scan-panel';
import { Tiles } from './tiles';

function FirstRun( { total, scan, canManage } ) {
	return (
		<Notice
			status="info"
			isDismissible={ false }
			className="msradar-first-run"
		>
			<p>
				{ sprintf(
					/* translators: %d: number of sites in the network. */
					_n(
						'Multisite Radar has not analysed your %d site yet. The analysis runs in the background; you can also start it now.',
						'Multisite Radar has not analysed your %d sites yet. The analysis runs in the background; you can also start it now.',
						total,
						'multisite-radar'
					),
					total
				) }
			</p>
			{ canManage && (
				<Button
					variant="primary"
					isBusy={ scan.running }
					disabled={ scan.running }
					onClick={ () => scan.start( { scope: 'all' } ) }
				>
					{ __( 'Start the analysis', 'multisite-radar' ) }
				</Button>
			) }
		</Notice>
	);
}

/**
 * Vue d'ensemble en cockpit (spec 2.1 § 5.1) : cinq tuiles ; « À traiter maintenant » et la carte du réseau ;
 * santé du réseau, extensions les plus utilisées et derniers changements ; puis la ligne d'analyse.
 */
export default function OverviewView() {
	const { canManage } = getConfig();
	const summary = useResource( buildPath( '/alerts/summary' ) );
	const status = useResource( buildPath( '/scan/status' ) );
	const inventory = useResource( buildPath( '/inventory/summary' ) );
	const trends = useResource( buildPath( '/reports/trends', { days: 30 } ) );
	const scan = useScan();
	const data = summary.data;
	const firstRun =
		!! data && data.total_sites > 0 && data.scanned_sites === 0;

	return (
		<div className="msradar-overview">
			<ErrorNotice error={ summary.error } onRetry={ summary.retry } />
			<ErrorNotice error={ status.error } onRetry={ status.retry } />
			<ErrorNotice
				error={ inventory.error }
				onRetry={ inventory.retry }
			/>
			<ErrorNotice error={ trends.error } onRetry={ trends.retry } />
			{ firstRun && (
				<FirstRun
					total={ data.total_sites }
					scan={ scan }
					canManage={ canManage }
				/>
			) }
			{ ! data && ! summary.error && (
				<Skeleton
					lines={ 2 }
					label={ __( 'Loading the overview…', 'multisite-radar' ) }
				/>
			) }
			{ data && (
				<Tiles
					summary={ data }
					inventory={ inventory.data }
					trend={ trends.data }
				/>
			) }
			<div className="msradar-overview__row msradar-overview__row--two">
				{ data && <NeedsAttention rules={ data.by_rule } /> }
				<NetworkMap />
			</div>
			<div className="msradar-overview__row msradar-overview__row--three">
				{ data && <NetworkHealth summary={ data } /> }
				<TopPlugins />
				<RecentChanges />
			</div>
			<ScanPanel
				status={ status.data }
				scan={ scan }
				canManage={ canManage }
			/>
		</div>
	);
}
