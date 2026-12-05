=== Multisite Radar ===
Contributors: adjuvans, cyrilledegourcy
Tags: multisite, network, audit, inventory, health
Requires at least: 6.9
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 2.1.0
License: GPLv3 or later
License URI: https://www.gnu.org/licenses/gpl-3.0.html

Network-wide audit for WordPress Multisite: sites, content types, users, plugins, themes and health alerts.

== Description ==

Multisite Radar is for the administrators of WordPress Multisite networks. It shows the whole network at a glance: every site, plugin, theme and user account, and the sites that need attention.

It only reads: it never changes a site. The analysis runs in the background, in small batches, so the screens open at once and the network does not slow down, even with thousands of sites. The server sends nothing to external services, apart from the update check of the packages distributed by ADJUVANS. The browser of the administrator loads the images of the screens: plugin icons and banners, from WordPress.org for the plugins hosted there, and Gravatar avatars, which can be turned off in Settings > Discussion of the main site (see Privacy).

Everything lives in Network Admin > Multisite Radar.

= Overview =

The first screen is a cockpit:

* Five tiles: sites analysed, sites with errors, sites with warnings (with a 30-day curve), available updates and unused plugins and themes. Each tile opens the matching list.
* **Needs attention now**: the three most severe alert rules, with the number of sites for each.
* **Network map**: one square per site, with the colour and the shape of its highest alert. A click opens the site.
* **Network health**: sites by highest alert, and the share of sites without any alert.
* **Most used plugins** and **Recent changes**.
* The state of the analysis, with a button to analyse all sites.

= Sites =

* One table for every site: theme, users, published content, media, disk and database size, last activity and alerts.
* Search, filters, sorting, and CSV or JSON export of the current view.
* A detail panel for each site: key figures, alerts, theme, storage, content types and taxonomies with the plugin or theme that registers them, users by role, plugins, and history. A button analyses the site again.
* Content types are read in the context of each site: a post type registered by a plugin active on one site only appears on that site.

= Plugins and Themes =

* Which sites use each plugin and each theme, with a bar for the number of sites.
* Network-activated plugins, network-enabled themes, parent and child themes.
* Unused plugins and themes, and available updates with their target version.
* A detail panel with the share of the network and the sites that use it.

= Users =

* The accounts of the whole network, with their roles on each site and their published content.
* Filters for super admins and for accounts attached to no site.
* The e-mail address of each account, for the administrators who can manage network users.
* A detail panel with the sites of the account.

= Alerts =

The Alerts screen opens on one card per rule, from the most severe. A click on a card filters the table of alerts below; a second click removes the filter.

Eleven rules are built in:

* Site without users
* Site without administrator
* Inactive site
* Many media files
* Missing active theme
* Pending updates
* Address in http on an https network
* Upload quota almost reached
* Heavy autoloaded options
* Hidden from search engines
* Overdue scheduled tasks

In the settings, each rule can be switched off, given another severity and tuned (for example, the number of months without activity). Developers can add their own rules with the `msradar_alert_rules` filter.

= Images =

Each site, plugin, theme and account is shown with its picture: the site icon, the plugin icon, the theme screenshot or the avatar. Without a picture, coloured initials take its place.

= History and reports =

* A journal of changes: sites created or deleted, plugins activated or deactivated, themes switched, alerts raised or resolved.
* Daily figures for each site, with trend charts for the network and for each site.
* An optional weekly summary by e-mail.
* A widget on the network dashboard: the five tiles and the three most severe alert rules.

= Command line and AI assistants =

* WP-CLI: `wp multisite-radar` analyses the network, lists sites, alerts, plugins and themes, exports them as CSV or JSON, and reads or changes the settings.
* Abilities API: six read-only abilities describe the network, its sites, the use of each plugin and theme, its alerts and its recent changes.
* A setting, off by default, offers these abilities to AI assistants through the MCP Adapter plugin.

= Network sites menu =

An optional module adds a "Network sites" block, a shortcode and navigation menu items that list the public sites of the network. It replaces the menu of Network Plugin Utilities 1.x.

= Privacy =

* Multisite Radar collects nothing from visitors.
* The package published on WordPress.org makes no external request.
* The packages distributed by ADJUVANS ask repo.adjuvans.fr for new versions twice a day, and when a network administrator asks for it. The request carries only the usual WordPress user agent (WordPress version and network address).
* To build its inventory, the plugin keeps in the network database a copy of data that WordPress already holds, such as the user IDs and logins of administrators and editors, the number of published posts of each author on each site, and a history of the changes of the network for the retention period set in its settings.
* The Users screen shows the e-mail address of each account to the network administrators who can manage users. It reads it from WordPress and never copies it.
* The screens show the icons and banners of plugins, from the addresses WordPress received with its update checks (WordPress.org for the plugins hosted there), and the avatars of user accounts, served by Gravatar unless the network uses another avatar service. The browser of the administrator loads them, as on the Plugins, Updates and Users screens of WordPress. The server makes no request for them.
* A text for your privacy policy is suggested in the privacy policy guide.
* Deleting the plugin deletes all its data.

= Source code =

* Product page: https://adjuvans.fr/produits/multisite-radar/
* Source code, with the uncompiled JavaScript and the build tools: https://github.com/adjuvans/wp-multisite-radar

== Installation ==

Multisite Radar requires a multisite network, WordPress 6.9 or later and PHP 7.4 or later.

1. In the network admin, go to Plugins > Add Plugin, search for "Multisite Radar" and install it. You can also upload the ZIP distributed by ADJUVANS (Plugins > Add Plugin > Upload Plugin), or the `multisite-radar` folder to `/wp-content/plugins/`.
2. Network-activate it in Network Admin > Plugins.
3. Open Network Admin > Multisite Radar. The first analysis of the network starts from the Overview screen. On a large network, it continues in the background with WP-Cron; `wp multisite-radar scan --all` runs it in one go.

= Coming from Network Plugin Utilities 1.x =

Remove the Network Plugin Utilities must-use plugin (its folder and its loader file in `wp-content/mu-plugins`), then network-activate Multisite Radar. The 1.x settings and the "network site" menu items are converted, and the `[network_sites_menu]` shortcode and the `rdc_network_sites_menu()` function keep working. While the must-use plugin is still loaded, a notice asks you to remove it.

== Frequently Asked Questions ==

= Does it work on a single site? =

No. Multisite Radar audits multisite networks. On a single site, it only shows a notice.

= Who can see the Multisite Radar screens? =

Super admins. Viewing requires the `msradar_view` capability (`manage_network` by default). Changing the settings or starting an analysis requires `msradar_manage` (`manage_network_options` by default). The `msradar_capability_map` filter maps them to other capabilities. E-mail addresses are shown only to administrators with the `manage_network_users` capability.

= Will it slow down my network? =

No. The screens read figures stored in the plugin's own tables. The analysis runs in the background, in small batches with a time limit, and only for the sites that changed. A full analysis runs every 7 days by default.

= Can it change my sites? =

No. Multisite Radar only reads.

= Why is a site marked "Not verified"? =

Content types and taxonomies are read in each site's own context, with its plugins and theme loaded: a scheduled task of the site does it after its next visit. A site that nobody visits stays "Not verified" until then; `wp multisite-radar scan --all --probe` reads every site at once.

= Why do some items show coloured initials instead of an image? =

Multisite Radar shows an image only when WordPress already has one:

* a site without a site icon, or whose icon was added after its last analysis;
* a plugin that WordPress has no icon for, such as a plugin that is not hosted on WordPress.org;
* a theme without a screenshot;
* an account, when avatars are turned off in Settings > Discussion of the main site;
* any image that fails to load.

The colour of the initials is the same for a given name on every screen.

= Does the plugin load images from other servers? =

The server makes no request for images. Your browser loads them: plugin icons and banners from the addresses WordPress received with its update checks (WordPress.org for the plugins hosted there), avatars from Gravatar unless the network uses another avatar service, and site icons and theme screenshots from your own network. To hide avatars, turn them off in Settings > Discussion of the main site.

= Does it send data anywhere? =

The package published on WordPress.org makes no external request. The packages distributed by ADJUVANS ask repo.adjuvans.fr for new versions twice a day, and when a network administrator asks for it; the request carries only the usual WordPress user agent. If you enable the weekly summary, it is sent with `wp_mail()` to the addresses you choose.

= How are the ADJUVANS packages updated? =

Like any plugin: WordPress shows the new version in Network Admin > Updates and updates it in one click, or automatically if you enable auto-updates. To check right away, use "Check for updates now" in Multisite Radar > Settings, or "Check for updates" under the plugin in Network Admin > Plugins.

= How do I add my own alert rule? =

Use the `msradar_alert_rules` filter to add an instance of a class that implements `MultisiteRadar\Alerts\RuleInterface`. Your rule then appears in the settings, where it can be switched off or given another severity, like the built-in rules.

= What does uninstalling remove? =

Deleting the plugin in Network Admin > Plugins removes its tables, its network options, the display preferences of each user, the data it stored on each site and its scheduled tasks.

== Screenshots ==

1. Overview: key figures, what needs attention now, a map of the whole network, network health, the most used plugins and the recent changes.
2. Sites: every site of the network with its icon or initials, theme, users, content, activity and alerts, with filters and CSV or JSON export.
3. Detail panel of a site: key figures, then its content types with the plugin or theme that registers them.
4. Alerts: one card per rule with the number of sites; a click filters the table of alerts below.
5. Plugins: the sites that use each plugin, network-activated plugins and unused plugins.
6. Reports: trends of the network, journal of changes and weekly e-mail summary.
7. Settings: switch an alert rule off, change its severity or its threshold.

== Changelog ==

= 2.1.0 =
* Every site, plugin, theme and account is shown with its icon, screenshot or avatar, or with coloured initials. Your browser loads the images, as on the WordPress screens; the server makes no request for them. Site icons appear at the next analysis of each site, or at once with "Analyse all sites".
* Plugins and themes: a bar shows how many sites use each one, and the badges say on how many sites and to which version.
* The overview becomes a cockpit: five tiles, what needs attention now, a map of the whole network, network health, the most used plugins and the recent changes. The first tile counts the sites analysed. The "Alerts, last 30 days" chart leaves the overview: the trends stay on the Reports screen.
* The Alerts screen opens on one card per rule; a click filters the table, a second click removes the filter.
* The panels of sites, plugins, themes and accounts have an illustrated header, three key figures and sections. The panel of a site has an "Analyse again" button.
* The network dashboard widget shows five tiles with icons, and the three most severe alert rules as cards in place of the list of main alerts.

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

= 2.1.0 =
A visual overhaul: cockpit overview with a network map, one card per alert rule, images or initials everywhere. The server makes no new request; your browser loads plugin icons and avatars (Gravatar). Site icons appear at the next analysis.

= 2.0.0 =
Complete rewrite of Network Plugin Utilities 1.x. Remove the 1.x must-use plugin, then network-activate Multisite Radar: its settings and menu items are converted.
