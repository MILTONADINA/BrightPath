import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { CommunicationPolicyService } from './communication-policy.service';
import { CommunicationSettingsService } from './communication-settings.service';

const settingsWith = (over: Record<string, boolean>) => ({
  getSettings: jest.fn().mockResolvedValue({
    parents_can_message_teachers: true,
    parents_can_message_principal: true,
    teachers_can_message_parents: true,
    require_mass_message_approval: false,
    allow_cross_department: true,
    principal_can_broadcast: true,
    hod_can_broadcast_department: true,
    ...over,
  }),
});

async function build(over: Record<string, boolean>) {
  const settings = settingsWith(over);
  const module = await Test.createTestingModule({
    providers: [
      CommunicationPolicyService,
      { provide: CommunicationSettingsService, useValue: settings },
    ],
  }).compile();
  return {
    service: module.get(CommunicationPolicyService),
    settings,
  };
}

describe('CommunicationPolicyService', () => {
  describe('assertCanBroadcast', () => {
    it('passes for an admin when nothing is restricted', async () => {
      const { service } = await build({});
      await expect(
        service.assertCanBroadcast('t1', ['admin'], 'all'),
      ).resolves.toBeUndefined();
    });

    it('throws Forbidden when the policy denies (principal broadcast off)', async () => {
      const { service } = await build({ principal_can_broadcast: false });
      await expect(
        service.assertCanBroadcast('t1', ['principal'], 'all_teachers'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws Forbidden for a non-approver mass send when approval required', async () => {
      const { service } = await build({ require_mass_message_approval: true });
      await expect(
        service.assertCanBroadcast('t1', ['teacher'], 'all_parents'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('assertParentCanMessage', () => {
    it('passes when a parent channel is enabled', async () => {
      const { service } = await build({});
      await expect(
        service.assertParentCanMessage('t1'),
      ).resolves.toBeUndefined();
    });

    it('throws Forbidden when both parent channels are disabled', async () => {
      const { service } = await build({
        parents_can_message_teachers: false,
        parents_can_message_principal: false,
      });
      await expect(service.assertParentCanMessage('t1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });
});
