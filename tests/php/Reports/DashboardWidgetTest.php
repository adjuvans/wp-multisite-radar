<?php
namespace MultisiteRadar\Tests\Reports;

use MultisiteRadar\Alerts\Alert;
use MultisiteRadar\Alerts\AlertEvaluator;
use MultisiteRadar\Alerts\AlertFormatter;
use MultisiteRadar\Alerts\RuleInterface;
use MultisiteRadar\Alerts\RuleRegistry;
use MultisiteRadar\Query\AlertsQuery;
use MultisiteRadar\Reports\DashboardWidget;
use MultisiteRadar\Storage\SiteRecord;
use MultisiteRadar\Tests\TestCase;

final class DashboardWidgetTest extends TestCase {

	public function set_up(): void {
		parent::set_up();
		require_once ABSPATH . 'wp-admin/includes/dashboard.php';
		set_current_screen( 'dashboard-network' );
		$this->make_record(
			5201,
			[
				'name'         => 'R&amp;D <script>alert(1)</script>',
				'scanned_at'   => '2026-09-01 00:00:00',
				'alert_level'  => 3,
				'alerts_count' => 1,
				'alert_rules'  => ',no_users,',
			]
		);
	}

	public function tear_down(): void {
		$GLOBALS['wp_meta_boxes'] = [];
		set_current_screen( 'front' );
		wp_dequeue_style( DashboardWidget::STYLE_HANDLE );
		wp_deregister_style( DashboardWidget::STYLE_HANDLE );
		parent::tear_down();
	}

	private function render(): string {
		ob_start();
		$this->plugin()->dashboard_widget()->render();
		return (string) ob_get_clean();
	}

	public function test_the_widget_is_offered_to_users_with_the_view_capability_only(): void {
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'administrator' ] ) );
		$this->plugin()->dashboard_widget()->add();
		$this->assertFalse( isset( $GLOBALS['wp_meta_boxes']['dashboard-network']['normal']['core'][ DashboardWidget::ID ] ) );

		$user = self::factory()->user->create();
		grant_super_admin( $user );
		wp_set_current_user( $user );
		$this->plugin()->dashboard_widget()->add();
		$this->assertTrue( isset( $GLOBALS['wp_meta_boxes']['dashboard-network']['normal']['core'][ DashboardWidget::ID ] ) );
	}

	public function test_five_tiles_with_an_icon_lead_to_the_filtered_screens(): void {
		$html = $this->render();

		$this->assertStringContainsString( '<div class="msradar-widget">', $html );
		$this->assertSame( 5, substr_count( $html, 'class="msradar-widget__tile ' ) );
		$this->assertSame( 5, preg_match_all( '/<span class="dashicons dashicons-[a-z0-9-]+" aria-hidden="true"><\/span>/', $html ) );
		foreach ( [ 'Sites analysed', 'Sites with errors', 'Sites with warnings', 'Updates available', 'Unused plugins and themes' ] as $label ) {
			$this->assertStringContainsString( $label, $html );
		}
		foreach ( [ 'alert_level=error', 'alert_level=warning', 'status=unused', 'has_update=1', 'page=multisite-radar-sites' ] as $fragment ) {
			$this->assertStringContainsString( $fragment, $html );
		}
		$this->assertStringContainsString( 'page=multisite-radar', $html );
	}

	public function test_needs_attention_shows_the_most_severe_rules_as_cards(): void {
		$rule = $this->plugin()->rules()->get( 'no_users' );

		$html = $this->render();

		$this->assertStringContainsString( 'Needs attention now', $html );
		$this->assertMatchesRegularExpression( '/<strong>' . preg_quote( esc_html( $rule->label() ), '/' ) . ' · \d+<\/strong>/', $html );
		$this->assertStringContainsString( esc_html( $rule->description() ), $html );
		$this->assertMatchesRegularExpression( '/<span class="msradar-widget__severity msradar-widget__severity--error">[^<]+<\/span>/', $html );
		$this->assertLessThanOrEqual( 3, substr_count( $html, 'class="msradar-widget__card ' ) );
	}

	public function test_the_label_and_the_sentence_of_a_rule_are_escaped(): void {
		$add = static function ( array $rules ): array {
			$rules[] = new class() implements RuleInterface {
				public function id(): string {
					return 'markup';
				}
				public function label(): string {
					return 'Rule <b>x</b>';
				}
				public function description(): string {
					return 'Sentence <i>y</i>';
				}
				public function default_severity(): string {
					return 'error';
				}
				public function params_schema(): array {
					return [ 'type' => 'object' ];
				}
				public function default_params(): array {
					return [];
				}
				public function evaluate( SiteRecord $site, array $params, int $now ): ?Alert {
					return null;
				}
				public function message( array $args ): string {
					return '';
				}
			};
			return $rules;
		};
		$this->make_record( 5202, [ 'scanned_at' => '2026-09-01 00:00:00', 'alert_level' => 3, 'alerts_count' => 1, 'alert_rules' => ',markup,' ] );
		add_filter( 'msradar_alert_rules', $add );
		try {
			$rules  = RuleRegistry::create_default();
			$widget = new DashboardWidget(
				new AlertsQuery( $this->plugin()->sites(), $rules, new AlertEvaluator( $rules, $this->plugin()->settings() ), new AlertFormatter( $rules ) ),
				$this->plugin()->inventory_query()
			);
			ob_start();
			$widget->render();
			$html = (string) ob_get_clean();
		} finally {
			remove_filter( 'msradar_alert_rules', $add );
		}

		$this->assertStringContainsString( 'Rule &lt;b&gt;x&lt;/b&gt;', $html );
		$this->assertStringContainsString( 'Sentence &lt;i&gt;y&lt;/i&gt;', $html );
		$this->assertStringNotContainsString( '<b>', $html );
		$this->assertStringNotContainsString( '<i>', $html );
	}

	public function test_the_links_inside_a_card_are_underlined_and_lead_to_the_alerts_of_the_rule(): void {
		$html = $this->render();

		$this->assertMatchesRegularExpression( '/<a href="[^"]*page=multisite-radar-alerts[^"]*rule=no_users[^"]*" style="text-decoration: underline;">/', $html );
	}

	public function test_only_the_pending_updates_card_links_to_the_filtered_plugins(): void {
		$this->make_record( 5203, [ 'scanned_at' => '2026-09-01 00:00:00', 'alert_level' => 2, 'alerts_count' => 1, 'alert_rules' => ',updates_pending,' ] );

		$html  = $this->render();
		$cards = array_values( array_filter( explode( '<li class="msradar-widget__card ', $html ), static fn ( string $part ): bool => false !== strpos( $part, 'rule=' ) ) );

		$this->assertCount( 2, $cards );
		$with = array_filter( $cards, static fn ( string $card ): bool => false !== strpos( $card, 'rule=updates_pending' ) );
		$this->assertCount( 1, $with );
		$this->assertMatchesRegularExpression( '/<a href="[^"]*page=multisite-radar-plugins[^"]*has_update=1[^"]*" style="text-decoration: underline;">Open Plugins<\/a>/', (string) reset( $with ) );
		$this->assertSame( 1, substr_count( $html, 'Open Plugins' ) );
	}

	public function test_without_alert_the_widget_says_so_in_one_sentence(): void {
		$this->plugin()->sites()->delete( 5201 );

		$html = $this->render();

		$this->assertStringContainsString( 'Nothing needs attention: no site has an alert.', $html );
		$this->assertSame( 0, substr_count( $html, 'class="msradar-widget__card ' ) );
	}

	public function test_its_style_is_loaded_with_the_widget_only(): void {
		$user = self::factory()->user->create();
		grant_super_admin( $user );
		wp_set_current_user( $user );

		$this->plugin()->dashboard_widget()->add();

		$this->assertTrue( wp_style_is( DashboardWidget::STYLE_HANDLE, 'enqueued' ) );
		$this->assertStringContainsString( '.msradar-widget__tiles', implode( '', (array) wp_styles()->get_data( DashboardWidget::STYLE_HANDLE, 'after' ) ) );
		$this->assertStringContainsString( '--msradar-error', implode( '', (array) wp_styles()->get_data( DashboardWidget::STYLE_HANDLE, 'after' ) ) );
	}

	public function test_a_failed_read_shows_a_message_instead_of_breaking_the_dashboard(): void {
		global $wpdb;
		$break    = static function ( string $query ): string {
			return false !== strpos( $query, 'AS with_alerts' ) ? 'SELECT * FROM msradar_missing_table' : $query;
		};
		$suppress = $wpdb->suppress_errors( true );
		add_filter( 'query', $break );
		try {
			$html = $this->render();
		} finally {
			remove_filter( 'query', $break );
			$wpdb->suppress_errors( $suppress );
		}

		$this->assertStringContainsString( 'could not read its data', $html );
	}

	public function test_an_exception_thrown_by_a_third_party_filter_shows_the_message(): void {
		$reported = [];
		$report   = static function ( string $context ) use ( &$reported ): void {
			$reported[] = $context;
		};
		$boom     = static function () {
			throw new \Exception( 'boom' );
		};
		add_action( 'msradar_error', $report );
		add_filter( 'site_transient_update_plugins', $boom );
		try {
			$html = $this->render();
		} finally {
			remove_filter( 'site_transient_update_plugins', $boom );
			remove_action( 'msradar_error', $report );
		}

		$this->assertStringContainsString( 'could not read its data', $html );
		$this->assertSame( [ DashboardWidget::class . '::render' ], $reported );
	}

	public function test_it_is_hooked_on_the_network_dashboard(): void {
		$this->assertSame( 10, has_action( 'wp_network_dashboard_setup', [ $this->plugin()->dashboard_widget(), 'add' ] ) );
	}
}
