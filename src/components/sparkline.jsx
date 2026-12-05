import { _n, sprintf } from '@wordpress/i18n';
import { formatNumber } from '../utils/format';

const WIDTH = 120;
const HEIGHT = 32;
const PAD = 2;

/**
 * Mini-courbe SVG (spec 2.1 § 3), de 0 au maximum de la période. Le résumé texte (« From 38 to 42 over 30 days »)
 * nomme l'image ; rien n'est tracé avec moins de deux valeurs (pas encore d'historique).
 *
 * @param {Object}         props
 * @param {Array<?number>} props.values Valeurs par jour, du plus ancien au plus récent ; null : jour sans relevé.
 * @param {number}         props.days   Durée de la période, en jours.
 * @param {string}         props.tone   accent ou warning (les seules teintes de style.scss).
 */
export default function Sparkline( { values, days, tone = 'accent' } ) {
	const known = values.filter( ( value ) => typeof value === 'number' );
	if ( known.length < 2 ) {
		return null;
	}
	const max = Math.max( 1, ...known );
	const step = ( WIDTH - 2 * PAD ) / ( known.length - 1 );
	const points = known
		.map(
			( value, index ) =>
				`${ ( PAD + index * step ).toFixed( 1 ) },${ (
					HEIGHT -
					PAD -
					( value / max ) * ( HEIGHT - 2 * PAD )
				).toFixed( 1 ) }`
		)
		.join( ' ' );
	const summary = sprintf(
		/* translators: 1: first value of the period, 2: last value, 3: number of days. */
		_n(
			'From %1$s to %2$s over %3$d day',
			'From %1$s to %2$s over %3$d days',
			days,
			'multisite-radar'
		),
		formatNumber( known[ 0 ] ),
		formatNumber( known[ known.length - 1 ] ),
		days
	);
	return (
		<svg
			className={ `msradar-sparkline msradar-sparkline--${ tone }` }
			viewBox={ `0 0 ${ WIDTH } ${ HEIGHT }` }
			preserveAspectRatio="none"
			role="img"
			aria-label={ summary }
			focusable="false"
		>
			<title>{ summary }</title>
			<polyline points={ points } />
		</svg>
	);
}
