import { __, sprintf } from '@wordpress/i18n';
import ExtensionSitesPanel from '../../components/extension-sites-panel';
import Thumb from '../../components/thumb';
import { formatNumber } from '../../utils/format';
import { networkShare, StatusBadge, UpdateBadge } from '../inventory/fields';
import { extensionSitesPath } from '../inventory/query';
import { THEME_TONES, THEME_USED, themeStatusLabels } from './fields';

/**
 * Sur un site dont le thème actif est un enfant de ce thème, le dit.
 *
 * @param {Object} theme Thème du panneau.
 * @param {Object} site  Site de la liste.
 */
export function describeSite( theme, site ) {
	const active = site.theme?.stylesheet;
	return active && active !== theme.stylesheet
		? sprintf(
				/* translators: %s: folder of the active child theme. */
				__( 'Parent of the active theme %s', 'multisite-radar' ),
				active
			)
		: null;
}

/**
 * Panneau d'un thème (spec 2.1 § 7) : capture en bannière (initiales sans capture), version, état et mise à jour ;
 * chiffres clés : sites, part du réseau (écart E3), sites qui l'utilisent par un thème enfant (écart E5).
 *
 * @param {Object}     props
 * @param {Object}     props.item       Thème (GET /themes).
 * @param {number}     props.totalSites Sites du réseau.
 * @param {() => void} props.onClose    Ferme le panneau.
 */
export default function ThemePanel( { item, totalSites, onClose } ) {
	return (
		<ExtensionSitesPanel
			title={ item.name }
			path={ ( args ) => extensionSitesPath( 'themes', item.id, args ) }
			describe={ ( site ) => describeSite( item, site ) }
			banner={ item.screenshot_url }
			thumb={
				item.screenshot_url ? null : (
					<Thumb
						name={ item.name }
						id={ item.id }
						size={ 48 }
						shape="wide"
					/>
				)
			}
			subtitle={
				item.version
					? sprintf(
							/* translators: %s: version number. */
							__( 'Version %s', 'multisite-radar' ),
							item.version
						)
					: item.stylesheet
			}
			badges={
				<>
					<StatusBadge
						item={ item }
						labels={ themeStatusLabels() }
						tones={ THEME_TONES }
						used={ THEME_USED }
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
					key: 'children',
					label: __( 'Through a child theme', 'multisite-radar' ),
					value: formatNumber( item.parent_count ),
				},
			] }
			onClose={ onClose }
		/>
	);
}
