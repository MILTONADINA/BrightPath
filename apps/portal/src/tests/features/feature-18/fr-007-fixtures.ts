/**
 * Wire-shaped fixtures for the FR-007 screen tests. Values follow the backend
 * response DTOs in backend/src/finance-adjustments/dto.
 */
import type { FinanceAdjustmentsFailure } from '@/lib/api/financial/finance-adjustments/errors';
import type {
  CorrectionRecord,
  ExportRecord,
  FinanceAdjustmentsMoney,
  LedgerReport,
  ReportCurrencyGroup,
  SettlementRecord,
} from '@/lib/api/financial/finance-adjustments/types';

export const IDS = {
  student: '11111111-1111-4111-8111-111111111111',
  payer: '22222222-2222-4222-8222-222222222222',
  settlement: '44444444-4444-4444-8444-444444444444',
  correction: '55555555-5555-4555-8555-555555555555',
  export: '66666666-6666-4666-8666-666666666666',
};

/** The learner the record-settlement screen offers to pick (PAYER-TEXT-6). */
export const statementStudents = [
  {
    id: IDS.student,
    admission_number: 'ADM-001',
    profiles: { full_name: 'Ada Learner', email: '', school_id: '99999999-9999-4999-8999-999999999999' },
  },
];

export function money(currency: string, minor: string, exponent: number): FinanceAdjustmentsMoney {
  const negative = minor.startsWith('-');
  const digits = negative ? minor.slice(1) : minor;
  const padded = digits.padStart(exponent + 1, '0');
  const whole = padded.slice(0, padded.length - exponent);
  const amount = exponent === 0 ? digits : `${whole}.${padded.slice(padded.length - exponent)}`;
  return { amount: `${negative ? '-' : ''}${amount}`, amount_minor: minor, currency, exponent };
}

export const settlement: SettlementRecord = {
  id: IDS.settlement,
  kind: 'cash',
  reference_namespace: 'cash_receipt',
  reference: 'RCPT-0042',
  student_id: IDS.student,
  payer_ref: null,
  payer_text: 'Amina Otieno',
  captured_on: '2026-11-10',
  money: money('KES', '150000', 2),
  proposed_obligation_id: null,
  unallocated: money('KES', '150000', 2),
  intent_id: '77777777-7777-4777-8777-777777777777',
  replayed: false,
  created_at: '2026-11-10T08:30:00.000Z',
};

export function correction(state: string): CorrectionRecord {
  return {
    id: IDS.correction,
    source_id: IDS.settlement,
    prior_correction_id: null,
    kind: 'refund',
    money: money('KES', '20000', 2),
    base_version: 0,
    state,
    entries:
      state === 'approved'
        ? [
            { account: 'settlement', amount_minor: '-20000' },
            { account: 'refund_payable', amount_minor: '20000' },
          ]
        : [],
    prepared_by: '88888888-8888-4888-8888-888888888888',
    decided_by: state === 'pending_approval' ? null : '99999999-9999-4999-8999-999999999999',
    replayed: false,
  };
}

function group(currency: string, exponent: number, settledMinor: string): ReportCurrencyGroup {
  return {
    currency,
    settled: money(currency, settledMinor, exponent),
    approved_adjustments: money(currency, '0', exponent),
    net_settled: money(currency, settledMinor, exponent),
    pending_adjustments: money(currency, '0', exponent),
    disputed: null,
    indeterminate: null,
  };
}

export function report(overrides: Partial<LedgerReport> = {}): LedgerReport {
  return {
    as_of: '2026-11-12T00:00:00.000Z',
    source_version: 'v1',
    cohort_digest: 'abc123',
    settlement_count: 2,
    currency_groups: [group('KES', 2, '150000'), group('UGX', 0, '5000')],
    untracked_states: ['disputed', 'indeterminate'],
    rows: [
      {
        settlement_id: IDS.settlement,
        kind: 'cash',
        reference: 'RCPT-0042',
        payer_ref: IDS.payer,
        payer_text: null,
        captured_on: '2026-11-10',
        money: money('KES', '150000', 2),
      },
    ],
    next_cursor: IDS.settlement,
    completeness: 'COMPLETE',
    ...overrides,
  };
}

export function exportRecord(state: string, expiresAt: string): ExportRecord {
  return {
    id: IDS.export,
    state,
    as_of: '2026-11-12T00:00:00.000Z',
    cohort_digest: 'abc123',
    row_count: 2,
    download_expires_at: expiresAt,
    disclosure: 'Downloaded bytes cannot be recalled.',
    replayed: false,
  };
}

export function failure(
  kind: FinanceAdjustmentsFailure['kind'],
  code: string,
  requestId: string | null = 'req-fr007-1',
): FinanceAdjustmentsFailure {
  return { kind, code, requestId, details: null };
}
