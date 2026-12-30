/**
 * US-31.8: statements are complete, multi-currency and reconstructable;
 * write-offs are bounded. Independent test: a statement with settled, pending,
 * disputed and indeterminate amounts across two currencies is grouped and
 * complete; every write-off and receipt route is denied by default until the
 * owner decides the grant (OWNER-GRANT-001) and the profile admits it.
 */
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RecordBoundaryWriteoffController } from './finance-writeoff.controller';
import { RecordBoundaryStatementReceiptController } from './statement-receipt.controller';
import {
  RecordBoundaryStatementCohortController,
  STATEMENT_VIEW_CAPABILITY,
} from './statement-cohort.controller';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../../auth/role-grants/school-capability.guard';
import { RecordBoundaryStatementCohortService } from './statement-cohort.service';
import * as statementHelper from '../../finance/finance-student-statement.helper';
import { isWriteoffProfileApproved } from './finance-writeoff-policy.helper';
import { isStatementReceiptProfileApproved } from './statement-receipt-settlement.helper';
import { isPayerRecipientPolicyApproved } from './statement-receipt-delivery.helper';

function roles(controller: { prototype: object }, method: string): unknown {
  const handler = (controller.prototype as Record<string, unknown>)[
    method
  ] as object;
  return Reflect.getMetadata(ROLES_KEY, handler);
}

const SNAPSHOT = {
  data: {
    invoices: [
      {
        id: 'i1',
        currency: 'KES',
        total_amount: '300000.00',
        amount_paid: '100000.00',
        status: 'partial',
      },
      {
        id: 'i2',
        currency: 'USD',
        total_amount: '10000.00',
        amount_paid: '0.00',
        status: 'pending',
      },
    ],
    payments: [
      {
        id: 'p-settled',
        currency: 'KES',
        amount: '100000.00',
        status: 'completed',
      },
      { id: 'p-pending', currency: 'USD', amount: '500.00', status: 'pending' },
      {
        id: 'p-disputed',
        currency: 'KES',
        amount: '200.00',
        status: 'disputed',
      },
      {
        id: 'p-indeterminate',
        currency: 'USD',
        amount: '50.00',
        status: 'processing',
      },
    ],
    summary: {
      totalInvoiced: null,
      totalPaid: null,
      totalOutstanding: null,
      currencies: ['KES', 'USD'],
      byCurrency: [
        {
          currency: 'KES',
          totalInvoiced: '300000.00',
          totalPaid: '100000.00',
          totalOutstanding: '200000.00',
        },
        {
          currency: 'USD',
          totalInvoiced: '10000.00',
          totalPaid: '0.00',
          totalOutstanding: '10000.00',
        },
      ],
    },
  },
  meta: {
    asOf: '2026-11-12T06:00:00.000Z',
    generatedAt: '2026-11-12T06:00:00.000Z',
    cohortId: 'a'.repeat(64),
    sourceVersion: 'b'.repeat(64),
    currencies: ['KES', 'USD'],
    coverage: { capped: false, estimated: false },
    authorization: { scope: 'school' },
  },
};

afterEach(() => jest.restoreAllMocks());

describe('US-31.8 statements are complete and grouped by currency', () => {
  it('a payer statement with settled, pending, disputed and indeterminate rows is complete and never summed', async () => {
    jest
      .spyOn(statementHelper, 'getStudentStatementSnapshot')
      .mockResolvedValue(SNAPSHOT as never);
    const service = new RecordBoundaryStatementCohortService({} as never);
    const scope = { tenantWide: false, organizationIds: ['school'] };
    const page = await service.page('tenant', 'student', scope, {
      kind: 'payments',
      limit: 2,
    });
    expect(page.page.cohortRowCount).toBe(4);
    expect(page.totals.map((g) => g.currency)).toEqual(['KES', 'USD']);
    expect(page.meta.coverage).toEqual({ capped: false, estimated: false });

    const next = await service.page('tenant', 'student', scope, {
      kind: 'payments',
      limit: 2,
      after: page.page.nextCursor ?? undefined,
      cohort_id: page.meta.cohortId,
      source_version: page.meta.sourceVersion,
    });
    const statuses = [...page.data, ...next.data].map((row) => row.status);
    expect(statuses).toEqual([
      'completed',
      'pending',
      'disputed',
      'processing',
    ]);
    expect(next.totals).toEqual(page.totals);
  });

  it('the statement export writes its audit row and agrees with the view by currency', async () => {
    jest
      .spyOn(statementHelper, 'getStudentStatementSnapshot')
      .mockResolvedValue(SNAPSHOT as never);
    const prisma = { audit_logs: { create: jest.fn().mockResolvedValue({}) } };
    const service = new RecordBoundaryStatementCohortService(prisma as never);
    const scope = { tenantWide: false, organizationIds: ['school'] };
    const view = await service.page('tenant', 'student', scope, {
      kind: 'invoices',
    });
    const exported = await service.export('actor', 'tenant', 'student', scope, {
      intent_id: '11111111-1111-4111-8111-111111111111',
      cohort_id: view.meta.cohortId,
    });
    expect(exported.totals).toEqual(view.totals);
    expect(prisma.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'STATEMENT_EXPORT',
    );
  });
});

describe('US-31.8 write-offs and receipts are denied by default', () => {
  it('no release profile or recipient policy admits them yet', () => {
    expect(isWriteoffProfileApproved()).toBe(false);
    expect(isStatementReceiptProfileApproved()).toBe(false);
    expect(isPayerRecipientPolicyApproved()).toBe(false);
  });

  it.each([
    [RecordBoundaryWriteoffController, 'prepare'],
    [RecordBoundaryWriteoffController, 'approve'],
    [RecordBoundaryWriteoffController, 'list'],
    [RecordBoundaryWriteoffController, 'get'],
    [RecordBoundaryStatementReceiptController, 'issue'],
    [RecordBoundaryStatementReceiptController, 'correct'],
    [RecordBoundaryStatementReceiptController, 'deliver'],
    [RecordBoundaryStatementReceiptController, 'get'],
    [RecordBoundaryStatementReceiptController, 'delivered'],
    [RecordBoundaryStatementCohortController, 'export'],
  ])(
    '%p.%s declares no granted role (RolesGuard fails closed)',
    (controller, method) => {
      expect(roles(controller, method)).toEqual([]);
    },
  );

  // Row 41 (BP-STATEMENT-VIEW-001), OWNER_DECISIONS_2026-10-07.md:699 (role names are
  // labels): the page is decided by the current school grant, never by a
  // role label, so a tenant-wide role row can no longer widen it past a school.
  it('the statement page is decided by the BP-STATEMENT-VIEW-001 school grant, not a role label', () => {
    const page = RecordBoundaryStatementCohortController.prototype.page;
    expect(
      roles(RecordBoundaryStatementCohortController, 'page'),
    ).toBeUndefined();
    expect(Reflect.getMetadata('__guards__', page)).toEqual([
      SchoolCapabilityGuard,
    ]);
    expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, page)).toEqual([
      STATEMENT_VIEW_CAPABILITY,
    ]);
    expect(STATEMENT_VIEW_CAPABILITY).toBe('BP-STATEMENT-VIEW-001');
    expect(
      Reflect.getMetadata(
        '__guards__',
        RecordBoundaryStatementCohortController,
      ),
    ).toEqual([SupabaseGuard]);
  });

  it('the statement export still fails closed through RolesGuard with no role', () => {
    const exportHandler =
      RecordBoundaryStatementCohortController.prototype.export;
    expect(Reflect.getMetadata('__guards__', exportHandler)).toEqual([
      RolesGuard,
    ]);
  });
});
