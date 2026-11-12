import { ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - append-only contribution transitions and
 * engagement writes (FR-001, FR-007, Data Model `alumni_contribution_transitions`).
 *
 * Every family state change appends exactly one transition row in the same
 * transaction as the state change, the authoritative instant and the audit
 * row. Rows are never updated or deleted (a database trigger refuses both).
 * `version_no` is the per-record transition counter: unique per record, so of
 * two concurrent writers only one commits; the other gets a 409.
 */

export interface TransitionAppend {
  tenantId: string;
  organizationId: string;
  familyId: string;
  fromState: string;
  toState: string;
  actorId: string;
  intentId: string;
  requestDigest: string | null;
  reason: string | null;
  /** FR-003: the relationship version this transition re-checked. */
  relationshipVersionId: string;
  /** Compare-and-swap on the last transition version; undefined skips the check. */
  expectedVersion?: number;
}

type TransitionTx = Pick<
  Prisma.TransactionClient,
  'alumni_contribution_transitions'
>;

/** Highest transition version of one record (0 when none); tenant + leaf scoped. */
export async function latestTransitionVersion(
  tx: TransitionTx,
  tenantId: string,
  organizationId: string,
  familyId: string,
): Promise<number> {
  const last = await tx.alumni_contribution_transitions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      contribution_family_id: familyId,
    },
    orderBy: { version_no: 'desc' },
    select: { version_no: true },
  });
  return last?.version_no ?? 0;
}

/** Appends one transition; must run inside the state change's transaction. */
export async function appendContributionTransition(
  tx: TransitionTx,
  input: TransitionAppend,
): Promise<{ id: string; version_no: number }> {
  const current = await latestTransitionVersion(
    tx,
    input.tenantId,
    input.organizationId,
    input.familyId,
  );
  if (
    input.expectedVersion !== undefined &&
    input.expectedVersion !== current
  ) {
    throw new ConflictException({ code: 'contribution_version_conflict' });
  }
  return tx.alumni_contribution_transitions.create({
    data: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      contribution_family_id: input.familyId,
      from_state: input.fromState,
      to_state: input.toState,
      actor_id: input.actorId,
      intent_id: input.intentId,
      request_digest: input.requestDigest,
      reason: input.reason,
      relationship_version_id: input.relationshipVersionId,
      version_no: current + 1,
    },
    select: { id: true, version_no: true },
  });
}

/** Stable digest of the effect-defining request content (key order independent). */
export function transitionRequestDigest(
  content: Readonly<Record<string, string | number | null | undefined>>,
): string {
  const canonical = Object.keys(content)
    .sort()
    .map((key) => [key, content[key] ?? null]);
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

export function localValue(instant: Date, timezone: string): string {
  return instant
    .toLocaleString('sv-SE', { timeZone: timezone })
    .replace(' ', 'T');
}

/** A unique-key race (version or intent) is a 409, never a duplicate effect. */
export function rethrowUniqueRace(error: unknown): never {
  if ((error as { code?: string }).code === 'P2002') {
    throw new ConflictException({ code: 'contribution_version_conflict' });
  }
  throw error;
}

export interface EngagementWrite {
  tenantId: string;
  organizationId: string;
  familyId: string;
  actorUserId: string;
  intentId: string;
  requestDigest: string;
  expectedVersion: number | undefined;
  /** FR-003: the relationship version re-checked for this transition. */
  relationshipVersionId: string;
  calendar: { timezone: string; timezone_calendar_version: string };
}

export interface EngagementScheduleWrite extends EngagementWrite {
  scheduledAt: Date;
  engagementKind: 'MENTORSHIP' | 'GUEST_SERVICE';
}

export interface EngagementCompleteWrite extends EngagementWrite {
  completionEvidenceRef: string;
}

export interface EngagementWriteDeps {
  prisma: PrismaService;
  audit: AuditService;
}

async function auditTransition(
  deps: EngagementWriteDeps,
  tx: Prisma.TransactionClient,
  input: EngagementWrite,
): Promise<void> {
  await deps.audit.logAwait(
    {
      tenantId: input.tenantId,
      userId: input.actorUserId,
      action: 'UPDATE',
      resourceType: 'alumni_contribution_family',
      resourceId: input.familyId,
    },
    { tx },
  );
}

/**
 * OFFERED -> SCHEDULED. The acceptance instant is the server clock at this
 * write (never the offer instant); `scheduled_at` is the agreed service time.
 */
export async function writeEngagementSchedule(
  deps: EngagementWriteDeps,
  input: EngagementScheduleWrite,
  now: Date,
): Promise<{ version_no: number }> {
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const moved = await tx.alumni_contribution_families.updateMany({
        where: {
          id: input.familyId,
          tenant_id: input.tenantId,
          leaf_organization_id: input.organizationId,
          family: 'engagement',
          state: 'OFFERED',
        },
        data: {
          state: 'SCHEDULED',
          scheduled_at: input.scheduledAt,
          engagement_kind: input.engagementKind,
          updated_at: now,
        },
      });
      if (moved.count !== 1) {
        throw new ConflictException({ code: 'contribution_state_conflict' });
      }
      const transition = await appendContributionTransition(tx, {
        tenantId: input.tenantId,
        organizationId: input.organizationId,
        familyId: input.familyId,
        fromState: 'OFFERED',
        toState: 'SCHEDULED',
        actorId: input.actorUserId,
        intentId: input.intentId,
        requestDigest: input.requestDigest,
        reason: null,
        relationshipVersionId: input.relationshipVersionId,
        expectedVersion: input.expectedVersion,
      });
      await tx.alumni_contribution_instants.create({
        data: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          contribution_family_id: input.familyId,
          kind: 'acceptance',
          instant_utc: now,
          local_value: localValue(now, input.calendar.timezone),
          timezone_calendar_version: input.calendar.timezone_calendar_version,
          source: 'engagement_schedule_operation',
        },
      });
      await auditTransition(deps, tx, input);
      return { version_no: transition.version_no };
    });
  } catch (error) {
    return rethrowUniqueRace(error);
  }
}

/**
 * SCHEDULED -> COMPLETED_EVIDENCED. Requires the independent evidence
 * reference (also a database CHECK); records the service-completion instant.
 */
export async function writeEngagementCompletion(
  deps: EngagementWriteDeps,
  input: EngagementCompleteWrite,
  now: Date,
): Promise<{ version_no: number }> {
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const moved = await tx.alumni_contribution_families.updateMany({
        where: {
          id: input.familyId,
          tenant_id: input.tenantId,
          leaf_organization_id: input.organizationId,
          family: 'engagement',
          state: 'SCHEDULED',
        },
        data: {
          state: 'COMPLETED_EVIDENCED',
          completion_evidence_ref: input.completionEvidenceRef,
          updated_at: now,
        },
      });
      if (moved.count !== 1) {
        throw new ConflictException({ code: 'contribution_state_conflict' });
      }
      const transition = await appendContributionTransition(tx, {
        tenantId: input.tenantId,
        organizationId: input.organizationId,
        familyId: input.familyId,
        fromState: 'SCHEDULED',
        toState: 'COMPLETED_EVIDENCED',
        actorId: input.actorUserId,
        intentId: input.intentId,
        requestDigest: input.requestDigest,
        reason: null,
        relationshipVersionId: input.relationshipVersionId,
        expectedVersion: input.expectedVersion,
      });
      await tx.alumni_contribution_instants.create({
        data: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          contribution_family_id: input.familyId,
          kind: 'service_completion',
          instant_utc: now,
          local_value: localValue(now, input.calendar.timezone),
          timezone_calendar_version: input.calendar.timezone_calendar_version,
          source: 'engagement_completion_operation',
        },
      });
      await auditTransition(deps, tx, input);
      return { version_no: transition.version_no };
    });
  } catch (error) {
    return rethrowUniqueRace(error);
  }
}
