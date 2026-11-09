import type { Prisma } from '@prisma/client';
import type { CreateStudentDto } from './dto/create-student.dto';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * INV-TENANCY-025 (students-6). A guardian row bound to a parent login
 * (guardians.user_id) belongs to one family. A child is linked to an existing
 * guardian only by explicit, school-scoped guardian_id. A phone/email match is
 * refused with 409, never linked silently.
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
const ORG = 'org-1';

function buildTx(guardians: Row[], explicitGuardianRow: Row | null = null) {
  return {
    guardians: {
      findFirst: jest.fn(async (a: { where: Where }) => {
        if (a.where.student_guardians) return explicitGuardianRow;
        return guardians.find((r) => matches(r, a.where)) ?? null;
      }),
      create: jest.fn(async (a: { data: Row }) => ({
        id: 'g-new',
        ...a.data,
      })),
    },
    student_guardians: {
      create: jest.fn(async (_a: { data: Row }) => ({})),
    },
  };
}

function buildHelpers(): StudentsCreateHelpersService {
  return new StudentsCreateHelpersService(
    { encryptRecord: jest.fn() } as never,
    {} as never,
  );
}

function baseDto(overrides: Partial<CreateStudentDto> = {}): CreateStudentDto {
  return {
    first_name: 'Kevin',
    last_name: 'Otieno',
    admission_number: 'ADM-400',
    date_of_birth: '2014-02-01',
    gender: 'male',
    enrollment_date: '2026-08-17',
    guardian_first_name: 'John',
    guardian_last_name: 'Otieno',
    guardian_phone: '+254****1222',
    guardian_relationship: 'father',
    ...overrides,
  };
}

const MARY_LOGIN_GUARDIAN: Row = {
  id: 'g-mary',
  tenant_id: T,
  first_name: 'Mary',
  last_name: 'Achieng',
  phone_primary: '+254****1222',
  email: null,
  user_id: 'parent-mary-login',
};

describe('students-6: guardian reuse needs an explicit school-scoped id (INV-TENANCY-025)', () => {
  it('does not link a new child to a parent-bound guardian that only shares a phone number', async () => {
    const tx = buildTx([MARY_LOGIN_GUARDIAN]);

    const attach = buildHelpers().attachGuardian(
      tx as never as Prisma.TransactionClient,
      'stu-new',
      baseDto(),
      T,
      ORG,
    );
    await expect(attach).rejects.toBeInstanceOf(DomainException);
    await expect(attach).rejects.toMatchObject({ status: 409 });

    const linkedToMary = tx.student_guardians.create.mock.calls.some(
      (c) => (c[0] as { data: Row }).data.guardian_id === 'g-mary',
    );
    expect(linkedToMary).toBe(false);
    expect(tx.student_guardians.create).not.toHaveBeenCalled();
    expect(tx.guardians.create).not.toHaveBeenCalled();
  });

  it('refuses an email collision with an existing guardian (409, no silent link)', async () => {
    const tx = buildTx([{ ...MARY_LOGIN_GUARDIAN, email: 'mary@example.com' }]);

    await expect(
      buildHelpers().attachGuardian(
        tx as never as Prisma.TransactionClient,
        'stu-new',
        baseDto({
          guardian_phone: undefined,
          guardian_email: 'mary@example.com',
        }),
        T,
        ORG,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.student_guardians.create).not.toHaveBeenCalled();
  });

  it('creates a new guardian when no phone or email collides', async () => {
    const tx = buildTx([MARY_LOGIN_GUARDIAN]);

    await buildHelpers().attachGuardian(
      tx as never as Prisma.TransactionClient,
      'stu-new',
      baseDto({ guardian_phone: '+254****9999' }),
      T,
      ORG,
    );

    expect(tx.guardians.create).toHaveBeenCalledTimes(1);
    expect(tx.student_guardians.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        guardian_id: 'g-new',
        student_id: 'stu-new',
      }),
    });
  });

  it('links an explicit guardian_id only after a tenant + school scoped lookup', async () => {
    const tx = buildTx([], { id: 'g-school', tenant_id: T });

    await buildHelpers().attachGuardian(
      tx as never as Prisma.TransactionClient,
      'stu-new',
      baseDto({ guardian_id: 'g-school', guardian_phone: '+254****1222' }),
      T,
      ORG,
    );

    expect(tx.guardians.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'g-school',
        tenant_id: T,
        student_guardians: {
          some: {
            tenant_id: T,
            students: { organization_id: ORG },
          },
        },
      }),
      select: { id: true },
    });
    expect(tx.guardians.create).not.toHaveBeenCalled();
    expect(tx.student_guardians.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ guardian_id: 'g-school' }),
    });
  });

  it('answers an explicit guardian_id outside the school like a missing guardian (404)', async () => {
    const tx = buildTx([MARY_LOGIN_GUARDIAN], null);

    await expect(
      buildHelpers().attachGuardian(
        tx as never as Prisma.TransactionClient,
        'stu-new',
        baseDto({ guardian_id: 'g-mary' }),
        T,
        ORG,
      ),
    ).rejects.toMatchObject({
      status: 404,
      response: { code: ErrorCode.RESOURCE_NOT_FOUND },
    });
    expect(tx.student_guardians.create).not.toHaveBeenCalled();
  });
});
