import { expect, test } from 'vitest';
import { render } from '@testing-library/react';
import { getPluginsFields } from '../../plugins/fields';
import { getThemesFields } from '../../themes/fields';
import { UpdateBadge, withPageMax } from '../fields';

function badge( fields, id, item ) {
	const field = fields.find( ( candidate ) => candidate.id === id );
	const { container } = render( field.render( { item, field } ) );
	return container.querySelector( '.msradar-badge' );
}

test( 'states have their colour: green in use, orange unused, red not installed', () => {
	const plugins = getPluginsFields();
	expect( badge( plugins, 'status', { status: 'network' } ) ).toHaveClass(
		'msradar-badge--success'
	);
	expect( badge( plugins, 'status', { status: 'local' } ) ).toHaveClass(
		'msradar-badge--success'
	);
	expect( badge( plugins, 'status', { status: 'unused' } ) ).toHaveClass(
		'msradar-badge--warning'
	);
	expect( badge( plugins, 'status', { status: 'missing' } ) ).toHaveClass(
		'msradar-badge--error'
	);

	const themes = getThemesFields();
	expect( badge( themes, 'status', { status: 'used' } ) ).toHaveClass(
		'msradar-badge--success'
	);
	expect( badge( themes, 'status', { status: 'unused' } ) ).toHaveClass(
		'msradar-badge--warning'
	);
	expect( badge( themes, 'status', { status: 'missing' } ) ).toHaveClass(
		'msradar-badge--error'
	);
} );

test( 'an available update is blue', () => {
	expect(
		badge( getPluginsFields(), 'update_version', {
			update_version: '2.0.0',
		} )
	).toHaveClass( 'msradar-badge--info' );
} );

test( 'state, version and update are sortable, and the state filter stays in view', () => {
	const fields = getPluginsFields();
	for ( const id of [ 'status', 'version', 'update_version' ] ) {
		const field = fields.find( ( candidate ) => candidate.id === id );
		expect( field.enableSorting ).not.toBe( false );
	}
	expect(
		fields.find( ( field ) => field.id === 'status' ).filterBy.isPrimary
	).toBe( true );
} );

test( 'the sites bar is proportional to the largest number of the page, grey and empty when unused', () => {
	const items = withPageMax( [
		{ id: 'a', sites_count: 9 },
		{ id: 'b', sites_count: 3 },
		{ id: 'c', sites_count: 0 },
	] );
	expect( items.map( ( item ) => item.page_max ) ).toEqual( [ 9, 9, 9 ] );

	const field = getPluginsFields().find( ( f ) => f.id === 'sites_count' );
	const { container: third } = render(
		field.render( { item: items[ 1 ], field } )
	);
	expect( third.querySelector( '.msradar-sites-bar__fill' ) ).toHaveStyle( {
		width: '33%',
	} );
	expect( third ).toHaveTextContent( '3' );

	const { container: unused } = render(
		field.render( { item: items[ 2 ], field } )
	);
	expect( unused.querySelector( '.msradar-sites-bar__track' ) ).toHaveClass(
		'is-empty'
	);
	expect( unused.querySelector( '.msradar-sites-bar__fill' ) ).toHaveStyle( {
		width: '0%',
	} );
} );

test( 'a used plugin or theme says on how many sites, and an update names its version', () => {
	const plugins = getPluginsFields();
	expect(
		badge( plugins, 'status', { status: 'local', sites_count: 9 } )
	).toHaveTextContent( 'Active · 9 sites' );
	expect(
		badge( plugins, 'status', { status: 'network', sites_count: 1 } )
	).toHaveTextContent( 'Network activated · 1 site' );
	expect(
		badge( plugins, 'status', { status: 'unused', sites_count: 0 } )
	).toHaveTextContent( /^Unused$/ );
	expect(
		badge( getThemesFields(), 'status', { status: 'used', sites_count: 2 } )
	).toHaveTextContent( 'Used · 2 sites' );

	const { container } = render( <UpdateBadge version="5.8" /> );
	expect( container ).toHaveTextContent( '→ 5.8' );
	expect(
		container.querySelector( '.screen-reader-text' )
	).toHaveTextContent( 'Version 5.8 available' );
} );

test( 'plugins and themes show their icon or screenshot in front of their name', () => {
	const name = getPluginsFields().find( ( f ) => f.id === 'name' );
	const { container } = render(
		name.render( {
			item: {
				id: 'akismet/akismet',
				name: 'Akismet',
				file: 'akismet/akismet.php',
				icon_url: 'https://ps.w.org/akismet/assets/icon.svg',
			},
			field: name,
		} )
	);
	expect( container.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://ps.w.org/akismet/assets/icon.svg'
	);

	const themeName = getThemesFields().find( ( f ) => f.id === 'name' );
	const { container: theme } = render(
		themeName.render( {
			item: {
				id: 'tt5',
				name: 'Twenty Twenty-Five',
				stylesheet: 'tt5',
				screenshot_url: null,
			},
			field: themeName,
		} )
	);
	expect( theme.querySelector( '.msradar-thumb--wide' ) ).toHaveTextContent(
		'TT'
	);
} );
