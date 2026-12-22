import { PrismaService } from '../../prisma/prisma.service';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';
import { CopyState, RetentionCopy } from './conduct-retention.policy';

/**
 * FR-014 (BP-BLUEPRINT-0743-RETENTION-001): sealing denies ordinary access
 * without pretending the object was deleted. The seal is read from the
 * append-only conduct_retention_runs rows of the item's school: for each copy
 * the latest recorded outcome for the item decides, and a copy whose latest
 * outcome is sealed seals the item for ordinary disclosure and reads. Anything
 * that cannot be interpreted for the item fails closed.
 */
const RUN_PAGE = 100;
const COPIES: readonly RetentionCopy[] = [
  'evidence',
  'projection',
  'export',
  'backup',
];
const STATES: readonly CopyState[] = [
  'purged',
  'retained_held',
  'retained',
  'sealed',
  'exception_backup_pending',
];

export interface StoredRetentionRun {
  outcomes: unknown;
  executed_at: Date;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Runs ordered newest first. Runs sharing an executed_at are read together, so
 * a simultaneous seal is never hidden by an arbitrary order.
 */
export function isSealedForOrdinaryAccess(
  runs: readonly StoredRetentionRun[],
  itemId: string,
  complete: boolean,
): boolean {
  const decided = new Set<string>();
  let i = 0;
  while (i < runs.length) {
    const at = runs[i].executed_at.getTime();
    const seen = new Set<string>();
    for (; i < runs.length && runs[i].executed_at.getTime() === at; i += 1) {
      const outcomes = runs[i].outcomes;
      if (!Array.isArray(outcomes)) return true;
      for (const o of outcomes) {
        if (!isRecord(o)) return true;
        if (o.item_id !== itemId) continue;
        const copy = o.copy as RetentionCopy;
        if (!COPIES.includes(copy)) return true;
        if (decided.has(copy)) continue;
        if (!STATES.includes(o.state as CopyState)) return true;
        if (o.state === 'sealed') return true;
        seen.add(copy);
      }
    }
    seen.forEach((copy) => decided.add(copy));
  }
  // A truncated history can hide an older seal on a copy not yet decided.
  return !complete && decided.size < COPIES.length;
}

/** Refuse ordinary access to a sealed evidence item (422 RETENTION_SEALED). */
export async function assertEvidenceNotSealed(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  itemId: string,
): Promise<void> {
  const runs = await prisma.conduct_retention_runs.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      outcomes: { array_contains: [{ item_id: itemId }] },
    },
    select: { outcomes: true, executed_at: true },
    orderBy: { executed_at: 'desc' },
    take: RUN_PAGE,
  });
  runConductGate(() => {
    if (isSealedForOrdinaryAccess(runs, itemId, runs.length < RUN_PAGE)) {
      throw new ConductGateError(
        'RETENTION_SEALED',
        'The evidence item is sealed; ordinary access is denied',
      );
    }
  });
}
