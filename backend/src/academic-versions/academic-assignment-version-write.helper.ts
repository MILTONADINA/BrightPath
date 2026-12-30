import { Prisma } from '@prisma/client';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { DomainException } from '../common/errors/domain.exception';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  ASSIGNMENT_SELECT,
  AssignmentRow,
  AssignmentView,
  assertAssignmentRange,
  assertPublishedCohortHere,
  assertStaffEmployedFor,
  toAssignmentView,
} from './academic-assignment-version.helper';
import {
  ACADEMIC_VERSION_INTENTS_MIGRATION,
  ACADEMIC_VERSIONS_FEATURE,
  academicIntentDigest,
  academicVersionNotFound,
  academicVersionStale,
  assertSameIntentDigest,
  rethrowAcademicWriteError,
  toDbDate,
} from './academic-version-common.helper';

export interface AssignmentFields {
  staff_id: string;
  cohort_version_id: string;
  subject_code: string;
  effective_from: string;
  effective_to?: string;
}

/** The serializable append of one assignment version (AcademicAssignmentVersionService). */
export function writeAssignment(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: { intent_id: string },
  plan: (
    tx: Prisma.TransactionClient,
    org: string,
  ) => Promise<{
    key: string;
    versionNo: number;
    fields: AssignmentFields;
    baseId: string | null;
  }>,
): Promise<AssignmentView> {
  return guarded(async () => {
    const org = await school(prisma, actorId, tenantId, scope);
    const digest = academicIntentDigest(dto);
    const replay = await byIntent(prisma, tenantId, org, dto.intent_id, digest);
    if (replay) return replay;
    try {
      const row = await prisma.$transaction(
        async (tx) => {
          const next = await plan(tx, org);
          if (next.baseId) {
            await tx.academic_assignment_versions.updateMany({
              where: {
                id: next.baseId,
                tenant_id: tenantId,
                organization_id: org,
                status: 'published',
              },
              data: { status: 'superseded' },
            });
          }
          return tx.academic_assignment_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: org,
              assignment_key: next.key,
              version_no: next.versionNo,
              staff_id: next.fields.staff_id,
              cohort_version_id: next.fields.cohort_version_id,
              subject_code: next.fields.subject_code,
              effective_from: toDbDate(next.fields.effective_from),
              effective_to: next.fields.effective_to
                ? toDbDate(next.fields.effective_to)
                : null,
              status: 'published',
              published_by: actorId,
              intent_id: dto.intent_id,
              intent_digest: digest,
            },
            select: ASSIGNMENT_SELECT,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return toAssignmentView(row);
    } catch (error) {
      if (error instanceof DomainException) throw error;
      const winner = await byIntent(
        prisma,
        tenantId,
        org,
        dto.intent_id,
        digest,
      );
      if (winner) return winner;
      return rethrowAcademicWriteError(error, 'The assignment');
    }
  });
}

export async function assertInputs(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  fields: AssignmentFields,
) {
  assertAssignmentRange(fields.effective_from, fields.effective_to);
  await assertPublishedCohortHere(
    prisma,
    tenantId,
    org,
    fields.cohort_version_id,
  );
  await assertStaffEmployedFor(
    prisma,
    tenantId,
    org,
    fields.staff_id,
    fields.effective_from,
    fields.effective_to,
  );
}

export async function currentAssignment(
  tx: Prisma.TransactionClient,
  tenantId: string,
  org: string,
  assignmentKey: string,
  baseVersionNo: number,
): Promise<AssignmentRow> {
  const current = await tx.academic_assignment_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: org,
      assignment_key: assignmentKey,
      status: 'published',
    },
    select: ASSIGNMENT_SELECT,
  });
  if (!current) throw academicVersionNotFound('Assignment');
  if (current.version_no !== baseVersionNo)
    throw academicVersionStale('The assignment');
  return current;
}

async function byIntent(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  intentId: string,
  digest: string,
) {
  const row = await prisma.academic_assignment_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: org, intent_id: intentId },
    select: ASSIGNMENT_SELECT,
  });
  if (!row) return null;
  assertSameIntentDigest(row.intent_digest, digest);
  return toAssignmentView(row);
}

export function guarded<T>(work: () => Promise<T>): Promise<T> {
  return requireAppliedSchema(
    ACADEMIC_VERSIONS_FEATURE,
    ACADEMIC_VERSION_INTENTS_MIGRATION,
    work,
  );
}

export function school(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return attendanceSchoolScope(prisma, actorId, tenantId, scope);
}
