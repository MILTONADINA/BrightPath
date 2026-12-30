import { VoiceContactService } from './voice-contact.service';
import {
  VOICE_RECORD_CAPABILITY,
  VOICE_CALL_CAPABILITY,
} from './voice-contact.constants';
import {
  assertSchoolInActorScope,
  resolveVoiceDialTarget,
} from './voice-contact-relationship.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const actor = {
  tenantId: TENANT,
  actorId: 'actor-1',
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const intent = {
  intentId: 'int-1',
  organizationId: SCHOOL,
  learnerRef: 'learner-1',
  guardianRef: 'guardian-1',
  purpose: 'emergency_contact',
  providerCallId: 'call-1',
};
const profile = {
  providerProfileId: 'p1',
  callPurposes: ['emergency_contact'],
  recordingAdmitted: true,
};

function prisma(phone: string | null = '+254700000000') {
  return {
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'learner-1' }) },
    comm_recipient_relationships: {
      findFirst: jest.fn().mockResolvedValue({ id: 'rel' }),
    },
    guardians: {
      findFirst: jest.fn().mockResolvedValue({ phone_primary: phone }),
    },
  };
}

describe('VoiceContactService.requestRecording success path', () => {
  it('starts recording for an admitted profile and never returns the number', async () => {
    const p = prisma();
    const adapter = {
      placeCall: jest.fn(),
      startRecording: jest
        .fn()
        .mockResolvedValue({ providerRecordingId: 'rec-9' }),
    };
    const grants = { isGranted: jest.fn().mockResolvedValue(true) };
    const service = new VoiceContactService(
      p as never,
      { current: async () => profile } as never,
      grants,
      adapter as never,
    );
    await expect(service.requestRecording(actor, intent)).resolves.toEqual({
      providerRecordingId: 'rec-9',
    });
    expect(grants.isGranted).toHaveBeenCalledWith(
      expect.objectContaining({
        capability: VOICE_RECORD_CAPABILITY,
        organizationId: SCHOOL,
        tenantId: TENANT,
      }),
    );
    expect(grants.isGranted).not.toHaveBeenCalledWith(
      expect.objectContaining({ capability: VOICE_CALL_CAPABILITY }),
    );
    expect(p.students.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(adapter.startRecording).toHaveBeenCalledWith({
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: 'actor-1',
      intentId: 'int-1',
      providerProfileId: 'p1',
      providerCallId: 'call-1',
    });
  });

  it('refuses a recording whose school is outside the actor scope before any read', async () => {
    const p = prisma();
    const adapter = { placeCall: jest.fn(), startRecording: jest.fn() };
    const service = new VoiceContactService(
      p as never,
      { current: async () => profile } as never,
      { isGranted: jest.fn().mockResolvedValue(true) },
      adapter as never,
    );
    await expect(
      service.requestRecording(actor, { ...intent, organizationId: OTHER }),
    ).rejects.toBeDefined();
    expect(p.students.findFirst).not.toHaveBeenCalled();
    expect(adapter.startRecording).not.toHaveBeenCalled();
  });
});

describe('voice relationship helper', () => {
  it('rejects a missing scope and a school outside scope; allows tenant-wide', () => {
    expect(() => assertSchoolInActorScope(undefined, SCHOOL)).toThrow();
    expect(() =>
      assertSchoolInActorScope(
        { tenantWide: false, organizationIds: [SCHOOL] },
        OTHER,
      ),
    ).toThrow();
    expect(() =>
      assertSchoolInActorScope(
        { tenantWide: true, organizationIds: [] },
        OTHER,
      ),
    ).not.toThrow();
    expect(() =>
      assertSchoolInActorScope(
        { tenantWide: false, organizationIds: [SCHOOL] },
        SCHOOL,
      ),
    ).not.toThrow();
  });

  it('refuses when the guardian has no usable phone number', async () => {
    const target = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      learnerRef: 'l',
      guardianRef: 'g',
      purpose: 'emergency_contact',
    } as never;
    await expect(
      resolveVoiceDialTarget(prisma('   ') as never, target),
    ).rejects.toBeDefined();
    await expect(
      resolveVoiceDialTarget(prisma(null) as never, target),
    ).rejects.toBeDefined();
    await expect(
      resolveVoiceDialTarget(prisma(' +254711 ') as never, target),
    ).resolves.toBe('+254711');
  });
});
