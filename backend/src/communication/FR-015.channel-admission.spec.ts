/**
 * FR-015 / US-75.5 (communication): approving one messaging channel for a
 * provider leaves every sibling channel of the SAME provider, account and
 * environment denied, on the real SMS dispatch path and in the admission
 * service every channel dispatcher calls. A denial is a sanitized audit fact
 * (no recipient, no payload) and never an exception out of a queue worker.
 */
import { MESSAGING_CHANNELS } from '../common/graph-provider-money-messages-identity-policy-helper';
import { CommunicationProviderAdmissionService } from './communication-provider-admission.service';
import { africasTalkingIdentity } from './communication-provider-admission.helper';
import { SmsSenderService } from './sms/sms-sender.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { EntitlementsService } from '../entitlements/entitlements.service';
import type { DependentProcessingGate } from '../privacy-rights/dependent-processing-gate.helper';
import type { SmsProviderGate } from './sms/sms-provider-decision-gate.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const PHONE = '+254700000001';
const BODY = 'Fee reminder canary body 7731';

type Row = Record<string, unknown>;

const SMS_BUDGET = {
  version: 1,
  max_bytes_per_message: 1120,
  max_segments_per_message: 10,
  period_segment_allowance: 1000,
  period_start: new Date('2000-01-01T00:00:00.000Z'),
  period_end: new Date('2100-01-01T00:00:00.000Z'),
};

function decisionRow(operation: string, overrides: Row = {}): Row {
  return {
    id: `dec-${operation}`,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'MESSAGING',
    operation,
    provider: 'africastalking',
    account_ref: 'brightpath-app',
    environment: 'LIVE',
    country: 'KE',
    currency: null,
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: new Date('2027-01-01T00:00:00Z'),
    revoked_at: null,
    ...overrides,
  };
}

function fakePrisma(decisions: Row[], opts: { failDecisions?: boolean } = {}) {
  const audit: Row[] = [];
  const prisma = {
    organizations: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        where.id === SCHOOL && where.tenant_id === TENANT
          ? { tenants: { country_code: 'KE' } }
          : null,
      ),
    },
    provider_operation_decisions: {
      findMany: jest.fn(async ({ where }: { where: Row }) => {
        if (opts.failDecisions) throw new Error('store down');
        return decisions.filter((d) =>
          Object.entries(where).every(([k, v]) => d[k] === v),
        );
      }),
    },
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        audit.push(data);
        return data;
      }),
    },
    broadcast_logs: { create: jest.fn(async () => ({})) },
    // Feature 09 FR-017 / FR-023: an approved SMS budget, locked FOR UPDATE inside a
    // transaction for every tenant send; it never decides the cases below.
    $transaction: jest.fn((run: (tx: unknown) => unknown): unknown =>
      run(prisma),
    ),
    $queryRaw: jest.fn(async () => [SMS_BUDGET]),
    communication_sms_budget_policies: {
      findFirst: jest.fn(async () => SMS_BUDGET),
    },
    comm_outbox: {
      aggregate: jest.fn(async () => ({ _sum: { reserved_segments: 0 } })),
    },
    communication_provider_acceptances: {
      aggregate: jest.fn(async () => ({ _sum: { segments: 0 } })),
      create: jest.fn(async () => ({})),
    },
  };
  return { prisma: prisma as unknown as PrismaService, raw: prisma, audit };
}

const smsIdentity = africasTalkingIdentity('brightpath-app');

// Pin only Date: the fixtures below carry fixed 2026/2027 dates that the code under test compares with
// the current time, so the real clock would eventually expire them. Timers stay real.
const PINNED_NOW = new Date('2026-11-10T12:00:00Z');
const PIN_ALL_BUT_DATE = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;
beforeEach(() =>
  jest.useFakeTimers({ now: PINNED_NOW, doNotFake: [...PIN_ALL_BUT_DATE] }),
);
afterEach(() => jest.useRealTimers());

describe('FR-015 (BP-INT-PROVIDER-001) NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) messaging channel admission', () => {
  it('FR-015 NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) an SMS decision admits SMS and leaves WhatsApp, email and push for the same provider denied', async () => {
    const { prisma, audit } = fakePrisma([decisionRow('SMS')]);
    const service = new CommunicationProviderAdmissionService(prisma);
    for (const channel of MESSAGING_CHANNELS) {
      const outcome = await service.admit(
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          channel,
          actorId: ACTOR,
          ...smsIdentity,
        },
        NOW,
      );
      expect(outcome.admitted).toBe(channel === 'SMS');
      if (!outcome.admitted)
        expect(outcome.status).toBe('OPERATION_NOT_ADMITTED');
    }
    expect(audit).toHaveLength(MESSAGING_CHANNELS.length - 1);
    expect(audit.map((a) => (a.changes as Row).operation).sort()).toEqual([
      'MESSAGING:EMAIL',
      'MESSAGING:PUSH',
      'MESSAGING:WHATSAPP',
    ]);
  });

  it('FR-015 NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) the decision read carries tenant and school predicates and the exact channel', async () => {
    const { prisma, raw } = fakePrisma([decisionRow('SMS')]);
    await new CommunicationProviderAdmissionService(prisma).admit(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        channel: 'WHATSAPP',
        actorId: ACTOR,
        ...smsIdentity,
      },
      NOW,
    );
    expect(raw.provider_operation_decisions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          family: 'MESSAGING',
          operation: 'WHATSAPP',
        },
      }),
    );
    expect(raw.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: SCHOOL, tenant_id: TENANT } }),
    );
  });

  it('FR-015 NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) another school, a missing school and a sandbox decision for a live account all deny', async () => {
    const { prisma, audit } = fakePrisma([
      decisionRow('SMS'),
      decisionRow('EMAIL', { environment: 'SANDBOX', id: 'dec-email-sandbox' }),
    ]);
    const service = new CommunicationProviderAdmissionService(prisma);
    const foreign = await service.admit(
      {
        tenantId: TENANT,
        organizationId: OTHER_SCHOOL,
        channel: 'SMS',
        actorId: ACTOR,
        ...smsIdentity,
      },
      NOW,
    );
    expect(foreign).toMatchObject({
      admitted: false,
      reason: 'scope_mismatch',
    });
    expect(audit[0].school_id).toBeNull();
    const missing = await service.admit(
      {
        tenantId: TENANT,
        organizationId: null,
        channel: 'SMS',
        actorId: ACTOR,
        ...smsIdentity,
      },
      NOW,
    );
    expect(missing.admitted).toBe(false);
    const sandbox = await service.admit(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        channel: 'EMAIL',
        actorId: ACTOR,
        ...smsIdentity,
      },
      NOW,
    );
    expect(sandbox).toMatchObject({
      admitted: false,
      reason: 'environment_mismatch',
    });
  });

  it('FR-015 NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) an unavailable decision store denies without throwing', async () => {
    const { prisma, audit } = fakePrisma([], { failDecisions: true });
    const outcome = await new CommunicationProviderAdmissionService(
      prisma,
    ).admit(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        channel: 'SMS',
        actorId: 'system',
        ...smsIdentity,
      },
      NOW,
    );
    expect(outcome).toMatchObject({
      admitted: false,
      reason: 'operation_not_admitted',
    });
    expect(audit[0].user_id).toBeNull();
  });
});

describe('FR-015 (BP-INT-PROVIDER-001) NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) SMS provider dispatch is admitted per channel before the provider call', () => {
  const ORIGINAL_USERNAME = process.env.AFRICASTALKING_USERNAME;
  beforeEach(() => {
    process.env.AFRICASTALKING_USERNAME = 'brightpath-app';
  });
  afterAll(() => {
    if (ORIGINAL_USERNAME === undefined)
      delete process.env.AFRICASTALKING_USERNAME;
    else process.env.AFRICASTALKING_USERNAME = ORIGINAL_USERNAME;
  });

  function sender(decisions: Row[]) {
    const fake = fakePrisma(decisions);
    const entitlements = { incrementUsage: jest.fn(async () => undefined) };
    const service = new SmsSenderService(
      fake.prisma,
      entitlements as unknown as EntitlementsService,
      // Feature 83 dependent-processing gate (not under test here): admits.
      {
        check: jest.fn(async () => ({
          run: true,
          code: 'PRIVACY.DISPATCH.SUBJECT_UNBOUND',
          exceptions: [],
        })),
      } as unknown as DependentProcessingGate,
      // Feature 73 SmsProviderGate (not under test here): admits.
      { admit: jest.fn(async () => 'dec-73') } as unknown as SmsProviderGate,
      new CommunicationProviderAdmissionService(fake.prisma),
    );
    const send = jest.fn(async () => ({
      SMSMessageData: {
        Message: 'Sent',
        Recipients: [{ number: PHONE, status: 'Success', messageId: 'm-1' }],
      },
    }));
    service.africastalking = { SMS: { send } };
    return { service, send, ...fake };
  }

  it('FR-015 NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) a WhatsApp decision for the same provider never admits an SMS send', async () => {
    const { service, send, audit } = sender([decisionRow('WHATSAPP')]);
    const results = await service.sendSms(
      [{ phone: PHONE } as never],
      BODY,
      undefined,
      TENANT,
      undefined,
      SCHOOL,
    );
    expect(send).not.toHaveBeenCalled();
    expect(results).toEqual([
      { success: false, error: 'OPERATION_NOT_ADMITTED' },
    ]);
    const serialized = JSON.stringify(audit);
    expect(serialized).not.toContain(PHONE);
    expect(serialized).not.toContain(BODY);
  });

  it('FR-015 NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) a send with no school scope stays undelivered with a denial status', async () => {
    const { service, send } = sender([decisionRow('SMS')]);
    const results = await service.sendSms(
      [{ phone: PHONE } as never],
      BODY,
      undefined,
      TENANT,
    );
    expect(send).not.toHaveBeenCalled();
    expect(results[0]).toEqual({
      success: false,
      error: 'OPERATION_NOT_ADMITTED',
    });
  });

  it('FR-015 NOT_PROVEN (SMS path only; messaging email dispatch never asks the channel admission, see feature-75-fr-015-channel-factor-admission.spec.ts) the exact SMS decision admits the SMS send', async () => {
    const { service, send } = sender([decisionRow('SMS')]);
    const results = await service.sendSms(
      [{ phone: PHONE } as never],
      BODY,
      undefined,
      TENANT,
      undefined,
      SCHOOL,
    );
    expect(send).toHaveBeenCalledTimes(1);
    expect(results[0].success).toBe(true);
  });
});
