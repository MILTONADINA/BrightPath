import { publishAccountingPolicyVersion } from './asset-accounting-policy.helper';
import { ErrorCode } from '../common/errors/error-codes';
import type { AssetLeafContext } from './asset-stock-model.helper';
import type { PrismaService } from '../prisma/prisma.service';

const ctx: AssetLeafContext = { tenantId: 'tenant-1', leafIds: ['sch'] };
const dto = {
  organizationId: 'sch',
  policyRef: 'pol',
  effectiveFrom: '2026-02-01',
  effectiveTo: '2026-01-01',
  intent_id: 'idem-test-1',
};

describe('accounting policy helper uncovered branches', () => {
  it('refuses an effective window that ends on or before it starts', async () => {
    await expect(
      publishAccountingPolicyVersion(
        {} as PrismaService,
        ctx,
        'actor',
        dto as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });

  it('maps a unique publish race to a reload conflict', async () => {
    const prisma = {
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'sch' }) },
      $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
    };
    await expect(
      publishAccountingPolicyVersion(
        prisma as unknown as PrismaService,
        ctx,
        'actor',
        {
          ...dto,
          effectiveTo: '2026-03-01',
        } as never,
      ),
    ).rejects.toThrow('Another version was published at the same time');
  });
});
