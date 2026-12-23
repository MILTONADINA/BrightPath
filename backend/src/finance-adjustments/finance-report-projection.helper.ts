import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { leafWhere } from './finance-adjustments-scope.helper';
import {
  ledgerMoney,
  type LedgerMoney,
} from './finance-adjustments-money.helper';

type Db = Prisma.TransactionClient;

/**
 * ReportProjection (FR-012, FR-022, US-18.3). One as-of cohort per request:
 * every total is computed over the COMPLETE cohort (never the page), grouped
 * by currency and never converted. The cohort digest binds the totals, counts
 * and as-of time so a paged view and an export of the same cohort can be shown
 * to agree exactly.
 *
 * Disputed and indeterminate states have no source facts in this ledger yet
 * (dispute and provider facts are Feature 19); they are reported as untracked,
 * never as zero, so no screen can imply they were counted.
 */
export interface CurrencyGroup {
  currency: string;
  settled: LedgerMoney;
  approved_adjustments: LedgerMoney;
  net_settled: LedgerMoney;
  pending_adjustments: LedgerMoney;
  disputed: null;
  indeterminate: null;
}

export interface CohortProjection {
  as_of: string;
  source_version: string;
  cohort_digest: string;
  settlement_count: number;
  currency_groups: CurrencyGroup[];
  untracked_states: string[];
}

export interface CohortFilter {
  asOf: Date;
  payerRef?: string;
  /** PAYER-TEXT-4: exact, already trimmed payer text of the settlement. */
  payerText?: string;
  studentId?: string;
}

export function settlementCohortWhere(
  p: FinanceAdjustmentsPrincipal,
  f: CohortFilter,
) {
  return {
    ...leafWhere(p),
    created_at: { lte: f.asOf },
    ...(f.payerRef ? { payer_ref: f.payerRef } : {}),
    ...(f.payerText ? { payer_text: f.payerText } : {}),
    ...(f.studentId ? { student_id: f.studentId } : {}),
  };
}

function correctionWhere(
  p: FinanceAdjustmentsPrincipal,
  f: CohortFilter,
  approved: boolean,
): Prisma.ledger_correctionsWhereInput {
  // PAYER-TEXT-4: a correction counts under its SOURCE's payer, never the one
  // stored on it, so a net total never loses a reversal written under another
  // spelling or payer form. One `source` clause carries both filters; the
  // composite relation binds the source to the same tenant and school.
  const sourcePayer: Prisma.ledger_settlementsWhereInput = {
    ...(f.payerRef ? { payer_ref: f.payerRef } : {}),
    ...(f.payerText ? { payer_text: f.payerText } : {}),
  };
  const base: Prisma.ledger_correctionsWhereInput = {
    ...leafWhere(p),
    created_at: { lte: f.asOf },
    ...(f.payerRef || f.payerText ? { source: { is: sourcePayer } } : {}),
    ...(f.studentId ? { student_id: f.studentId } : {}),
  };
  if (approved) {
    return {
      ...base,
      decision: { is: { decision: 'approved', created_at: { lte: f.asOf } } },
    };
  }
  // Undecided at as-of: no decision yet, or one recorded after the as-of time.
  return {
    ...base,
    OR: [
      { decision: { is: null } },
      { decision: { is: { created_at: { gt: f.asOf } } } },
    ],
  };
}

export async function projectCohort(
  db: Db,
  p: FinanceAdjustmentsPrincipal,
  f: CohortFilter,
): Promise<CohortProjection> {
  const [settled, approved, pending, count] = await Promise.all([
    db.ledger_settlements.groupBy({
      by: ['currency'],
      where: settlementCohortWhere(p, f),
      _sum: { amount_minor: true },
    }),
    db.ledger_corrections.groupBy({
      by: ['currency'],
      where: correctionWhere(p, f, true),
      _sum: { amount_minor: true },
      _count: { _all: true },
    }),
    db.ledger_corrections.groupBy({
      by: ['currency'],
      where: correctionWhere(p, f, false),
      _sum: { amount_minor: true },
      _count: { _all: true },
    }),
    db.ledger_settlements.count({ where: settlementCohortWhere(p, f) }),
  ]);
  const currencies = [
    ...new Set([...settled, ...approved, ...pending].map((r) => r.currency)),
  ].sort();
  const pick = (
    rows: Array<{ currency: string; _sum: { amount_minor: bigint | null } }>,
    c: string,
  ) => rows.find((r) => r.currency === c)?._sum.amount_minor ?? 0n;
  const groups: CurrencyGroup[] = currencies.map((c) => {
    const s = pick(settled, c);
    const a = pick(approved, c);
    return {
      currency: c,
      settled: ledgerMoney(s, c),
      approved_adjustments: ledgerMoney(a, c),
      net_settled: ledgerMoney(s - a, c),
      pending_adjustments: ledgerMoney(pick(pending, c), c),
      disputed: null,
      indeterminate: null,
    };
  });
  const corrections = [...approved, ...pending].reduce(
    (n, r) => n + r._count._all,
    0,
  );
  const sourceVersion = `${count}:${corrections}`;
  const asOf = f.asOf.toISOString();
  const digest = createHash('sha256')
    .update(
      JSON.stringify([
        asOf,
        f.payerRef ?? null,
        f.studentId ?? null,
        sourceVersion,
        groups,
        // Appended only when filtered, so earlier digests keep their bytes.
        ...(f.payerText ? [f.payerText] : []),
      ]),
    )
    .digest('hex');
  return {
    as_of: asOf,
    source_version: sourceVersion,
    cohort_digest: digest,
    settlement_count: count,
    currency_groups: groups,
    untracked_states: ['disputed', 'indeterminate'],
  };
}
