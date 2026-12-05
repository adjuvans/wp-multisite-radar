import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import InventoryView from '../inventory';
import {
	DEFAULT_THEME_FIELDS,
	getThemesFields,
	THEME_EXPORT_COLUMNS,
} from './fields';
import ThemePanel from './panel';

export default function ThemesView() {
	const fields = useMemo( () => getThemesFields(), [] );
	return (
		<InventoryView
			resource="themes"
			fields={ fields }
			defaultFields={ DEFAULT_THEME_FIELDS }
			exportColumns={ THEME_EXPORT_COLUMNS }
			labels={ {
				search: __( 'Search themes', 'multisite-radar' ),
				empty: __( 'No theme matches this view.', 'multisite-radar' ),
				loading: __( 'Loading themes…', 'multisite-radar' ),
			} }
			panel={ ThemePanel }
		/>
	);
}
