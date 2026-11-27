/**
 * Correction form values and checks (FR-010, FR-011, FR-019). A correction is
 * always against one loaded source settlement and in that settlement's
 * currency; the currency is never typed, so it cannot differ.
 */
import { checkMoneyInput, LEDGER_MINOR_EXPONENT } from '@/lib/api/financial/finance-adjustments/money';
import {
  CORRECTION_KINDS,
  type CorrectionKind,
  type PrepareCorrectionInput,
  type SettlementRecord,
} from '@/lib/api/financial/finance-adjustments/types';
import type { StatusTone } from './components/AdjustmentsStatus';
import { UUID_V4 } from './components/money-format-helper';

export interface CorrectionFormValues {
  kind: '' | CorrectionKind;
  amount: string;
  base_version: string;
  reason: string;
  evidence_ref: string;
  destination_ref: string;
  prior_correction_id: string;
}

export type CorrectionField = keyof CorrectionFormValues;
export type CorrectionFormErrors = Partial<Record<CorrectionField, string>>;

export const EMPTY_CORRECTION: CorrectionFormValues = Object.freeze({
  kind: '',
  amount: '',
  base_version: '',
  reason: '',
  evidence_ref: '',
  destination_ref: '',
  prior_correction_id: '',
});

export const CORRECTION_KIND_TEXT: Readonly<Record<CorrectionKind, string>> = {
  reversal: 'Reversal',
  refund: 'Refund',
  credit: 'Credit',
  waiver: 'Waiver',
  write_off: 'Write-off',
};

export const CORRECTION_KIND_OPTIONS = CORRECTION_KINDS.map(
  (k) => [k, CORRECTION_KIND_TEXT[k]] as const,
);

export function validateCorrection(
  values: CorrectionFormValues,
  source: SettlementRecord,
): { errors: CorrectionFormErrors; input: PrepareCorrectionInput | null } {
  const errors: CorrectionFormErrors = {};
  const currency = source.money.currency;
  const reason = values.reason.trim();
  const evidence = values.evidence_ref.trim();
  const destination = values.destination_ref.trim();
  if (!values.kind) errors.kind = 'Choose the kind of correction.';
  const problem = checkMoneyInput(values.amount, currency);
  if (problem === 'format') errors.amount = 'Enter digits with an optional decimal point, for example 200.00.';
  else if (problem === 'precision') {
    errors.amount = `${currency} allows ${LEDGER_MINOR_EXPONENT[currency]} decimal places. The amount was not rounded.`;
  } else if (problem === 'zero') errors.amount = 'The amount must be more than zero.';
  else if (problem === 'currency') errors.amount = `${currency} is not a ledger currency.`;
  if (!/^(0|[1-9]\d{0,5})$/.test(values.base_version) || Number(values.base_version) > 100000) { // justified: bounded integer base_version, not an amount
    errors.base_version = 'Enter a whole number from 0 to 100000.';
  }
  if (reason.length < 3 || reason.length > 500) errors.reason = 'Enter a reason of 3 to 500 characters.';
  if (evidence.length < 1 || evidence.length > 200) errors.evidence_ref = 'Enter an evidence reference of up to 200 characters.';
  if (destination.length > 200) errors.destination_ref = 'Use 200 characters or fewer.';
  if (values.prior_correction_id && !UUID_V4.test(values.prior_correction_id)) {
    errors.prior_correction_id = 'Enter the full correction ID.';
  }
  if (Object.keys(errors).length > 0 || !values.kind) return { errors, input: null };
  return {
    errors,
    input: {
      source_id: source.id,
      kind: values.kind,
      amount: values.amount,
      currency,
      base_version: Number(values.base_version), // justified: validated integer base_version; amount stays a string
      reason,
      evidence_ref: evidence,
      ...(destination ? { destination_ref: destination } : {}),
      ...(values.prior_correction_id
        ? { prior_correction_id: values.prior_correction_id.toLowerCase() }
        : {}),
    },
  };
}

export function correctionRequestKey(input: PrepareCorrectionInput): string {
  return JSON.stringify([
    input.source_id,
    input.kind,
    input.amount,
    input.currency,
    input.base_version,
    input.reason,
    input.evidence_ref,
    input.destination_ref ?? null,
    input.prior_correction_id ?? null,
  ]);
}

export function correctionStateView(state: string): { tone: StatusTone; label: string } {
  if (state === 'pending_approval') return { tone: 'waiting', label: 'Waiting for approval' };
  if (state === 'approved') return { tone: 'done', label: 'Approved' };
  if (state === 'refused') return { tone: 'stopped', label: 'Refused by approver' };
  return { tone: 'unknown', label: `Unrecognised state (${state})` };
}
