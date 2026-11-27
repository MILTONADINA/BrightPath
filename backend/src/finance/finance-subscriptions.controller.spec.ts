import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceSubscriptionsController } from './finance-subscriptions.controller';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { FinancePdfService } from './finance-pdf.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from '../common/fixtures/provider-operation-fixture-provider';
import { createProviderOperationFakePrisma } from '../common/fixtures/provider-operation-fake-prisma';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderMoneyMessagesIdentityController } from './provider-money-messages-identity.controller';
import type { ProviderMandateCreateDto } from './dto/provider-money-messages-identity.dto';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceSubscriptionsController', () => {
  let controller: FinanceSubscriptionsController;
  let subs: jest.Mocked<FinanceSubscriptionsService>;
  let catalog: jest.Mocked<FinanceSubscriptionCatalogService>;
  let pdf: jest.Mocked<FinancePdfService>;

  beforeEach(async () => {
    subs = {
      listInvoices: jest.fn().mockResolvedValue([]),
      invoicePage: jest.fn().mockResolvedValue({ data: [] }),
      upcomingInvoices: jest.fn().mockResolvedValue([]),
      listPayments: jest.fn().mockResolvedValue([]),
      paymentPage: jest.fn().mockResolvedValue({ data: [] }),
      listPlanInstances: jest.fn().mockResolvedValue([]),
      billingHistory: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinanceSubscriptionsService>;
    catalog = {
      listPlans: jest.fn().mockResolvedValue([]),
      listAddons: jest.fn().mockResolvedValue([]),
      createAddon: jest.fn().mockResolvedValue({ id: 'a1' }),
      listTenants: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinanceSubscriptionCatalogService>;
    pdf = {
      subscriptionInvoicePdf: jest
        .fn()
        .mockResolvedValue({ url: 'data:application/pdf;base64,AAA' }),
    } as unknown as jest.Mocked<FinancePdfService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceSubscriptionsController],
      providers: [
        { provide: FinanceSubscriptionsService, useValue: subs },
        { provide: FinanceSubscriptionCatalogService, useValue: catalog },
        { provide: FinancePdfService, useValue: pdf },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceSubscriptionsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('invoices / all / recent / upcoming delegate with parsed params', async () => {
    await controller.invoices(req, { limit: 5, after: 'c1' } as any);
    expect(subs.invoicePage).toHaveBeenCalledWith('u-1', {
      limit: 5,
      after: 'c1',
    });
    await controller.allInvoices(req, {} as any);
    expect(subs.invoicePage).toHaveBeenCalledWith('u-1', {});
    await controller.recentInvoices(req, '5');
    expect(subs.listInvoices).toHaveBeenCalledWith('u-1', 5);
    await controller.recentInvoices(req, 'x');
    expect(subs.listInvoices).toHaveBeenCalledWith('u-1', 10);
    await controller.upcomingInvoices(req, '7');
    expect(subs.upcomingInvoices).toHaveBeenCalledWith('u-1', 7);
    await controller.upcomingInvoices(req);
    expect(subs.upcomingInvoices).toHaveBeenCalledWith('u-1', 30);
  });

  it('invoicePdf delegates to the PDF service with the JWT sub + invoice id', async () => {
    const res = await controller.invoicePdf(req, 'sub-inv-1');
    expect(pdf.subscriptionInvoicePdf).toHaveBeenCalledWith('u-1', 'sub-inv-1');
    expect(res).toEqual({ url: 'data:application/pdf;base64,AAA' });
  });

  it('payments / plan-instances / billing-history delegate', async () => {
    await controller.payments(req, { status: 'completed' } as any);
    expect(subs.paymentPage).toHaveBeenCalledWith('u-1', {
      status: 'completed',
    });
    await controller.planInstances(req);
    expect(subs.listPlanInstances).toHaveBeenCalledWith('u-1');
    await controller.billingHistory(req);
    expect(subs.billingHistory).toHaveBeenCalledWith('u-1');
  });

  it('catalog + tenants delegate', async () => {
    await controller.plans();
    expect(catalog.listPlans).toHaveBeenCalled();
    await controller.addons();
    expect(catalog.listAddons).toHaveBeenCalled();
    await controller.tenants({ page: 3, limit: 25 });
    expect(catalog.listTenants).toHaveBeenCalledWith(3, 25);
  });

  it('createAddon delegates the DTO to the catalog service', async () => {
    const dto = { name: 'SMS', addon_type: 'per_msg', price: 5 } as any;
    await controller.createAddon(dto);
    expect(catalog.createAddon).toHaveBeenCalledWith(dto);
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.invoices(requestFixture({ user: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(subs.invoicePage).not.toHaveBeenCalled();
  });

  it.each(['invoices', 'invoicePdf'] as const)(
    'admits canonical owner and bursar billing roles on %s',
    (handler) => {
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          FinanceSubscriptionsController.prototype[handler],
        ),
      ).toEqual([
        UserRole.ADMIN,
        UserRole.OWNER,
        UserRole.FINANCE,
        UserRole.BURSAR,
      ]);
    },
  );
});

/**
 * Feature 75 D4 anchor (BP-BLUEPRINT-0450-MANDATE-AC-001, FR-001, FR-009):
 * a recurring mandate is its own exactly admitted MANDATE operation on the
 * real route path (POST /finance/mandates through
 * ProviderMoneyMessagesIdentityController). A wrong provider, account,
 * tenant/school scope or a stale authority denies before effect: no intent
 * row and zero FixtureProvider calls (SC-002).
 */
describe('FinanceSubscriptionsController', () => {
  const f75T = 'a5a5a5a5-a5a5-4a5a-8a5a-a5a5a5a5a5a5';
  const f75OtherT = 'b5b5b5b5-b5b5-4b5b-8b5b-b5b5b5b5b5b5';
  const f75S = 'c5c5c5c5-c5c5-4c5c-8c5c-c5c5c5c5c5c5';
  const f75OtherS = 'd5d5d5d5-d5d5-4d5d-8d5d-d5d5d5d5d5d5';
  const f75Payer = 'e5e5e5e5-e5e5-4e5e-8e5e-e5e5e5e5e5e5';
  const f75Actor = 'f5f5f5f5-f5f5-4f5f-8f5f-f5f5f5f5f5f5';
  let f75Seq = 0;
  const f75Uuid = (): string => {
    f75Seq += 1;
    return `05050505-0505-4505-8505-${f75Seq.toString(16).padStart(12, '0')}`;
  };

  function f75Setup(operation: string, over: Record<string, unknown> = {}) {
    const db = createProviderOperationFakePrisma();
    const now = Date.now();
    db.provider_operation_decisions.rows.push({
      id: `dec-${operation}-${f75Uuid()}`,
      tenant_id: f75T,
      organization_id: f75S,
      family: 'MONEY',
      operation,
      provider: 'fixture',
      product_version: 'fixture-1',
      account_ref: 'acct-1',
      environment: 'SANDBOX',
      country: 'KE',
      currency: 'KES',
      evidence_digest: 'fixture',
      valid_from: new Date(now - 86_400_000),
      valid_to: new Date(now + 86_400_000),
      revoked_at: null,
      ...over,
    });
    const fixture = new FixtureProvider({ MANDATE: 'SUCCEEDED' });
    const service = new ProviderMoneyMessagesIdentityService(
      db as unknown as PrismaService,
      {
        encrypt: (v: string) => `ciphertext:${v.length}`,
      } as unknown as EncryptionService,
      fixture,
      { 'finance.mandate.create': ['finance'] },
      approvingFixtureEntitlements(),
    );
    return {
      db,
      fixture,
      controller: new ProviderMoneyMessagesIdentityController(service),
    };
  }

  const f75Req = (tenantId = f75T): RoleScopedRequest =>
    ({
      user: { sub: f75Actor, tenant_id: tenantId },
      tenantId,
      roleRows: [{ role: 'finance', organization_id: null }],
      organizationScope: { tenantWide: true, organizationIds: [] },
    }) as unknown as RoleScopedRequest;

  const f75Dto = (
    over: Partial<ProviderMandateCreateDto> = {},
  ): ProviderMandateCreateDto => ({
    intent_id: f75Uuid(),
    organization_id: f75S,
    provider: 'fixture',
    account_ref: 'acct-1',
    environment: 'SANDBOX',
    country: 'KE',
    amount_minor: '250000',
    currency: 'KES',
    payer_id: f75Payer,
    ...over,
  });

  it('rejects a recurring mandate request for a wrong provider, account, scope or stale authority', async () => {
    // Control: the exact request on its own MANDATE decision is admitted.
    const ok = f75Setup('MANDATE');
    await expect(
      ok.controller.createMandate(f75Req(), f75Dto()),
    ).resolves.toMatchObject({
      operation: 'MANDATE',
    });
    expect(ok.fixture.dispatchCount('MANDATE')).toBe(1);

    const past = new Date(Date.now() - 3_600_000);
    const cases: Array<{
      label: string;
      tenantId?: string;
      dto?: Partial<ProviderMandateCreateDto>;
      decisionOp?: string;
      decision?: Record<string, unknown>;
      code: string;
      status: number;
    }> = [
      {
        label: 'wrong provider',
        dto: { provider: 'other-psp' },
        code: 'PROVIDER.ACCOUNT.MISMATCH',
        status: 403,
      },
      {
        label: 'wrong account',
        dto: { account_ref: 'acct-9' },
        code: 'PROVIDER.ACCOUNT.MISMATCH',
        status: 403,
      },
      {
        label: 'other school',
        dto: { organization_id: f75OtherS },
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
        status: 403,
      },
      {
        label: 'other tenant',
        tenantId: f75OtherT,
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
        status: 403,
      },
      {
        label: 'collection-only',
        decisionOp: 'COLLECTION',
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
        status: 403,
      },
      {
        label: 'expired authority',
        decision: { valid_to: past },
        code: 'PROVIDER.AUTHORITY.STALE',
        status: 409,
      },
      {
        label: 'revoked authority',
        decision: { revoked_at: past },
        code: 'PROVIDER.AUTHORITY.STALE',
        status: 409,
      },
    ];
    for (const c of cases) {
      const { db, fixture, controller } = f75Setup(
        c.decisionOp ?? 'MANDATE',
        c.decision,
      );
      await expect(
        controller.createMandate(f75Req(c.tenantId), f75Dto(c.dto)),
      ).rejects.toMatchObject({ code: c.code, status: c.status });
      expect({ label: c.label, calls: fixture.calls.length }).toEqual({
        label: c.label,
        calls: 0,
      });
      expect({
        label: c.label,
        intents: db.operation_intents.rows.length,
      }).toEqual({
        label: c.label,
        intents: 0,
      });
      expect(db.mandates.rows).toHaveLength(0);
    }
  });
});
