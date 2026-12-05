import { Button } from '@wordpress/components';
import { useEffect, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { closeSmall } from '@wordpress/icons';
import PanelHeader from './panel-header';

/**
 * Panneau latéral au-dessus de la liste (fiche d'un site, d'une extension, d'un thème ou d'un compte), avec son
 * en-tête illustré (PanelHeader). Le focus va sur le titre à l'ouverture et à chaque changement de contenu, puis
 * revient à l'élément d'origine à la fermeture ; Échap ferme.
 *
 * @param {Object}        props
 * @param {string}        props.title         Titre, qui nomme le dialogue.
 * @param {string|number} props.focusKey      Change avec le contenu (autre site) : le focus revient alors au titre.
 * @param {?Element}      props.actions       Navigation, placée avant « Close » en haut à droite.
 * @param {() => void}    props.onClose       Ferme le panneau.
 * @param {Element}       props.children      Contenu.
 * @param {?string}       props.banner        Bannière de l'en-tête.
 * @param {?Element}      props.thumb         Vignette de l'en-tête.
 * @param {?Element}      props.fallbackThumb Vignette de repli de l'en-tête (bannière absente ou en échec).
 * @param {?string}       props.subtitle      Sous-titre de l'en-tête.
 * @param {?Element}      props.badges        Pastilles de l'en-tête.
 * @param {?Element}      props.headerActions Boutons d'action de l'en-tête.
 */
export default function SidePanel( {
	title,
	focusKey,
	actions = null,
	onClose,
	children,
	banner = null,
	thumb = null,
	fallbackThumb = null,
	subtitle = null,
	badges = null,
	headerActions = null,
} ) {
	const heading = useRef();
	const opener = useRef( null );

	useEffect( () => {
		const node = heading.current;
		// Capturé avant le premier déplacement du focus, pour le rendre à la fermeture.
		if ( opener.current === null ) {
			opener.current = node.ownerDocument.activeElement;
		}
		node.focus();
	}, [ focusKey ] );
	useEffect(
		() => () => {
			if ( opener.current?.isConnected ) {
				opener.current.focus();
			}
		},
		[]
	);

	const onKeyDown = ( event ) => {
		if ( event.key === 'Escape' ) {
			event.stopPropagation();
			onClose();
		}
	};

	return (
		// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape closes the dialog.
		<div
			className="msradar-panel"
			role="dialog"
			aria-modal="false"
			aria-labelledby="msradar-panel-title"
			onKeyDown={ onKeyDown }
		>
			<div className="msradar-panel__header">
				<PanelHeader
					title={ title }
					titleRef={ heading }
					banner={ banner }
					thumb={ thumb }
					fallbackThumb={ fallbackThumb }
					subtitle={ subtitle }
					badges={ badges }
					actions={ headerActions }
				/>
				<div className="msradar-panel__controls">
					{ actions }
					<Button
						icon={ closeSmall }
						label={ __( 'Close', 'multisite-radar' ) }
						onClick={ onClose }
					/>
				</div>
			</div>
			<div className="msradar-panel__body">{ children }</div>
		</div>
	);
}
