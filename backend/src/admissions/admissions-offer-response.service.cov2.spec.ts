import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsOfferResponseService } from './admissions-offer-response.service';

const scope = { assert: jest.fn().mockResolvedValue(undefined) };
const dto = {
  organization_id: 'org-1',
  intent_id: 'idem-test-1',
  offer_version: 1,
  response: 'ACCEPT',
} as never;
const offer = {
  id: 'offer-1',
  application_id: 'app-1',
  offer_state: 'ISSUED',
  offer_version: 1,
  expires_at: new Date('2099-01-01T00:00:00.000Z'),
};
const NOW = new Date('2026-11-01T00:00:00.000Z');
const stored = (over: Record<string, unknown> = {}) => ({
  id: 'resp-1',
  offer_id: 'offer-1',
  organization_id: 'org-1',
  application_id: 'app-1',
  response: 'ACCEPT',
  offer_version: 1,
  respondent_principal_id: 'person-1',
  authority_basis: 'APPLICANT',
  capacity_outcome: null,
  intent_id: 'idem-test-1',
  created_at: new Date('2026-10-31T00:00:00.000Z'),
  ...over,
});

function mk(over: Record<string, unknown> = {}) {
  const prisma: Record<string, any> = {
    admission_offers: { findFirst: jest.fn().mockResolvedValue(offer) },
    admission_offer_responses: { findFirst: jest.fn().mockResolvedValue(null) },
    admission_applications: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'app-1', state: 'OFFERED', version: 3 }),
    },
    $transaction: jest.fn(),
    ...over,
  };
  const authority = {
    resolve: jest.fn().mockResolvedValue({ allowed: true, basis: 'APPLICANT' }),
  };
  return {
    prisma,
    service: new AdmissionsOfferResponseService(
      prisma as never,
      { log: jest.fn() } as never,
      scope as never,
      authority as never,
    ),
  };
}
const respond = (m: ReturnType<typeof mk>) =>
  m.service.respond('tenant-1', 'offer-1', dto, 'person-1', NOW);
const lostRace = () =>
  new DomainException(ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT, 'lost', {
    reason: 'race',
  });

describe('AdmissionsOfferResponseService lookups and convergence', () => {
  it('answers not-found for an unknown offer before resolving authority', async () => {
    const m = mk({
      admission_offers: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(respond(m)).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(scope.assert).toHaveBeenCalledWith(
      'tenant-1',
      'person-1',
      'org-1',
      'admissions.offer_respond',
      'Offer not found.',
    );
  });

  it('answers not-found when the offer application is not in scope', async () => {
    const m = mk({
      admission_applications: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(respond(m)).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns the response that won the race when it is the same request', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValue(lostRace());
    m.prisma.admission_offer_responses.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored());
    await expect(respond(m)).resolves.toMatchObject({
      id: 'resp-1',
      response: 'ACCEPT',
      authority_basis: 'APPLICANT',
    });
  });

  it('conflicts when the race winner answered the intent differently', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValue(lostRace());
    m.prisma.admission_offer_responses.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored({ response: 'DECLINE' }));
    await expect(respond(m)).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('reports the offer not current when another intent already answered it during the race', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValue(lostRace());
    m.prisma.admission_offer_responses.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        stored({ intent_id: 'idem-test-9', response: 'DECLINE' }),
      );
    await expect(respond(m)).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
    });
  });

  it('reports the current offer state when the offer left ISSUED during the race', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValue(lostRace());
    m.prisma.admission_offers.findFirst
      .mockResolvedValueOnce(offer)
      .mockResolvedValueOnce({ ...offer, offer_state: 'EXPIRED' });
    await expect(respond(m)).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT,
    });
  });

  it('rethrows an unrelated transaction failure unchanged', async () => {
    const m = mk();
    const boom = new Error('db down');
    m.prisma.$transaction.mockRejectedValue(boom);
    await expect(respond(m)).rejects.toBe(boom);
  });
});
