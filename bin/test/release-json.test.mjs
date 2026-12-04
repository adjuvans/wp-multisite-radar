import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { buildRelease, inline, readmeToHtml } from '../release-json.mjs';

const PLUGIN = `<?php
/**
 * Plugin Name:       Multisite Radar
 * Plugin URI:        https://github.com/adjuvans/wp-multisite-radar
 * Version:           2.1.0-rc.1
 */`;

const README = `=== Multisite Radar ===
Requires at least: 6.9
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 2.1.0-rc.1

Short.

== Description ==

First line
continued.

= Sites =

* One **bold** item
* Two \`code\` items

== Frequently Asked Questions ==

= Is it <safe>? =

See [the docs](https://example.test/docs).

== Changelog ==

= 2.1.0-rc.1 =

1. First
2. Second
`;

test( 'describes the version from the readme and the plugin header', () => {
	const release = buildRelease( {
		readme: README,
		plugin: PLUGIN,
		date: '2026-12-04',
	} );

	expect( release ).toMatchObject( {
		name: 'Multisite Radar',
		slug: 'multisite-radar',
		version: '2.1.0-rc.1',
		download_url:
			'https://repo.adjuvans.fr/wp-multisite-radar/multisite-radar-2.1.0-rc.1.zip',
		requires: '6.9',
		tested: '7.1',
		requires_php: '7.4',
		last_updated: '2026-12-04',
		homepage: 'https://github.com/adjuvans/wp-multisite-radar',
	} );
	expect( release.icons[ '1x' ] ).toBe(
		'https://repo.adjuvans.fr/wp-multisite-radar/icon-128x128.png?ver=2.1.0-rc.1'
	);
	expect( Object.keys( release.sections ) ).toEqual( [
		'description',
		'faq',
		'changelog',
	] );
	expect( release.sections.changelog ).toBe(
		'<h4>2.1.0-rc.1</h4>\n<ol><li>First</li><li>Second</li></ol>'
	);
} );

test( 'turns the readme markup into escaped HTML', () => {
	expect(
		readmeToHtml(
			'First line\ncontinued.\n\n= Sites =\n\n* One **bold** item\n* Two `code` items'
		)
	).toBe(
		'<p>First line continued.</p>\n<h4>Sites</h4>\n<ul><li>One <strong>bold</strong> item</li><li>Two <code>code</code> items</li></ul>'
	);
	expect( inline( 'Is it <safe>? See [docs](https://e.test/a).' ) ).toBe(
		'Is it &lt;safe&gt;? See <a href="https://e.test/a">docs</a>.'
	);
	expect( inline( '`**not bold**` and <https://e.test>' ) ).toBe(
		'<code>**not bold**</code> and <a href="https://e.test">https://e.test</a>'
	);
} );

test( 'the real readme gives every tab of the modal', () => {
	const root = join( import.meta.dirname, '..', '..' );
	const release = buildRelease( {
		readme: readFileSync( join( root, 'readme.txt' ), 'utf8' ),
		plugin: readFileSync( join( root, 'multisite-radar.php' ), 'utf8' ),
		date: '2026-12-04',
	} );

	expect( Object.keys( release.sections ) ).toEqual( [
		'description',
		'installation',
		'faq',
		'changelog',
	] );
	expect( release.sections.changelog ).toContain(
		`<h4>${ release.version }</h4>`
	);
} );
