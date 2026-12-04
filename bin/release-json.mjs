#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Écrit releases.json, la description de la version que lit l'auto-updater (includes/Updates/ReleaseFeed.php) et
 * qu'affiche la modale « Voir les détails ». Tout est tiré de readme.txt et de l'en-tête du plugin : rien n'est écrit
 * à la main, rien ne peut dériver. Les URL des images portent la version, pour que les sites ne gardent pas en cache
 * une ancienne bannière.
 *
 *     node bin/release-json.mjs [fichier]    dist/releases.json par défaut
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE_URL = 'https://repo.adjuvans.fr/wp-multisite-radar/';
export const SLUG = 'multisite-radar';

// Onglets de la modale, dans l'ordre de WordPress.org.
const TABS = {
	description: 'Description',
	installation: 'Installation',
	faq: 'Frequently Asked Questions',
	changelog: 'Changelog',
};

function headerField( text, name, prefix = '' ) {
	const match = new RegExp( `^${ prefix }${ name }:[ \\t]*(.*)$`, 'm' ).exec(
		text
	);
	return match ? match[ 1 ].trim() : '';
}

function section( readme, name ) {
	const marker = `== ${ name } ==`;
	const start = readme.indexOf( marker );
	if ( start < 0 ) {
		return '';
	}
	const body = readme.slice( start + marker.length );
	const end = body.search( /^== /m );
	return ( end < 0 ? body : body.slice( 0, end ) ).trim();
}

function escape( text ) {
	return text
		.replace( /&/g, '&amp;' )
		.replace( /</g, '&lt;' )
		.replace( />/g, '&gt;' )
		.replace( /"/g, '&quot;' );
}

/**
 * Mise en forme d'une ligne : code, gras, italique, liens [texte](url) et <url>.
 *
 * @param {string} text Ligne du readme.
 */
export function inline( text ) {
	const codes = [];
	let html = escape( text ).replace( /`([^`]+)`/g, ( _, code ) => {
		codes.push( `<code>${ code }</code>` );
		return `\u0000${ codes.length - 1 }\u0000`;
	} );
	html = html
		.replace( /\*\*([^*]+)\*\*/g, '<strong>$1</strong>' )
		.replace( /(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>' )
		.replace(
			/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
			'<a href="$2">$1</a>'
		)
		.replace( /&lt;(https?:\/\/[^\s&]+)&gt;/g, '<a href="$1">$1</a>' );
	return html.replace( /\u0000(\d+)\u0000/g, ( _, i ) => codes[ i ] );
}

/**
 * Le balisage d'une section du readme en HTML : intertitres « = Titre = », listes « * » et « 1. », paragraphes.
 *
 * @param {string} text Contenu d'une section.
 */
export function readmeToHtml( text ) {
	const out = [];
	let paragraph = [];
	let list = null;

	const flush = () => {
		if ( paragraph.length ) {
			out.push( `<p>${ inline( paragraph.join( ' ' ) ) }</p>` );
			paragraph = [];
		}
		if ( list ) {
			out.push(
				`<${ list.tag }>${ list.items
					.map( ( item ) => `<li>${ inline( item ) }</li>` )
					.join( '' ) }</${ list.tag }>`
			);
			list = null;
		}
	};

	for ( const raw of text.split( '\n' ) ) {
		const line = raw.trim();
		const heading = /^=\s*(.+?)\s*=$/.exec( line );
		const bullet = /^[*-]\s+(.*)$/.exec( line );
		const number = /^\d+\.\s+(.*)$/.exec( line );
		if ( ! line ) {
			flush();
		} else if ( heading ) {
			flush();
			out.push( `<h4>${ inline( heading[ 1 ] ) }</h4>` );
		} else if ( bullet || number ) {
			const tag = bullet ? 'ul' : 'ol';
			if ( paragraph.length || ( list && list.tag !== tag ) ) {
				flush();
			}
			list = list || { tag, items: [] };
			list.items.push( ( bullet || number )[ 1 ] );
		} else if ( list && /^\s/.test( raw ) ) {
			list.items[ list.items.length - 1 ] += ` ${ line }`;
		} else {
			if ( list ) {
				flush();
			}
			paragraph.push( line );
		}
	}
	flush();
	return out.join( '\n' );
}

/**
 * @param {Object} input
 * @param {string} input.readme Contenu de readme.txt.
 * @param {string} input.plugin Contenu de multisite-radar.php.
 * @param {string} input.date   Date de publication, AAAA-MM-JJ.
 * @return {Object} Contenu de releases.json.
 */
export function buildRelease( { readme, plugin, date } ) {
	const version = headerField( plugin, 'Version', ' \\* ' );
	if ( ! version ) {
		throw new Error( 'Version not found in the plugin header.' );
	}
	const image = ( file ) => `${ BASE_URL }${ file }?ver=${ version }`;
	const sections = {};
	for ( const [ key, title ] of Object.entries( TABS ) ) {
		const body = section( readme, title );
		if ( body ) {
			sections[ key ] = readmeToHtml( body );
		}
	}
	return {
		name: headerField( plugin, 'Plugin Name', ' \\* ' ),
		slug: SLUG,
		version,
		download_url: `${ BASE_URL }${ SLUG }-${ version }.zip`,
		requires: headerField( readme, 'Requires at least' ),
		tested: headerField( readme, 'Tested up to' ),
		requires_php: headerField( readme, 'Requires PHP' ),
		last_updated: date,
		homepage: headerField( plugin, 'Plugin URI', ' \\* ' ),
		sections,
		banners: {
			low: image( 'banner-772x250.png' ),
			high: image( 'banner-1544x500.png' ),
		},
		icons: {
			'1x': image( 'icon-128x128.png' ),
			'2x': image( 'icon-256x256.png' ),
		},
	};
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	const root = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
	const target = process.argv[ 2 ] || join( root, 'dist', 'releases.json' );
	const release = buildRelease( {
		readme: readFileSync( join( root, 'readme.txt' ), 'utf8' ),
		plugin: readFileSync( join( root, `${ SLUG }.php` ), 'utf8' ),
		date: new Date().toISOString().slice( 0, 10 ),
	} );
	mkdirSync( dirname( target ), { recursive: true } );
	writeFileSync( target, `${ JSON.stringify( release, null, '\t' ) }\n` );
	console.log( `releases.json: ${ release.version }` );
}
