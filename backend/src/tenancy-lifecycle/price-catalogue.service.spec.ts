/** Feature 36 J112 J113 J114, G1.6: the operator who drafted never publishes. */
import type { Request } from 'express';
import { PriceCatalogueService } from './price-catalogue.service';

const MAKER = '11111111-1111-4111-8111-111111111111';

describe('price catalogue publication', () => {
  it('refuses the drafter before any write', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ drafted_by: MAKER }]),
      $transaction: jest.fn(),
    };
    const service = new PriceCatalogueService(
      prisma as never,
      {} as never,
      {} as never,
    );
    await expect(
      service.publish('draft', 'intent', { user: { sub: MAKER } } as Request),
    ).rejects.toMatchObject({
      message: 'SAAS.CATALOGUE.SECOND_OPERATOR_REQUIRED',
      provenNoEffect: true,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('marks a draft it cannot load as proven no effect', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn(),
    };
    const service = new PriceCatalogueService(
      prisma as never,
      {} as never,
      {} as never,
    );
    await expect(
      service.publish('draft', 'intent', { user: { sub: MAKER } } as Request),
    ).rejects.toMatchObject({ provenNoEffect: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('marks a price its currency cannot carry as proven no effect', () => {
    const service = new PriceCatalogueService(
      {} as never,
      {} as never,
      {} as never,
    );
    const input = { currency: 'JPY', price: '1.50' };
    let refused: unknown;
    try {
      void service.draft(input as never, { user: { sub: MAKER } } as Request);
    } catch (error) {
      refused = error;
    }
    expect(refused).toMatchObject({ provenNoEffect: true });
  });
});
