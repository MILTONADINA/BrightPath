import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsCapacityService } from './admissions-capacity.service';
import { isUniqueViolation } from './admissions-write-error.helper';

function dup() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

describe('admissions capacity reserve races', () => {
  const scope = { assert: jest.fn().mockResolvedValue(undefined) };
  const audit = { log: jest.fn() };

  it('stops after three unique clashes with a retryable conflict', async () => {
    expect(isUniqueViolation(dup())).toBe(true);
    const prisma = {
      admission_capacity_reservations: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      admission_offers: { findFirst: jest.fn().mockRejectedValue(dup()) },
    };
    const service = new AdmissionsCapacityService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.reserve(
        'tenant-1',
        'offer-1',
        {
          organization_id: 'org-1',
          intent_id: 'idem-test-1',
          programme_id: 'p',
          period_id: 'y',
        } as never,
        'actor-1',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect(prisma.admission_offers.findFirst).toHaveBeenCalledTimes(3);
    expect(
      prisma.admission_capacity_reservations.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          intent_id: 'idem-test-1',
        },
      }),
    );
  });

  it('refuses a reservation when the offer is not issued', async () => {
    const prisma = {
      admission_capacity_reservations: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      admission_offers: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'offer-1',
          application_id: 'app-1',
          offer_state: 'EXPIRED',
          expires_at: new Date('2026-01-01T00:00:00.000Z'),
        }),
      },
    };
    const service = new AdmissionsCapacityService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.reserve(
        'tenant-1',
        'offer-1',
        {
          organization_id: 'org-1',
          intent_id: 'idem-test-1',
          programme_id: 'p',
          period_id: 'y',
        } as never,
        'actor-1',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
  });
});
