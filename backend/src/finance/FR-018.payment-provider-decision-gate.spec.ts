import { ProviderDecisionsService } from '../integrations/provider-decisions.service';
import type { DecisionRow } from '../integrations/provider-decisions.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  FinanceProviderGate,
  MPESA_PRODUCT_VERSION,
  admitPaymentEffect,
  buildPaymentProviderRequest,
  paymentCatalogueOperation,
  paymentProviderBinding,
  type PaymentProviderEffect,
} from './finance-provider-decision-gate.helper';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { resolveFinanceTenant } from './finance-tenant-context.helper';
import {
  assertCallerLinkedToInvoiceStudent,
  isValidMpesaCharge,
  resolveChargeContext,
} from './finance-gateway-invoice.helper';
import {
  mpesaDuplicatePendingResponse,
  reserveInvoicePaymentAttempt,
} from './pending-payment-idempotency.helper';
import { raiseMpesaStkPush } from './mpesa-stk-push.helper';
import { createMpesaInitiationAttempt } from '../financial/financial-mpesa-initiation.helper';

jest.mock('./finance-tenant-context.helper');
jest.mock('./finance-gateway-invoice.helper');
jest.mock('./pending-payment-idempotency.helper');
jest.mock('./mpesa-stk-push.helper');
jest.mock('../financial/financial-mpesa-initiation.helper');

/**
 * FR-018 (BP-BLUEPRINT-0343-R01-AC-001, BP-BLUEPRINT-0448-AC-001): a payment
 * brand never substitutes for exact operation proof. M-Pesa sandbox success
 * does not enable live, MTN MoMo or another currency; a wrong merchant/account
 * or a missing refund decision denies the dependent operation.
 */

const TENANT = '22222222-2222-4222-8222-222222222222';
const PAST = new Date('2026-01-01T00:00:00Z');
const LATER = new Date('2027-11-10T12:00:00Z');

function evidence(kind: string) {
  return {
    kind,
    digest: `sha256:${kind}`,
    environment: 'sandbox',
    valid_to: LATER.toISOString(),
    revoked: false,
  };
}

/** Exactly one approved M-Pesa KES sandbox collection. */
function mpesaRow(over: Partial<DecisionRow> = {}): DecisionRow {
  return {
    id: 'dec-mpesa',
    tenant_id: TENANT,
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: MPESA_PRODUCT_VERSION,
    country: 'KE',
    currency: 'KES',
    account_ref: '174379',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    evidence_digest: 'sha256:mpesa',
    evidence: [evidence('account_contract'), evidence('callback_contract')],
    required_evidence: ['account_contract', 'callback_contract'],
    admitted_purposes: [],
    valid_from: PAST,
    valid_to: LATER,
    created_at: PAST,
    ...over,
  };
}

const MPESA_SANDBOX_CFG = {
  business_shortcode: '174379',
  is_sandbox: true,
  is_enabled: true,
};

function gateFor(rows: DecisionRow[]) {
  const prisma = {
    integration_provider_decisions: {
      findMany: jest.fn().mockResolvedValue(rows),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
  };
  const decisions = new ProviderDecisionsService(
    prisma as unknown as PrismaService,
  );
  return {
    prisma,
    gate: new FinanceProviderGate(
      prisma as unknown as PrismaService,
      decisions,
    ),
  };
}

function effect(
  over: Partial<PaymentProviderEffect> = {},
): PaymentProviderEffect {
  return {
    tenantId: TENANT,
    rail: 'mpesa',
    operation: 'collect',
    currency: 'kes',
    config: MPESA_SANDBOX_CFG,
    ...over,
  };
}

describe('FR-018 payment brands never substitute for exact operation proof', () => {
  it('builds the exact provider/operation/currency/merchant/environment request', () => {
    const binding = paymentProviderBinding('mpesa', MPESA_SANDBOX_CFG);
    expect(binding).toEqual({
      account_ref: '174379',
      environment: 'sandbox',
      product_version: MPESA_PRODUCT_VERSION,
    });
    expect(
      buildPaymentProviderRequest(effect(), binding!, 'KE', 'KES'),
    ).toEqual({
      catalogue_operation_id: 'finance.collection.mobile_money',
      provider: 'mpesa',
      product_version: MPESA_PRODUCT_VERSION,
      country: 'KE',
      currency: 'KES',
      account_ref: '174379',
      signing_key_ref: null,
      environment: 'sandbox',
      reconciliation_of_started_effect: false,
    });
  });

  it('maps collect, refund and payout to distinct catalogue operations', () => {
    expect(paymentCatalogueOperation('mpesa', 'collect')).toBe(
      'finance.collection.mobile_money',
    );
    expect(paymentCatalogueOperation('mpesa', 'refund')).toBe(
      'finance.refund.mobile_money',
    );
    expect(paymentCatalogueOperation('mtn', 'payout')).toBe(
      'finance.payout.mobile_money',
    );
    expect(paymentCatalogueOperation('stripe', 'refund')).toBe(
      'finance.refund.card',
    );
  });

  it('admits only the approved M-Pesa KES sandbox collection', async () => {
    const { gate } = gateFor([mpesaRow()]);
    await expect(gate.admit(effect())).resolves.toBe('dec-mpesa');
  });

  it.each<[string, Partial<PaymentProviderEffect>]>([
    ['MTN MoMo', { rail: 'mtn', config: { currency: 'KES' } }],
    ['Airtel', { rail: 'airtel', config: { currency: 'KES' } }],
    ['a card charge', { rail: 'stripe', config: { is_test_mode: false } }],
    ['another currency', { currency: 'UGX' }],
    [
      'another merchant account',
      { config: { ...MPESA_SANDBOX_CFG, business_shortcode: '600000' } },
    ],
    [
      'a live call from a sandbox pass',
      { config: { ...MPESA_SANDBOX_CFG, is_sandbox: false } },
    ],
    ['a refund', { operation: 'refund' }],
    ['a payout', { operation: 'payout' }],
    ['an unknown currency', { currency: undefined }],
  ])('denies %s before any effect', async (_label, over) => {
    const { gate } = gateFor([mpesaRow()]);
    await expect(gate.admit(effect(over))).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
  });

  it('denies a live M-Pesa call even with a LIVE_APPROVED decision while ADR-007 is absent', async () => {
    const { gate } = gateFor([
      mpesaRow({
        environment: 'live',
        status: 'LIVE_APPROVED',
        evidence: [
          { ...evidence('account_contract'), environment: 'live' },
          { ...evidence('callback_contract'), environment: 'live' },
        ],
      }),
    ]);
    await expect(
      gate.admit(
        effect({ config: { ...MPESA_SANDBOX_CFG, is_sandbox: false } }),
      ),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('denies a Stripe refund: refund authority has no defined account binding', async () => {
    const { gate, prisma } = gateFor([mpesaRow()]);
    await expect(
      gate.admit(
        effect({
          rail: 'stripe',
          operation: 'refund',
          currency: 'USD',
          config: { is_test_mode: false },
        }),
      ),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    expect(
      prisma.integration_provider_decisions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('denies by default without a gate or a decision row', async () => {
    await expect(admitPaymentEffect(undefined, effect())).rejects.toMatchObject(
      { code: 'PROVIDER.OPERATION.NOT_ADMITTED' },
    );
    const { gate } = gateFor([]);
    await expect(gate.admit(effect())).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
  });
});

describe('FR-018 M-Pesa initiation refuses before reservation, ledger row or STK push', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(resolveFinanceTenant).mockResolvedValue(TENANT);
    jest.mocked(resolveChargeContext).mockResolvedValue({
      currency: 'ugx',
      balance: '100',
      studentId: 'student-1',
      organizationId: 'org-1',
    } as never);
    jest
      .mocked(assertCallerLinkedToInvoiceStudent)
      .mockResolvedValue(undefined as never);
    jest.mocked(isValidMpesaCharge).mockReturnValue(true);
    jest.mocked(mpesaDuplicatePendingResponse).mockResolvedValue(null as never);
  });

  it('a UGX invoice is not admitted by the KES decision and no effect starts', async () => {
    const { gate } = gateFor([mpesaRow()]);
    const gateways = {
      getForCharge: jest.fn().mockResolvedValue(MPESA_SANDBOX_CFG),
    };
    const service = new FinanceGatewayPaymentsService(
      {} as PrismaService,
      gateways as unknown as FinanceGatewaySettingsService,
      gate,
    );
    await expect(
      service.initiateMpesa(
        'user-1',
        { invoiceId: 'inv-1', phoneNumber: '254700000000', amount: 100 },
        Date.now(),
      ),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    expect(reserveInvoicePaymentAttempt).not.toHaveBeenCalled();
    expect(createMpesaInitiationAttempt).not.toHaveBeenCalled();
    expect(raiseMpesaStkPush).not.toHaveBeenCalled();
  });
});
