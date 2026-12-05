=== Multisite Radar ===
Contributors: adjuvans, cyrilledegourcy
Tags: multisite, network, audit, inventory, admin
Requires at least: 6.9
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 2.1.0
License: GPLv3 or later
License URI: https://www.gnu.org/licenses/gpl-3.0.html

Network-wide audit for WordPress Multisite: sites, content types, users, plugins, themes and health alerts.

== Description ==

Multisite Radar gives network administrators a single, always up-to-date view of every site of a WordPress Multisite network: content types and the plugin or theme that registers them, users, plugins, themes, activity and health alerts.

It is a read-only audit tool: it never changes a site. Data is collected in the background with lightweight SQL queries, so the network admin screens open instantly, even on networks with thousands of sites. Nothing is sent to external services, apart from the update check of the packages distributed by ADJUVANS (see Privacy).

= Sites =

* One table for every site of the network: theme, users, published content, media, last activity, disk and database size, alerts. Search, filters, sorting, and CSV or JSON export of the current view.
* A side panel for each site: content types with their origin, users by role, plugins and theme, alerts and history.
* Content types and taxonomies are read in the context of each site: a post type registered by a plugin that is active on one site only appears on that site, with its label and its plugin.

= Inventory =

* Plugins and themes: which sites use each one, network-activated plugins, unused plugins and themes, available updates.
* Users: accounts and their roles on each site, super admins, accounts attached to no site.

= Health alerts =

Eleven rules flag sites without users or administrators, inactive sites, large media libraries, missing themes, pending updates, http addresses on an https network, nearly full upload quotas, heavy autoloaded options, sites hidden from search engines and overdue scheduled tasks. Each rule can be switched off, given another severity and tuned in the settings. Other plugins can add their own rules.

= History and reports =

* A journal of changes: sites created or deleted, plugins activated or deactivated, themes switched, alerts raised or resolved.
* Daily figures of each site, with trend charts for the network and for each site.
* An optional weekly e-mail summary, and a widget on the network dashboard.

= Command line and AI assistants =

* `wp multisite-radar` scans the network, lists sites, alerts, plugins and themes, exports them as CSV or JSON, and reads or changes the settings.
* Six read-only abilities of the WordPress Abilities API describe the network, its sites, the use of each plugin and theme, its alerts and its recent changes. A setting, off by default, offers them to AI assistants through the MCP Adapter plugin.

= Network sites menu =

An optional "Network sites" block, shortcode and navigation menu items list the public sites of the network. They replace the menu of Network Plugin Utilities 1.x.

= Privacy =

Multisite Radar collects nothing from visitors. The packages distributed by ADJUVANS ask repo.adjuvans.fr for new versions twice a day; the request carries only the usual WordPress user agent (WordPress version and network address). The package published on WordPress.org makes no external request. To build its inventory, it keeps in the network database a copy of data that WordPress already holds, such as the user IDs and logins of administrators and editors, the number of published posts of each author on each site, and a history of the changes of the network for the retention period set in its settings. The Users screen shows the e-mail address of each account to the network administrators who can manage users, without copying it. The screens of the plugin show the icons and banners of plugins, served by WordPress.org, and the avatars of user accounts, served by Gravatar: the browser of the administrator loads them, as on the Plugins, Updates and Users screens of WordPress, and the server makes no request for them. A text for your privacy policy is suggested in the privacy policy guide. Deleting the plugin deletes all its data.

= Source code =

Multisite Radar is developed on GitHub, with its uncompiled JavaScript and its build tools: https://github.com/adjuvans/wp-multisite-radar

== Installation ==

1. In the network admin, go to Plugins > Add Plugin, search for "Multisite Radar" and install it. You can also upload the ZIP distributed by ADJUVANS (Plugins > Add Plugin > Upload Plugin), or the `multisite-radar` folder to `/wp-content/plugins/`.
2. Network-activate it in Network Admin > Plugins. Multisite Radar requires a multisite network.
3. Open Network Admin > Multisite Radar. The first analysis of the network starts from the Overview screen. On a large network, it continues in the background with WP-Cron; `wp multisite-radar scan --all` runs it in one go.

= Coming from Network Plugin Utilities 1.x =

Remove the Network Plugin Utilities must-use plugin (its folder and its loader file in `wp-content/mu-plugins`), then network-activate Multisite Radar. The 1.x settings and the "network site" menu items are converted, and the `[network_sites_menu]` shortcode and the `rdc_network_sites_menu()` function keep working. While the must-use plugin is still loaded, a notice asks you to remove it.

== Frequently Asked Questions ==

= Does it work on a single site? =

No. Multisite Radar audits multisite networks; on a single site, it only shows a notice.

= Who can see the Multisite Radar screens? =

Super admins. Viewing requires the `msradar_view` capability (`manage_network` by default); changing the settings or starting an analysis requires `msradar_manage` (`manage_network_options` by default). The `msradar_capability_map` filter maps them to other capabilities.

= Will it slow down my network? =

No. The screens read figures stored in the plugin's own tables. The analysis runs in the background, in small batches with a time limit, and only for the sites that changed.

= Why is a site marked "Not verified"? =

Content types and taxonomies are read in each site's own context, with its plugins and theme loaded: a scheduled task of the site does it after its next visit. A site that nobody visits stays "Not verified" until then; `wp multisite-radar scan --all --probe` reads every site at once.

= Does it send data anywhere? =

The package published on WordPress.org makes no external request. The packages distributed by ADJUVANS ask repo.adjuvans.fr for new versions, twice a day; the request carries only the usual WordPress user agent. If you enable the weekly summary, it is sent with `wp_mail()` to the addresses you choose.

= How are the ADJUVANS packages updated? =

Like any plugin: WordPress shows the new version in Network Admin > Updates and updates it in one click, or automatically if you enable auto-updates. To check right away, use "Check for updates now" in Multisite Radar > Settings, or "Check for updates" under the plugin in Network Admin > Plugins.

= Can it change my sites? =

No. Multisite Radar only reads.

= How do I add my own alert rule? =

Use the `msradar_alert_rules` filter to add an instance of a class that implements `MultisiteRadar\Alerts\RuleInterface`. Your rule then appears in the settings, where it can be switched off or given another severity, like the built-in rules.

= What does uninstalling remove? =

Deleting the plugin in Network Admin > Plugins removes its tables, its network options, the display preferences of each user, the data it stored on each site and its scheduled tasks.

== Screenshots ==

1. Overview: key figures, what needs attention now, a map of the whole network, network health, most used plugins and recent changes.
2. Sites: every site of the network with its theme, users, content, activity and alerts, with filters and CSV or JSON export.
3. Side panel of a site: content types with the plugin or theme that registers them.
4. Alerts: one card per rule with sites, which filters the table of sites below.
5. Plugins: the sites that use each plugin, network-activated plugins and unused plugins.
6. Reports: trends of the network and journal of changes.
7. Settings: switch an alert rule off, change its severity or its threshold.

== Changelog ==

= 2.1.0 =
* Every site, plugin, theme and account is shown with its icon, screenshot or avatar, or with coloured initials. Your browser loads the images, as on the WordPress screens; the server makes no request for them.
* Plugins and themes: a bar shows how many sites use each one, and the badges say on how many sites and to which version.
* The overview becomes a cockpit: five tiles, what needs attention now, a map of the whole network, network health, the most used plugins and the recent changes.
* The Alerts screen opens on one card per rule; a click filters the table, a second click removes the filter.
* The panels of sites, plugins, themes and accounts have an illustrated header, three key figures and sections.
* The network dashboard widget shows five tiles with icons and the three most severe alert rules.

= 2.0.0 =
First public release, and a complete rewrite of Network Plugin Utilities 1.x.

* Network screens: an overview, Sites with a detail panel for each site, Plugins, Themes, Users, Alerts, Reports and Settings. A click on a row opens its detail; views, filters and columns are kept for each administrator.
* Background analysis of every site, in batches and by WP-Cron: content types and the plugin or theme that registers them, users and roles, published content per author, plugins, themes, disk, database and autoload sizes, overdue scheduled tasks.
* Eleven health alert rules; each one can be switched off, given another severity and tuned.
* History: journal of changes, daily figures, trend charts, a weekly e-mail summary and a network dashboard widget.
* CSV and JSON exports, WP-CLI commands and read-only abilities for the WordPress Abilities API, optionally offered to AI assistants through MCP.
* Optional network sites menu: block, shortcode and navigation menu items, with the 1.x aliases kept for migrated sites.
* Available in English and French.

== Upgrade Notice ==

= 2.0.0 =
Complete rewrite of Network Plugin Utilities 1.x. Remove the 1.x must-use plugin, then network-activate Multisite Radar: its settings and menu items are converted.
