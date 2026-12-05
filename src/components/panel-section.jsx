import { useInstanceId } from '@wordpress/compose';

/**
 * Section titrée d'un panneau (spec 2.1 § 3) : une région nommée par son titre.
 *
 * @param {Object}  props
 * @param {string}  props.title     Titre.
 * @param {string}  props.className Classe en plus.
 * @param {Element} props.children  Contenu.
 */
export default function PanelSection( { title, className = '', children } ) {
	const id = useInstanceId( PanelSection, 'msradar-panel-section' );
	return (
		<section
			className={ `msradar-panel-section ${ className }`.trim() }
			aria-labelledby={ id }
		>
			<h3 id={ id } className="msradar-panel-section__title">
				{ title }
			</h3>
			{ children }
		</section>
	);
}
