/** Feature 36 J091, G1.6: the operator who drafted can never publish. */
import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { PlanEntitlementService } from './plan-entitlement.service';

const DRAFTER = '3f000000-0000-4000-8000-00000000003f';

it('refuses the drafter as publisher although the authority admits them, and writes nothing', async () => {
  const assert = jest.fn().mockResolvedValue(undefined);
  const $transaction = jest.fn();
  const prisma = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ id: 'draft', drafted_by: DRAFTER }]),
    $transaction,
  } as unknown as PrismaService;
  const service = new PlanEntitlementService(prisma, { assert } as never);

  await expect(
    service.publish(DRAFTER.toUpperCase(), 'draft', 'intent'),
  ).rejects.toThrow(
    new ForbiddenException('SAAS.ENTITLEMENT.SECOND_OPERATOR_REQUIRED'),
  );
  expect(assert).toHaveBeenCalledWith(
    DRAFTER.toUpperCase(),
    'saas.catalog.approve',
    true,
  );
  expect($transaction).not.toHaveBeenCalled();
});
