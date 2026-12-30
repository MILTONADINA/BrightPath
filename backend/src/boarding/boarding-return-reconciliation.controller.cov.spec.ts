import { BoardingReturnReconciliationController } from './boarding-return-reconciliation.controller';

jest.mock('./boarding-return-discrepancy.helper', () => ({
  RETURN_DISCREPANCY_MAX_PAGE: 50,
  listOpenReturnDiscrepancies: jest.fn(async () => [{ id: 'd1' }]),
  resolveReturnDiscrepancy: jest.fn(async () => ({
    id: 'd1',
    status: 'resolved',
  })),
}));

import {
  listOpenReturnDiscrepancies,
  resolveReturnDiscrepancy,
} from './boarding-return-discrepancy.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const SCOPE = {
  tenantWide: false,
  organizationIds: ['22222222-2222-4222-8222-222222222222'],
};

describe('BoardingReturnReconciliationController', () => {
  const prisma = { tag: 'prisma' };
  const controller = new BoardingReturnReconciliationController(
    prisma as never,
  );
  const req = {
    user: { tenant_id: TENANT, sub: ACTOR },
    organizationScope: SCOPE,
  };

  it('lists open discrepancies with the default page size when limit is omitted', async () => {
    await expect(controller.listDiscrepancies(req as never)).resolves.toEqual([
      { id: 'd1' },
    ]);
    expect(listOpenReturnDiscrepancies).toHaveBeenCalledWith(
      prisma,
      TENANT,
      50,
      SCOPE,
    );
  });

  it('resolves a discrepancy with the caller reason', async () => {
    const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    await expect(
      controller.resolveDiscrepancy(
        id,
        { reason: 'arrived' } as never,
        req as never,
      ),
    ).resolves.toEqual({ id: 'd1', status: 'resolved' });
    expect(resolveReturnDiscrepancy).toHaveBeenCalledWith(
      prisma,
      id,
      TENANT,
      ACTOR,
      'arrived',
      SCOPE,
    );
  });
});
