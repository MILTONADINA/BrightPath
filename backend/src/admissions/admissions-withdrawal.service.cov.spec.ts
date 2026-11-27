import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsWithdrawalService } from './admissions-withdrawal.service';

const scope = { assert: jest.fn().mockResolvedValue(undefined) };
const audit = { log: jest.fn() };
const dto = { organization_id: 'org-1', intent_id: 'idem-test-1' };

function service(prisma: Record<string, unknown>, allowed = true) {
  const authority = {
    resolve: jest.fn().mockResolvedValue({ allowed, basis: 'APPLICANT' }),
  };
  return new AdmissionsWithdrawalService(
    prisma as never,
    audit as never,
    scope as never,
    authority as never,
  );
}

describe('admissions withdrawal edges', () => {
  it('hides an unauthorised principal and refuses an accepted application', async () => {
    const prisma = { admission_applications: { findFirst: jest.fn() } };
    await expect(
      service(prisma, false).withdraw(
        'tenant-1',
        'app-1',
        dto as never,
        'person-1',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    prisma.admission_applications.findFirst.mockResolvedValue({
      id: 'app-1',
      state: 'ACCEPTED',
      version: 2,
    });
    const open = {
      admission_withdrawals: { findFirst: jest.fn().mockResolvedValue(null) },
      admission_applications: prisma.admission_applications,
    };
    await expect(
      service(open).withdraw('tenant-1', 'app-1', dto as never, 'person-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_WITHDRAWAL_ACCEPTED_ENROLMENT,
    });
  });

  it('rethrows a race when no withdrawal persisted', async () => {
    const boom = new Error('lost');
    const prisma = {
      admission_withdrawals: { findFirst: jest.fn().mockResolvedValue(null) },
      admission_applications: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'app-1', state: 'SUBMITTED', version: 1 }),
      },
      $transaction: jest.fn().mockRejectedValue(boom),
    };
    await expect(
      service(prisma).withdraw('tenant-1', 'app-1', dto as never, 'person-1'),
    ).rejects.toBe(boom);
  });
});
