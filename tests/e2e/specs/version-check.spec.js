import { expect, test } from '@wordpress/e2e-test-utils-playwright';

/*
 * Bouton « Rechercher les mises à jour » à côté de la pastille de version. La route est simulée : le test ne dépend
 * pas de repo.adjuvans.fr.
 */
test( 'the version badge offers a check for updates and shows its result', async ( {
	admin,
	page,
} ) => {
	await page.route( '**/multisite-radar/v1/updates/check**', ( route ) =>
		route.fulfill( {
			json: {
				installed: '2.0.0',
				latest: '9.9.9',
				updateAvailable: true,
				checkedAt: 1764835200,
				error: null,
				updateUrl: 'http://localhost/wp-admin/network/update-core.php',
			},
		} )
	);
	await admin.visitAdminPage(
		'network/admin.php',
		'page=multisite-radar-sites'
	);

	const header = page.locator( '.msradar-wrap' );
	const button = header.getByRole( 'button', { name: 'Check for updates' } );
	await expect( header.locator( '.msradar-version' ) ).toBeVisible();
	await expect( button ).toBeVisible();

	await button.click();

	await expect(
		header.getByRole( 'link', { name: '9.9.9 available' } )
	).toHaveAttribute( 'href', /update-core\.php$/ );
	await page
		.locator( '.msradar-wrap h1' )
		.evaluate( ( h1 ) => h1.scrollIntoView() );
	await page
		.locator( '.msradar-wrap' )
		.screenshot( { path: test.info().outputPath( 'version-check.png' ) } );
} );
