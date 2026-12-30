/**
 * FR-006 (BP-BLUEPRINT-0450-PROMPT-001): a valid prompt advances only through
 * declared states, an ambiguous post-send timeout stays indeterminate and
 * non-repeatable (no duplicate prompt), and a collection-only configuration
 * denies BEFORE the prompt is sent.
 *
 * Drives the real admission guard in front of the real
 * FinanceGatewayPaymentsService (M-Pesa STK push), with the provider HTTP
 * client mocked, so "before send" means axios was never called.
 */
import { Logger, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { LegacyPromptAdmissionGuard } from './legacy-prompt-admission.guard';
import {
  canTransition,
  mayDispatch,
  stateAfterPostSendTimeout,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { FinanceProviderGate } from './finance-provider-decision-gate.helper';
import { verifiedMerchantBindings } from './merchant-binding.spec-helper';
import { emptyObligationHeadroomTables } from '../common/testing/empty-obligation-headroom.spec-helper';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;
/** Feature-75 FR-014: every provider effect needs an admitting decision; this unit admits. */
const providerGate = { admit: async () => 'dec-provider-1' };

const U = 'user-1';
const T = 'tenant-1';
const SCHOOL = 'school-1';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const NOW = 1_700_000_000_000;

const mpesaCfg = {
  consumer_key: 'ck',
  consumer_secret: 'cs',
  business_shortcode: '174379',
  passkey: 'pk',
  is_sandbox: true,
  is_enabled: true,
};

const decision = (operation: string) => ({
  id: `dec-${operation.toLowerCase()}`,
  tenant_id: T,
  organization_id: SCHOOL,
  family: 'MONEY',
  operation,
  provider: 'mpesa',
  account_ref: '174379',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  valid_from: new Date(Date.now() - 86_400_000),
  valid_to: new Date(Date.now() + 86_400_000),
  revoked_at: null,
});

function buildPrisma(decisions: Record<string, unknown>[]) {
  const prisma: any = {
    ...emptyObligationHeadroomTables(),
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ timezone: 'Africa/Nairobi', country_code: 'KE' }),
    },
    invoices: {
      findFirst: jest.fn().mockResolvedValue({
        student_id: 's-1',
        total_amount: 1000,
        amount_paid: 0,
        currency: 'KES',
        status: 'pending',
        organization_id: SCHOOL,
      }),
    },
    payment_gateway_settings: {
      findFirst: jest.fn().mockResolvedValue({ test_mode: true }),
    },
    provider_operation_decisions: {
      findMany: jest.fn(({ where }) =>
        Promise.resolve(
          decisions.filter((d) => d.operation === where.operation),
        ),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    payments: {
      create: jest.fn().mockResolvedValue({ id: 'pay-1' }),
      findFirst: jest.fn().mockImplementation(({ where }) =>
        Promise.resolve(
          where.id === 'pay-1'
            ? {
                invoice_id: INVOICE,
                metadata: { provider_outcome: 'not_sent' },
              }
            : null,
        ),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    idempotency_keys: {
      create: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $queryRaw: jest.fn().mockImplementation((query) => {
      const sql = query?.strings?.join(' ') ?? '';
      if (sql.includes('locked_invoice AS MATERIALIZED')) {
        return Promise.resolve([{ invoices: 1 }]);
      }
      if (sql.includes('locked_payment AS MATERIALIZED')) {
        return Promise.resolve([{ payments: 1 }]);
      }
      if (sql.includes('poisoned_invoice_relation')) {
        return Promise.resolve([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]);
      }
      return Promise.resolve([
        {
          status: 'pending',
          total_amount: '1000.00',
          amount_paid: '0.00',
          organization_id: 'school-1',
        },
      ]);
    }),
    user_roles: { findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]) },
    students: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    guardians: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    // FR-014: the invoice's school leaf has a verified M-Pesa merchant.
    ...verifiedMerchantBindings({
      tenantId: T,
      organizationId: SCHOOL,
      bindings: [
        { gateway: 'mpesa', environment: 'sandbox', accountRef: '174379' },
        { gateway: 'mpesa', environment: 'production', accountRef: '174379' },
      ],
    }),
  };
  prisma.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(prisma),
  );
  return prisma;
}

async function pipeline(decisions: Record<string, unknown>[]) {
  const prisma = buildPrisma(decisions);
  const gateways = {
    getForCharge: jest.fn().mockResolvedValue(mpesaCfg),
    getForTenant: jest.fn().mockResolvedValue(mpesaCfg),
  };
  const module = await Test.createTestingModule({
    providers: [
      FinanceGatewayPaymentsService,
      { provide: PrismaService, useValue: prisma },
      { provide: FinanceGatewaySettingsService, useValue: gateways },
      { provide: FinanceProviderGate, useValue: providerGate },
    ],
  }).compile();
  const service = module.get(FinanceGatewayPaymentsService);
  const guard = new LegacyPromptAdmissionGuard(
    new Reflector(),
    prisma,
    gateways as never,
  );
  const dto = { invoiceId: INVOICE, phoneNumber: '254700', amount: 100 };
  const context = {
    getHandler: () => FinanceGatewayPaymentsController.prototype.mpesa,
    getClass: () => FinanceGatewayPaymentsController,
    switchToHttp: () => ({
      getRequest: () => ({
        tenantId: T,
        user: { sub: U, tenant_id: T },
        organizationScope: { tenantWide: true, organizationIds: [] },
        body: dto,
      }),
    }),
  } as unknown as ExecutionContext;
  /** What Nest does: guard first, the handler only if it admits. */
  const send = async (nowMs: number) => {
    await guard.canActivate(context);
    // Same call shape as the service's own timeout regression test.
    return service.initiateMpesa(U, dto, nowMs);
  };
  return { prisma, send };
}

describe('FR-006 (BP-BLUEPRINT-0450-PROMPT-001) legacy prompt: deny before send, indeterminate after timeout', () => {
  afterEach(() => jest.clearAllMocks());

  it('collection-only configuration denies before the prompt is sent', async () => {
    const { prisma, send } = await pipeline([decision('COLLECTION')]);
    await expect(send(NOW)).rejects.toMatchObject({
      status: 403,
      response: { code: 'PROVIDER.OPERATION.NOT_ADMITTED' },
    });
    expect(mockedAxios.get).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'operation.admission.denied',
        status: 'operation_not_admitted',
      }),
    });
  });

  it('an admitted prompt whose response is lost stays unknown and is never re-sent', async () => {
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const { prisma, send } = await pipeline([decision('PROMPT')]);
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'tok' },
    } as never);
    mockedAxios.post.mockRejectedValueOnce(
      Object.assign(new Error('timeout after send'), {
        isAxiosError: true,
        code: 'ECONNABORTED',
      }),
    );
    mockedAxios.isAxiosError.mockReturnValueOnce(true);

    await expect(send(NOW)).rejects.toMatchObject({
      response: { code: 'MPESA_PROVIDER_OUTCOME_UNKNOWN' },
    });
    const provisional = prisma.payments.create.mock.calls[0][0].data;
    expect(prisma.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            provider_outcome: 'unknown',
            needs_reconciliation: true,
          }),
        }),
      }),
    );
    expect(prisma.payments.deleteMany).not.toHaveBeenCalled();

    // Retry: admission still passes (stateless), but the retained pending row
    // is the barrier, so the provider sees only the original push.
    prisma.payments.findFirst.mockResolvedValueOnce({
      id: 'pay-1',
      payment_reference: provisional.payment_reference,
      currency: 'KES',
    });
    await expect(send(NOW + 100)).resolves.toEqual({
      paymentId: 'pay-1',
      checkoutRequestId: provisional.payment_reference,
      status: 'pending',
    });
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });

  it('declared PROMPT states: a post-send timeout is INDETERMINATE and never re-dispatches', () => {
    expect(stateAfterPostSendTimeout()).toBe('INDETERMINATE');
    expect(mayDispatch('INDETERMINATE')).toBe(false);
    expect(mayDispatch('AWAITING_PROVIDER')).toBe(false);
    expect(mayDispatch('REQUESTED')).toBe(true);
    expect(canTransition('PROMPT', 'AWAITING_PROVIDER', 'INDETERMINATE')).toBe(
      true,
    );
    expect(canTransition('PROMPT', 'INDETERMINATE', 'REQUESTED')).toBe(false);
    expect(canTransition('PROMPT', 'INDETERMINATE', 'AWAITING_PROVIDER')).toBe(
      false,
    );
    expect(canTransition('PROMPT', 'INDETERMINATE', 'SUCCEEDED')).toBe(true);
    expect(canTransition('PROMPT', 'INDETERMINATE', 'FAILED')).toBe(true);
  });
});
