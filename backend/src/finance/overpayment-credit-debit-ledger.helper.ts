import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

export const OVERPAYMENT_DEBIT_VERSION_KEY = 'overpayment_debit_version';
export const OVERPAYMENT_DEBITS_KEY = 'overpayment_debits';

export type OverpaymentDebitKind = 'refund' | 'correction';
export type OverpaymentDebitCap = {
  invoiceId: string;
  invoiceCents: bigint;
  creditNoteId: string | null;
  creditCents: bigint;
};
export type OverpaymentDebit = {
  kind: OverpaymentDebitKind;
  sourceId: string;
  invoiceCents: bigint;
  creditCents: bigint;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ENTRY_KEYS = [
  'credit_note_amount',
  'credit_note_id',
  'invoice_amount',
  'invoice_id',
  'kind',
  'source_id',
] as const;
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const exactKeys = (value: Record<string, unknown>): boolean => {
  const keys = Object.keys(value).sort();
  return (
    keys.length === ENTRY_KEYS.length &&
    keys.every((key, index) => key === ENTRY_KEYS[index])
  );
};

/** Parse the complete durable debit ledger; malformed or ambiguous state is null. */
export function readOverpaymentDebitLedger(
  metadataValue: unknown,
  cap: OverpaymentDebitCap,
): OverpaymentDebit[] | null {
  const metadata = record(metadataValue) ?? {};
  const hasVersion = Object.prototype.hasOwnProperty.call(
    metadata,
    OVERPAYMENT_DEBIT_VERSION_KEY,
  );
  const hasEntries = Object.prototype.hasOwnProperty.call(
    metadata,
    OVERPAYMENT_DEBITS_KEY,
  );
  if (!hasVersion && !hasEntries) return [];
  if (
    metadata[OVERPAYMENT_DEBIT_VERSION_KEY] !== 'v1' ||
    !Array.isArray(metadata[OVERPAYMENT_DEBITS_KEY])
  ) {
    return null;
  }

  const seen = new Set<string>();
  const parsed: OverpaymentDebit[] = [];
  let invoiceTotal = 0n;
  let creditTotal = 0n;
  for (const value of metadata[OVERPAYMENT_DEBITS_KEY]) {
    const entry = record(value);
    if (!entry || !exactKeys(entry)) return null;
    const kind = entry.kind;
    const sourceId = entry.source_id;
    const invoiceCents = minorUnitsFromMoney(entry.invoice_amount);
    const creditCents = minorUnitsFromMoney(entry.credit_note_amount);
    const identity = `${String(kind)}:${String(sourceId)}`;
    if (
      (kind !== 'refund' && kind !== 'correction') ||
      typeof sourceId !== 'string' ||
      !UUID.test(sourceId) ||
      entry.invoice_id !== cap.invoiceId ||
      entry.credit_note_id !== cap.creditNoteId ||
      invoiceCents === null ||
      creditCents === null ||
      invoiceCents < 0n ||
      creditCents < 0n ||
      invoiceCents + creditCents <= 0n ||
      seen.has(identity)
    ) {
      return null;
    }
    seen.add(identity);
    invoiceTotal += invoiceCents;
    creditTotal += creditCents;
    if (invoiceTotal > cap.invoiceCents || creditTotal > cap.creditCents) {
      return null;
    }
    parsed.push({ kind, sourceId, invoiceCents, creditCents });
  }
  const corrections = parsed.filter((entry) => entry.kind === 'correction');
  if (
    corrections.length > 1 ||
    (corrections.length === 1 &&
      (parsed.length !== 1 ||
        invoiceTotal !== cap.invoiceCents ||
        creditTotal !== cap.creditCents))
  ) {
    return null;
  }
  return parsed;
}

/** Append one exact, source-identified debit without mutating the input object. */
export function appendOverpaymentDebit(
  metadataValue: unknown,
  cap: OverpaymentDebitCap,
  debit: OverpaymentDebit,
): Record<string, unknown> | null {
  const metadata = record(metadataValue) ?? {};
  const prior = readOverpaymentDebitLedger(metadata, cap);
  if (
    !prior ||
    prior.some(
      (row) => row.kind === debit.kind && row.sourceId === debit.sourceId,
    )
  ) {
    return null;
  }
  const entries = [...prior, debit].map((row) => ({
    kind: row.kind,
    source_id: row.sourceId,
    invoice_id: cap.invoiceId,
    invoice_amount: fixedMoneyFromMinorUnits(row.invoiceCents),
    credit_note_id: cap.creditNoteId,
    credit_note_amount: fixedMoneyFromMinorUnits(row.creditCents),
  }));
  const candidate = {
    ...metadata,
    [OVERPAYMENT_DEBIT_VERSION_KEY]: 'v1',
    [OVERPAYMENT_DEBITS_KEY]: entries,
  };
  return readOverpaymentDebitLedger(candidate, cap) ? candidate : null;
}
