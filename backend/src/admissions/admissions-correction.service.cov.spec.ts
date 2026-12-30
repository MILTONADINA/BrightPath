import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsCorrectionService } from './admissions-correction.service';

function dup() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

const scope = { assert: jest.fn().mockResolvedValue(undefined) };
const audit = { log: jest.fn() };
const dto = {
  organization_id: 'org-1',
  intent_id: 'idem-test-1',
  base_version: 1,
  correction_kind: 'FACT',
  reason: 'typo',
};

describe('admissions correction service edges', () => {
  it('refuses a non-correctable state and a lost compare-and-set', async () => {
    const prisma = {
      admission_corrections: { findFirst: jest.fn().mockResolvedValue(null) },
      admission_applications: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'app-1', state: 'WITHDRAWN', version: 1 }),
      },
      admission_offers: { findFirst: jest.fn() },
    };
    const service = new AdmissionsCorrectionService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.correctApplication('tenant-1', 'app-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });

    prisma.admission_applications.findFirst.mockResolvedValue({
      id: 'app-1',
      state: 'SUBMITTED',
      version: 1,
    });
    prisma.admission_offers.findFirst.mockResolvedValue(null);
    const tx = {
      admission_applications: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    (prisma as { $transaction?: unknown }).$transaction = jest.fn(
      async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
    );
    await expect(
      service.correctApplication('tenant-1', 'app-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_CORRECTION_STALE_BASE,
    });
  });

  it('rethrows a non-unique write error and a unique clash with no stored correction', async () => {
    const prisma = {
      admission_corrections: { findFirst: jest.fn().mockResolvedValue(null) },
      admission_applications: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'app-1', state: 'SUBMITTED', version: 1 }),
      },
      admission_offers: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn().mockRejectedValue(new Error('db down')),
    };
    const service = new AdmissionsCorrectionService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.correctApplication('tenant-1', 'app-1', dto as never, 'actor-1'),
    ).rejects.toThrow('db down');
    prisma.$transaction.mockRejectedValue(dup());
    await expect(
      service.correctApplication('tenant-1', 'app-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_CORRECTION_STALE_BASE,
    });
  });
});
