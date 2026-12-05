import { useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import { formatNumber } from '../utils/format';
import { severityLabels } from './badges';

/**
 * Gravité d'une case selon level (0 à 3) de GET /overview/map.
 */
export const SITE_LEVELS = [ 'none', 'info', 'warning', 'error' ];

const LARGEST = 28;
const SMALLEST = 10;
const FEW = 50;
const MANY = 2000;

// Nombre maximal de cases dessinées, même si l'API en renvoyait davantage.
const MAP_LIMIT = 2000;

/**
 * Côté d'une case, en pixels : 28 jusqu'à 50 sites, 10 à partir de 2 000, en échelle logarithmique entre les deux.
 *
 * @param {number} count Nombre de cases.
 */
export function cellSize( count ) {
	if ( count <= FEW ) {
		return LARGEST;
	}
	if ( count >= MANY ) {
		return SMALLEST;
	}
	const ratio =
		( Math.log( count ) - Math.log( FEW ) ) /
		( Math.log( MANY ) - Math.log( FEW ) );
	return Math.round( LARGEST - ratio * ( LARGEST - SMALLEST ) );
}

/**
 * Carte du réseau (spec 2.1 § 5.2) : une case par site, colorée selon sa gravité la plus haute, dans une liste de
 * boutons. Chaque bouton s'appelle « <site>: <gravité> » ; survol et focus l'écrivent sous la carte ; clic ou Entrée
 * ouvre la fiche. Un lien vers la liste des sites précède la carte ; une légende écrit les gravités.
 *
 * @param {Object}               props
 * @param {Array}                props.sites   Cases [ id, nom, level ] de GET /overview/map ; seules les 2 000 premières sont dessinées.
 * @param {number}               props.total   Nombre de sites du réseau.
 * @param {string}               props.listUrl Adresse de la liste des sites ('' : pas de lien).
 * @param {(id: number) => void} props.onOpen  Ouvre la fiche d'un site.
 */
export default function SiteMap( { sites: allSites, total, listUrl, onOpen } ) {
	const sites = allSites.slice( 0, MAP_LIMIT );
	const [ active, setActive ] = useState( null );
	const labels = severityLabels();
	const level = ( site ) => SITE_LEVELS[ site[ 2 ] ] || 'none';
	const name = ( site ) =>
		sprintf(
			/* translators: 1: a label (severity, site category or site name), 2: its value. */
			__( '%1$s: %2$s', 'multisite-radar' ),
			site[ 1 ],
			labels[ level( site ) ]
		);
	const rest = Math.max( 0, total - sites.length );

	return (
		<div className="msradar-sitemap">
			{ listUrl && (
				<p className="msradar-sitemap__list-link">
					<a href={ listUrl }>
						{ __( 'See the list of sites', 'multisite-radar' ) }
					</a>
				</p>
			) }
			<ul
				className="msradar-sitemap__grid"
				aria-label={ __( 'Sites by highest alert', 'multisite-radar' ) }
				style={ {
					'--msradar-cell': `${ cellSize( sites.length ) }px`,
				} }
			>
				{ sites.map( ( site ) => (
					<li key={ site[ 0 ] }>
						<button
							type="button"
							className={ `msradar-sitemap__cell msradar-sitemap__cell--${ level(
								site
							) }` }
							aria-label={ name( site ) }
							title={ name( site ) }
							onClick={ () => onOpen( site[ 0 ] ) }
							onFocus={ () => setActive( site ) }
							onMouseEnter={ () => setActive( site ) }
						/>
					</li>
				) ) }
			</ul>
			<p className="msradar-sitemap__caption" aria-hidden="true">
				{ active ? name( active ) : ' ' }
			</p>
			{ rest > 0 && (
				<p className="msradar-sitemap__more">
					{ sprintf(
						/* translators: %s: number of sites not drawn on the map. */
						_n(
							'+ %s site',
							'+ %s sites',
							rest,
							'multisite-radar'
						),
						formatNumber( rest )
					) }
				</p>
			) }
			<ul className="msradar-sitemap__legend">
				{ [ 'error', 'warning', 'info', 'none' ].map( ( key ) => (
					<li key={ key }>
						<span
							className={ `msradar-sitemap__swatch msradar-sitemap__cell--${ key }` }
							aria-hidden="true"
						/>
						{ labels[ key ] }
					</li>
				) ) }
			</ul>
		</div>
	);
}
