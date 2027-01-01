import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request = require('supertest');
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  grantStoreFake,
  seedGrant,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { ApiReplayEffectBoundaryService } from '../common/api-replay/api-replay-effect-boundary.service';
import { FinanceInvoiceActionsController } from './finance-invoice-actions.controller';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { FinanceInvoicesController } from './finance-invoices.controller';
import { InvoicesService } from './invoices.service';
import { InvoicesQueryService } from './invoices-query.service';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceStudentsService } from './finance-students.service';
import { FinanceInvoiceOpsService } from './finance-invoice-ops.service';
import { readInvoiceForPdf } from './finance-pdf-scoped-read.helper';
import { schoolInvoicePdfAmounts } from './finance-pdf-money.helper';
import { loadTermFinancialReport } from './term-financial-report.helper';
import { readOverdueInvoiceLedger } from './overdue-invoice-ledger.helper';
import { readStudentInvoicePage } from './student-fee-pages.helper';
import { updateInvoice } from './invoice-update.helper';
import { computeCollectionRate } from './finance-analytics.util';
import { computePaymentAnalytics } from './payment-analytics.helper';
import { sendResolvedInvoiceReminder } from './finance-reminder-delivery.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { FinanceUpdateInvoiceDto } from './dto/update-invoice.dto';
import {
  ACTOR,
  INVOICE,
  STUDENT,
  TENANT,
  SCHOOL,
  invoiceStore,
  money,
  principal,
} from './ledger-settled-invoice.SEC-045-046.spec-helper';

// Only credential verification and persistence are doubled. RolesGuard,
// controllers, relation guards, transactions and money projections are real.
describe('SEC-045/046 ledger settlement against stale legacy invoice over HTTP', () => {
  let app: INestApplication;
  let store: ReturnType<typeof invoiceStore>;
  let grants: ReturnType<typeof grantStoreFake>;
  let students: ReturnType<typeof table>;
  beforeEach(async () => {
    store = invoiceStore();
    grants = grantStoreFake();
    grants.organizations.rows.push({
      id: SCHOOL,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
    });
    seedGrant(grants, {
      role: 'finance_preparer',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: ACTOR,
    });
    students = table([{ ...store.invoice.students, deleted_at: null }], []);
    Object.assign(store.prisma, {
      access_grants: grants.access_grants,
      access_grant_revocations: grants.access_grant_revocations,
      organizations: grants.organizations,
      schools: table([], []),
      students,
    });
    const module = await Test.createTestingModule({
      controllers: [
        FinanceInvoiceActionsController,
        FinanceInvoicesController,
        FinanceStudentsController,
      ],
      providers: [
        FinanceInvoiceActionsService,
        FinanceStudentsService,
        { provide: PrismaService, useValue: store.prisma },
        { provide: SupabaseService, useValue: {} },
        { provide: ApiReplayEffectBoundaryService, useValue: {} },
        {
          provide: InvoicesService,
          useFactory: (prisma: PrismaService) =>
            Object.assign(new InvoicesQueryService(prisma), {
              update: (
                userId: string,
                id: string,
                data: FinanceUpdateInvoiceDto,
                scope?: ActorOrganizationScope,
              ) => updateInvoice(prisma, userId, id, data, scope),
            }),
          inject: [PrismaService],
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<RoleScopedRequest>();
          req.user = { sub: ACTOR, tenant_id: TENANT };
          attachSnapshot(req, principal());
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });

  it.each(['cancel', 'void'])(
    'SEC-045 refuses %s of an allocated settlement with amount_paid still zero',
    async (verb) => {
      const route = `/finance/invoices/${INVOICE}/${verb}`;
      const res =
        verb === 'cancel'
          ? await request(app.getHttpServer()).post(route)
          : await request(app.getHttpServer()).put(route).send({});
      expect(res.status).toBe(409);
      expect(store.invoice.amount_paid.toFixed(2)).toBe('0.00');
      expect(store.invoice.status).toBe('pending');
      expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
      expect(store.tx.audit_logs.create).not.toHaveBeenCalled();
    },
  );

  it('SEC-046 statement reports allocated settlement and consistent currency totals, not unpaid legacy columns', async () => {
    const res = await request(app.getHttpServer()).get(
      `/finance/students/${STUDENT}/statement`,
    );
    expect(res.status).toBe(200);
    expect(res.body.data.invoices[0]).toMatchObject({
      amount_paid: '100.00',
      status: 'paid',
    });
    expect(res.body.data.summary).toMatchObject({
      totalPaid: '100.00',
      totalOutstanding: '0.00',
      byCurrency: [
        {
          currency: 'KES',
          totalInvoiced: '100.00',
          totalPaid: '100.00',
          totalOutstanding: '0.00',
        },
      ],
    });
    expect(store.invoice.amount_paid.toFixed(2)).toBe('0.00');
    expect(grants.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          principal_id: ACTOR,
          scope_kind: 'SCHOOL',
        }),
      }),
    );
    expect(students.findFirst).toHaveBeenCalledWith({
      where: {
        id: STUDENT,
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: [SCHOOL] },
      },
      select: { id: true },
    });
  });

  it('refuses a statement without a live grant before reading the ledger', async () => {
    grants.access_grants.rows.splice(0);
    const res = await request(app.getHttpServer()).get(
      `/finance/students/${STUDENT}/statement`,
    );
    expect(res.status).toBe(403);
    expect(students.findFirst).not.toHaveBeenCalled();
    expect(store.tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses a foreign statement learner before reading the ledger', async () => {
    const res = await request(app.getHttpServer()).get(
      '/finance/students/99999999-9999-4999-8999-999999999999/statement',
    );
    expect(res.status).toBe(404);
    expect(store.tx.$queryRaw).not.toHaveBeenCalled();
  });

  it.each([
    `/finance/invoices/${INVOICE}`,
    '/finance/invoices',
    '/finance/invoices/recent',
  ])('SEC-046 invoice read %s reports paid and zero balance', async (route) => {
    const res = await request(app.getHttpServer()).get(route);
    expect(res.status).toBe(200);
    const row = Array.isArray(res.body)
      ? res.body[0]
      : (res.body.data?.[0] ?? res.body);
    expect(row).toMatchObject({
      amount_paid: '100.00',
      balance: '0.00',
      status: 'paid',
    });
  });

  it('keeps pending filters consistent with returned status and count', async () => {
    const res = await request(app.getHttpServer()).get(
      '/finance/invoices?status=pending',
    );
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.has_more).toBe(false);
    expect(res.body.meta.total).toBeUndefined();
  });

  it('includes ledger-settled invoices in paid filters before pagination and count', async () => {
    const res = await request(app.getHttpServer()).get(
      '/finance/invoices?status=paid',
    );
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe('paid');
    expect(res.body.meta.has_more).toBe(false);
    expect(res.body.meta.total).toBeUndefined();
  });

  it('collection-rate analytics includes allocated settlement without changing legacy paid', async () => {
    const result = await computeCollectionRate(
      app.get(PrismaService),
      TENANT,
      'KES',
    );
    expect(result).toEqual({
      total_invoiced: '100.00',
      total_collected: '100.00',
      collection_rate: 100,
    });
    expect(store.invoice.amount_paid.toFixed(2)).toBe('0.00');
  });

  it.each(['pending', 'overdue'])(
    'payment analytics does not display settled %s ledger value as outstanding',
    async (status) => {
      store.invoice.status = status;
      const result = await computePaymentAnalytics(app.get(PrismaService), {
        tenantId: TENANT,
        currency: 'KES',
      });
      expect(result.total_pending).toBe('0.00');
      expect(result.total_overdue).toBe('0.00');
    },
  );

  it('keeps genuine unpaid pending invoices and excludes paid ones from pending filters', async () => {
    store.facts.splice(0);
    const res = await request(app.getHttpServer()).get(
      '/finance/invoices?status=pending',
    );
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe('pending');
    expect(res.body.meta.has_more).toBe(false);
    expect(res.body.meta.total).toBeUndefined();
  });

  it('nets unwinds in both analytics views without losing the collectible remainder', async () => {
    store.invoice.status = 'overdue';
    store.facts.push({
      ...store.facts[0],
      kind: 'unwind',
      amount: money('60'),
    });
    const prisma = app.get(PrismaService);
    const collection = await computeCollectionRate(prisma, TENANT, 'KES');
    expect(collection.total_collected).toBe('40.00');
    expect(collection.collection_rate).toBe(40);
    const payments = await computePaymentAnalytics(prisma, {
      tenantId: TENANT,
      currency: 'KES',
    });
    expect(payments.total_pending).toBe('60.00');
    expect(payments.total_overdue).toBe('60.00');
  });

  it('refuses reminders for a ledger-settled invoice before contact lookup or dispatch', async () => {
    store.tx.$queryRaw.mockImplementation((sql: Prisma.Sql) => {
      if (sql.text.includes('locked_invoice AS MATERIALIZED'))
        return [{ invoices: 1n }];
      if (sql.text.includes('poisoned_invoice_relation')) return [];
      // No guardian hold exists for this learner.
      if (sql.text.includes('AS held_email')) return [];
      if (sql.text.includes('bp_guardian_barred'))
        return [{ guardian_hold: false }];
      if (sql.text.includes('FROM public.invoices')) return [store.invoice];
      if (sql.text.includes('AS net_allocated'))
        return [{ obligation_id: INVOICE, net_allocated: money('100') }];
      throw new Error(
        'Unexpected contact or dispatch lookup for a settled invoice',
      );
    });
    const executeRaw = jest.fn().mockResolvedValue(1);
    Object.assign(store.tx, { $executeRaw: executeRaw });
    await expect(
      sendResolvedInvoiceReminder(
        app.get(PrismaService),
        app.get(SupabaseService),
        TENANT,
        INVOICE,
        { channel: 'in_app' },
      ),
    ).rejects.toThrow(
      'Only a payable invoice with a positive exact balance can receive a reminder',
    );
    expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('renders the allocated partial remainder in a reminder without rewriting the invoice', async () => {
    const logs = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: ACTOR, status: 'queued' }),
      update: jest.fn().mockResolvedValue({}),
    };
    Object.assign(store.tx, {
      $executeRaw: jest.fn().mockResolvedValue(1),
      students: {
        findFirst: jest.fn().mockResolvedValue({
          first_name: 'Test',
          last_name: 'Learner',
          profile_id: null,
          guardian_email: 'guardian@example.test',
        }),
      },
      student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
      fee_reminder_logs: logs,
    });
    Object.assign(store.tx.tenants, {
      findFirst: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    });
    Object.assign(store.prisma, { fee_reminder_logs: logs });
    store.tx.$queryRaw.mockImplementation((sql: Prisma.Sql) => {
      if (sql.text.includes('locked_invoice AS MATERIALIZED'))
        return [{ invoices: 1n }];
      if (sql.text.includes('poisoned_invoice_relation')) return [];
      // No guardian hold exists for this learner.
      if (sql.text.includes('AS held_email')) return [];
      if (sql.text.includes('bp_guardian_barred'))
        return [{ guardian_hold: false }];
      if (sql.text.includes('FROM public.invoices')) return [store.invoice];
      if (sql.text.includes('AS net_allocated'))
        return [{ obligation_id: INVOICE, net_allocated: money('40') }];
      if (sql.text.includes('WITH locked_tenant AS MATERIALIZED'))
        return [{ tenants: 1n, poisoned_contacts: false }];
      throw new Error('Unexpected reminder query');
    });
    const initiate = jest
      .fn()
      .mockResolvedValue({ state: 'INDETERMINATE', reference: 'local-test' });
    const boundary = app.get(ApiReplayEffectBoundaryService);
    Object.assign(boundary, {
      reserve: jest.fn().mockResolvedValue('effect'),
      initiate,
    });
    const result = await sendResolvedInvoiceReminder(
      app.get(PrismaService),
      app.get(SupabaseService),
      TENANT,
      INVOICE,
      { channel: 'email' },
      undefined,
      undefined,
      { actorId: ACTOR, boundary },
    );
    expect(result.status).toBe('sent');
    expect(logs.create).toHaveBeenCalledTimes(1);
    expect(store.tx.$queryRaw).toHaveBeenCalled();
    expect(store.invoice.amount_paid.toFixed(2)).toBe('0.00');
    expect(initiate).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR },
      'effect',
      expect.objectContaining({
        text: 'Reminder: Invoice INV-ATTACK for Test Learner has an outstanding balance of KES 60.00.',
      }),
      // P3-34: the learner whose guardian hold is asked again before sending.
      STUDENT,
    );
  });

  it('SEC-046 PDF uses the same snapshot projection as invoice detail', async () => {
    const inv = await readInvoiceForPdf(
      app.get(PrismaService),
      TENANT,
      INVOICE,
      STUDENT,
      { tenantWide: false, organizationIds: [SCHOOL] },
    );
    expect(inv).not.toBeNull();
    const amounts = schoolInvoicePdfAmounts(inv ?? {});
    expect(amounts.paid.toFixed(2)).toBe('100.00');
    expect(amounts.balance.toFixed(2)).toBe('0.00');
  });

  it.each(['pdf', 'csv'])(
    'SEC-046 sibling %s export retains the allocated paid state',
    async (kind) => {
      const ops = new FinanceInvoiceOpsService(
        app.get(PrismaService),
        app.get(InvoicesService),
      );
      const scope = { tenantWide: false, organizationIds: [SCHOOL] };
      const row =
        kind === 'pdf'
          ? await ops.getPdfData(ACTOR, INVOICE, scope)
          : (await ops.exportInvoices(ACTOR, undefined, undefined, scope))[0];
      expect(row).toMatchObject({
        amount_paid: '100.00',
        balance: '0.00',
        status: 'paid',
      });
      expect(store.invoice.amount_paid.toFixed(2)).toBe('0.00');
    },
  );

  it('nets an applied unwind without rewriting legacy paid and keeps partial settlements collectible', async () => {
    store.facts.push({
      ...store.facts[0],
      kind: 'unwind',
      amount: money('60'),
    });
    const res = await request(app.getHttpServer()).get(
      `/finance/invoices/${INVOICE}`,
    );
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      amount_paid: '40.00',
      balance: '60.00',
      status: 'partial',
    });
    const cancel = await request(app.getHttpServer()).post(
      `/finance/invoices/${INVOICE}/cancel`,
    );
    expect(cancel.status).toBe(409);
  });

  it('still allows an unpaid invoice to be cancelled after a complete unwind', async () => {
    store.facts.push({
      ...store.facts[0],
      kind: 'unwind',
      amount: money('100'),
    });
    const res = await request(app.getHttpServer()).post(
      `/finance/invoices/${INVOICE}/cancel`,
    );
    expect(res.status).toBe(200);
    expect(store.invoice.status).toBe('cancelled');
  });

  it('projects settled value into student fee pages, term totals and overdue dashboards', async () => {
    const prisma = app.get(PrismaService);
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    const fees = await readStudentInvoicePage(
      prisma,
      TENANT,
      STUDENT,
      25,
      undefined,
      scope,
    );
    expect(fees.data[0]).toMatchObject({
      amount_paid: '100.00',
      balance: '0.00',
      status: 'paid',
    });
    const report = await loadTermFinancialReport(
      prisma,
      ACTOR,
      '77777777-7777-4777-8777-777777777777',
      scope,
    );
    expect(report).toMatchObject({
      totalCollected: '100.00',
      totalOutstanding: '0.00',
      paidCount: 1,
      pendingCount: 0,
    });
    expect(report.invoices[0]).toMatchObject({
      amount_paid: '100.00',
      status: 'paid',
    });
    const [overdue, count] = await readOverdueInvoiceLedger(
      prisma,
      TENANT,
      'KES',
      new Date('2026-12-01'),
      scope,
    );
    expect(count).toBe(0);
    expect(
      new Prisma.Decimal(overdue._sum.total_amount ?? 0)
        .minus(overdue._sum.amount_paid)
        .toFixed(2),
    ).toBe('0.00');
  });

  it('refuses inconsistent negative net allocations on reads and cancellation', async () => {
    store.facts.push({
      ...store.facts[0],
      kind: 'unwind',
      amount: money('101'),
    });
    const detail = await request(app.getHttpServer()).get(
      `/finance/invoices/${INVOICE}`,
    );
    expect(detail.status).toBe(409);
    const cancel = await request(app.getHttpServer()).post(
      `/finance/invoices/${INVOICE}/cancel`,
    );
    expect(cancel.status).toBe(409);
    expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
  });
  // The database answers with its canonical lowercase id; the request may spell
  // the same uuid in any letter case. Every spelling must meet the same refusal.
  const SPELLINGS: Array<[string, string]> = [
    ['uppercase', INVOICE.toUpperCase()],
    [
      'mixed-case',
      [...INVOICE].map((c, i) => (i % 2 ? c.toUpperCase() : c)).join(''),
    ],
  ];
  describe.each(SPELLINGS)('SEC-045 %s invoice id spelling', (_name, id) => {
    it.each(['cancel', 'void'])(
      'refuses %s of the ledger-settled invoice',
      async (verb) => {
        expect(id).not.toBe(INVOICE);
        const route = `/finance/invoices/${id}/${verb}`;
        const res =
          verb === 'cancel'
            ? await request(app.getHttpServer()).post(route)
            : await request(app.getHttpServer()).put(route).send({});
        expect(res.status).toBe(409);
        expect(store.invoice.status).toBe('pending');
        expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
        expect(store.tx.audit_logs.create).not.toHaveBeenCalled();
      },
    );

    it('refuses a generic PATCH back to draft', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/finance/invoices/${id}`)
        .send({ status: 'draft' });
      expect(res.status).toBe(400);
      expect(store.invoice.status).toBe('pending');
      expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('reports the settled money on the detail read', async () => {
      const res = await request(app.getHttpServer()).get(
        `/finance/invoices/${id}`,
      );
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ amount_paid: '100.00', status: 'paid' });
    });

    it('still allows cancellation after a complete unwind', async () => {
      store.facts.push({
        ...store.facts[0],
        kind: 'unwind',
        amount: money('100'),
      });
      const res = await request(app.getHttpServer()).post(
        `/finance/invoices/${id}/cancel`,
      );
      expect(res.status).toBe(200);
      expect(store.invoice.status).toBe('cancelled');
    });
  });

  it.each(['draft', 'pending', 'overdue'])(
    'SEC-045 sibling refuses generic PATCH to %s of a ledger-settled invoice',
    async (status) => {
      const res = await request(app.getHttpServer())
        .patch(`/finance/invoices/${INVOICE}`)
        .send({ status });
      expect(res.status).toBe(400);
      expect(store.invoice.status).toBe('pending');
      expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
    },
  );
});
