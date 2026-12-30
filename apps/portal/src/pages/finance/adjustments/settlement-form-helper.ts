/**
 * Record-settlement form values and checks (FR-021, FR-007). The checks repeat
 * the backend DTO rules for a clear message before anything is sent; the
 * server stays authoritative. School and actor are never typed here: the
 * server derives them from the signed-in session (FR-001).
 */
import { checkMoneyInput, LEDGER_MINOR_EXPONENT } from '@/lib/api/financial/finance-adjustments/money';
import type { RecordSettlementInput, SettlementKind } from '@/lib/api/financial/finance-adjustments/types';
import { isIsoDate, UUID_V4 } from './components/money-format-helper';

export interface SettlementFormValues {
  kind: '' | SettlementKind;
  reference: string;
  student_id: string;
  payer_text: string;
  captured_on: string;
  amount: string;
  currency: string;
  custody_evidence_ref: string;
  proposed_obligation_id: string;
}

export type SettlementField = keyof SettlementFormValues;
export type SettlementFormErrors = Partial<Record<SettlementField, string>>;

export const EMPTY_SETTLEMENT: SettlementFormValues = Object.freeze({
  kind: '',
  reference: '',
  student_id: '',
  payer_text: '',
  captured_on: '',
  amount: '',
  currency: '',
  custody_evidence_ref: '',
  proposed_obligation_id: '',
});

export const PAYER_TEXT_MAX_LENGTH = 120;
const CONTROL_CHARACTER = /\p{Cc}/u;

export const SETTLEMENT_KIND_TEXT: Readonly<Record<SettlementKind, { label: string; reference: string }>> = {
  cash: { label: 'Cash received at the school', reference: 'Cash receipt number' },
  bank: { label: 'Bank deposit or transfer', reference: 'Bank reference' },
};

const REFERENCE = /^[A-Za-z0-9][A-Za-z0-9\-/._]*$/;
const UUID_MESSAGE = 'Enter the full ID (format xxxxxxxx-xxxx-4xxx-xxxx-xxxxxxxxxxxx).';

function amountMessage(amount: string, currency: string): string | null {
  const problem = checkMoneyInput(amount, currency);
  if (problem === 'format') return 'Enter digits with an optional decimal point, for example 1500.50.';
  if (problem === 'currency') return 'Choose the currency first.';
  if (problem === 'precision') {
    return `${currency} allows ${LEDGER_MINOR_EXPONENT[currency]} decimal places. The amount was not rounded.`;
  }
  if (problem === 'zero') return 'The amount must be more than zero.';
  return null;
}

export function validateSettlement(values: SettlementFormValues): {
  errors: SettlementFormErrors;
  input: RecordSettlementInput | null;
} {
  const errors: SettlementFormErrors = {};
  const v = {
    ...values,
    reference: values.reference.trim(),
    custody_evidence_ref: values.custody_evidence_ref.trim(),
    payer_text: values.payer_text.trim(),
  };
  if (!v.kind) errors.kind = 'Choose cash or bank.';
  if (!v.reference) errors.reference = 'Enter the reference.';
  else if (v.reference.length > 64 || !REFERENCE.test(v.reference)) {
    errors.reference = 'Use up to 64 letters, digits, dash, slash, dot or underscore, starting with a letter or digit.';
  }
  if (!v.student_id) errors.student_id = 'Choose the learner.';
  if (!v.payer_text) errors.payer_text = 'Enter the payer as written on the receipt.';
  else if (v.payer_text.length > PAYER_TEXT_MAX_LENGTH) {
    errors.payer_text = `Use ${PAYER_TEXT_MAX_LENGTH} characters or fewer.`;
  } else if (CONTROL_CHARACTER.test(v.payer_text)) {
    errors.payer_text = 'Remove tabs and other control characters.';
  }
  if (!isIsoDate(v.captured_on)) errors.captured_on = 'Enter the date as YYYY-MM-DD.';
  if (!v.currency) errors.currency = 'Choose the currency.';
  const amount = amountMessage(v.amount, v.currency);
  if (amount && v.currency) errors.amount = amount;
  else if (!v.amount) errors.amount = 'Enter the amount.';
  if (!v.custody_evidence_ref) errors.custody_evidence_ref = 'Enter the custody evidence reference.';
  else if (v.custody_evidence_ref.length > 200) errors.custody_evidence_ref = 'Use 200 characters or fewer.';
  if (v.proposed_obligation_id && !UUID_V4.test(v.proposed_obligation_id)) {
    errors.proposed_obligation_id = UUID_MESSAGE;
  }
  if (Object.keys(errors).length > 0 || !v.kind) return { errors, input: null };
  return {
    errors,
    input: {
      kind: v.kind,
      reference: v.reference,
      student_id: v.student_id.toLowerCase(),
      payer_text: v.payer_text,
      captured_on: v.captured_on,
      amount: v.amount,
      currency: v.currency,
      custody_evidence_ref: v.custody_evidence_ref,
      ...(v.proposed_obligation_id ? { proposed_obligation_id: v.proposed_obligation_id.toLowerCase() } : {}),
    },
  };
}

/** Stable key: the same request always maps to the same intent id. */
export function settlementRequestKey(input: RecordSettlementInput): string {
  return JSON.stringify([
    input.kind,
    input.reference,
    input.student_id,
    input.payer_text,
    input.captured_on,
    input.amount,
    input.currency,
    input.custody_evidence_ref,
    input.proposed_obligation_id ?? null,
  ]);
}
