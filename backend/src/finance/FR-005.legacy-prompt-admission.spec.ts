/**
 * FR-005 (BP-BLUEPRINT-0450-PROMPT-001): a mobile payment prompt is an
 * independently admitted exact operation; proving inbound collection or
 * refund MUST NOT admit it. Exercised on every pre-existing prompt route.
 */
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import { PaymentsGatewayController } from './payments-gateway.controller';
import { SubscriptionPaymentInitiationController } from './subscription-payment-initiation.controller';
import {
  LEGACY_PROMPT_ADMISSION_KEY,
  LegacyPromptAdmissionGuard,
} from './legacy-prompt-admission.guard';
import type { PromptDispatchAdmission } from './prompt-dispatch-admission.helper';

const T = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const NOW = Date.now();

type Route = {
  name: string;
  handler: (...args: never[]) => unknown;
  provider: 'mpesa' | 'mtn' | 'airtel';
  account: string;
  country: string;
  currency: string;
};

const ROUTES: Route[] = [
  {
    name: 'POST finance/mpesa/initiate',
    handler: FinanceGatewayPaymentsController.prototype.mpesa,
    provider: 'mpesa',
    account: '174379',
    country: 'KE',
    currency: 'KES',
  },
  {
    name: 'POST finance/payments/mtn/initiate',
    handler: FinanceGatewayPaymentsController.prototype.mtn,
    provider: 'mtn',
    account: 'mtn-merchant-1',
    country: 'UG',
    currency: 'UGX',
  },
  {
    name: 'POST finance/payments/airtel/initiate',
    handler: FinanceGatewayPaymentsController.prototype.airtel,
    provider: 'airtel',
    account: 'airtel-merchant-1',
    country: 'UG',
    currency: 'UGX',
  },
  {
    name: 'POST payments/airtel/initiate',
    handler: PaymentsGatewayController.prototype.airtel,
    provider: 'airtel',
    account: 'airtel-merchant-1',
    country: 'UG',
    currency: 'UGX',
  },
];

function decisionRow(
  route: Route,
  operation: string,
  over: Record<string, unknown> = {},
) {
  return {
    id: `dec-${operation.toLowerCase()}`,
    tenant_id: T,
    organization_id: SCHOOL,
    family: 'MONEY',
    operation,
    provider: route.provider,
    account_ref: route.account,
    environment: 'SANDBOX',
    country: route.country,
    currency: route.currency,
    valid_from: new Date(NOW - 86_400_000),
    valid_to: new Date(NOW + 86_400_000),
    revoked_at: null,
    ...over,
  };
}

function harness(route: Route, decisions: Record<string, unknown>[]) {
  const prisma = {
    invoices: {
      findFirst: jest.fn().mockResolvedValue({
        organization_id: SCHOOL,
        currency: route.currency,
      }),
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
          decisions.filter(
            (d) =>
              d.tenant_id === where.tenant_id &&
              d.organization_id === where.organization_id &&
              d.family === where.family &&
              d.operation === where.operation,
          ),
        ),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const config =
    route.provider === 'mpesa'
      ? { business_shortcode: route.account, is_sandbox: true }
      : {
          account_ref: route.account,
          currency: route.currency,
          country: route.country,
        };
  const gateways = { getForTenant: jest.fn().mockResolvedValue(config) };
  const guard = new LegacyPromptAdmissionGuard(
    new Reflector(),
    prisma as never,
    gateways as never,
  );
  const request: Record<string, unknown> = {
    tenantId: T,
    user: { sub: ACTOR, tenant_id: T },
    organizationScope: { tenantWide: true, organizationIds: [] },
    body: { invoiceId: INVOICE },
  };
  const context = {
    getHandler: () => route.handler,
    getClass: () => Object,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { guard, prisma, gateways, request, context };
}

describe('FR-005 (BP-BLUEPRINT-0450-PROMPT-001) legacy prompt routes are their own admitted PROMPT operation', () => {
  describe.each(ROUTES)('$name', (route) => {
    it('is wired to the PROMPT admission guard for its own provider', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        route.handler,
      ) as unknown[];
      expect(guards).toContain(LegacyPromptAdmissionGuard);
      expect(
        Reflect.getMetadata(LEGACY_PROMPT_ADMISSION_KEY, route.handler),
      ).toEqual({
        provider: route.provider,
        source: 'invoice',
      });
    });

    it.each([['COLLECTION'], ['REFUND']])(
      'an exact %s approval does not admit a prompt and denies before send',
      async (operation) => {
        const h = harness(route, [decisionRow(route, operation)]);
        await expect(h.guard.canActivate(h.context)).rejects.toMatchObject({
          status: 403,
          response: { code: 'PROVIDER.OPERATION.NOT_ADMITTED' },
        });
        expect(h.prisma.audit_logs.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            tenant_id: T,
            school_id: SCHOOL,
            user_id: ACTOR,
            action: 'operation.admission.denied',
            status: 'operation_not_admitted',
            changes: { operation: 'PROMPT', decision_id: null },
          }),
        });
        expect(h.request.promptAdmissionDecisionId).toBeUndefined();
      },
    );

    it('collection and refund approved together still do not admit a prompt', async () => {
      const h = harness(route, [
        decisionRow(route, 'COLLECTION'),
        decisionRow(route, 'REFUND'),
      ]);
      await expect(h.guard.canActivate(h.context)).rejects.toMatchObject({
        status: 403,
      });
    });

    it('no decision at all denies (deny by default)', async () => {
      const h = harness(route, []);
      await expect(h.guard.canActivate(h.context)).rejects.toMatchObject({
        status: 403,
        response: { code: 'PROVIDER.OPERATION.NOT_ADMITTED' },
      });
    });

    it('an exact current PROMPT decision records its id and immutable non-secret dispatch facts', async () => {
      const h = harness(route, [
        decisionRow(route, 'COLLECTION'),
        decisionRow(route, 'PROMPT'),
      ]);
      await expect(h.guard.canActivate(h.context)).resolves.toBe(true);
      expect(h.request.promptAdmissionDecisionId).toBe('dec-prompt');
      const bound = h.request
        .promptDispatchAdmission as PromptDispatchAdmission;
      expect(bound).toEqual({
        tenantId: T,
        invoiceId: INVOICE,
        decisionId: 'dec-prompt',
        context: {
          organizationId: SCHOOL,
          accountRef: route.account,
          environment: 'SANDBOX',
          country: route.country,
          currency: route.currency,
        },
      });
      expect(Object.isFrozen(bound)).toBe(true);
      expect(Object.isFrozen(bound.context)).toBe(true);
      expect(h.prisma.audit_logs.create).not.toHaveBeenCalled();
      // Decisions are read with explicit tenant AND school predicates.
      expect(
        h.prisma.provider_operation_decisions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: T,
            organization_id: SCHOOL,
            family: 'MONEY',
            operation: 'PROMPT',
          },
        }),
      );
    });
  });

  it('subscription M-Pesa initiate is gated and stays denied (no leaf school to admit)', async () => {
    const handler =
      SubscriptionPaymentInitiationController.prototype.mpesaInitiate;
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
      LegacyPromptAdmissionGuard,
    );
    const route = { ...ROUTES[0], handler } as Route;
    const h = harness(route, [decisionRow(route, 'PROMPT')]);
    await expect(h.guard.canActivate(h.context)).rejects.toMatchObject({
      status: 403,
    });
    expect(
      h.prisma.provider_operation_decisions.findMany,
    ).not.toHaveBeenCalled();
    expect(h.prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'operation.admission.denied',
        school_id: null,
      }),
    });
  });

  it('Stripe create-intent and bank routes stay collection and are not gated as PROMPT', () => {
    const collection = [
      FinanceGatewayPaymentsController.prototype.stripe,
      FinanceGatewayPaymentsController.prototype.bankTransferRecord,
      PaymentsGatewayController.prototype.bankInitiate,
      SubscriptionPaymentInitiationController.prototype.stripeIntent,
    ];
    for (const handler of collection) {
      expect(
        Reflect.getMetadata(LEGACY_PROMPT_ADMISSION_KEY, handler),
      ).toBeUndefined();
      const guards = (Reflect.getMetadata(GUARDS_METADATA, handler) ??
        []) as unknown[];
      expect(guards).not.toContain(LegacyPromptAdmissionGuard);
    }
  });
});
