import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { mapPrismaError } from '../common/filters/prisma-error.mapper';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Regression for ledger students-21 (REFUTED): two first-time saves of the
 * consent policy race on find-then-create. The loser's create hits the
 * (tenant_id, setting_category) unique index (schema.prisma tenant_settings
 * @@unique). The service lets the P2002 propagate, and the global filter
 * (http-exception.filter.ts mapPrismaError branch) answers it as a 409
 * CONFLICT, not an unhandled 500.
 */
describe('ChildConsentPolicyService.updatePolicy — first-save race loser', () => {
  it('surfaces the unique violation as an error the global filter maps to 409', async () => {
    const unique = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`tenant_id`,`setting_category`)',
      { code: 'P2002', clientVersion: 'test' },
    );
    const client = {
      tenant_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(unique),
      },
    };
    const prisma = {
      ...client,
      $transaction: (fn: (tx: unknown) => unknown) => fn(client),
    } as never as PrismaService;
    const service = new ChildConsentPolicyService(prisma);

    const thrown = await service
      .updatePolicy('tenant-1', { minor_age_threshold: 16 }, 'admin-1')
      .then(
        () => null,
        (error: unknown) => error,
      );

    expect(thrown).toBe(unique);
    expect(mapPrismaError(thrown)).toMatchObject({
      status: HttpStatus.CONFLICT,
      code: 'CONFLICT',
    });
  });
});
