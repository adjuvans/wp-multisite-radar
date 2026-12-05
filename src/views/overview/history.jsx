import { Card, CardBody, CardHeader } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { pageUrl } from '../../admin/config';
import EventsList from '../../components/events-list';

/**
 * Les cinq derniers changements du réseau (écart E10 du plan M6), en fil compact (spec 2.1 § 5.1).
 */
export function RecentChanges() {
	const reports = pageUrl( 'reports' );
	return (
		<Card className="msradar-recent-changes">
			<CardHeader>
				<h2>{ __( 'Recent changes', 'multisite-radar' ) }</h2>
				{ reports && (
					<a href={ reports }>
						{ __( 'See all changes', 'multisite-radar' ) }
					</a>
				) }
			</CardHeader>
			<CardBody>
				<EventsList perPage={ 5 } feed />
			</CardBody>
		</Card>
	);
}
