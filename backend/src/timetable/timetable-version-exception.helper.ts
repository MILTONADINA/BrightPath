import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from '../attendance/attendance-intent.helper';
import type { TimetableVersionExceptionDto } from './dto/timetable-version.dto';
import { timetableIntentConflict } from './timetable-version-errors.helper';
import { appendAuditFact } from '../audit/integrity/audit-fact-writer.helper';
import { userMutationFact } from '../audit/integrity/user-mutation-fact.helper';

export interface TimetableExceptionView {
  id: string;
  version_id: string;
  slot_no_a: number;
  slot_no_b: number;
  cohort_id: string;
  reviewer_id: string;
  policy_version_id: string;
  accommodation_version: number;
  expires_at: string;
}

const SELECT = {
  id: true,
  version_id: true,
  slot_no_a: true,
  slot_no_b: true,
  resource_id: true,
  reviewer_id: true,
  policy_version_id: true,
  accommodation_version: true,
  expires_at: true,
  reason: true,
  offering_versions: true,
} as const;

type ExceptionRow = Prisma.timetable_clash_exceptionsGetPayload<{
  select: typeof SELECT;
}>;

function viewOf(row: ExceptionRow): TimetableExceptionView {
  return {
    id: row.id,
    version_id: row.version_id,
    slot_no_a: row.slot_no_a,
    slot_no_b: row.slot_no_b,
    cohort_id: row.resource_id,
    reviewer_id: row.reviewer_id,
    policy_version_id: row.policy_version_id,
    accommodation_version: row.accommodation_version,
    expires_at: row.expires_at.toISOString(),
  };
}

/** The exception this intent recorded: the same request replays, another conflicts. */
export async function exceptionByIntent(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  org: string,
  draftId: string,
  dto: TimetableVersionExceptionDto,
): Promise<TimetableExceptionView | null> {
  const row = await prisma.timetable_clash_exceptions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: org,
      intent_id: dto.intent_id,
    },
    select: SELECT,
  });
  if (!row) return null;
  if (
    row.version_id !== draftId ||
    row.reviewer_id !== actorId ||
    row.expires_at.getTime() !== new Date(dto.expires_at).getTime() ||
    row.accommodation_version !== dto.accommodation_version ||
    JSON.stringify(row.offering_versions) !==
      JSON.stringify(dto.offering_version_ids) ||
    row.slot_no_a !== dto.slot_no_a ||
    row.slot_no_b !== dto.slot_no_b ||
    row.resource_id !== dto.cohort_id ||
    row.reason !== dto.reason
  ) {
    throw timetableIntentConflict();
  }
  return viewOf(row);
}

/**
 * Record the exception and its audit row in one transaction. The exception changes the
 * validation outcome, so the draft returns to `draft` and must be validated again.
 */
export async function writeException(
  prisma: PrismaService,
  input: {
    actorId: string;
    tenantId: string;
    org: string;
    draftId: string;
    policyId: string;
    expires: Date;
    dto: TimetableVersionExceptionDto;
  },
): Promise<TimetableExceptionView> {
  const { actorId, tenantId, org, draftId, dto } = input;
  try {
    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.timetable_clash_exceptions.create({
        data: {
          tenant_id: tenantId,
          organization_id: org,
          version_id: draftId,
          slot_no_a: dto.slot_no_a,
          slot_no_b: dto.slot_no_b,
          resource_kind: 'cohort',
          resource_id: dto.cohort_id,
          reviewer_id: actorId,
          reason: dto.reason,
          offering_versions: dto.offering_version_ids,
          policy_version_id: input.policyId,
          accommodation_version: dto.accommodation_version,
          expires_at: input.expires,
          intent_id: dto.intent_id,
        },
        select: SELECT,
      });
      await tx.timetable_versions.updateMany({
        where: { id: draftId, tenant_id: tenantId, organization_id: org },
        data: {
          state: 'draft',
          revision: { increment: 1 },
          validation_report: Prisma.JsonNull,
          validated_at: null,
          validated_by: null,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actorId,
          action: 'timetable.exception_recorded',
          resource_type: 'timetable_clash_exception',
          resource_id: created.id,
          school_id: org,
          status: 'success',
          changes: {
            version_id: draftId,
            slot_no_a: dto.slot_no_a,
            slot_no_b: dto.slot_no_b,
            intent_id: dto.intent_id,
          },
        },
      });
      // The chained fact, in the same transaction (feature 15 FR-003).
      await appendAuditFact(
        tx,
        userMutationFact({
          tenantId,
          organizationId: org,
          operation: 'timetable.version.exception_record',
          actorId,
          intentId: dto.intent_id,
          targetRef: `timetable_clash_exceptions:${created.id}`,
        }),
      );
      return created;
    });
    return viewOf(row);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await exceptionByIntent(
      prisma,
      actorId,
      tenantId,
      org,
      draftId,
      dto,
    );
    if (winner) return winner;
    throw timetableIntentConflict();
  }
}
