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
});
