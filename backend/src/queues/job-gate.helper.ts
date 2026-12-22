import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  decideGate,
  type GateDecision,
  type GateFacts,
} from '../common/graph-workflow-files-offline-jobs-policy-helper';
import type { SchoolStanding } from '../school-standing/school-standing.service';
import { operationPolicyFor, type JobProvider } from './job-operation-policy';
import { QUEUE_NAMES } from './queue.constants';
import {
  fencedJobUpdate,
  RELEASED_LEASE,
  type LeasedJob,
} from './job-lease.helper';

/**
 * FR-004: pre-effect gate recheck. Before any external or irreversible effect
 * the worker rechecks profile admission, authorization/scope, entitlement and
 * the provider gate with tenant (+ leaf-school) predicated reads. A job whose
 * gate closed after enqueue ends `blocked` with a reason class, is retained
 * and never runs its effect. Logs carry job id, queue and reason class only.
 */

/**
 * FIRST_SCHOOL_PORTAL_V1 list A (feature 95 Assumptions): the single-provider
 * e-mail operation and the bounded learner-batch worker. Applied only in a
 * release-restricted runtime, mirroring ReleaseAdmissionGuard; no environment
 * switch can widen it.
 */
export const RESTRICTED_PROFILE_JOB_QUEUES: readonly string[] = [
  QUEUE_NAMES.EMAIL,
  QUEUE_NAMES.IMPORT,
];
export const RESTRICTED_PROFILE_PROVIDERS: readonly JobProvider[] = ['email'];

/** Subscription statuses that keep the entitlement open (SubscriptionGuard parity). */
const OPEN_SUBSCRIPTION_STATUSES = new Set(['active', 'trial', 'trialing']);
const PAST_DUE_GRACE_MS = 14 * 86_400_000;

const logger = new Logger('JobGate');

type GateJob = Pick<
  LeasedJob,
  'id' | 'queue' | 'tenant_id' | 'organization_id' | 'actor_user_id'
>;

export function isProfileAdmitted(
  queue: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (!operationPolicyFor(queue)) return false;
  if (!isReleaseRestrictedRuntime(env)) return true;
  return RESTRICTED_PROFILE_JOB_QUEUES.includes(queue);
}

export function isProviderAdmitted(
  provider: JobProvider,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (provider === null) return true;
  if (!isReleaseRestrictedRuntime(env)) return true;
  return RESTRICTED_PROFILE_PROVIDERS.includes(provider);
}

async function authorityCurrent(
  prisma: PrismaService,
  job: GateJob,
): Promise<boolean> {
  if (!job.tenant_id) {
    // Global jobs are a closed catalogue class: no school scope, no actor.
    return job.organization_id === null && job.actor_user_id === null;
  }
  const tenant = await prisma.tenants.findFirst({
    where: { id: job.tenant_id },
    select: { id: true },
  });
  if (!tenant) return false;
  if (job.organization_id) {
    const school = await prisma.organizations.findFirst({
      where: { id: job.organization_id, tenant_id: job.tenant_id },
      select: { id: true },
    });
    if (!school) return false;
  }
  if (job.actor_user_id) {
    const role = await prisma.user_roles.findFirst({
      where: {
        user_id: job.actor_user_id,
        tenant_id: job.tenant_id,
        ...(job.organization_id
          ? {
              OR: [
                { organization_id: null },
                { organization_id: job.organization_id },
              ],
            }
          : {}),
      },
      select: { id: true },
    });
    if (!role) return false;
  }
  return true;
}

async function entitlementOpen(
  prisma: PrismaService,
  tenantId: string | null,
  now: Date,
  standing?: SchoolStanding,
): Promise<boolean> {
  if (!tenantId) return true;
  // INV-AUTHZ-559: a self sign-up school's jobs follow its standing. Null for
  // every other tenant and where practice sign-up is not admitted.
  const access = standing?.active()
    ? await standing.snapshot({}, tenantId)
    : null;
  if (access)
    return (
      access.mayWrite && standing!.clock.now().getTime() < access.validUntilMs
    );
  const sub = await prisma.tenant_subscription.findUnique({
    where: { tenant_id: tenantId },
    select: { status: true, current_period_end: true },
  });
  if (!sub) return false;
  if (OPEN_SUBSCRIPTION_STATUSES.has(sub.status)) return true;
  if (sub.status === 'past_due' && sub.current_period_end) {
    return (
      now.getTime() - sub.current_period_end.getTime() <= PAST_DUE_GRACE_MS
    );
  }
  return false;
}

export async function gatherGateFacts(
  prisma: PrismaService,
  job: GateJob,
  now: Date = new Date(),
  standing?: SchoolStanding,
): Promise<GateFacts> {
  const policy = operationPolicyFor(job.queue);
  return {
    profileAdmitted: isProfileAdmitted(job.queue),
    authorityCurrent: await authorityCurrent(prisma, job),
    entitlementOpen: await entitlementOpen(
      prisma,
      job.tenant_id,
      now,
      standing,
    ),
    providerAdmitted: policy ? isProviderAdmitted(policy.provider) : false,
  };
}

/**
 * Recheck the gate under the caller's lease. When closed, the job ends
 * `blocked` (lease released, retained, requeue-able by an operator after the
 * gate reopens) and the GateDecision is recorded in the same transaction.
 */
export async function recheckGateOrBlock(
  prisma: PrismaService,
  job: LeasedJob,
  standing?: SchoolStanding,
): Promise<GateDecision> {
  const decision = decideGate(
    await gatherGateFacts(prisma, job, new Date(), standing),
  );
  if (decision.open) return decision;
  await fencedJobUpdate(
    prisma,
    job,
    {
      status: 'blocked',
      gate_state: `blocked:${decision.gate}`,
      last_error: 'JOB.GATE.BLOCKED',
      ...RELEASED_LEASE,
    },
    async (tx) => {
      await tx.job_gate_decisions.create({
        data: {
          job_id: job.id,
          tenant_id: job.tenant_id,
          organization_id: job.organization_id,
          queue: job.queue,
          gate: decision.gate,
          reason_class: decision.reasonClass,
          open: false,
        },
      });
    },
  );
  logger.warn(
    `metric=job_blocked_total gate=${decision.gate} job_id=${job.id} queue=${job.queue} reason=${decision.reasonClass}`,
  );
  return decision;
}
