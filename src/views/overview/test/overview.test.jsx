import { beforeEach, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRegistry, RegistryProvider } from '@wordpress/data';
import { store as noticesStore } from '@wordpress/notices';
import apiFetch from '@wordpress/api-fetch';
import { createCoreStore } from '../../../store';
import OverviewView from '..';

vi.mock( '@wordpress/api-fetch', () => ( {
	default: vi.fn( () => new Promise( () => {} ) ),
} ) );
vi.mock( '@wordpress/a11y', () => ( { speak: vi.fn() } ) );

const BASE = 'https://example.test/wp-admin/network/admin.php?page=';
const SITES_URL = `${ BASE }multisite-radar-sites`;
const PLUGINS_URL = `${ BASE }multisite-radar-plugins`;
const THEMES_URL = `${ BASE }multisite-radar-themes`;
const ALERTS_URL = `${ BASE }multisite-radar-alerts`;
const REPORTS_URL = `${ BASE }multisite-radar-reports`;

const MAP_PATH = '/multisite-radar/v1/overview/map';
const TOP_PATH =
	'/multisite-radar/v1/plugins?order=desc&orderby=sites_count&page=1&per_page=5';
const TRENDS_PATH = '/multisite-radar/v1/reports/trends?days=30';
const INVENTORY_PATH = '/multisite-radar/v1/inventory/summary';

function rule( id, label, severity, count, enabled = true ) {
	return {
		rule: id,
		label,
		description: `${ label }: why it matters.`,
		severity,
		enabled,
		count,
	};
}

function summary( overrides = {} ) {
	return {
		total_sites: 12,
		scanned_sites: 10,
		pending_sites: 2,
		sites_with_alerts: 4,
		by_severity: { error: 1, warning: 2, info: 1 },
		by_rule: [
			rule( 'high_media', 'Many media files', 'info', 1 ),
			rule( 'inactive', 'Inactive site', 'warning', 3 ),
			rule( 'no_users', 'Site without users', 'error', 1 ),
			rule( 'updates_pending', 'Pending updates', 'warning', 2 ),
			rule( 'disabled', 'Disabled rule', 'error', 5, false ),
		],
		...overrides,
	};
}

function inventory( overrides = {} ) {
	return {
		pending_sites: 2,
		total_sites: 12,
		networks: 1,
		plugins: {
			installed: 9,
			network: 2,
			unused: 3,
			missing: 0,
			updates: 0,
		},
		themes: { installed: 4, unused: 2, missing: 0, updates: 1 },
		...overrides,
	};
}

function plugin( id, name, sitesCount, iconUrl = null ) {
	return {
		id,
		file: `${ id }.php`,
		name,
		version: '1.0',
		installed: true,
		network_active: false,
		sites_count: sitesCount,
		status: sitesCount > 0 ? 'local' : 'unused',
		update_version: null,
		icon_url: iconUrl,
		banner_url: null,
	};
}

function renderView( {
	canManage = true,
	data = summary(),
	stock = inventory(),
	preload: extra = {},
	without = [],
} = {} ) {
	const preload = {
		'/multisite-radar/v1/preferences': { body: {}, headers: {} },
		'/multisite-radar/v1/alerts/summary': { body: data, headers: {} },
		[ INVENTORY_PATH ]: { body: stock, headers: {} },
		'/multisite-radar/v1/scan/status': {
			body: {
				total: 12,
				remaining: 2,
				pending: 2,
				locked: false,
				last_full_scan_gmt: null,
				next_run_gmt: null,
			},
			headers: {},
		},
		'/multisite-radar/v1/events?page=1&per_page=5': {
			body: [],
			headers: { 'X-WP-Total': '0', 'X-WP-TotalPages': '0' },
		},
		[ TRENDS_PATH ]: {
			body: { days: 30, since: '2026-08-18', site: null, points: [] },
			headers: {},
		},
		[ MAP_PATH ]: {
			body: {
				sites: [
					[ 2, 'Blog RH', 3 ],
					[ 3, 'Site vide', 0 ],
				],
				total: 2,
			},
			headers: {},
		},
		[ TOP_PATH ]: {
			body: [
				plugin(
					'akismet/akismet',
					'Akismet',
					7,
					'https://ps.w.org/akismet/assets/icon.svg'
				),
				plugin( 'hello', 'Hello Dolly', 0 ),
			],
			headers: { 'X-WP-Total': '2', 'X-WP-TotalPages': '1' },
		},
		...extra,
	};
	without.forEach( ( path ) => delete preload[ path ] );
	window.msradarAdmin = {
		view: 'overview',
		canManage,
		pages: {
			sites: SITES_URL,
			plugins: PLUGINS_URL,
			themes: THEMES_URL,
			alerts: ALERTS_URL,
			reports: REPORTS_URL,
		},
		preload,
	};
	const registry = createRegistry();
	registry.register( noticesStore );
	registry.register( createCoreStore( preload ) );
	return render(
		<RegistryProvider value={ registry }>
			<OverviewView />
		</RegistryProvider>
	);
}

async function settle() {
	await act( () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) ) );
}

beforeEach( () => {
	apiFetch.mockClear();
} );

test( 'five tiles with an icon lead to the filtered screens, from preloaded data only', async () => {
	renderView();

	expect(
		screen.getByRole( 'link', { name: /^10\s*Sites analysed/ } )
	).toHaveAttribute( 'href', SITES_URL );
	expect( screen.getByText( '2 awaiting analysis' ) ).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: /Sites with errors/ } )
	).toHaveAttribute( 'href', `${ SITES_URL }&alert_level=error` );
	expect(
		screen.getByRole( 'link', { name: /Sites with warnings/ } )
	).toHaveAttribute( 'href', `${ SITES_URL }&alert_level=warning` );
	const updates = screen.getByRole( 'link', {
		name: /1\s*Updates available/,
	} );
	expect( updates ).toHaveAttribute( 'href', `${ THEMES_URL }&has_update=1` );
	expect(
		within( updates ).getByText( 'Plugins: 0 · Themes: 1' )
	).toBeInTheDocument();
	const unused = screen.getByRole( 'link', {
		name: /5\s*Unused plugins and themes/,
	} );
	expect( unused ).toHaveAttribute(
		'href',
		`${ PLUGINS_URL }&status=unused`
	);
	expect(
		within( unused ).getByText( 'Plugins: 3 · Themes: 2' )
	).toBeInTheDocument();
	expect(
		document.querySelectorAll( '.msradar-tile .msradar-tile__icon' )
	).toHaveLength( 5 );
	await settle();
	expect( apiFetch ).not.toHaveBeenCalled();
} );

test( 'the warnings tile draws its 30-day curve once there is history', () => {
	renderView( {
		preload: {
			[ TRENDS_PATH ]: {
				body: {
					days: 30,
					since: '2026-08-18',
					site: null,
					points: [
						{ day: '2026-09-15', alerts_warning: 1 },
						{ day: '2026-09-16', alerts_warning: 2 },
					],
				},
				headers: {},
			},
		},
	} );

	const warnings = screen.getByRole( 'link', {
		name: /Sites with warnings/,
	} );
	expect(
		within( warnings ).getByRole( 'img', {
			name: 'From 1 to 2 over 30 days',
		} )
	).toBeInTheDocument();
} );

test( 'without history, the tiles keep their figure without a curve', () => {
	renderView();

	expect( screen.queryByRole( 'img', { name: /^From / } ) ).toBeNull();
	expect(
		screen.getByRole( 'link', { name: /2\s*Sites with warnings/ } )
	).toBeInTheDocument();
} );

test( 'unused items lead to the themes when no plugin is unused', () => {
	renderView( {
		stock: inventory( {
			plugins: {
				installed: 9,
				network: 2,
				unused: 0,
				missing: 0,
				updates: 1,
			},
		} ),
	} );

	expect(
		screen.getByRole( 'link', { name: /2\s*Unused plugins and themes/ } )
	).toHaveAttribute( 'href', `${ THEMES_URL }&status=unused` );
	expect(
		screen.getByRole( 'link', { name: /2\s*Updates available/ } )
	).toHaveAttribute( 'href', `${ PLUGINS_URL }&has_update=1` );
} );

test( 'needs attention now shows the three most severe rules and a link to all of them', () => {
	renderView();

	const box = screen
		.getByRole( 'heading', { name: 'Needs attention now' } )
		.closest( '.components-card' );
	expect(
		within( box )
			.getAllByRole( 'heading', { level: 3 } )
			.map( ( heading ) => heading.textContent )
	).toEqual( [
		'Site without users · 1',
		'Inactive site · 3',
		'Pending updates · 2',
	] );
	expect(
		within( box ).getAllByRole( 'link', { name: 'See the sites' } )[ 0 ]
	).toHaveAttribute( 'href', `${ ALERTS_URL }&rule=no_users` );
	expect(
		within( box ).getByRole( 'link', { name: 'See all (4)' } )
	).toHaveAttribute( 'href', ALERTS_URL );
} );

test( 'with no alert, the attention box says so in one sentence', () => {
	renderView( {
		data: summary( {
			sites_with_alerts: 0,
			by_severity: { error: 0, warning: 0, info: 0 },
			by_rule: [ rule( 'no_users', 'Site without users', 'error', 0 ) ],
		} ),
	} );

	expect(
		screen.getByText( 'Nothing needs attention: no site has an alert.' )
	).toBeInTheDocument();
	expect( screen.queryByRole( 'link', { name: /^See all \(/ } ) ).toBeNull();
} );

test( 'the network map draws one button per site and leads to the list', () => {
	renderView( {
		preload: {
			[ MAP_PATH ]: {
				body: {
					sites: [
						[ 2, 'Blog RH', 3 ],
						[ 3, 'Site vide', 0 ],
					],
					total: 5,
				},
				headers: {},
			},
		},
	} );

	const map = screen.getByRole( 'list', { name: 'Sites by highest alert' } );
	expect(
		within( map ).getByRole( 'button', { name: 'Blog RH: Error' } )
	).toBeInTheDocument();
	expect(
		within( map ).getByRole( 'button', { name: 'Site vide: No alert' } )
	).toBeInTheDocument();
	expect( screen.getByText( '+ 3 sites' ) ).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: 'See the list of sites' } )
	).toHaveAttribute( 'href', SITES_URL );
} );

test( 'an empty network says so instead of drawing an empty map', () => {
	renderView( {
		preload: {
			[ MAP_PATH ]: { body: { sites: [], total: 0 }, headers: {} },
		},
	} );

	expect( screen.getByText( 'No site to draw yet.' ) ).toBeInTheDocument();
	expect(
		screen.queryByRole( 'list', { name: 'Sites by highest alert' } )
	).toBeNull();
} );

test( 'network health shows the share of analysed sites without alert', () => {
	renderView();

	expect( screen.getByText( '60%' ) ).toBeInTheDocument();
	expect( screen.getByText( 'Error: 1' ) ).toBeInTheDocument();
	expect( screen.getByText( 'No alert: 6' ) ).toBeInTheDocument();
} );

test( 'the most used plugins are bars with their icon, unused plugins left out', () => {
	renderView();

	const list = screen.getByRole( 'list', { name: 'Most used plugins' } );
	expect(
		within( list ).getByRole( 'link', { name: 'Akismet' } )
	).toHaveAttribute( 'href', `${ PLUGINS_URL }&s=Akismet` );
	expect( within( list ).getByText( '7 sites' ) ).toBeInTheDocument();
	expect( list.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://ps.w.org/akismet/assets/icon.svg'
	);
	expect( within( list ).queryByText( 'Hello Dolly' ) ).toBeNull();
} );

test( 'a failed inventory read shows a Retry notice and keeps the rest of the overview', async () => {
	apiFetch.mockRejectedValueOnce( {
		code: 'x',
		message: 'Inventory failed',
	} );
	const { container } = renderView( { without: [ INVENTORY_PATH ] } );

	expect(
		await within( container ).findByText( 'Inventory failed' )
	).toBeInTheDocument();
	expect(
		within( container ).getAllByRole( 'button', { name: 'Retry' } ).length
	).toBeGreaterThanOrEqual( 1 );
	expect( screen.getByText( '2 awaiting analysis' ) ).toBeInTheDocument();
} );

test( 'the first launch explains the initial analysis', () => {
	const { container } = renderView( {
		data: summary( {
			scanned_sites: 0,
			pending_sites: 12,
			by_severity: { error: 0, warning: 0, info: 0 },
			by_rule: [],
		} ),
	} );

	expect(
		within( container ).getByText( /has not analysed your 12 sites yet/ )
	).toBeInTheDocument();
	expect(
		screen.getByRole( 'button', { name: 'Start the analysis' } )
	).toBeInTheDocument();
} );

test( 'starting an analysis is reserved to managers', () => {
	renderView( { canManage: false } );
	expect(
		screen.queryByRole( 'button', { name: 'Analyse all sites' } )
	).toBeNull();
} );

test( 'Analyse all sites starts a full analysis', () => {
	renderView();

	fireEvent.click(
		screen.getByRole( 'button', { name: 'Analyse all sites' } )
	);

	expect( apiFetch ).toHaveBeenCalledWith( {
		path: '/multisite-radar/v1/scan',
		method: 'POST',
		data: { scope: 'all' },
	} );
} );

test( 'during an analysis, the first-run button stays visible but disabled, and only the analysis line shows progress', async () => {
	renderView( {
		data: summary( {
			scanned_sites: 0,
			pending_sites: 12,
			by_severity: { error: 0, warning: 0, info: 0 },
			by_rule: [],
		} ),
	} );

	await act( async () => {
		fireEvent.click(
			screen.getByRole( 'button', { name: 'Start the analysis' } )
		);
	} );

	expect(
		screen.getByRole( 'button', { name: 'Start the analysis' } )
	).toBeDisabled();
	expect( screen.getAllByRole( 'progressbar' ) ).toHaveLength( 1 );
} );

test( 'the recent changes keep their link to the reports', () => {
	renderView();

	expect(
		screen.getByRole( 'heading', { name: 'Recent changes' } )
	).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: 'See all changes' } )
	).toHaveAttribute( 'href', REPORTS_URL );
	expect( screen.getByText( 'No change recorded yet.' ) ).toBeInTheDocument();
} );

test( 'the pending updates card of the preview offers Open Plugins', () => {
	renderView();

	const box = screen
		.getByRole( 'heading', { name: 'Needs attention now' } )
		.closest( '.components-card' );
	expect(
		within( box ).getByRole( 'link', { name: 'Open Plugins' } )
	).toHaveAttribute( 'href', `${ PLUGINS_URL }&has_update=1` );
} );

test( 'a failed trends read shows a Retry notice and keeps the tiles', async () => {
	apiFetch.mockRejectedValueOnce( {
		code: 'x',
		message: 'Trends failed',
	} );
	const { container } = renderView( { without: [ TRENDS_PATH ] } );

	expect(
		await within( container ).findByText( 'Trends failed' )
	).toBeInTheDocument();
	expect(
		within( container ).getAllByRole( 'button', { name: 'Retry' } ).length
	).toBeGreaterThanOrEqual( 1 );
	expect( screen.getByText( '2 awaiting analysis' ) ).toBeInTheDocument();
} );

test( 'with no plugin in use, the most used plugins box says so in one sentence', () => {
	renderView( {
		preload: {
			[ TOP_PATH ]: {
				body: [ plugin( 'hello', 'Hello Dolly', 0 ) ],
				headers: { 'X-WP-Total': '1', 'X-WP-TotalPages': '1' },
			},
		},
	} );

	expect(
		screen.getByText( 'No analysed site uses a plugin yet.' )
	).toBeInTheDocument();
	expect(
		screen.queryByRole( 'list', { name: 'Most used plugins' } )
	).toBeNull();
} );
