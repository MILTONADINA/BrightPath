import { StudentsMutationsService } from './students-mutations.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateStudentDto } from './dto/create-student.dto';

/**
 * Locking test: a future date_of_birth would persist a negative age. The guard
 * must reject it BEFORE the create transaction. Without the fix the future DOB
 * flows into $transaction.
 */
describe('StudentsMutationsService future date_of_birth guard', () => {
  const prisma = {
    profiles: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ tenant_id: 't1', organization_id: 'org1' }),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org1' }) },
    // Tenant-wide admin row: create keeps the profile's school (INV-TENANCY-002).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn(() => {
      throw new Error('$transaction must not be reached for a future DOB');
    }),
  };
  const consentPolicy = {
    getPolicy: jest.fn().mockResolvedValue({ enabled: false }),
    enforceAtCreation: jest.fn().mockReturnValue({ age: 30, isMinor: false }),
  };
  const service = new StudentsMutationsService(
    prisma as unknown as PrismaService,
    {} as unknown as AuditService,
    {} as unknown as StudentsCreateHelpersService,
    consentPolicy as unknown as ChildConsentPolicyService,
  );

  it('rejects a date_of_birth in the future', async () => {
    const future = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const dto = {
      first_name: 'A',
      last_name: 'B',
      admission_number: 'ADM-1',
      gender: 'male',
      date_of_birth: future,
      enrollment_date: '2026-01-01',
    } as unknown as CreateStudentDto;

    await expect(service.create(dto, 'user1')).rejects.toBeInstanceOf(
      DomainException,
    );
    await expect(service.create(dto, 'user1')).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_INVALID,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('uses the tenant calendar day near UTC midnight', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-24T21:30:00.000Z'));
    const dto = {
      first_name: 'A',
      last_name: 'B',
      admission_number: 'ADM-1',
      gender: 'male',
      date_of_birth: '2026-08-26',
      enrollment_date: '2026-08-25',
    } as unknown as CreateStudentDto;

    await expect(service.create(dto, 'user1')).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_INVALID,
    });
    expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
      where: { id: 't1' },
      select: { timezone: true },
    });
    jest.useRealTimers();
  });
});
