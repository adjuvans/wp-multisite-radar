import { expect, test } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import Thumb, { colorIndex, hash, initials, INITIALS_COLORS } from '../thumb';

test( 'an image is decorative, lazy and sized', () => {
	const { container } = render(
		<Thumb src="https://ps.w.org/akismet/icon.svg" name="Akismet" />
	);
	const img = container.querySelector( 'img' );

	expect( img ).toHaveAttribute( 'alt', '' );
	expect( img ).toHaveAttribute( 'loading', 'lazy' );
	expect( img ).toHaveAttribute( 'decoding', 'async' );
	expect( img ).toHaveAttribute( 'width', '36' );
	expect( img ).toHaveAttribute( 'height', '36' );
	expect( img ).toHaveClass( 'msradar-thumb--square' );
} );

test( 'an image that fails to load falls back to the initials, and a new address is tried again', () => {
	const { container, rerender } = render(
		<Thumb src="https://example.test/gone.png" name="Blog RH" />
	);

	fireEvent.error( container.querySelector( 'img' ) );

	expect( container.querySelector( 'img' ) ).toBeNull();
	const fallback = container.querySelector( '.msradar-thumb--initials' );
	expect( fallback ).toHaveTextContent( 'BR' );
	expect( fallback ).toHaveAttribute( 'aria-hidden', 'true' );

	rerender( <Thumb src="https://example.test/new.png" name="Blog RH" /> );
	expect( container.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://example.test/new.png'
	);
} );

test( 'two initials at most, in capitals', () => {
	expect( initials( 'blog des ressources humaines' ) ).toBe( 'BD' );
	expect( initials( 'Akismet' ) ).toBe( 'A' );
	expect( initials( 'éditions-du-sud' ) ).toBe( 'ÉD' );
	expect( initials( 'akismet/akismet' ) ).toBe( 'AA' );
	expect( initials( '   ' ) ).toBe( '' );
} );

test( 'the colour is stable and follows the name, or the id when the name is empty', () => {
	expect( hash( 'Blog RH' ) ).toBe( hash( 'Blog RH' ) );
	expect( colorIndex( 'Blog RH' ) ).toBeGreaterThanOrEqual( 0 );
	expect( colorIndex( 'Blog RH' ) ).toBeLessThan( INITIALS_COLORS );

	const { container, rerender } = render( <Thumb name="Blog RH" id={ 2 } /> );
	expect(
		container.querySelector(
			`.msradar-thumb--tone-${ colorIndex( 'Blog RH' ) }`
		)
	).not.toBeNull();

	rerender( <Thumb name="" id={ 42 } /> );
	const byId = container.querySelector( '.msradar-thumb--initials' );
	expect( byId ).toHaveClass( `msradar-thumb--tone-${ colorIndex( '42' ) }` );
	expect( byId ).toHaveTextContent( '4' );
} );

test( 'names spread over the palette', () => {
	const tones = new Set(
		Array.from( { length: 60 }, ( _, index ) =>
			colorIndex( `Site ${ index }` )
		)
	);
	expect( tones.size ).toBeGreaterThanOrEqual( 6 );
} );

test( 'shapes and sizes, with a 4:3 crop for screenshots', () => {
	const { container, rerender } = render(
		<Thumb
			src="https://example.test/a.png"
			name="A"
			shape="round"
			size={ 24 }
		/>
	);
	expect( container.querySelector( 'img' ) ).toHaveClass(
		'msradar-thumb--round',
		'msradar-thumb--size-24'
	);

	rerender(
		<Thumb
			src="https://example.test/a.png"
			name="A"
			shape="wide"
			size={ 48 }
		/>
	);
	expect( container.querySelector( 'img' ) ).toHaveAttribute( 'width', '64' );

	rerender(
		<Thumb
			src="https://example.test/a.png"
			name="A"
			size={ 40 }
			shape="hexagon"
		/>
	);
	const img = container.querySelector( 'img' );
	expect( img ).toHaveClass(
		'msradar-thumb--square',
		'msradar-thumb--size-36'
	);
} );
