import { type ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  grantStoreFake,
  seedGrant,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceStudentsService } from './finance-students.service';
import {
  ACTOR,
  SCHOOL,
  STUDENT,
  TENANT,
  invoiceStore,
} from './ledger-settled-invoice.SEC-045-046.spec-helper';

it('grant-only HTTP statement preserves allocated settlement and refuses foreign learners before ledger reads', async () => {
  const store = invoiceStore();
  const grants = grantStoreFake();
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
  const student = { ...store.invoice.students, deleted_at: null };
  const students = {
    findFirst: jest.fn((args: { where: Row }) =>
      Promise.resolve(matches(student, args.where) ? { id: STUDENT } : null),
    ),
  };
  const prisma = asPrisma(
    Object.assign(store.prisma, {
      access_grants: grants.access_grants,
      access_grant_revocations: grants.access_grant_revocations,
      organizations: grants.organizations,
      schools: table([], []),
      students,
    }),
  );
  const module = await Test.createTestingModule({
    controllers: [FinanceStudentsController],
    providers: [
      FinanceStudentsService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest<object>(), {
          user: { sub: ACTOR, tenant_id: TENANT },
        });
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication({ logger: ['error'] });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  try {
    await app.init();
    const response = await request(app.getHttpServer()).get(
      `/finance/students/${STUDENT}/statement`,
    );
    expect(response.status).toBe(200);
    expect(response.body.data.invoices[0]).toMatchObject({
      amount_paid: '100.00',
      status: 'paid',
    });
    expect(response.body.data.summary).toMatchObject({
      totalPaid: '100.00',
      totalOutstanding: '0.00',
    });
    expect(response.body.meta.authorization).toEqual({ scope: 'school' });
    expect(store.invoice.amount_paid.toFixed(2)).toBe('0.00');
    store.tx.$queryRaw.mockClear();
    const denied = await request(app.getHttpServer()).get(
      '/finance/students/3c000000-0000-4000-8000-00000000003c/statement',
    );
    expect(denied.status).toBe(404);
    expect(store.tx.$queryRaw).not.toHaveBeenCalled();
    const invalid = await request(app.getHttpServer()).get(
      '/finance/students/not-a-uuid/statement',
    );
    expect(invalid.status).toBe(400);
    const invalidPage = await request(app.getHttpServer()).get(
      '/finance/students/list-for-statements?limit=101',
    );
    expect(invalidPage.status).toBe(400);
  } finally {
    await app.close();
  }
});
