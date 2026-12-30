/**
 * Feature 18 response parsers. Every field a screen reads is checked here
 * first; a response that does not match the backend DTO shape is refused with
 * a FinanceAdjustmentsWireError, never coerced (FR-009, FR-012). Money values
 * inside one currency group must all carry that group's currency, so a mixed
 * group can never be rendered as if it were one total.
 */
import {
  FinanceAdjustmentsWireError,
  assertOptionalWireMoney,
  assertWireMoney,
  assertWireObject,
} from './money';
import type {
  CorrectionDetail,
  CorrectionListPage,
  CorrectionRecord,
  CorrectionSummary,
  ExportRecord,
  ExportSnapshot,
  FinanceAdjustmentsMoney,
  LedgerEntry,
  LedgerReport,
  ReportCurrencyGroup,
  ReportRow,
  SettlementRecord,
} from './types';

type Wire = Record<string, unknown>;

function str(o: Wire, key: string): string {
  const value = o[key];
  if (typeof value !== 'string') throw new FinanceAdjustmentsWireError(key);
  return value;
}

function strOrNull(o: Wire, key: string): string | null {
  const value = o[key];
  if (value === null) return null;
  if (typeof value !== 'string') throw new FinanceAdjustmentsWireError(key);
  return value;
}

/** A field older stored export snapshots do not carry reads as null. */
function strIfPresent(o: Wire, key: string): string | null {
  return o[key] === undefined ? null : strOrNull(o, key);
}

function int(o: Wire, key: string): number {
  const value = o[key];
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new FinanceAdjustmentsWireError(key);
  }
  return value;
}

function bool(o: Wire, key: string): boolean {
  const value = o[key];
  if (typeof value !== 'boolean') throw new FinanceAdjustmentsWireError(key);
  return value;
}

function list(o: Wire, key: string): unknown[] {
  const value = o[key];
  if (!Array.isArray(value)) throw new FinanceAdjustmentsWireError(key);
  return value;
}

function sameCurrency(
  money: FinanceAdjustmentsMoney | null,
  currency: string,
  field: string,
): FinanceAdjustmentsMoney | null {
  if (money && money.currency !== currency) throw new FinanceAdjustmentsWireError(field);
  return money;
}

export function parseSettlement(data: unknown): SettlementRecord {
  const o = assertWireObject(data, 'settlement');
  const money = assertWireMoney(o.money, 'money');
  const unallocated = assertWireMoney(o.unallocated, 'unallocated');
  sameCurrency(unallocated, money.currency, 'unallocated');
  return {
    id: str(o, 'id'),
    kind: str(o, 'kind'),
    reference_namespace: str(o, 'reference_namespace'),
    reference: str(o, 'reference'),
    student_id: str(o, 'student_id'),
    payer_ref: strOrNull(o, 'payer_ref'),
    payer_text: strIfPresent(o, 'payer_text'),
    captured_on: str(o, 'captured_on'),
    money,
    proposed_obligation_id: strOrNull(o, 'proposed_obligation_id'),
    unallocated,
    intent_id: str(o, 'intent_id'),
    replayed: bool(o, 'replayed'),
    created_at: str(o, 'created_at'),
  };
}

function parseEntry(value: unknown): LedgerEntry {
  const o = assertWireObject(value, 'entries');
  const amountMinor = str(o, 'amount_minor');
  if (!/^-?\d+$/.test(amountMinor)) throw new FinanceAdjustmentsWireError('amount_minor');
  return { account: str(o, 'account'), amount_minor: amountMinor };
}

export function parseCorrection(data: unknown): CorrectionRecord {
  const o = assertWireObject(data, 'correction');
  return {
    id: str(o, 'id'),
    source_id: str(o, 'source_id'),
    prior_correction_id: strOrNull(o, 'prior_correction_id'),
    kind: str(o, 'kind'),
    money: assertWireMoney(o.money, 'money'),
    base_version: int(o, 'base_version'),
    state: str(o, 'state'),
    entries: list(o, 'entries').map(parseEntry),
    prepared_by: str(o, 'prepared_by'),
    decided_by: strOrNull(o, 'decided_by'),
    replayed: bool(o, 'replayed'),
  };
}

function parseSummary(value: unknown): CorrectionSummary {
  const o = assertWireObject(value, 'items');
  return {
    id: str(o, 'id'),
    source_id: str(o, 'source_id'),
    kind: str(o, 'kind'),
    money: assertWireMoney(o.money, 'money'),
    state: str(o, 'state'),
    prepared_by: str(o, 'prepared_by'),
    caller_is_preparer: bool(o, 'caller_is_preparer'),
    created_at: str(o, 'created_at'),
  };
}

export function parseCorrectionList(data: unknown): CorrectionListPage {
  const o = assertWireObject(data, 'corrections');
  return {
    items: list(o, 'items').map(parseSummary),
    next_cursor: strOrNull(o, 'next_cursor'),
    completeness: str(o, 'completeness'),
  };
}

/** The remaining value must be in the correction currency, never another. */
export function parseCorrectionDetail(data: unknown): CorrectionDetail {
  const o = assertWireObject(data, 'correction');
  const base = parseCorrection(o);
  const remaining = assertWireMoney(o.source_remaining, 'source_remaining');
  sameCurrency(remaining, base.money.currency, 'source_remaining');
  return {
    ...base,
    reason: str(o, 'reason'),
    evidence_ref: str(o, 'evidence_ref'),
    destination_ref: strOrNull(o, 'destination_ref'),
    created_at: str(o, 'created_at'),
    decided_at: strOrNull(o, 'decided_at'),
    decision_note: strOrNull(o, 'decision_note'),
    source_remaining: remaining,
    source_version: int(o, 'source_version'),
    caller_is_preparer: bool(o, 'caller_is_preparer'),
  };
}

function parseGroup(value: unknown): ReportCurrencyGroup {
  const o = assertWireObject(value, 'currency_groups');
  const currency = str(o, 'currency');
  const money = (key: string) =>
    sameCurrency(assertWireMoney(o[key], key), currency, key) as FinanceAdjustmentsMoney;
  return {
    currency,
    settled: money('settled'),
    approved_adjustments: money('approved_adjustments'),
    net_settled: money('net_settled'),
    pending_adjustments: money('pending_adjustments'),
    disputed: sameCurrency(assertOptionalWireMoney(o.disputed, 'disputed'), currency, 'disputed'),
    indeterminate: sameCurrency(
      assertOptionalWireMoney(o.indeterminate, 'indeterminate'),
      currency,
      'indeterminate',
    ),
  };
}

function parseGroups(o: Wire): ReportCurrencyGroup[] {
  const groups = list(o, 'currency_groups').map(parseGroup);
  const seen = new Set(groups.map((g) => g.currency));
  if (seen.size !== groups.length) throw new FinanceAdjustmentsWireError('currency_groups');
  return groups;
}

function parseRow(value: unknown): ReportRow {
  const o = assertWireObject(value, 'rows');
  return {
    settlement_id: str(o, 'settlement_id'),
    kind: str(o, 'kind'),
    reference: str(o, 'reference'),
    payer_ref: strOrNull(o, 'payer_ref'),
    payer_text: strIfPresent(o, 'payer_text'),
    captured_on: str(o, 'captured_on'),
    money: assertWireMoney(o.money, 'money'),
  };
}

export function parseReport(data: unknown): LedgerReport {
  const o = assertWireObject(data, 'report');
  const untracked = list(o, 'untracked_states');
  if (!untracked.every((s) => typeof s === 'string')) {
    throw new FinanceAdjustmentsWireError('untracked_states');
  }
  return {
    as_of: str(o, 'as_of'),
    source_version: str(o, 'source_version'),
    cohort_digest: str(o, 'cohort_digest'),
    settlement_count: int(o, 'settlement_count'),
    currency_groups: parseGroups(o),
    untracked_states: untracked as string[],
    rows: list(o, 'rows').map(parseRow),
    next_cursor: strOrNull(o, 'next_cursor'),
    completeness: str(o, 'completeness'),
  };
}

export function parseExport(data: unknown): ExportRecord {
  const o = assertWireObject(data, 'export');
  return {
    id: str(o, 'id'),
    state: str(o, 'state'),
    as_of: str(o, 'as_of'),
    cohort_digest: str(o, 'cohort_digest'),
    row_count: int(o, 'row_count'),
    download_expires_at: str(o, 'download_expires_at'),
    disclosure: str(o, 'disclosure'),
    replayed: bool(o, 'replayed'),
  };
}

export function parseExportSnapshot(data: unknown): ExportSnapshot {
  const o = assertWireObject(data, 'export');
  return {
    ...parseExport(o),
    currency_groups: parseGroups(o),
    rows: list(o, 'rows').map(parseRow),
  };
}
