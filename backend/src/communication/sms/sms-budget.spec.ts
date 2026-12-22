import { SmsSenderService } from './sms-sender.service';
import { createSmsDispatchContext } from './sms-dispatch-governance.helper';
import {
  SMS_BUDGET_EXCEEDED,
  SMS_BUDGET_NOT_CONFIGURED,
  SMS_BUDGET_UNAVAILABLE,
} from './sms-budget.helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.AFRICASTALKING_SENDER_ID = 'School';

/**
 * features/feature-09 FR-017 (BP-COMMS-SMS-DISCLOSURE-AC-001, BP-COMMS-SMS-BUDGET-001).
 *
 * Driven through the real SmsSenderService, the single provider boundary that
 * SmsService and the queue processors reach. The Africa's Talking stub below is
 * the sandbox adapter: it records every provider call and never leaves the process.
 */

jest.mock('../../common/runtime-environment', () => ({
  ...jest.requireActual<Record<string, unknown>>(
    '../../common/runtime-environment',
  ),
  isExplicitDevelopmentOrTest: jest.fn(() => false),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const PHONE_A = '+255****0001';
const PHONE_B = '+255****0002';
const SHORT_BODY = 'Meeting at 9';
// 160 GSM-7 septets: exactly one segment.
const ONE_SEGMENT_BODY = 'a'.repeat(160);
// 161 GSM-7 septets: two segments.
const TWO_SEGMENT_BODY = 'a'.repeat(161);

interface BudgetFixture {
  version: number;
  period_segment_allowance: number;
  max_bytes_per_message?: number;
  max_segments_per_message?: number;
}

/**
 * A budget table stub. `findFirst` honours `orderBy: { version: 'desc' }` over the
 * fixture versions, so the latest approved version is the one that applies.
 * `segmentsUsed` is the segment sum already accepted inside the period.
 */
function harness(options: {
  budgets: BudgetFixture[];
  budgetLookupFails?: boolean;
  withSdk?: boolean;
  segmentsUsed?: number;
}) {
  const coveringPolicy = () => {
    if (options.budgetLookupFails) throw new Error('db unavailable');
    const sorted = [...options.budgets].sort((a, b) => b.version - a.version);
    const latest = sorted[0];
    if (!latest) return null;
    return {
      max_bytes_per_message: 1120,
      max_segments_per_message: 10,
      period_start: new Date('2000-01-01T00:00:00.000Z'),
      period_end: new Date('2100-01-01T00:00:00.000Z'),
      ...latest,
    };
  };
  const findFirst = jest.fn(async () => coveringPolicy());
  const budgetLock = jest.fn(async () => {
    const policy = coveringPolicy();
    return policy ? [policy] : [];
  });
  // The usage reservation: the effect these cases prove is never reached.
  const reservation = jest.fn(async () => [
    { entitled: true, limit_value: null, reserved: true },
  ]);
  const prisma = {
    // FR-023: the direct send locks the covering budget row (FOR UPDATE) inside
    // a transaction; every other raw query is the usage reservation.
    $transaction: jest.fn((run: (tx: unknown) => unknown): unknown =>
      run(prisma),
    ),
    $queryRaw: jest.fn(async (query: { sql?: string }) =>
      String(query.sql ?? '').includes('communication_sms_budget_policies')
        ? budgetLock()
        : reservation(),
    ),
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    communication_sms_budget_policies: { findFirst },
    comm_outbox: {
      aggregate: jest
        .fn()
        .mockResolvedValue({ _sum: { reserved_segments: 0 } }),
    },
    communication_provider_acceptances: {
      aggregate: jest.fn(async () => ({
        _sum: { segments: options.segmentsUsed ?? 0 },
      })),
    },
    broadcast_logs: { create: jest.fn() },
  };
  // Later-feature collaborators, all admitting so only the case under test decides:
  // feature 83 dependent-processing gate, feature 73 provider-decision gate,
  // feature 75 exact-channel admission.
  const sender = new SmsSenderService(
    prisma as never,
    {} as never,
    {
      check: jest.fn().mockResolvedValue({
        run: true,
        code: 'PRIVACY.DISPATCH.SUBJECT_UNBOUND',
        exceptions: [],
      }),
    } as never,
    { admit: jest.fn().mockResolvedValue('decision-1') } as never,
    {
      admit: jest
        .fn()
        .mockResolvedValue({ admitted: true, decisionId: 'decision-1' }),
    } as never,
  );
  const send = jest.fn(async (options: { to: string[] }) => ({
    SMSMessageData: {
      Message: 'sent',
      Recipients: options.to.map((number) => ({
        number,
        status: 'Success',
        messageId: `sandbox-${number}`,
      })),
    },
  }));
  sender.africastalking =
    options.withSdk === false
      ? null
      : ({ SMS: { send } } as unknown as typeof sender.africastalking);
  return { prisma, sender, send, findFirst, reservation };
}

describe('FR-017 BP-COMMS-SMS-BUDGET-001: SMS send is refused without an approved budget', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses a tenant send with no budget version, before reservation or provider effect', async () => {
    const { prisma, sender, send, reservation } = harness({ budgets: [] });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }],
      SHORT_BODY,
      undefined,
      TENANT,
      createSmsDispatchContext({
        actorId: ACTOR,
        actorKind: 'route',
        audience: 'send',
      }),
    );

    expect(results).toEqual([
      { success: false, error: SMS_BUDGET_NOT_CONFIGURED },
    ]);
    expect(send).not.toHaveBeenCalled();
    expect(reservation).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
  });

  it('fails closed when the budget cannot be read', async () => {
    const { sender, send, reservation } = harness({
      budgets: [{ version: 1, period_segment_allowance: 10 }],
      budgetLookupFails: true,
    });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }],
      SHORT_BODY,
      undefined,
      TENANT,
      createSmsDispatchContext({
        actorId: ACTOR,
        actorKind: 'route',
        audience: 'send',
      }),
    );

    expect(results).toEqual([
      { success: false, error: SMS_BUDGET_UNAVAILABLE },
    ]);
    expect(send).not.toHaveBeenCalled();
    expect(reservation).not.toHaveBeenCalled();
  });
});

describe('FR-017 BP-COMMS-SMS-BUDGET-001: a set budget bounds each send', () => {
  afterEach(() => jest.clearAllMocks());

  it('accepts a send within budget through the sandbox adapter', async () => {
    // One segment to two recipients is two segments against a budget of three.
    const { sender, send, reservation } = harness({
      budgets: [{ version: 1, period_segment_allowance: 3 }],
    });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }, { phone: PHONE_B }],
      SHORT_BODY,
      undefined,
      TENANT,
      createSmsDispatchContext({
        actorId: ACTOR,
        actorKind: 'route',
        audience: 'broadcast',
      }),
    );

    expect(results.map((r) => r.success)).toEqual([true, true]);
    expect(send).toHaveBeenCalledTimes(2);
    expect(reservation).toHaveBeenCalledTimes(1);
  });

  it('refuses a send whose total segments exceed the budget, before any provider call', async () => {
    // Two segments to two recipients is four segments against a budget of three.
    const { prisma, sender, send, reservation } = harness({
      budgets: [{ version: 1, period_segment_allowance: 3 }],
    });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }, { phone: PHONE_B }],
      TWO_SEGMENT_BODY,
      undefined,
      TENANT,
      createSmsDispatchContext({
        actorId: ACTOR,
        actorKind: 'route',
        audience: 'broadcast',
      }),
    );

    expect(results).toEqual([
      { success: false, error: SMS_BUDGET_EXCEEDED },
      { success: false, error: SMS_BUDGET_EXCEEDED },
    ]);
    expect(send).not.toHaveBeenCalled();
    expect(reservation).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
  });

  it('applies the latest approved version, not the first one recorded', async () => {
    // Version 2 lowers the budget to one segment; a one-segment send to two
    // recipients must then be refused even though version 1 would admit it.
    const { sender, send } = harness({
      budgets: [
        { version: 1, period_segment_allowance: 10 },
        { version: 2, period_segment_allowance: 1 },
      ],
    });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }, { phone: PHONE_B }],
      ONE_SEGMENT_BODY,
      undefined,
      TENANT,
      createSmsDispatchContext({
        actorId: ACTOR,
        actorKind: 'route',
        audience: 'broadcast',
      }),
    );

    expect(results[0]).toEqual({ success: false, error: SMS_BUDGET_EXCEEDED });
    expect(send).not.toHaveBeenCalled();
  });
});
