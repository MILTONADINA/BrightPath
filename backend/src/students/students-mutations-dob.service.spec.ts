import { StudentsMutationsService } from './students-mutations.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateStudentDto } from './dto/create-student.dto';
import { EntitlementsService } from '../entitlements/entitlements.service';

/**
 * Locking test: a future date_of_birth would persist a negative age. The guard
 * must reject it BEFORE the create transaction. Without the fix the future DOB
 * flows into $transaction.
 */
describe('StudentsMutationsService future date_of_birth guard', () => {
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org1' }) },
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
    // Plan-cap enforcement now runs on the create path; allow it here so this
    // suite still tests the date_of_birth guard it is about.
    {
      enforceQuotaForCreate: jest.fn().mockResolvedValue({ allowed: true }),
    } as unknown as EntitlementsService,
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
});
