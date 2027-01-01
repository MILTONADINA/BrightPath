import { Prisma } from '@prisma/client';
import { CommercialOfferService } from './commercial-offer.service';
import { lifecycleRequestDigest } from './tenancy-lifecycle-intent.helper';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('u', {
    code: 'P2002',
    clientVersion: 'x',
  });
const terms = {
  offer_key: 'k',
  entitlements: {},
  price_amount: '10.00',
  tax_rate: '0.16',
  valid_from: '2026-01-01T00:00:00Z',
  valid_to: '2026-12-31T00:00:00Z',
};
const dto: any = { ...terms, intent_id: 'i1' };

function build() {
  const tx: any = {
    plan_catalog: { findUnique: jest.fn().mockResolvedValue({ id: 'p1' }) },
    plan_definitions: {
      findUnique: jest.fn().mockResolvedValue({ status: 'active' }),
    },
    commercial_offers: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'o1', version: 1 }),
    },
  };
  const prisma: any = {
    commercial_offers: {
      findUnique: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (fn: any) => fn(tx)),
  };
  return { tx, prisma, service: new CommercialOfferService(prisma) };
}

describe('CommercialOfferService.createDraft', () => {
  it('refuses a validity window that ends before it starts', async () => {
    const { service, prisma } = build();
    await expect(
      service.createDraft('op', { ...dto, valid_to: '2025-01-01T00:00:00Z' }),
    ).rejects.toThrow('valid_to must be after valid_from');
    expect(prisma.commercial_offers.findUnique).not.toHaveBeenCalled();
  });

  it('refuses trial days without a conversion rule and the reverse', async () => {
    const { service } = build();
    await expect(
      service.createDraft('op', { ...dto, trial_days: 14 }),
    ).rejects.toThrow('approved together or not at all');
    await expect(
      service.createDraft('op', { ...dto, trial_conversion: 'convert' }),
    ).rejects.toThrow('approved together or not at all');
  });

  it('replays the stored draft for an identical intent without opening a transaction', async () => {
    const { service, prisma } = build();
    const stored = {
      id: 'o0',
      request_digest: lifecycleRequestDigest('SAAS_OFFER_CREATE', terms),
    };
    prisma.commercial_offers.findUnique.mockResolvedValue(stored);
    await expect(service.createDraft('op', dto)).resolves.toBe(stored);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reports an approval conflict when a concurrent draft took the version, and rethrows other errors', async () => {
    const a = build();
    a.tx.commercial_offers.create.mockRejectedValue(unique());
    await expect(a.service.createDraft('op', dto)).rejects.toMatchObject({
      response: { code: 'SAAS.OFFER.APPROVAL_CONFLICT' },
    });
    const b = build();
    const boom = new Error('db down');
    b.tx.commercial_offers.create.mockRejectedValue(boom);
    await expect(b.service.createDraft('op', dto)).rejects.toBe(boom);
  });
});

describe('CommercialOfferService.approve and tenant view', () => {
  it('404s an unknown offer', async () => {
    const { service } = build();
    await expect(service.approve('boss', 'o1')).rejects.toMatchObject({
      response: { code: 'RESOURCE.NOT_FOUND' },
    });
  });

  it('loses the approval race with the observed state in the error details', async () => {
    const { service, prisma } = build();
    prisma.commercial_offers.findUnique.mockResolvedValue({
      id: 'o1',
      state: 'draft',
      authored_by: 'author',
    });
    prisma.commercial_offers.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.approve('boss', 'o1')).rejects.toMatchObject({
      response: { code: 'SAAS.OFFER.APPROVAL_CONFLICT' },
      details: { state: 'draft' },
    });
    expect(prisma.commercial_offers.updateMany.mock.calls[0][0].where).toEqual({
      id: 'o1',
      state: 'draft',
      authored_by: { not: 'boss' },
    });
  });

  it('answers unavailable for a tenant that does not exist', async () => {
    const { service, prisma } = build();
    await expect(service.offersForTenant('tn')).resolves.toEqual({
      status: 'unavailable',
    });
    expect(prisma.tenants.findUnique.mock.calls[0][0].where).toEqual({
      id: 'tn',
    });
  });
});
