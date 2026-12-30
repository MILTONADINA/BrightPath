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
} from './finance-provider-decision-gate.helper';
import {
  SMS_DISPATCH_OPERATION,
  SMS_PROVIDER,
  SMS_PRODUCT_VERSION,
  SmsProviderGate,
} from '../communication/sms/sms-provider-decision-gate.helper';
import { createSmsDispatchContext } from '../communication/sms/sms-dispatch-governance.helper';

/**
 * FR-016 (BP-BLUEPRINT-0260-R01-AC-001): a sandbox merchant, wrong product
 * version, mismatched currency or expired callback contract MUST prevent that
 * provider operation while a separately valid provider remains available.
 */

const TENANT = '33333333-3333-4333-8333-333333333333';
const PAST = new Date('2026-01-01T00:00:00Z');
// The gate reads the real clock by default: pin it and derive LATER from it.
const NOW = new Date('2026-12-01T00:00:00Z');
const LATER = new Date(NOW.getTime() + 365 * 86_400_000);

function evidence(kind: string, validTo: Date = LATER) {
  return {
    kind,
    digest: `sha256:${kind}`,
    environment: 'sandbox',
    valid_to: validTo.toISOString(),
    revoked: false,
  };
}

function mpesaRow(over: Partial<DecisionRow> = {}): DecisionRow {
  return {
    id: 'dec-mpesa-a',
    tenant_id: TENANT,
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: MPESA_PRODUCT_VERSION,
    country: 'KE',
    currency: 'KES',
    account_ref: '111111',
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

function gatesFor(rows: DecisionRow[]) {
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
    payments: new FinanceProviderGate(p, decisions),
    sms: new SmsProviderGate(p, decisions),
  };
}

const cfg = (shortcode: string, isSandbox = true) => ({
  business_shortcode: shortcode,
  is_sandbox: isSandbox,
});

const sendCtx = createSmsDispatchContext({
  actorId: 'actor-1',
  actorKind: 'route',
  audience: 'send',
});

describe('FR-016 a defective provider contract blocks only that provider operation', () => {
  beforeAll(() => pinClock(NOW));
  afterAll(restoreClock);

  it('an expired callback contract blocks merchant A while merchant B stays available', async () => {
    const { payments } = gatesFor([
      mpesaRow({
        evidence: [
          evidence('account_contract'),
          evidence('callback_contract', PAST),
        ],
      }),
      mpesaRow({ id: 'dec-mpesa-b', account_ref: '222222' }),
    ]);
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'KES', cfg('111111')),
    ).rejects.toMatchObject({ code: 'PROVIDER.EVIDENCE.STALE' });
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'KES', cfg('222222')),
    ).resolves.toBe('dec-mpesa-b');
  });

  it('an expired callback contract on payments leaves an unrelated SMS provider available', async () => {
    const { payments, sms } = gatesFor([
      mpesaRow({
        evidence: [
          evidence('account_contract'),
          evidence('callback_contract', PAST),
        ],
      }),
      smsRow(),
    ]);
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'KES', cfg('111111')),
    ).rejects.toBeDefined();
    await expect(sms.admit(TENANT, sendCtx, 'sandbox')).resolves.toBe(
      'dec-sms',
    );
  });

  it('a wrong product version prevents the operation', async () => {
    const { payments } = gatesFor([mpesaRow({ product_version: 'daraja-v2' })]);
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'KES', cfg('111111')),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('a mismatched currency prevents the operation', async () => {
    const { payments } = gatesFor([mpesaRow()]);
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'TZS', cfg('111111')),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('a sandbox merchant decision never admits a live merchant call', async () => {
    const { payments } = gatesFor([mpesaRow()]);
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'KES', cfg('111111', false)),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('a sandbox-only decision cannot be promoted by a LIVE status label alone', async () => {
    const { payments } = gatesFor([
      mpesaRow({ environment: 'live', status: 'SANDBOX_VERIFIED' }),
    ]);
    await expect(
      admitCollect(payments, TENANT, 'mpesa', 'KES', cfg('111111', false)),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });
});
