import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { formatNumber } from '../../utils/format';
import AttentionCard, { attentionRules } from '../attention-card';

const NO_USERS = {
	rule: 'no_users',
	label: 'Site without users',
	description: 'No user account is attached to the site.',
	severity: 'error',
	enabled: true,
	count: 1200,
};

test( 'attentionRules keeps enabled rules with sites, the most severe first, then the most sites', () => {
	const rules = [
		{ rule: 'b', severity: 'warning', enabled: true, count: 2 },
		{ rule: 'a', severity: 'warning', enabled: true, count: 2 },
		{ rule: 'c', severity: 'error', enabled: true, count: 1 },
		{ rule: 'd', severity: 'info', enabled: true, count: 9 },
		{ rule: 'e', severity: 'error', enabled: false, count: 5 },
		{ rule: 'f', severity: 'error', enabled: true, count: 0 },
		{ rule: 'g', severity: 'warning', enabled: true, count: 7 },
	];

	expect( attentionRules( rules ).map( ( rule ) => rule.rule ) ).toEqual( [
		'c',
		'g',
		'a',
		'b',
		'd',
	] );
	expect( attentionRules( rules, 3 ).map( ( rule ) => rule.rule ) ).toEqual( [
		'c',
		'g',
		'a',
	] );
	expect( rules[ 0 ].rule ).toBe( 'b' );
	expect( attentionRules() ).toEqual( [] );
} );

test( 'a card writes its severity, its rule with the number of sites, and its sentence', () => {
	render(
		<AttentionCard
			rule={ NO_USERS }
			href="https://example.test/alerts&rule=no_users"
		/>
	);

	expect( screen.getByText( 'Error' ) ).toHaveClass( 'msradar-badge--error' );
	expect(
		screen.getByRole( 'heading', {
			name: `Site without users · ${ formatNumber( 1200 ) }`,
		} )
	).toBeInTheDocument();
	expect(
		screen.getByText( 'No user account is attached to the site.' )
	).toBeInTheDocument();
	expect(
		screen.getByRole( 'link', { name: 'See the sites' } )
	).toHaveAttribute( 'href', 'https://example.test/alerts&rule=no_users' );
} );

test( 'a selectable card is a toggle button and shows that it is selected', () => {
	const onSelect = vi.fn();
	const { container } = render(
		<AttentionCard rule={ NO_USERS } selected onSelect={ onSelect } />
	);

	const button = screen.getByRole( 'button', { name: 'See the sites' } );
	expect( button ).toHaveAttribute( 'aria-pressed', 'true' );
	expect( container.firstChild ).toHaveClass(
		'msradar-attention--error',
		'is-selected'
	);
	fireEvent.click( button );
	expect( onSelect ).toHaveBeenCalledTimes( 1 );
} );

test( 'a card title is a level 3 heading by default, or the level it is given', () => {
	const { rerender } = render(
		<AttentionCard rule={ NO_USERS } href="https://example.test/alerts" />
	);
	expect(
		screen.getByRole( 'heading', { level: 3 } ).tagName.toLowerCase()
	).toBe( 'h3' );

	rerender(
		<AttentionCard
			rule={ NO_USERS }
			href="https://example.test/alerts"
			headingLevel={ 2 }
		/>
	);
	expect(
		screen.getByRole( 'heading', { level: 2 } ).tagName.toLowerCase()
	).toBe( 'h2' );
	expect( screen.queryByRole( 'heading', { level: 3 } ) ).toBeNull();
} );
