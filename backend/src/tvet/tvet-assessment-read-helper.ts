import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CompetencyAssessmentCaller } from './tvet-assessment-ownership';
import { COMPETENCY_ASSESSMENT_INCLUDE } from './tvet-assessments.helpers';
import { isInstructorOnlyCaller } from './tvet-instructor-scope.helper';
import {
  MISSING_TVET_ACTOR,
  TVET_ASSESSMENT_READ_ROLES,
  TVET_PROGRESS_READ_ROLES,
  competencyAssessmentOrganizationWhere,
  programOrganizationWhere,
  resolveTvetOrganizationScope,
} from './tvet-organization-scope.helper';

export interface CompetencyAssessmentFilters {
  studentId?: string;
  unitId?: string;
  assessorId?: string;
  result?: string;
  fromDate?: Date;
  toDate?: Date;
}

export async function findCompetencyAssessmentsForCaller(
  prisma: PrismaService,
  tenantId: string,
  filters: CompetencyAssessmentFilters | undefined,
  caller: CompetencyAssessmentCaller | undefined,
) {
  const scope = await resolveTvetOrganizationScope(
    prisma,
    tenantId,
    caller?.actorUserId ?? MISSING_TVET_ACTOR,
    TVET_ASSESSMENT_READ_ROLES,
  );
  const where: Prisma.competency_assessmentsWhereInput = {
    tenant_id: tenantId,
    ...competencyAssessmentOrganizationWhere(scope),
    ...(isInstructorOnlyCaller(caller)
      ? {
          AND: [
            {
              competency_units: {
                tvet_unit_instructor_assignments: {
                  some: {
                    tenant_id: tenantId,
                    instructor_id: caller!.userId,
                    is_active: true,
                  },
                },
              },
            },
          ],
        }
      : {}),
    ...(filters?.studentId ? { student_id: filters.studentId } : {}),
    ...(filters?.unitId ? { unit_id: filters.unitId } : {}),
    ...(filters?.assessorId ? { assessor_id: filters.assessorId } : {}),
    ...(filters?.result ? { overall_result: filters.result } : {}),
    ...(filters?.fromDate || filters?.toDate
      ? {
          assessment_date: {
            ...(filters.fromDate ? { gte: filters.fromDate } : {}),
            ...(filters.toDate ? { lte: filters.toDate } : {}),
          },
        }
      : {}),
  };
  return prisma.competency_assessments.findMany({
    where,
    include: COMPETENCY_ASSESSMENT_INCLUDE,
    orderBy: { assessment_date: 'desc' },
    take: 100,
  });
}

export async function assertCompetencyProgressTarget(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  programId: string | undefined,
  actorUserId: string,
) {
  const scope = await resolveTvetOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TVET_PROGRESS_READ_ROLES,
  );
  const [student, program] = await Promise.all([
    prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
      select: { organization_id: true },
    }),
    programId
      ? prisma.programs.findFirst({
          where: {
            id: programId,
            tenant_id: tenantId,
            ...programOrganizationWhere(scope),
          },
          select: { organization_id: true },
        })
      : Promise.resolve(null),
  ]);
  if (!student) throw new NotFoundException('Student not found');
  if (programId && !program) throw new NotFoundException('Program not found');
  if (program && program.organization_id !== student.organization_id) {
    throw new NotFoundException('Program not found for student school');
  }
}

export async function findCompetencyAssessmentTargetForCaller(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller: CompetencyAssessmentCaller | undefined,
  capabilityRoles: readonly string[],
) {
  const scope = await resolveTvetOrganizationScope(
    prisma,
    tenantId,
    caller?.actorUserId ?? MISSING_TVET_ACTOR,
    capabilityRoles,
  );
  const assessment = await prisma.competency_assessments.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      ...competencyAssessmentOrganizationWhere(scope),
    },
  });
  if (!assessment) throw new NotFoundException('Assessment not found');
  return assessment;
}
