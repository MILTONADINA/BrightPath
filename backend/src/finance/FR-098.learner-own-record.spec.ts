import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { APP_ROLES } from '../auth/app-roles';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { requestSnapshotPrisma } from '../common/testing/request-snapshot-prisma.spec-helper';
import { FinanceStudentRecordGuard } from './finance-student-record.guard';
import { findPaymentsByInvoiceIds } from './payments-scoped-read.helper';
import { resolveAccessibleStudentIds } from './payments-scope.util';

/**
 * Feature 30 FR-098 (PROVISIONAL): a learner's own fee reads ask for a LIVE
 * learner identity. ROLE-LABEL CASE: the real RolesGuard admits the `student`
 * label first (the label `POST /students/provisioned-account` writes); the
 * record guard then decides from the learner row.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const LEARNER = '66666666-6666-4666-8666-666666666666';
const USER = '99999999-9999-4999-8999-999999999999';

const learner = (over: Row = {}): Row => ({
  id: LEARNER,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  profile_id: USER,
  deleted_at: null,
  current_status: 'active',
  organizations: { tenant_id: TENANT },
  profiles: { tenant_id: TENANT },
  ...over,
});

const reflector = {
  getAllAndOverride: jest.fn((key: string) =>
    key === ROLES_KEY ? [APP_ROLES.STUDENT, APP_ROLES.PARENT] : undefined,
  ),
} as never;

function build(row: Row, role: string = APP_ROLES.STUDENT) {
  const pick = async (args: { where?: Row }) =>
    matches(row, args.where ?? {}) ? row : null;
  return {
    ...requestSnapshotPrisma(TENANT, {
      user_roles: {
        findMany: async () => [
          {
            role,
            tenant_id: TENANT,
            organization_id: SCHOOL,
          },
        ],
      },
    }),
    students: {
      findFirst: pick,
      findMany: async (args: { where?: Row }) => {
        const found = await pick(args);
        return found ? [found] : [];
      },
    },
    guardians: { findFirst: async () => null, findMany: async () => [] },
    learner_relationships: { findMany: async () => [] },
    organizations: { findMany: async () => [], findFirst: async () => null },
  };
}

async function read(row: Row, role?: string) {
  const prisma = build(row, role);
  const request = {
    user: { sub: USER, tenant_id: TENANT },
    headers: {},
    query: {},
    body: {},
    params: { studentId: LEARNER },
  } as RoleScopedRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as ExecutionContext;
  await new RolesGuard(reflector, asPrisma(prisma)).canActivate(context);
  return new FinanceStudentRecordGuard(asPrisma(prisma)).canActivate(context);
}

const ownPaymentIds = (row: Row) =>
  resolveAccessibleStudentIds(
    asPrisma(build(row)),
    USER,
    TENANT,
    [APP_ROLES.STUDENT],
    { liveSelfOnly: true },
  );

/** The by-invoice read itself; `true` when it asked for any payment. */
async function askedForPayments(row: Row) {
  const findMany = jest.fn(async () => []);
  const tx = {
    ...build(row),
    $queryRaw: async () => [],
    payments: { findMany },
  };
  const prisma = {
    profiles: { findUnique: async () => ({ tenant_id: TENANT }) },
    $transaction: async (run: (client: unknown) => unknown) => run(tx),
  };
  await findPaymentsByInvoiceIds(
    asPrisma(prisma),
    USER,
    ['77777777-7777-4777-8777-777777777777'],
    [APP_ROLES.STUDENT],
  );
  return findMany.mock.calls.length > 0;
}

const NOT_LIVE: [string, Row][] = [
  ['withdrawn', { current_status: 'withdrawn' }],
  ['soft-deleted', { deleted_at: new Date('2026-11-01T00:00:00Z') }],
];

describe('FR-098 a learner reads own fee records', () => {
  it('admits a live learner to the own record (role-label case)', async () => {
    await expect(read(learner())).resolves.toBe(true);
    await expect(ownPaymentIds(learner())).resolves.toEqual([LEARNER]);
  });

  it.each(NOT_LIVE)('refuses a %s learner with 403', async (_name, over) => {
    await expect(read(learner(over))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it.each(NOT_LIVE)(
    'answers no own payments to a %s learner',
    async (_name, over) => {
      await expect(ownPaymentIds(learner(over))).resolves.toEqual([]);
    },
  );

  it.each(NOT_LIVE)(
    'refuses a %s learner who also holds the parent label',
    async (_name, over) => {
      await expect(
        read(learner(over), APP_ROLES.PARENT),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it('the by-invoice read asks for the payments of a live learner only', async () => {
    await expect(askedForPayments(learner())).resolves.toBe(true);
    await expect(
      askedForPayments(learner({ current_status: 'withdrawn' })),
    ).resolves.toBe(false);
  });

  it('refuses a learner row of another tenant', async () => {
    const foreign = learner({
      tenant_id: OTHER_TENANT,
      organizations: { tenant_id: OTHER_TENANT },
      profiles: { tenant_id: OTHER_TENANT },
    });
    await expect(read(foreign)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(ownPaymentIds(foreign)).resolves.toEqual([]);
  });
});
