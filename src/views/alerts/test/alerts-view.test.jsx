import { expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRegistry, RegistryProvider } from '@wordpress/data';
import { store as noticesStore } from '@wordpress/notices';
import apiFetch from '@wordpress/api-fetch';
import { createCoreStore } from '../../../store';
import AlertsView from '..';

vi.mock( '@wordpress/api-fetch', () => ( {
	default: vi.fn( () => new Promise( () => {} ) ),
} ) );

function alertsPreload() {
	return {
		'/multisite-radar/v1/preferences': { body: {}, headers: {} },
		'/multisite-radar/v1/alerts/summary': {
			body: {
				by_rule: [
					{
						rule: 'no_users',
						label: 'Site without users',
						severity: 'error',
						enabled: true,
						count: 1,
					},
				],
			},
			headers: {},
		},
		'/multisite-radar/v1/alerts?order=asc&orderby=rule&page=1&per_page=20':
			{
				body: [
					{
						id: '2:no_users',
						site: {
							id: 2,
							name: 'Site vide',
							url: 'https://example.test/vide/',
							admin_url: 'https://example.test/vide/wp-admin/',
						},
						rule: 'no_users',
						label: 'Site without users',
						severity: 'error',
						message: 'No user is attached to this site.',
					},
				],
				headers: { 'X-WP-Total': '1', 'X-WP-TotalPages': '1' },
			},
	};
}

test( 'renders the preloaded alerts without any request', async () => {
	window.history.replaceState(
		null,
		'',
		'/wp-admin/network/admin.php?page=multisite-radar-alerts'
	);
	const preload = alertsPreload();
	window.msradarAdmin = {
		view: 'alerts',
		canManage: true,
		pages: {},
		preload,
	};
	const registry = createRegistry();
	registry.register( noticesStore );
	registry.register( createCoreStore( preload ) );

	render(
		<RegistryProvider value={ registry }>
			<AlertsView />
		</RegistryProvider>
	);

	expect( screen.getByText( 'Site vide' ) ).toBeInTheDocument();
	// Sorted by rule: DataViews shows the group header.
	expect(
		screen.getByText( 'Rule: Site without users' )
	).toBeInTheDocument();
	await act( async () => {
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
	} );
	expect(
		screen.getByText( 'No user is attached to this site.' )
	).toBeInTheDocument();
	expect( apiFetch ).not.toHaveBeenCalled();
} );

test( 'a list that is not preloaded shows a skeleton', () => {
	window.history.replaceState(
		null,
		'',
		'/wp-admin/network/admin.php?page=multisite-radar-alerts&s=nothing-preloaded'
	);
	const preload = {
		'/multisite-radar/v1/preferences': { body: {}, headers: {} },
		'/multisite-radar/v1/alerts/summary': {
			body: { by_rule: [] },
			headers: {},
		},
	};
	window.msradarAdmin = {
		view: 'alerts',
		canManage: true,
		pages: {},
		preload,
	};
	const registry = createRegistry();
	registry.register( noticesStore );
	registry.register( createCoreStore( preload ) );

	render(
		<RegistryProvider value={ registry }>
			<AlertsView />
		</RegistryProvider>
	);

	expect( screen.getByText( 'Loading alerts…' ) ).toBeInTheDocument();
} );

test( 'a click on a row opens the site panel without leaving the Alerts screen', async () => {
	window.history.replaceState(
		null,
		'',
		'/wp-admin/network/admin.php?page=multisite-radar-alerts'
	);
	const preload = alertsPreload();
	window.msradarAdmin = {
		view: 'alerts',
		canManage: true,
		pages: {},
		preload,
	};
	const registry = createRegistry();
	registry.register( noticesStore );
	registry.register( createCoreStore( preload ) );
	render(
		<RegistryProvider value={ registry }>
			<AlertsView />
		</RegistryProvider>
	);
	await act( async () => {
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
	} );

	fireEvent.click( screen.getByText( 'No user is attached to this site.' ) );

	// Le panneau demande /sites/2 : apiFetch, simulé, ne répond jamais ; le titre vient des sites de la page.
	expect(
		screen.getByRole( 'dialog', { name: 'Site vide' } )
	).toBeInTheDocument();
	expect( window.location.search ).toContain( 'page=multisite-radar-alerts' );
	expect( window.location.search ).toContain( 'site=2' );
} );

const PLUGINS_URL =
	'https://example.test/wp-admin/network/admin.php?page=multisite-radar-plugins';

const RULES = [
	{
		rule: 'high_media',
		label: 'Many media files',
		description: 'The site holds many media files.',
		severity: 'info',
		enabled: true,
		count: 2,
	},
	{
		rule: 'inactive',
		label: 'Inactive site',
		description: 'Nothing was published for months.',
		severity: 'warning',
		enabled: true,
		count: 4,
	},
	{
		rule: 'no_users',
		label: 'Site without users',
		description: 'No user account is attached to the site.',
		severity: 'error',
		enabled: true,
		count: 1,
	},
	{
		rule: 'updates_pending',
		label: 'Pending updates',
		description: 'A plugin or theme has an update available.',
		severity: 'warning',
		enabled: true,
		count: 6,
	},
	{
		rule: 'search_hidden',
		label: 'Hidden from search engines',
		description: 'Disabled rule.',
		severity: 'error',
		enabled: false,
		count: 3,
	},
	{
		rule: 'no_admin',
		label: 'Site without administrator',
		description: 'No site has it.',
		severity: 'error',
		enabled: true,
		count: 0,
	},
];

function cardsPreload() {
	const preload = alertsPreload();
	preload[ '/multisite-radar/v1/alerts/summary' ] = {
		body: { by_rule: RULES },
		headers: {},
	};
	return preload;
}

function renderAlerts( preload, query = '' ) {
	window.history.replaceState(
		null,
		'',
		`/wp-admin/network/admin.php?page=multisite-radar-alerts${ query }`
	);
	window.msradarAdmin = {
		view: 'alerts',
		canManage: true,
		pages: { plugins: PLUGINS_URL },
		preload,
	};
	const registry = createRegistry();
	registry.register( noticesStore );
	registry.register( createCoreStore( preload ) );
	return render(
		<RegistryProvider value={ registry }>
			<AlertsView />
		</RegistryProvider>
	);
}

async function settle() {
	await act( async () => {
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
	} );
}

function cardOf( title ) {
	return screen
		.getByRole( 'heading', { name: title } )
		.closest( '.msradar-attention' );
}

test( 'the attention cards show the rules with sites, the most severe first', async () => {
	renderAlerts( cardsPreload() );

	const grid = screen.getByRole( 'list', { name: 'Alert rules with sites' } );
	// Titres de niveau 2 : rien n'est au-dessus d'eux sur l'écran Alertes.
	expect(
		within( grid )
			.getAllByRole( 'heading', { level: 2 } )
			.map( ( heading ) => heading.textContent )
	).toEqual( [
		'Site without users · 1',
		'Pending updates · 6',
		'Inactive site · 4',
		'Many media files · 2',
	] );
	expect(
		within( grid ).getByText( 'No user account is attached to the site.' )
	).toBeInTheDocument();
	await settle();
} );

test( 'a card filters the table by its rule; a second click, or its pill, removes the filter', async () => {
	renderAlerts( cardsPreload() );
	const card = cardOf( 'Site without users · 1' );
	const button = within( card ).getByRole( 'button', {
		name: 'See the sites',
	} );

	fireEvent.click( button );
	expect( window.location.search ).toContain( 'rule=no_users' );
	expect( button ).toHaveAttribute( 'aria-pressed', 'true' );
	expect( card ).toHaveClass( 'is-selected' );
	expect(
		screen.getByRole( 'button', {
			name: 'Remove the filter: Site without users',
		} )
	).toHaveTextContent( 'Site without users' );

	fireEvent.click( button );
	expect( window.location.search ).not.toContain( 'rule=' );
	expect(
		screen.queryByRole( 'button', { name: /^Remove the filter/ } )
	).toBeNull();

	fireEvent.click( button );
	fireEvent.click(
		screen.getByRole( 'button', {
			name: 'Remove the filter: Site without users',
		} )
	);
	expect( window.location.search ).not.toContain( 'rule=' );
	expect( button ).not.toHaveAttribute( 'aria-pressed', 'true' );
	await settle();
} );

test( 'a rule filter from the address highlights its cards, one pill per rule, and removing one keeps the other', async () => {
	renderAlerts( cardsPreload(), '&rule=inactive,no_users' );

	expect(
		screen
			.getAllByRole( 'button', { name: 'See the sites' } )
			.filter(
				( button ) => button.getAttribute( 'aria-pressed' ) === 'true'
			)
	).toHaveLength( 2 );
	expect(
		screen.getByRole( 'button', {
			name: 'Remove the filter: Inactive site',
		} )
	).toBeInTheDocument();

	fireEvent.click(
		screen.getByRole( 'button', {
			name: 'Remove the filter: Site without users',
		} )
	);

	expect( window.location.search ).toContain( 'rule=inactive' );
	expect( window.location.search ).not.toContain( 'no_users' );
	expect( cardOf( 'Inactive site · 4' ) ).toHaveClass( 'is-selected' );
	await settle();
} );

test( 'the pending updates card also opens the plugins that have an update', async () => {
	renderAlerts( cardsPreload() );

	expect(
		within( cardOf( 'Pending updates · 6' ) ).getByRole( 'link', {
			name: 'Open Plugins',
		} )
	).toHaveAttribute( 'href', `${ PLUGINS_URL }&has_update=1` );
	expect(
		screen.getAllByRole( 'link', { name: 'Open Plugins' } )
	).toHaveLength( 1 );
	await settle();
} );

test( 'the site panel of the Alerts screen offers Analyse again to managers', async () => {
	const preload = alertsPreload();
	preload[ '/multisite-radar/v1/sites/2' ] = {
		body: {
			id: 2,
			name: 'Site vide',
			url: 'https://example.test/vide/',
			admin_url: 'https://example.test/vide/wp-admin/',
			status: { public: true, archived: false, spam: false },
			alert_level: 'error',
			alerts: [],
			extensions: { plugins_local: [], theme: null },
			users: { by_role: {}, privileged: [] },
			post_types: [],
			taxonomies: [],
		},
		headers: {},
	};
	renderAlerts( preload, '&site=2' );
	await settle();
	apiFetch.mockClear();

	fireEvent.click(
		within( screen.getByRole( 'dialog' ) ).getByRole( 'button', {
			name: 'Analyse again',
		} )
	);

	expect( apiFetch ).toHaveBeenCalledWith(
		expect.objectContaining( {
			path: '/multisite-radar/v1/scan',
			method: 'POST',
			data: expect.objectContaining( { scope: 'ids', ids: [ 2 ] } ),
		} )
	);
	await settle();
} );
