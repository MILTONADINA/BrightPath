import { SmsSenderService } from './sms-sender.service';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.AFRICASTALKING_SENDER_ID = 'School';

/**
 * features/feature-09 FR-022 (BP-COMMS-PROVIDER-CHANNEL-001, chapter 10
 * preamble): installing a provider SDK or naming a provider must not enable the
 * SMS channel or make it an ungoverned fallback. Driven through the real
 * SmsSenderService with a stub provider client that records every call.
 * NOT_PROVEN for the row: FR-022 also covers in-app, push, email, WhatsApp and
 * voice, and their own provider, legal, privacy, accessibility, cost and outcome
 * semantics, none of which this SMS-only file exercises.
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
    // FR-023: a tenant's direct send locks its covering budget row inside a
    // transaction; this approved budget never decides the cases below.
    $transaction: jest.fn((run: (tx: unknown) => unknown): unknown =>
      run(prisma),
    ),
    $queryRaw: jest.fn(async () => [
      {
        version: 1,
        max_bytes_per_message: 1120,
        max_segments_per_message: 10,
        period_segment_allowance: 1000,
        period_start: new Date('2000-01-01T00:00:00.000Z'),
        period_end: new Date('2100-01-01T00:00:00.000Z'),
      },
    ]),
    sms_logs: { create: jest.fn() },
  };
  const entitlements = {};
  // Later-feature collaborators, all admitting so only the case under test decides:
  // feature 83 dependent-processing gate, feature 73 provider-decision gate,
  // feature 75 exact-channel admission.
  const sender = new SmsSenderService(
    prisma as never,
    entitlements as never,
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

// FR-022 names six channels; this file proves the SMS one only, so the title must
// not credit the row (row-proof rule: a partially proven row is all or nothing).
describe('NOT_PROVEN: BP-COMMS-PROVIDER-CHANNEL-001 FR-022 in-app, push, email, WhatsApp and voice not proven here (SMS only): installed SDK does not enable an ungoverned SMS channel', () => {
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
