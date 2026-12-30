/**
 * Plain-language text for a per-item issuance refusal (BP-BLUEPRINT-0253).
 * No refusal is ever replaced by a zero amount, a first payer or an
 * all-students default; an unknown reason is still shown as "Not issued".
 * The reasons and outcomes are exactly the declared FINANCE_OBLIGATION_*
 * vocabulary.
 */
import type { ObligationBatchItem } from './collection-types';

const REFUSALS: Record<string, string> = {
  missing_currency: 'Not issued: no currency set for this fee.',
  duplicate_payer_linkage: 'Not issued: this learner has more than one payer linked.',
  no_payer_linkage: 'Not issued: no payer is linked to this learner.',
  stale_enrollment: 'Not issued: the enrolment changed after the learner list was taken.',
  student_out_of_scope: 'Not issued: the learner is outside this school scope.',
  unrecorded_fee_replacement: 'Not issued: a fee may replace one already billed.',
  existing_obligation: 'Not issued: this learner already has this obligation.',
  no_applicable_fee: 'Not issued: no fee in this version applies to this learner.',
  withdrawn_membership_old_row_enrolled:
    'Not issued: this learner was withdrawn, but an older enrolment record still says enrolled.',
};

function outcomeText(item: ObligationBatchItem): string {
  switch (item.outcome) {
    case 'issued':
      return 'Issued';
    case 'pending':
      return 'Not finished yet';
    case 'refused':
      return (item.refusal_reason && REFUSALS[item.refusal_reason]) ?? 'Not issued.';
    default:
      return 'Status unavailable';
  }
}

export function obligationItemText(item: ObligationBatchItem): string {
  const billed = item.already_billed_lines ?? [];
  if (item.refusal_reason === 'unrecorded_fee_replacement') {
    // Here the names are the fees refused, not fees already billed.
    return `Not issued: ${billed.join(', ')} may replace a fee this learner was already billed. Record which fee it replaces, or publish both fees together.`;
  }
  const text = outcomeText(item);
  if (billed.length === 0) return text;
  return `${text.replace(/\.$/, '')}. Already billed, not charged again: ${billed.join(', ')}.`;
}

export function batchStatusText(status: string): string {
  switch (status) {
    case 'completed':
      return 'Complete: every learner in the list has a result.';
    case 'running':
      return 'Running: some learners are not finished yet.';
    default:
      return 'Status unavailable.';
  }
}
