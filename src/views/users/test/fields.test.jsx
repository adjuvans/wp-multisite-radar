import { expect, test } from 'vitest';
import { render } from '@testing-library/react';
import { getUsersFields } from '../fields';

test( 'an account shows its round avatar, or its initials, in front of its login', () => {
	const login = getUsersFields().find( ( field ) => field.id === 'login' );
	const { container, rerender } = render(
		login.render( {
			item: {
				id: 7,
				login: 'jo',
				display_name: 'Jo Martin',
				avatar_url: 'https://secure.gravatar.com/avatar/abc?s=96',
			},
			field: login,
		} )
	);
	expect( container.querySelector( 'img' ) ).toHaveClass(
		'msradar-thumb--round'
	);
	expect( container ).toHaveTextContent( 'jo' );

	rerender(
		login.render( {
			item: { id: 8, login: 'sam', display_name: '', avatar_url: null },
			field: login,
		} )
	);
	expect(
		container.querySelector( '.msradar-thumb--initials' )
	).toHaveTextContent( 'S' );
} );
