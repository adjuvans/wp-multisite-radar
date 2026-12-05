import { __, sprintf } from '@wordpress/i18n';
import { formatNumber } from '../utils/format';

// Rayon d'un cercle de circonférence 100 : les longueurs d'arc sont des pourcentages.
const RADIUS = 15.9155;

/**
 * Anneau SVG (spec 2.1 § 3) : une part par segment, en partant du haut, dans le sens des aiguilles d'une montre.
 * L'anneau est décoratif ; la légende écrit chaque valeur et le centre la part principale.
 *
 * @param {Object} props
 * @param {string} props.label       Titre du graphique (lu par les lecteurs d'écran).
 * @param {string} props.center      Valeur au centre (« 60% »).
 * @param {string} props.centerLabel Ce que mesure le centre.
 * @param {Array}  props.segments    { key, label, value, tone } ; tone : error, warning, info ou none.
 */
export default function Donut( { label, center, centerLabel, segments } ) {
	const total = segments.reduce( ( sum, segment ) => sum + segment.value, 0 );
	const arcs = [];
	let before = 0;
	if ( total > 0 ) {
		segments.forEach( ( segment ) => {
			if ( segment.value <= 0 ) {
				return;
			}
			const length = ( segment.value / total ) * 100;
			arcs.push( { ...segment, length, offset: 25 - before } );
			before += length;
		} );
	}
	return (
		<figure className="msradar-donut">
			<div className="msradar-donut__ring">
				<svg viewBox="0 0 42 42" aria-hidden="true" focusable="false">
					<circle
						className="msradar-donut__track"
						cx="21"
						cy="21"
						r={ RADIUS }
					/>
					{ arcs.map( ( arc ) => (
						<circle
							key={ arc.key }
							className={ `msradar-donut__segment msradar-donut__segment--${ arc.tone }` }
							cx="21"
							cy="21"
							r={ RADIUS }
							strokeDasharray={ `${ arc.length.toFixed( 2 ) } ${ (
								100 - arc.length
							).toFixed( 2 ) }` }
							strokeDashoffset={ arc.offset.toFixed( 2 ) }
						/>
					) ) }
				</svg>
				<p className="msradar-donut__center">
					<strong>{ center }</strong>
					<span>{ centerLabel }</span>
				</p>
			</div>
			<figcaption className="screen-reader-text">{ label }</figcaption>
			<ul className="msradar-donut__legend">
				{ segments.map( ( segment ) => (
					<li key={ segment.key }>
						<span
							className={ `msradar-donut__swatch msradar-donut__swatch--${ segment.tone }` }
							aria-hidden="true"
						/>
						{ sprintf(
							/* translators: 1: a label (severity, site category or site name), 2: its value. */
							__( '%1$s: %2$s', 'multisite-radar' ),
							segment.label,
							formatNumber( segment.value )
						) }
					</li>
				) ) }
			</ul>
		</figure>
	);
}
