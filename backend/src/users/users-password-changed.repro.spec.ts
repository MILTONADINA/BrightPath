import { UsersController } from './users.controller';

/**
 * Reproduction (candidate c1r2/c1r3, POST /users/me/password-changed): the
 * handler replaces the Auth password for any live session. It never checks
 * must_change_password, current-password proof, or recent re-auth. The only
 * documented purpose of this route is to acknowledge a FORCED rotation.
 *
 * The contract "refuse when the forced-change flag is false" is taken from the
 * controller's own comment; no spec clause in the repo states it.
 */
describe('POST /users/me/password-changed write gate (c1r2/c1r3)', () => {
  it('does not replace the password when no forced change is pending', async () => {
    const usersService = {
      getMustChangePassword: jest.fn().mockResolvedValue(false),
      updateForcedPassword: jest.fn().mockResolvedValue(undefined),
      clearMustChangePassword: jest.fn().mockResolvedValue(undefined),
    };
    const securityService = {
      terminateOtherSessions: jest.fn().mockResolvedValue(undefined),
    };
    const controller = new UsersController(
      usersService as never,
      securityService as never,
    );

    await controller
      .markPasswordChanged(
        { sub: 'user-1', tenant_id: 'tenant-1', sessionId: 'sess-1' },
        { newPassword: 'Sup3r-Secure-Passphrase!' } as never,
      )
      .catch(() => undefined);

    expect(usersService.updateForcedPassword).not.toHaveBeenCalled();
  });
});
