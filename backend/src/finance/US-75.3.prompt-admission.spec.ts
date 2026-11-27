/**
 * US-75.3 (BP-BLUEPRINT-0450-PROMPT-AC-001, with FR-009): a mobile payment
 * prompt is sent only when that exact provider operation is admitted. A
 * wrong provider, account, environment, country, currency or school, or a
 * stale decision, denies BEFORE the prompt is sent. The admission facts come
 * from server-side gateway config and the invoice, never from the client.
 */
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import { LegacyPromptAdmissionGuard } from './legacy-prompt-admission.guard';
import { promptContextFromSources } from './legacy-prompt-admission.helper';

const T = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '55555555-5555-4555-8555-555555555555';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';

const promptDecision = (over: Record<string, unknown> = {}) => ({
  id: 'dec-prompt',
  tenant_id: T,
  organization_id: SCHOOL,
  family: 'MONEY',
  operation: 'PROMPT',
  provider: 'mpesa',
  account_ref: '174379',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  valid_from: new Date(Date.now() - 86_400_000),
  valid_to: new Date(Date.now() + 86_400_000),
  revoked_at: null,
  ...over,
});

interface HarnessOptions {
  decisions: Record<string, unknown>[];
  handler?: (...args: never[]) => unknown;
  config?: Record<string, unknown> | null;
  invoice?: { organization_id: string | null; currency: string | null } | null;
  body?: Record<string, unknown>;
  scope?: { tenantWide: boolean; organizationIds: string[] };
}

function harness(o: HarnessOptions) {
  const prisma = {
    invoices: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          o.invoice === undefined
            ? { organization_id: SCHOOL, currency: 'KES' }
            : o.invoice,
        ),
    },
    payment_gateway_settings: {
      findFirst: jest.fn().mockResolvedValue({ test_mode: true }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
    provider_operation_decisions: {
      findMany: jest.fn(({ where }) =>
        Promise.resolve(
          o.decisions.filter(
            (d) =>
              d.tenant_id === where.tenant_id &&
              d.organization_id === where.organization_id &&
              d.operation === where.operation,
          ),
        ),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const gateways = {
    getForTenant: jest
      .fn()
      .mockResolvedValue(
        o.config === undefined
          ? { business_shortcode: '174379', is_sandbox: true }
          : o.config,
      ),
  };
  const guard = new LegacyPromptAdmissionGuard(
    new Reflector(),
    prisma as never,
    gateways as never,
  );
  const request = {
    tenantId: T,
    user: { sub: ACTOR, tenant_id: T },
    organizationScope: o.scope ?? { tenantWide: true, organizationIds: [] },
    body: o.body ?? { invoiceId: INVOICE },
  };
  const context = {
    getHandler: () =>
      o.handler ?? FinanceGatewayPaymentsController.prototype.mpesa,
    getClass: () => FinanceGatewayPaymentsController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  const providerDispatch = jest.fn();
  const send = async () => {
    await guard.canActivate(context);
    providerDispatch();
  };
  return { prisma, gateways, send, providerDispatch };
}

async function expectDeniedBeforeSend(
  h: ReturnType<typeof harness>,
  status: number,
  code: string,
  reason: string,
) {
  await expect(h.send()).rejects.toMatchObject({ status, response: { code } });
  expect(h.providerDispatch).not.toHaveBeenCalled();
  expect(h.prisma.audit_logs.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      action: 'operation.admission.denied',
      status: reason,
      changes: { operation: 'PROMPT', decision_id: null },
    }),
  });
}

describe('US-75.3 mobile payment prompt is its own exactly admitted operation', () => {
  it('the exact server-derived prompt is admitted and dispatches once', async () => {
    const h = harness({ decisions: [promptDecision()] });
    await expect(h.send()).resolves.toBeUndefined();
    expect(h.providerDispatch).toHaveBeenCalledTimes(1);
    expect(h.gateways.getForTenant).toHaveBeenCalledWith(T, 'mpesa');
  });

  it('wrong provider denies before send', async () => {
    const h = harness({ decisions: [promptDecision({ provider: 'mtn' })] });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.ACCOUNT.MISMATCH',
      'provider_account_mismatch',
    );
  });

  it('wrong account denies before send', async () => {
    const h = harness({
      decisions: [promptDecision({ account_ref: '600000' })],
    });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.ACCOUNT.MISMATCH',
      'provider_account_mismatch',
    );
  });

  it('wrong country denies before send', async () => {
    const h = harness({ decisions: [promptDecision({ country: 'TZ' })] });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.OPERATION.NOT_ADMITTED',
      'country_mismatch',
    );
  });

  it('wrong currency denies before send', async () => {
    const h = harness({ decisions: [promptDecision({ currency: 'USD' })] });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.OPERATION.NOT_ADMITTED',
      'currency_mismatch',
    );
  });

  it('a sandbox decision never admits a live account (environment)', async () => {
    const h = harness({
      decisions: [promptDecision()],
      config: { business_shortcode: '174379', is_sandbox: false },
    });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.OPERATION.NOT_ADMITTED',
      'environment_mismatch',
    );
  });

  it('a decision for another school does not admit this invoice school', async () => {
    const h = harness({
      decisions: [promptDecision({ organization_id: OTHER_SCHOOL })],
    });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.OPERATION.NOT_ADMITTED',
      'operation_not_admitted',
    );
  });

  it('an expired decision answers 409 AUTHORITY_STALE before send', async () => {
    const h = harness({
      decisions: [promptDecision({ valid_to: new Date(Date.now() - 1000) })],
    });
    await expectDeniedBeforeSend(
      h,
      409,
      'PROVIDER.AUTHORITY.STALE',
      'authority_stale',
    );
  });

  it('client-supplied provider, account, country and currency are ignored', async () => {
    const h = harness({
      decisions: [promptDecision()],
      config: { business_shortcode: '600000', is_sandbox: true },
      body: {
        invoiceId: INVOICE,
        provider: 'mpesa',
        account_ref: '174379',
        country: 'KE',
        currency: 'KES',
      },
    });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.ACCOUNT.MISMATCH',
      'provider_account_mismatch',
    );
  });

  it('a school-scoped caller cannot resolve another school invoice; denies without reading decisions', async () => {
    const h = harness({
      decisions: [promptDecision()],
      invoice: null,
      scope: { tenantWide: false, organizationIds: [OTHER_SCHOOL] },
    });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.OPERATION.NOT_ADMITTED',
      'operation_not_admitted',
    );
    expect(h.prisma.invoices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          organization_id: { in: [OTHER_SCHOOL] },
        }),
      }),
    );
    expect(
      h.prisma.provider_operation_decisions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('MoMo without a non-secret account_ref is an account mismatch', async () => {
    const h = harness({
      handler: FinanceGatewayPaymentsController.prototype.mtn,
      decisions: [
        promptDecision({
          provider: 'mtn',
          account_ref: 'mtn-1',
          country: 'UG',
          currency: 'UGX',
        }),
      ],
      invoice: { organization_id: SCHOOL, currency: 'UGX' },
      config: {
        api_key: 'secret',
        collection_url: 'https://x',
        currency: 'UGX',
        country: 'UG',
      },
    });
    await expectDeniedBeforeSend(
      h,
      403,
      'PROVIDER.ACCOUNT.MISMATCH',
      'provider_account_mismatch',
    );
  });

  describe('server-side context derivation', () => {
    it('MoMo settlement currency that differs from the invoice is unresolved', () => {
      const ctx = promptContextFromSources('airtel', {
        invoice: { organization_id: SCHOOL, currency: 'ugx' },
        config: { account_ref: 'a-1', currency: 'KES', country: 'ug' },
        testMode: false,
        tenantCountry: 'KE',
      });
      expect(ctx).toEqual({
        organizationId: SCHOOL,
        accountRef: 'a-1',
        environment: 'LIVE',
        country: 'UG',
        currency: null,
      });
    });

    it('falls back to the tenant country and never reads a secret field', () => {
      const ctx = promptContextFromSources('mpesa', {
        invoice: { organization_id: SCHOOL, currency: 'KES' },
        config: {
          business_shortcode: ' 174379 ',
          consumer_secret: 'x',
          passkey: 'y',
        },
        testMode: null,
        tenantCountry: 'ke',
      });
      expect(ctx).toEqual({
        organizationId: SCHOOL,
        accountRef: '174379',
        environment: 'SANDBOX',
        country: 'KE',
        currency: 'KES',
      });
    });

    it('missing config leaves the account unresolved', () => {
      const ctx = promptContextFromSources('mpesa', {
        invoice: { organization_id: SCHOOL, currency: 'KES' },
        config: null,
        testMode: null,
        tenantCountry: 'KE',
      });
      expect(ctx.accountRef).toBeNull();
    });
  });
});
