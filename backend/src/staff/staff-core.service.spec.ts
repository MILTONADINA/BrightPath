import {
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StaffCoreService } from './staff-core.service';

describe('StaffCoreService.create — catch re-throws HttpException (no 500 mask)', () => {
  const $transaction = jest.fn();
  const prisma = {
    $transaction,
    profiles: { findUnique: jest.fn() },
  } as never;
  const inviteUserByEmail = jest.fn();
  const deleteUser = jest.fn();
  const supabase = {
    auth: { admin: { inviteUserByEmail, deleteUser } },
  } as never;
  const svc = new StaffCoreService(
    prisma,
    supabase,
    {} as never,
    {} as never,
  );
  const dto = { email: 'a@b.c', fullName: 'A B' } as never;

  beforeEach(() => {
    jest.clearAllMocks();
    inviteUserByEmail.mockResolvedValue({
      data: { user: { id: 'u1' } },
      error: null,
    });
    deleteUser.mockResolvedValue(undefined);
  });

  it('re-throws a thrown NotFoundException as-is (not a masked 500) and cleans up the orphan auth user', async () => {
    $transaction.mockRejectedValue(
      new NotFoundException('Tenant has no organization defined.'),
    );
    await expect(svc.create(dto, 'creator-1', 'tenant-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(deleteUser).toHaveBeenCalledWith('u1');
  });

  it('still wraps a non-HTTP error as InternalServerError', async () => {
    $transaction.mockRejectedValue(new Error('db exploded'));
    await expect(svc.create(dto, 'creator-1', 'tenant-1')).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });
});
