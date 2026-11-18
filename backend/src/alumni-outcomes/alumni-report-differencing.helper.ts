import { Prisma } from '@prisma/client';
import {
  AlumniOutcomesContext,
  leafWhere,
  recordAlumniOutcomesSignal,
} from './alumni-outcomes-scope.helper';

/**
 * FR-017. Report and geography reads are rate-limited per verified principal
 * on the shared PostgresThrottlerStorage (provisional 20 per principal per
 * minute, LB-34 calibrates). AppThrottlerGuard keys the tracker on the
 * verified JWT `sub`, so the override below is per principal.
 */
export const ALUMNI_REPORT_THROTTLE = {
  long: { limit: 20, ttl: 60_000 },
} as const;

export const DIFFERENCING_WINDOW_MS = 24 * 60 * 60 * 1000;

export type AlumniReportClass = 'EMPLOYMENT' | 'GEOGRAPHY';

export interface ReportReadRecord {
  base_digest: string;
  filter_digest: string;
}

/**
 * Differencing: one principal reading the SAME base population through
 * different filters (overlapping cohorts) within 24 hours can subtract one
 * result from another. Any such pair is counted; detection signals, it does
 * not deny (the minimum-cohort rule already applies to each result).
 */
export function differencingSuspected(
  prior: readonly ReportReadRecord[],
  current: ReportReadRecord,
): boolean {
  return prior.some(
    (r) =>
      r.base_digest === current.base_digest &&
      r.filter_digest !== current.filter_digest,
  );
}

type ReadsDb = Pick<Prisma.TransactionClient, 'alumni_report_reads'>;

/**
 * Records the read (digests only, no values) and emits
 * alumni_report_differencing_suspected_total when a differencing pair exists.
 * Bounded: looks at no more than 200 prior reads of the window.
 */
export async function trackReportRead(
  db: ReadsDb,
  ctx: AlumniOutcomesContext,
  reportClass: AlumniReportClass,
  current: ReportReadRecord,
  now: Date = new Date(),
): Promise<boolean> {
  const since = new Date(now.getTime() - DIFFERENCING_WINDOW_MS);
  const prior = await db.alumni_report_reads.findMany({
    where: {
      ...leafWhere(ctx),
      principal_id: ctx.actorId,
      report_class: reportClass,
      base_digest: current.base_digest,
      created_at: { gte: since },
    },
    select: { base_digest: true, filter_digest: true },
    orderBy: { created_at: 'desc' },
    take: 200,
  });
  await db.alumni_report_reads.create({
    data: {
      ...leafWhere(ctx),
      principal_id: ctx.actorId,
      report_class: reportClass,
      base_digest: current.base_digest,
      filter_digest: current.filter_digest,
      created_at: now,
    },
  });
  const suspected = differencingSuspected(prior, current);
  if (suspected) {
    recordAlumniOutcomesSignal(
      'alumni_report_differencing_suspected_total',
      reportClass,
    );
  }
  return suspected;
}
