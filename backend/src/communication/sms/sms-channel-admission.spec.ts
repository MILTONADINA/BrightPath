import { SmsSenderService } from './sms-sender.service';

/**
 * features/feature-09 FR-022 (BP-COMMS-PROVIDER-CHANNEL-001, chapter 10
 * preamble): installing a provider SDK or naming a provider must not enable the
 * SMS channel or make it an ungoverned fallback. Driven through the real
 * SmsSenderService with a stub provider client that records every call.
 */

jest.mock('../../common/runtime-environment', () => ({
  ...jest.requireActual<Record<string, unknown>>(
    '../../common/runtime-environment',
  ),
  isExplicitDevelopmentOrTest: jest.fn(() => false),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const PHONE = '+255700000001';

function harness(withSdk: boolean) {
  const prisma = {
    $queryRaw: jest.fn(),
    sms_logs: { create: jest.fn() },
  };
  const entitlements = {};
  const sender = new SmsSenderService(prisma as never, entitlements as never);
  const send = jest.fn().mockResolvedValue({
    SMSMessageData: {
      Message: 'sent',
      Recipients: [{ number: PHONE, status: 'Success', messageId: 'p-1' }],
    },
  });
  sender.africastalking = withSdk
    ? ({ SMS: { send } } as unknown as typeof sender.africastalking)
    : null;
  return { prisma, sender, send };
}

describe('FR-022 BP-COMMS-PROVIDER-CHANNEL-001: installed SDK does not enable an ungoverned channel', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses a send with no tenant and no context when the SDK is installed, before any provider call', async () => {
    const { prisma, sender, send } = harness(true);

    const results = await sender.sendSms([{ phone: PHONE }], 'Meeting at 9');

    expect(results).toEqual([
      { success: false, error: 'SMS_GOVERNANCE_CONTEXT_REQUIRED' },
    ]);
    expect(send).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses a tenant-scoped send with no context when the SDK is installed', async () => {
    const { sender, send } = harness(true);

    const results = await sender.sendSms(
      [{ phone: PHONE }],
      'Meeting at 9',
      undefined,
      TENANT,
    );

    expect(results[0]).toEqual({
      success: false,
      error: 'SMS_GOVERNANCE_CONTEXT_REQUIRED',
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses a context-bearing send that names no tenant, so no reservation-free send leaves', async () => {
    const { sender, send } = harness(true);

    const context = {
      reservationKey: 'res-1',
      actorId: '44444444-4444-4444-8444-444444444444',
      actorKind: 'route',
      audience: 'send',
      channel: 'sms',
      permissionVerified: true,
    } as never;

    const results = await sender.sendSms(
      [{ phone: PHONE }],
      'Meeting at 9',
      undefined,
      undefined,
      context,
    );

    expect(results[0].success).toBe(false);
    expect(results[0].error).toBe('SMS_GOVERNANCE_CONTEXT_REQUIRED');
    expect(send).not.toHaveBeenCalled();
  });

  it('with no SDK installed in production the channel stays unavailable and never falls back', async () => {
    const { sender, send } = harness(false);

    const results = await sender.sendSms([{ phone: PHONE }], 'Meeting at 9');

    expect(results).toEqual([{ success: false, error: 'SMS_NOT_CONFIGURED' }]);
    expect(send).not.toHaveBeenCalled();
  });
});
