import { expect, test } from 'vitest';
import { render } from '@testing-library/react';
import { SiteTitle } from '../fields';

test( 'a site shows its icon, or its initials, in front of its name', () => {
	const { container, rerender } = render(
		<SiteTitle
			item={ {
				id: 2,
				name: 'Blog RH',
				url: 'https://example.test/rh/',
				icon_url: 'https://example.test/rh/icon-64.png',
			} }
		/>
	);
	expect( container.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://example.test/rh/icon-64.png'
	);
	expect(
		container.querySelector( '.msradar-site-title__name' )
	).toHaveTextContent( 'Blog RH' );

	rerender(
		<SiteTitle
			item={ {
				id: 3,
				name: 'Site vide',
				url: 'https://example.test/vide/',
				icon_url: null,
			} }
		/>
	);
	expect(
		container.querySelector( '.msradar-thumb--initials' )
	).toHaveTextContent( 'SV' );
} );
