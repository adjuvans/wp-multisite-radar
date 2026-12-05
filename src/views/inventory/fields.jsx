import { __, _n, sprintf } from '@wordpress/i18n';
import { formatNumber, formatPercent } from '../../utils/format';
import { UPDATE_AVAILABLE } from './query';

/**
 * Nom d'un plugin ou d'un thème, avec son fichier ou son dossier en dessous et sa vignette devant.
 *
 * @param {Object}   props
 * @param {string}   props.name   Nom.
 * @param {string}   props.detail Fichier ou dossier.
 * @param {?Element} props.thumb  Vignette (Thumb), ou null.
 */
export function ExtensionTitle( { name, detail, thumb = null } ) {
	return (
		<span className="msradar-with-thumb">
			{ thumb }
			<span className="msradar-site-title">
				<span className="msradar-site-title__name">{ name }</span>
				<span className="msradar-site-title__url">{ detail }</span>
			</span>
		</span>
	);
}

export function versionField() {
	return {
		id: 'version',
		type: 'text',
		label: __( 'Version', 'multisite-radar' ),
		filterBy: false,
		render: ( { item } ) => item.version || '—',
	};
}

/**
 * Texte d'une pastille d'état : l'état seul, ou suivi du nombre de sites pour un élément utilisé (« Active · 9 sites »).
 *
 * @param {string}   label Libellé de l'état.
 * @param {Object}   item  Plugin ou thème.
 * @param {string[]} used  États dont la pastille dit le nombre de sites.
 */
export function statusText( label, item, used = [] ) {
	if ( ! used.includes( item.status ) ) {
		return label;
	}
	const count = item.sites_count || 0;
	return sprintf(
		/* translators: 1: state of a plugin or theme, 2: number of sites. */
		_n( '%1$s · %2$s site', '%1$s · %2$s sites', count, 'multisite-radar' ),
		label,
		formatNumber( count )
	);
}

/**
 * Pastille d'état : couleur et texte, jamais la couleur seule.
 *
 * @param {Object}                 props
 * @param {Object}                 props.item   Plugin ou thème.
 * @param {Object<string, string>} props.labels État => libellé de la pastille.
 * @param {Object<string, string>} props.tones  État => ton (success, warning, error, info) ; neutre sinon.
 * @param {string[]}               props.used   États dont la pastille dit le nombre de sites.
 */
export function StatusBadge( { item, labels, tones, used = [] } ) {
	const tone = tones[ item.status ];
	return (
		<span
			className={
				tone
					? `msradar-badge msradar-badge--${ tone }`
					: 'msradar-badge'
			}
		>
			{ statusText( labels[ item.status ] || item.status, item, used ) }
		</span>
	);
}

/**
 * Mise à jour disponible : la version visée (« → 5.8 »), écrite en entier pour les lecteurs d'écran.
 *
 * @param {Object} props
 * @param {string} props.version Version proposée.
 */
export function UpdateBadge( { version } ) {
	const full = sprintf(
		/* translators: %s: version number. */
		__( 'Version %s available', 'multisite-radar' ),
		version
	);
	return (
		<span className="msradar-badge msradar-badge--info" title={ full }>
			<span aria-hidden="true">
				{ sprintf(
					/* translators: %s: version number of an available update. */
					__( '→ %s', 'multisite-radar' ),
					version
				) }
			</span>
			<span className="screen-reader-text">{ full }</span>
		</span>
	);
}

/**
 * Statut avec sa pastille.
 *
 * @param {Object<string, string>} labels      Statut => libellé, dans l'ordre des filtres.
 * @param {Object<string, string>} tones       Statut => ton de la pastille ; neutre sinon.
 * @param {Object<string, string>} badgeLabels Statut => libellé plus court dans la pastille (labels sinon).
 * @param {string[]}               used        Statuts dont la pastille dit le nombre de sites.
 */
export function statusField( labels, tones, badgeLabels = labels, used = [] ) {
	return {
		id: 'status',
		type: 'text',
		label: __( 'Status', 'multisite-radar' ),
		elements: Object.entries( labels ).map( ( [ value, label ] ) => ( {
			value,
			label,
		} ) ),
		filterBy: { operators: [ 'isAny' ], isPrimary: true },
		render: ( { item } ) => (
			<StatusBadge
				item={ item }
				labels={ { ...labels, ...badgeLabels } }
				tones={ tones }
				used={ used }
			/>
		),
	};
}

/**
 * Barre proportionnelle au plus grand nombre de sites de la page, puis le nombre ; grise et vide à zéro.
 *
 * @param {Object}  props
 * @param {number}  props.count    Nombre de sites de l'élément.
 * @param {number}  props.max      Plus grand nombre de la page.
 * @param {Element} props.children Nombre écrit.
 */
export function SitesBar( { count, max, children } ) {
	const width =
		max > 0 ? Math.round( ( Math.min( count, max ) / max ) * 100 ) : 0;
	return (
		<span className="msradar-sites-bar">
			<span
				className={
					count > 0
						? 'msradar-sites-bar__track'
						: 'msradar-sites-bar__track is-empty'
				}
				aria-hidden="true"
			>
				<span
					className="msradar-sites-bar__fill"
					style={ { width: `${ width }%` } }
				/>
			</span>
			<span className="msradar-sites-bar__value">{ children }</span>
		</span>
	);
}

/**
 * Ajoute à chaque élément de la page le plus grand nombre de sites de la page (page_max), pour SitesBar.
 *
 * @param {Array} items Éléments de la page.
 */
export function withPageMax( items ) {
	const max = items.reduce(
		( top, item ) => Math.max( top, item.sites_count || 0 ),
		0
	);
	return items.map( ( item ) => ( { ...item, page_max: max } ) );
}

/**
 * Nombre de sites, triable, avec sa barre.
 *
 * @param {?Function} render Rendu particulier du nombre ({ item }) => contenu.
 */
export function sitesCountField( render = null ) {
	return {
		id: 'sites_count',
		type: 'integer',
		label: __( 'Sites', 'multisite-radar' ),
		filterBy: false,
		render: ( { item } ) => (
			<SitesBar
				count={ item.sites_count || 0 }
				max={ item.page_max || 0 }
			>
				{ render
					? render( { item } )
					: formatNumber( item.sites_count ) }
			</SitesBar>
		),
	};
}

export function updateField() {
	return {
		id: 'update_version',
		type: 'text',
		label: __( 'Update', 'multisite-radar' ),
		elements: [
			{
				value: UPDATE_AVAILABLE,
				label: __( 'Update available', 'multisite-radar' ),
			},
		],
		filterBy: { operators: [ 'is' ] },
		getValue: ( { item } ) =>
			item.update_version ? UPDATE_AVAILABLE : '',
		render: ( { item } ) =>
			item.update_version ? (
				<UpdateBadge version={ item.update_version } />
			) : (
				'—'
			),
	};
}

/**
 * Part des sites du réseau qui utilisent l'élément (écart E3 du plan 2.1), plafonnée à 100 %.
 *
 * @param {number} count Sites qui l'utilisent.
 * @param {number} total Sites du réseau (total_sites de GET /inventory/summary).
 */
export function networkShare( count, total ) {
	if ( ! total ) {
		return '—';
	}
	return formatPercent(
		Math.min( 100, Math.round( ( count / total ) * 100 ) )
	);
}
