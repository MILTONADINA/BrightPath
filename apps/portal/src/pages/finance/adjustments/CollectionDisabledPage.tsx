/**
 * Feature 18 FR-007 / FR-013: collection and reminder policies are disabled
 * by default and in the first release profile. Read-only notice; no write
 * action and no API call.
 */
import { DisabledAreaNotice } from './components/DisabledAreaNotice';

const PARTS = [
  ['Reminder policy', 'Approved policy for fee reminders.'],
  ['Collection policy', 'Approved policy for collection steps.'],
  ['Penalties and restrictions', 'Penalties and restrictions are not available in this release.'],
] as const;

export default function CollectionDisabledPage() {
  return (
    <DisabledAreaNotice
      id="collection-disabled-title"
      title="Reminders and collection"
      summary="Reminder and collection policies."
      parts={PARTS}
    />
  );
}
