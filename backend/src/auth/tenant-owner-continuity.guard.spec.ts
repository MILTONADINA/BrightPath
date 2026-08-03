import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertOwnerRemainsAfterRoleRemoval,
  assertOwnerRemainsAfterUserRemoval,
  isCanonicalOwnerRole,
} from './tenant-owner-continuity.guard';

describe('tenant owner continuity guard', () => {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn(),
  } as unknown as Pick<Prisma.TransactionClient, '$executeRaw' | '$queryRaw'>;

  beforeEach(() => jest.clearAllMocks());

  it('recognizes canonical and legacy owner grants', () => {
    expect(isCanonicalOwnerRole('owner')).toBe(true);
    expect(isCanonicalOwnerRole(' SCHOOL_OWNER ')).toBe(true);
    expect(isCanonicalOwnerRole('admin')).toBe(false);
  });

  it('locks before rejecting whole-user removal of the final owner', async () => {
    (tx.$queryRaw as jest.Mock).mockResolvedValue([
      { target_is_owner: true, owner_would_remain: false },
    ]);

    await expect(
      assertOwnerRemainsAfterUserRemoval(tx, 'tenant-1', 'owner-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      (tx.$executeRaw as jest.Mock).mock.invocationCallOrder[0],
    ).toBeLessThan((tx.$queryRaw as jest.Mock).mock.invocationCallOrder[0]);
  });

  it('permits one context removal when another owner grant remains', async () => {
    (tx.$queryRaw as jest.Mock).mockResolvedValue([
      { target_is_owner: true, owner_would_remain: true },
    ]);

    await expect(
      assertOwnerRemainsAfterRoleRemoval(tx, 'tenant-1', 'role-1'),
    ).resolves.toBeUndefined();
  });

  it('fails closed when the owner-state query returns no row', async () => {
    (tx.$queryRaw as jest.Mock).mockResolvedValue([]);

    await expect(
      assertOwnerRemainsAfterUserRemoval(tx, 'tenant-1', 'user-1'),
    ).rejects.toThrow('Unable to verify tenant owner continuity');
  });
});
