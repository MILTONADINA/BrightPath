import {
  pinClock,
  restoreClock,
} from '../common/testing/fixed-clock.spec-helper';
import { ProviderDecisionsService } from '../integrations/provider-decisions.service';
import type { DecisionRow } from '../integrations/provider-decisions.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  FinanceProviderGate,
  MPESA_PRODUCT_VERSION,
  admitCollect,
  buildPaymentProviderRequest,
  paymentProviderBinding,
} from './finance-provider-decision-gate.helper';
import {
  SMS_DISPATCH_OPERATION,
  SMS_PROVIDER,
  SMS_PRODUCT_VERSION,
  SmsProviderGate,
} from '../communication/sms/sms-provider-decision-gate.helper';
import { createSmsDispatchContext } from '../communication/sms/sms-dispatch-governance.helper';

/**
 * FR-014 (BP-GATE-AC-001): missing, expired, contradictory, sandbox-only or
 * revoked evidence, account mismatch or configuration drift prevents ONLY the
 * dependent capability from starting new effects; unrelated safe capabilities
 * and the least-privileged reconciliation path stay available.
 */

const TENANT = '44444444-4444-4444-8444-444444444444';
const PAST = new Date('2026-01-01T00:00:00Z');
// The gate reads the real clock by default: pin it and derive LATER from it.
const NOW = new Date('2026-12-01T00:00:00Z');
const LATER = new Date(NOW.getTime() + 365 * 86_400_000);

type Ev = {
  kind: string;
  digest: string;
  environment: string;
  valid_to: string;
  revoked: boolean;
  contradicted?: boolean;
};

function evidence(kind: string, over: Partial<Ev> = {}): Ev {
  return {
    kind,
    digest: `sha256:${kind}`,
    environment: 'sandbox',
    valid_to: LATER.toISOString(),
    revoked: false,
    ...over,
  };
}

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

function smsRow(): DecisionRow {
  return mpesaRow({
    id: 'dec-sms',
    catalogue_operation_id: SMS_DISPATCH_OPERATION,
    provider: SMS_PROVIDER,
    product_version: SMS_PRODUCT_VERSION,
    currency: null,
    account_ref: 'sandbox',
    required_evidence: ['pricing'],
    evidence: [evidence('pricing')],
    admitted_purposes: ['route.send'],
  });
}

function setup(rows: DecisionRow[]) {
  const prisma = {
    integration_provider_decisions: {
      findMany: jest.fn().mockResolvedValue(rows),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
  };
  const p = prisma as unknown as PrismaService;
  const decisions = new ProviderDecisionsService(p);
  return {
    decisions,
    payments: new FinanceProviderGate(p, decisions),
    sms: new SmsProviderGate(p, decisions),
  };
}

const CFG = { business_shortcode: '174379', is_sandbox: true };
const sendCtx = createSmsDispatchContext({
  actorId: 'actor-1',
  actorKind: 'route',
  audience: 'send',
});

describe('FR-014 evidence loss degrades one capability, not the platform', () => {
  beforeAll(() => pinClock(NOW));
  afterAll(restoreClock);

  it.each<[string, DecisionRow]>([
    [
      'missing callback evidence',
      mpesaRow({ evidence: [evidence('account_contract')] }),
    ],
    [
      'expired account contract',
      mpesaRow({
        evidence: [
          evidence('account_contract', { valid_to: PAST.toISOString() }),
          evidence('callback_contract'),
        ],
      }),
    ],
    [
      'revoked credential custody',
      mpesaRow({
        evidence: [
          evidence('account_contract', { revoked: true }),
          evidence('callback_contract'),
        ],
      }),
    ],
    [
      'contradicted evidence',
      mpesaRow({
        evidence: [
          evidence('account_contract', { contradicted: true }),
          evidence('callback_contract'),
        ],
      }),
    ],
    ['an invalidated decision', mpesaRow({ status: 'INVALIDATED' })],
    ['a disabled decision', mpesaRow({ status: 'DISABLED' })],
    ['an expired decision', mpesaRow({ valid_to: PAST })],
    ['a decision citing no evidence', mpesaRow({ required_evidence: [] })],
  ])(
    '%s refuses the new payment effect while SMS keeps working',
    async (_label, row) => {
      const { payments, sms } = setup([row, smsRow()]);
      await expect(
        admitCollect(payments, TENANT, 'mpesa', 'KES', CFG),
      ).rejects.toMatchObject({
        code: expect.stringMatching(
          /^PROVIDER\.(EVIDENCE\.STALE|OPERATION\.NOT_ADMITTED)$/,
        ),
      });
      await expect(sms.admit(TENANT, sendCtx, 'sandbox')).resolves.toBe(
        'dec-sms',
      );
    },
  );

  it('account/configuration drift (changed short code) refuses the effect', async () => {
    const { payments } = setup([mpesaRow()]);
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'KES', {
        ...CFG,
        business_shortcode: '999999',
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('a missing environment flag is drift, not a sandbox default', async () => {
    const { payments } = setup([mpesaRow()]);
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'KES', {
        business_shortcode: '174379',
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('evidence loss still admits reconciliation of an already started effect at least privilege', async () => {
    const { decisions } = setup([
      mpesaRow({ evidence: [evidence('account_contract')] }),
    ]);
    const binding = paymentProviderBinding('mpesa', CFG)!;
    const base = {
      tenantId: TENANT,
      rail: 'mpesa' as const,
      operation: 'collect' as const,
      currency: 'KES',
      config: CFG,
    };
    await expect(
      decisions.evaluate(
        TENANT,
        buildPaymentProviderRequest(base, binding, 'KE', 'KES'),
      ),
    ).resolves.toMatchObject({ kind: 'deny', reason: 'evidence_missing' });
    await expect(
      decisions.evaluate(
        TENANT,
        buildPaymentProviderRequest(
          { ...base, reconciliationOfStartedEffect: true },
          binding,
          'KE',
          'KES',
        ),
      ),
    ).resolves.toEqual({
      kind: 'allow',
      decision_id: 'dec-mpesa',
      reconciliation_only: true,
    });
  });
});
