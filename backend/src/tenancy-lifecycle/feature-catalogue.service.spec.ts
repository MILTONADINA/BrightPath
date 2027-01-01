/** Feature 36 J111, G1.6: the operator who drafted can never publish. */
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { FeatureCatalogueService } from './feature-catalogue.service';

const DRAFTER = '3f000000-0000-4000-8000-00000000003f';

it('refuses the drafter as publisher and writes nothing', async () => {
  const $transaction = jest.fn();
  const prisma = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ id: 'draft', drafted_by: DRAFTER }]),
    $transaction,
  } as unknown as PrismaService;

  await expect(
    new FeatureCatalogueService(
      prisma,
      new AuthoritySourceResolver(prisma),
    ).publish(DRAFTER.toUpperCase(), 'draft', 'intent'),
  ).rejects.toThrow(
    new ForbiddenException('SAAS.FEATURE.SECOND_OPERATOR_REQUIRED'),
  );
  expect($transaction).not.toHaveBeenCalled();
});
