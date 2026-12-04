import { expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import VersionCheck from '../version-check';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

const UP_TO_DATE = {
	installed: '2.0.0',
	latest: '2.0.0',
	updateAvailable: false,
	checkedAt: 1764835200,
	error: null,
	updateUrl: 'https://example.test/wp-admin/network/update-core.php',
};

const AVAILABLE = { ...UP_TO_DATE, latest: '2.1.0', updateAvailable: true };

function checkButton() {
	return screen.getByRole( 'button', { name: 'Check for updates' } );
}

test( 'shows only the button while no newer version is known', () => {
	render(
		<VersionCheck initial={ { ...UP_TO_DATE, error: 'HTTP 503.' } } />
	);

	expect( checkButton() ).toBeVisible();
	expect( screen.queryByRole( 'link' ) ).toBeNull();
	expect( screen.queryByText( /Up to date|failed|available/ ) ).toBeNull();
} );

test( 'a newer version known in advance links to the updates screen', () => {
	render( <VersionCheck initial={ AVAILABLE } /> );

	expect(
		screen.getByRole( 'link', { name: '2.1.0 available' } )
	).toHaveAttribute( 'href', AVAILABLE.updateUrl );
} );

test( 'a check says it runs, then that the plugin is up to date', async () => {
	let resolve;
	apiFetch.mockReturnValueOnce(
		new Promise( ( done ) => {
			resolve = done;
		} )
	);
	render( <VersionCheck initial={ UP_TO_DATE } /> );

	fireEvent.click( checkButton() );

	expect( screen.getByText( 'Checking…' ) ).toBeVisible();
	expect( checkButton() ).toBeDisabled();
	expect( apiFetch ).toHaveBeenCalledWith( {
		path: '/multisite-radar/v1/updates/check',
		method: 'POST',
	} );

	await act( async () => resolve( UP_TO_DATE ) );

	expect( screen.getByText( 'Up to date' ) ).toBeVisible();
	expect( checkButton() ).toBeEnabled();
} );

test( 'a check that finds a version links to the updates screen', async () => {
	apiFetch.mockResolvedValueOnce( AVAILABLE );
	render( <VersionCheck initial={ UP_TO_DATE } /> );

	fireEvent.click( checkButton() );

	expect(
		await screen.findByRole( 'link', { name: '2.1.0 available' } )
	).toHaveAttribute( 'href', AVAILABLE.updateUrl );
	expect( screen.queryByText( 'Up to date' ) ).toBeNull();
} );

test( 'a failed check says so and gives the reason on hover', async () => {
	apiFetch.mockResolvedValueOnce( { ...UP_TO_DATE, error: 'HTTP 503.' } );
	render( <VersionCheck initial={ UP_TO_DATE } /> );

	fireEvent.click( checkButton() );

	expect( await screen.findByText( 'Check failed' ) ).toHaveAttribute(
		'title',
		'HTTP 503.'
	);

	apiFetch.mockRejectedValueOnce( { message: 'Forbidden.' } );
	fireEvent.click( checkButton() );

	expect( await screen.findByTitle( 'Forbidden.' ) ).toHaveTextContent(
		'Check failed'
	);
} );
