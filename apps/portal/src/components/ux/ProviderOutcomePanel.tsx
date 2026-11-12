/**
 * Feature 40 FR-010: the admin finance "unknown provider outcome" panel.
 *
 * With a reference it renders OutcomeUnknownStatus (check status only). With
 * no reference it still withholds every retry/charge-again control and tells
 * the operator to reconcile from the payments list. The host must also keep
 * its own initiate/charge button disabled while this panel is shown.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import { UX_COPY } from '@/lib/ux/ux-copy';
import type { UxReconcileResult } from '@/lib/ux/ux-effect-confirmation';
import { OutcomeUnknownStatus } from './OutcomeUnknownStatus';
import { checkFinancePaymentStatus } from './ux-provider-outcome';

export interface ProviderOutcomePanelProps {
  reference: string | null;
  onCheckStatus?: (reference: string) => Promise<UxReconcileResult>;
  onConfirmed?: () => void;
  headingLevel?: 'h2' | 'h3';
}

export const UX_NO_REFERENCE_COPY =
  'Do not submit or pay again. No reference came back for this request, so open the payments list and reconcile it there before doing anything else.';

export function ProviderOutcomePanel({ reference, onCheckStatus = checkFinancePaymentStatus, onConfirmed, headingLevel = 'h2' }: ProviderOutcomePanelProps) {
  if (reference) {
    return <OutcomeUnknownStatus reference={reference} onCheckStatus={onCheckStatus} onConfirmed={onConfirmed} headingLevel={headingLevel} />;
  }
  return (
    <Alert severity="warning" data-ux-outcome="unknown" role="status">
      <AlertTitle>{UX_COPY.outcomeUnknown.heading}</AlertTitle>
      {UX_NO_REFERENCE_COPY}
    </Alert>
  );
}

export default ProviderOutcomePanel;
