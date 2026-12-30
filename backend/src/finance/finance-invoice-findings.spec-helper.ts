import { ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import type { Row } from '../common/testing/in-memory-where';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceInvoicesController } from './finance-invoices.controller';
import { FinancePaymentsController } from './finance-payments.controller';
import { FinanceFeeStructuresController } from './finance-fee-structures.controller';
import { InvoicesService } from './invoices.service';
import { InvoicesQueryService } from './invoices-query.service';
import { PaymentsService } from './payments.service';
import { PaymentsQueryService } from './payments-query.service';
import { FeeStructuresService } from './fee-structures.service';
import { LegacySettlementDelegationService } from './legacy-settlement-delegation.service';
import {
  ACTOR,
  TENANT,
  SCHOOL,
  invoiceStore,
  principal,
} from './ledger-settled-invoice.SEC-045-046.spec-helper';

export { ACTOR, TENANT, SCHOOL };
export const invoiceId = (n: number) =>
  `33333333-3333-4333-8333-${String(n).padStart(12, '0')}`;
export const FOREIGN_TENANT = '99999999-9999-4999-8999-999999999999';
export const OTHER_SCHOOL = '22222222-2222-4222-8222-222222222223';

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([field, filter]) => {
    if (filter === undefined) return true;
    if (field === 'AND')
      return (filter as Row[]).every((part) => matches(row, part));
    if (field === 'OR')
      return (filter as Row[]).some((part) => matches(row, part));
    const value = row[field] ?? null;
    if (filter === null || typeof filter !== 'object') return value === filter;
    return Object.entries(filter as Row).every(([operator, operand]) => {
      if (operator === 'is')
        return value !== null && matches(value as Row, operand as Row);
      if (operator === 'none') {
        if (!Array.isArray(value)) throw new Error(`Missing relation ${field}`);
        return !value.some((item: Row) => matches(item, operand as Row));
      }
      if (operator === 'in') {
        if (!Array.isArray(operand)) throw new Error('Invalid in fixture');
        return operand.includes(value);
      }
      if (operator === 'not') return value !== null && value !== operand;
      throw new Error(`Unsupported fixture operator ${operator}`);
    });
  });
}

/** The stored grant the payment detail read is admitted by (feature 19
 * AC-SCREENS-J076-1): one finance preparer of SCHOOL, read by the real guard. */
function storedStatementGrant() {
  const grant = {
    id: '44444444-4444-4444-8444-444444444444',
    organization_id: SCHOOL,
    role: 'finance_preparer',
  };
  return {
    access_grants: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        where.tenant_id === TENANT && where.principal_id === ACTOR
          ? [grant]
          : [],
      ),
    },
    access_grant_revocations: { findMany: jest.fn(() => []) },
    organizations: {
      findMany: jest.fn(() => [
        { id: SCHOOL, type: 'school', is_active: true, archived_at: null },
      ]),
    },
  };
}

/** Real routes, role scope, DTO validation and response envelope; persistence and
 * credential verification only are doubled. The delegates evaluate the actual
 * tenant/school/deletion WHERE and cursor instead of returning canned pages. */
export async function invoiceFindingsHarness() {
  const store = invoiceStore();
  const rows = Array.from({ length: 56 }, (_, index) => ({
    ...store.invoice,
    id: invoiceId(56 - index),
    invoice_number: `INV-${56 - index}`,
    created_at: new Date('2026-12-01T00:00:00.000Z'),
    organizations: { tenant_id: TENANT },
    students: {
      ...store.invoice.students,
      organizations: { tenant_id: TENANT },
      profile_id: null,
    },
  }));
  const foreign = {
    ...rows[0],
    id: invoiceId(101),
    tenant_id: FOREIGN_TENANT,
  };
  const sibling = {
    ...rows[0],
    id: invoiceId(102),
    organization_id: OTHER_SCHOOL,
    students: { ...rows[0].students, organization_id: OTHER_SCHOOL },
  };
  const deleted = { ...rows[0], id: invoiceId(103), deleted_at: new Date() };
  const allRows = [...rows, foreign, sibling, deleted];
  const findFirst = jest.fn(
    ({ where }: { where: Row }) =>
      allRows.find((row) => matches(row, where)) ?? null,
  );
  const findMany = jest.fn(
    (args: {
      where: Row;
      take: number;
      cursor?: { id: string };
      skip?: number;
    }) => {
      const visible = allRows
        .filter((row) => matches(row, args.where))
        .sort((a, b) => b.id.localeCompare(a.id));
      const at = args.cursor
        ? visible.findIndex((row) => row.id === args.cursor?.id) +
          (args.skip ?? 0)
        : 0;
      return visible.slice(at, at + args.take);
    },
  );
  Object.assign(store.tx.invoices, {
    findFirst,
    findMany,
    count: jest.fn(
      ({ where }: { where: Row }) =>
        allRows.filter((row) => matches(row, where)).length,
    ),
  });
  // No allocations: amounts remain Prisma Decimal and serialize as strings.
  store.tx.$queryRaw.mockImplementation((sql: Prisma.Sql) =>
    sql.text.includes('AS generation')
      ? [{ generation: 'a'.repeat(32), poisoned_relation: false }]
      : [],
  );
  const paymentFindFirst = jest.fn(
    ({ where }: { where: Row }) =>
      allRows.find((row) => matches(row, where)) ?? null,
  );
  const feeFindFirst = jest.fn(
    ({ where }: { where: Row }) =>
      allRows.find((row) => matches(row, where)) ?? null,
  );
  const prisma = {
    ...store.prisma,
    invoices: store.tx.invoices,
    payments: { ...store.tx.payments, findFirst: paymentFindFirst },
    fee_structures: { findFirst: feeFindFirst },
    ...storedStatementGrant(),
  };
  Object.assign(store.tx, {
    payments: prisma.payments,
    fee_structures: prisma.fee_structures,
  });
  const module = await Test.createTestingModule({
    controllers: [
      FinanceInvoicesController,
      FinancePaymentsController,
      FinanceFeeStructuresController,
    ],
    providers: [
      { provide: PrismaService, useValue: prisma },
      {
        provide: InvoicesService,
        useFactory: (db: PrismaService) => new InvoicesQueryService(db),
        inject: [PrismaService],
      },
      {
        provide: PaymentsService,
        useFactory: (db: PrismaService) => new PaymentsQueryService(db),
        inject: [PrismaService],
      },
      FeeStructuresService,
      { provide: LegacySettlementDelegationService, useValue: {} },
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
  const app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalInterceptors(new ResponseInterceptor());
  await app.init();
  return { app, rows, foreign, sibling, deleted, prisma, findFirst, findMany };
}
