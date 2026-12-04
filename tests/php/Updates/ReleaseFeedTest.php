<?php
namespace MultisiteRadar\Tests\Updates;

use MultisiteRadar\Tests\TestCase;
use MultisiteRadar\Updates\ReleaseFeed;

final class ReleaseFeedTest extends TestCase {

	private const URL = 'https://repo.example.test/multisite-radar/releases.json';

	/**
	 * @var array<int, string> URL de chaque requête interceptée.
	 */
	private array $requests = [];

	public function tear_down(): void {
		delete_site_transient( ReleaseFeed::TRANSIENT );
		parent::tear_down();
	}

	/**
	 * Répond à toute requête HTTP par $body (tableau encodé en JSON, ou texte brut) et le statut donné.
	 *
	 * @param array|string $body Corps de la réponse.
	 */
	private function respond( $body, int $status = 200 ): void {
		add_filter(
			'pre_http_request',
			function ( $pre, $args, $url ) use ( $body, $status ) {
				$this->requests[] = $url;
				return [
					'headers'  => [],
					'body'     => is_array( $body ) ? (string) wp_json_encode( $body ) : $body,
					'response' => [
						'code'    => $status,
						'message' => '',
					],
					'cookies'  => [],
				];
			},
			10,
			3
		);
	}

	private function release( array $overrides = [] ): array {
		return array_merge(
			[
				'name'         => 'Multisite Radar',
				'slug'         => 'multisite-radar',
				'version'      => '2.1.0',
				'download_url' => 'https://repo.example.test/multisite-radar/multisite-radar-2.1.0.zip',
				'requires'     => '6.9',
				'tested'       => '7.1',
				'requires_php' => '7.4',
				'last_updated' => '2026-12-04',
				'homepage'     => 'https://github.com/adjuvans/wp-multisite-radar',
				'sections'     => [ 'changelog' => '<h4>2.1.0</h4>' ],
				'banners'      => [ 'low' => 'https://repo.example.test/multisite-radar/banner-772x250.png' ],
				'icons'        => [ '1x' => 'https://repo.example.test/multisite-radar/icon-128x128.png' ],
			],
			$overrides
		);
	}

	public function test_reads_the_release_and_caches_it_for_the_network(): void {
		$this->respond( $this->release() );
		$feed = new ReleaseFeed( self::URL );

		$release = $feed->get();

		$this->assertSame( '2.1.0', $release['version'] );
		$this->assertSame( 'https://repo.example.test/multisite-radar/multisite-radar-2.1.0.zip', $release['download_url'] );
		$this->assertSame( [ 'changelog' => '<h4>2.1.0</h4>' ], $release['sections'] );
		$this->assertNull( $feed->last_error() );
		$this->assertEqualsWithDelta( time(), $feed->checked_at(), 5 );

		( new ReleaseFeed( self::URL ) )->get();
		$this->assertSame( [ self::URL ], $this->requests, 'The second read comes from the cache.' );
	}

	public function test_refresh_bypasses_the_cache(): void {
		$this->respond( $this->release() );
		$feed = new ReleaseFeed( self::URL );
		$feed->get();

		$feed->refresh();

		$this->assertCount( 2, $this->requests );
	}

	public function test_an_http_error_is_remembered_without_a_release(): void {
		$this->respond( 'Not found', 404 );
		$feed = new ReleaseFeed( self::URL );

		$this->assertNull( $feed->get() );
		$this->assertStringContainsString( '404', (string) $feed->last_error() );

		$feed->get();
		$this->assertCount( 1, $this->requests, 'A failure is cached too, for a shorter time.' );
	}

	public function test_rejects_a_body_that_is_not_a_release(): void {
		$this->respond( 'not json' );
		$this->assertNull( ( new ReleaseFeed( self::URL ) )->get() );

		delete_site_transient( ReleaseFeed::TRANSIENT );
		remove_all_filters( 'pre_http_request' );
		$this->respond( $this->release( [ 'version' => '2.1 beta' ] ) );
		$feed = new ReleaseFeed( self::URL );
		$this->assertNull( $feed->get() );
		$this->assertNotNull( $feed->last_error() );
	}

	public function test_rejects_a_package_hosted_outside_the_release_folder(): void {
		foreach ( [
			'https://evil.example/multisite-radar-2.1.0.zip',
			'https://repo.example.test/other/multisite-radar-2.1.0.zip',
			'http://repo.example.test/multisite-radar/multisite-radar-2.1.0.zip',
			'https://repo.example.test/multisite-radar/multisite-radar-2.1.0.php',
		] as $url ) {
			delete_site_transient( ReleaseFeed::TRANSIENT );
			remove_all_filters( 'pre_http_request' );
			$this->respond( $this->release( [ 'download_url' => $url ] ) );
			$this->assertNull( ( new ReleaseFeed( self::URL ) )->get(), $url );
		}
	}

	public function test_drops_images_hosted_elsewhere_and_non_string_sections(): void {
		$this->respond(
			$this->release(
				[
					'icons'    => [
						'1x' => 'https://repo.example.test/multisite-radar/icon-128x128.png',
						'2x' => 'https://tracker.example/pixel.png',
					],
					'sections' => [
						'changelog'   => '<h4>2.1.0</h4>',
						'description' => [ 'nested' ],
					],
				]
			)
		);

		$release = ( new ReleaseFeed( self::URL ) )->get();

		$this->assertSame( [ '1x' => 'https://repo.example.test/multisite-radar/icon-128x128.png' ], $release['icons'] );
		$this->assertSame( [ 'changelog' => '<h4>2.1.0</h4>' ], $release['sections'] );
	}

	public function test_clear_forgets_the_cached_answer(): void {
		$this->respond( $this->release() );
		$feed = new ReleaseFeed( self::URL );
		$feed->get();

		$feed->clear();

		$this->assertNull( $feed->checked_at() );
		$feed->get();
		$this->assertCount( 2, $this->requests );
	}
}
