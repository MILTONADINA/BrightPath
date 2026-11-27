/**
 * Feature 18 FR-007 / FR-013 / FR-028: payment-plan agreements are disabled by
 * default and in the first release profile, so /finance/payment-plans renders
 * this notice. Read-only: no write action and no API call.
 */
import { DisabledAreaNotice } from './components/DisabledAreaNotice';

const PARTS = [
  ['Plan agreement', 'Offering and accepting an explicit plan agreement.'],
  ['Plan review', 'Recording a missed instalment for review.'],
  ['Renegotiation', 'Renegotiating an existing plan.'],
  ['Hardship arrangements', 'Hardship arrangements are not available in this release.'],
] as const;

export default function PaymentPlansDisabledPage() {
  return (
    <DisabledAreaNotice
      id="plans-disabled-title"
      title="Payment plan agreements"
      summary="Explicit payment plan agreements, reviews and renegotiation. Payment plans are not available in this release."
      parts={PARTS}
    />
  );
}
