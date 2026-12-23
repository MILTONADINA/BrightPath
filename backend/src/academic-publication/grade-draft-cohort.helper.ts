import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  assertLiveAssignment,
  loadScopedAssessment,
  membershipGradeRoster,
  rosterWhere,
} from './grade-target.helper';
import { excludingSuperseded } from '../enrolment-read/superseded.helper';
import { versionScope } from './grade-version-store.helper';
import {
  toGradeVersionView,
  type GradeVersionView,
} from './grade-version-view.helper';

/** INV-AUTHZ-046: a supporting reference list is bounded at 100 and reports truncation. */
export const GRADE_DRAFT_COHORT_MAX = 100;

export interface GradeDraftCohortLearner {
  learner_id: string;
  label: string;
}

export interface GradeDraftCohortView {
  assessment_id: string;
  /** The exact server maximum the draft write enforces, as a decimal string. */
  max_value: string;
  learners: GradeDraftCohortLearner[];
  /** Newest version per listed learner; a learner with no version is absent. */
  latest_versions: GradeVersionView[];
  /** True when the roster has more than GRADE_DRAFT_COHORT_MAX learners; the list is then incomplete. */
  truncated: boolean;
}

const LEARNER_LABEL_SELECT = {
  student_id: true,
  students: {
    select: {
      admission_number: true,
      profiles: { select: { full_name: true } },
    },
  },
} satisfies Prisma.student_enrollmentsSelect;

type RosterRow = Prisma.student_enrollmentsGetPayload<{
  select: typeof LEARNER_LABEL_SELECT;
}>;

/** Labels of the members placed in the roster, inside the actor's school. */
async function memberRows(
  prisma: PrismaService,
  actor: AcademicActor,
  learnerIds: string[],
): Promise<RosterRow[]> {
  const ids = [...new Set(learnerIds)];
  const students = await prisma.students.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      deleted_at: null,
      id: { in: ids },
    },
    select: { id: true, ...LEARNER_LABEL_SELECT.students.select },
    take: ids.length,
  });
  return students.map(({ id, ...student }) => ({
    student_id: id,
    students: student,
  }));
}

function learnerLabel(row: RosterRow): string {
  const name = row.students?.profiles?.full_name?.trim();
  return name || row.students?.admission_number || 'Unnamed learner';
}

/**
 * The BP-GRADE-DRAFT-001 supporting read (INV-AUTHZ-046): the roster the draft
 * write accepts and the newest version of each listed learner, for one
 * assessment. It applies the draft write's own checks in the same order: the
 * assessment inside the actor's tenant AND school (404 otherwise), then a LIVE
 * teaching assignment for its class and subject (403 otherwise), then the
 * write's roster predicate (rosterWhere). Nothing outside that roster, that
 * assessment and that school is read.
 */
export async function readGradeDraftCohort(
  prisma: PrismaService,
  actor: AcademicActor,
  assessmentId: string,
): Promise<GradeDraftCohortView> {
  const assessment = await loadScopedAssessment(prisma, actor, assessmentId);
  await assertLiveAssignment(prisma, actor, assessment);
  const members = await membershipGradeRoster(prisma, actor, assessment);
  const legacy = await prisma.student_enrollments.findMany({
    where: excludingSuperseded(
      rosterWhere(actor, assessment),
      members.superseded,
    ),
    select: LEARNER_LABEL_SELECT,
    distinct: ['student_id'],
    orderBy: { student_id: 'asc' },
    take: GRADE_DRAFT_COHORT_MAX + 1,
  });
  const rows = members.placed.length
    ? [
        ...legacy,
        ...(await memberRows(
          prisma,
          actor,
          members.placed.map((m) => m.learnerId),
        )),
      ].sort((a, b) => a.student_id.localeCompare(b.student_id))
    : legacy;
  const truncated = rows.length > GRADE_DRAFT_COHORT_MAX;
  const listed = rows.slice(0, GRADE_DRAFT_COHORT_MAX);
  const learnerIds = listed.map((row) => row.student_id);
  const versions =
    learnerIds.length === 0
      ? []
      : await prisma.grade_versions.findMany({
          // prisma-scan-allow-unbounded: bounded by one assessment and at most
          // GRADE_DRAFT_COHORT_MAX listed learners; `take` would cut a learner's
          // newest version before `distinct` picks it.
          where: {
            ...versionScope(actor),
            assessment_id: assessment.id,
            learner_id: { in: learnerIds },
          },
          distinct: ['learner_id'],
          orderBy: [{ learner_id: 'asc' }, { version: 'desc' }],
        });
  return {
    assessment_id: assessment.id,
    max_value: assessment.maxValue.toString(),
    learners: listed.map((row) => ({
      learner_id: row.student_id,
      label: learnerLabel(row),
    })),
    latest_versions: versions.map(toGradeVersionView),
    truncated,
  };
}
