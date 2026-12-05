<?php
namespace MultisiteRadar\Tests\Rest;

use MultisiteRadar\Query\OverviewQuery;
use MultisiteRadar\Tests\RestTestCase;

final class OverviewControllerTest extends RestTestCase {

	public function set_up(): void {
		parent::set_up();
		$scanned = '2026-09-01 00:00:00';
		$this->make_record(
			9301,
			[
				'name'        => 'Charlie',
				'alert_level' => 3,
				'scanned_at'  => $scanned,
			]
		);
		$this->make_record(
			9302,
			[
				'name'       => 'alpha',
				'scanned_at' => $scanned,
			]
		);
		$this->make_record(
			9303,
			[
				'name'        => 'Bravo &amp; Co',
				'alert_level' => 2,
				'scanned_at'  => $scanned,
			]
		);
		$this->make_record( 9304 );
		$this->make_record(
			9305,
			[
				'name'       => 'Other network',
				'network_id' => 2,
			]
		);
	}

	/**
	 * Les sites créés par ce test, dans l'ordre de la carte.
	 *
	 * @param array[] $sites
	 */
	private function ours( array $sites ): array {
		return array_values( array_filter( $sites, static fn ( array $site ): bool => $site[0] >= 9301 && $site[0] <= 9305 ) );
	}

	public function test_the_map_needs_the_view_capability(): void {
		$this->assertSame( 401, $this->request( 'GET', '/overview/map' )->get_status() );
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'administrator' ] ) );
		$this->assertSame( 403, $this->request( 'GET', '/overview/map' )->get_status() );

		$this->login_as_super_admin();
		$this->assertSame( 200, $this->request( 'GET', '/overview/map' )->get_status() );
	}

	public function test_one_entry_per_site_of_the_network_sorted_by_name_unnamed_last(): void {
		$this->login_as_super_admin();

		$data = $this->request( 'GET', '/overview/map' )->get_data();

		$this->assertSame(
			[
				[ 9302, 'alpha', 0 ],
				[ 9303, 'Bravo & Co', 2 ],
				[ 9301, 'Charlie', 3 ],
				[ 9304, 'Site #9304', 0 ],
			],
			$this->ours( $data['sites'] ),
			'Plain text names; another network is not drawn.'
		);
		$this->assertSame( $this->plugin()->sites()->count_all( get_current_network_id() ), $data['total'] );
	}

	public function test_the_map_stops_at_its_limit_and_still_counts_every_site(): void {
		$this->assertSame( 2000, OverviewQuery::MAP_LIMIT );

		$map = $this->plugin()->overview_query()->map( 2 );

		$this->assertCount( 2, $map['sites'] );
		$this->assertGreaterThan( 2, $map['total'] );
		$this->assertCount( 1, $this->plugin()->overview_query()->map( 0 )['sites'], 'A limit below 1 reads one site.' );
	}

	public function test_the_map_is_cached_until_a_row_of_the_sites_table_changes(): void {
		global $wpdb;
		$query = $this->plugin()->overview_query();
		$query->map();
		$queries = $wpdb->num_queries;

		$query->map();
		$this->assertSame( $queries, $wpdb->num_queries, 'Served from the object cache.' );

		$this->make_record(
			9302,
			[
				'name'        => 'alpha',
				'alert_level' => 1,
				'scanned_at'  => '2026-09-01 00:00:00',
			]
		);
		$this->assertSame( [ 9302, 'alpha', 1 ], $this->ours( $query->map()['sites'] )[0], 'A saved analysis renews the map.' );

		$record              = $this->plugin()->sites()->find( 9301 );
		$record->alert_level = 2;
		$this->plugin()->sites()->save_alerts( $record );
		$this->assertSame( [ 9301, 'Charlie', 2 ], $this->ours( $query->map()['sites'] )[2], 'A recomputed alert renews the map.' );
	}
}
