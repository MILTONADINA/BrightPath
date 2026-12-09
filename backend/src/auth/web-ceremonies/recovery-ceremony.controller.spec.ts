import { NotFoundException } from '@nestjs/common';
import {
  IDENTITY_OPAQUE_MESSAGE,
  LINK_COMPLETED_MESSAGE,
} from './ceremony-catalogue';
import { RecoveryCeremonyController } from './recovery-ceremony.controller';

describe('RecoveryCeremonyController', () => {
  const recovery = {
    startRecovery: jest.fn().mockResolvedValue(undefined),
    complete: jest.fn().mockResolvedValue(undefined),
  };
  const ctl = new RecoveryCeremonyController({ recovery } as never);
  const dto = { token: 'tok', new_password: 'pw', intent_id: 'i-1' } as never;

  beforeEach(() => jest.clearAllMocks());

  it('answers recovery start with the same opaque message for any account', async () => {
    await expect(
      ctl.startRecovery({ email: 'x@y.z' } as never),
    ).resolves.toEqual({ message: IDENTITY_OPAQUE_MESSAGE });
    expect(recovery.startRecovery).toHaveBeenCalledWith('x@y.z', undefined);
  });

  it('completes recovery and setup with the ceremony kind and admitted origin', async () => {
    await expect(
      ctl.completeRecovery(dto, {
        headers: { origin: 'https://portal' },
      } as never),
    ).resolves.toEqual({ message: LINK_COMPLETED_MESSAGE });
    expect(recovery.complete).toHaveBeenLastCalledWith(
      'PASSWORD_RECOVERY',
      'tok',
      'pw',
      'i-1',
      'https://portal',
    );
    await ctl.completeSetup(dto, { headers: {} } as never);
    expect(recovery.complete).toHaveBeenLastCalledWith(
      'ACCOUNT_SETUP',
      'tok',
      'pw',
      'i-1',
      '',
    );
  });

  it('routes an invitation token to the invitation setup step, never the ceremony link', async () => {
    const invitationSetup = {
      complete: jest.fn().mockResolvedValue(undefined),
    };
    const withSetup = new RecoveryCeremonyController({
      recovery,
      invitationSetup,
    } as never);
    const token = 'd'.repeat(64);
    await expect(
      withSetup.completeSetup(
        {
          token,
          new_password: 'pw',
          intent_id: 'i-1',
          contact_email: 'invitee@school.example',
        } as never,
        { headers: { origin: 'https://portal' } } as never,
      ),
    ).resolves.toEqual({ message: LINK_COMPLETED_MESSAGE });
    expect(invitationSetup.complete).toHaveBeenCalledWith({
      token,
      contactEmail: 'invitee@school.example',
      newPassword: 'pw',
    });
    expect(recovery.complete).not.toHaveBeenCalled();

    // The typed address is the only thing that can bind the invitation's
    // contact digest: without it the request is the one generic refusal.
    await expect(
      withSetup.completeSetup(
        { token, new_password: 'pw', intent_id: 'i-1' } as never,
        { headers: {} } as never,
      ),
    ).rejects.toMatchObject({ code: 'AUTH.CEREMONY.LINK_INVALID' });
  });

  it('is not routable without a configured runtime', async () => {
    const off = new RecoveryCeremonyController(null);
    await expect(
      off.startRecovery({ email: 'x' } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      off.completeSetup(dto, { headers: {} } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(recovery.complete).not.toHaveBeenCalled();
  });
});
