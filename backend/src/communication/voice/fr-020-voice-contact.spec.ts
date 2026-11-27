import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { DisabledVoiceCallAdapter } from './voice-call.adapter';
import type { VoiceCapabilityGrantSource } from './voice-capability-grants';
import type { VoiceChannelProfile } from './voice-channel-profile';
import {
  VOICE_CALL_CAPABILITY,
  VOICE_CAPABILITY_NOT_GRANTED,
  VOICE_CHANNEL_DISABLED,
  VOICE_PURPOSE_NOT_PERMITTED,
  VOICE_RECORD_CAPABILITY,
  VOICE_RECORDING_DISABLED,
  VOICE_RELATIONSHIP_NOT_CURRENT,
} from './voice-contact.constants';
import { VoiceContactModule } from './voice-contact.module';
import { VoiceContactService } from './voice-contact.service';

/**
 * features/feature-09 FR-020 (BP-COMMS-VOICE-CONTACT-001 /
 * BP-COMMS-VOICE-CONTACT-AC-001) and FR-022. Written, not run, per the
 * 2026-11-10 owner order.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const LEARNER = '44444444-4444-4444-8444-444444444444';
const GUARDIAN = '55555555-5555-4555-8555-555555555555';
const PHONE = '+254700123456';

const actor = {
  tenantId: TENANT,
  actorId: '66666666-6666-4666-8666-666666666666',
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
};

const intent = {
  intentId: '77777777-7777-4777-8777-777777777777',
  organizationId: SCHOOL,
  learnerRef: LEARNER,
  guardianRef: GUARDIAN,
  purpose: 'emergency_contact',
};

const callOnlyProfile: VoiceChannelProfile = {
  providerProfileId: 'voice-sandbox-profile-01',
  callPurposes: ['emergency_contact'],
  recordingAdmitted: false,
};

function prismaMock(opts: { relationship?: boolean; learner?: boolean } = {}) {
  return {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.learner === false ? null : { id: LEARNER }),
    },
    comm_recipient_relationships: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.relationship ? { id: 'rel-1' } : null),
    },
    guardians: {
      findFirst: jest.fn().mockResolvedValue({ phone_primary: PHONE }),
    },
  };
}

function grantsFor(...granted: string[]): VoiceCapabilityGrantSource & {
  isGranted: jest.Mock;
} {
  return {
    isGranted: jest.fn(({ capability }: { capability: string }) =>
      Promise.resolve(granted.includes(capability)),
    ),
  };
}

function adapterMock() {
  return {
    placeCall: jest.fn().mockResolvedValue({ providerCallId: 'call-1' }),
    startRecording: jest
      .fn()
      .mockResolvedValue({ providerRecordingId: 'rec-1' }),
  };
}

function build(args: {
  profile: VoiceChannelProfile | null;
  grants: VoiceCapabilityGrantSource;
  prisma: ReturnType<typeof prismaMock>;
  adapter?: ReturnType<typeof adapterMock>;
}) {
  const adapter = args.adapter ?? adapterMock();
  const service = new VoiceContactService(
    args.prisma as unknown as PrismaService,
    { current: () => Promise.resolve(args.profile) },
    args.grants,
    adapter,
  );
  return { service, adapter };
}

async function codeOf(p: Promise<unknown>): Promise<unknown> {
  const thrown = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(thrown).not.toBeNull();
  return (thrown as { getResponse(): { code: string } }).getResponse();
}

describe('FR-020 BP-COMMS-VOICE-CONTACT-AC-001 voice contact boundary', () => {
  it('refuses every call and recording with the shipped bindings, before any read', async () => {
    const prisma = prismaMock({ relationship: true });
    // FR-022: credentials present in the environment do not enable the channel.
    process.env.VOICE_PROVIDER_API_KEY = 'sandbox-not-a-real-key';
    try {
      const moduleRef = await Test.createTestingModule({
        imports: [VoiceContactModule],
      })
        .overrideProvider(PrismaService)
        .useValue(prisma)
        .compile();
      const service = moduleRef.get(VoiceContactService);
      expect(await codeOf(service.requestCall(actor, intent))).toMatchObject({
        code: VOICE_CHANNEL_DISABLED,
      });
      expect(
        await codeOf(
          service.requestRecording(actor, { ...intent, providerCallId: 'c' }),
        ),
      ).toMatchObject({ code: VOICE_CHANNEL_DISABLED });
    } finally {
      delete process.env.VOICE_PROVIDER_API_KEY;
    }
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a call when no capability grant source grants communication.voice.call', async () => {
    const prisma = prismaMock({ relationship: true });
    const { service, adapter } = build({
      profile: callOnlyProfile,
      grants: grantsFor(),
      prisma,
    });
    expect(await codeOf(service.requestCall(actor, intent))).toMatchObject({
      code: VOICE_CAPABILITY_NOT_GRANTED,
    });
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    expect(adapter.placeCall).not.toHaveBeenCalled();
  });

  it('a revoked guardian relationship reveals no phone number for click-to-call', async () => {
    const prisma = prismaMock({ relationship: false });
    const { service, adapter } = build({
      profile: callOnlyProfile,
      grants: grantsFor(VOICE_CALL_CAPABILITY),
      prisma,
    });
    const body = await codeOf(service.requestCall(actor, intent));
    expect(body).toMatchObject({ code: VOICE_RELATIONSHIP_NOT_CURRENT });
    expect(JSON.stringify(body)).not.toContain(PHONE);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    expect(adapter.placeCall).not.toHaveBeenCalled();
    const where = prisma.comm_recipient_relationships.findFirst.mock.calls[0][0]
      .where as Record<string, unknown>;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      learner_ref: LEARNER,
      person_ref: GUARDIAN,
      purpose: 'emergency_contact',
      state: { in: ['established', 'narrowed'] },
    });
    expect(prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
  });

  it('a learner outside the named school and a school outside the actor scope answer the same refusal', async () => {
    const outside = prismaMock({ relationship: true, learner: false });
    const a = build({
      profile: callOnlyProfile,
      grants: grantsFor(VOICE_CALL_CAPABILITY),
      prisma: outside,
    });
    expect(await codeOf(a.service.requestCall(actor, intent))).toMatchObject({
      code: VOICE_RELATIONSHIP_NOT_CURRENT,
    });
    const scoped = prismaMock({ relationship: true });
    const b = build({
      profile: callOnlyProfile,
      grants: grantsFor(VOICE_CALL_CAPABILITY),
      prisma: scoped,
    });
    expect(
      await codeOf(
        b.service.requestCall(actor, {
          ...intent,
          organizationId: OTHER_SCHOOL,
        }),
      ),
    ).toMatchObject({ code: VOICE_RELATIONSHIP_NOT_CURRENT });
    expect(scoped.students.findFirst).not.toHaveBeenCalled();
  });

  it('a current relationship hands the number to the adapter only, never to the caller', async () => {
    const prisma = prismaMock({ relationship: true });
    const { service, adapter } = build({
      profile: callOnlyProfile,
      grants: grantsFor(VOICE_CALL_CAPABILITY),
      prisma,
    });
    const result = await service.requestCall(actor, intent);
    expect(result).toEqual({ providerCallId: 'call-1' });
    expect(JSON.stringify(result)).not.toContain(PHONE);
    expect(adapter.placeCall).toHaveBeenCalledWith(
      expect.objectContaining({
        dialTarget: PHONE,
        purpose: 'emergency_contact',
      }),
    );
  });

  it('enabling calling does not enable recording', async () => {
    const prisma = prismaMock({ relationship: true });
    const grants = grantsFor(VOICE_CALL_CAPABILITY);
    const { service, adapter } = build({
      profile: callOnlyProfile,
      grants,
      prisma,
    });
    expect(
      await codeOf(
        service.requestRecording(actor, {
          ...intent,
          providerCallId: 'call-1',
        }),
      ),
    ).toMatchObject({ code: VOICE_RECORDING_DISABLED });
    expect(adapter.startRecording).not.toHaveBeenCalled();
    expect(grants.isGranted).not.toHaveBeenCalled();
  });

  it('a recording-admitted profile still needs communication.voice.record, not the call grant', async () => {
    const prisma = prismaMock({ relationship: true });
    const grants = grantsFor(VOICE_CALL_CAPABILITY);
    const { service, adapter } = build({
      profile: { ...callOnlyProfile, recordingAdmitted: true },
      grants,
      prisma,
    });
    expect(
      await codeOf(
        service.requestRecording(actor, {
          ...intent,
          providerCallId: 'call-1',
        }),
      ),
    ).toMatchObject({ code: VOICE_CAPABILITY_NOT_GRANTED });
    expect(grants.isGranted).toHaveBeenCalledWith(
      expect.objectContaining({ capability: VOICE_RECORD_CAPABILITY }),
    );
    expect(adapter.startRecording).not.toHaveBeenCalled();
  });

  it.each([
    ['a purpose outside the relationship catalogue', 'fee_collection_calls'],
    [
      'a catalogue purpose the profile does not admit for calling',
      'payer_notices',
    ],
  ])('enabling calling does not permit %s', async (_label, purpose) => {
    const prisma = prismaMock({ relationship: true });
    const grants = grantsFor(VOICE_CALL_CAPABILITY);
    const { service, adapter } = build({
      profile: callOnlyProfile,
      grants,
      prisma,
    });
    expect(
      await codeOf(service.requestCall(actor, { ...intent, purpose })),
    ).toMatchObject({ code: VOICE_PURPOSE_NOT_PERMITTED });
    expect(grants.isGranted).not.toHaveBeenCalled();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(adapter.placeCall).not.toHaveBeenCalled();
  });

  it('fails closed when the profile or grant source throws', async () => {
    const prisma = prismaMock({ relationship: true });
    const throwingProfile = new VoiceContactService(
      prisma as unknown as PrismaService,
      { current: () => Promise.reject(new Error('profile store down')) },
      grantsFor(VOICE_CALL_CAPABILITY),
      adapterMock(),
    );
    expect(
      await codeOf(throwingProfile.requestCall(actor, intent)),
    ).toMatchObject({ code: VOICE_CHANNEL_DISABLED });
    const throwingGrants = build({
      profile: callOnlyProfile,
      grants: {
        isGranted: () => Promise.reject(new Error('grant store down')),
      },
      prisma,
    });
    expect(
      await codeOf(throwingGrants.service.requestCall(actor, intent)),
    ).toMatchObject({ code: VOICE_CAPABILITY_NOT_GRANTED });
  });

  it('a profile without an approved provider id is not an admission', async () => {
    const prisma = prismaMock({ relationship: true });
    const { service } = build({
      profile: { ...callOnlyProfile, providerProfileId: '  ' },
      grants: grantsFor(VOICE_CALL_CAPABILITY, VOICE_RECORD_CAPABILITY),
      prisma,
    });
    expect(await codeOf(service.requestCall(actor, intent))).toMatchObject({
      code: VOICE_CHANNEL_DISABLED,
    });
  });

  it('the disabled adapter refuses both operations with coded errors', async () => {
    const adapter = new DisabledVoiceCallAdapter();
    expect(
      await codeOf(
        adapter.placeCall({
          tenantId: TENANT,
          organizationId: SCHOOL,
          actorId: actor.actorId,
          intentId: intent.intentId,
          providerProfileId: 'p',
          purpose: 'emergency_contact',
          dialTarget: PHONE,
        }),
      ),
    ).toMatchObject({ code: VOICE_CHANNEL_DISABLED });
    expect(
      await codeOf(
        adapter.startRecording({
          tenantId: TENANT,
          organizationId: SCHOOL,
          actorId: actor.actorId,
          intentId: intent.intentId,
          providerProfileId: 'p',
          providerCallId: 'call-1',
        }),
      ),
    ).toMatchObject({ code: VOICE_RECORDING_DISABLED });
  });
});
