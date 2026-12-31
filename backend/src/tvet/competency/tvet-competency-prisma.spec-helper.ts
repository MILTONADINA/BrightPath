import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';
import type { TvetCompetencyActor } from './tvet-competency-scope';

/** Test-only grant map: production grants are deny-by-default (empty). */
export const TVET_TEST_GRANTS = {
  granted: [
    'tvet.competency.unit_version.create',
    'tvet.competency.unit_version.read',
    'tvet.competency.programme_reference.create',
    'tvet.competency.attempt.open',
    'tvet.competency.outcome.record',
    'tvet.competency.accommodation.approve',
    'tvet.competency.progress.read',
    'tvet.competency.award.eligibility.read',
    'tvet.competency.award.decide',
  ],
};

const { id: _id, version: _v, ...definition } = tvetRuleFixture();
export const TVET_RULE_ROW = {
  id: 'rule-1',
  version_no: 1,
  definition,
  organization_id: 'org-1',
};

export const tvetGrantedActor: TvetCompetencyActor = {
  userId: 'user-1',
  roles: ['granted'],
  scope: { tenantWide: false, organizationIds: ['org-1'] },
};

export function tvetUniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
}

function model() {
  return {
    findFirst: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
    create: jest.fn(),
    groupBy: jest.fn().mockResolvedValue([]),
  };
}

export function makeTvetCompetencyPrisma() {
  const prisma = {
    organizations: model(),
    staff: model(),
    students: model(),
    competency_rule_versions: model(),
    competency_unit_versions: model(),
    competency_attempts: model(),
    competency_component_outcomes: model(),
    competency_outcome_invalidations: model(),
    competency_accommodations: model(),
    competency_assessor_qualifications: model(),
    tvet_unit_instructor_assignments: model(),
    programme_unit_references: model(),
    programs: model(),
    competency_award_decisions: model(),
    student_enrollments: model(),
    audit_logs: model(),
    ...auditFactsFake(),
    $transaction: jest.fn(),
    // FR-023: no withdrawal unless a test says so.
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  prisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
  prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
  prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
  prisma.competency_rule_versions.findFirst.mockResolvedValue(TVET_RULE_ROW);
  prisma.audit_logs.create.mockResolvedValue({});
  // INV-AUTHZ-599: the learner is in an assigned class unless a test says not.
  prisma.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}
export type TvetCompetencyPrismaMock = ReturnType<
  typeof makeTvetCompetencyPrisma
>;
