import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  evaluateCommSignals,
  type CommSignalReading,
} from './comm-signal-catalogue';

/**
 * features/feature-09 FR-026 (AC-011). Measures the outbox signals as platform-wide
 * aggregates for the on-call role: ages only, never a tenant, school, recipient or body
 * value. This is a closed control-plane read (catalogue class: operational aggregate);
 * it returns no row and no identifier, so it carries no tenant predicate by design.
 *
 * - outbox age: oldest queued row that is dispatchable now (a quiet-hours deferral
 *   whose not_before is in the future is waiting by policy, not backlogged)
 * - indeterminate age: per channel class, from the time the row last changed state
 * The untriaged-report signal needs the school calendar (LB-07) to count school
 * days; no calendar source is admitted, so it reads 'unknown'.
 */

const PAID_CHANNELS = ['sms'];

interface AgeRow {
  age_seconds: number | null;
}

async function ageOf(
  prisma: Pick<PrismaService, '$queryRaw'>,
  query: Prisma.Sql,
): Promise<number | null> {
  const rows = await prisma.$queryRaw<AgeRow[]>(query);
  const value = rows[0]?.age_seconds;
  return value === null || value === undefined ? null : Number(value);
}

export async function measureCommOutboxSignals(
  prisma: Pick<PrismaService, '$queryRaw'>,
  now: Date,
): Promise<CommSignalReading[]> {
  const outboxAge = await ageOf(
    prisma,
    Prisma.sql`SELECT EXTRACT(EPOCH FROM (${now}::timestamptz - MIN(created_at)))::float8 AS age_seconds
      FROM public.comm_outbox
     WHERE state = 'queued' AND (not_before IS NULL OR not_before <= ${now})`,
  );
  const paidAge = await ageOf(
    prisma,
    Prisma.sql`SELECT EXTRACT(EPOCH FROM (${now}::timestamptz - MIN(updated_at)))::float8 AS age_seconds
      FROM public.comm_outbox
     WHERE state = 'indeterminate' AND channel IN (${Prisma.join(PAID_CHANNELS)})`,
  );
  const unpaidAge = await ageOf(
    prisma,
    Prisma.sql`SELECT EXTRACT(EPOCH FROM (${now}::timestamptz - MIN(updated_at)))::float8 AS age_seconds
      FROM public.comm_outbox
     WHERE state = 'indeterminate' AND channel NOT IN (${Prisma.join(PAID_CHANNELS)})`,
  );
  // An empty set measures as zero age (nothing waiting), not as unknown.
  return evaluateCommSignals({
    'COMM-SIG-OUTBOX-AGE': outboxAge ?? 0,
    'COMM-SIG-INDETERMINATE-PAID': paidAge ?? 0,
    'COMM-SIG-INDETERMINATE-UNPAID': unpaidAge ?? 0,
    'COMM-SIG-UNTRIAGED-REPORTS': null,
  });
}
