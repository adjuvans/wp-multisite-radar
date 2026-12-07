import { expect, test } from '@wordpress/e2e-test-utils-playwright';

test.describe( 'Visual redesign (2.1 spec)', () => {
	test( 'an attention card filters the Alerts table, a second click removes the filter (spec 6)', async ( {
		admin,
		page,
	} ) => {
		await admin.visitAdminPage(
			'network/admin.php',
			'page=multisite-radar-alerts'
		);
		const app = page.locator( '#msradar-app' );
		const table = app.locator( '.dataviews-view-table' );
		const card = app
			.locator( '.msradar-attention' )
			.filter( { hasText: 'Site without users' } );
		const button = card.getByRole( 'button', { name: 'See the sites' } );

		await button.click();

		await expect( page ).toHaveURL( /rule=no_users/ );
		await expect( button ).toHaveAttribute( 'aria-pressed', 'true' );
		await expect(
			app.getByRole( 'button', {
				name: 'Remove the filter: Site without users',
			} )
		).toBeVisible();
		await expect(
			table.getByText( 'Site vide', { exact: true } ).first()
		).toBeVisible();
		await expect(
			table.getByText( 'Site discret', { exact: true } )
		).toHaveCount( 0 );

		await button.click();

		await expect( page ).not.toHaveURL( /rule=/ );
		await expect(
			app.getByRole( 'button', { name: /^Remove the filter/ } )
		).toHaveCount( 0 );
		await expect(
			table.getByText( 'Site discret', { exact: true } ).first()
		).toBeVisible();
	} );

	test( 'the network map opens the panel of a site (spec 5.2)', async ( {
		admin,
		page,
	} ) => {
		await admin.visitAdminPage(
			'network/admin.php',
			'page=multisite-radar'
		);
		const map = page.getByRole( 'list', {
			name: 'Sites by highest alert',
		} );

		await map.getByRole( 'button', { name: /^Blog RH: / } ).focus();
		await page.keyboard.press( 'Enter' );

		await expect( page ).toHaveURL(
			/page=multisite-radar-sites.*site=\d+/
		);
		await expect(
			page.getByRole( 'dialog', { name: 'Blog RH' } )
		).toBeVisible();
	} );

	for ( const width of [ 1440, 782 ] ) {
		test( `screens at ${ width } px: captures to review, and no horizontal scroll on the cockpit and the Alerts screen`, async ( {
			admin,
			page,
		} ) => {
			await page.setViewportSize( { width, height: 900 } );
			const pages = [
				'multisite-radar',
				'multisite-radar-alerts',
				'multisite-radar-sites',
				'multisite-radar-plugins',
				'multisite-radar-themes',
				'multisite-radar-users',
			];
			// Défilement horizontal de chaque page ; seuls le cockpit et les Alertes sont tenus à zéro (les tableaux
			// DataViews défilent dans leur conteneur, couverts par layout.spec.js).
			const checked = [ 'multisite-radar', 'multisite-radar-alerts' ];
			const overflows = [];
			for ( const slug of pages ) {
				await admin.visitAdminPage(
					'network/admin.php',
					`page=${ slug }`
				);
				await expect(
					page.locator( '#msradar-app .msradar-skeleton' )
				).toHaveCount( 0 );
				overflows.push( [
					slug,
					await page.evaluate(
						() =>
							document.documentElement.scrollWidth -
							document.documentElement.clientWidth
					),
				] );
				await page.screenshot( {
					path: test.info().outputPath( `${ slug }-${ width }.png` ),
					fullPage: true,
				} );
			}
			expect(
				overflows.filter( ( [ slug ] ) => checked.includes( slug ) )
			).toEqual( checked.map( ( slug ) => [ slug, 0 ] ) );

			await admin.visitAdminPage(
				'network/admin.php',
				'page=multisite-radar'
			);
			await page
				.getByRole( 'list', { name: 'Sites by highest alert' } )
				.getByRole( 'button', { name: /^Blog RH: / } )
				.click();
			await expect(
				page.getByRole( 'dialog', { name: 'Blog RH' } )
			).toBeVisible();
			await page.screenshot( {
				path: test.info().outputPath( `site-panel-${ width }.png` ),
				fullPage: true,
			} );
		} );
	}
} );
