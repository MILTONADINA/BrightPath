import type { Prisma } from '@prisma/client';
import { billingPeriod } from './fee-billing-period.helper';

type Reader = Pick<Prisma.TransactionClient, 'terms' | 'finance_fee_items'>;

/** A school year holds a handful of terms. */
const TERM_CHOICES = 20;

/**
 * features/feature-19 FR-019: a batch of a version holding a per-term or
 * term-bound line is issued for a term, chosen from the version year's terms.
 */
export async function withTermChoices<
  T extends {
    lines: Prisma.JsonValue;
    organization_id: string | null;
    academic_year_id: string;
  },
>(db: Reader, tenantId: string, row: T) {
  const lines = (Array.isArray(row.lines) ? row.lines : []).map(
    (entry) => (entry ?? {}) as Record<string, unknown>,
  );
  const perTerm = lines.some(
    (line) =>
      typeof line.billing_frequency === 'string' &&
      billingPeriod(line.billing_frequency) === 'TERM',
  );
  const itemIds = lines.flatMap((line) =>
    typeof line.fee_item_id === 'string' ? [line.fee_item_id] : [],
  );
  const termBound =
    !perTerm && itemIds.length > 0 && row.organization_id
      ? await db.finance_fee_items.findFirst({
          where: {
            id: { in: itemIds },
            tenant_id: tenantId,
            organization_id: row.organization_id,
            term_id: { not: null },
          },
          select: { id: true },
        })
      : null;
  const required = perTerm || !!termBound;
  const choices = required
    ? await db.terms.findMany({
        where: {
          tenant_id: tenantId,
          academic_year_id: row.academic_year_id,
          // A retired term is history (BM-230); a school calendar is its own.
          retired_at: null,
          OR: [
            { source_calendar_organization_id: null },
            { source_calendar_organization_id: row.organization_id },
          ],
        },
        select: { id: true, name: true },
        orderBy: { number: 'asc' },
        take: TERM_CHOICES,
      })
    : [];
  return { ...row, requires_term: required, term_choices: choices };
}
