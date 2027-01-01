/**
 * B1231: every read the finance collection, payments, reports and adjustments
 * screens make admits a caller through a STORED grant and refuses everyone
 * else. Real controllers, guards, validation and grant readers; only the
 * session (SupabaseGuard), persistence and the domain services are doubles. The
 * holder has access_grants rows and no user_roles row.
 */
import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import {
  ADMIN,
  grantStoreFake,
  matches,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { LegacyPaymentEditDisposition } from './payment-edit-disposition.helper';
import { buildFinanceReleaseAdmission } from '../finance-collection/applicability/finance-collection-release-admission.helper';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { FinanceFeeItemController } from '../finance-collection/fee-policy/finance-fee-item.controller';
import { FinanceFeeItemService } from '../finance-collection/fee-policy/finance-fee-item.service';
import { FinanceLedgerAllocationController } from '../finance-collection/ledger/ledger-allocation.controller';
import { FinanceLedgerAllocationService } from '../finance-collection/ledger/ledger-allocation.service';
import { FinanceObligationBatchController } from '../finance-collection/obligations/finance-obligation-batch.controller';
import { FinanceObligationBatchService } from '../finance-collection/obligations/finance-obligation-batch.service';
import { grantCapability } from '../school-capability-grants/school-capability-grants.lifecycle.helper';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { FeePolicyPublishService } from './fee-policy-publish.service';
import { FeePolicyService } from './fee-policy.service';
import { FinanceFeePolicyController } from './finance-fee-policy.controller';
import { FinanceInvoiceOpsController } from './finance-invoice-ops.controller';
import { FinanceInvoiceOpsService } from './finance-invoice-ops.service';
import { FinancePaymentsController } from './finance-payments.controller';
import { FinancePaymentsExtraController } from './finance-payments-extra.controller';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { FinanceStudentUnpaidInvoicesController } from './finance-student-unpaid-invoices.controller';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceStudentsService } from './finance-students.service';
import { InvoicesService } from './invoices.service';
import { LegacySettlementDelegationService } from './legacy-settlement-delegation.service';
import { PaymentsExportQueryService } from './payments-export-query.service';
import { PaymentsService } from './payments.service';

const ID = '77777777-7777-4777-8777-777777777777';
const REQUIREMENTS = [
  'BP-FEE-ITEM-001',
  'BP-FEE-POLICY-DRAFT-001',
  'BP-INVOICE-ISSUE-001',
  'BP-PAYMENT-ALLOCATE-001',
];
/** A staging manifest signing the cells the registers hold PENDING. */
const SIGNED_CELLS = Object.fromEntries(
  REQUIREMENTS.map((id) => [
    id,
    Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [
        String(i + 1).padStart(3, '0'),
        'APPLIES',
      ]),
    ),
  ]),
);

const reads = {
  feeItems: jest.fn(async () => ({ data: [] })),
  drafts: jest.fn(async () => ({ data: [] })),
  draft: jest.fn(async () => ({})),
  batch: jest.fn(async () => ({})),
  batchItems: jest.fn(async () => ({ data: [] })),
  allocations: jest.fn(async () => ({ data: [] })),
  statementList: jest.fn(async () => ({ data: [] })),
  statement: jest.fn(async () => ({})),
  unpaid: jest.fn(async () => []),
  payments: jest.fn(async () => ({ data: [] })),
  paymentExport: jest.fn(async () => ({ data: [] })),
  invoiceExport: jest.fn(async () => []),
};

/** [route, the read it reaches]: admitted by the finance_preparer role grant. */
const ROLE_GRANT_ROUTES: [string, jest.Mock][] = [
  ['/finance/fee-items', reads.feeItems],
  ['/finance/fee-policy-drafts', reads.drafts],
  [`/finance/fee-policy-drafts/${ID}`, reads.draft],
  [`/finance/obligation-batches/${ID}`, reads.batch],
  [`/finance/obligation-batches/${ID}/items`, reads.batchItems],
  [`/finance/settlements/${ID}/allocations`, reads.allocations],
  ['/finance/students/list-for-statements', reads.statementList],
  [`/finance/students/${ID}/statement`, reads.statement],
  [`/finance/students/${ID}/invoices/unpaid`, reads.unpaid],
];
/** Admitted by a named school grant only; the value is that capability. */
const NAMED_GRANT_ROUTES: [string, jest.Mock, string][] = [
  ['/finance/payments', reads.payments, 'finance.report.view'],
  [
    '/finance/payments/export-page',
    reads.paymentExport,
    'finance.export.generate',
  ],
  ['/finance/invoices/export', reads.invoiceExport, 'finance.export.generate'],
];
const ALL_ROUTES: [string, jest.Mock][] = [
  ...ROLE_GRANT_ROUTES,
  ...NAMED_GRANT_ROUTES.map(
    ([path, read]) => [path, read] as [string, jest.Mock],
  ),
];

const grants = grantStoreFake();

type Row = Record<string, unknown>;

/**
 * The shared fake ignores `has` and `isEmpty`, which would let any named grant
 * answer for any capability. Both are applied here; the rest is delegated.
 */
function holds(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'AND')
      return (condition as Row[]).every((part) => holds(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => holds(row, part));
    const test = (condition ?? {}) as { has?: unknown; isEmpty?: boolean };
    const list = (row[key] ?? []) as unknown[];
    if (test.has !== undefined) return list.includes(test.has);
    if (test.isEmpty !== undefined) return (list.length === 0) === test.isEmpty;
    return matches(row, { [key]: condition });
  });
}
let elevated = false;
let impersonated = false;

function database() {
  const snapshot = requestSnapshotReads({ tenantId: TENANT_A });
  return {
    ...snapshot,
    access_grants: {
      findMany: jest.fn(({ where, take }: { where: Row; take?: number }) =>
        Promise.resolve(
          grants.access_grants.rows
            .filter((row) => holds(row, where))
            .sort((a, b) => String(a.id).localeCompare(String(b.id)))
            .slice(0, take),
        ),
      ),
    },
    access_grant_revocations: grants.access_grant_revocations,
    organizations: grants.organizations,
    profiles: {
      ...grants.profiles,
      findUnique: snapshot.profiles.findUnique,
    },
    $queryRaw: jest.fn(() =>
      Promise.resolve([
        {
          factor_id: elevated ? 'factor-1' : null,
          elevated_at: elevated ? new Date() : null,
          principal_epoch: elevated ? 1 : null,
          has_verified_factor: elevated,
        },
      ]),
    ),
  };
}

describe('B1231 finance screen reads admit a stored grant and no one else', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        FinanceFeeItemController,
        FinanceFeePolicyController,
        FinanceObligationBatchController,
        FinanceLedgerAllocationController,
        FinanceStudentsController,
        FinanceStudentUnpaidInvoicesController,
        FinancePaymentsExtraController,
        FinancePaymentsController,
        FinanceInvoiceOpsController,
      ],
      providers: [
        FinanceCollectionCapabilityService,
        { provide: PrismaService, useValue: database() },
        {
          provide: RELEASE_ADMISSION_SET,
          useValue: {
            ...EMPTY_RELEASE_ADMISSION,
            finance: buildFinanceReleaseAdmission(REQUIREMENTS, SIGNED_CELLS),
          },
        },
        { provide: FinanceFeeItemService, useValue: { list: reads.feeItems } },
        {
          provide: FeePolicyService,
          useValue: { list: reads.drafts, findOne: reads.draft },
        },
        { provide: FeePolicyPublishService, useValue: {} },
        {
          provide: FinanceObligationBatchService,
          useValue: { read: reads.batch, items: reads.batchItems },
        },
        {
          provide: FinanceLedgerAllocationService,
          useValue: { list: reads.allocations },
        },
        {
          provide: FinanceStudentsService,
          useValue: {
            listForStatements: reads.statementList,
            getGrantedStatement: reads.statement,
          },
        },
        {
          provide: InvoicesService,
          useValue: { findUnpaidByStudent: reads.unpaid },
        },
        { provide: PaymentsService, useValue: { findAll: reads.payments } },
        { provide: LegacySettlementDelegationService, useValue: {} },
        { provide: FinancePaymentsExtraService, useValue: {} },
        { provide: LegacyPaymentEditDisposition, useValue: {} },
        {
          provide: PaymentsExportQueryService,
          useValue: { findPage: reads.paymentExport },
        },
        {
          provide: FinanceInvoiceOpsService,
          useValue: { exportInvoices: reads.invoiceExport },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<{
            headers: { 'x-actor': string };
            user?: object;
          }>();
          req.user = {
            sub: req.headers['x-actor'],
            tenant_id: TENANT_A,
            sessionId: 'synthetic-session',
            ...(impersonated ? { impersonationSessionId: 'support-1' } : {}),
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    grants.access_grants.rows.length = 0;
    elevated = true;
    impersonated = false;
  });

  const get = (path: string, actor: string = STAFF) =>
    request(app.getHttpServer()).get(path).set('x-actor', actor);

  const holderOf = (operations: string[]) => {
    seedGrant(grants, { principal_id: STAFF, role: 'finance_preparer' });
    seedGrant(grants, {
      principal_id: STAFF,
      role: null,
      operations,
      delegable: false,
    });
  };

  const expectAdmitted = async (path: string, read: jest.Mock) => {
    const admitted = await get(path);
    expect(admitted.status).toBe(200);
    expect(read).toHaveBeenCalledTimes(1);
    const passed = JSON.stringify(read.mock.calls[0]);
    expect(passed).toContain(SCHOOL_A);
    expect(passed).not.toContain(SCHOOL_B);
  };

  it.each(ROLE_GRANT_ROUTES)(
    '%s admits the role-grant holder in its school',
    async (path, read) => {
      seedGrant(grants, { principal_id: STAFF, role: 'finance_preparer' });
      await expectAdmitted(path, read);
    },
  );

  it.each(NAMED_GRANT_ROUTES)(
    '%s admits the holder of the named grant %#',
    async (path, read, capability) => {
      holderOf([capability]);
      await expectAdmitted(path, read);
    },
  );

  it.each(NAMED_GRANT_ROUTES)(
    '%s refuses a role grant without the named capability',
    async (path, read) => {
      holderOf(['finance.fund.allocate']);
      const refused = await get(path);
      expect(refused.status).toBe(403);
      expect(read).not.toHaveBeenCalled();
    },
  );

  it.each(NAMED_GRANT_ROUTES.filter(([, , c]) => c.includes('export')))(
    '%s demands a second factor before an export',
    async (path, read, capability) => {
      holderOf([capability]);
      elevated = false;
      const refused = await get(path);
      expect(refused.status).toBe(403);
      expect(refused.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
      expect(read).not.toHaveBeenCalled();
    },
  );

  it.each(ALL_ROUTES)(
    '%s refuses a person with no grant',
    async (path, read) => {
      const refused = await get(path, STAFF_2);
      expect(refused.status).toBe(403);
      expect(read).not.toHaveBeenCalled();
    },
  );

  it.each(ALL_ROUTES)(
    '%s refuses a grant of another tenant school',
    async (path, read) => {
      const elsewhere = { tenant_id: TENANT_B, organization_id: SCHOOL_B };
      seedGrant(grants, {
        ...elsewhere,
        principal_id: STAFF,
        role: 'finance_preparer',
      });
      seedGrant(grants, {
        ...elsewhere,
        principal_id: STAFF,
        role: null,
        delegable: false,
        operations: ['finance.report.view', 'finance.export.generate'],
      });
      const refused = await get(path);
      expect(refused.status).toBe(403);
      expect(read).not.toHaveBeenCalled();
    },
  );

  it.each(ALL_ROUTES)(
    '%s scopes a sibling school grant to that school only',
    async (path, read) => {
      const sibling = { organization_id: SCHOOL_A2, principal_id: STAFF };
      seedGrant(grants, { ...sibling, role: 'finance_preparer' });
      seedGrant(grants, {
        ...sibling,
        role: null,
        delegable: false,
        operations: ['finance.report.view', 'finance.export.generate'],
      });
      expect((await get(path)).status).toBe(200);
      const passed = JSON.stringify(read.mock.calls[0]);
      expect(passed).toContain(SCHOOL_A2);
      expect(passed).not.toContain(SCHOOL_A);
    },
  );

  it.each(ALL_ROUTES)('%s refuses a support session', async (path, read) => {
    holderOf(['finance.report.view', 'finance.export.generate']);
    impersonated = true;
    const refused = await get(path);
    expect(refused.status).toBe(403);
    expect(read).not.toHaveBeenCalled();
  });

  // b0101: the row the permissions panel writes is the row these doors read.
  it('a grant given through the permissions panel opens the screens', async () => {
    grants.access_grant_events.rows.length = 0;
    grants.audit_logs.rows.length = 0;
    // The columns the database defaults on a role grant, which the fake omits.
    const defaults = { mfa_condition: 'NONE', operations: [] };
    seedGrant(grants, {
      ...defaults,
      principal_id: STAFF,
      role: 'finance_preparer',
    });
    seedGrant(grants, {
      ...defaults,
      principal_id: ADMIN,
      role: 'school_administrator',
    });
    expect((await get('/finance/payments')).status).toBe(403);
    expect((await get('/finance/payments/export-page')).status).toBe(403);
    // The panel's transaction, with the database clock and its step-up row.
    const panel = {
      ...grants,
      session_elevations: {
        findFirst: () => Promise.resolve({ id: randomUUID() }),
      },
      // No duty rule is published; the other raw read is the clock.
      $executeRaw: () => Promise.resolve(0),
      // The step-up was used at no other school; the fake cannot filter that.
      audit_logs: {
        ...grants.audit_logs,
        findFirst: () => Promise.resolve(null),
      },
      $queryRaw: (sql: TemplateStringsArray | { strings: string[] }) =>
        Promise.resolve(
          String('strings' in sql ? sql.strings : sql).includes('access_duty_')
            ? []
            : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
        ),
      $transaction: (work: (tx: unknown) => unknown) =>
        Promise.resolve(work(panel)),
    } as unknown as PrismaService;
    for (const capability of ['finance.report.view', 'finance.export.generate'])
      await grantCapability(
        panel,
        {
          tenantId: TENANT_A,
          principalId: ADMIN,
          impersonated: false,
          mfaVerified: true,
        },
        {
          organizationId: SCHOOL_A,
          capability,
          personId: STAFF,
          intentId: randomUUID(),
          effectiveTo: new Date(Date.now() + 86_400_000),
          reason: 'screen access',
          sessionId: 'synthetic-session',
        },
      );
    for (const [path, read] of NAMED_GRANT_ROUTES) {
      read.mockClear();
      await expectAdmitted(path, read);
    }
  });
});
