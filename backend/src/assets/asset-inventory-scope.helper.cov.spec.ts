import { UnprocessableEntityException } from '@nestjs/common';
import { resolveInventoryOrganizationId } from './asset-inventory-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';

describe('inventory organization resolution', () => {
  it('requires a school when the caller holds several leaves', async () => {
    await expect(
      resolveInventoryOrganizationId(
        {} as PrismaService,
        {
          tenantId: 't',
          scope: { tenantWide: false, organizationIds: ['a', 'b'] },
        },
        undefined,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('returns the only active leaf when the caller is tenant-wide', async () => {
    const prisma = {
      organizations: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'root', parent_organization_id: null },
          { id: 'leaf', parent_organization_id: 'root' },
        ]),
      },
    };
    await expect(
      resolveInventoryOrganizationId(prisma as unknown as PrismaService, {
        tenantId: 't',
        scope: { tenantWide: true, organizationIds: [] },
      }),
    ).resolves.toBe('leaf');
  });
});
