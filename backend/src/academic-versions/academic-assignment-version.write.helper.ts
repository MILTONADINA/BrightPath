import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { AssignmentVersionBodyDto } from './dto/assignment-version.dto';
import {
  findVersionIntentResult,
  mapAcademicVersionError,
  parseLocalDate,
  recordVersionIntent,
  resolveAcademicVersionTenant,
  versionIntentDigest,
} from './academic-version-intent.helper';
import { assertAcademicVersionScope } from './academic-version-scope.helper';
import { loadAssignmentVersion } from './academic-assignment-version.read.helper';

/** Serializes assignment writes per intent (create) or per assignment (supersede). */
export const ASSIGNMENT_LOCK = 'academic-assignment';

export type Db = Prisma.TransactionClient;

/** Staff must be a live member of the school; the cohort version must be current. */
export async function assertStaffAndCohort(
  db: Db,
  tenantId: string,
  organizationId: string,
  dto: AssignmentVersionBodyDto,
): Promise<void> {
  const staff = await db.staff.findFirst({
    where: {
      id: dto.staff_id,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!staff) throw new NotFoundException('academic.staff_not_found');
  const cohort = await db.academic_cohort_versions.findFirst({
    where: {
      id: dto.cohort_version_id,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { status: true },
  });
  if (!cohort) throw new NotFoundException('academic.cohort_not_found');
  if (cohort.status !== 'published') {
    throw new ConflictException('academic.cohort_version_superseded');
  }
}

/** Parse the effective range; both bounds are local dates and the end is not before the start. */
export function parseRange(dto: AssignmentVersionBodyDto) {
  const from = parseLocalDate(dto.effective_from);
  const to =
    dto.effective_to === undefined ? null : parseLocalDate(dto.effective_to);
  if (!from || (dto.effective_to !== undefined && !to)) {
    throw new BadRequestException('academic.invalid_local_date');
  }
  if (to && to < from) {
    throw new BadRequestException('academic.assignment_range_invalid');
  }
  return { from, to };
}

export function payloadOf(dto: AssignmentVersionBodyDto) {
  return {
    staff_id: dto.staff_id,
    cohort_version_id: dto.cohort_version_id,
    subject_code: dto.subject_code,
    effective_from: dto.effective_from,
    effective_to: dto.effective_to ?? null,
  };
}

/** BP-ACADEMIC-ASSIGNMENT-001 (FR-001): create the first published version of an assignment. */
export async function createAssignmentVersion(
  prisma: PrismaService,
  userId: string,
  dto: AssignmentVersionBodyDto,
) {
  const tenantId = await resolveAcademicVersionTenant(prisma, userId);
  await assertAcademicVersionScope(
    prisma,
    tenantId,
    userId,
    dto.organization_id,
  );
  const organizationId = dto.organization_id;
  const range = parseRange(dto);
  const digest = versionIntentDigest(
    'ASSIGNMENT_CREATE',
    organizationId,
    payloadOf(dto),
  );
  return withNaturalKeyLock(
    prisma,
    ASSIGNMENT_LOCK,
    [tenantId, organizationId, dto.intent_id],
    async (tx) => {
      const prior = await findVersionIntentResult(
        tx,
        tenantId,
        organizationId,
        dto.intent_id,
        'ASSIGNMENT_CREATE',
        digest,
      );
      if (prior)
        return loadAssignmentVersion(tx, tenantId, organizationId, prior);
      await assertStaffAndCohort(tx, tenantId, organizationId, dto);
      // The database refuses an overlapping assignment of the same staff, subject
      // and cohort (academic.assignment_overlap); the refusal rolls this back.
      const created = await tx.academic_assignment_versions.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          assignment_key: randomUUID(),
          version_no: 1,
          staff_id: dto.staff_id,
          cohort_version_id: dto.cohort_version_id,
          subject_code: dto.subject_code,
          effective_from: range.from,
          effective_to: range.to,
          status: 'published',
          published_by: userId,
        },
        select: { id: true },
      });
      await recordVersionIntent(tx, {
        tenantId,
        organizationId,
        intentId: dto.intent_id,
        operation: 'ASSIGNMENT_CREATE',
        digest,
        resultId: created.id,
        actorId: userId,
      });
      return loadAssignmentVersion(tx, tenantId, organizationId, created.id);
    },
  ).catch(mapAcademicVersionError);
}
