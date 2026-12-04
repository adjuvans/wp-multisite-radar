<?php
namespace MultisiteRadar\Updates;

defined( 'ABSPATH' ) || exit;

/**
 * Dernière version publiée sur le dépôt de releases ADJUVANS, lue dans son releases.json (bin/release-json.mjs).
 *
 * La réponse est gardée pour tout le réseau : douze heures, ou une heure après un échec, pour ne pas interroger le
 * dépôt à chaque chargement d'écran quand il est injoignable. Le paquet et les images doivent être servis en HTTPS
 * depuis le dossier de releases.json : un fichier détourné ne peut pas envoyer les sites télécharger ailleurs.
 */
final class ReleaseFeed {

	public const URL         = 'https://repo.adjuvans.fr/wp-multisite-radar/releases.json';
	public const TRANSIENT   = 'msradar_release';
	public const TTL         = 12 * HOUR_IN_SECONDS;
	public const ERROR_TTL   = HOUR_IN_SECONDS;
	private const VERSION    = '/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/';
	private const TEXT_KEYS  = [ 'name', 'requires', 'tested', 'requires_php', 'last_updated', 'homepage' ];
	private const IMAGE_KEYS = [ 'banners', 'icons' ];

	private string $url;
	private string $base;

	public function __construct( string $url ) {
		$this->url  = $url;
		$this->base = substr( $url, 0, (int) strrpos( $url, '/' ) + 1 );
	}

	public function url(): string {
		return $this->url;
	}

	/**
	 * La release en cache, ou lue sur le dépôt si le cache a expiré.
	 *
	 * @return array<string, mixed>|null Null si le dépôt n'a pas répondu une release valide.
	 */
	public function get(): ?array {
		return $this->answer()['release'];
	}

	/**
	 * Interroge le dépôt sans tenir compte du cache.
	 *
	 * @return array<string, mixed>|null
	 */
	public function refresh(): ?array {
		$this->clear();
		return $this->get();
	}

	public function clear(): void {
		delete_site_transient( self::TRANSIENT );
	}

	public function last_error(): ?string {
		$cached = get_site_transient( self::TRANSIENT );
		return is_array( $cached ) ? $cached['error'] : null;
	}

	public function checked_at(): ?int {
		$cached = get_site_transient( self::TRANSIENT );
		return is_array( $cached ) ? (int) $cached['checked_at'] : null;
	}

	/**
	 * @return array{checked_at: int, release: array<string, mixed>|null, error: string|null}
	 */
	private function answer(): array {
		$cached = get_site_transient( self::TRANSIENT );
		if ( is_array( $cached ) && array_key_exists( 'release', $cached ) ) {
			return $cached;
		}
		$release = $this->fetch();
		$error   = is_wp_error( $release ) ? $release->get_error_message() : null;
		$answer  = [
			'checked_at' => time(),
			'release'    => is_wp_error( $release ) ? null : $release,
			'error'      => $error,
		];
		set_site_transient( self::TRANSIENT, $answer, null === $error ? self::TTL : self::ERROR_TTL );
		return $answer;
	}

	/**
	 * @return array<string, mixed>|\WP_Error Erreur si le dépôt ne répond pas une release valide.
	 */
	private function fetch() {
		$response = wp_safe_remote_get(
			$this->url,
			[
				'timeout' => 10,
				'headers' => [ 'Accept' => 'application/json' ],
			]
		);
		if ( is_wp_error( $response ) ) {
			return $response;
		}
		$status = (int) wp_remote_retrieve_response_code( $response );
		if ( 200 !== $status ) {
			/* translators: %d: HTTP status code, such as 404. */
			return new \WP_Error( 'msradar_release_status', sprintf( __( 'The update server answered with HTTP status %d.', 'multisite-radar' ), $status ) );
		}
		$data = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( ! is_array( $data ) ) {
			return new \WP_Error( 'msradar_release_invalid', __( 'The update server did not send a valid release description.', 'multisite-radar' ) );
		}
		return $this->validate( $data );
	}

	/**
	 * @param array<string, mixed> $data releases.json décodé.
	 * @return array<string, mixed>|\WP_Error Erreur si la version ou le paquet sont invalides.
	 */
	private function validate( array $data ) {
		$version = $data['version'] ?? null;
		if ( ! is_string( $version ) || ! preg_match( self::VERSION, $version ) ) {
			return new \WP_Error( 'msradar_release_invalid', __( 'The update server did not send a valid release description.', 'multisite-radar' ) );
		}
		$package = $data['download_url'] ?? null;
		if ( ! is_string( $package ) || ! $this->is_hosted( $package ) || '.zip' !== substr( $package, -4 ) ) {
			return new \WP_Error( 'msradar_release_package', __( 'The update server announced a package hosted outside of its release folder.', 'multisite-radar' ) );
		}

		$release = [
			'version'      => $version,
			'download_url' => $package,
			'sections'     => [],
		];
		foreach ( self::TEXT_KEYS as $key ) {
			$release[ $key ] = is_string( $data[ $key ] ?? null ) ? $data[ $key ] : '';
		}
		foreach ( (array) ( $data['sections'] ?? [] ) as $name => $html ) {
			if ( is_string( $name ) && is_string( $html ) ) {
				$release['sections'][ $name ] = $html;
			}
		}
		foreach ( self::IMAGE_KEYS as $key ) {
			$release[ $key ] = [];
			foreach ( (array) ( $data[ $key ] ?? [] ) as $size => $url ) {
				if ( is_string( $size ) && is_string( $url ) && $this->is_hosted( $url ) ) {
					$release[ $key ][ $size ] = $url;
				}
			}
		}
		return $release;
	}

	/**
	 * Vrai pour une URL HTTPS sous le dossier de releases.json.
	 */
	private function is_hosted( string $url ): bool {
		return 0 === strpos( $url, 'https://' ) && 0 === strpos( $url, $this->base ) && false === strpos( $url, '..' );
	}
}
