import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { AssignmentVersionBodyDto } from './dto/assignment-version.dto';
import {
  findVersionIntentResult,
  mapAcademicVersionError,
  recordVersionIntent,
  resolveAcademicVersionTenant,
  versionIntentDigest,
} from './academic-version-intent.helper';
import { assertAcademicVersionScope } from './academic-version-scope.helper';
import { loadAssignmentVersion } from './academic-assignment-version.read.helper';
import {
  ASSIGNMENT_LOCK,
  assertStaffAndCohort,
  parseRange,
  payloadOf,
} from './academic-assignment-version.write.helper';

/**
 * Publish a new version of an assignment. The prior published version is marked
 * superseded (kept, never deleted) before the new one is inserted.
 */
export async function supersedeAssignmentVersion(
  prisma: PrismaService,
  userId: string,
  assignmentKey: string,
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
  const digest = versionIntentDigest('ASSIGNMENT_SUPERSEDE', organizationId, {
    assignment_key: assignmentKey,
    ...payloadOf(dto),
  });
  return withNaturalKeyLock(
    prisma,
    ASSIGNMENT_LOCK,
    [tenantId, organizationId, assignmentKey],
    async (tx) => {
      const prior = await findVersionIntentResult(
        tx,
        tenantId,
        organizationId,
        dto.intent_id,
        'ASSIGNMENT_SUPERSEDE',
        digest,
      );
      if (prior)
        return loadAssignmentVersion(tx, tenantId, organizationId, prior);
      const current = await tx.academic_assignment_versions.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          assignment_key: assignmentKey,
          status: 'published',
        },
        select: { id: true, version_no: true },
      });
      if (!current)
        throw new NotFoundException('academic.assignment_not_found');
      await assertStaffAndCohort(tx, tenantId, organizationId, dto);
      const superseded = await tx.academic_assignment_versions.updateMany({
        where: {
          id: current.id,
          tenant_id: tenantId,
          organization_id: organizationId,
          status: 'published',
        },
        data: { status: 'superseded' },
      });
      if (superseded.count !== 1) {
        throw new ConflictException(
          'academic.assignment_superseded_concurrently',
        );
      }
      const latest = await tx.academic_assignment_versions.aggregate({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          assignment_key: assignmentKey,
        },
        _max: { version_no: true },
      });
      const created = await tx.academic_assignment_versions.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          assignment_key: assignmentKey,
          version_no: (latest._max.version_no ?? current.version_no) + 1,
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
        operation: 'ASSIGNMENT_SUPERSEDE',
        digest,
        resultId: created.id,
        actorId: userId,
      });
      return loadAssignmentVersion(tx, tenantId, organizationId, created.id);
    },
  ).catch(mapAcademicVersionError);
}
