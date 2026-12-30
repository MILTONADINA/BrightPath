import { ServiceUnavailableException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  DisabledWhatsAppDispatchAdapter,
  WHATSAPP_DISPATCH_DISABLED,
} from '../whatsapp/whatsapp-dispatch.adapter';
import type { VoiceCapabilityGrantSource } from '../voice/voice-capability-grants';
import type {
  VoiceChannelProfile,
  VoiceChannelProfileSource,
} from '../voice/voice-channel-profile';
import {
  VOICE_CALL_CAPABILITY,
  VOICE_CHANNEL_DISABLED,
  VOICE_RELATIONSHIP_NOT_CURRENT,
} from '../voice/voice-contact.constants';
import { VoiceContactService } from '../voice/voice-contact.service';

/**
 * features/feature-09 FR-019 (BP-COMMS-VERIFICATION-001) with FR-020 / FR-021: changed
 * custody. A WhatsApp or voice effect may use only the account the current approved
 * profile names, decided at the moment of the effect: an unapproved, staff or swapped
 * account is refused, a profile revoked between two requests stops the second, and a
 * relationship revoked between two requests reveals no number. Mutation proof: cache the
 * profile or the relationship across requests and the cases fail. Written, not run.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LEARNER = '44444444-4444-4444-8444-444444444444';
const GUARDIAN = '55555555-5555-4555-8555-555555555555';
const PHONE = '+254700123456';

describe('FR-019 changed custody: WhatsApp', () => {
  const base = {
    tenantId: TENANT,
    communicationId: '22222222-2222-4222-8222-222222222299',
    recipientCount: 3,
  };

  it.each([
    ['no account', null],
    ['an ordinary staff number', '+254711000111'],
    ['an unofficial group id', 'group:120363000000000000@g.us'],
    ['an account claimed as official', 'official-account-01'],
  ])(
    'refuses a dispatch from %s and returns no provider id',
    async (_label, accountId) => {
      const adapter = new DisabledWhatsAppDispatchAdapter();
      const attempt = adapter.dispatch({ ...base, accountId });
      await expect(attempt).rejects.toBeInstanceOf(ServiceUnavailableException);
      await expect(attempt).rejects.toMatchObject({
        response: { code: WHATSAPP_DISPATCH_DISABLED },
      });
    },
  );

  it('the refusal names no account and no recipient number', async () => {
    const adapter = new DisabledWhatsAppDispatchAdapter();
    const err = await adapter
      .dispatch({ ...base, accountId: '+254711000111' })
      .catch((e: ServiceUnavailableException) => e);
    expect(
      JSON.stringify((err as ServiceUnavailableException).getResponse()),
    ).not.toMatch(/\+?\d{9,}/);
  });
});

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
const approved = (id: string): VoiceChannelProfile => ({
  providerProfileId: id,
  callPurposes: ['emergency_contact'],
  recordingAdmitted: false,
});

function voice(
  profiles: Array<VoiceChannelProfile | null | Error>,
  relationship: boolean[],
) {
  const queue = [...profiles];
  const source: VoiceChannelProfileSource = {
    current: () => {
      const next = queue.length > 1 ? queue.shift() : queue[0];
      return next instanceof Error
        ? Promise.reject(next)
        : Promise.resolve(next ?? null);
    },
  };
  const rel = [...relationship];
  const prisma = {
    students: { findFirst: jest.fn().mockResolvedValue({ id: LEARNER }) },
    comm_recipient_relationships: {
      findFirst: jest.fn(async () =>
        (rel.length > 1 ? rel.shift() : rel[0]) ? { id: 'rel-1' } : null,
      ),
    },
    guardians: {
      findFirst: jest.fn().mockResolvedValue({ phone_primary: PHONE }),
    },
  };
  const grants: VoiceCapabilityGrantSource = {
    isGranted: ({ capability }: { capability: string }) =>
      Promise.resolve(capability === VOICE_CALL_CAPABILITY),
  } as VoiceCapabilityGrantSource;
  const adapter = {
    placeCall: jest.fn().mockResolvedValue({ providerCallId: 'call-1' }),
    startRecording: jest
      .fn()
      .mockResolvedValue({ providerRecordingId: 'rec-1' }),
  };
  const service = new VoiceContactService(
    prisma as unknown as PrismaService,
    source,
    grants,
    adapter,
  );
  return { service, adapter, prisma };
}

async function codeOf(p: Promise<unknown>): Promise<unknown> {
  const thrown = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(thrown).not.toBeNull();
  return (thrown as { getResponse(): { code: string } }).getResponse();
}

describe('FR-019 changed custody: voice', () => {
  it('a profile revoked between two requests refuses the second before any read', async () => {
    const { service, adapter, prisma } = voice(
      [approved('voice-profile-a'), null],
      [true],
    );
    await service.requestCall(actor, intent);
    expect(await codeOf(service.requestCall(actor, intent))).toMatchObject({
      code: VOICE_CHANNEL_DISABLED,
    });
    expect(adapter.placeCall).toHaveBeenCalledTimes(1);
    expect(prisma.guardians.findFirst).toHaveBeenCalledTimes(1);
  });

  it('a swapped account is the one handed to the adapter: the profile is read at each effect', async () => {
    const { service, adapter } = voice(
      [approved('voice-profile-a'), approved('voice-profile-b')],
      [true],
    );
    await service.requestCall(actor, intent);
    await service.requestCall(actor, intent);
    expect(
      adapter.placeCall.mock.calls.map(([r]) => r.providerProfileId),
    ).toEqual(['voice-profile-a', 'voice-profile-b']);
  });

  it.each([
    ['a blank provider profile id', approved('   ')],
    ['a profile source failure', new Error('profile store down')],
  ])('refuses %s as unapproved custody', async (_label, profile) => {
    const { service, adapter } = voice([profile], [true]);
    expect(await codeOf(service.requestCall(actor, intent))).toMatchObject({
      code: VOICE_CHANNEL_DISABLED,
    });
    expect(adapter.placeCall).not.toHaveBeenCalled();
  });

  it('a relationship revoked between two requests reveals no number on the second', async () => {
    const { service, adapter } = voice(
      [approved('voice-profile-a')],
      [true, false],
    );
    await service.requestCall(actor, intent);
    const body = await codeOf(service.requestCall(actor, intent));
    expect(body).toMatchObject({ code: VOICE_RELATIONSHIP_NOT_CURRENT });
    expect(JSON.stringify(body)).not.toContain(PHONE);
    expect(adapter.placeCall).toHaveBeenCalledTimes(1);
  });
});
