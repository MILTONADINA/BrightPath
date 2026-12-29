import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import {
  reconcileAfterRestore,
  type PostRestoreReconciliation,
  type ProviderEffectLookup,
  type RestoredEffect,
} from './backup-effect-reconciliation.helper';
import {
  isInternalOnlyOperation,
  resolveOperationForRoute,
} from '../common/resilience/operation-retry-policy.helper';

/**
 * Feature 81 FR-001 / US-81.1 (BP-BLUEPRINT-0436-AC-001): after a tenant
 * restore COMMITS, every effect committed after the snapshot instant is
 * reconciled against its original idempotency identity through the
 * ProviderEffectLookup port. Nothing here can send a provider effect.
 *
 * Effect ledger: the retained `idempotency_keys` records (the original
 * idempotency identity of every keyed mutation), which a restore keeps by
 * design. A record whose route the operation catalogue declares internal-only
 * (READ / IDEMPOTENT_INTERNAL) is rewound by the restore itself and skipped;
 * every other record, undeclared ones included, is treated as a possibly
 * completed external effect (deny-by-default).
 *
 * The report never reads as complete when it is not: an unreadable ledger, a
 * truncated read or a snapshot older than the ledger retention makes
 * `complete` false and names the reason.
 */

export const PROVIDER_EFFECT_LOOKUP = Symbol('PROVIDER_EFFECT_LOOKUP');

/**
 * Sandbox binding: no live provider adapter is configured, so every lookup
 * answers "provider not queryable" and every effect stays INDETERMINATE.
 */
export class UnconfiguredProviderEffectLookup implements ProviderEffectLookup {
  findByIdempotencyKeys(): Promise<null> {
    return Promise.resolve(null);
  }
}

/** Bounded ledger read (one page; more than this is reported truncated). */
export const RESTORE_RECONCILE_LEDGER_LIMIT = 100;

/**
 * Mirrors IdempotencyInterceptor.DONE_TTL_MS: completed records are reaped
 * after 24 h, so effects older than that are no longer in the ledger.
 */
export const IDEMPOTENCY_LEDGER_RETENTION_MS = 24 * 60 * 60 * 1000;

export type ReconcileIncompleteReason =
  | 'invalid_snapshot_instant'
  | 'ledger_unavailable'
  | 'ledger_truncated'
  | 'snapshot_before_ledger_retention'
  | 'provider_lookup_failed';

export interface RestoreReconciliationReport {
  snapshotAt: string | null;
  complete: boolean;
  incompleteReasons: ReconcileIncompleteReason[];
  /** Ledger records committed after the snapshot instant (all classes). */
  committedAfterSnapshot: number;
  /** Of those, records declared internal-only and rewound by the restore. */
  internalOnly: number;
  reconciled: { count: number; keys: string[] };
  indeterminate: { count: number; keys: string[] };
  /** Always zero: the reconciliation path has no send capability. */
  reissued: 0;
}

type LedgerRow = {
  key: string;
  method: string;
  path: string;
  created_at: Date;
};

const logger = new Logger('BackupRestoreReconcile');

async function readLedger(
  prisma: PrismaService,
  tenantId: string,
  snapshotAt: Date,
): Promise<LedgerRow[] | null> {
  try {
    // Tenant-wide by construction: the restore ceremony requires a
    // tenant-wide organization scope (controller), and idempotency_keys has
    // no school column. Only completed 2xx records are committed effects.
    return await prisma.idempotency_keys.findMany({
      where: {
        tenant_id: tenantId,
        created_at: { gt: snapshotAt },
        status_code: { gte: 200, lt: 300 },
      },
      select: { key: true, method: true, path: true, created_at: true },
      orderBy: [{ created_at: 'asc' }, { key: 'asc' }],
      take: RESTORE_RECONCILE_LEDGER_LIMIT + 1,
    });
  } catch {
    logger.warn('Post-restore effect ledger could not be read');
    return null;
  }
}

function summarise(
  out: PostRestoreReconciliation,
): Pick<RestoreReconciliationReport, 'reconciled' | 'indeterminate'> {
  const reconciled = out.results.filter((r) => r.state === 'RECONCILED');
  const indeterminate = out.results.filter((r) => r.state === 'INDETERMINATE');
  return {
    reconciled: {
      count: reconciled.length,
      keys: reconciled.map((r) => r.idempotencyKey),
    },
    indeterminate: {
      count: indeterminate.length,
      keys: indeterminate.map((r) => r.idempotencyKey),
    },
  };
}

export async function reconcileRestoredEffects(
  prisma: PrismaService,
  lookup: ProviderEffectLookup | null,
  tenantId: string,
  snapshotInstant: string,
  now: Date = new Date(),
): Promise<RestoreReconciliationReport> {
  requireTenantId(tenantId);
  const empty = { count: 0, keys: [] as string[] };
  const snapshotAt = new Date(snapshotInstant);
  if (Number.isNaN(snapshotAt.getTime())) {
    return {
      snapshotAt: null,
      complete: false,
      incompleteReasons: ['invalid_snapshot_instant'],
      committedAfterSnapshot: 0,
      internalOnly: 0,
      reconciled: empty,
      indeterminate: empty,
      reissued: 0,
    };
  }
  const reasons: ReconcileIncompleteReason[] = [];
  if (now.getTime() - snapshotAt.getTime() > IDEMPOTENCY_LEDGER_RETENTION_MS) {
    reasons.push('snapshot_before_ledger_retention');
  }
  const rows = await readLedger(prisma, tenantId, snapshotAt);
  if (rows === null) reasons.push('ledger_unavailable');
  const page = (rows ?? []).slice(0, RESTORE_RECONCILE_LEDGER_LIMIT);
  if ((rows ?? []).length > RESTORE_RECONCILE_LEDGER_LIMIT)
    reasons.push('ledger_truncated');

  const candidates: RestoredEffect[] = [];
  let internalOnly = 0;
  for (const row of page) {
    const policy = resolveOperationForRoute(row.method, row.path);
    if (isInternalOnlyOperation(policy)) {
      internalOnly += 1;
      continue;
    }
    candidates.push({
      operationId:
        policy?.operationId ?? `UNDECLARED:${row.method.toUpperCase()}`,
      idempotencyKey: row.key,
      committedAt: row.created_at,
      localState: 'COMMITTED',
    });
  }

  let out: PostRestoreReconciliation;
  try {
    out = await reconcileAfterRestore(tenantId, snapshotAt, candidates, lookup);
  } catch {
    // A failing adapter is an unreachable provider: nothing is matched and
    // nothing is re-sent; every candidate stays INDETERMINATE.
    logger.warn(
      'Provider effect lookup failed during post-restore reconciliation',
    );
    reasons.push('provider_lookup_failed');
    out = await reconcileAfterRestore(tenantId, snapshotAt, candidates, null);
  }

  return {
    snapshotAt: snapshotAt.toISOString(),
    complete: reasons.length === 0,
    incompleteReasons: reasons,
    committedAfterSnapshot: page.length,
    internalOnly,
    ...summarise(out),
    reissued: 0,
  };
}
