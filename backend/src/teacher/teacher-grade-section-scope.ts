import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { TeacherCaller } from './teacher-caller';
import { assertClassSubjectAccess } from './teacher-grade-refs.guard';
import {
  AssessmentRosterPageQuery,
  loadAssessmentRosterPage,
} from './teacher-assessment-roster.helper';
import { gradeRolesEffectiveAtTarget } from '../grades/grades-write-organization.guard';
import {
  assignmentMatchesTarget,
  loadEffectiveTeachingAssignments,
  resolveTeachingTarget,
} from './teacher-effective-assignment.helper';

const UNFILTERED_ROLES = new Set([
  'admin',
  'school_admin',
  'principal',
  'owner',
  'school_owner',
  'exam_officer',
  'hod',
  'hod_tvet',
]);
const MAX_GRADE_SECTIONS = 500;

/** Exact class-section ids a plain instructor may grade for a parent/subject. */
export async function gradeSectionScope(
  prisma: PrismaService,
  parentClassId: string,
  subjectId: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<string[] | null> {
  if (!userId) return null;
  const target = await resolveTeachingTarget(prisma, tenantId, parentClassId);
  const effective = await gradeRolesEffectiveAtTarget(
    prisma,
    tenantId,
    userId,
    roles ?? [],
    target.organizationId,
  );
  if (effective.some((role) => UNFILTERED_ROLES.has(role))) return null;
  const rows = (
    await loadEffectiveTeachingAssignments(prisma, tenantId, userId, {
      tenantWide: false,
      organizationIds: target.organizationId ? [target.organizationId] : [],
    })
  ).filter((assignment) =>
    assignmentMatchesTarget(assignment, target, subjectId),
  );
  if (rows.length > MAX_GRADE_SECTIONS) {
    throw new ServiceUnavailableException(
      'Teacher grade scope exceeds the safe section limit',
    );
  }
  const ids = [...new Set(rows.map((row) => row.classSectionId))];
  if (ids.length === 0) {
    throw new ForbiddenException(
      'You can only grade class sections assigned to you',
    );
  }
  return ids;
}

export function assertSectionsWithinGradeScope(
  sections: Iterable<string>,
  allowed: string[] | null,
): void {
  if (allowed == null) return;
  const accepted = new Set(allowed);
  if ([...sections].some((section) => !accepted.has(section))) {
    throw new ForbiddenException(
      'One or more students are outside your assigned class section',
    );
  }
}

export async function loadAuthorizedAssessmentRosterPage(
  prisma: PrismaService,
  ownership: GradesOwnershipService,
  input: {
    assessmentId: string;
    tenantId: string;
    classId: string;
    subjectId: string;
    termId: string;
    caller?: TeacherCaller;
  },
  query?: AssessmentRosterPageQuery,
) {
  await assertClassSubjectAccess(
    prisma,
    ownership,
    input.classId,
    input.subjectId,
    input.tenantId,
    input.caller?.userId,
    input.caller?.roles,
  );
  const classSectionIds = await gradeSectionScope(
    prisma,
    input.classId,
    input.subjectId,
    input.tenantId,
    input.caller?.userId,
    input.caller?.roles,
  );
  return loadAssessmentRosterPage(
    prisma,
    {
      assessmentId: input.assessmentId,
      tenantId: input.tenantId,
      classId: input.classId,
      termId: input.termId,
      classSectionIds,
    },
    query,
  );
}
