import { ForbiddenException } from '@nestjs/common';
import {
  DenyAllVoiceCapabilityGrants,
  requireVoiceCapability,
} from './voice-capability-grants';
import { VOICE_CAPABILITY_NOT_GRANTED } from './voice-contact.constants';

const request = {
  tenantId: 'tenant-a',
  organizationId: 'org-1',
  actorId: 'actor-1',
  capability: 'communication.voice.call' as const,
};

describe('voice capability grants', () => {
  it('denies every request from the default source', async () => {
    const source = new DenyAllVoiceCapabilityGrants();
    await expect(source.isGranted()).resolves.toBe(false);
    await expect(
      requireVoiceCapability(source, request),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses when the source throws and allows an exact true', async () => {
    await expect(
      requireVoiceCapability(
        {
          isGranted: async () => {
            throw new Error('down');
          },
        },
        request,
      ),
    ).rejects.toMatchObject({
      response: { code: VOICE_CAPABILITY_NOT_GRANTED },
    });
    await expect(
      requireVoiceCapability({ isGranted: async () => true }, request),
    ).resolves.toBeUndefined();
    await expect(
      requireVoiceCapability(
        { isGranted: async () => 'yes' as never },
        request,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
