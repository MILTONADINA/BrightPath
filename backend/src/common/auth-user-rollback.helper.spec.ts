import {
  AuthUserRollbackError,
  rollbackProvisionedAuthUser,
} from './auth-user-rollback.helper';

describe('rollbackProvisionedAuthUser', () => {
  it('accepts only a confirmed Auth Admin delete', async () => {
    const deleteUser = jest.fn().mockResolvedValue({
      data: { user: null },
      error: null,
    });
    const client = { auth: { admin: { deleteUser } } } as never;

    await expect(
      rollbackProvisionedAuthUser(client, 'new-user'),
    ).resolves.toBeUndefined();
    expect(deleteUser).toHaveBeenCalledWith('new-user');
  });

  it('rejects a resolved Supabase error instead of pretending rollback succeeded', async () => {
    const client = {
      auth: {
        admin: {
          deleteUser: jest.fn().mockResolvedValue({
            data: { user: null },
            error: { message: 'delete denied' },
          }),
        },
      },
    } as never;

    await expect(
      rollbackProvisionedAuthUser(client, 'new-user'),
    ).rejects.toBeInstanceOf(AuthUserRollbackError);
  });

  it.each([
    ['missing response', undefined],
    ['malformed response', { data: { user: null } }],
    ['transport rejection', new Error('network down')],
  ])(
    'rejects %s because cleanup was not confirmed',
    async (_label, outcome) => {
      const deleteUser =
        outcome instanceof Error
          ? jest.fn().mockRejectedValue(outcome)
          : jest.fn().mockResolvedValue(outcome);
      const client = { auth: { admin: { deleteUser } } } as never;

      await expect(
        rollbackProvisionedAuthUser(client, 'new-user'),
      ).rejects.toBeInstanceOf(AuthUserRollbackError);
    },
  );
});
