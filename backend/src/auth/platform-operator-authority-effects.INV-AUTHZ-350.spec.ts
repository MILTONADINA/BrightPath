/**
 * INV-AUTHZ-350 (feature 30 FR-041): the two writes the assessment performed
 * with no live grant. Real controllers, services and RolesGuard over HTTP; only
 * authentication (which caller signed in) and the store are doubles.
 */
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { FinancePlatformWritesController } from '../finance/finance-platform-writes.controller';
import { FinancePlatformWritesService } from '../finance/finance-platform-writes.service';
import { PlatformBulkController } from '../platform/platform-bulk.controller';
import { PlatformBulkService } from '../platform/platform-bulk.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CALLER,
  OTHER_TENANT,
  platformAuthorityWorld,
  requestOf,
  type CallerName,
} from './platform-operator-authority.world.spec-helper';
import { SupabaseGuard } from './supabase.guard';

class SignedInAs implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string>; user?: unknown }>();
    req.user = requestOf(req.headers['x-test-caller'] as CallerName).user;
    return true;
  }
}

async function start() {
  const world = platformAuthorityWorld();
  const invoices = jest.fn(() => Promise.resolve({ id: 'invoice-1' }));
  const plans = jest.fn(() => Promise.resolve({ count: 1 }));
  const prisma = Object.assign(world.prisma, {
    $transaction: (run: (tx: unknown) => Promise<unknown>) =>
      run({
        $executeRaw: () => Promise.resolve(1),
        $queryRaw: () => Promise.resolve([]),
        subscription_invoices: { create: invoices },
      }),
  });
  Object.assign(world.tenants, { updateMany: plans });
  const module = await Test.createTestingModule({
    controllers: [FinancePlatformWritesController, PlatformBulkController],
    providers: [
      FinancePlatformWritesService,
      PlatformBulkService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(new SignedInAs())
    .compile();
  const app: INestApplication = module.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return { app, invoices, plans };
}

const INVOICE = {
  clientRequestId: '50000000-0000-4000-8000-000000000001',
  amount: '999999.00',
  description: 'probe',
  due_date: '2027-01-15',
};

describe('INV-AUTHZ-350 effects without a live grant', () => {
  let h: Awaited<ReturnType<typeof start>>;
  beforeEach(async () => {
    h = await start();
  });
  afterEach(async () => {
    await h.app.close();
  });

  const invoiceAs = (caller: CallerName) =>
    request(h.app.getHttpServer())
      .post(`/finance/tenants/${OTHER_TENANT}/invoices`)
      .set('x-test-caller', caller)
      .send(INVOICE);
  const planAs = (caller: CallerName) =>
    request(h.app.getHttpServer())
      .post('/platform/bulk/plan')
      .set('x-test-caller', caller)
      .send({ tenantIds: [OTHER_TENANT], tier: 'enterprise' });

  it('a revoked operator creates no invoice against a school', async () => {
    const response = await invoiceAs('revoked');
    expect(response.status).toBe(403);
    expect(h.invoices).not.toHaveBeenCalled();
  });

  it('a school user with a tenant-scoped row changes no other school plan', async () => {
    expect(CALLER.tenantRow).toBeDefined();
    const response = await planAs('tenantRow');
    expect(response.status).toBe(403);
    expect(h.plans).not.toHaveBeenCalled();
  });

  it('the live operator still creates the invoice and changes the plan', async () => {
    expect((await invoiceAs('live')).status).toBe(201);
    expect((await planAs('live')).status).toBe(200);
    expect(h.invoices).toHaveBeenCalledTimes(1);
    expect(h.plans).toHaveBeenCalledTimes(1);
  });
});
