<?php
namespace MultisiteRadar\Rest;

use MultisiteRadar\Query\OverviewQuery;
use MultisiteRadar\Query\Schemas;
use WP_Error;
use WP_REST_Response;
use WP_REST_Server;

defined( 'ABSPATH' ) || exit;

/**
 * GET /overview/map : la carte du réseau de la Vue d'ensemble (spec 2.1 § 5.2).
 */
final class OverviewController extends Controller {

	/**
	 * @var string
	 */
	protected $rest_base = 'overview';

	private OverviewQuery $overview;

	public function __construct( OverviewQuery $overview ) {
		$this->overview = $overview;
	}

	public function register_routes(): void {
		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/map',
			[
				[
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => [ $this, 'get_map' ],
					'permission_callback' => [ $this, 'can_view' ],
				],
				'schema' => [ $this, 'get_map_schema' ],
			]
		);
	}

	/**
	 * @return WP_REST_Response|WP_Error
	 */
	public function get_map() {
		return $this->guard(
			function (): WP_REST_Response {
				return new WP_REST_Response( $this->overview->map() );
			}
		);
	}

	public function get_map_schema(): array {
		return Schemas::for_rest( 'msradar-overview-map', Schemas::overview_map() );
	}
}
