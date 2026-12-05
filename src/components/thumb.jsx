import { useState } from '@wordpress/element';

export const INITIALS_COLORS = 8;
const SIZES = [ 24, 36, 48 ];
const SHAPES = [ 'square', 'round', 'wide' ];

/**
 * Hachage FNV-1a 32 bits : le même nom donne la même couleur d'un chargement et d'un navigateur à l'autre.
 *
 * @param {string} text Texte haché.
 * @return {number} Entier non signé.
 */
/* eslint-disable no-bitwise */
export function hash( text ) {
	let value = 0x811c9dc5;
	for ( let index = 0; index < text.length; index++ ) {
		value ^= text.charCodeAt( index );
		value = Math.imul( value, 0x01000193 ) >>> 0;
	}
	return value >>> 0;
}
/* eslint-enable no-bitwise */

/**
 * Teinte des initiales, de 0 à INITIALS_COLORS - 1 (variables --msradar-initials-N de style.scss).
 *
 * @param {string} text Nom, ou identifiant si le nom est vide.
 */
export function colorIndex( text ) {
	return hash( text ) % INITIALS_COLORS;
}

/**
 * Deux lettres au plus : la première de chacun des deux premiers mots, en capitales.
 *
 * @param {string} text Nom ou identifiant.
 */
export function initials( text ) {
	return text
		.trim()
		.split( /[\s\-_./]+/u )
		.filter( Boolean )
		.slice( 0, 2 )
		.map( ( word ) => Array.from( word )[ 0 ] )
		.join( '' )
		.toLocaleUpperCase();
}

/**
 * Vignette d'un site, d'une extension, d'un thème ou d'un compte (spec 2.1 § 3) : l'image, décorative (le nom est
 * écrit à côté), ou des initiales sur un aplat de couleur stable. Une image qui échoue bascule sur les initiales ;
 * une autre adresse est de nouveau essayée.
 *
 * @param {Object}        props
 * @param {?string}       props.src   Adresse de l'image, null sans image.
 * @param {string}        props.name  Nom affiché à côté (initiales et couleur).
 * @param {string|number} props.id    Identifiant, si le nom est vide.
 * @param {number}        props.size  24, 36 ou 48 (36 sinon).
 * @param {string}        props.shape square, round (compte) ou wide (capture 4:3).
 */
export default function Thumb( {
	src = null,
	name = '',
	id = '',
	size = 36,
	shape = 'square',
} ) {
	const [ failed, setFailed ] = useState( null );
	const pixels = SIZES.includes( size ) ? size : 36;
	const form = SHAPES.includes( shape ) ? shape : 'square';
	const className = `msradar-thumb msradar-thumb--${ form } msradar-thumb--size-${ pixels }`;

	if ( src && failed !== src ) {
		return (
			<img
				className={ className }
				src={ src }
				alt=""
				width={
					form === 'wide' ? Math.round( ( pixels * 4 ) / 3 ) : pixels
				}
				height={ pixels }
				loading="lazy"
				decoding="async"
				onError={ () => setFailed( src ) }
			/>
		);
	}
	const key = String( name || '' ).trim() || String( id );
	return (
		<span
			className={ `${ className } msradar-thumb--initials msradar-thumb--tone-${ colorIndex(
				key
			) }` }
			aria-hidden="true"
		>
			{ initials( key ) }
		</span>
	);
}
