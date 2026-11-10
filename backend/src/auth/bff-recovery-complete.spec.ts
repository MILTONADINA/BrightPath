import { BadRequestException } from '@nestjs/common';
import { BffRecoveryLifecycle } from './bff-recovery.helper';

/**
 * Item 2: a password refused by the BrightPath policy must not spend the
 * single-use recovery token. Item 3: revoke-first ends every session even when
 * the reset itself is refused.
 */

const USER = '20000000-0000-4000-8000-0000000000a1';
const TENANT = '30000000-0000-4000-8000-0000000000a1';
const GOOD_PASSWORD = 'Correct-Horse-42!';

function fixture(options: { updatePassword?: jest.Mock } = {}) {
  const verifyRecovery = jest.fn(async () => ({
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
  }));
  const updatePassword =
    options.updatePassword ?? jest.fn(async () => undefined);
  const revokeAll = jest.fn(async () => undefined);
  const provider = {
    requestRecovery: jest.fn(async () => undefined),
    verifyRecovery,
    updatePassword,
    signOutGlobal: jest.fn(async () => undefined),
  };
  const strategy = {
    validateProviderAccessToken: jest.fn(async () => ({
      userId: USER,
      tenant_id: TENANT,
    })),
  };
  const lifecycle = new BffRecoveryLifecycle(
    { revokeAll } as never,
    provider as never,
    strategy as never,
    { allow: jest.fn(async () => true) },
  );
  return { lifecycle, verifyRecovery, updatePassword, revokeAll };
}

describe('recovery completion (fix round 2, items 2 and 3)', () => {
  it('refuses a password that fails the policy before the token is spent', async () => {
    const { lifecycle, verifyRecovery, revokeAll, updatePassword } = fixture();

    const attempt = lifecycle.complete('token-hash', 'short');

    await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
    expect(verifyRecovery).not.toHaveBeenCalled();
    expect(revokeAll).not.toHaveBeenCalled();
    expect(updatePassword).not.toHaveBeenCalled();
  });

  it('leaves the emailed link usable after a policy refusal', async () => {
    const { lifecycle, verifyRecovery, updatePassword } = fixture();

    await expect(lifecycle.complete('token-hash', 'weak')).rejects.toThrow();
    await expect(
      lifecycle.complete('token-hash', GOOD_PASSWORD),
    ).resolves.toBeUndefined();

    expect(verifyRecovery).toHaveBeenCalledTimes(1);
    expect(updatePassword).toHaveBeenCalledWith('access-1', GOOD_PASSWORD);
  });

  it('ends every session before the reset, and still ends them when the reset is refused', async () => {
    const updatePassword = jest.fn(async () => {
      throw new Error('provider rejected the password');
    });
    const { lifecycle, revokeAll } = fixture({ updatePassword });

    await expect(
      lifecycle.complete('token-hash', GOOD_PASSWORD),
    ).rejects.toThrow('provider rejected the password');

    expect(revokeAll).toHaveBeenCalledWith(USER);
    expect(revokeAll.mock.invocationCallOrder[0]).toBeLessThan(
      updatePassword.mock.invocationCallOrder[0],
    );
  });
});
