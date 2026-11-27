import type { PrismaService } from '../prisma/prisma.service';
import type { TertiaryActor } from './tertiary-attendance-decisions.helper';

/** Test fixture for feature-86 service specs (not a spec itself). */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const LEARNER = '33333333-3333-4333-8333-333333333333';
export const COHORT = '44444444-4444-4444-8444-444444444444';
export const RULE = '55555555-5555-4555-8555-555555555555';
export const EXAM = '66666666-6666-4666-8666-666666666666';
export const INTENT = '77777777-7777-4777-8777-777777777777';

export const actor = (
  userId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
): TertiaryActor => ({
  tenantId: TENANT,
  organizationId: SCHOOL,
  userId,
});

const MODELS = [
  'tertiary_attendance_capability_grants',
  'tertiary_attendance_policy_rules',
  'attendance_late_policies',
  'attendance_policy_versions',
  'attendance_eligibility_decisions',
  'attendance_decision_appeals',
  'attendance_decision_appeal_outcomes',
  'attendance_notices',
  'attendance_notice_deliveries',
  'attendance_excuses',
  'attendance_excuse_decisions',
  'attendance_excuse_evidence',
  'attendance_sessions',
  'engagement_indicators',
  'academic_exceptions',
  'feature_phone_checkins',
  'capture_method_activation_evidence',
  'boundary_case_records',
  'students',
  'audit_logs',
] as const;

const METHODS = [
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'create',
  'createMany',
  'updateMany',
  'count',
] as const;

type ModelMock = Record<(typeof METHODS)[number], jest.Mock>;
export type PrismaMock = Record<(typeof MODELS)[number], ModelMock> & {
  $transaction: jest.Mock;
  $queryRaw: jest.Mock;
};

/** Every model method resolves null / [] / 0 unless a test overrides it. */
export function prismaMock(): PrismaMock {
  const mock = {} as PrismaMock;
  for (const model of MODELS) {
    mock[model] = {
      findFirst: jest.fn().mockResolvedValue(null),
      findFirstOrThrow: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
    };
  }
  mock.$queryRaw = jest.fn().mockResolvedValue([]);
  mock.$transaction = jest.fn((run: (tx: PrismaMock) => unknown) => run(mock));
  return mock;
}

export const asPrisma = (mock: PrismaMock) => mock as unknown as PrismaService;

/** Grant exactly the listed capabilities (deny-by-default otherwise). */
export function grant(mock: PrismaMock, ...capabilities: string[]): void {
  mock.tertiary_attendance_capability_grants.findFirst.mockImplementation(
    (args: { where: { capability: string } }) =>
      Promise.resolve(
        capabilities.includes(args.where.capability) ? { id: 'grant' } : null,
      ),
  );
}

/** An approved rule row of `kind` with the given JSON body. */
export function approvedRule(
  mock: PrismaMock,
  byKind: Record<string, unknown>,
): void {
  mock.tertiary_attendance_policy_rules.findFirst.mockImplementation(
    (args: { where: { id: string; kind: string } }) =>
      Promise.resolve(
        args.where.kind in byKind
          ? { id: args.where.id, version_no: 1, rule: byKind[args.where.kind] }
          : null,
      ),
  );
}

/** A live learner in the actor's leaf. */
export function learnerExists(mock: PrismaMock): void {
  mock.students.findFirst.mockResolvedValue({ id: LEARNER });
}
