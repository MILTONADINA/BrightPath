import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  EXIT_PRESERVED_OPERATIONS,
  EXIT_WORK_ITEM_KINDS,
  type ExitWorkItemKind,
} from '../common/capabilities/principal-capabilities.capabilities';
import { revokeAllUserSessions } from './session-tracking.helper';
import {
  createPrismaGrantStore,
  type GrantClient,
  type GrantRecord,
  type GrantStore,
} from './principal-grant.store';
import {
  applyNarrowing,
  applyRevocation,
} from './principal-grant-transition.helper';

/**
 * Scheduled staff exit fence (FEATURE-30 FR-013, FR-017). Hiring and exit are
 * HR facts owned elsewhere; this only fences grants and sessions at the
 * effective boundary. Employment, academic and financial history is never
 * touched. Each work item carries its own state so an interrupted run resumes
 * item by item and every item is reported separately.
 */

export type ExitItemState =
  'PENDING' | 'DONE' | 'FAILED' | 'PRESERVED' | 'OPEN_ELSEWHERE';

/** Initial state: grants and sessions are fenced here; the rest is reported, not done here. */
export const EXIT_ITEM_INITIAL_STATE: Record<ExitWorkItemKind, ExitItemState> =
  {
    GRANTS: 'PENDING',
    SESSIONS: 'PENDING',
    ASSETS: 'OPEN_ELSEWHERE',
    HANDOVER: 'OPEN_ELSEWHERE',
    RETENTION: 'OPEN_ELSEWHERE',
    PAYROLL_RECOVERY: 'PRESERVED',
  };

type ExitClient = GrantClient;

/** Deterministic UUID-shaped intent so a resumed run replays instead of duplicating. */
export function derivedIntentId(...parts: string[]): string {
  const h = createHash('sha256').update(parts.join('|')).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Splits one live grant into what the exit removes and what it must keep. */
export function exitDisposition(
  grant: GrantRecord,
): 'REVOKE' | 'KEEP' | 'NARROW' {
  const kept = grant.operations.filter((o) => EXIT_PRESERVED_OPERATIONS.has(o));
  if (kept.length === 0) return 'REVOKE';
  return kept.length === grant.operations.length ? 'KEEP' : 'NARROW';
}

/** Fences every live grant of the principal at the fence's school. */
export async function fenceGrants(
  store: GrantStore,
  fence: {
    id: string;
    tenant_id: string;
    organization_id: string;
    principal_id: string;
    created_by: string;
  },
  now: Date,
): Promise<number> {
  const live = await store.findLiveGrants({
    tenantId: fence.tenant_id,
    principalId: fence.principal_id,
    organizationId: fence.organization_id,
    at: now,
  });
  let fenced = 0;
  for (const grant of live.filter(
    (g) => g.organization_id === fence.organization_id,
  )) {
    const disposition = exitDisposition(grant);
    if (disposition === 'KEEP') continue;
    const intentId = derivedIntentId(
      'exit',
      fence.id,
      grant.id,
      String(grant.version),
    );
    if (await store.findEventByIntent(fence.tenant_id, intentId)) continue;
    const input = {
      tenantId: fence.tenant_id,
      actorId: fence.created_by,
      grant,
      expectedVersion: grant.version,
      intentId,
      digest: intentId.replace(/-/g, '').padEnd(64, '0'),
      reason: 'EXIT_FENCE',
      now,
    };
    if (disposition === 'REVOKE') {
      await applyRevocation(store, input, now);
    } else {
      await applyNarrowing(store, input, {
        operations: grant.operations.filter((o) =>
          EXIT_PRESERVED_OPERATIONS.has(o),
        ),
        effective_at: now,
      });
    }
    fenced += 1;
  }
  return fenced;
}

async function setItem(
  client: Prisma.TransactionClient,
  fence: { id: string; tenant_id: string; organization_id: string },
  kind: ExitWorkItemKind,
  state: ExitItemState,
  detail: string | null,
): Promise<void> {
  await client.access_exit_work_items.updateMany({
    where: {
      fence_id: fence.id,
      tenant_id: fence.tenant_id,
      organization_id: fence.organization_id,
      kind,
    },
    data: { state, detail, updated_at: new Date() },
  });
}

/**
 * Runs the due work items of one fence. Grants and sessions each commit in
 * their own transaction so a failure in one leaves the other's state intact.
 */
export async function runExitFence(
  prisma: ExitClient,
  fence: {
    id: string;
    tenant_id: string;
    organization_id: string;
    principal_id: string;
    created_by: string;
    effective_at: Date;
  },
  now: Date,
  storeFor: (
    tx: Prisma.TransactionClient,
  ) => GrantStore = createPrismaGrantStore,
): Promise<{ due: boolean; items: Record<string, string> }> {
  if (now.getTime() < fence.effective_at.getTime())
    return { due: false, items: {} };
  const items = await prisma.access_exit_work_items.findMany({
    where: {
      fence_id: fence.id,
      tenant_id: fence.tenant_id,
      organization_id: fence.organization_id,
    },
    take: EXIT_WORK_ITEM_KINDS.length,
  });
  const pending = new Set(
    items
      .filter((i) => i.state === 'PENDING' || i.state === 'FAILED')
      .map((i) => i.kind),
  );
  const run = async (fn: (tx: Prisma.TransactionClient) => Promise<void>) => {
    const open = prisma.$transaction as
      | ((f: (tx: Prisma.TransactionClient) => Promise<void>) => Promise<void>)
      | undefined;
    return typeof open === 'function' ? open.call(prisma, fn) : fn(prisma);
  };
  let grantsDone = !pending.has('GRANTS');
  if (pending.has('GRANTS')) {
    try {
      await run(async (tx) => {
        const fenced = await fenceGrants(storeFor(tx), fence, now);
        await setItem(tx, fence, 'GRANTS', 'DONE', `FENCED_${fenced}`);
      });
      grantsDone = true;
    } catch {
      await setItem(prisma, fence, 'GRANTS', 'FAILED', 'RETRY');
    }
  }
  if (pending.has('SESSIONS') && !grantsDone) {
    // Counting remaining grants before this school's are fenced would keep the
    // sessions alive for good; the item waits and resumes with the grants item.
    await setItem(prisma, fence, 'SESSIONS', 'PENDING', 'WAITING_FOR_GRANTS');
  } else if (pending.has('SESSIONS')) {
    try {
      await run(async (tx) => {
        // A role grant revoked by BP-GRANT-REVOKE-001 keeps status ACTIVE (its
        // revocation is an append-only fact), so it must not keep sessions alive.
        const live = await tx.access_grants.findMany({
          where: {
            tenant_id: fence.tenant_id,
            principal_id: fence.principal_id,
            status: 'ACTIVE',
            OR: [{ effective_to: null }, { effective_to: { gt: now } }],
          },
          select: { id: true },
          take: 1000, // one principal's grants in one tenant; bounded
        });
        const revoked = live.length
          ? await tx.access_grant_revocations.findMany({
              where: {
                tenant_id: fence.tenant_id,
                grant_id: { in: live.map((g) => g.id) },
              },
              select: { grant_id: true },
              take: live.length, // at most one revocation fact per live grant (unique grant_id)
            })
          : [];
        const remaining = live.length - revoked.length;
        // Sessions are tenant-wide; another school's live grant keeps them, and
        // the fenced grants already deny at this school's next boundary.
        if (remaining === 0) {
          await revokeAllUserSessions(tx as never, fence.principal_id, {
            tenantId: fence.tenant_id,
            now,
            transactionClient: true,
          });
        }
        await setItem(
          tx,
          fence,
          'SESSIONS',
          'DONE',
          remaining === 0 ? 'SESSIONS_REVOKED' : 'OTHER_SCHOOL_GRANTS_REMAIN',
        );
      });
    } catch {
      await setItem(prisma, fence, 'SESSIONS', 'FAILED', 'RETRY');
    }
  }
  const after = await prisma.access_exit_work_items.findMany({
    where: {
      fence_id: fence.id,
      tenant_id: fence.tenant_id,
      organization_id: fence.organization_id,
    },
    take: EXIT_WORK_ITEM_KINDS.length,
  });
  return {
    due: true,
    items: Object.fromEntries(after.map((i) => [i.kind, i.state])),
  };
}
