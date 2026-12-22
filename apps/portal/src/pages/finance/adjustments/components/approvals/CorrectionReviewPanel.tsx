/**
 * Approvals step 2: what the approver needs to decide one correction: the
 * kind, exact amount with currency, reason, evidence, the source's value still
 * remaining, and whether the base is stale. Payer and learner identifiers are
 * not shown (the server does not send them).
 */
import { useEffect } from 'react';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import type { CorrectionDetail, DecideCorrectionInput } from '@/lib/api/financial/finance-adjustments/types';
import { correctionStateView } from '../../correction-form-helper';
import { StatusLabel, ValueList } from '../AdjustmentsStatus';
import { formatIso, formatMinor, formatLedgerMoney } from '../money-format-helper';
import { ApprovalDecisionForm } from './ApprovalDecisionForm';
import { canDecide, exceedsRemaining, isStaleBase, kindLabel } from './approval-view-helper';

function blockedReason(detail: CorrectionDetail): string | null {
  if (isStaleBase(detail)) {
    return 'another correction was approved on this payment after this one was prepared. Refuse it and ask for a new correction.';
  }
  if (exceedsRemaining(detail)) {
    return `only ${formatLedgerMoney(detail.source_remaining)} can still be corrected on this payment.`;
  }
  return null;
}

function Entries({ detail }: { detail: CorrectionDetail }) {
  if (detail.entries.length === 0) {
    return <Typography sx={{ my: 1 }}>No ledger entries. Entries are added only when a correction is approved.</Typography>;
  }
  return (
    <Box component="ul" aria-label="Linked ledger entries" sx={{ my: 1 }}>
      {detail.entries.map((entry, index) => (
        <li key={`${entry.account}-${index}`}>{`${entry.account}: ${formatMinor(entry.amount_minor, detail.money)}`}</li>
      ))}
    </Box>
  );
}

export function CorrectionReviewPanel(props: {
  detail: CorrectionDetail;
  pending: boolean;
  online: boolean;
  retry: boolean;
  onDecide: (input: DecideCorrectionInput) => void;
  onBack: () => void;
}) {
  const { detail } = props;
  const leave = useGuardedLeave();
  const view = correctionStateView(detail.state);
  // Focus moves to the opened correction's heading (focus order, WCAG 2.4.3).
  useEffect(() => {
    document.getElementById('approval-review-title')?.focus();
  }, [detail.id]);

  return (
    <Box component="section" aria-labelledby="approval-review-title" sx={{ mt: 3 }}>
      <Typography id="approval-review-title" tabIndex={-1} variant="h6" component="h2">
        {`${kindLabel(detail.kind)} correction of ${formatLedgerMoney(detail.money)}`}
      </Typography>
      <StatusLabel tone={view.tone} label={view.label} />
      <ValueList
        items={[
          ['Amount', formatLedgerMoney(detail.money)],
          ['Still correctable on the payment', formatLedgerMoney(detail.source_remaining)],
          ['Reason', detail.reason],
          ['Evidence reference', detail.evidence_ref],
          ['Refund destination', detail.destination_ref ?? 'None'],
          ['Source settlement ID', detail.source_id],
          ['Earlier correction ID', detail.prior_correction_id ?? 'None'],
          ['Prepared by', detail.caller_is_preparer ? 'You' : detail.prepared_by],
          ['Prepared at', formatIso(detail.created_at)],
          ['Base version / current version', `${detail.base_version} / ${detail.source_version}`],
          ['Decided by', detail.decided_by ?? 'Not decided yet'],
          ['Decided at', formatIso(detail.decided_at)],
          ['Decision note', detail.decision_note ?? 'None'],
        ]}
      />
      <Entries detail={detail} />
      {detail.state === 'pending_approval' && isStaleBase(detail) ? (
        <Alert severity="warning" sx={{ my: 2 }}>
          <AlertTitle>The source has changed</AlertTitle>
          Another correction was approved on this payment after this one was prepared. It can no longer be approved.
        </Alert>
      ) : null}
      {detail.state === 'pending_approval' && !isStaleBase(detail) && exceedsRemaining(detail) ? (
        <Alert severity="warning" sx={{ my: 2 }}>
          <AlertTitle>Not enough remaining value</AlertTitle>
          {`Only ${formatLedgerMoney(detail.source_remaining)} can still be corrected on this payment.`}
        </Alert>
      ) : null}
      {detail.caller_is_preparer && detail.state === 'pending_approval' ? (
        <Alert severity="info" icon={<LockOutlinedIcon />} sx={{ my: 2 }}>
          <AlertTitle>A different person must approve</AlertTitle>
          You prepared this correction, so you cannot approve or refuse it.
        </Alert>
      ) : null}
      {canDecide(detail) ? (
        <ApprovalDecisionForm
          key={detail.id}
          approveBlockedReason={blockedReason(detail)}
          pending={props.pending}
          online={props.online}
          retry={props.retry}
          onDecide={props.onDecide}
        />
      ) : null}
      <Button variant="text" onClick={() => { void leave(async () => props.onBack()); }} sx={{ mt: 2, minHeight: 48 }}>
        Back to the list
      </Button>
    </Box>
  );
}
