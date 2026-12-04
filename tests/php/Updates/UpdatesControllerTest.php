<?php
namespace MultisiteRadar\Tests\Updates;

use MultisiteRadar\Tests\RestTestCase;
use MultisiteRadar\Updates\ReleaseFeed;

final class UpdatesControllerTest extends RestTestCase {

	public function set_up(): void {
		parent::set_up();
		add_filter(
			'pre_http_request',
			static function ( $pre, $args, $url ) {
				$body = ReleaseFeed::URL === $url
					? [
						'version'      => '99.0.0',
						'download_url' => dirname( ReleaseFeed::URL ) . '/multisite-radar-99.0.0.zip',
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
						'code'    => 200,
						'message' => '',
					],
					'cookies'  => [],
				];
			},
			10,
			3
		);
	}

	public function tear_down(): void {
		delete_site_transient( ReleaseFeed::TRANSIENT );
		delete_site_transient( 'update_plugins' );
		parent::tear_down();
	}

	public function test_requires_the_right_to_update_plugins(): void {
		$this->assertSame( 401, $this->request( 'GET', '/updates' )->get_status() );

		wp_set_current_user( self::factory()->user->create( [ 'role' => 'administrator' ] ) );
		$this->assertSame( 403, $this->request( 'GET', '/updates' )->get_status() );
		$this->assertSame( 403, $this->request( 'POST', '/updates/check' )->get_status() );
	}

	public function test_reads_the_status_then_checks_on_demand(): void {
		$this->login_as_super_admin();

		$status = $this->request( 'GET', '/updates' )->get_data();
		$this->assertSame( MSRADAR_VERSION, $status['installed'] );
		$this->assertNull( $status['latest'] );

		$response = $this->request( 'POST', '/updates/check' );
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( '99.0.0', $response->get_data()['latest'] );
		$this->assertTrue( $response->get_data()['updateAvailable'] );

		$this->assertSame( '99.0.0', $this->request( 'GET', '/updates' )->get_data()['latest'] );
	}
}
