import { useState } from '@wordpress/element';

/**
 * En-tête d'un panneau de détail (spec 2.1 § 3) : bannière facultative, vignette, nom, sous-titre (adresse, fichier,
 * e-mail), pastilles d'état et boutons d'action. Le titre porte l'identifiant qui nomme le dialogue et reçoit le
 * focus (SidePanel). Une bannière qui ne se charge pas disparaît ; la vignette de repli (initiales) prend alors sa
 * place, comme quand il n'y a pas de bannière.
 *
 * @param {Object}   props
 * @param {string}   props.title         Nom.
 * @param {?Object}  props.titleRef      Référence posée sur le titre.
 * @param {?string}  props.banner        Adresse de la bannière.
 * @param {?Element} props.thumb         Vignette.
 * @param {?Element} props.fallbackThumb Vignette (initiales) quand il n'y a ni vignette, ni bannière chargée.
 * @param {?string}  props.subtitle      Sous-titre.
 * @param {?Element} props.badges        Pastilles.
 * @param {?Element} props.actions       Boutons.
 */
export default function PanelHeader( {
	title,
	titleRef = null,
	banner = null,
	thumb = null,
	fallbackThumb = null,
	subtitle = null,
	badges = null,
	actions = null,
} ) {
	const [ failed, setFailed ] = useState( null );
	const showBanner = !! banner && failed !== banner;
	const shownThumb = thumb || ( showBanner ? null : fallbackThumb );
	return (
		<div
			className={
				showBanner
					? 'msradar-panel-header has-banner'
					: 'msradar-panel-header'
			}
		>
			{ showBanner && (
				<img
					className="msradar-panel-header__banner"
					src={ banner }
					alt=""
					decoding="async"
					onError={ () => setFailed( banner ) }
				/>
			) }
			<div className="msradar-panel-header__identity">
				{ shownThumb }
				<div className="msradar-panel-header__text">
					<h2
						id="msradar-panel-title"
						className="msradar-panel__title"
						tabIndex={ -1 }
						ref={ titleRef }
					>
						{ title }
					</h2>
					{ subtitle && (
						<p className="msradar-panel-header__subtitle">
							{ subtitle }
						</p>
					) }
					{ badges && (
						<p className="msradar-panel-header__badges">
							{ badges }
						</p>
					) }
				</div>
			</div>
			{ actions && (
				<div className="msradar-panel-header__actions">{ actions }</div>
			) }
		</div>
	);
}
