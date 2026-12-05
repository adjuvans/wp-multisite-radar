import { Button } from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';
import ErrorNotice from '../../components/error-notice';
import KpiTiles from '../../components/kpi-tiles';
import PanelSection from '../../components/panel-section';
import SidePanel from '../../components/side-panel';
import Skeleton from '../../components/skeleton';
import Thumb from '../../components/thumb';
import { useResource } from '../../hooks/use-resource';
import { buildPath } from '../../store/paths';
import { formatNumber } from '../../utils/format';
import { DateCell } from '../sites/fields';

/**
 * Rôles du compte sur les sites listés, sans doublon, dans l'ordre de première apparition (pastilles de l'en-tête).
 *
 * @param {Array} sites Sites de la fiche (roles : { role, label }).
 */
export function roleNames( sites = [] ) {
	return [
		...new Set(
			sites.flatMap( ( site ) =>
				site.roles.map( ( role ) => role.label )
			)
		),
	];
}

/**
 * Année d'inscription (UTC), ou « — ».
 *
 * @param {?string} gmt Date d'inscription (Y-m-d\TH:i:s, UTC).
 */
export function registeredYear( gmt ) {
	return gmt ? String( new Date( `${ gmt }Z` ).getUTCFullYear() ) : '—';
}

/**
 * Fiche d'un compte (GET /users/{id}), spec 2.1 § 7 : avatar rond, nom public, e-mail si le compte connecté peut le
 * voir, pastilles (super-admin, rôles) ; chiffres clés ; le compte ; ses sites avec leur icône, son rôle et ses
 * contenus publiés sur chacun, puis la ligne « Sur d'autres sites (non membre) » de la 2.0.0.
 *
 * @param {Object}     props
 * @param {number}     props.userId  Identifiant du compte.
 * @param {string}     props.title   Titre en attendant la fiche (nom de la ligne).
 * @param {() => void} props.onClose Ferme le panneau.
 */
export default function UserPanel( { userId, title, onClose } ) {
	const user = useResource( buildPath( `/users/${ userId }` ) );
	// Pendant le chargement d'un autre compte, useResource garde la fiche précédente : on ne l'affiche pas.
	const data = user.isFresh ? user.data : null;
	const name = data ? data.display_name || data.login : title;
	const fullName = data
		? [ data.first_name, data.last_name ].filter( Boolean ).join( ' ' )
		: '';
	const more = data ? data.sites_total - data.sites.length : 0;

	return (
		<SidePanel
			title={ name }
			focusKey={ userId }
			onClose={ onClose }
			thumb={
				<Thumb
					src={ data ? data.avatar_url : null }
					name={ name }
					id={ userId }
					size={ 48 }
					shape="round"
				/>
			}
			subtitle={ data && data.email ? data.email : null }
			badges={
				data ? (
					<>
						{ data.super_admin && (
							<span className="msradar-badge msradar-badge--info">
								{ __( 'Super admin', 'multisite-radar' ) }
							</span>
						) }
						{ roleNames( data.sites ).map( ( role ) => (
							<span key={ role } className="msradar-badge">
								{ role }
							</span>
						) ) }
					</>
				) : null
			}
			headerActions={
				data ? (
					<Button
						variant="secondary"
						size="compact"
						href={ data.edit_url }
					>
						{ __( 'Edit the account', 'multisite-radar' ) }
					</Button>
				) : null
			}
		>
			<ErrorNotice error={ user.error } onRetry={ user.retry } />
			{ ! data && ! user.error && (
				<Skeleton
					lines={ 5 }
					label={ __( 'Loading the account…', 'multisite-radar' ) }
				/>
			) }
			{ data && (
				<>
					<KpiTiles
						items={ [
							{
								key: 'sites',
								label: __( 'Sites', 'multisite-radar' ),
								value: formatNumber( data.sites_total ),
							},
							{
								key: 'published',
								label: __(
									'Published content',
									'multisite-radar'
								),
								value:
									data.published === null
										? '—'
										: formatNumber( data.published ),
							},
							{
								key: 'registered',
								label: __( 'Registered in', 'multisite-radar' ),
								value: registeredYear( data.registered_gmt ),
							},
						] }
					/>
					<PanelSection title={ __( 'Account', 'multisite-radar' ) }>
						<dl className="msradar-facts">
							<dt>{ __( 'Login', 'multisite-radar' ) }</dt>
							<dd>{ data.login }</dd>
							{ fullName && (
								<>
									<dt>
										{ __(
											'First and last name',
											'multisite-radar'
										) }
									</dt>
									<dd>{ fullName }</dd>
								</>
							) }
							<dt>{ __( 'Registered', 'multisite-radar' ) }</dt>
							<dd>
								<DateCell value={ data.registered_gmt } />
							</dd>
						</dl>
					</PanelSection>
					<PanelSection title={ __( 'Sites', 'multisite-radar' ) }>
						{ data.sites.length === 0 ? (
							<p>{ __( 'No site', 'multisite-radar' ) }</p>
						) : (
							<ul className="msradar-site-list">
								{ data.sites.map( ( site ) => (
									<li key={ site.id }>
										<Thumb
											src={ site.icon_url }
											name={ site.name }
											id={ site.id }
											size={ 24 }
										/>
										<a href={ site.admin_url }>
											{ site.name }
										</a>
										{ ' — ' }
										{ site.roles
											.map( ( role ) => role.label )
											.join( ', ' ) || '—' }
										{ site.published !== null &&
											` · ${ sprintf(
												/* translators: %s: number of published posts. */
												_n(
													'%s published',
													'%s published',
													site.published,
													'multisite-radar'
												),
												formatNumber( site.published )
											) }` }
									</li>
								) ) }
							</ul>
						) }
						{ more > 0 && (
							<p>
								{ sprintf(
									/* translators: %d: number of sites not listed. */
									_n(
										'And %d more site.',
										'And %d more sites.',
										more,
										'multisite-radar'
									),
									more
								) }
							</p>
						) }
						{ data.published_elsewhere > 0 && (
							<p>
								{ __(
									'On other sites (not a member)',
									'multisite-radar'
								) }
								{ ` · ${ sprintf(
									/* translators: %s: number of published posts. */
									_n(
										'%s published',
										'%s published',
										data.published_elsewhere,
										'multisite-radar'
									),
									formatNumber( data.published_elsewhere )
								) }` }
							</p>
						) }
					</PanelSection>
				</>
			) }
		</SidePanel>
	);
}
