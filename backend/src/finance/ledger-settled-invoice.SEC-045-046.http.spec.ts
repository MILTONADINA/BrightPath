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
  beforeEach(async () => {
    store = invoiceStore();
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
