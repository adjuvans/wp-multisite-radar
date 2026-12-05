import { expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { createRegistry, RegistryProvider } from '@wordpress/data';
import apiFetch from '@wordpress/api-fetch';
import { createCoreStore } from '../../../store';
import UserPanel from '..';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

function renderPanel( body ) {
	const preload = {
		'/multisite-radar/v1/users/7': { body, headers: {} },
	};
	window.msradarAdmin = { pages: {}, preload };
	const registry = createRegistry();
	registry.register( createCoreStore( preload ) );
	const panel = ( userId, title ) => (
		<RegistryProvider value={ registry }>
			<UserPanel userId={ userId } title={ title } onClose={ vi.fn() } />
		</RegistryProvider>
	);
	const { rerender } = render( panel( 7, 'jo' ) );
	return {
		showAccount: ( userId, title ) => rerender( panel( userId, title ) ),
	};
}

const ACCOUNT = {
	id: 7,
	login: 'jo',
	display_name: 'Jo Martin',
	first_name: 'Jo',
	last_name: 'Martin',
	email: 'jo@example.test',
	super_admin: false,
	registered_gmt: '2026-01-01T10:00:00',
	edit_url: 'https://example.test/wp-admin/network/user-edit.php?user_id=7',
	published: 5,
	published_elsewhere: 0,
	sites: [
		{
			id: 2,
			name: 'Blog RH',
			admin_url: 'https://example.test/rh/wp-admin/',
			roles: [ { role: 'editor', label: 'Editor' } ],
			published: 5,
		},
		{
			id: 3,
			name: 'Atelier',
			admin_url: 'https://example.test/atelier/wp-admin/',
			roles: [ { role: 'subscriber', label: 'Subscriber' } ],
			published: null,
		},
	],
	sites_total: 4,
};

test( 'the account panel shows the identity, the sites with their role and how many more there are', () => {
	renderPanel( ACCOUNT );

	expect(
		screen.getByRole( 'dialog', { name: 'Jo Martin' } )
	).toBeInTheDocument();
	expect( screen.getByText( 'jo@example.test' ) ).toBeInTheDocument();
	expect( screen.getByRole( 'link', { name: 'Blog RH' } ) ).toHaveAttribute(
		'href',
		'https://example.test/rh/wp-admin/'
	);
	expect( screen.getAllByText( /Editor/ ).length ).toBeGreaterThanOrEqual(
		2
	);
	expect( screen.getByText( 'And 2 more sites.' ) ).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: 'Edit the account' } )
	).toHaveAttribute( 'href', ACCOUNT.edit_url );
} );

test( 'content published on sites the account is not a member of gets its own line, so the total matches the list (choice C)', () => {
	renderPanel( { ...ACCOUNT, published: 9, published_elsewhere: 4 } );

	expect(
		screen.getByText( 'On other sites (not a member) · 4 published' )
	).toBeInTheDocument();
	expect( screen.getByText( '9' ) ).toBeInTheDocument();
} );

test( 'no line for other sites when the account published nothing there', () => {
	renderPanel( ACCOUNT );

	expect( screen.queryByText( /On other sites/ ) ).not.toBeInTheDocument();
} );

test( 'without the e-mail the panel shows no e-mail row', () => {
	const { email, ...withoutEmail } = ACCOUNT;
	renderPanel( { ...withoutEmail, sites_total: 2 } );

	expect( screen.queryByText( 'Email' ) ).not.toBeInTheDocument();
	expect( screen.queryByText( /more site/ ) ).not.toBeInTheDocument();
	expect( email ).toBe( 'jo@example.test' );
} );

test( 'while the next account loads, the panel shows its title and a skeleton, not the previous account', () => {
	// Le compte 8 n'est pas préchargé : apiFetch, simulé, ne répond jamais.
	apiFetch.mockImplementation( () => new Promise( () => {} ) );
	const { showAccount } = renderPanel( ACCOUNT );
	expect( screen.getByText( 'jo@example.test' ) ).toBeInTheDocument();

	showAccount( 8, 'sam' );

	expect( screen.getByRole( 'dialog', { name: 'sam' } ) ).toBeInTheDocument();
	expect( screen.getByText( 'Loading the account…' ) ).toBeInTheDocument();
	expect( screen.queryByText( 'jo@example.test' ) ).not.toBeInTheDocument();
	expect(
		screen.queryByRole( 'link', { name: 'Edit the account' } )
	).not.toBeInTheDocument();
} );

test( 'the header shows the round avatar, the e-mail and the role badges; three key figures follow', () => {
	renderPanel( {
		...ACCOUNT,
		super_admin: true,
		avatar_url: 'https://secure.gravatar.com/avatar/abc?s=96',
	} );

	const dialog = screen.getByRole( 'dialog', { name: 'Jo Martin' } );
	const header = dialog.querySelector( '.msradar-panel-header' );
	expect( header.querySelector( 'img' ) ).toHaveClass(
		'msradar-thumb--round'
	);
	expect(
		within( header ).getByText( 'jo@example.test' )
	).toBeInTheDocument();
	expect( within( header ).getByText( 'Super admin' ) ).toHaveClass(
		'msradar-badge'
	);
	expect( within( header ).getByText( 'Editor' ) ).toHaveClass(
		'msradar-badge'
	);
	expect( within( header ).getByText( 'Subscriber' ) ).toHaveClass(
		'msradar-badge'
	);
	expect(
		within( dialog.querySelector( '.msradar-kpis' ) )
			.getAllByRole( 'listitem' )
			.map( ( item ) => item.textContent )
	).toEqual( [ '4Sites', '5Published content', '2026Registered in' ] );
} );

test( 'each site of the account shows its icon, its role and its published content', () => {
	renderPanel( {
		...ACCOUNT,
		sites: ACCOUNT.sites.map( ( site, index ) => ( {
			...site,
			icon_url:
				index === 0 ? 'https://example.test/rh/icon-64.png' : null,
		} ) ),
	} );

	const items = within(
		screen.getByRole( 'region', { name: 'Sites' } )
	).getAllByRole( 'listitem' );
	expect( items[ 0 ].querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://example.test/rh/icon-64.png'
	);
	expect( items[ 0 ] ).toHaveTextContent( 'Editor · 5 published' );
	expect(
		items[ 1 ].querySelector( '.msradar-thumb--initials' )
	).toHaveTextContent( 'A' );
} );

test( 'without avatar the header shows round initials', () => {
	renderPanel( { ...ACCOUNT, avatar_url: null } );

	const initials = document.querySelector(
		'.msradar-panel-header .msradar-thumb--initials'
	);
	expect( initials ).toHaveClass( 'msradar-thumb--round' );
	expect( initials ).toHaveTextContent( 'JM' );
} );
