/**
 * Confirmation (exactly what will be posted) and result views for a manual
 * settlement. The wording describes money received at the school; it never
 * claims an online or provider confirmation (FR-021).
 */
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { SETTLEMENT_NAMESPACE, type RecordSettlementInput, type SettlementRecord } from '@/lib/api/financial/finance-adjustments/types';
import { SETTLEMENT_KIND_TEXT } from '../settlement-form-helper';
import { formatIso, formatLedgerMoney, formatTypedAmount } from './money-format-helper';
import { StatusLabel, ValueList } from './AdjustmentsStatus';
import { SettlementNextSteps } from '@/pages/finance/collection/SettlementNextSteps';

export function SettlementConfirmation({
  input,
  learner,
}: {
  input: RecordSettlementInput;
  learner: string;
}) {
  return (
    <>
      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        Check before recording
      </Typography>
      <Typography>This is exactly what will be recorded. It cannot be edited afterwards; a mistake is fixed with a correction.</Typography>
      <ValueList
        items={[
          ['Method', SETTLEMENT_KIND_TEXT[input.kind].label],
          ['Reference type', SETTLEMENT_NAMESPACE[input.kind]],
          [SETTLEMENT_KIND_TEXT[input.kind].reference, input.reference],
          ['Date received', input.captured_on],
          ['Amount received', formatTypedAmount(input.amount, input.currency)],
          ['Payer', input.payer_text],
          ['Learner', learner],
          ['School', 'Your current school, set by the server'],
          ['Custody evidence reference', input.custody_evidence_ref],
          ['Custody holder', 'You, from your sign-in'],
          ['Invoice proposed for allocation', input.proposed_obligation_id ?? 'None'],
        ]}
      />
      <Alert severity="info" sx={{ my: 2 }}>
        Recording this does not allocate the amount to an invoice. A proposed invoice is only a proposal.
      </Alert>
    </>
  );
}

export function SettlementResult({
  record,
  learner,
}: {
  record: SettlementRecord;
  learner: string;
}) {
  return (
    <>
      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        Settlement recorded
      </Typography>
      <StatusLabel tone="done" label="Recorded" />
      {record.replayed ? (
        <Alert severity="info" sx={{ my: 2 }}>
          This was already recorded earlier. You are seeing the existing record; nothing was recorded twice.
        </Alert>
      ) : null}
      <ValueList
        items={[
          ['Settlement ID', record.id],
          ['Method', record.kind],
          ['Reference type', record.reference_namespace],
          ['Reference', record.reference],
          ['Date received', record.captured_on],
          ['Amount received', formatLedgerMoney(record.money)],
          ['Not yet allocated', formatLedgerMoney(record.unallocated)],
          ['Payer', record.payer_text ?? record.payer_ref],
          ['Learner', learner],
          ['Invoice proposed for allocation', record.proposed_obligation_id ?? 'None'],
          ['Recorded at', formatIso(record.created_at)],
        ]}
      />
      <SettlementNextSteps settlementId={record.id} />
    </>
  );
}
