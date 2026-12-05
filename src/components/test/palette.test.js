import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { INITIALS_COLORS } from '../thumb';

// Les tests tournent depuis la racine du dépôt (import.meta.url n'est pas un fichier sous jsdom).
const scss = readFileSync(
	resolve( process.cwd(), 'src/admin/style.scss' ),
	'utf8'
);
const start = scss.indexOf( '$msradar-initials:' );
const block = scss.slice( start, scss.indexOf( ');', start ) );
const colors = [ ...block.matchAll( /\d+: (#[0-9a-f]{6})/gi ) ].map(
	( match ) => match[ 1 ]
);

function channel( value ) {
	const c = value / 255;
	return c <= 0.03928 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;
}

function luminance( hex ) {
	const [ r, g, b ] = [ 1, 3, 5 ].map( ( index ) =>
		channel( parseInt( hex.slice( index, index + 2 ), 16 ) )
	);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test( 'the initials palette has one colour per tone', () => {
	expect( colors ).toHaveLength( INITIALS_COLORS );
} );

test.each( colors )(
	'white initials on %s have a contrast of at least 4.5:1 (WCAG 1.4.3)',
	( hex ) => {
		expect( 1.05 / ( luminance( hex ) + 0.05 ) ).toBeGreaterThanOrEqual(
			4.5
		);
	}
);

test( 'every colour variable used by the stylesheet is defined', () => {
	const used = new Set(
		[ ...scss.matchAll( /var\(\s*(--msradar-[a-z0-9-]+)/g ) ].map(
			( match ) => match[ 1 ]
		)
	);
	const defined = new Set(
		[ ...scss.matchAll( /(--msradar-[a-z0-9-]+)\s*:/g ) ].map(
			( match ) => match[ 1 ]
		)
	);
	// --msradar-initials-#{$index} et --msradar-cell (taille des cases de la carte) sont posées dynamiquement.
	const dynamic = ( name ) =>
		name.startsWith( '--msradar-initials-' ) || name === '--msradar-cell';
	expect(
		[ ...used ].filter(
			( name ) => ! defined.has( name ) && ! dynamic( name )
		)
	).toEqual( [] );
} );

// Première définition du jeton (celle de .msradar-app), #rgb développé en #rrggbb.
function token( name ) {
	const hex = scss.match(
		new RegExp( `${ name }:\\s*#([0-9a-f]{6}|[0-9a-f]{3})\\b`, 'i' )
	)[ 1 ];
	return (
		'#' +
		( hex.length === 3
			? [ ...hex ].map( ( digit ) => digit + digit ).join( '' )
			: hex )
	);
}

test.each( [ '--msradar-error', '--msradar-warning', '--msradar-info' ] )(
	'the shape drawn on a %s map cell has a contrast of at least 3:1 (WCAG 1.4.11)',
	( name ) => {
		const mark = luminance( token( '--msradar-surface' ) );
		const cell = luminance( token( name ) );
		expect(
			( Math.max( mark, cell ) + 0.05 ) /
				( Math.min( mark, cell ) + 0.05 )
		).toBeGreaterThanOrEqual( 3 );
	}
);

test.each( [ 'dot', 'bar', 'ring' ] )(
	'the stylesheet draws the %s shape of the network map',
	( shape ) => {
		expect( scss ).toMatch(
			new RegExp( `\\.msradar-sitemap__mark--${ shape }::after\\s*\\{` )
		);
	}
);
