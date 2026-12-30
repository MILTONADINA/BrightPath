import { requestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { FinanceBankAccountsController } from './finance-bank-accounts.controller';
import { FinanceBankAccountsService } from './finance-bank-accounts.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from '../common/fixtures/provider-operation-fixture-provider';
import { createProviderOperationFakePrisma } from '../common/fixtures/provider-operation-fake-prisma';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderMoneyMessagesIdentityController } from './provider-money-messages-identity.controller';
import type { ProviderPayoutCreateDto } from './dto/provider-money-messages-identity.dto';

const req = {
  user: { sub: 'u-1' },
  organizationScope: { tenantWide: true, organizationIds: [] },
} as unknown as RoleScopedRequest;

describe('FinanceBankAccountsController', () => {
  let controller: FinanceBankAccountsController;
  let svc: jest.Mocked<FinanceBankAccountsService>;

  beforeEach(async () => {
    svc = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({}),
      getOne: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<FinanceBankAccountsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceBankAccountsController],
      providers: [{ provide: FinanceBankAccountsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceBankAccountsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates every endpoint with the caller sub + id', async () => {
    await controller.list(req);
    expect(svc.list).toHaveBeenCalledWith('u-1');
    await controller.create(req, { account_name: 'A' } as any);
    expect(svc.create).toHaveBeenCalledWith('u-1', { account_name: 'A' });
    await controller.getOne(req, 'b-1');
    expect(svc.getOne).toHaveBeenCalledWith('u-1', 'b-1');
  });

  it('publishes only implemented account operations', () => {
    const prototype = FinanceBankAccountsController.prototype;
    const routePaths = Object.getOwnPropertyNames(prototype).flatMap((name) => {
      if (name === 'constructor') return [];
      const handler = prototype[name as keyof typeof prototype];
      if (typeof handler !== 'function') return [];
      const path = Reflect.getMetadata(PATH_METADATA, handler);
      return path === undefined ? [] : [path];
    });

    expect(routePaths).toEqual(['/', '/', ':id', ':id']);
    expect(routePaths).not.toContain(':id/sync');
    expect(routePaths).not.toContain(':id/transactions');
  });

  // REGRESSION (F0228): without a PATCH route the portal's "Update Bank Details"
  // re-POSTed and inserted a duplicate primary account.
  it('exposes a PATCH that routes to the tenant-scoped update', async () => {
    await controller.update(req, 'b-1', { account_number: '999' } as any);
    expect(svc.update).toHaveBeenCalledWith('u-1', 'b-1', {
      account_number: '999',
    });
    expect(svc.create).not.toHaveBeenCalled();
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.list(
        requestFixture({
          user: {},
          organizationScope: { tenantWide: true, organizationIds: [] },
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.list).not.toHaveBeenCalled();
  });

  it('rejects every tenant-global bank operation for a school-scoped role row', async () => {
    const schoolRequest = {
      user: { sub: 'u-1' },
      organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
    } as unknown as RoleScopedRequest;

    for (const operation of [
      () => controller.list(schoolRequest),
      () => controller.create(schoolRequest, { account_name: 'A' } as any),
      () => controller.getOne(schoolRequest, 'bank-1'),
      () => controller.update(schoolRequest, 'bank-1', {}),
    ]) {
      expect(operation).toThrow(ForbiddenException);
    }
    expect(svc.list).not.toHaveBeenCalled();
    expect(svc.create).not.toHaveBeenCalled();
    expect(svc.update).not.toHaveBeenCalled();
  });
});

/**
 * Feature 75 D4 anchor (BP-BLUEPRINT-0450-PAYOUT-AC-001, FR-003, FR-009):
 * a payout is its own exactly admitted PAYOUT operation on the real route
 * path (POST /finance/payouts through ProviderMoneyMessagesIdentityController).
 * A wrong provider, account, tenant/school scope or a stale authority, and a
 * collection-only configuration called by a stale client, deny before effect
 * with an audit fact: no intent or payout row and zero FixtureProvider calls.
 */
describe('FinanceBankAccountsController', () => {
  const f75T = 'a6a6a6a6-a6a6-4a6a-8a6a-a6a6a6a6a6a6';
  const f75OtherT = 'b6b6b6b6-b6b6-4b6b-8b6b-b6b6b6b6b6b6';
  const f75S = 'c6c6c6c6-c6c6-4c6c-8c6c-c6c6c6c6c6c6';
  const f75OtherS = 'd6d6d6d6-d6d6-4d6d-8d6d-d6d6d6d6d6d6';
  const f75Actor = 'f6f6f6f6-f6f6-4f6f-8f6f-f6f6f6f6f6f6';
  let f75Seq = 0;
  const f75Uuid = (): string => {
    f75Seq += 1;
    return `06060606-0606-4606-8606-${f75Seq.toString(16).padStart(12, '0')}`;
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
    const fixture = new FixtureProvider({ PAYOUT: 'SUCCEEDED' });
    const service = new ProviderMoneyMessagesIdentityService(
      db as unknown as PrismaService,
      {
        encrypt: (v: string) => `ciphertext:${v.length}`,
      } as unknown as EncryptionService,
      fixture,
      { 'finance.payout.create': ['finance'] },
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
    over: Partial<ProviderPayoutCreateDto> = {},
  ): ProviderPayoutCreateDto => ({
    intent_id: f75Uuid(),
    organization_id: f75S,
    provider: 'fixture',
    account_ref: 'acct-1',
    environment: 'SANDBOX',
    country: 'KE',
    amount_minor: '75000',
    currency: 'KES',
    recipient_ref: 'rcpt-1',
    ...over,
  });

  it('rejects a payout for a wrong provider, account or scope or stale authority', async () => {
    // Control: the exact request on its own PAYOUT decision is admitted (REQUESTED, unsent).
    const ok = f75Setup('PAYOUT');
    await expect(
      ok.controller.createPayout(f75Req(), f75Dto()),
    ).resolves.toMatchObject({
      operation: 'PAYOUT',
      state: 'REQUESTED',
    });
    expect(ok.db.operation_intents.rows).toHaveLength(1);

    const past = new Date(Date.now() - 3_600_000);
    const cases: Array<{
      label: string;
      tenantId?: string;
      dto?: Partial<ProviderPayoutCreateDto>;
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
        label: 'refund-only',
        decisionOp: 'REFUND',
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
        c.decisionOp ?? 'PAYOUT',
        c.decision,
      );
      await expect(
        controller.createPayout(f75Req(c.tenantId), f75Dto(c.dto)),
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
      expect(db.payouts.rows).toHaveLength(0);
      expect(db.audit_logs.rows.map((r) => r.action)).toEqual([
        'operation.admission.denied',
      ]);
    }
  });
});
