/**
 * Trois chiffres clés d'un panneau (spec 2.1 § 3), chacun avec son libellé.
 *
 * @param {Object} props
 * @param {Array}  props.items { key, label, value } ; value est déjà mise en forme.
 */
export default function KpiTiles( { items } ) {
	return (
		<ul className="msradar-kpis">
			{ items.map( ( item ) => (
				<li key={ item.key } className="msradar-kpis__item">
					<span className="msradar-kpis__value">{ item.value }</span>
					<span className="msradar-kpis__label">{ item.label }</span>
				</li>
			) ) }
		</ul>
	);
}
