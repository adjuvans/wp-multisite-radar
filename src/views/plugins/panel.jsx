import { __, sprintf } from '@wordpress/i18n';
import ExtensionSitesPanel from '../../components/extension-sites-panel';
import Thumb from '../../components/thumb';
import { useResource } from '../../hooks/use-resource';
import { buildPath } from '../../store/paths';
import { formatNumber } from '../../utils/format';
import { networkShare, StatusBadge, UpdateBadge } from '../inventory/fields';
import { extensionSitesPath } from '../inventory/query';
import {
	PLUGIN_TONES,
	PLUGIN_USED,
	pluginBadgeLabels,
	pluginStatusLabels,
} from './fields';

/**
 * Précision du panneau d'un plugin activé sur tout le réseau.
 *
 * @param {Object} plugin Plugin.
 */
export function panelNote( plugin ) {
	return plugin.network_active
		? __(
				'Network activated: every site of the network loads this plugin.',
				'multisite-radar'
			)
		: null;
}

/**
 * Panneau d'un plugin (spec 2.1 § 7) : bannière et icône, fichier et version, état et mise à jour ; chiffres clés :
 * sites, part du réseau (écart E3), sites qui l'utilisent et ont une alerte (écart E4).
 *
 * @param {Object}     props
 * @param {Object}     props.item       Plugin (GET /plugins).
 * @param {number}     props.totalSites Sites du réseau.
 * @param {() => void} props.onClose    Ferme le panneau.
 */
export default function PluginPanel( { item, totalSites, onClose } ) {
	const alerts = useResource(
		buildPath( '/sites', {
			alert_level: 'error,warning,info',
			page: 1,
			per_page: 1,
			plugin: item.file,
		} )
	);
	let withAlerts = '…';
	if ( alerts.error ) {
		withAlerts = '—';
	} else if ( alerts.data ) {
		withAlerts = formatNumber( alerts.total || 0 );
	}
	return (
		<ExtensionSitesPanel
			title={ item.name }
			path={ ( args ) => extensionSitesPath( 'plugins', item.id, args ) }
			note={ panelNote( item ) }
			banner={ item.banner_url }
			thumb={
				<Thumb
					src={ item.icon_url }
					name={ item.name }
					id={ item.id }
					size={ 48 }
				/>
			}
			subtitle={
				item.version
					? sprintf(
							/* translators: 1: plugin file, 2: version number. */
							__( '%1$s · version %2$s', 'multisite-radar' ),
							item.file,
							item.version
						)
					: item.file
			}
			badges={
				<>
					<StatusBadge
						item={ item }
						labels={ {
							...pluginStatusLabels(),
							...pluginBadgeLabels(),
						} }
						tones={ PLUGIN_TONES }
						used={ PLUGIN_USED }
					/>
					{ item.update_version && (
						<>
							{ ' ' }
							<UpdateBadge version={ item.update_version } />
						</>
					) }
				</>
			}
			kpis={ [
				{
					key: 'sites',
					label: __( 'Sites', 'multisite-radar' ),
					value: formatNumber( item.sites_count ),
				},
				{
					key: 'share',
					label: __( 'Share of the network', 'multisite-radar' ),
					value: networkShare( item.sites_count, totalSites ),
				},
				{
					key: 'alerts',
					label: __( 'Sites with alerts', 'multisite-radar' ),
					value: withAlerts,
				},
			] }
			onClose={ onClose }
		/>
	);
}
