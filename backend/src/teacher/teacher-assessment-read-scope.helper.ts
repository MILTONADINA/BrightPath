import { Prisma } from '@prisma/client';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { TeacherCaller } from './teacher-caller';
import {
  loadEffectiveTeachingAssignments,
  parentClassScopeWhere,
  resolveTeacherCallerRoleRows,
} from './teacher-effective-assignment.helper';
import { roleRowsAuthorizingCapabilities } from '../common/organization-scope.helper';

const ASSESSMENT_LEADERSHIP_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'exam_officer',
  'deputy_academics',
  'director_of_studies',
];
const ASSESSMENT_TEACHING_ROLES = [
  'teacher',
  'class_teacher',
  'lecturer',
  'professor',
  'associate_professor',
  'senior_lecturer',
  'assistant_lecturer',
  'tutorial_assistant',
];

/** One readable-assessment predicate shared by list, detail, CAT, and term. */
export async function teacherAssessmentReadWhere(
  prisma: PrismaService,
  tenantId: string,
  caller: TeacherCaller,
): Promise<Prisma.assessmentsWhereInput> {
  const routeRows = await resolveTeacherCallerRoleRows(
    prisma,
    tenantId,
    caller,
  );
  const leadershipRows = roleRowsAuthorizingCapabilities(
    routeRows,
    ASSESSMENT_LEADERSHIP_ROLES,
  );
  const allowed: Prisma.assessmentsWhereInput[] = [];
  if (leadershipRows.length) {
    const scope = scopeFromRoleRows(leadershipRows);
    if (scope.tenantWide) return { tenant_id: tenantId };
    allowed.push({ classes: parentClassScopeWhere(scope) });
  }

  const teachingRows = roleRowsAuthorizingCapabilities(
    routeRows,
    ASSESSMENT_TEACHING_ROLES,
  );
  if (teachingRows.length) {
    const teachingScope = scopeFromRoleRows(teachingRows);
    const assignments = await loadEffectiveTeachingAssignments(
      prisma,
      tenantId,
      caller.userId,
      teachingScope,
    );
    const pairs = new Set(
      assignments
        .filter(({ parentClassId }) => parentClassId !== null)
        .map(
          ({ parentClassId, subjectId }) => `${parentClassId}\0${subjectId}`,
        ),
    );
    allowed.push(
      ...[...pairs].map((pair) => {
        const [classId, subjectId] = pair.split('\0');
        return { class_section_id: classId, subject_id: subjectId };
      }),
    );
  }
  return {
    tenant_id: tenantId,
    OR: allowed.length ? allowed : [{ id: { in: [] } }],
  };
}
