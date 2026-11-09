import { Prisma } from '@prisma/client';
import { provisionInvitedPrincipal } from './onboarding-principal-invitation.helper';

/**
 * Convergence repro (onboarding), cycle 1 onboarding-principal-invitation.helper.ts:31
 * and cycle 2 (same line). Category official-record, severity high (INV-VERIFY-068).
 *
 * Accepting a principal invitation writes staff.date_of_birth = 1990-01-01, a
 * placeholder, into an official HR record. Clause: NEW-CLAUSE for backend (the
 * nearest, INV-TRUTH-005, is scoped to portal and flutter).
 */

const PLACEHOLDER_DOB = new Date('1990-01-01');

describe('provisionInvitedPrincipal placeholder date_of_birth (repro, official-record)', () => {
  it('does not persist an invented date_of_birth on the staff row', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'staff-1' });
    const tx = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      staff: { create },
    };

    // A fixed implementation may refuse to provision without a real date of
    // birth; in that case no staff row is written and the assertion still holds.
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
    ).catch(() => undefined);

    const writtenDobs = create.mock.calls.map(
      (call) => (call[0] as { data: { date_of_birth: Date } }).data.date_of_birth,
    );
    expect(writtenDobs).not.toContainEqual(PLACEHOLDER_DOB);
  });
});
