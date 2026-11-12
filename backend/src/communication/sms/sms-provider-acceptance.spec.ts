import { SmsSenderService } from './sms-sender.service';
import { createSmsDispatchContext } from './sms-dispatch-governance.helper';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';

/**
 * features/feature-09 FR-014 (BP-COMMS-READ-ACK-AC-001, BP-COMMS-PROVIDER-ACCEPT-001):
 * 'delivered' is reported only from a committed provider-acceptance record. Driven
 * through the real SmsSenderService. The Africa's Talking stub is the sandbox
 * adapter; it answers from the test fixture and never leaves the process.
 */

jest.mock('../../common/runtime-environment', () => ({
  ...jest.requireActual<Record<string, unknown>>(
    '../../common/runtime-environment',
  ),
  isExplicitDevelopmentOrTest: jest.fn(() => false),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const PHONE = '+255****0001';
const PROVIDER_REFERENCE = 'sandbox-msg-0001';

type ProviderStatus = 'Success' | 'Failed';

function harness(options: {
  providerStatus?: ProviderStatus;
  withSdk?: boolean;
  acceptanceWriteFails?: boolean;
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
      findFirst: jest.fn().mockResolvedValue({
        version: 1,
        max_bytes_per_message: 1120,
        max_segments_per_message: 10,
        period_segment_allowance: 1000,
        period_start: new Date('2000-01-01T00:00:00.000Z'),
        period_end: new Date('2100-01-01T00:00:00.000Z'),
      }),
    },
    comm_outbox: {
      aggregate: jest
        .fn()
        .mockResolvedValue({ _sum: { reserved_segments: 0 } }),
    },
    communication_provider_acceptances: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { segments: 0 } }),
      create: options.acceptanceWriteFails
        ? jest.fn().mockRejectedValue(new Error('write refused'))
        : jest.fn().mockResolvedValue({}),
    },
    broadcast_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const sender = new SmsSenderService(prisma as never, {} as never);
  const send = jest.fn(async (request: { to: string[] }) => ({
    SMSMessageData: {
      Message: 'sent',
      Recipients: request.to.map((number) => ({
        number,
        status: options.providerStatus ?? 'Success',
        messageId: PROVIDER_REFERENCE,
      })),
    },
  }));
  sender.africastalking =
    options.withSdk === false
      ? null
      : ({ SMS: { send } } as unknown as typeof sender.africastalking);
  return { prisma, sender, send };
}

const context = () =>
  createSmsDispatchContext({
    actorId: ACTOR,
    actorKind: 'route',
    audience: 'send',
  });

describe('FR-014 BP-COMMS-READ-ACK-AC-001: delivered is reported only from provider acceptance', () => {
  beforeEach(() => {
    jest.mocked(isExplicitDevelopmentOrTest).mockReturnValue(false);
  });
  afterEach(() => jest.clearAllMocks());

  it('writes a tenant-scoped acceptance record and logs delivered when the provider accepts', async () => {
    const { prisma, sender } = harness({ providerStatus: 'Success' });

    const results = await sender.sendSms(
      [{ phone: PHONE }],
      'Meeting at 9',
      undefined,
      TENANT,
      context(),
    );

    expect(results[0].success).toBe(true);
    expect(
      prisma.communication_provider_acceptances.create,
    ).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        channel: 'sms',
        provider: 'africastalking',
        provider_reference: PROVIDER_REFERENCE,
        // FR-017: the acceptance records the segments the accepted message used.
        segments: 1,
      },
    });
    expect(prisma.broadcast_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        sent_count: 1,
        delivered_count: 1,
      }),
    });
  });

  it('writes no acceptance record and logs failed when the provider does not accept the recipient', async () => {
    const { prisma, sender } = harness({ providerStatus: 'Failed' });

    const results = await sender.sendSms(
      [{ phone: PHONE }],
      'Meeting at 9',
      undefined,
      TENANT,
      context(),
    );

    expect(results[0].success).toBe(false);
    expect(
      prisma.communication_provider_acceptances.create,
    ).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ sent_count: 0, delivered_count: 0 }),
    });
  });

  it('never logs delivered when the provider accepted but the acceptance record could not be committed', async () => {
    const { prisma, sender } = harness({
      providerStatus: 'Success',
      acceptanceWriteFails: true,
    });

    await sender.sendSms(
      [{ phone: PHONE }],
      'Meeting at 9',
      undefined,
      TENANT,
      context(),
    );

    expect(
      prisma.communication_provider_acceptances.create,
    ).toHaveBeenCalledTimes(1);
    expect(prisma.broadcast_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ sent_count: 1, delivered_count: 0 }),
    });
  });

  it('never logs delivered for a development simulation, which has no provider evidence', async () => {
    jest.mocked(isExplicitDevelopmentOrTest).mockReturnValue(true);
    const { prisma, sender, send } = harness({ withSdk: false });

    const results = await sender.sendSms(
      [{ phone: PHONE }],
      'Meeting at 9',
      undefined,
      TENANT,
      context(),
    );

    expect(results[0].success).toBe(true);
    expect(send).not.toHaveBeenCalled();
    expect(
      prisma.communication_provider_acceptances.create,
    ).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ sent_count: 1, delivered_count: 0 }),
    });
  });
});
