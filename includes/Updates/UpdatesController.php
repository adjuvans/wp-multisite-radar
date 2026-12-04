<?php
namespace MultisiteRadar\Updates;

use MultisiteRadar\Rest\Controller;
use WP_REST_Response;
use WP_REST_Server;

defined( 'ABSPATH' ) || exit;

/**
 * État des mises à jour du plugin et recherche immédiate, pour la carte « Mises à jour » des réglages.
 * Réservé à qui peut mettre à jour les plugins du réseau.
 */
final class UpdatesController extends Controller {

	/**
	 * @var string
	 */
	protected $rest_base = 'updates';

	private Updater $updater;

	public function __construct( Updater $updater ) {
		$this->updater = $updater;
	}

	public function register_routes(): void {
		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base,
			[
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => fn() => new WP_REST_Response( $this->updater->status() ),
				'permission_callback' => [ $this, 'can_update' ],
			]
		);
		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/check',
			[
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => fn() => new WP_REST_Response( $this->updater->check_now() ),
				'permission_callback' => [ $this, 'can_update' ],
			]
		);
	}

	public function can_update(): bool {
		return current_user_can( 'update_plugins' );
	}
}
