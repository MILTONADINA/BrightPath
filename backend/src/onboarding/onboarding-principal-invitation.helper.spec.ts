import { Prisma } from '@prisma/client';
import { provisionInvitedPrincipal } from './onboarding-principal-invitation.helper';

/**
 * INV-TRUTH-040 (official-record, high). Accepting a principal invitation must
 * not write an invented staff.date_of_birth. The invitation carries no birth
 * date, so the only truthful value is null.
 */
describe('provisionInvitedPrincipal date_of_birth (INV-TRUTH-040)', () => {
  it('stores an unknown date_of_birth as null, never a placeholder date', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'staff-1' });
    const tx = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      staff: { create },
    };

    await provisionInvitedPrincipal(
      tx as unknown as Prisma.TransactionClient,
      {
        id: '11111111-1111-4111-8111-111111111111',
        tenant_id: 'tenant-1',
        display_name: 'Principal',
        phone: null,
      },
      'user-1',
      'school-1',
      new Date('2026-11-08T10:00:00Z'),
    );

    expect(create).toHaveBeenCalledTimes(1);
    const data = create.mock.calls[0][0].data as {
      date_of_birth: Date | null;
    };
    expect(data.date_of_birth).toBeNull();
  });
});
