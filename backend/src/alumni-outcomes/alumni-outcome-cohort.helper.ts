import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniOutcomesContext } from './alumni-outcomes-scope.helper';

/** Hard bound on one cohort's materialized member ids (no unbounded scan). */
export const MAX_COHORT_MEMBERS = 50_000;
const CHUNK = 5_000;

export interface CohortSelection {
  graduation_year_from: number;
  graduation_year_to: number;
}

/**
 * Members of a cohort: alumni of this tenant whose student record belongs to
 * the leaf school, graduating in the selected years. Ids only, bounded.
 */
export async function selectCohortMemberIds(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  selection: CohortSelection,
): Promise<string[]> {
  const rows = await prisma.alumni.findMany({
    where: {
      tenant_id: ctx.tenantId,
      students: { is: { organization_id: ctx.organizationId } },
      graduation_year: {
        gte: selection.graduation_year_from,
        lte: selection.graduation_year_to,
      },
    },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: MAX_COHORT_MEMBERS + 1,
  });
  if (rows.length > MAX_COHORT_MEMBERS) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'The cohort exceeds the bounded size; narrow the selection.',
    );
  }
  return rows.map((r) => r.id);
}

/** Order-independent digest of the member set; stores no person id. */
export function memberDigest(ids: readonly string[]): string {
  const sorted = [...ids].sort();
  return createHash('sha256').update(sorted.join('\n')).digest('hex');
}

/** Splits an id list so no query carries an unbounded IN list. */
export function chunkIds(ids: readonly string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i += CHUNK) out.push(ids.slice(i, i + CHUNK));
  return out;
}

/** Granted members holding a current employment record. */
export async function countEmployed(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  grantedIds: readonly string[],
): Promise<number> {
  let employed = 0;
  for (const chunk of chunkIds(grantedIds)) {
    const rows = await prisma.alumni_employment.groupBy({
      by: ['alumni_id'],
      where: {
        tenant_id: ctx.tenantId,
        alumni_id: { in: chunk },
        is_current: true,
      },
    });
    employed += rows.length;
  }
  return employed;
}

/** Industry counts from members with the separate industry grant only. */
export async function countIndustries(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  grantedIds: readonly string[],
): Promise<{ key: string; count: number }[]> {
  const totals = new Map<string, Set<string>>();
  for (const chunk of chunkIds(grantedIds)) {
    const rows = await prisma.alumni_employment.findMany({
      where: {
        tenant_id: ctx.tenantId,
        alumni_id: { in: chunk },
        is_current: true,
        industry: { not: null },
      },
      select: { alumni_id: true, industry: true },
      take: chunk.length * 4,
    });
    for (const r of rows) {
      const key = (r.industry ?? '').trim().toLowerCase();
      if (!key) continue;
      const set = totals.get(key) ?? new Set<string>();
      set.add(r.alumni_id);
      totals.set(key, set);
    }
  }
  return [...totals.entries()].map(([key, set]) => ({ key, count: set.size }));
}

export function assertCohortUnchanged(stored: string, current: string): void {
  if (stored !== current) {
    throw new DomainException(
      ErrorCode.ALUMNI_COHORT_DIGEST_MISMATCH,
      'The cohort changed since it was frozen; freeze a new cohort and re-run.',
    );
  }
}
