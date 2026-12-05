import { expect, test } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import KpiTiles from '../kpi-tiles';
import PanelHeader from '../panel-header';
import PanelSection from '../panel-section';

test( 'PanelHeader shows the banner, the thumbnail, the title, the subtitle, the badges and the actions', () => {
	const { container } = render(
		<PanelHeader
			title="Akismet"
			banner="https://ps.w.org/akismet/assets/banner-772x250.png"
			thumb={ <span className="thumb">A</span> }
			subtitle="akismet/akismet.php · version 5.3"
			badges={ <span className="msradar-badge">Active</span> }
			actions={ <button type="button">Open</button> }
		/>
	);

	expect(
		screen.getByRole( 'heading', { level: 2, name: 'Akismet' } )
	).toHaveAttribute( 'id', 'msradar-panel-title' );
	expect(
		container.querySelector( '.msradar-panel-header__banner' )
	).toHaveAttribute( 'alt', '' );
	expect( container.firstChild ).toHaveClass( 'has-banner' );
	expect(
		screen.getByText( 'akismet/akismet.php · version 5.3' )
	).toBeInTheDocument();
	expect( screen.getByText( 'Active' ) ).toBeInTheDocument();
	expect(
		screen.getByRole( 'button', { name: 'Open' } )
	).toBeInTheDocument();
} );

test( 'a banner that fails to load disappears without leaving an empty frame', () => {
	const { container } = render(
		<PanelHeader title="Akismet" banner="https://ps.w.org/gone.png" />
	);

	fireEvent.error( container.querySelector( 'img' ) );

	expect( container.querySelector( 'img' ) ).toBeNull();
	expect( container.firstChild ).not.toHaveClass( 'has-banner' );
} );

test( 'a new banner address is tried again after a failure', () => {
	const { container, rerender } = render(
		<PanelHeader title="Akismet" banner="https://ps.w.org/gone.png" />
	);
	fireEvent.error( container.querySelector( 'img' ) );

	rerender(
		<PanelHeader title="Akismet" banner="https://ps.w.org/back.png" />
	);

	expect( container.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'https://ps.w.org/back.png'
	);
	expect( container.firstChild ).toHaveClass( 'has-banner' );
} );

test( 'a banner that fails to load gives way to the fallback thumbnail', () => {
	const { container } = render(
		<PanelHeader
			title="Twenty"
			banner="https://example.test/gone.png"
			fallbackThumb={ <span className="fallback">TW</span> }
		/>
	);
	expect( container.querySelector( '.fallback' ) ).toBeNull();

	fireEvent.error( container.querySelector( 'img' ) );

	expect( container.querySelector( 'img' ) ).toBeNull();
	expect( container.querySelector( '.fallback' ) ).toHaveTextContent( 'TW' );
} );

test( 'without a banner, the fallback thumbnail is shown', () => {
	const { container } = render(
		<PanelHeader
			title="Twenty"
			fallbackThumb={ <span className="fallback">TW</span> }
		/>
	);

	expect( container.querySelector( '.fallback' ) ).toHaveTextContent( 'TW' );
} );

test( 'KpiTiles writes each figure with its label', () => {
	render(
		<KpiTiles
			items={ [
				{ key: 'sites', label: 'Sites', value: '12' },
				{ key: 'share', label: 'Share of the network', value: '40%' },
				{ key: 'alerts', label: 'Sites with alerts', value: '3' },
			] }
		/>
	);

	const items = screen.getAllByRole( 'listitem' );
	expect( items ).toHaveLength( 3 );
	expect( items[ 1 ] ).toHaveTextContent( '40%Share of the network' );
} );

test( 'PanelSection is a titled region', () => {
	render(
		<PanelSection title="Storage">
			<p>2 MB</p>
		</PanelSection>
	);

	expect(
		screen.getByRole( 'region', { name: 'Storage' } )
	).toHaveTextContent( '2 MB' );
	expect(
		screen.getByRole( 'heading', { level: 3, name: 'Storage' } )
	).toBeInTheDocument();
} );
