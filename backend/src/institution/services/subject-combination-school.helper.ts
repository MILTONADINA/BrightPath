/**
 * Subject combinations inside the caller's school (BM-148). A combination with
 * no school is a tenant-wide definition and stays visible to every school.
 */
import { NotFoundException } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  organizationRecordScopeWhere,
} from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CreateSubjectCombinationDto } from '../dto/institution.dto';
import {
  INSTITUTION_STAFF_ROLES,
  soleSchoolOf,
  staffSchoolScope,
} from './institution-learner-scope.helper';

export async function listSubjectCombinations(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  granted?: ActorOrganizationScope,
) {
  // The portal's "Total Students" tile and per-card count read
  // `student_count`, which is neither a column on subject_combinations nor
  // anything this method used to return — so both rendered 0 for every
  // school. The number exists as a relation; count it here rather than
  // printing a zero that looks like a real enrolment figure.
  const scope = await staffSchoolScope(
    prisma,
    tenantId,
    userId,
    INSTITUTION_STAFF_ROLES,
    granted,
  );
  const rows = await prisma.subject_combinations.findMany({
    where: { tenant_id: tenantId, ...organizationRecordScopeWhere(scope) },
    orderBy: { combination_name: 'asc' },
    take: 100,
    include: {
      _count: {
        select: {
          // Only CURRENT members: a row is kept when a student changes
          // combination (`change_reason` exists for exactly that), so an
          // unfiltered count would keep charging a leaver against capacity.
          student_subject_combinations: { where: { status: 'active' } },
        },
      },
    },
  });
  return rows.map(({ _count, ...row }) => ({
    ...row,
    student_count: _count.student_subject_combinations,
  }));
}

/**
 * A learner is registered only for a combination of their own school, or one
 * with no school. Any other answers 404, as a missing one does.
 */
export async function assertCombinationOpenToLearner(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  combinationId: string,
): Promise<void> {
  const learner = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  const combination =
    learner &&
    (await prisma.subject_combinations.findFirst({
      where: {
        id: combinationId,
        tenant_id: tenantId,
        ...organizationRecordScopeWhere({
          tenantWide: false,
          organizationIds: [learner.organization_id],
        }),
      },
      select: { id: true },
    }));
  if (!combination) {
    throw new NotFoundException('Subject combination not found');
  }
}

export async function createCombination(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  data: CreateSubjectCombinationDto,
) {
  const scope = await staffSchoolScope(prisma, tenantId, userId);

  return prisma.subject_combinations.create({
    data: {
      tenant_id: tenantId,
      organization_id: soleSchoolOf(scope),
      combination_code: data.combination_code,
      combination_name: data.combination_name,
      stream: data.stream ?? null,
      subjects: data.subjects,
      requirements: data.requirements ?? null,
      career_paths: data.career_paths ?? null,
      max_capacity: data.max_capacity ?? null,
    },
  });
}
