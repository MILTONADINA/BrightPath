import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsAppealService } from './admissions-appeal.service';
import { AdmissionsExpiryService } from './admissions-expiry.service';
import { AdmissionsOfferService } from './admissions-offer.service';

const scope = { assert: jest.fn().mockResolvedValue(undefined) };
const audit = { log: jest.fn() };
const NOW = new Date('2024-06-02T00:00:00.000Z');

function dup() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: '0',
  });
}

describe('appeal, offer and expiry leftover branches', () => {
  it('rethrows a non-unique filing error and conflicts when resolve loses the compare-and-set', async () => {
    const prisma = {
      admission_appeals: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      admission_decisions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 'dec-1',
            application_id: 'app-1',
            decided_by: 'maker',
          }),
      },
      $transaction: jest.fn(async () => {
        throw new Error('db down');
      }),
    };
    const appeals = new AdmissionsAppealService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      appeals.fileAppeal(
        'tenant-1',
        'dec-1',
        {
          organization_id: 'org-1',
          intent_id: 'idem-test-1',
          reason: 'why',
        } as never,
        'filer',
      ),
    ).rejects.toThrow('db down');

    prisma.admission_appeals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'appeal-1',
        decision_id: 'dec-1',
        filed_by: 'filer',
        appeal_state: 'PENDING',
        organization_id: 'org-1',
      });
    prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma),
    );
    await expect(
      appeals.resolveAppeal(
        'tenant-1',
        'appeal-1',
        {
          organization_id: 'org-1',
          intent_id: 'idem-test-2',
          resolution: 'UPHELD',
          reason: 'because',
        } as never,
        'resolver',
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('refuses an offer on a closed application, a lost application move, and a unique clash with no winner', async () => {
    const offers = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'off-1', offer_version: 1 }),
    };
    const prisma = {
      admission_offers: offers,
      admission_decisions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 'dec-1',
            application_id: 'app-1',
            outcome: 'ADMIT',
          }),
      },
      admission_applications: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'app-1', state: 'WITHDRAWN', version: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      admission_policy_versions: { findFirst: jest.fn() },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(prisma),
      ),
    };
    const service = new AdmissionsOfferService(
      prisma as never,
      audit as never,
      scope as never,
    );
    const dto = {
      organization_id: 'org-1',
      intent_id: 'idem-test-1',
      local_deadline: '2026-07-01',
      terms_version: 't1',
      expires_at: '2099-01-01T00:00:00.000Z',
      base_offer_version: 0,
    };
    await expect(
      service.issueOffer('tenant-1', 'dec-1', dto as never, 'issuer'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });

    prisma.admission_applications.findFirst.mockResolvedValue({
      id: 'app-1',
      state: 'DECIDED',
      version: 2,
    });
    prisma.admission_policy_versions.findFirst.mockResolvedValue({
      id: 'pol-1',
      terms_version: 't1',
      version: 1,
    });
    await expect(
      service.issueOffer('tenant-1', 'dec-1', dto as never, 'issuer'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });

    prisma.$transaction.mockRejectedValue(dup());
    await expect(
      service.issueOffer('tenant-1', 'dec-1', dto as never, 'issuer'),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('reports an offer that lost the expiry race and rethrows an unexpected sweep error', async () => {
    const offer = {
      id: 'off-1',
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      application_id: 'app-1',
      offer_state: 'ISSUED',
      expires_at: new Date('2024-01-01T00:00:00.000Z'),
      local_deadline: new Date('2024-01-01T00:00:00.000Z'),
    };
    const prisma = {
      admission_offers: {
        findFirst: jest.fn().mockResolvedValue(offer),
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'off-1', tenant_id: 'tenant-1', organization_id: 'org-1' },
          ]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      admission_expiry_policy_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ version: 1, deadline_policy_ref: 'ref' }),
      },
      admission_appeals: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(prisma),
      ),
    };
    const accommodation = { evaluate: jest.fn().mockResolvedValue('CLEAR') };
    const expiry = new AdmissionsExpiryService(
      prisma as never,
      audit as never,
      accommodation as never,
    );
    await expect(
      expiry.evaluateOfferExpiry('tenant-1', 'org-1', 'off-1', NOW),
    ).resolves.toMatchObject({
      transitioned: false,
    });

    prisma.admission_expiry_policy_versions.findFirst.mockRejectedValue(
      new Error('db down'),
    );
    await expect(expiry.sweepDueOffers(NOW, 10)).rejects.toThrow('db down');
    expect(prisma.admission_offers.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { offer_state: 'ISSUED', expires_at: { lte: NOW } },
        take: 10,
      }),
    );
  });
});
