import { beforeEach, expect, test, vi } from 'vitest';
import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from '@testing-library/react';
import { createRegistry, RegistryProvider } from '@wordpress/data';
import apiFetch from '@wordpress/api-fetch';
import { createCoreStore } from '../../store';
import EventsList from '../events-list';

vi.mock( '@wordpress/api-fetch', () => ( {
	default: vi.fn( () => new Promise( () => {} ) ),
} ) );

const EVENTS = [
	{
		id: 2,
		type: 'plugin_activated',
		site: null,
		subject: 'akismet/akismet.php',
		label: 'Akismet',
		message: 'Plugin Akismet network activated.',
		created_gmt: '2026-09-10T10:00:00',
	},
	{
		id: 1,
		type: 'alert_raised',
		site: {
			id: 5,
			name: 'Blog RH',
			url: 'http://example.test/rh/',
			admin_url: 'http://example.test/rh/wp-admin/',
		},
		subject: 'no_users',
		label: 'Site without users',
		message: 'New alert: Site without users.',
		created_gmt: '2026-09-09T10:00:00',
	},
];

function setup(
	body = EVENTS,
	props = {},
	path = '/multisite-radar/v1/events?page=1&per_page=20'
) {
	window.msradarAdmin = {
		pages: {
			sites: 'https://example.test/wp-admin/network/admin.php?page=multisite-radar-sites',
		},
	};
	const registry = createRegistry();
	registry.register(
		createCoreStore( {
			[ path ]: {
				body,
				headers: {
					'X-WP-Total': String( body.length ),
					'X-WP-TotalPages': '1',
				},
			},
		} )
	);
	return render(
		<RegistryProvider value={ registry }>
			<EventsList { ...props } />
		</RegistryProvider>
	);
}

beforeEach( () => {
	apiFetch.mockClear();
} );

test( 'each change shows its date, its site and its message', () => {
	setup();

	expect(
		screen.getByText( 'Plugin Akismet network activated.' )
	).toBeInTheDocument();
	expect( screen.getByText( 'Whole network' ) ).toBeInTheDocument();
	expect( screen.getByRole( 'link', { name: 'Blog RH' } ) ).toHaveAttribute(
		'href',
		expect.stringContaining( 'site=5' )
	);
} );

test( 'filtering by kind of change asks for that kind only', async () => {
	setup();

	fireEvent.change(
		screen.getByRole( 'combobox', { name: 'Kind of change' } ),
		{
			target: { value: 'alert_raised' },
		}
	);

	await waitFor( () => {
		expect( apiFetch ).toHaveBeenCalledWith(
			expect.objectContaining( {
				path: expect.stringContaining( 'type=alert_raised' ),
			} )
		);
	} );
} );

test( 'without changes, the list says so', () => {
	setup( [] );

	expect( screen.getByText( 'No change recorded yet.' ) ).toBeInTheDocument();
} );

test( 'the compact list of one site has neither filter nor site column', () => {
	setup(
		EVENTS.slice( 1 ),
		{ site: 5, perPage: 5, compact: true },
		'/multisite-radar/v1/events?page=1&per_page=5&site=5'
	);

	expect( screen.queryByRole( 'combobox' ) ).toBeNull();
	expect( screen.queryByRole( 'columnheader', { name: 'Site' } ) ).toBeNull();
	expect(
		screen.getByText( 'New alert: Site without users.' )
	).toBeInTheDocument();
} );

test( 'several lists keep their own, reachable, type filters', () => {
	const registry = createRegistry();
	registry.register( createCoreStore( {} ) );
	render(
		<RegistryProvider value={ registry }>
			<EventsList />
			<EventsList perPage={ 5 } />
		</RegistryProvider>
	);

	const filters = screen.getAllByRole( 'combobox', {
		name: 'Kind of change',
	} );

	expect( filters ).toHaveLength( 2 );
	expect( filters[ 0 ].id ).not.toBe( filters[ 1 ].id );
} );

test( 'with a filter and no change, the list says that none of this kind was recorded', async () => {
	const registry = createRegistry();
	registry.register(
		createCoreStore( {
			'/multisite-radar/v1/events?page=1&per_page=20': {
				body: EVENTS,
				headers: { 'X-WP-Total': '2', 'X-WP-TotalPages': '1' },
			},
			'/multisite-radar/v1/events?page=1&per_page=20&type=site_deleted': {
				body: [],
				headers: { 'X-WP-Total': '0', 'X-WP-TotalPages': '0' },
			},
		} )
	);
	render(
		<RegistryProvider value={ registry }>
			<EventsList />
		</RegistryProvider>
	);

	fireEvent.change(
		screen.getByRole( 'combobox', { name: 'Kind of change' } ),
		{ target: { value: 'site_deleted' } }
	);

	expect(
		await screen.findByText( 'No change of this kind recorded yet.' )
	).toBeInTheDocument();
} );

test( 'the list of another site starts again from the first page', async () => {
	const registry = createRegistry();
	registry.register(
		createCoreStore( {
			'/multisite-radar/v1/events?page=1&per_page=20&site=5': {
				body: EVENTS.slice( 1 ),
				headers: { 'X-WP-Total': '30', 'X-WP-TotalPages': '2' },
			},
		} )
	);
	const view = ( site ) => (
		<RegistryProvider value={ registry }>
			<EventsList site={ site } />
		</RegistryProvider>
	);
	const { rerender } = render( view( 5 ) );

	fireEvent.click( screen.getByRole( 'button', { name: 'Next' } ) );
	await waitFor( () => {
		expect( apiFetch ).toHaveBeenCalledWith(
			expect.objectContaining( {
				path: '/multisite-radar/v1/events?page=2&per_page=20&site=5',
			} )
		);
	} );

	rerender( view( 6 ) );
	await waitFor( () => {
		expect( apiFetch ).toHaveBeenLastCalledWith(
			expect.objectContaining( {
				path: '/multisite-radar/v1/events?page=1&per_page=20&site=6',
			} )
		);
	} );
} );

test( 'the compact list shows a badge for each kind of change', () => {
	setup(
		EVENTS,
		{ perPage: 5, compact: true },
		'/multisite-radar/v1/events?page=1&per_page=5'
	);

	expect( screen.getByText( 'Plugin activated' ) ).toHaveClass(
		'msradar-badge--success'
	);
	expect( screen.getByText( 'New alert' ) ).toHaveClass(
		'msradar-badge--warning'
	);
	expect(
		screen.getByText( 'Plugin Akismet network activated.' )
	).toBeInTheDocument();
} );

test( 'the full list keeps a plain change column', () => {
	setup();

	expect( screen.queryByText( 'Plugin activated' ) ).toBeNull();
} );

const FEED = [
	...EVENTS,
	{
		id: 3,
		type: 'alert_resolved',
		site: EVENTS[ 1 ].site,
		subject: 'hidden_from_search',
		label: 'Hidden from search engines',
		message: 'Alert resolved: Hidden from search engines.',
		created_gmt: '2026-09-08T10:00:00',
	},
	{
		id: 4,
		type: 'site_created',
		site: { ...EVENTS[ 1 ].site, id: 6, name: 'Careers' },
		subject: 'example.test/careers/',
		label: 'Careers',
		message: 'Site created.',
		created_gmt: '2026-09-07T10:00:00',
	},
	{
		id: 5,
		type: 'theme_switched',
		site: EVENTS[ 1 ].site,
		subject: 'twentytwentyfive',
		label: 'Twenty Twenty-Five',
		message:
			'Theme switched from Twenty Twenty-Four to Twenty Twenty-Five.',
		created_gmt: '2026-09-06T10:00:00',
	},
];

function setupFeed() {
	return setup(
		FEED,
		{ perPage: 5, feed: true },
		'/multisite-radar/v1/events?page=1&per_page=5'
	);
}

test( 'the feed of the overview shows one line per change, without table, filter nor pager', () => {
	setupFeed();

	expect( screen.getAllByRole( 'listitem' ) ).toHaveLength( 5 );
	expect( screen.queryByRole( 'table' ) ).toBeNull();
	expect( screen.queryByRole( 'combobox' ) ).toBeNull();
	expect( screen.queryByRole( 'button', { name: 'Next' } ) ).toBeNull();
} );

test( 'each line of the feed has the badge of its kind, its site and a relative date', () => {
	vi.useFakeTimers( { toFake: [ 'Date' ] } );
	vi.setSystemTime( new Date( '2026-09-10T12:00:00Z' ) );
	try {
		setupFeed();
	} finally {
		vi.useRealTimers();
	}

	const [ first, second ] = screen.getAllByRole( 'listitem' );
	expect( within( first ).getByText( 'Plugin activated' ) ).toHaveClass(
		'msradar-badge--success'
	);
	expect( within( first ).getByText( 'Whole network' ) ).toBeInTheDocument();
	expect( within( second ).getByText( 'New alert' ) ).toHaveClass(
		'msradar-badge--warning'
	);
	expect(
		within( second ).getByRole( 'link', { name: 'Blog RH' } )
	).toHaveAttribute( 'href', expect.stringContaining( 'site=5' ) );

	const time = first.querySelector( 'time' );
	expect( time ).toHaveAttribute( 'dateTime', '2026-09-10T10:00:00' );
	expect( time ).toHaveTextContent( /2 hours ago/ );
	expect( time.getAttribute( 'title' ) ).toMatch( /2026/ );
} );

test( 'the feed does not repeat the badge in the sentence, and loses no information', () => {
	setupFeed();

	// Alerte : la pastille dit « New alert », la phrase est la règle.
	expect( screen.getByText( 'Site without users' ) ).toBeInTheDocument();
	expect( screen.queryByText( 'New alert: Site without users.' ) ).toBeNull();
	expect(
		screen.getByText( 'Hidden from search engines' )
	).toBeInTheDocument();
	// Site créé : la pastille et le lien du site suffisent.
	expect( screen.getByText( 'Site created' ) ).toBeInTheDocument();
	expect( screen.queryByText( 'Site created.' ) ).toBeNull();
	expect( screen.getByRole( 'link', { name: 'Careers' } ) ).toBeVisible();
	// Extension et thème : le message garde l'activation réseau et l'ancien thème.
	expect(
		screen.getByText( 'Plugin Akismet network activated.' )
	).toBeInTheDocument();
	expect(
		screen.getByText(
			'Theme switched from Twenty Twenty-Four to Twenty Twenty-Five.'
		)
	).toBeInTheDocument();
} );

test( 'the full list keeps its table with the date, the site and the whole message', () => {
	setup();

	expect( screen.getByRole( 'table' ) ).toBeInTheDocument();
	expect(
		screen.getAllByRole( 'columnheader' ).map( ( th ) => th.textContent )
	).toEqual( [ 'Date', 'Site', 'Change' ] );
	expect(
		screen.getByText( 'New alert: Site without users.' )
	).toBeInTheDocument();
	expect( screen.queryByRole( 'list' ) ).toBeNull();
} );
