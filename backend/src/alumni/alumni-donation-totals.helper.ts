import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  alumniStudentScopeWhere,
  requireAlumniScope,
} from './alumni-organization-scope.helper';
import {
  UNCONFIGURED_FINANCE_LINK_PORTS,
  type FinanceLinkPorts,
} from './alumni-finance-link.helper';
import {
  isLedgerCorrected,
  reconcileFinanceClaim,
  reconcileFinanceReferences,
} from './alumni-contribution-model-rules.helper';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - ledger-derived donation totals
 * (FR-006, US-44.3, SC-003).
 *
 * A donation total is the sum of exact finance settlements, never of a typed
 * amount. Only a finance family in RECEIVED_SETTLED, inside the caller's
 * tenant and leaf schools, whose settlement resolves through the finance port
 * as `settled`, with a well-formed exact amount, and whose cited allocation,
 * mandate and correction references resolve to the same currency, adds to a
 * total. Totals are grouped by currency and never summed across currencies.
 *
 * Anything else is unproved: it adds nothing, is counted, and the
 * `finance_reference_unreconciled` signal is emitted once per computation. A
 * settlement the ledger reports as reversed or refunded is shown as
 * ledger-corrected; the stored contribution record is never edited here (this
 * module only reads).
 *
 * The finance port stays UNCONFIGURED in this build (no manual-settlement
 * ledger operation exists yet, BP-FIN-MANUAL-SETTLEMENT-001), so every finance
 * claim is unproved and every total is zero until an adapter is approved.
 */

export type DonationTotalsPorts = Pick<
  FinanceLinkPorts,
  'financeSettlement' | 'financeReference'
>;

export const UNCONFIGURED_DONATION_TOTALS_PORTS: DonationTotalsPorts =
  UNCONFIGURED_FINANCE_LINK_PORTS;

/** Keyset page size for the scan (CLAUDE.md: never an unbounded read). */
const PAGE_SIZE = 100;
/** Hard bound on records a single total may cover; beyond it no total is shown. */
export const DONATION_TOTALS_MAX_RECORDS = 5000;

const logger = new Logger('AlumniDonationTotals');

/** Raised before a page past DONATION_TOTALS_MAX_RECORDS enters the totals. */
class DonationTotalsCeilingReached extends Error {
  constructor() {
    super(
      `donation totals exceed the ${DONATION_TOTALS_MAX_RECORDS}-record ceiling`,
    );
  }
}

export interface CurrencyTotal {
  currency: string;
  /** Exact decimal string, at least two decimals. */
  amount: string;
  count: number;
}

export interface LedgerDonationTotals {
  source: 'finance_ledger';
  /** Settled, same-currency, fully reconciled finance records. */
  provedCount: number;
  /** Per-currency totals of the proved records; never summed across currencies. */
  amountsByCurrency: CurrencyTotal[];
  /** Every claim that adds nothing: unreconciled finance plus legacy rows. */
  unprovedCount: number;
  /** Finance records whose settlement or references do not resolve or match. */
  unreconciledCount: number;
  /** Finance records the ledger now reports as reversed or refunded. */
  ledgerCorrectedCount: number;
  /** Legacy typed-amount rows (LEGACY_UNVERIFIED). */
  legacyUnverifiedCount: number;
  /** False when the scope exceeds DONATION_TOTALS_MAX_RECORDS; no total is then shown. */
  complete: boolean;
}

export interface DonationTotalsQuery {
  tenantId: string;
  scope: ActorOrganizationScope | undefined;
  /** School-local calendar year of the receipt (settlement) instant. */
  year?: number;
}

interface FinanceRow {
  id: string;
  finance_settlement_id: string | null;
  restricted_allocation_id: string | null;
  mandate_id: string | null;
  correction_id: string | null;
}

type Verdict =
  | { kind: 'proved'; currency: string; amount: Prisma.Decimal }
  | { kind: 'unreconciled' }
  | { kind: 'ledger_corrected' };

async function evaluate(
  ports: DonationTotalsPorts,
  tenantId: string,
  row: FinanceRow,
): Promise<Verdict> {
  if (!row.finance_settlement_id) return { kind: 'unreconciled' };
  const settlement = await ports.financeSettlement(
    tenantId,
    row.finance_settlement_id,
  );
  if (!settlement) return { kind: 'unreconciled' };
  if (isLedgerCorrected(settlement)) return { kind: 'ledger_corrected' };
  // The settlement's own currency is the claim currency: the link refused any
  // other at write time, and the stored record carries no currency of its own.
  if (!reconcileFinanceClaim(settlement.currency, settlement).proved) {
    return { kind: 'unreconciled' };
  }
  const refIds = [
    row.restricted_allocation_id,
    row.mandate_id,
    row.correction_id,
  ].filter((id): id is string => id !== null);
  const refs = await Promise.all(
    refIds.map((id) => ports.financeReference(tenantId, id)),
  );
  if (!reconcileFinanceReferences(settlement.currency, refs).proved) {
    return { kind: 'unreconciled' };
  }
  return {
    kind: 'proved',
    currency: settlement.currency,
    amount: new Prisma.Decimal(settlement.amount),
  };
}

function receiptYearWhere(
  tenantId: string,
  year: number | undefined,
): Prisma.alumni_contribution_familiesWhereInput {
  if (!year) return {};
  // Compares the stored school-local text of the receipt instant, so no
  // timezone rule is applied here (same rule as the contribution index).
  return {
    alumni_contribution_instants: {
      some: {
        tenant_id: tenantId,
        kind: 'receipt',
        local_value: { gte: `${year}-01-01`, lt: `${year + 1}-01-01` },
      },
    },
  };
}

function legacyWhere(
  query: DonationTotalsQuery,
): Prisma.alumni_contribution_familiesWhereInput {
  const scope = requireAlumniScope(query.scope);
  return {
    tenant_id: query.tenantId,
    family: 'LEGACY_UNVERIFIED',
    // Legacy rows carry no leaf school; their scope is the alumnus's school.
    ...(scope.tenantWide
      ? {}
      : { alumni: { is: alumniStudentScopeWhere(scope) } }),
    ...(query.year
      ? {
          alumni_contributions: {
            is: {
              tenant_id: query.tenantId,
              contribution_date: {
                gte: new Date(`${query.year}-01-01T00:00:00Z`),
                lt: new Date(`${query.year + 1}-01-01T00:00:00Z`),
              },
            },
          },
        }
      : {}),
  };
}

/** Exact decimal text with at least two decimals and the ledger's own precision. */
function exactText(amount: Prisma.Decimal): string {
  return amount.toFixed(Math.max(2, amount.decimalPlaces()));
}

export async function ledgerDonationTotals(
  prisma: PrismaService,
  query: DonationTotalsQuery,
  ports: DonationTotalsPorts = UNCONFIGURED_DONATION_TOTALS_PORTS,
): Promise<LedgerDonationTotals> {
  const scope = requireAlumniScope(query.scope);
  const financeWhere: Prisma.alumni_contribution_familiesWhereInput = {
    tenant_id: query.tenantId,
    family: 'finance',
    state: 'RECEIVED_SETTLED',
    ...(scope.tenantWide
      ? { leaf_organization_id: { not: null } }
      : { leaf_organization_id: { in: scope.organizationIds } }),
    ...receiptYearWhere(query.tenantId, query.year),
  };

  const totals = new Map<string, { amount: Prisma.Decimal; count: number }>();
  let provedCount = 0;
  let unreconciledCount = 0;
  let ledgerCorrectedCount = 0;
  let scanned = 0;
  let complete = true;
  let after: string | undefined;

  try {
    for (;;) {
      const rows: FinanceRow[] =
        await prisma.alumni_contribution_families.findMany({
          where: { ...financeWhere, ...(after ? { id: { gt: after } } : {}) },
          select: {
            id: true,
            finance_settlement_id: true,
            restricted_allocation_id: true,
            mandate_id: true,
            correction_id: true,
          },
          orderBy: { id: 'asc' },
          take: PAGE_SIZE,
        });
      if (rows.length === 0) break;
      if (scanned + rows.length > DONATION_TOTALS_MAX_RECORDS) {
        throw new DonationTotalsCeilingReached();
      }
      scanned += rows.length;
      const verdicts = await Promise.all(
        rows.map((row) => evaluate(ports, query.tenantId, row)),
      );
      for (const verdict of verdicts) {
        if (verdict.kind === 'unreconciled') unreconciledCount += 1;
        else if (verdict.kind === 'ledger_corrected') ledgerCorrectedCount += 1;
        else {
          provedCount += 1;
          const bucket = totals.get(verdict.currency) ?? {
            amount: new Prisma.Decimal(0),
            count: 0,
          };
          totals.set(verdict.currency, {
            amount: bucket.amount.plus(verdict.amount),
            count: bucket.count + 1,
          });
        }
      }
      if (rows.length < PAGE_SIZE) break;
      after = rows[rows.length - 1].id;
    }
  } catch (error) {
    // INV-TRUTH-006: crossing the ceiling is an error, never a truncated
    // total. The documented contract reports it as `complete: false` with no
    // amounts, and the partial per-currency sums are discarded here.
    if (!(error instanceof DonationTotalsCeilingReached)) throw error;
    complete = false;
    totals.clear();
  }

  const legacyUnverifiedCount = await prisma.alumni_contribution_families.count(
    {
      where: legacyWhere(query),
    },
  );

  const unprovedCount =
    unreconciledCount + ledgerCorrectedCount + legacyUnverifiedCount;
  if (unprovedCount > 0) {
    // Production signal (Observability): counts only, no identifiers.
    logger.warn(
      JSON.stringify({
        signal: 'finance_reference_unreconciled',
        unproved_count: unprovedCount,
        ledger_corrected_count: ledgerCorrectedCount,
        legacy_unverified_count: legacyUnverifiedCount,
      }),
    );
  }

  return {
    source: 'finance_ledger',
    provedCount: complete ? provedCount : 0,
    amountsByCurrency: complete
      ? [...totals.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([currency, bucket]) => ({
            currency,
            amount: exactText(bucket.amount),
            count: bucket.count,
          }))
      : [],
    unprovedCount,
    unreconciledCount,
    ledgerCorrectedCount,
    legacyUnverifiedCount,
    complete,
  };
}

/**
 * GET /alumni/donations/stats response shape. The compatibility scalar
 * `totalAmount` is set only when exactly one currency was proved; with more
 * than one it is null (no number means anything across currencies).
 */
export function donationStatsView(totals: LedgerDonationTotals) {
  const single =
    totals.amountsByCurrency.length === 1 ? totals.amountsByCurrency[0] : null;
  return {
    source: totals.source,
    totalDonations: totals.provedCount,
    totalAmount: !totals.complete
      ? null
      : totals.amountsByCurrency.length === 0
        ? '0.00'
        : (single?.amount ?? null),
    currency: single?.currency ?? null,
    mixedCurrency: totals.amountsByCurrency.length > 1,
    amountsByCurrency: totals.amountsByCurrency,
    unprovedCount: totals.unprovedCount,
    unreconciledCount: totals.unreconciledCount,
    ledgerCorrectedCount: totals.ledgerCorrectedCount,
    legacyUnverifiedCount: totals.legacyUnverifiedCount,
    complete: totals.complete,
  };
}
