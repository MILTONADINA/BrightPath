import type { Prisma } from '@prisma/client';
import type { CreateStudentDto } from './dto/create-student.dto';
import { StudentsCreateHelpersService } from './students-create-helpers.service';

/**
 * Convergence repro, module students (cycle 1). A guardian row that is already
 * bound to a parent login (guardians.user_id) belongs to one family. A child
 * registered with a different guardian name must not be linked to it just
 * because the phone number matches; that link gives the parent read access.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));
    if (want && typeof want === 'object') return true;
    return row[key] === want;
  });
}

const T = 'tenant-1';

describe('students repro: guardian reuse needs the same guardian (INV-TENANCY-013 / ADR-006)', () => {
  it('does not link a new child to a parent-bound guardian that only shares a phone number', async () => {
    const guardians: Row[] = [
      {
        id: 'g-mary',
        tenant_id: T,
        first_name: 'Mary',
        last_name: 'Achieng',
        phone_primary: '+254700111222',
        email: null,
        user_id: 'parent-mary-login',
      },
    ];
    const tx = {
      guardians: {
        findFirst: jest.fn(
          async (a: { where: Where }) =>
            guardians.find((r) => matches(r, a.where)) ?? null,
        ),
        create: jest.fn(async (a: { data: Row }) => ({
          id: 'g-new',
          ...a.data,
        })),
      },
      student_guardians: {
        create: jest.fn(async (_a: { data: Row }) => ({})),
      },
    };
    const helpers = new StudentsCreateHelpersService(
      { encryptRecord: jest.fn() } as never,
      {} as never,
    );
    const dto: CreateStudentDto = {
      first_name: 'Kevin',
      last_name: 'Otieno',
      admission_number: 'ADM-400',
      date_of_birth: '2014-02-01',
      gender: 'male',
      enrollment_date: '2026-08-17',
      guardian_first_name: 'John',
      guardian_last_name: 'Otieno',
      guardian_phone: '+254700111222',
      guardian_relationship: 'father',
    };

    await helpers.attachGuardian(
      tx as never as Prisma.TransactionClient,
      'stu-new',
      dto,
      T,
    );

    const linkedToMary = tx.student_guardians.create.mock.calls.some(
      (c) => (c[0] as { data: Row }).data.guardian_id === 'g-mary',
    );
    expect(linkedToMary).toBe(false);
  });
});
