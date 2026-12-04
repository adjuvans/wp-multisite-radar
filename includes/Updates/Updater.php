<?php
namespace MultisiteRadar\Updates;

defined( 'ABSPATH' ) || exit;

/**
 * Mises à jour du plugin depuis le dépôt de releases ADJUVANS, par l'en-tête « Update URI » du plugin.
 *
 * WordPress n'interroge pas WordPress.org pour un plugin dont l'Update URI désigne un autre hôte : il appelle le filtre
 * update_plugins_{hôte}, qui répond ici la release de releases.json. La modale « Voir les détails » passe par
 * plugins_api. Ce dossier n'existe que dans le paquet ADJUVANS : le paquet WordPress.org (bin/package.sh wporg) le
 * retire avec l'en-tête, et le plugin s'en passe (Plugin::updater()).
 */
final class Updater {

	public const UPDATE_URI   = 'https://repo.adjuvans.fr/wp-multisite-radar/';
	public const SLUG         = 'multisite-radar';
	public const CHECK_ACTION = 'msradar_check_updates';
	public const CHECKED_ARG  = 'msradar-updates-checked';

	private ReleaseFeed $feed;

	public function __construct( ReleaseFeed $feed ) {
		$this->feed = $feed;
	}

	public static function basename(): string {
		return plugin_basename( MSRADAR_FILE );
	}

	public function register(): void {
		add_filter( 'update_plugins_' . wp_parse_url( self::UPDATE_URI, PHP_URL_HOST ), [ $this, 'offer' ], 10, 3 );
		add_filter( 'plugins_api', [ $this, 'details' ], 20, 3 );
		add_action( 'upgrader_process_complete', [ $this, 'after_upgrade' ], 10, 2 );
		add_filter( 'network_admin_plugin_action_links_' . self::basename(), [ $this, 'action_links' ] );
		add_action( 'admin_post_' . self::CHECK_ACTION, [ $this, 'handle_check' ] );
		add_action( 'network_admin_notices', [ $this, 'checked_notice' ] );
	}

	/**
	 * @param array|false $update      Réponse d'un autre filtre, false par défaut.
	 * @param array       $plugin_data En-têtes du plugin.
	 * @param string      $plugin_file Plugin concerné.
	 * @return array|false
	 */
	public function offer( $update, $plugin_data, $plugin_file ) {
		if ( self::basename() !== $plugin_file ) {
			return $update;
		}
		$release = $this->feed->get();
		if ( null === $release ) {
			return $update;
		}
		return [
			'slug'         => self::SLUG,
			'version'      => $release['version'],
			'url'          => $release['homepage'],
			'package'      => $release['download_url'],
			'requires'     => $release['requires'],
			'tested'       => $release['tested'],
			'requires_php' => $release['requires_php'],
			'icons'        => $release['icons'],
			'banners'      => $release['banners'],
		];
	}

	/**
	 * @param false|object|array $result Réponse d'un autre filtre.
	 * @param string             $action Action de l'API des plugins.
	 * @param object             $args   Arguments, dont le slug.
	 * @return false|object|array
	 */
	public function details( $result, $action, $args ) {
		if ( 'plugin_information' !== $action || self::SLUG !== ( $args->slug ?? null ) ) {
			return $result;
		}
		$release = $this->feed->get();
		if ( null === $release ) {
			return $result;
		}
		return (object) [
			'name'          => '' !== $release['name'] ? $release['name'] : 'Multisite Radar',
			'slug'          => self::SLUG,
			'version'       => $release['version'],
			'author'        => '<a href="https://adjuvans.fr">ADJUVANS</a>',
			'homepage'      => $release['homepage'],
			'requires'      => $release['requires'],
			'tested'        => $release['tested'],
			'requires_php'  => $release['requires_php'],
			'last_updated'  => $release['last_updated'],
			'download_link' => $release['download_url'],
			'sections'      => $release['sections'],
			'banners'       => $release['banners'],
			'icons'         => $release['icons'],
		];
	}

	/**
	 * Après une mise à jour du plugin, la release en cache est celle qu'on vient d'installer : on l'oublie.
	 *
	 * @param mixed $upgrader Instance de WP_Upgrader.
	 * @param mixed $options  Type d'élément et éléments mis à jour.
	 */
	public function after_upgrade( $upgrader, $options ): void {
		if ( is_array( $options ) && 'plugin' === ( $options['type'] ?? null ) && in_array( self::basename(), (array) ( $options['plugins'] ?? [] ), true ) ) {
			$this->feed->clear();
		}
	}

	/**
	 * Recherche immédiate : interroge le dépôt, puis fait recalculer à WordPress les mises à jour des plugins, pour
	 * que l'écran des extensions et celui des mises à jour montrent aussitôt le résultat.
	 *
	 * @return array<string, mixed> Voir status().
	 */
	public function check_now(): array {
		$this->feed->refresh();
		delete_site_transient( 'update_plugins' );
		wp_update_plugins();
		return $this->status();
	}

	/**
	 * État connu, sans interroger le dépôt : version installée, dernière version publiée, date et erreur du
	 * dernier contrôle.
	 *
	 * @return array{installed: string, latest: string|null, updateAvailable: bool, checkedAt: int|null, error: string|null, updateUrl: string}
	 */
	public function status(): array {
		$cached  = get_site_transient( ReleaseFeed::TRANSIENT );
		$release = is_array( $cached ) ? $cached['release'] : null;
		$latest  = is_array( $release ) ? (string) $release['version'] : null;
		return [
			'installed'       => MSRADAR_VERSION,
			'latest'          => $latest,
			'updateAvailable' => null !== $latest && version_compare( $latest, MSRADAR_VERSION, '>' ),
			'checkedAt'       => $this->feed->checked_at(),
			'error'           => $this->feed->last_error(),
			'updateUrl'       => network_admin_url( 'update-core.php' ),
		];
	}

	/**
	 * Lien « Rechercher les mises à jour » dans la ligne du plugin, écran des extensions du réseau.
	 *
	 * @param mixed $links Liens d'action de la ligne.
	 * @return mixed
	 */
	public function action_links( $links ) {
		if ( ! is_array( $links ) || ! current_user_can( 'update_plugins' ) ) {
			return $links;
		}
		$url     = wp_nonce_url( add_query_arg( 'action', self::CHECK_ACTION, network_admin_url( 'admin-post.php' ) ), self::CHECK_ACTION );
		$links[] = '<a href="' . esc_url( $url ) . '">' . esc_html__( 'Check for updates', 'multisite-radar' ) . '</a>';
		return $links;
	}

	public function handle_check(): void {
		if ( ! current_user_can( 'update_plugins' ) ) {
			wp_die( esc_html__( 'Sorry, you are not allowed to update plugins.', 'multisite-radar' ), '', [ 'response' => 403 ] );
		}
		check_admin_referer( self::CHECK_ACTION );
		$this->check_now();
		wp_safe_redirect( add_query_arg( self::CHECKED_ARG, '1', network_admin_url( 'plugins.php' ) ) );
		exit;
	}

	public function checked_notice(): void {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display only, after the nonce-checked redirect.
		if ( ! isset( $_GET[ self::CHECKED_ARG ] ) || ! current_user_can( 'update_plugins' ) ) {
			return;
		}
		echo self::notice( $this->status() ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in notice().
	}

	/**
	 * Avis qui rend compte d'une recherche.
	 *
	 * @param array<string, mixed> $status Voir status().
	 */
	public static function notice( array $status ): string {
		if ( null !== $status['error'] ) {
			/* translators: %s: error message. */
			return '<div class="notice notice-error is-dismissible"><p>' . esc_html( sprintf( __( 'Multisite Radar could not check for updates: %s', 'multisite-radar' ), $status['error'] ) ) . '</p></div>';
		}
		if ( $status['updateAvailable'] ) {
			/* translators: %s: version number. */
			return '<div class="notice notice-warning is-dismissible"><p>' . esc_html( sprintf( __( 'Multisite Radar %s is available.', 'multisite-radar' ), $status['latest'] ) ) . '</p></div>';
		}
		return '<div class="notice notice-success is-dismissible"><p>' . esc_html__( 'Multisite Radar is up to date.', 'multisite-radar' ) . '</p></div>';
	}

	/**
	 * Paragraphe du texte de confidentialité propre au paquet ADJUVANS.
	 */
	public static function privacy_text(): string {
		return __( 'The packages distributed by ADJUVANS make one exception: twice a day, and when a network administrator asks for it, WordPress asks repo.adjuvans.fr whether a new version of Multisite Radar exists. The request carries the usual WordPress user agent, which contains the WordPress version and the address of the network; nothing else is sent. The package published on WordPress.org does not include this check.', 'multisite-radar' );
	}
}
