<?php
namespace MultisiteRadar\Query;

use MultisiteRadar\Storage\SiteRecord;
use MultisiteRadar\Storage\SitesRepository;

defined( 'ABSPATH' ) || exit;

/**
 * Carte du réseau de la Vue d'ensemble (spec 2.1 § 5.2) : une case par site, 2 000 au plus, avec le nombre total de
 * sites. La réponse reste 10 minutes en cache objet ; la clé change à chaque écriture dans la table des sites
 * (génération SitesRepository::CACHE_GROUP) et avec la langue du lecteur (nom de repli « Site #N »).
 */
final class OverviewQuery {

	public const MAP_LIMIT   = 2000;
	public const CACHE_GROUP = 'msradar';
	public const CACHE_TTL   = 600;

	private SitesRepository $sites;

	public function __construct( SitesRepository $sites ) {
		$this->sites = $sites;
	}

	/**
	 * @param int $limit Cases au plus (MAP_LIMIT par défaut, au moins 1).
	 * @return array{sites: array<int, array{0: int, 1: string, 2: int}>, total: int} Chaque case : identifiant, nom en
	 *         texte brut, gravité la plus haute de 0 (aucune alerte, ou site pas encore analysé) à 3 (erreur).
	 * @throws \RuntimeException Si la lecture échoue.
	 */
	public function map( int $limit = self::MAP_LIMIT ): array {
		$network_id = get_current_network_id();
		$limit      = max( 1, min( self::MAP_LIMIT, $limit ) );
		$key        = 'overview_map:' . $network_id . ':' . $limit . ':' . determine_locale() . ':' . wp_cache_get_last_changed( SitesRepository::CACHE_GROUP );
		$cached     = wp_cache_get( $key, self::CACHE_GROUP );
		if ( is_array( $cached ) ) {
			return $cached;
		}

		$sites = [];
		foreach ( $this->sites->map_rows( $network_id, $limit ) as $row ) {
			$record          = new SiteRecord();
			$record->site_id = $row['site_id'];
			$record->name    = $row['name'];
			$sites[]         = [ $row['site_id'], SitesQuery::identity( $record )['name'], max( 0, min( 3, $row['alert_level'] ) ) ];
		}
		$map = [
			'sites' => $sites,
			'total' => $this->sites->count_all( $network_id ),
		];
		wp_cache_set( $key, $map, self::CACHE_GROUP, self::CACHE_TTL );
		return $map;
	}
}
