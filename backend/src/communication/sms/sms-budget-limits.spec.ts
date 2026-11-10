import { SmsSenderService } from './sms-sender.service';
import type { AfricasTalkingClient } from './sms-provider-adapter';
import { createSmsDispatchContext } from './sms-dispatch-governance.helper';
import {
  SMS_BUDGET_EXCEEDED,
  SMS_BUDGET_NOT_CONFIGURED,
  SMS_BUDGET_UNAVAILABLE,
} from './sms-budget.helper';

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
}

function harness(options: {
  limits?: Limits | null;
  segmentsUsed?: number;
  aggregateFails?: boolean;
}) {
  const prisma = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { entitled: true, limit_value: null, reserved: true },
      ]),
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    communication_sms_budget_policies: {
      findFirst: jest.fn().mockResolvedValue(
        options.limits === undefined
          ? {
              version: 1,
              max_bytes_per_message: 1120,
              max_segments_per_message: 10,
              period_segment_allowance: 1000,
            }
          : options.limits
            ? { version: 1, ...options.limits }
            : null,
      ),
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
  const sender = new SmsSenderService(prisma as never, {} as never);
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

describe('sms-budget.helper:SMS_BUDGET_EXCEEDED: rolling period allowance', () => {
  afterEach(() => jest.clearAllMocks());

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
