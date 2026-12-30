import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsOfferResponseService } from './admissions-offer-response.service';

const scope = { assert: jest.fn().mockResolvedValue(undefined) };
const audit = { log: jest.fn() };
const dto = {
  organization_id: 'org-1',
  intent_id: 'idem-test-1',
  offer_version: 1,
  response: 'ACCEPT',
};
const offer = {
  id: 'offer-1',
  application_id: 'app-1',
  offer_state: 'ISSUED',
  offer_version: 1,
  expires_at: new Date('2099-01-01T00:00:00.000Z'),
};

function service(
  prisma: Record<string, unknown>,
  authority = {
    resolve: jest.fn().mockResolvedValue({ allowed: true, basis: 'APPLICANT' }),
  },
) {
  return new AdmissionsOfferResponseService(
    prisma as never,
    audit as never,
    scope as never,
    authority as never,
  );
}

describe('admissions offer response edges', () => {
  it('answers not-found when the respondent has no authority', async () => {
    const prisma = {
      admission_offers: { findFirst: jest.fn().mockResolvedValue(offer) },
    };
    const denied = {
      resolve: jest.fn().mockResolvedValue({ allowed: false, basis: null }),
    };
    await expect(
      service(prisma, denied).respond(
        'tenant-1',
        'offer-1',
        dto as never,
        'person-1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(denied.resolve).toHaveBeenCalledWith(
      'tenant-1',
      'org-1',
      'app-1',
      'person-1',
      'BP-OFFER-RESPOND-001',
    );
  });

  it('refuses a stale version and an offer past expiry', async () => {
    const prisma = {
      admission_offers: { findFirst: jest.fn().mockResolvedValue(offer) },
      admission_offer_responses: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      service(prisma).respond(
        'tenant-1',
        'offer-1',
        { ...dto, offer_version: 2 } as never,
        'person-1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_OFFER_STALE_BASE });
    await expect(
      service(prisma).respond(
        'tenant-1',
        'offer-1',
        dto as never,
        'person-1',
        new Date('2100-01-01T00:00:00.000Z'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT });
  });

  it('rethrows a lost race when the offer is still issued and nobody won', async () => {
    const lost = new DomainException(
      ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
      'lost',
      { reason: 'race' },
    );
    const prisma = {
      admission_offers: { findFirst: jest.fn().mockResolvedValue(offer) },
      admission_offer_responses: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      admission_applications: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'app-1', state: 'OFFERED', version: 1 }),
      },
      $transaction: jest.fn().mockRejectedValue(lost),
    };
    await expect(
      service(prisma).respond('tenant-1', 'offer-1', dto as never, 'person-1'),
    ).rejects.toBe(lost);
  });
});
