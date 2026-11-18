import { FinanceFeeItemService } from './finance-fee-item.service';

describe('finance fee item list', () => {
  it('lists fee items inside the caller schools', async () => {
    const prisma = {
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new FinanceFeeItemService(prisma as never);
    const scope = { tenantWide: false, organizationIds: ['org-1'] };
    await expect(
      service.list('t1', scope as never, { limit: 10 } as never),
    ).resolves.toMatchObject({ data: [], next_cursor: null, complete: true });
    expect(prisma.finance_fee_items.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          organization_id: { in: ['org-1'] },
        }),
      }),
    );
  });
});
