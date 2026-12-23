/**
 * Feature 41 FR-010.b / feature 19 FR-016 (BP-FEE-POLICY-PUBLISH-001): the fee
 * approver's screen. The preparer's list and publish confirmation without any
 * draft or edit control; the server refuses publication by the drafter.
 */
import FeeDraftsPage from './FeeDraftsPage';

export default function FeePublicationPage() {
  return <FeeDraftsPage authoring={false} />;
}
