import { requestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { FinanceGatewayConfigController } from './finance-gateway-config.controller';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { MobileMoneyEntitlementGuard } from './mobile-money-entitlement.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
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

const tenantWideScope = { tenantWide: true, organizationIds: [] };
const req = {
  user: { sub: 'u-1' },
  organizationScope: tenantWideScope,
} as unknown as RoleScopedRequest;

describe('FinanceGatewayConfigController', () => {
  let controller: FinanceGatewayConfigController;
  let svc: jest.Mocked<FinanceGatewaySettingsService>;

  beforeEach(async () => {
    svc = {
      get: jest
        .fn()
        .mockResolvedValue({ is_enabled: true, is_configured: true }),
      upsert: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceGatewaySettingsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceGatewayConfigController],
      providers: [{ provide: FinanceGatewaySettingsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(MobileMoneyEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceGatewayConfigController);
  });

  afterEach(() => jest.clearAllMocks());

  it('wires the provider-aware mobile-money guard on generic config routes', () => {
    const guards =
      (Reflect.getMetadata(GUARDS_METADATA, FinanceGatewayConfigController) as
        Array<{ name?: string }> | undefined) ?? [];
    expect(guards.map((guard) => guard.name)).toContain(
      'MobileMoneyEntitlementGuard',
    );
  });

  it('GET delegates to the service with the normalized provider', async () => {
    await controller.getGateway(req, 'Stripe');
    expect(svc.get).toHaveBeenCalledWith('u-1', 'stripe');
  });

  it('POST flattens config + flags and derives the sub from the JWT', async () => {
    await controller.setGateway(req, 'paystack', {
      config: { api_key: 'pk' },
      is_enabled: true,
      is_sandbox: false,
    });
    expect(svc.upsert).toHaveBeenCalledWith('u-1', 'paystack', {
      api_key: 'pk',
      is_enabled: true,
      is_sandbox: false,
    });
  });

  it('POST tolerates an omitted config blob', async () => {
    await controller.setGateway(req, 'bank_transfer', { is_enabled: true });
    expect(svc.upsert).toHaveBeenCalledWith('u-1', 'bank_transfer', {
      is_enabled: true,
    });
  });

  it('rejects an unsupported provider slug', () => {
    expect(() => controller.getGateway(req, 'evilcorp')).toThrow(
      BadRequestException,
    );
    expect(() =>
      controller.setGateway(req, '../admin', { is_enabled: true }),
    ).toThrow(BadRequestException);
    expect(svc.get).not.toHaveBeenCalled();
    expect(svc.upsert).not.toHaveBeenCalled();
  });

  it('accepts the cash provider (owner billing payment-methods toggle)', async () => {
    await controller.setGateway(req, 'cash', { is_enabled: true });
    expect(svc.upsert).toHaveBeenCalledWith('u-1', 'cash', {
      is_enabled: true,
    });
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.getGateway(
        requestFixture({
          user: {},
          organizationScope: tenantWideScope,
        }),
        'mpesa',
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.get).not.toHaveBeenCalled();
  });

  it('rejects school-scoped changes to tenant-global gateway settings', () => {
    expect(() =>
      controller.setGateway(
        {
          user: { sub: 'u-1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        } as unknown as RoleScopedRequest,
        'stripe',
        { is_enabled: true },
      ),
    ).toThrow('tenant-wide finance role');
    expect(svc.upsert).not.toHaveBeenCalled();
  });
});

/**
 * Feature 75 D4 anchor (BP-BLUEPRINT-0450-TOKENIZE-AC-001, FR-007, FR-009):
 * a gateway configured for card collection (and refund) does not admit card
 * tokenization. POST /finance/tokenization/sessions through
 * ProviderMoneyMessagesIdentityController is denied before effect: no intent,
 * no token row and zero FixtureProvider calls; the control shows that its own
 * currency-free TOKENIZE decision does admit it.
 */
describe('FinanceGatewayConfigController', () => {
  const f75T = 'a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4';
  const f75S = 'c4c4c4c4-c4c4-4c4c-8c4c-c4c4c4c4c4c4';
  const f75Payer = 'e4e4e4e4-e4e4-4e4e-8e4e-e4e4e4e4e4e4';
  const f75Actor = 'f4f4f4f4-f4f4-4f4f-8f4f-f4f4f4f4f4f4';
  let f75Seq = 0;
  const f75Uuid = (): string => {
    f75Seq += 1;
    return `04040404-0404-4404-8404-${f75Seq.toString(16).padStart(12, '0')}`;
  };

  function f75Setup(operations: string[]) {
    const db = createProviderOperationFakePrisma();
    const now = Date.now();
    for (const operation of operations) {
      db.provider_operation_decisions.rows.push({
        id: `dec-${operation}-${f75Uuid()}`,
        tenant_id: f75T,
        organization_id: f75S,
        family: 'MONEY',
        operation,
        provider: 'stripe',
        product_version: 'fixture-1',
        account_ref: 'acct_stripe_1',
        environment: 'SANDBOX',
        country: 'KE',
        currency: operation === 'TOKENIZE' ? null : 'KES',
        evidence_digest: 'fixture',
        valid_from: new Date(now - 86_400_000),
        valid_to: new Date(now + 86_400_000),
        revoked_at: null,
      });
    }
    const fixture = new FixtureProvider({ TOKENIZE: 'SUCCEEDED' });
    const service = new ProviderMoneyMessagesIdentityService(
      db as unknown as PrismaService,
      {
        encrypt: (v: string) => `ciphertext:${v.length}`,
      } as unknown as EncryptionService,
      fixture,
      { 'finance.tokenize.start': ['finance'] },
      approvingFixtureEntitlements(),
    );
    return {
      db,
      fixture,
      controller: new ProviderMoneyMessagesIdentityController(service),
    };
  }

  const f75Req = {
    user: { sub: f75Actor, tenant_id: f75T },
    tenantId: f75T,
    roleRows: [{ role: 'finance', organization_id: null }],
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as unknown as RoleScopedRequest;

  const f75Dto = () => ({
    intent_id: f75Uuid(),
    organization_id: f75S,
    provider: 'stripe',
    account_ref: 'acct_stripe_1',
    environment: 'SANDBOX' as const,
    country: 'KE',
    payer_id: f75Payer,
  });

  it('denies card tokenization before effect when only collection is enabled', async () => {
    for (const enabled of [['COLLECTION'], ['COLLECTION', 'REFUND']]) {
      const { db, fixture, controller } = f75Setup(enabled);
      await expect(
        controller.startTokenization(f75Req, f75Dto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
        status: 403,
      });
      expect(fixture.calls).toHaveLength(0);
      expect(db.operation_intents.rows).toHaveLength(0);
      expect(db.operation_effects.rows).toHaveLength(0);
      expect(db.payment_methods_tokens.rows).toHaveLength(0);
      expect(db.audit_logs.rows).toEqual([
        expect.objectContaining({
          action: 'operation.admission.denied',
          status: 'operation_not_admitted',
          changes: { operation: 'TOKENIZE', decision_id: null },
        }),
      ]);
    }

    // Control: its own currency-free TOKENIZE decision admits it (the denial is not vacuous).
    const ok = f75Setup(['COLLECTION', 'TOKENIZE']);
    await expect(
      ok.controller.startTokenization(f75Req, f75Dto()),
    ).resolves.toMatchObject({
      operation: 'TOKENIZE',
    });
    expect(ok.fixture.dispatchCount('TOKENIZE')).toBe(1);
  });
});
