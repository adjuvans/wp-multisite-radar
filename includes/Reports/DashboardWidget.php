<?php
namespace MultisiteRadar\Reports;

defined( 'ABSPATH' ) || exit;

use MultisiteRadar\Admin\Menu;
use MultisiteRadar\Capabilities;
use MultisiteRadar\Query\AlertsQuery;
use MultisiteRadar\Query\InventoryQuery;

/**
 * Widget du tableau de bord réseau (spec 2.1 § 8), rendu en PHP sans JavaScript : cinq tuiles avec icône, mêmes
 * chiffres que le cockpit, puis les trois cartes « À traiter maintenant ».
 */
final class DashboardWidget {

	public const ID = 'msradar_summary';

	private const CARDS = 3;

	public const STYLE_HANDLE = 'msradar-dashboard-widget';

	/**
	 * Style du widget (écart E4 du plan rc.2) : couleurs en variables CSS, tuiles en grille (la première sur toute la
	 * largeur, les quatre autres deux par deux : aucune tuile ne reste seule sur sa ligne), cartes bordées de la
	 * couleur de leur gravité, pastilles aux couleurs de l'écran Alertes.
	 */
	private const STYLE = '.msradar-widget{--msradar-border:#dcdcde;--msradar-text:#1d2327;--msradar-muted:#50575e;--msradar-accent:var(--wp-admin-theme-color,#2271b1);--msradar-error:#d63638;--msradar-error-bg:#fcf0f1;--msradar-error-text:#8a2424;--msradar-warning:#996800;--msradar-warning-bg:#fcf9e8;--msradar-warning-text:#6d4c00;--msradar-info:#2271b1;--msradar-info-bg:#f0f6fc;--msradar-info-text:#0a4b78}'
		. '.msradar-widget__tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 16px;padding:0;list-style:none}'
		. '.msradar-widget__tile{margin:0;min-width:0}'
		. '.msradar-widget__tile:first-child{grid-column:1/-1}'
		. '.msradar-widget__tile:first-child a{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 8px}'
		. '.msradar-widget__tile a{display:block;height:100%;box-sizing:border-box;padding:10px 12px;border:1px solid var(--msradar-border);border-radius:4px;color:var(--msradar-text);text-decoration:none}'
		. '.msradar-widget__tile a:hover,.msradar-widget__tile a:focus{border-color:var(--msradar-accent)}'
		. '.msradar-widget__tile .dashicons{color:var(--msradar-muted)}'
		. '.msradar-widget__tile--error .dashicons{color:var(--msradar-error)}'
		. '.msradar-widget__tile--warning .dashicons{color:var(--msradar-warning)}'
		. '.msradar-widget__tile--updates .dashicons{color:var(--msradar-info)}'
		. '.msradar-widget__value{display:block;font-size:20px;font-weight:600;line-height:1.3}'
		. '.msradar-widget__label,.msradar-widget__detail{display:block;color:var(--msradar-muted);font-size:12px}'
		. '.msradar-widget__cards{margin:0;padding:0;list-style:none}'
		. '.msradar-widget__card{margin:0 0 8px;padding:8px 12px;border:1px solid var(--msradar-border);border-inline-start-width:4px;border-radius:4px}'
		. '.msradar-widget__card--error{border-inline-start-color:var(--msradar-error)}'
		. '.msradar-widget__card--warning{border-inline-start-color:var(--msradar-warning)}'
		. '.msradar-widget__card--info{border-inline-start-color:var(--msradar-info)}'
		. '.msradar-widget__card p{margin:4px 0}'
		. '.msradar-widget__severity{display:inline-block;margin-inline-end:6px;padding:0 6px;border-radius:2px;font-size:12px}'
		. '.msradar-widget__severity--error{background:var(--msradar-error-bg);color:var(--msradar-error-text)}'
		. '.msradar-widget__severity--warning{background:var(--msradar-warning-bg);color:var(--msradar-warning-text)}'
		. '.msradar-widget__severity--info{background:var(--msradar-info-bg);color:var(--msradar-info-text)}'
		. '.msradar-widget__more{margin:12px 0 0;text-align:end}';

	private AlertsQuery $alerts;
	private InventoryQuery $inventory;

	public function __construct( AlertsQuery $alerts, InventoryQuery $inventory ) {
		$this->alerts    = $alerts;
		$this->inventory = $inventory;
	}

	public function register(): void {
		add_action( 'wp_network_dashboard_setup', [ $this, 'add' ] );
	}

	public function add(): void {
		if ( ! current_user_can( Capabilities::VIEW ) ) {
			return;
		}
		wp_register_style( self::STYLE_HANDLE, false, [], MSRADAR_VERSION );
		wp_add_inline_style( self::STYLE_HANDLE, self::STYLE );
		wp_enqueue_style( self::STYLE_HANDLE );
		wp_add_dashboard_widget( self::ID, __( 'Multisite Radar', 'multisite-radar' ), [ $this, 'render' ] );
	}

	public function render(): void {
		try {
			$summary   = $this->alerts->summary( get_current_network_id() );
			$inventory = $this->inventory->summary();
		} catch ( \Throwable $error ) {
			do_action( 'msradar_error', __METHOD__, $error );
			echo '<p>' . esc_html__( 'Multisite Radar could not read its data. Try again in a moment.', 'multisite-radar' ) . '</p>';
			return;
		}

		$pending = (int) $summary['pending_sites'];
		if ( $pending > 0 ) {
			/* translators: %d: number of sites not analysed yet. */
			$waiting = sprintf( _n( '%d awaiting analysis', '%d awaiting analysis', $pending, 'multisite-radar' ), $pending );
		} else {
			$waiting = __( 'All analysed', 'multisite-radar' );
		}
		/* translators: 1: number of plugins, 2: number of themes. */
		$pair    = __( 'Plugins: %1$d · Themes: %2$d', 'multisite-radar' );
		$plugins = $inventory['plugins'];
		$themes  = $inventory['themes'];
		$tiles   = [
			[
				'key'    => 'sites',
				'icon'   => 'dashicons-admin-multisite',
				'label'  => __( 'Sites analysed', 'multisite-radar' ),
				'value'  => (int) $summary['scanned_sites'],
				'detail' => $waiting,
				'url'    => Menu::url( 'sites' ),
			],
			[
				'key'    => 'error',
				'icon'   => 'dashicons-dismiss',
				'label'  => __( 'Sites with errors', 'multisite-radar' ),
				'value'  => (int) $summary['by_severity']['error'],
				'detail' => '',
				'url'    => Menu::url( 'sites', [ 'alert_level' => 'error' ] ),
			],
			[
				'key'    => 'warning',
				'icon'   => 'dashicons-warning',
				'label'  => __( 'Sites with warnings', 'multisite-radar' ),
				'value'  => (int) $summary['by_severity']['warning'],
				'detail' => '',
				'url'    => Menu::url( 'sites', [ 'alert_level' => 'warning' ] ),
			],
			[
				'key'    => 'updates',
				'icon'   => 'dashicons-update',
				'label'  => __( 'Updates available', 'multisite-radar' ),
				'value'  => (int) $plugins['updates'] + (int) $themes['updates'],
				'detail' => sprintf( $pair, (int) $plugins['updates'], (int) $themes['updates'] ),
				'url'    => Menu::url( 0 === (int) $plugins['updates'] && (int) $themes['updates'] > 0 ? 'themes' : 'plugins', [ 'has_update' => '1' ] ),
			],
			[
				'key'    => 'unused',
				'icon'   => 'dashicons-archive',
				'label'  => __( 'Unused plugins and themes', 'multisite-radar' ),
				'value'  => (int) $plugins['unused'] + (int) $themes['unused'],
				'detail' => sprintf( $pair, (int) $plugins['unused'], (int) $themes['unused'] ),
				'url'    => Menu::url( 0 === (int) $plugins['unused'] && (int) $themes['unused'] > 0 ? 'themes' : 'plugins', [ 'status' => 'unused' ] ),
			],
		];

		echo '<div class="msradar-widget"><ul class="msradar-widget__tiles">';
		foreach ( $tiles as $tile ) {
			printf(
				'<li class="msradar-widget__tile msradar-widget__tile--%1$s"><a href="%2$s"><span class="dashicons %3$s" aria-hidden="true"></span> <span class="msradar-widget__value">%4$s</span> <span class="msradar-widget__label">%5$s</span>',
				esc_attr( $tile['key'] ),
				esc_url( $tile['url'] ),
				esc_attr( $tile['icon'] ),
				esc_html( number_format_i18n( $tile['value'] ) ),
				esc_html( $tile['label'] )
			);
			if ( '' !== $tile['detail'] ) {
				printf( ' <span class="msradar-widget__detail">%s</span>', esc_html( $tile['detail'] ) );
			}
			echo '</a></li>';
		}
		echo '</ul>';

		$this->render_attention( (array) $summary['by_rule'] );

		printf( '<p class="msradar-widget__more"><a href="%1$s">%2$s</a></p></div>', esc_url( Menu::url( 'overview' ) ), esc_html__( 'Open Multisite Radar', 'multisite-radar' ) );
	}

	/**
	 * « À traiter maintenant » : les trois cartes les plus graves du fil d'attention (spec 2.1 § 8).
	 *
	 * @param array[] $by_rule by_rule de AlertsQuery::summary().
	 */
	private function render_attention( array $by_rule ): void {
		echo '<h3>' . esc_html__( 'Needs attention now', 'multisite-radar' ) . '</h3>';
		$cards = AlertsQuery::attention( $by_rule, self::CARDS );
		if ( [] === $cards ) {
			echo '<p>' . esc_html__( 'Nothing needs attention: no site has an alert.', 'multisite-radar' ) . '</p>';
			return;
		}
		$severities = [
			'error'   => __( 'Error', 'multisite-radar' ),
			'warning' => __( 'Warning', 'multisite-radar' ),
			'info'    => __( 'Info', 'multisite-radar' ),
		];
		echo '<ul class="msradar-widget__cards">';
		foreach ( $cards as $card ) {
			$severity = isset( $severities[ $card['severity'] ] ) ? (string) $card['severity'] : 'info';
			$title    = sprintf(
				/* translators: 1: alert rule, 2: number of sites concerned. */
				__( '%1$s · %2$s', 'multisite-radar' ),
				(string) $card['label'],
				number_format_i18n( (int) $card['count'] )
			);
			// Lien souligné : au milieu d'un texte, la couleur seule ne le distingue pas (WCAG 1.4.1).
			printf(
				'<li class="msradar-widget__card msradar-widget__card--%1$s"><span class="msradar-widget__severity msradar-widget__severity--%1$s">%2$s</span> <strong>%3$s</strong><p>%4$s</p><a href="%5$s" style="text-decoration: underline;">%6$s<span class="screen-reader-text"> (%3$s)</span></a>',
				esc_attr( $severity ),
				esc_html( $severities[ $severity ] ),
				esc_html( $title ),
				esc_html( (string) ( $card['description'] ?? '' ) ),
				esc_url( Menu::url( 'alerts', [ 'rule' => (string) $card['rule'] ] ) ),
				esc_html__( 'See the sites', 'multisite-radar' )
			);
			if ( 'updates_pending' === $card['rule'] ) {
				// Spec 2.1 § 6 : la carte des mises à jour propose aussi l'écran Extensions filtré.
				printf(
					' <a href="%1$s" style="text-decoration: underline;">%2$s</a>',
					esc_url( Menu::url( 'plugins', [ 'has_update' => '1' ] ) ),
					esc_html__( 'Open Plugins', 'multisite-radar' )
				);
			}
			echo '</li>';
		}
		echo '</ul>';
	}
}
