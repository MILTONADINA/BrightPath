import {
  pinClock,
  restoreClock,
} from '../../common/testing/fixed-clock.spec-helper';
// INV-VERIFY-024-TOPOLOGY: Verifies the email dispatch modules keep no import wiring to the SMS provider decision gate.
import { readFileSync } from 'fs';
import { join } from 'path';
import { ProviderDecisionsService } from '../../integrations/provider-decisions.service';
import type { DecisionRow } from '../../integrations/provider-decisions.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type { EntitlementsService } from '../../entitlements/entitlements.service';
import {
  SMS_DISPATCH_OPERATION,
  SMS_OTP_OPERATION,
  SMS_PROVIDER,
  SMS_PRODUCT_VERSION,
  SmsProviderGate,
  admitSms,
  buildSmsProviderRequest,
} from './sms-provider-decision-gate.helper';
import { createSmsDispatchContext } from './sms-dispatch-governance.helper';
import type { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';
import { SmsSenderService } from './sms-sender.service';

/**
 * FR-017 (BP-BLUEPRINT-0289-R02-AC-001): an SMS account with expired pricing
 * or an unsupported purpose MUST NOT dispatch, email's separate admitted
 * contract MUST remain usable, and only official integration paths are used.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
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

function smsRow(over: Partial<DecisionRow> = {}): DecisionRow {
  return {
    id: 'dec-sms',
    tenant_id: TENANT,
    catalogue_operation_id: SMS_DISPATCH_OPERATION,
    provider: SMS_PROVIDER,
    product_version: SMS_PRODUCT_VERSION,
    country: 'KE',
    currency: null,
    account_ref: 'sandbox',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    evidence_digest: 'sha256:sms',
    evidence: [evidence('pricing'), evidence('purpose_approval')],
    required_evidence: ['pricing', 'purpose_approval'],
    admitted_purposes: ['route.send'],
    valid_from: PAST,
    valid_to: LATER,
    created_at: PAST,
    ...over,
  };
}

function emailRow(): DecisionRow {
  return smsRow({
    id: 'dec-email',
    catalogue_operation_id: 'communication.email.dispatch',
    provider: 'email_gateway',
    required_evidence: ['account_contract'],
    evidence: [evidence('account_contract')],
    admitted_purposes: [],
  });
}

function fakePrisma(rows: DecisionRow[], country: string | null = 'KE') {
  return {
    integration_provider_decisions: {
      findMany: jest.fn().mockResolvedValue(rows),
    },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue(country === null ? null : { country_code: country }),
    },
  };
}

function gateFor(rows: DecisionRow[], country: string | null = 'KE') {
  const prisma = fakePrisma(rows, country);
  const decisions = new ProviderDecisionsService(
    prisma as unknown as PrismaService,
  );
  return {
    prisma,
    decisions,
    gate: new SmsProviderGate(prisma as unknown as PrismaService, decisions),
  };
}

const sendCtx = createSmsDispatchContext({
  actorId: 'actor-1',
  actorKind: 'route',
  audience: 'send',
});

describe('FR-017 SMS dispatch is gated on an exact provider decision', () => {
  beforeAll(() => pinClock(NOW));
  afterAll(restoreClock);

  it('builds the exact request: tenant country, provider, operation, purpose, sandbox/live', () => {
    expect(buildSmsProviderRequest('KE', 'sandbox', sendCtx)).toEqual({
      catalogue_operation_id: SMS_DISPATCH_OPERATION,
      provider: SMS_PROVIDER,
      product_version: SMS_PRODUCT_VERSION,
      country: 'KE',
      currency: null,
      account_ref: 'sandbox',
      signing_key_ref: null,
      environment: 'sandbox',
      purpose: 'route.send',
    });
    expect(
      buildSmsProviderRequest('KE', 'school-account', sendCtx).environment,
    ).toBe('live');
  });

  it('admits a sandbox dispatch with current pricing and an admitted purpose', async () => {
    const { gate } = gateFor([smsRow()]);
    await expect(gate.admit(TENANT, sendCtx, 'sandbox')).resolves.toBe(
      'dec-sms',
    );
  });

  it('refuses dispatch when the pricing evidence has expired', async () => {
    const { gate } = gateFor([
      smsRow({
        evidence: [evidence('pricing', PAST), evidence('purpose_approval')],
      }),
    ]);
    await expect(gate.admit(TENANT, sendCtx, 'sandbox')).rejects.toMatchObject({
      code: 'PROVIDER.EVIDENCE.STALE',
    });
  });

  it('refuses dispatch for an unsupported purpose', async () => {
    const { gate } = gateFor([smsRow()]);
    const broadcast = createSmsDispatchContext({
      actorId: 'actor-1',
      actorKind: 'route',
      audience: 'broadcast',
    });
    await expect(
      gate.admit(TENANT, broadcast, 'sandbox'),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('never lets a message-dispatch decision admit an OTP auth factor', async () => {
    const { gate } = gateFor([smsRow()]);
    const otp = createSmsDispatchContext({
      actorId: 'actor-1',
      actorKind: 'otp',
      audience: 'send',
    });
    expect(buildSmsProviderRequest('KE', 'sandbox', otp)).toMatchObject({
      catalogue_operation_id: SMS_OTP_OPERATION,
    });
    await expect(gate.admit(TENANT, otp, 'sandbox')).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
  });

  it('refuses a live dispatch while the release authority is absent (FR-021)', async () => {
    const { gate } = gateFor([
      smsRow({
        account_ref: 'school-account',
        environment: 'live',
        status: 'LIVE_APPROVED',
        evidence: [
          { ...evidence('pricing'), environment: 'live' },
          { ...evidence('purpose_approval'), environment: 'live' },
        ],
      }),
    ]);
    await expect(
      gate.admit(TENANT, sendCtx, 'school-account'),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it.each([
    ['no tenant', undefined, sendCtx, 'sandbox', 'KE'],
    ['no dispatch context', TENANT, undefined, 'sandbox', 'KE'],
    ['no account binding', TENANT, sendCtx, '', 'KE'],
    ['no tenant country', TENANT, sendCtx, 'sandbox', null],
  ] as const)(
    'denies by default with %s',
    async (_label, tenantId, ctx, account, country) => {
      const { gate, prisma } = gateFor([smsRow()], country);
      await expect(gate.admit(tenantId, ctx, account)).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      });
      if (!tenantId || !ctx || !account) {
        expect(
          prisma.integration_provider_decisions.findMany,
        ).not.toHaveBeenCalled();
      }
    },
  );

  it('denies by default when no decision row exists', async () => {
    const { gate } = gateFor([]);
    await expect(gate.admit(TENANT, sendCtx, 'sandbox')).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
  });

  it('admitSms skips only when no provider client exists and denies without a gate', async () => {
    await expect(admitSms(undefined, null, TENANT, sendCtx)).resolves.toBe(
      null,
    );
    await expect(
      admitSms(undefined, { SMS: {} }, TENANT, sendCtx),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('SmsSenderService refuses before quota reservation or any provider send', async () => {
    const { gate } = gateFor([
      smsRow({
        evidence: [evidence('pricing', PAST), evidence('purpose_approval')],
      }),
    ]);
    const prisma = {
      $queryRaw: jest.fn(),
      tenants: { findUnique: jest.fn() },
      broadcast_logs: { create: jest.fn() },
    };
    const entitlements = { incrementUsage: jest.fn() };
    const privacyGate = { check: jest.fn() };
    const sender = new SmsSenderService(
      prisma as unknown as PrismaService,
      entitlements as unknown as EntitlementsService,
      // Feature 83 dependent-processing gate: never reached, the decision refuses first.
      privacyGate as unknown as DependentProcessingGate,
      gate,
    );
    const send = jest.fn();
    sender.africastalking = { SMS: { send } };
    const previous = process.env.AFRICASTALKING_USERNAME;
    process.env.AFRICASTALKING_USERNAME = 'sandbox';
    try {
      await expect(
        sender.sendSms(
          [{ phone: '+254700000000' } as never],
          'Hello',
          undefined,
          TENANT,
          sendCtx,
        ),
      ).rejects.toMatchObject({ code: 'PROVIDER.EVIDENCE.STALE' });
    } finally {
      process.env.AFRICASTALKING_USERNAME = previous;
    }
    expect(send).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
    expect(entitlements.incrementUsage).not.toHaveBeenCalled();
    expect(privacyGate.check).not.toHaveBeenCalled();
  });

  it('keeps the separately admitted email contract usable beside a denied SMS', async () => {
    const expiredSms = smsRow({
      evidence: [evidence('pricing', PAST), evidence('purpose_approval')],
    });
    const { decisions, gate } = gateFor([expiredSms, emailRow()]);
    await expect(gate.admit(TENANT, sendCtx, 'sandbox')).rejects.toBeDefined();
    await expect(
      decisions.evaluate(TENANT, {
        catalogue_operation_id: 'communication.email.dispatch',
        provider: 'email_gateway',
        product_version: SMS_PRODUCT_VERSION,
        country: 'KE',
        currency: null,
        account_ref: 'sandbox',
        signing_key_ref: null,
        environment: 'sandbox',
      }),
    ).resolves.toMatchObject({ kind: 'allow', decision_id: 'dec-email' });
  });

  it('leaves the email dispatch path untouched by the SMS gate', () => {
    for (const file of ['email-sender.service.ts', 'email.service.ts']) {
      const source = readFileSync(join(__dirname, '..', 'email', file), 'utf8');
      expect(source).not.toMatch(/sms-provider-decision-gate|SmsProviderGate/);
    }
  });
});
