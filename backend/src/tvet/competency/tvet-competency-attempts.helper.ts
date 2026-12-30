import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetAccommodationRecord } from './tvet-competency-accommodation';
import type { TvetAssessorContext } from './tvet-competency-assessor';
import type { TvetCompetencySchool } from './tvet-competency-scope';

export const TVET_ATTEMPT_SELECT = {
  id: true,
  student_id: true,
  unit_version_id: true,
  rule_version_id: true,
  attempt_no: true,
  policy_snapshot: true,
  support_offered: true,
  appeal_state: true,
  opened_by: true,
  opened_at: true,
  request_digest: true,
} as const;

export const TVET_OUTCOME_SELECT = {
  id: true,
  attempt_id: true,
  component_key: true,
  value: true,
  assessor_staff_id: true,
  evidence_form: true,
  evidence_refs: true,
  accommodation_id: true,
  rule_version_id: true,
  unit_version_id: true,
  recorded_at: true,
  request_digest: true,
} as const;

/** Bound: an attempt holds at most components x assessors outcomes. */
const OUTCOMES_PER_ATTEMPT_CAP = 100;

export async function loadTvetAttemptOutcomes(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  attemptId: string,
) {
  return prisma.competency_component_outcomes.findMany({
    where: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      attempt_id: attemptId,
    },
    orderBy: { recorded_at: 'asc' },
    take: OUTCOMES_PER_ATTEMPT_CAP,
    select: TVET_OUTCOME_SELECT,
  });
}

/** FR-023: grants of this school with a withdrawal in force at `at`. */
async function loadTvetWithdrawnGrants(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  grantIds: string[],
  at: Date,
): Promise<Set<string>> {
  if (!grantIds.length) return new Set();
  const rows = await prisma.$queryRaw<
    Array<{ qualification_id: string }>
  >(Prisma.sql`
    SELECT qualification_id FROM public.competency_assessor_qualification_withdrawals
    WHERE tenant_id=${school.tenantId}::uuid AND organization_id=${school.organizationId}::uuid
      AND qualification_id = ANY(${grantIds}::uuid[])
      AND effective_from <= ${at}::timestamptz`);
  return new Set(rows.map((row) => row.qualification_id));
}

/**
 * Assessor context from data, never role labels: qualification rows of this
 * school and whether the assessor is an assigned trainer for the unit.
 * The trainer source is the legacy unit assignment matched on unit_code.
 */
export async function loadTvetAssessorContext(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  staffId: string,
  unitKey: string,
  at: Date = new Date(),
): Promise<TvetAssessorContext> {
  const [qualifications, trainer] = await Promise.all([
    prisma.competency_assessor_qualifications.findMany({
      where: {
        tenant_id: school.tenantId,
        organization_id: school.organizationId,
        staff_id: staffId,
      },
      orderBy: { valid_from: 'desc' },
      take: 100,
      select: {
        id: true,
        rule_version_id: true,
        unit_key: true,
        valid_from: true,
        valid_until: true,
        external: true,
      },
    }),
    prisma.tvet_unit_instructor_assignments.findFirst({
      where: {
        tenant_id: school.tenantId,
        instructor_id: staffId,
        is_active: true,
        competency_units: {
          tenant_id: school.tenantId,
          unit_code: unitKey,
          programs: { organization_id: school.organizationId },
        },
      },
      select: { id: true },
    }),
  ]);
  const withdrawn = await loadTvetWithdrawnGrants(
    prisma,
    school,
    qualifications.map((q) => q.id),
    at,
  );
  return {
    staffId,
    qualifications: qualifications
      .filter((q) => !withdrawn.has(q.id))
      .map((q) => ({
        ruleVersionId: q.rule_version_id,
        unitKey: q.unit_key,
        validFrom: q.valid_from,
        validUntil: q.valid_until,
        external: q.external,
      })),
    trainerOfLearnerForUnit: trainer !== null,
    // No conflict-of-interest declaration source exists yet (open question):
    // this is NOT an enforced check until such a record is specified.
    declaredConflict: false,
  };
}

/**
 * Accommodation records for one learner and unit version. A record that a
 * later record supersedes is treated as withdrawn (the later one governs).
 */
export async function loadTvetAccommodations(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  studentId: string,
  unitVersionId: string,
): Promise<TvetAccommodationRecord[]> {
  const rows = await prisma.competency_accommodations.findMany({
    where: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      student_id: studentId,
      unit_version_id: unitVersionId,
    },
    orderBy: { created_at: 'desc' },
    take: 100,
    select: {
      id: true,
      accommodation_key: true,
      student_id: true,
      unit_version_id: true,
      rule_version_id: true,
      approved_by: true,
      approval_reference: true,
      withdrawn: true,
      supersedes: true,
    },
  });
  return rows.map((r) => ({
    id: r.id,
    accommodationKey: r.accommodation_key,
    studentId: r.student_id,
    unitVersionId: r.unit_version_id,
    ruleVersionId: r.rule_version_id,
    approvedBy: r.approved_by,
    approvalReference: r.approval_reference,
    withdrawn: r.withdrawn || rows.some((o) => o.supersedes === r.id),
  }));
}

export function stripTvetDigest<T extends { request_digest: string }>(
  row: T,
): Omit<T, 'request_digest'> {
  const { request_digest: _d, ...rest } = row;
  void _d;
  return rest;
}
