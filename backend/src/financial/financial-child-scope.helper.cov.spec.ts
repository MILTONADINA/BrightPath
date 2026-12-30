import { readFinanceCohortSnapshot } from '../finance/finance-relation-integrity-preflight.helper';
import { readLegacyMpesaStatusPaymentById } from './financial-child-scope.helper';

jest.mock('../finance/finance-relation-integrity-preflight.helper', () => ({
  readFinanceCohortSnapshot: jest.fn(
    async (
      _prisma: unknown,
      _query: unknown,
      reader: (tx: unknown) => unknown,
    ) =>
      reader({
        payments: { findFirst: jest.fn().mockResolvedValue({ id: 'pay-1' }) },
      }),
  ),
  assertFinanceCohortRelationIntegrity: jest.fn(),
}));
jest.mock('../finance/finance-organization-scope.helper', () => ({
  paymentOrganizationWhere: jest
    .fn()
    .mockReturnValue({ organization_id: 'org-1' }),
}));

describe('readLegacyMpesaStatusPaymentById', () => {
  it('re-reads the settlement winner under the school predicate', async () => {
    const prisma = {};
    await expect(
      readLegacyMpesaStatusPaymentById(
        prisma as never,
        'tenant-1',
        'pay-1',
        'stu-1',
        {
          tenantWide: false,
          organizationIds: ['org-1'],
        },
      ),
    ).resolves.toEqual({ id: 'pay-1' });
    expect(readFinanceCohortSnapshot).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        tenantId: 'tenant-1',
        context: 'Legacy M-Pesa settlement state',
      }),
      expect.any(Function),
    );
  });
});
