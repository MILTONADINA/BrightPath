import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyActor } from './tvet-competency-scope';

/** Raw (jsonb-shaped) rule definition accepted by parseTvetCompetencyRule. */
export function tvetRuleDefinition(over: Record<string, unknown> = {}) {
  return {
    vocabulary: { competent: ['C'], notYetCompetent: ['NYC'] },
    components: [
      { key: 'theory', evidenceForms: ['written', 'oral'] },
      { key: 'practical', evidenceForms: ['practical'] },
    ],
    composition: { kind: 'all', components: ['theory', 'practical'] },
    accommodations: [
      { key: 'oral-alt', componentKey: 'theory', evidenceForm: 'oral' },
    ],
    assessorAuthority: {
      requireQualification: false,
      requireIndependence: false,
      requireSecondAssessor: false,
    },
    attemptPolicy: {
      maxAttempts: 3,
      windowDays: 90,
      minIntervalDays: null,
      costRequired: false,
      safetyPreconditions: [],
      appealRoute: 'appeals-office',
      remedialSupport: 'tutor',
    },
    awardRule: { requiredUnitKeys: ['u1'] },
    ...over,
  };
}

const MODELS = [
  'organizations',
  'staff',
  'students',
  'programs',
  'competency_rule_versions',
  'competency_unit_versions',
  'competency_attempts',
  'competency_component_outcomes',
  'competency_accommodations',
  'competency_assessor_qualifications',
  'competency_awards',
  'competency_award_decisions',
  'competency_outcome_invalidations',
  'programme_unit_references',
  'student_enrollments',
  'tvet_unit_instructor_assignments',
  'audit_logs',
] as const;
const METHODS = [
  'findFirst',
  'findMany',
  'findUnique',
  'count',
  'create',
  'groupBy',
  'update',
] as const;

/** The double: a PrismaService whose every listed model method is a jest.fn. */
export type TvetPrismaDouble = PrismaService &
  Record<(typeof MODELS)[number], Record<(typeof METHODS)[number], jest.Mock>> &
  ReturnType<typeof auditFactsFake> & {
    $transaction: jest.Mock;
  };

/** Loose prisma double: every model method is a jest.fn; tx === prisma. */
export function makeTvetPrisma(): TvetPrismaDouble {
  const prisma: Record<string, unknown> = {};
  for (const m of MODELS) {
    const model: Record<string, jest.Mock> = {};
    for (const fn of METHODS) model[fn] = jest.fn();
    prisma[m] = model;
  }
  Object.assign(prisma, auditFactsFake());
  // INV-AUTHZ-599: the learner is in an assigned class unless a test says not.
  (
    prisma.student_enrollments as Record<string, jest.Mock>
  ).findFirst.mockResolvedValue({ id: 'enr1' });
  // FR-023: no withdrawal unless a test says so.
  prisma.$queryRaw = jest.fn().mockResolvedValue([]);
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  return prisma as never;
}

export const SCHOOL = { tenantId: 't1', organizationId: 'org1' };

export function tvetActor(
  over: Partial<TvetCompetencyActor> = {},
): TvetCompetencyActor {
  return {
    userId: 'u1',
    roles: ['any'],
    scope: { tenantWide: false, organizationIds: ['org1'] },
    ...over,
  };
}

export function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
}
