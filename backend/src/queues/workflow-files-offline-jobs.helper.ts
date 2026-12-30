import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isValidIanaTimezone } from '../common/graph-workflow-files-offline-jobs-policy-helper';
import { operationPolicyFor } from './job-operation-policy';
import type {
  WorkflowJobsCreateScheduleVersionDto,
  WorkflowJobsDisableScheduleDto,
  WorkflowJobsSchedulePageDto,
  WorkflowJobsSchedulePolicyResponseDto,
} from './dto/workflow-files-offline-jobs.dto';

/**
 * FR-007 / FR-010: append-only, versioned schedule policies (control plane).
 *
 * `job_schedule_policies` is a global control-plane table (closed catalogue
 * class; no tenant_id, no school content). Every change is a NEW version with
 * an effective instant and a reason; nothing is ever updated or deleted, so a
 * past run keeps the version it executed under. A stale `base_version` is
 * refused with SCHEDULE.POLICY.STALE_VERSION; `intent_id` makes the create
 * idempotent (same intent + same request returns the stored version).
 */
const logger = new Logger('JobSchedulePolicy');

const POLICY_SELECT = {
  id: true,
  policy_key: true,
  version: true,
  timezone: true,
  calendar_ref: true,
  local_times: true,
  weekdays: true,
  gap_rule: true,
  repeated_hour_rule: true,
  misfire_rule: true,
  misfire_grace_seconds: true,
  overlap_rule: true,
  max_work: true,
  fairness_rule: true,
  tenant_share_percent: true,
  starvation_bound_seconds: true,
  target_queue: true,
  target_job_name: true,
  enabled: true,
  effective_at: true,
  reason: true,
  request_digest: true,
} satisfies Prisma.job_schedule_policiesSelect;

type PolicyRow = Prisma.job_schedule_policiesGetPayload<{
  select: typeof POLICY_SELECT;
}>;

function toResponse(
  row: PolicyRow,
  lastRun?: { logical_fire_at: Date; status: string } | null,
): WorkflowJobsSchedulePolicyResponseDto {
  return {
    policy_key: row.policy_key,
    version: row.version,
    timezone: row.timezone,
    calendar_ref: row.calendar_ref,
    local_times: row.local_times,
    weekdays: row.weekdays,
    gap_rule: row.gap_rule,
    repeated_hour_rule: row.repeated_hour_rule,
    misfire_rule: row.misfire_rule,
    misfire_grace_seconds: row.misfire_grace_seconds,
    overlap_rule: row.overlap_rule,
    max_work: row.max_work,
    fairness_rule: row.fairness_rule,
    tenant_share_percent: row.tenant_share_percent,
    starvation_bound_seconds: row.starvation_bound_seconds,
    enabled: row.enabled,
    effective_at: row.effective_at,
    reason: row.reason,
    last_run_at: lastRun?.logical_fire_at ?? null,
    last_run_status: lastRun?.status ?? null,
  };
}

export async function listSchedulePolicies(
  prisma: PrismaService,
  limit: number,
  after?: string,
): Promise<WorkflowJobsSchedulePageDto> {
  const take = Math.min(Math.max(limit, 1), 100);
  const rows = await prisma.job_schedule_policies.findMany({
    where: after ? { policy_key: { gt: after } } : {},
    distinct: ['policy_key'],
    orderBy: [{ policy_key: 'asc' }, { version: 'desc' }],
    take: take + 1,
    select: POLICY_SELECT,
  });
  const page = rows.slice(0, take);
  const runs = page.length
    ? await prisma.job_schedule_runs.findMany({
        where: { policy_key: { in: page.map((r) => r.policy_key) } },
        distinct: ['policy_key'],
        orderBy: [{ policy_key: 'asc' }, { logical_fire_at: 'desc' }],
        take: page.length,
        select: { policy_key: true, logical_fire_at: true, status: true },
      })
    : [];
  const lastRun = new Map(runs.map((r) => [r.policy_key, r]));
  return {
    items: page.map((r) => toResponse(r, lastRun.get(r.policy_key))),
    next_cursor: rows.length > take ? page[page.length - 1].policy_key : null,
  };
}

function requestDigest(policyKey: string, body: object): string {
  return createHash('sha256')
    .update(JSON.stringify([policyKey, body]))
    .digest('hex');
}

function assertPolicyFields(
  dto: WorkflowJobsCreateScheduleVersionDto,
  now: Date,
): Date {
  if (!isValidIanaTimezone(dto.timezone)) {
    throw new DomainException(
      ErrorCode.SCHEDULE_POLICY_INVALID_TIMEZONE,
      'Timezone is not a valid IANA zone',
    );
  }
  if (dto.fairness_rule === 'tenant_share' && !dto.tenant_share_percent) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'tenant_share requires tenant_share_percent',
    );
  }
  if (Boolean(dto.target_queue) !== Boolean(dto.target_job_name)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'target_queue and target_job_name go together',
    );
  }
  if (dto.target_queue && !operationPolicyFor(dto.target_queue)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'target_queue is not a catalogued operation',
    );
  }
  const effectiveAt = dto.effective_at ? new Date(dto.effective_at) : now;
  if (effectiveAt.getTime() < now.getTime() - 1000) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_at cannot be in the past',
    );
  }
  return effectiveAt;
}

/** Serialize writers of one policy key and return its latest version. */
async function lockLatest(tx: Prisma.TransactionClient, policyKey: string) {
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`job-schedule:${policyKey}`}))`,
  );
  return tx.job_schedule_policies.findFirst({
    where: { policy_key: policyKey },
    orderBy: { version: 'desc' },
    select: POLICY_SELECT,
  });
}

async function replayIntent(
  tx: Prisma.TransactionClient,
  intentId: string,
  digest: string,
): Promise<PolicyRow | null> {
  const prior = await tx.job_schedule_policies.findUnique({
    where: { intent_id: intentId },
    select: POLICY_SELECT,
  });
  if (!prior) return null;
  if (prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'intent_id was already used for a different request',
    });
  }
  return prior;
}

function assertBase(latest: PolicyRow | null, baseVersion: number): void {
  if ((latest?.version ?? 0) !== baseVersion) {
    throw new DomainException(
      ErrorCode.SCHEDULE_POLICY_STALE_VERSION,
      'The schedule policy changed; reload',
      {
        current_version: latest?.version ?? 0,
      },
    );
  }
}

export async function createScheduleVersion(
  prisma: PrismaService,
  policyKey: string,
  dto: WorkflowJobsCreateScheduleVersionDto,
  actorUserId: string,
): Promise<WorkflowJobsSchedulePolicyResponseDto> {
  const now = new Date();
  const effectiveAt = assertPolicyFields(dto, now);
  const digest = requestDigest(policyKey, dto);
  const row = await prisma.$transaction(async (tx) => {
    const replay = await replayIntent(tx, dto.intent_id, digest);
    if (replay) return replay;
    const latest = await lockLatest(tx, policyKey);
    assertBase(latest, dto.base_version);
    return tx.job_schedule_policies.create({
      data: {
        policy_key: policyKey,
        version: (latest?.version ?? 0) + 1,
        timezone: dto.timezone,
        calendar_ref: dto.calendar_ref ?? null,
        local_times: [...dto.local_times].sort(),
        weekdays: [...dto.weekdays].sort(),
        gap_rule: dto.gap_rule,
        repeated_hour_rule: dto.repeated_hour_rule,
        misfire_rule: dto.misfire_rule,
        misfire_grace_seconds: dto.misfire_grace_seconds,
        overlap_rule: dto.overlap_rule,
        max_work: dto.max_work,
        fairness_rule: dto.fairness_rule,
        tenant_share_percent:
          dto.fairness_rule === 'tenant_share'
            ? (dto.tenant_share_percent ?? null)
            : null,
        starvation_bound_seconds: dto.starvation_bound_seconds ?? null,
        target_queue: dto.target_queue ?? null,
        target_job_name: dto.target_job_name ?? null,
        enabled: dto.enabled,
        effective_at: effectiveAt,
        reason: dto.reason,
        supersedes: latest?.id ?? null,
        intent_id: dto.intent_id,
        request_digest: digest,
        created_by: actorUserId,
      },
      select: POLICY_SELECT,
    });
  });
  logger.log(
    `audit=schedule.version_created policy=${policyKey}@${row.version}`,
  );
  return toResponse(row);
}

/**
 * FR-009 disable: a new version copying the current one with enabled=false,
 * effective now. Pending jobs of this policy's runs are cancelled in the same
 * transaction; in-flight leases finish or expire and are never re-queued.
 * Re-enable (rollback) is another new version.
 */
export async function disableSchedule(
  prisma: PrismaService,
  policyKey: string,
  dto: WorkflowJobsDisableScheduleDto,
  actorUserId: string,
): Promise<WorkflowJobsSchedulePolicyResponseDto> {
  const digest = requestDigest(`${policyKey}:disable`, dto);
  const row = await prisma.$transaction(async (tx) => {
    const replay = await replayIntent(tx, dto.intent_id, digest);
    if (replay) return replay;
    const latest = await lockLatest(tx, policyKey);
    if (!latest) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Schedule policy not found',
      );
    }
    assertBase(latest, dto.base_version);
    const { id, version, request_digest: _digest, ...copy } = latest;
    void _digest;
    const created = await tx.job_schedule_policies.create({
      data: {
        ...copy,
        version: version + 1,
        enabled: false,
        effective_at: new Date(),
        reason: dto.reason,
        supersedes: id,
        intent_id: dto.intent_id,
        request_digest: digest,
        created_by: actorUserId,
      },
      select: POLICY_SELECT,
    });
    await tx.$executeRaw(Prisma.sql`
      UPDATE public.job_queue j
      SET status = 'cancelled', last_error = 'SCHEDULE.DISABLED', updated_at = now()
      FROM public.job_schedule_runs r
      WHERE j.schedule_run_id = r.id AND r.policy_key = ${policyKey} AND j.status = 'pending'
    `);
    await tx.job_schedule_runs.updateMany({
      where: { policy_key: policyKey, status: 'running' },
      data: { status: 'cancelled', finished_at: new Date() },
    });
    return created;
  });
  logger.log(`audit=schedule.disabled policy=${policyKey}@${row.version}`);
  return toResponse(row);
}
