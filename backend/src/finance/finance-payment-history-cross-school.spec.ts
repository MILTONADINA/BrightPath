/**
 * C12 / AZ-036 (H1) and AZ-050 (H2, history part): the staff payment-history
 * read is decided by the real Prisma `where` the controller builds, evaluated
 * here against in-memory rows. A dropped school predicate lets the school-B
 * row through and these specs fail.
 */
import { Prisma } from '@prisma/client';
import { FinancePaymentHistoryController } from './finance-payment-history.controller';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-22222222222a';
const SCHOOL_B = '22222222-2222-4222-8222-22222222222b';
const LEARNER_A = '33333333-3333-4333-8333-33333333333a';
const LEARNER_B = '33333333-3333-4333-8333-33333333333b';
const WITHDRAWN = '33333333-3333-4333-8333-33333333333d';
const MISSING = '33333333-3333-4333-8333-333333333399';

function student(id: string, organizationId: string, deletedAt: Date | null) {
  return {
    id,
    tenant_id: TENANT,
    organization_id: organizationId,
    profile_id: null,
    deleted_at: deletedAt,
    organizations: { id: organizationId, tenant_id: TENANT },
  };
}

function payment(id: string, learner: Row): Row {
  return {
    id,
    tenant_id: TENANT,
    student_id: learner.id,
    invoice_id: null,
    organization_id: null,
    guardian_id: null,
    deleted_at: null,
    amount: new Prisma.Decimal('1500.00'),
    currency: 'NGN',
    payment_method: 'cash',
    payment_date: new Date('2026-01-02T00:00:00.000Z'),
    payment_reference: `ref-${id}`,
    status: 'completed',
    created_at: new Date('2026-01-02T00:00:00.000Z'),
    students: learner,
    invoices: null,
  };
}

const ROWS: Row[] = [
  payment('pay-a', student(LEARNER_A, SCHOOL_A, null)),
  payment('pay-b', student(LEARNER_B, SCHOOL_B, null)),
  // AZ-050: a withdrawn (soft-deleted) learner keeps its financial history.
  payment(
    'pay-w',
    student(WITHDRAWN, SCHOOL_A, new Date('2026-06-01T00:00:00.000Z')),
  ),
];

function controller(): FinancePaymentHistoryController {
  const tx = {
    payments: {
      findMany: ({ where }: { where: Row }) =>
        Promise.resolve(ROWS.filter((row) => matches(row, where))),
      count: ({ where }: { where: Row }) =>
        Promise.resolve(ROWS.filter((row) => matches(row, where)).length),
    },
    $queryRaw: () =>
      Promise.resolve([
        { poisoned_invoice_relation: false, poisoned_payment_relation: false },
      ]),
  };
  const prisma = {
    ...tx,
    $transaction: (operation: (client: unknown) => Promise<unknown>) =>
      operation(tx),
  };
  return new FinancePaymentHistoryController(asPrisma(prisma));
}

function staff(scope: ActorOrganizationScope): RoleScopedRequest {
  const request: Partial<RoleScopedRequest> = {
    user: { sub: 'finance-a@example.test', tenant_id: TENANT },
    organizationScope: scope,
  };
  return request as RoleScopedRequest;
}

const SCHOOL_A_FINANCE = { tenantWide: false, organizationIds: [SCHOOL_A] };

describe('FinancePaymentHistoryController cross-school boundary (C12)', () => {
  it('AZ-036: school-A finance reads its own learner history', async () => {
    const page = await controller().getStudentPaymentHistory(
      staff(SCHOOL_A_FINANCE),
      LEARNER_A,
      {},
    );
    expect(page.data.map((item) => item.id)).toEqual(['pay-a']);
    expect(page.meta.total).toBe(1);
  });

  it('AZ-036: school-A finance cannot read a school-B learner history, and the answer equals a missing learner', async () => {
    const foreign = await controller().getStudentPaymentHistory(
      staff(SCHOOL_A_FINANCE),
      LEARNER_B,
      {},
    );
    const missing = await controller().getStudentPaymentHistory(
      staff(SCHOOL_A_FINANCE),
      MISSING,
      {},
    );
    expect(foreign.data).toEqual([]);
    expect(foreign.meta.total).toBe(0);
    expect(foreign).toEqual(missing);
  });

  it('AZ-036: a caller with no school scope rows sees nothing', async () => {
    const page = await controller().getStudentPaymentHistory(
      staff({ tenantWide: false, organizationIds: [] }),
      LEARNER_A,
      {},
    );
    expect(page.data).toEqual([]);
  });

  it('AZ-050: a withdrawn learner keeps readable financial history in its school', async () => {
    const page = await controller().getStudentPaymentHistory(
      staff(SCHOOL_A_FINANCE),
      WITHDRAWN,
      {},
    );
    expect(page.data.map((item) => item.id)).toEqual(['pay-w']);
  });
});
