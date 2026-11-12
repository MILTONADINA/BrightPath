/**
 * Feature 18 FR-007 / FR-005: financial aid is disabled in the first release
 * profile. Read-only notice; no write action and no API call.
 */
import { DisabledAreaNotice } from './components/DisabledAreaNotice';

const PARTS = [
  ['Aid policy', 'Publishing an aid or scholarship policy.'],
  ['Application and evidence', 'Submitting an aid application and its evidence.'],
  ['Decision', 'Recording a reasoned decision by a reviewer.'],
  ['Award and credit', 'Applying an approved award as a credit.'],
  ['Appeal', 'Submitting and deciding an appeal.'],
  ['Hardship arrangements', 'Hardship arrangements are not available in this release.'],
] as const;

export default function AidDisabledPage() {
  return (
    <DisabledAreaNotice
      id="aid-disabled-title"
      title="Financial aid"
      summary="Aid policies, applications, decisions, awards and appeals."
      parts={PARTS}
    />
  );
}
