import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { updateForcedPassword } from './users-password-change.helper';

describe('updateForcedPassword', () => {
  const updateUserById = jest.fn();
  const supabase = {
    auth: { admin: { updateUserById } },
  } as unknown as SupabaseClient;

  beforeEach(() => jest.clearAllMocks());

  it('rejects a missing or weak password before touching Auth', async () => {
    await expect(
      updateForcedPassword(supabase, 'u1', undefined as unknown as string),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      updateForcedPassword(supabase, 'u1', 'short'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('updates the exact authenticated user with the replacement password', async () => {
    updateUserById.mockResolvedValue({ data: { user: {} }, error: null });

    await updateForcedPassword(supabase, 'u1', 'StrongP@ss1!');

    expect(updateUserById).toHaveBeenCalledWith('u1', {
      password: 'StrongP@ss1!',
    });
  });

  it('surfaces a client-rejected password as a safe 400', async () => {
    updateUserById.mockResolvedValue({
      data: { user: null },
      error: { status: 422, code: 'same_password', message: 'provider detail' },
    });

    await expect(
      updateForcedPassword(supabase, 'u1', 'StrongP@ss1!'),
    ).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ code: 'PASSWORD_UPDATE_REJECTED' }),
    });
  });

  it.each([
    [{ status: 500, message: 'provider failure' }],
    [{ message: 'unknown provider failure' }],
  ])('fails closed when Auth returns an operational error', async (error) => {
    updateUserById.mockResolvedValue({ data: { user: null }, error });

    await expect(
      updateForcedPassword(supabase, 'u1', 'StrongP@ss1!'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('fails closed when the Auth client throws', async () => {
    updateUserById.mockRejectedValue(new Error('network down'));

    await expect(
      updateForcedPassword(supabase, 'u1', 'StrongP@ss1!'),
    ).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({
        code: 'PASSWORD_UPDATE_UNAVAILABLE',
      }),
    });
  });
});
