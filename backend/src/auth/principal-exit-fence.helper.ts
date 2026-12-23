import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  EXIT_PRESERVED_OPERATIONS,
  EXIT_WORK_ITEM_KINDS,
  type ExitWorkItemKind,
} from '../common/capabilities/principal-capabilities.capabilities';
import {
  endNominations,
  isApproverNomination,
} from '../approver-grants/approver-grants-ending.helper';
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

/** The store's own list page. */
const EXIT_LIST_PAGE = 100;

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

/** The row cap of the store's live-grant read. */
const EXIT_GRANT_CAP = 200;

/** Every grant row of the leaver at the fence's school, page by page. */
async function schoolGrantRows(
  store: GrantStore,
  fence: {
    tenant_id: string;
    organization_id: string;
    principal_id: string;
  },
): Promise<GrantRecord[]> {
  const rows: GrantRecord[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await store.listGrants({
      tenantId: fence.tenant_id,
      organizationId: fence.organization_id,
      principalId: fence.principal_id,
      cursor,
      take: EXIT_LIST_PAGE,
    });
    rows.push(...page);
    if (page.length < EXIT_LIST_PAGE) return rows;
    cursor = page[page.length - 1].id;
  }
}

/**
 * The grants this run of the fence has to end. A withdrawn nomination keeps
 * status ACTIVE and so fills the capped read, on this run and every later one
 * (FEATURE-30 FR-036), so a cut read is never acted on: every row of the school
 * is read, and the cap limits how many of the grants still to end one run takes.
 * A run that ends them leaves the next run fewer.
 */
async function fenceableGrants(
  store: GrantStore,
  fence: {
    tenant_id: string;
    organization_id: string;
    principal_id: string;
  },
  now: Date,
): Promise<{ grants: GrantRecord[]; complete: boolean }> {
  const capped = await store.findLiveGrantSet({
    tenantId: fence.tenant_id,
    principalId: fence.principal_id,
    organizationId: fence.organization_id,
    at: now,
  });
  if (capped.complete) return capped;
  const toEnd = (await schoolGrantRows(store, fence)).filter(
    (g) =>
      g.status === 'ACTIVE' &&
      g.effective_from <= now &&
      (g.effective_to === null || g.effective_to > now) &&
      !isApproverNomination(g.operations) &&
      exitDisposition(g) !== 'KEEP',
  );
  return {
    grants: toEnd.slice(0, EXIT_GRANT_CAP),
    complete: toEnd.length <= EXIT_GRANT_CAP,
  };
}

/**
 * Fences every live grant of the principal at the fence's school that one
 * (capped) read returned. `complete` is false when that read hit its cap: the
 * grants it saw are fenced, but "every live grant is fenced" is not proven.
 */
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
): Promise<{ fenced: number; complete: boolean }> {
  const { grants: live, complete } = await fenceableGrants(store, fence, now);
  let fenced = 0;
  // A nomination is append-only: endExitNominations ends it, never this loop.
  for (const grant of live.filter(
    (g) =>
      g.organization_id === fence.organization_id &&
      !isApproverNomination(g.operations),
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
  return { fenced, complete };
}

/** Whether the leaver has any nomination row at the fence's school. */
async function holdsNomination(
  store: GrantStore,
  fence: Parameters<typeof fenceGrants>[1],
): Promise<boolean> {
  const rows = await schoolGrantRows(store, fence);
  return rows.some((grant) => isApproverNomination(grant.operations));
}

/**
 * Ends the leaver's school-named nominations at the fence's school, live and
 * scheduled, by appending a revocation (FEATURE-30 FR-025). Already ended ones
 * are left alone, so a resumed run is safe. Returns how many it ended.
 */
async function endExitNominations(
  tx: Prisma.TransactionClient,
  store: GrantStore,
  fence: Parameters<typeof fenceGrants>[1],
): Promise<number> {
  if (!(await holdsNomination(store, fence))) return 0;
  const { ended } = await endNominations(tx, {
    tenantId: fence.tenant_id,
    personId: fence.principal_id,
    actorId: fence.created_by,
    organizationId: fence.organization_id,
    reason: 'EXIT_FENCE',
    intent: (grant) => {
      const intentId = derivedIntentId(
        'exit',
        fence.id,
        grant.id,
        String(grant.version),
      );
      return {
        intentId,
        digest: intentId.replace(/-/g, '').padEnd(64, '0'),
      };
    },
  });
  return ended.length;
}

/**
 * Live, unrevoked grants the principal still holds anywhere in the tenant,
 * counted by the database over the whole set (INV-TRUTH-004): a capped read
 * could revoke sessions while a grant past the cap is still live. A missing
 * aggregate row throws, so the item fails and retries rather than deciding.
 */
export async function countUnrevokedLiveGrants(
  tx: Prisma.TransactionClient,
  fence: { tenant_id: string; principal_id: string },
  now: Date,
): Promise<number> {
  const rows = await tx.$queryRaw<Array<{ remaining: bigint }>>`
    SELECT count(*)::bigint AS remaining
      FROM public.access_grants g
     WHERE g.tenant_id = ${fence.tenant_id}::uuid
       AND g.principal_id = ${fence.principal_id}::uuid
       AND g.status = 'ACTIVE'
       AND (g.effective_to IS NULL OR g.effective_to > ${now})
       AND NOT EXISTS (
             SELECT 1
               FROM public.access_grant_revocations r
              WHERE r.tenant_id = ${fence.tenant_id}::uuid
                AND r.grant_id = g.id
           )`;
  if (rows.length !== 1) {
    throw new Error('live grant count unavailable');
  }
  return Number(rows[0].remaining);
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
      let complete = false;
      await run(async (tx) => {
        const store = storeFor(tx);
        const nominations = await endExitNominations(tx, store, fence);
        const read = await fenceGrants(store, fence, now);
        complete = read.complete;
        const fenced = read.fenced + nominations;
        // The exit proceeds only on a complete read: the fenced grants commit,
        // the item stays retryable and the sessions item keeps waiting.
        await setItem(
          tx,
          fence,
          'GRANTS',
          complete ? 'DONE' : 'FAILED',
          complete ? `FENCED_${fenced}` : 'INCOMPLETE_READ',
        );
      });
      grantsDone = complete;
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
        const remaining = await countUnrevokedLiveGrants(tx, fence, now);
        // Sessions are tenant-wide; another school's live grant keeps them, and
        // the fenced grants already deny at this school's next boundary.
        if (remaining === 0) {
          await revokeAllUserSessions(tx, fence.principal_id, {
            tenantId: fence.tenant_id,
            now,
            transactionClient: true,
            custodyActor: 'SERVER_POLICY',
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
