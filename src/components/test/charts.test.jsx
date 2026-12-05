import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { formatNumber } from '../../utils/format';
import BarList from '../bar-list';
import Donut from '../donut';
import SiteMap, { cellSize } from '../site-map';
import Sparkline from '../sparkline';

test( 'Sparkline draws the series and names it with a text summary', () => {
	const { container } = render(
		<Sparkline values={ [ 38, null, 40, 42 ] } days={ 30 } tone="warning" />
	);

	const chart = screen.getByRole( 'img', {
		name: 'From 38 to 42 over 30 days',
	} );
	expect( chart ).toHaveClass( 'msradar-sparkline--warning' );
	expect(
		container
			.querySelector( 'polyline' )
			.getAttribute( 'points' )
			.split( ' ' )
	).toHaveLength( 3 );
} );

test( 'Sparkline draws nothing with less than two values', () => {
	const { container } = render(
		<Sparkline values={ [ null, 4 ] } days={ 30 } />
	);
	expect( container ).toBeEmptyDOMElement();
} );

test( 'Donut writes each part in its legend and the share in its centre', () => {
	const { container } = render(
		<Donut
			label="Analysed sites by highest alert"
			center="60%"
			centerLabel="without alert"
			segments={ [
				{ key: 'error', label: 'Error', value: 1, tone: 'error' },
				{ key: 'warning', label: 'Warning', value: 2, tone: 'warning' },
				{ key: 'info', label: 'Info', value: 1, tone: 'info' },
				{ key: 'none', label: 'No alert', value: 6, tone: 'none' },
			] }
		/>
	);

	expect( screen.getByText( 'Error: 1' ) ).toBeInTheDocument();
	expect( screen.getByText( 'No alert: 6' ) ).toBeInTheDocument();
	expect( screen.getByText( '60%' ) ).toBeInTheDocument();
	expect(
		container.querySelectorAll( '.msradar-donut__segment' )
	).toHaveLength( 4 );
	expect( container.querySelector( 'svg' ) ).toHaveAttribute(
		'aria-hidden',
		'true'
	);
} );

test( 'Donut without any site draws only its track', () => {
	const { container } = render(
		<Donut
			label="Analysed sites by highest alert"
			center="—"
			centerLabel="without alert"
			segments={ [
				{ key: 'none', label: 'No alert', value: 0, tone: 'none' },
			] }
		/>
	);
	expect(
		container.querySelectorAll( '.msradar-donut__segment' )
	).toHaveLength( 0 );
	expect( container.querySelector( '.msradar-donut__track' ) ).not.toBeNull();
} );

test( 'BarList draws bars proportional to the largest value, with label and value in text', () => {
	render(
		<BarList
			label="Most used plugins"
			items={ [
				{
					key: 'a',
					label: 'Akismet',
					value: 8,
					valueText: '8 sites',
					href: 'https://example.test/a',
					thumb: <span>A</span>,
				},
				{
					key: 'b',
					label: 'Hello Dolly',
					value: 2,
					valueText: '2 sites',
				},
			] }
		/>
	);

	const rows = within(
		screen.getByRole( 'list', { name: 'Most used plugins' } )
	).getAllByRole( 'listitem' );
	expect(
		within( rows[ 0 ] ).getByRole( 'link', { name: 'Akismet' } )
	).toHaveAttribute( 'href', 'https://example.test/a' );
	expect( rows[ 0 ].querySelector( '.msradar-barlist__fill' ) ).toHaveStyle( {
		width: '100%',
	} );
	expect( rows[ 1 ].querySelector( '.msradar-barlist__fill' ) ).toHaveStyle( {
		width: '25%',
	} );
	expect( within( rows[ 1 ] ).getByText( '2 sites' ) ).toBeInTheDocument();
} );

const SITES = [
	[ 2, 'Blog RH', 3 ],
	[ 3, 'Site vide', 0 ],
	[ 4, 'Atelier', 2 ],
];

test( 'SiteMap is a list of buttons named after each site and its severity', () => {
	const onOpen = vi.fn();
	render(
		<SiteMap
			sites={ SITES }
			total={ 3 }
			listUrl="https://example.test/sites"
			onOpen={ onOpen }
		/>
	);

	const map = screen.getByRole( 'list', { name: 'Sites by highest alert' } );
	expect(
		within( map )
			.getAllByRole( 'button' )
			.map( ( button ) => button.getAttribute( 'aria-label' ) )
	).toEqual( [
		'Blog RH: Error',
		'Site vide: No alert',
		'Atelier: Warning',
	] );
	expect(
		screen.getByRole( 'link', { name: 'See the list of sites' } )
	).toHaveAttribute( 'href', 'https://example.test/sites' );

	fireEvent.click(
		screen.getByRole( 'button', { name: 'Atelier: Warning' } )
	);
	expect( onOpen ).toHaveBeenCalledWith( 4 );
	expect( screen.queryByText( /^\+ / ) ).toBeNull();
} );

test( 'SiteMap names the focused site and says how many sites are left out', () => {
	const { container } = render(
		<SiteMap sites={ SITES } total={ 2003 } listUrl="" onOpen={ vi.fn() } />
	);

	fireEvent.focus( screen.getByRole( 'button', { name: 'Blog RH: Error' } ) );

	expect(
		container.querySelector( '.msradar-sitemap__caption' )
	).toHaveTextContent( 'Blog RH: Error' );
	expect(
		screen.getByText( `+ ${ formatNumber( 2000 ) } sites` )
	).toBeInTheDocument();
	expect(
		screen.queryByRole( 'link', { name: 'See the list of sites' } )
	).toBeNull();
} );

test( 'SiteMap cells shrink from 28 to 10 px as the network grows', () => {
	expect( cellSize( 1 ) ).toBe( 28 );
	expect( cellSize( 50 ) ).toBe( 28 );
	expect( cellSize( 2000 ) ).toBe( 10 );
	expect( cellSize( 5000 ) ).toBe( 10 );
	const sizes = [ 50, 100, 300, 1000, 2000 ].map( cellSize );
	expect( [ ...sizes ].sort( ( a, b ) => b - a ) ).toEqual( sizes );

	render(
		<SiteMap sites={ SITES } total={ 3 } listUrl="" onOpen={ vi.fn() } />
	);
	expect(
		screen
			.getByRole( 'list', { name: 'Sites by highest alert' } )
			.style.getPropertyValue( '--msradar-cell' )
	).toBe( '28px' );
} );

test( 'SiteMap draws at most 2,000 cells and counts the others', () => {
	const many = Array.from( { length: 2500 }, ( _, index ) => [
		index + 1,
		`Site ${ index + 1 }`,
		0,
	] );
	render(
		<SiteMap sites={ many } total={ 2500 } listUrl="" onOpen={ vi.fn() } />
	);

	expect(
		within(
			screen.getByRole( 'list', { name: 'Sites by highest alert' } )
		).getAllByRole( 'button' )
	).toHaveLength( 2000 );
	expect( screen.getByText( '+ 500 sites' ) ).toBeInTheDocument();
} );

test( 'SiteMap with a single site draws one full-size cell and no remainder', () => {
	render(
		<SiteMap
			sites={ [ [ 7, 'Seul', 1 ] ] }
			total={ 1 }
			listUrl=""
			onOpen={ vi.fn() }
		/>
	);

	expect( screen.getAllByRole( 'button' ) ).toHaveLength( 1 );
	expect(
		screen.getByRole( 'button', { name: 'Seul: Info' } )
	).toBeInTheDocument();
	expect( screen.queryByText( /^\+ / ) ).toBeNull();
	expect(
		screen
			.getByRole( 'list', { name: 'Sites by highest alert' } )
			.style.getPropertyValue( '--msradar-cell' )
	).toBe( '28px' );
} );

const shapeOf = ( element ) =>
	[ ...element.classList ]
		.find( ( name ) => name.startsWith( 'msradar-sitemap__mark--' ) )
		?.slice( 'msradar-sitemap__mark--'.length );

test( 'SiteMap gives each severity its own shape, the same in the cells and in the legend (WCAG 1.4.1)', () => {
	const { container } = render(
		<SiteMap
			sites={ [
				[ 1, 'Zero', 0 ],
				[ 2, 'One', 1 ],
				[ 3, 'Two', 2 ],
				[ 4, 'Three', 3 ],
			] }
			total={ 4 }
			listUrl=""
			onOpen={ vi.fn() }
		/>
	);

	const cells = within(
		screen.getByRole( 'list', { name: 'Sites by highest alert' } )
	)
		.getAllByRole( 'button' )
		.map( shapeOf );
	expect( cells.every( Boolean ) ).toBe( true );
	expect( new Set( cells ).size ).toBe( 4 );

	const legend = [
		...container.querySelectorAll( '.msradar-sitemap__swatch' ),
	].map( shapeOf );
	// Légende : erreur, avertissement, information, sans alerte.
	expect( legend ).toEqual( [
		cells[ 3 ],
		cells[ 2 ],
		cells[ 1 ],
		cells[ 0 ],
	] );
} );
