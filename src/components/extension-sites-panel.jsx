import { Notice } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import { pageUrl } from '../admin/config';
import { useResource } from '../hooks/use-resource';
import { displayUrl, formatNumber } from '../utils/format';
import ErrorNotice from './error-notice';
import KpiTiles from './kpi-tiles';
import Pager from './pager';
import PanelSection from './panel-section';
import SidePanel from './side-panel';
import Skeleton from './skeleton';
import Thumb from './thumb';

const PER_PAGE = 20;

/**
 * Panneau d'un plugin ou d'un thème (spec 2.1 § 7) : en-tête illustré, chiffres clés, puis les sites qui l'utilisent
 * (GET /plugins/{id}/sites, GET /themes/{stylesheet}/sites), paginés, chacun avec son icône et un lien vers sa fiche.
 *
 * @param {Object}                    props
 * @param {string}                    props.title         Nom du plugin ou du thème.
 * @param {(args: Object) => string}  props.path          Chemin REST d'une page de sites ({ page, per_page }).
 * @param {?string}                   props.note          Précision affichée au-dessus de la liste.
 * @param {(site: Object) => ?string} props.describe      Précision sur un site.
 * @param {() => void}                props.onClose       Ferme le panneau.
 * @param {?string}                   props.banner        Bannière de l'en-tête.
 * @param {?Element}                  props.thumb         Vignette de l'en-tête.
 * @param {?Element}                  props.fallbackThumb Vignette de repli de l'en-tête (bannière absente ou en échec).
 * @param {?string}                   props.subtitle      Sous-titre de l'en-tête.
 * @param {?Element}                  props.badges        Pastilles de l'en-tête.
 * @param {?Array}                    props.kpis          Chiffres clés ({ key, label, value }).
 */
export default function ExtensionSitesPanel( {
	title,
	path,
	note = null,
	describe = () => null,
	onClose,
	banner = null,
	thumb = null,
	fallbackThumb = null,
	subtitle = null,
	badges = null,
	kpis = null,
} ) {
	const [ page, setPage ] = useState( 1 );
	const sites = useResource( path( { page, per_page: PER_PAGE } ) );
	const total = sites.total || 0;
	const pages = sites.totalPages || 1;

	return (
		<SidePanel
			title={ title }
			focusKey={ title }
			onClose={ onClose }
			banner={ banner }
			thumb={ thumb }
			fallbackThumb={ fallbackThumb }
			subtitle={ subtitle }
			badges={ badges }
		>
			{ kpis && <KpiTiles items={ kpis } /> }
			{ note && (
				<Notice status="info" isDismissible={ false }>
					{ note }
				</Notice>
			) }
			<PanelSection title={ __( 'Sites using it', 'multisite-radar' ) }>
				<ErrorNotice error={ sites.error } onRetry={ sites.retry } />
				{ ! sites.data && ! sites.error && (
					<Skeleton
						lines={ 5 }
						label={ __( 'Loading sites…', 'multisite-radar' ) }
					/>
				) }
				{ sites.data && sites.data.length === 0 && (
					<p>
						{ __( 'No analysed site uses it.', 'multisite-radar' ) }
					</p>
				) }
				{ sites.data && sites.data.length > 0 && (
					<>
						<p>
							{ sprintf(
								/* translators: %s: number of sites. */
								_n(
									'%s site',
									'%s sites',
									total,
									'multisite-radar'
								),
								formatNumber( total )
							) }
						</p>
						<ul
							className="msradar-site-list"
							aria-busy={ sites.isLoading }
						>
							{ sites.data.map( ( site ) => {
								const detail = describe( site );
								return (
									<li key={ site.id }>
										<Thumb
											src={ site.icon_url }
											name={ site.name }
											id={ site.id }
											size={ 24 }
										/>
										<a
											href={ pageUrl( 'sites', {
												site: site.id,
											} ) }
										>
											{ site.name }
										</a>
										<span className="msradar-site-list__url">
											{ displayUrl( site.url ) }
										</span>
										{ detail && (
											<span className="msradar-site-list__detail">
												{ detail }
											</span>
										) }
									</li>
								);
							} ) }
						</ul>
						{ pages > 1 && (
							<Pager
								page={ page }
								pages={ pages }
								onChange={ setPage }
							/>
						) }
					</>
				) }
			</PanelSection>
		</SidePanel>
	);
}
