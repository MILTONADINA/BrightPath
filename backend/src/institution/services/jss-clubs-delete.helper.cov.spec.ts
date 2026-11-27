jest.mock('../../common/locked-parent-delete.helper', () => ({
  deleteParentWithLockedGuard: jest.fn(
    async (
      _prisma: unknown,
      _table: string,
      _id: string,
      _tenant: string,
      _notFound: () => Error,
      work: (tx: {
        student_clubs: { deleteMany: (args: unknown) => Promise<unknown> };
      }) => Promise<unknown>,
    ) =>
      work({
        student_clubs: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      }),
  ),
}));
jest.mock('./jss-clubs-delete-guard', () => ({
  assertClubHasNoMembers: jest.fn(),
}));

import { deleteParentWithLockedGuard } from '../../common/locked-parent-delete.helper';
import { assertClubHasNoMembers } from './jss-clubs-delete-guard';
import { deleteClubLocked } from './jss-clubs-delete.helper';

describe('deleteClubLocked', () => {
  it('checks memberships and deletes on the same locked transaction', async () => {
    const prisma = {};
    await expect(
      deleteClubLocked(prisma as never, 'club-1', 'tenant-1'),
    ).resolves.toEqual({
      count: 1,
    });
    expect(assertClubHasNoMembers).toHaveBeenCalledWith(
      expect.anything(),
      'club-1',
      'tenant-1',
    );
    const work = (deleteParentWithLockedGuard as jest.Mock).mock.calls[0][5];
    expect(work).toEqual(expect.any(Function));
  });
});
