/**
 * Plain-language text for a per-item issuance refusal (BP-BLUEPRINT-0253).
 * No refusal is ever replaced by a zero amount, a first payer or an
 * all-students default; an unknown reason is still shown as "Not issued".
 */
import type { ObligationBatchItem } from './collection-types';

const REFUSALS: Record<string, string> = {
  missing_currency: 'Not issued: no currency set for this fee.',
  duplicate_payer_linkage: 'Not issued: this learner has more than one payer linked.',
  stale_enrolment: 'Not issued: the enrolment changed after the learner list was taken.',
  unpublished_version: 'Not issued: this fee version is not published.',
};

export function obligationItemText(item: ObligationBatchItem): string {
  switch (item.outcome) {
    case 'issued':
      return 'Issued';
    case 'unfinished':
      return 'Not finished yet';
    case 'refused':
      return (item.refusal_reason && REFUSALS[item.refusal_reason]) ?? 'Not issued.';
    default:
      return 'Status unavailable';
  }
}

export function batchStatusText(status: string, resumed: boolean): string {
  const base =
    status === 'complete'
      ? 'Complete: every learner in the list has a result.'
      : status === 'partial'
        ? 'Partly done: some learners are not finished yet.'
        : status === 'running'
          ? 'Running: results are still being recorded.'
          : 'Status unavailable.';
  return resumed ? `${base} This run was resumed.` : base;
}
