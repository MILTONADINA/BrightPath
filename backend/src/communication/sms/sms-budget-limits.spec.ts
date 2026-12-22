import { SmsSenderService } from './sms-sender.service';
import type { AfricasTalkingClient } from './sms-provider-adapter';
import { createSmsDispatchContext } from './sms-dispatch-governance.helper';
import {
  SMS_BUDGET_EXCEEDED,
  SMS_BUDGET_NOT_CONFIGURED,
  SMS_BUDGET_UNAVAILABLE,
} from './sms-budget.helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.AFRICASTALKING_SENDER_ID = 'School';

/**
 * features/feature-09 FR-017 (BP-COMMS-SMS-BUDGET-001, BP-COMMS-SMS-DISCLOSURE-AC-001).
 * Each budget limit is refused through the real SmsSenderService send path, before
 * any reservation, provider call or broadcast log.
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
const TWO_SEGMENT_BODY = 'a'.repeat(161);

interface Limits {
  max_bytes_per_message: number;
  max_segments_per_message: number;
  period_segment_allowance: number;
  period_start: Date;
  period_end: Date;
}

function harness(options: {
  limits?: Limits | null;
  segmentsUsed?: number;
  aggregateFails?: boolean;
}) {
  const configured: Limits | null | undefined = options.limits;
  // Honours the period predicate: a version whose period does not cover now
  // is not returned, exactly as the database filter would not return it.
  const coveringPolicy = () => {
    const row =
      configured === undefined
        ? { version: 1, ...LIMITS }
        : configured
          ? { version: 1, ...configured }
          : null;
    const now = new Date();
    if (!row || row.period_start > now || row.period_end <= now) {
      return null;
    }
    return row;
  };
  const prisma = {
    // FR-023: the direct send locks the covering budget row (FOR UPDATE) inside
    // a transaction; every other raw query is the usage reservation.
    $transaction: jest.fn((run: (tx: unknown) => unknown): unknown =>
      run(prisma),
    ),
    $queryRaw: jest.fn(async (query: { sql?: string }) => {
      if (
        String(query.sql ?? '').includes('communication_sms_budget_policies')
      ) {
        const policy = coveringPolicy();
        return policy ? [policy] : [];
      }
      return [{ entitled: true, limit_value: null, reserved: true }];
    }),
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    communication_sms_budget_policies: {
      // Honours the period predicate: a version whose period does not cover now
      // is not returned, exactly as the database filter would not return it.
      findFirst: jest.fn(async () => coveringPolicy()),
    },
    comm_outbox: {
      aggregate: jest
        .fn()
        .mockResolvedValue({ _sum: { reserved_segments: 0 } }),
    },
    communication_provider_acceptances: {
      aggregate: options.aggregateFails
        ? jest.fn().mockRejectedValue(new Error('db unavailable'))
        : jest.fn().mockResolvedValue({
            _sum: { segments: options.segmentsUsed ?? 0 },
          }),
      create: jest.fn().mockResolvedValue({}),
    },
    broadcast_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  // Later-feature collaborators, all admitting so only the budget decides:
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
  const send = jest.fn(async (request: { to: string[] }) => ({
    SMSMessageData: {
      Message: 'sent',
      Recipients: request.to.map((number) => ({
        number,
        status: 'Success',
        messageId: `sandbox-${number}`,
      })),
    },
  }));
  const client: AfricasTalkingClient = { SMS: { send } };
  sender.africastalking = client;
  return { prisma, sender, send };
}

function context() {
  return createSmsDispatchContext({
    actorId: ACTOR,
    actorKind: 'route',
    audience: 'broadcast',
  });
}

const LIMITS: Limits = {
  max_bytes_per_message: 320,
  max_segments_per_message: 2,
  period_segment_allowance: 3,
  // An explicit operator period that covers the test clock.
  period_start: new Date('2000-01-01T00:00:00.000Z'),
  period_end: new Date('2100-01-01T00:00:00.000Z'),
};

describe('sms-budget.helper:SMS_BUDGET_EXCEEDED: per-message byte limit', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses a message whose UTF-8 bytes exceed the approved byte budget', async () => {
    const { prisma, sender, send } = harness({
      limits: { ...LIMITS, max_bytes_per_message: 10 },
    });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }],
      SHORT_BODY,
      undefined,
      TENANT,
      context(),
    );

    expect(results).toEqual([{ success: false, error: SMS_BUDGET_EXCEEDED }]);
    expect(send).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
  });
});

describe('sms-budget.helper:SMS_BUDGET_EXCEEDED: per-message segment limit', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses a message that encodes into more segments than the approved limit', async () => {
    const { sender, send } = harness({
      limits: { ...LIMITS, max_segments_per_message: 1 },
    });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }],
      TWO_SEGMENT_BODY,
      undefined,
      TENANT,
      context(),
    );

    expect(results).toEqual([{ success: false, error: SMS_BUDGET_EXCEEDED }]);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('sms-budget.helper:SMS_BUDGET_EXCEEDED: explicit period allowance', () => {
  afterEach(() => jest.clearAllMocks());

  it('counts accepted segments only inside the version period', async () => {
    const { prisma, sender } = harness({ limits: LIMITS, segmentsUsed: 0 });

    await sender.sendSms(
      [{ phone: PHONE_A }],
      SHORT_BODY,
      undefined,
      TENANT,
      context(),
    );

    expect(
      prisma.communication_provider_acceptances.aggregate,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          accepted_at: { gte: LIMITS.period_start, lt: LIMITS.period_end },
        }),
      }),
    );
  });

  it('admits a send that exactly fills the remaining period allowance', async () => {
    // Two segments already accepted; one more segment reaches the allowance of three.
    const { sender, send } = harness({ limits: LIMITS, segmentsUsed: 2 });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }],
      SHORT_BODY,
      undefined,
      TENANT,
      context(),
    );

    expect(results.map((r) => r.success)).toEqual([true]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('refuses a send that would push the period past its allowance', async () => {
    // Two segments accepted plus two new one-segment messages is four, over three.
    const { sender, send } = harness({ limits: LIMITS, segmentsUsed: 2 });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }, { phone: PHONE_B }],
      SHORT_BODY,
      undefined,
      TENANT,
      context(),
    );

    expect(results).toEqual([
      { success: false, error: SMS_BUDGET_EXCEEDED },
      { success: false, error: SMS_BUDGET_EXCEEDED },
    ]);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('sms-budget.helper:SMS_BUDGET_NOT_CONFIGURED: no covering period refuses', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses a send when the only budget version has ended before now', async () => {
    const { sender, send } = harness({
      limits: {
        ...LIMITS,
        period_start: new Date('2000-01-01T00:00:00.000Z'),
        period_end: new Date('2001-01-01T00:00:00.000Z'),
      },
    });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }],
      SHORT_BODY,
      undefined,
      TENANT,
      context(),
    );

    expect(results).toEqual([
      { success: false, error: SMS_BUDGET_NOT_CONFIGURED },
    ]);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('sms-budget.helper:SMS_BUDGET_NOT_CONFIGURED: no budget refuses the send', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses every tenant send until a budget version is set', async () => {
    const { sender, send } = harness({ limits: null });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }],
      SHORT_BODY,
      undefined,
      TENANT,
      context(),
    );

    expect(results).toEqual([
      { success: false, error: SMS_BUDGET_NOT_CONFIGURED },
    ]);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('sms-budget.helper:SMS_BUDGET_UNAVAILABLE: a failed usage read refuses', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses the send when the period usage cannot be read', async () => {
    const { sender, send } = harness({ limits: LIMITS, aggregateFails: true });

    const results = await sender.sendSms(
      [{ phone: PHONE_A }],
      SHORT_BODY,
      undefined,
      TENANT,
      context(),
    );

    expect(results).toEqual([
      { success: false, error: SMS_BUDGET_UNAVAILABLE },
    ]);
    expect(send).not.toHaveBeenCalled();
  });
});
