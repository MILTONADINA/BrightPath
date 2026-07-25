import { StudentsMutationsService } from './students-mutations.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateStudentDto } from './dto/create-student.dto';

/**
 * The plan student cap was ADVERTISED and never applied: checkQuotaAvailable and
 * incrementUsage were reachable only from the display endpoint
 * (GET /entitlements/quota/check), and the create chain contained no quota
 * reference at all. A tenant on a 100-student plan could POST student 5,000 and
 * every one succeeded, while the usage screen showed a limit the backend never
 * enforced — so size-based pricing was unenforceable.
 */
describe('StudentsMutationsService — plan quota enforcement on create', () => {
  const makePrisma = () =>
    ({
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) },
    }) as unknown as PrismaService;

  const build = (enforce: jest.Mock) =>
    new StudentsMutationsService(
      makePrisma(),
      {} as unknown as AuditService,
      {} as unknown as StudentsCreateHelpersService,
      {
        enforceAtCreation: jest
          .fn()
          .mockReturnValue({ age: 12, isMinor: false }),
      } as unknown as ChildConsentPolicyService,
      { enforceQuotaForCreate: enforce } as unknown as EntitlementsService,
    );

  const dto = {
    first_name: 'A',
    last_name: 'B',
    date_of_birth: '2014-01-01',
  } as unknown as CreateStudentDto;

  it('refuses the create when the tenant is at its plan cap', async () => {
    const enforce = jest.fn().mockRejectedValue(
      new DomainException(ErrorCode.QUOTA_STUDENTS_LIMIT, 'Plan quota exceeded'),
    );
    const service = build(enforce);

    await expect(service.create(dto, 'user-1')).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(enforce).toHaveBeenCalledWith(
      'tenant-1',
      'students_count',
      1,
      'user-1',
    );
  });

  // The cap is checked BEFORE any write is attempted — a create that is going to
  // be refused must not have partially written anything first.
  it('checks the cap before touching organizations', async () => {
    const enforce = jest.fn().mockRejectedValue(
      new DomainException(ErrorCode.QUOTA_STUDENTS_LIMIT, 'Plan quota exceeded'),
    );
    const prisma = makePrisma();
    const service = new StudentsMutationsService(
      prisma,
      {} as unknown as AuditService,
      {} as unknown as StudentsCreateHelpersService,
      {
        enforceAtCreation: jest
          .fn()
          .mockReturnValue({ age: 12, isMinor: false }),
      } as unknown as ChildConsentPolicyService,
      { enforceQuotaForCreate: enforce } as unknown as EntitlementsService,
    );

    await expect(service.create(dto, 'user-1')).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(
      (prisma as unknown as { organizations: { findFirst: jest.Mock } })
        .organizations.findFirst,
    ).not.toHaveBeenCalled();
  });

  // A tenant with no configured cap must be completely unaffected — the helper
  // fails OPEN, and this asserts the create path does not add its own gate.
  it('does not block a tenant whose quota check allows the create', async () => {
    const enforce = jest.fn().mockResolvedValue({ allowed: true });
    const service = build(enforce);

    // Proceeds past the quota gate (fails later for unrelated mock reasons, not
    // with a quota error).
    await service.create(dto, 'user-1').catch((e: unknown) => {
      expect(
        e instanceof DomainException &&
          e.code === ErrorCode.QUOTA_STUDENTS_LIMIT,
      ).toBe(false);
    });
    expect(enforce).toHaveBeenCalled();
  });
});
