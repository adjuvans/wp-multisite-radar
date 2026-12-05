import { formatNumber } from '../utils/format';

/**
 * Barres horizontales (spec 2.1 § 3) : vignette, libellé (lien s'il y a une adresse), barre proportionnelle à la plus
 * grande valeur, puis la valeur écrite. La barre est décorative.
 *
 * @param {Object} props
 * @param {string} props.label Nom de la liste.
 * @param {Array}  props.items { key, label, value, valueText?, href?, thumb? }.
 */
export default function BarList( { label, items } ) {
	const max = items.reduce( ( top, item ) => Math.max( top, item.value ), 0 );
	return (
		<ul className="msradar-barlist" aria-label={ label }>
			{ items.map( ( item ) => (
				<li key={ item.key } className="msradar-barlist__item">
					<span className="msradar-barlist__thumb">
						{ item.thumb }
					</span>
					<span className="msradar-barlist__label">
						{ item.href ? (
							<a href={ item.href }>{ item.label }</a>
						) : (
							item.label
						) }
					</span>
					<span className="msradar-barlist__bar" aria-hidden="true">
						<span
							className="msradar-barlist__fill"
							style={ {
								width: `${
									max > 0
										? Math.round(
												( item.value / max ) * 100
											)
										: 0
								}%`,
							} }
						/>
					</span>
					<span className="msradar-barlist__value">
						{ item.valueText ?? formatNumber( item.value ) }
					</span>
				</li>
			) ) }
		</ul>
	);
}
