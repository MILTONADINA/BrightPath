import { UsersService } from './users.service';

jest.mock('./users-password-change.helper', () => ({
  updateForcedPassword: jest.fn(async () => undefined),
}));
jest.mock('../security/factor-removal-revocation.helper', () => ({
  changePasswordBehindFence: jest.fn(
    async (_prisma: unknown, _userId: string, write: () => Promise<void>) =>
      write(),
  ),
}));

import { updateForcedPassword } from './users-password-change.helper';
import { changePasswordBehindFence } from '../security/factor-removal-revocation.helper';

describe('UsersService password flags', () => {
  const prisma = {
    profiles: {
      findUnique: jest.fn(),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
  };
  const service = new UsersService(
    prisma as never,
    {} as never,
    { tag: 'sb' } as never,
  );

  it('reads must_change_password and treats a missing profile as false', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({
      must_change_password: true,
    });
    await expect(service.getMustChangePassword('user-1')).resolves.toBe(true);
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.getMustChangePassword('user-1')).resolves.toBe(false);
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { must_change_password: true },
    });
  });

  it('updates the forced password and clears the flag for that user', async () => {
    await service.updateForcedPassword('user-1', 'new-secret');
    expect(updateForcedPassword).toHaveBeenCalledWith(
      { tag: 'sb' },
      'user-1',
      'new-secret',
    );
    // F42 FR-016: the provider write runs inside the fenced helper (sessions
    // end before and after it), not before a revocation that can fail.
    expect(changePasswordBehindFence).toHaveBeenCalledWith(
      prisma,
      'user-1',
      expect.any(Function),
      undefined,
    );
    // Feature 05 decision 5: the caller's own session is passed to the fence.
    const kept = { sessionToken: 'jwt-sess-1', bffSessionId: null };
    await service.updateForcedPassword('user-1', 'new-secret', kept);
    expect(changePasswordBehindFence).toHaveBeenLastCalledWith(
      prisma,
      'user-1',
      expect.any(Function),
      kept,
    );

    await service.clearMustChangePassword('user-1');
    expect(prisma.profiles.updateMany).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { must_change_password: false },
    });
  });
});
