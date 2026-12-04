import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import UpdatesCard from '../updates-card';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

// Notice répète son texte dans la zone d'annonce de l'accessibilité : on cherche celui de l'avis.
async function findNotice( text ) {
	await waitFor( () =>
		expect(
			screen
				.queryAllByText( text )
				.some( ( node ) => node.closest( '.components-notice' ) )
		).toBe( true )
	);
	return screen
		.getAllByText( text )
		.find( ( node ) => node.closest( '.components-notice' ) );
}

const NEVER_CHECKED = {
	installed: '2.0.0',
	latest: null,
	updateAvailable: false,
	checkedAt: null,
	error: null,
	updateUrl: 'https://example.test/wp-admin/network/update-core.php',
};

test( 'shows the installed version and a never-run check', () => {
	render( <UpdatesCard initial={ NEVER_CHECKED } /> );

	expect( screen.getByText( /Installed version: 2\.0\.0/ ) ).toBeVisible();
	expect(
		screen.getByText( /Latest published version: unknown/ )
	).toBeVisible();
	expect( screen.getByText( /Last check: never/ ) ).toBeVisible();
} );

test( 'checking now shows the available version and links to the updates screen', async () => {
	apiFetch.mockResolvedValueOnce( {
		...NEVER_CHECKED,
		latest: '2.1.0',
		updateAvailable: true,
		checkedAt: 1764835200,
	} );
	render( <UpdatesCard initial={ NEVER_CHECKED } /> );

	fireEvent.click(
		screen.getByRole( 'button', { name: 'Check for updates now' } )
	);

	expect(
		await findNotice( /Version 2\.1\.0 is available\./ )
	).toBeVisible();
	expect(
		screen.getByRole( 'link', { name: 'Go to the updates screen' } )
	).toHaveAttribute( 'href', NEVER_CHECKED.updateUrl );
	expect( apiFetch ).toHaveBeenCalledWith( {
		path: '/multisite-radar/v1/updates/check',
		method: 'POST',
	} );
	expect( screen.queryByText( /Last check: never/ ) ).toBeNull();
} );

test( 'an up-to-date plugin says so', async () => {
	apiFetch.mockResolvedValueOnce( {
		...NEVER_CHECKED,
		latest: '2.0.0',
		checkedAt: 1764835200,
	} );
	render( <UpdatesCard initial={ NEVER_CHECKED } /> );

	fireEvent.click(
		screen.getByRole( 'button', { name: 'Check for updates now' } )
	);

	expect(
		await findNotice( 'Multisite Radar is up to date.' )
	).toBeVisible();
} );

test( 'shows the server error and the request failure', async () => {
	render(
		<UpdatesCard
			initial={ { ...NEVER_CHECKED, error: 'HTTP status 503.' } }
		/>
	);
	expect(
		await findNotice( 'The last check failed: HTTP status 503.' )
	).toBeVisible();

	apiFetch.mockRejectedValueOnce( { message: 'Forbidden.' } );
	fireEvent.click(
		screen.getByRole( 'button', { name: 'Check for updates now' } )
	);
	expect( await findNotice( 'Forbidden.' ) ).toBeVisible();
} );
