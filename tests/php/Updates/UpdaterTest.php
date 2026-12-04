<?php
namespace MultisiteRadar\Tests\Updates;

use MultisiteRadar\Tests\TestCase;
use MultisiteRadar\Updates\ReleaseFeed;
use MultisiteRadar\Updates\Updater;

final class UpdaterTest extends TestCase {

	private const URL = 'https://repo.example.test/multisite-radar/releases.json';

	/**
	 * @var array<int, string>
	 */
	private array $requests = [];

	public function tear_down(): void {
		delete_site_transient( ReleaseFeed::TRANSIENT );
		delete_site_transient( 'update_plugins' );
		parent::tear_down();
	}

	/**
	 * Le dépôt de releases annonce $version ; toute autre requête (api.wordpress.org) répond une liste vide.
	 */
	private function serve( string $version, int $status = 200 ): void {
		add_filter(
			'pre_http_request',
			function ( $pre, $args, $url ) use ( $version, $status ) {
				$this->requests[] = $url;
				$body             = self::URL === $url
					? [
						'name'         => 'Multisite Radar',
						'version'      => $version,
						'download_url' => 'https://repo.example.test/multisite-radar/multisite-radar-' . $version . '.zip',
						'requires'     => '6.9',
						'tested'       => '7.1',
						'requires_php' => '7.4',
						'last_updated' => '2026-12-04',
						'homepage'     => 'https://github.com/adjuvans/wp-multisite-radar',
						'sections'     => [ 'changelog' => '<h4>' . $version . '</h4>' ],
						'banners'      => [ 'low' => 'https://repo.example.test/multisite-radar/banner-772x250.png' ],
						'icons'        => [ '1x' => 'https://repo.example.test/multisite-radar/icon-128x128.png' ],
					]
					: [
						'plugins'      => [],
						'translations' => [],
						'no_update'    => [],
					];
				return [
					'headers'  => [],
					'body'     => (string) wp_json_encode( $body ),
					'response' => [
						'code'    => self::URL === $url ? $status : 200,
						'message' => '',
					],
					'cookies'  => [],
				];
			},
			10,
			3
		);
	}

	private function updater(): Updater {
		return new Updater( new ReleaseFeed( self::URL ) );
	}

	public function test_the_plugin_header_points_to_the_release_repository(): void {
		$headers = get_file_data( MSRADAR_FILE, [ 'uri' => 'Update URI' ] );

		$this->assertSame( Updater::UPDATE_URI, $headers['uri'] );
		$this->assertSame( 'repo.adjuvans.fr', wp_parse_url( Updater::UPDATE_URI, PHP_URL_HOST ) );
		$this->assertSame( dirname( ReleaseFeed::URL ) . '/', Updater::UPDATE_URI );
	}

	public function test_registers_on_the_hostname_of_the_update_uri(): void {
		$updater = $this->updater();
		$updater->register();

		$this->assertSame( 10, has_filter( 'update_plugins_repo.adjuvans.fr', [ $updater, 'offer' ] ) );
		$this->assertSame( 20, has_filter( 'plugins_api', [ $updater, 'details' ] ) );
	}

	public function test_offers_the_published_release_to_wordpress(): void {
		$this->serve( '2.1.0' );

		$update = $this->updater()->offer( false, [ 'Version' => MSRADAR_VERSION ], Updater::basename() );

		$this->assertSame( 'multisite-radar', $update['slug'] );
		$this->assertSame( '2.1.0', $update['version'] );
		$this->assertSame( 'https://repo.example.test/multisite-radar/multisite-radar-2.1.0.zip', $update['package'] );
		$this->assertSame( '7.1', $update['tested'] );
		$this->assertSame( '7.4', $update['requires_php'] );
		$this->assertSame( [ '1x' => 'https://repo.example.test/multisite-radar/icon-128x128.png' ], $update['icons'] );
	}

	public function test_leaves_other_plugins_and_failures_alone(): void {
		$this->serve( '2.1.0' );
		$this->assertFalse( $this->updater()->offer( false, [], 'other/other.php' ) );
		$this->assertSame( [], $this->requests, 'Another plugin of the same host does not query the feed.' );

		remove_all_filters( 'pre_http_request' );
		$this->serve( '2.1.0', 500 );
		$this->assertFalse( $this->updater()->offer( false, [], Updater::basename() ) );
	}

	public function test_describes_the_release_in_the_details_modal(): void {
		$this->serve( '2.1.0' );
		$updater = $this->updater();

		$info = $updater->details( false, 'plugin_information', (object) [ 'slug' => 'multisite-radar' ] );

		$this->assertSame( 'Multisite Radar', $info->name );
		$this->assertSame( '2.1.0', $info->version );
		$this->assertSame( 'https://repo.example.test/multisite-radar/multisite-radar-2.1.0.zip', $info->download_link );
		$this->assertSame( [ 'changelog' => '<h4>2.1.0</h4>' ], $info->sections );

		$this->assertFalse( $updater->details( false, 'plugin_information', (object) [ 'slug' => 'akismet' ] ) );
		$this->assertFalse( $updater->details( false, 'query_plugins', (object) [ 'slug' => 'multisite-radar' ] ) );
	}

	public function test_status_compares_the_installed_version_with_the_release(): void {
		$this->serve( '99.0.0' );
		$updater = $this->updater();

		$status = $updater->status();
		$this->assertNull( $status['latest'], 'The status never queries the server by itself.' );
		$this->assertFalse( $status['updateAvailable'] );

		$status = $updater->check_now();
		$this->assertSame( MSRADAR_VERSION, $status['installed'] );
		$this->assertSame( '99.0.0', $status['latest'] );
		$this->assertTrue( $status['updateAvailable'] );
		$this->assertNull( $status['error'] );
		$this->assertIsInt( $status['checkedAt'] );
		$this->assertSame( network_admin_url( 'update-core.php' ), $status['updateUrl'] );
	}

	public function test_check_now_queries_the_server_again_and_refreshes_wordpress(): void {
		$this->serve( '2.1.0' );
		$updater = $this->updater();
		$updater->check_now();
		set_site_transient( 'update_plugins', (object) [ 'last_checked' => 1 ] );

		$updater->check_now();

		$this->assertSame( 2, count( array_keys( $this->requests, self::URL, true ) ) );
		$this->assertGreaterThan( 1, get_site_transient( 'update_plugins' )->last_checked );
	}

	public function test_an_older_or_equal_release_is_not_an_update(): void {
		$this->serve( MSRADAR_VERSION );

		$this->assertFalse( $this->updater()->check_now()['updateAvailable'] );
	}

	public function test_a_server_error_is_reported(): void {
		$this->serve( '2.1.0', 503 );

		$status = $this->updater()->check_now();

		$this->assertNull( $status['latest'] );
		$this->assertStringContainsString( '503', $status['error'] );
	}

	public function test_an_upgrade_of_the_plugin_forgets_the_cached_release(): void {
		$this->serve( '2.1.0' );
		$updater = $this->updater();
		$updater->check_now();

		$updater->after_upgrade( null, [ 'type' => 'plugin', 'plugins' => [ 'other/other.php' ] ] );
		$this->assertNotFalse( get_site_transient( ReleaseFeed::TRANSIENT ) );

		$updater->after_upgrade( null, [ 'type' => 'plugin', 'plugins' => [ Updater::basename() ] ] );
		$this->assertFalse( get_site_transient( ReleaseFeed::TRANSIENT ) );
	}

	public function test_the_privacy_text_names_the_server(): void {
		$this->assertStringContainsString( 'repo.adjuvans.fr', Updater::privacy_text() );
	}
}
