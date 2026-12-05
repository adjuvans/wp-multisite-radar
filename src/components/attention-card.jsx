import { Button } from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';
import { __, sprintf } from '@wordpress/i18n';
import { pageUrl } from '../admin/config';
import { formatNumber } from '../utils/format';
import { SEVERITY_RANK, SeverityBadge } from './badges';

/**
 * Règle des mises à jour en attente (Alerts\Rules\UpdatesPendingRule) : sa carte ouvre aussi Extensions.
 */
const UPDATES_RULE = 'updates_pending';

function byId( a, b ) {
	if ( a.rule === b.rule ) {
		return 0;
	}
	return a.rule < b.rule ? -1 : 1;
}

/**
 * Règles du fil d'attention (spec 2.1 § 6) : activées, avec au moins un site, de la plus grave à la moins grave, puis
 * du plus grand nombre de sites au plus petit, puis par identifiant. Même ordre que AlertsQuery::attention() (PHP).
 *
 * @param {Array}  rules by_rule de GET /alerts/summary.
 * @param {number} limit Nombre de règles au plus.
 * @return {Array} Nouveau tableau.
 */
export function attentionRules( rules = [], limit = Infinity ) {
	return rules
		.filter( ( rule ) => rule.enabled !== false && rule.count > 0 )
		.sort(
			( a, b ) =>
				( SEVERITY_RANK[ b.severity ] || 0 ) -
					( SEVERITY_RANK[ a.severity ] || 0 ) ||
				b.count - a.count ||
				byId( a, b )
		)
		.slice( 0, limit );
}

/**
 * Action supplémentaire d'une carte (écran Alertes et Vue d'ensemble) : la carte des mises à jour en attente ouvre
 * aussi Extensions, filtré sur celles qui ont une mise à jour.
 *
 * @param {Object} rule Entrée de by_rule.
 * @return {?Element} Le lien, ou undefined.
 */
export function attentionExtra( rule ) {
	const href = pageUrl( 'plugins', { has_update: '1' } );
	if ( rule.rule !== UPDATES_RULE || ! href ) {
		return undefined;
	}
	return <a href={ href }>{ __( 'Open Plugins', 'multisite-radar' ) }</a>;
}

/**
 * Carte du fil d'attention (spec 2.1 § 3) : bord de la couleur de la gravité, gravité écrite, « <règle> · <nombre> »,
 * la phrase de la règle (écart E1 du plan 2.1) et l'action « See the sites ».
 *
 * @param {Object}                  props
 * @param {Object}                  props.rule         Entrée de by_rule.
 * @param {boolean}                 props.selected     La règle filtre le tableau.
 * @param {(function(): void)|null} props.onSelect     Bascule le filtre (écran Alertes) ; sans elle, l'action est un lien.
 * @param {string}                  props.href         Adresse de l'action quand elle est un lien.
 * @param {?Element}                props.extra        Action supplémentaire.
 * @param {number}                  props.headingLevel Niveau du titre : 2 sur l'écran Alertes (aucun titre au-dessus),
 *                                                     3 sous un encadré titré (Vue d'ensemble).
 */
export default function AttentionCard( {
	rule,
	selected = false,
	onSelect = null,
	href = '',
	extra = null,
	headingLevel = 3,
} ) {
	const Heading = headingLevel === 2 ? 'h2' : 'h3';
	const titleId = useInstanceId( AttentionCard, 'msradar-attention-title' );
	const action = __( 'See the sites', 'multisite-radar' );
	return (
		<div
			className={ `msradar-attention msradar-attention--${ rule.severity }${
				selected ? ' is-selected' : ''
			}` }
		>
			<SeverityBadge level={ rule.severity } />
			<Heading id={ titleId } className="msradar-attention__title">
				{ sprintf(
					/* translators: 1: alert rule, 2: number of sites concerned. */
					__( '%1$s · %2$s', 'multisite-radar' ),
					rule.label,
					formatNumber( rule.count )
				) }
			</Heading>
			{ rule.description && (
				<p className="msradar-attention__text">{ rule.description }</p>
			) }
			<div className="msradar-attention__actions">
				{ onSelect ? (
					<Button
						variant="secondary"
						size="compact"
						aria-pressed={ selected }
						aria-describedby={ titleId }
						onClick={ onSelect }
					>
						{ action }
					</Button>
				) : (
					<a href={ href } aria-describedby={ titleId }>
						{ action }
					</a>
				) }
				{ extra }
			</div>
		</div>
	);
}
