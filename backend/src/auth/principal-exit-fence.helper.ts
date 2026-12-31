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
import { isSchoolCapability } from './role-grants/school-capability.catalogue';
import { revokeAllUserSessions } from './session-tracking.helper';
import {
  createPrismaGrantStore,
  type GrantClient,
  type GrantRecord,
  type GrantStore,
} from './principal-grant.store';
import {
  applyRevocation,
  derivedIntentId,
  narrowToPreserved,
} from './principal-grant-transition.helper';
import { assertAdministratorRemovable } from './principal-exit-role-grants.helper';
import { lockSchoolGrants } from './role-grants/role-grant-rules.helper';
import { DomainException } from '../common/errors/domain.exception';

export { derivedIntentId };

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
/** The two removal steps of the GRANTS item page every row of the leaver: the
 * client's 5 s default would roll a large one back on every retry. */
const EXIT_TRANSACTION_TIMEOUT_MS = 60_000;

/** Splits one live grant into what the exit removes and what it must keep. */
export function exitDisposition(
  grant: GrantRecord & { role?: string | null },
): 'REVOKE' | 'KEEP' | 'NARROW' {
  // A named school capability (no role, one catalogued id) ends at exit, a
  // preserved id included (FR-085). A role grant is split as before.
  if (
    !grant.role &&
    grant.operations.length === 1 &&
    isSchoolCapability(grant.operations[0])
  )
    return 'REVOKE';
  const kept = grant.operations.filter((o) => EXIT_PRESERVED_OPERATIONS.has(o));
  if (kept.length === 0) return 'REVOKE';
  return kept.length === grant.operations.length ? 'KEEP' : 'NARROW';
}

/**
 * Every grant row of the leaver at the fence's school, one page at a time. The
 * rows are never held all at once and never cut short: a cap would leave the
 * grants past it alive, and failing at one would mean the exit never runs
 * (FEATURE-30 FR-036, INV-TRUTH-006). Ending a row keeps its id, so the keyset
 * stays stable while the caller writes.
 */
async function* schoolGrantPages(
  store: GrantStore,
  fence: {
    tenant_id: string;
    organization_id: string;
    principal_id: string;
  },
): AsyncGenerator<GrantRecord[]> {
  let cursor: string | undefined;
  for (;;) {
    const page = await store.listGrants({
      tenantId: fence.tenant_id,
      organizationId: fence.organization_id,
      principalId: fence.principal_id,
      cursor,
      take: EXIT_LIST_PAGE,
    });
    yield page;
    if (page.length < EXIT_LIST_PAGE) return;
    cursor = page[page.length - 1].id;
  }
}

/** Unended at the fence's school, started or not, and something the exit ends.
 * A nomination is append-only: endExitNominations ends it, never this loop. */
function toEnd(grant: GrantRecord, school: string, now: Date): boolean {
  return (
    grant.organization_id === school &&
    grant.status === 'ACTIVE' &&
    (grant.effective_to === null || grant.effective_to > now) &&
    !isApproverNomination(grant.operations) &&
    exitDisposition(grant) !== 'KEEP'
  );
}

/** Which of the leaver's grants a caller of the fence ends itself. */
type Covers = (grant: GrantRecord & { role?: string | null }) => boolean;

/** Throws unless nothing is left that the exit had to end. */
async function assertNothingLeft(
  store: GrantStore,
  fence: Parameters<typeof schoolGrantPages>[1] & { organization_id: string },
  now: Date,
  covers: Covers,
): Promise<void> {
  for await (const page of schoolGrantPages(store, fence))
    if (
      page.some((row) => covers(row) && toEnd(row, fence.organization_id, now))
    )
      throw new Error('a grant the exit had to end is still unended');
}

/**
 * Ends every unended grant of the principal at the fence's school, the ones
 * scheduled for later included. It runs in the caller's transaction, under the
 * person's duty lock so that no grant writer adds one meanwhile, and returns
 * only when none is left.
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
  covers: Covers,
): Promise<number> {
  let fenced = 0;
  await store.lockPerson(fence.tenant_id, fence.principal_id);
  for await (const page of schoolGrantPages(store, fence)) {
    for (const grant of page.filter(
      (row) => covers(row) && toEnd(row, fence.organization_id, now),
    )) {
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
      if (exitDisposition(grant) === 'REVOKE') {
        await applyRevocation(store, input, now);
      } else {
        await narrowToPreserved(
          store,
          input,
          grant.operations.filter((o) => EXIT_PRESERVED_OPERATIONS.has(o)),
        );
      }
      fenced += 1;
    }
  }
  await assertNothingLeft(store, fence, now, covers);
  return fenced;
}

const isAdministrator = (row: GrantRecord & { role?: string | null }) =>
  row.role === 'school_administrator';

/** Whether the fence's creator may end the administrator grant, by both rules. */
async function mayEndAdministrator(
  tx: Prisma.TransactionClient,
  fence: Parameters<typeof fenceGrants>[1],
  now: Date,
): Promise<boolean> {
  try {
    await assertAdministratorRemovable(tx, {
      tenantId: fence.tenant_id,
      organizationId: fence.organization_id,
      principalId: fence.principal_id,
      actorId: fence.created_by,
      now,
    });
    return true;
  } catch (error) {
    // A refusal of either rule; a failed read must still fail the step.
    if (error instanceof DomainException) return false;
    throw error;
  }
}

/**
 * Whether the leaver holds an administrator grant here that this exit may not
 * end. It takes the school lock first, as every grant writer does.
 */
async function administratorHeld(
  tx: Prisma.TransactionClient,
  store: GrantStore,
  fence: Parameters<typeof fenceGrants>[1],
  now: Date,
): Promise<boolean> {
  for await (const page of schoolGrantPages(store, fence))
    if (
      page.some(
        (row) => isAdministrator(row) && toEnd(row, fence.organization_id, now),
      )
    ) {
      await lockSchoolGrants(tx, fence.tenant_id, fence.organization_id);
      return !(await mayEndAdministrator(tx, fence, now));
    }
  return false;
}

/** Whether the leaver has any nomination row at the fence's school. */
async function holdsNomination(
  store: GrantStore,
  fence: Parameters<typeof fenceGrants>[1],
): Promise<boolean> {
  for await (const page of schoolGrantPages(store, fence))
    if (page.some((grant) => isApproverNomination(grant.operations)))
      return true;
  return false;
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
  return ended;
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
  const run = async (
    fn: (tx: Prisma.TransactionClient) => Promise<void>,
    timeout?: number,
  ) => {
    const open = prisma.$transaction as
      | ((
          f: (tx: Prisma.TransactionClient) => Promise<void>,
          options?: { timeout: number },
        ) => Promise<void>)
      | undefined;
    if (typeof open !== 'function') return fn(prisma);
    return open.call(prisma, fn, timeout ? { timeout } : undefined);
  };
  /** One removal step in its own transaction: how many it ended, or null. */
  const step = async (
    fn: (tx: Prisma.TransactionClient) => Promise<number>,
  ): Promise<number | null> => {
    let ended = 0;
    try {
      await run(async (tx) => {
        ended = await fn(tx);
      }, EXIT_TRANSACTION_TIMEOUT_MS);
      return ended;
    } catch {
      return null;
    }
  };
  let grantsEnded = !pending.has('GRANTS');
  let nominationsLeft = false;
  let held = false;
  if (pending.has('GRANTS')) {
    // Grants first, nominations apart: what one cannot do never undoes or
    // holds back the other. The item is DONE only when both are.
    const grants = await step(async (tx) => {
      const store = storeFor(tx);
      held = await administratorHeld(tx, store, fence, now);
      // Everything else ends; only a held administrator grant is left.
      return fenceGrants(
        store,
        fence,
        now,
        (grant) => !(held && isAdministrator(grant)),
      );
    });
    const named = await step((tx) =>
      endExitNominations(tx, storeFor(tx), fence),
    );
    grantsEnded = grants !== null;
    nominationsLeft = named === null;
    held = held && grantsEnded;
    const done = grants !== null && named !== null && !held;
    await setItem(
      prisma,
      fence,
      'GRANTS',
      done ? 'DONE' : 'FAILED',
      done ? `FENCED_${grants + named}` : held ? 'ADMINISTRATOR_HELD' : 'RETRY',
    );
  }
  if (held) {
    // The job no longer takes it: someone who may end the grant must look.
    await prisma.access_exit_fences.updateMany({
      where: {
        id: fence.id,
        tenant_id: fence.tenant_id,
        organization_id: fence.organization_id,
      },
      data: { status: 'ATTENTION', updated_at: now },
    });
  }
  if (pending.has('SESSIONS') && !grantsEnded) {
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
        // the fenced grants already deny at this school's next boundary. A
        // nomination or an administrator grant that could not be ended keeps
        // none: fail closed.
        const revoke = nominationsLeft || held || remaining === 0;
        if (revoke) {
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
          revoke ? 'SESSIONS_REVOKED' : 'OTHER_SCHOOL_GRANTS_REMAIN',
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
