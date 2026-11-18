import type { PrismaService } from '../prisma/prisma.service';
import { ALUMNI_DISPATCH_BATCH_MAX } from './alumni-consent-dispatch.helper';
import type { AlumniJobsCommunityPorts } from './alumni-jobs-community.ports';

/**
 * FR-005..FR-007 / US-47.3 / US-47.4 durable dispatch: claim side of
 * `AlumniDispatchWorker`. Nothing here sends; it only finds work, holds a
 * per-(tenant, leaf) lease and derives the job principal from the APPROVING
 * actor recorded on the queued rows. Every query except the closed
 * work-discovery read predicates `tenant_id` AND `organization_id`
 * (Prisma is service_role and bypasses RLS).
 */

export interface AlumniDispatchScope {
  tenantId: string;
  organizationId: string;
}

/** Most scopes one worker run visits; the next run picks up the rest. */
export const ALUMNI_DISPATCH_SCOPE_MAX = 50;

/** Provider answer bound: a slower answer is a timeout, i.e. INDETERMINATE. */
export const ALUMNI_DISPATCH_DELIVER_TIMEOUT_MS = 10_000;

/** Lease outlives the worst-case batch (every row hitting the deliver bound). */
export const ALUMNI_DISPATCH_LEASE_MS =
  ALUMNI_DISPATCH_BATCH_MAX * ALUMNI_DISPATCH_DELIVER_TIMEOUT_MS + 60_000;

/**
 * Closed catalogue class DURABLE_JOB_DISCOVERY: the only cross-tenant read of
 * this feature. It returns scope identifiers alone (no payload, no recipient)
 * for rows already QUEUED by an authorized approval, oldest first and bounded.
 * Every later step re-enters the scope it names with both predicates.
 */
export async function listQueuedDispatchScopes(
  prisma: PrismaService,
  maxScopes = ALUMNI_DISPATCH_SCOPE_MAX,
): Promise<AlumniDispatchScope[]> {
  const groups = await prisma.alumni_newsletter_dispatches.groupBy({
    by: ['tenant_id', 'organization_id'],
    where: { status: 'QUEUED' },
    _min: { enqueued_at: true },
    orderBy: { _min: { enqueued_at: 'asc' } },
    take: Math.min(Math.max(maxScopes, 1), ALUMNI_DISPATCH_SCOPE_MAX),
  });
  return groups.map((g) => ({
    tenantId: g.tenant_id,
    organizationId: g.organization_id,
  }));
}

function scopeWhere(scope: AlumniDispatchScope) {
  return { tenant_id: scope.tenantId, organization_id: scope.organizationId };
}

/**
 * Take (or renew) the scope lease. One holder per (tenant, leaf) at a time, so
 * the principal derived for a batch is the one the batch runs under. The row
 * is created already expired, then taken by a conditional update; `count`
 * decides, so two workers racing cannot both hold it.
 */
export async function acquireDispatchLease(
  prisma: PrismaService,
  scope: AlumniDispatchScope,
  holderId: string,
  now: Date,
  leaseMs = ALUMNI_DISPATCH_LEASE_MS,
): Promise<boolean> {
  const where = scopeWhere(scope);
  await prisma.alumni_dispatch_scope_leases.createMany({
    data: [
      { ...where, holder_id: holderId, leased_until: now, updated_at: now },
    ],
    skipDuplicates: true,
  });
  const taken = await prisma.alumni_dispatch_scope_leases.updateMany({
    where: {
      ...where,
      OR: [{ leased_until: { lte: now } }, { holder_id: holderId }],
    },
    data: {
      holder_id: holderId,
      leased_until: new Date(now.getTime() + leaseMs),
      updated_at: now,
    },
  });
  return taken.count === 1;
}

/** Release only our own lease; a lease another holder took is left alone. */
export async function releaseDispatchLease(
  prisma: PrismaService,
  scope: AlumniDispatchScope,
  holderId: string,
  now: Date,
): Promise<void> {
  await prisma.alumni_dispatch_scope_leases.updateMany({
    where: { ...scopeWhere(scope), holder_id: holderId },
    data: { leased_until: now, updated_at: now },
  });
}

export type AlumniDispatchPrincipal =
  | { kind: 'empty' }
  | { kind: 'unattributable'; dispatchId: string }
  | { kind: 'ready'; approverUserId: string; count: number };

/**
 * The job principal carries the tenant and leaf of the scope and the user who
 * approved the queued work: the newsletter's `approved_by_user_id` (FR-005)
 * or, for an emergency notice, `emergency_authorized_by` (FR-007). Rows are
 * read in the exact order `runAlumniDispatchBatch` processes them and only the
 * leading run with ONE approver is admitted, so a batch never attributes one
 * approver's messages to another. A head row with no recorded approver
 * (reminder/fundraising rows carry none) is unattributable and is not run.
 */
export async function resolveDispatchPrincipal(
  prisma: PrismaService,
  scope: AlumniDispatchScope,
): Promise<AlumniDispatchPrincipal> {
  const where = scopeWhere(scope);
  const rows = await prisma.alumni_newsletter_dispatches.findMany({
    where: { ...where, status: 'QUEUED' },
    orderBy: [{ enqueued_at: 'asc' }, { id: 'asc' }],
    take: ALUMNI_DISPATCH_BATCH_MAX,
    select: { id: true, newsletter_id: true, emergency_authorized_by: true },
  });
  if (rows.length === 0) return { kind: 'empty' };
  const newsletterIds = [
    ...new Set(
      rows
        .map((r) => r.newsletter_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  const newsletters = newsletterIds.length
    ? await prisma.alumni_newsletters.findMany({
        where: { ...where, id: { in: newsletterIds } },
        select: { id: true, approved_by_user_id: true },
        take: newsletterIds.length, // id is unique: one row per requested id
      })
    : [];
  const approvedBy = new Map(
    newsletters.map((n) => [n.id, n.approved_by_user_id]),
  );
  const approverOf = (row: (typeof rows)[number]): string | null =>
    row.newsletter_id !== null
      ? (approvedBy.get(row.newsletter_id) ?? null)
      : row.emergency_authorized_by;
  const head = approverOf(rows[0]);
  if (head === null) return { kind: 'unattributable', dispatchId: rows[0].id };
  let count = 1;
  while (count < rows.length && approverOf(rows[count]) === head) count += 1;
  return { kind: 'ready', approverUserId: head, count };
}

function timeout(ms: number): {
  promise: Promise<'INDETERMINATE'>;
  cancel: () => void;
} {
  let timer: NodeJS.Timeout | undefined;
  const promise = new Promise<'INDETERMINATE'>((resolve) => {
    timer = setTimeout(() => resolve('INDETERMINATE'), ms);
    timer.unref?.();
  });
  return { promise, cancel: () => timer && clearTimeout(timer) };
}

/**
 * Ports as the batch sees them. `deliver` is bounded: a timeout, a thrown
 * adapter error or any answer other than an explicit 'SENT' is INDETERMINATE,
 * never SENT, and a late provider answer is ignored (no resend without
 * reconciliation). `providerApproved` that errors answers false (deny).
 * Everything else, including the UNCONFIGURED deny-by-default answers, passes
 * through unchanged.
 */
export function boundedDispatchPorts(
  ports: AlumniJobsCommunityPorts,
  deliverTimeoutMs = ALUMNI_DISPATCH_DELIVER_TIMEOUT_MS,
): AlumniJobsCommunityPorts {
  return {
    ...ports,
    providerApproved: async (tenantId, channel) => {
      try {
        return (await ports.providerApproved(tenantId, channel)) === true;
      } catch {
        return false;
      }
    },
    deliver: async (tenantId, dispatchId, channel) => {
      const bound = timeout(deliverTimeoutMs);
      try {
        const answer = await Promise.race([
          ports.deliver(tenantId, dispatchId, channel),
          bound.promise,
        ]);
        return answer === 'SENT' ? 'SENT' : 'INDETERMINATE';
      } catch {
        return 'INDETERMINATE';
      } finally {
        bound.cancel();
      }
    },
  };
}
