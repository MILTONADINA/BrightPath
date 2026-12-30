import { NotFoundException } from '@nestjs/common';
import {
  getLossRecord,
  listAllocationsPage,
  listCopyCustodyPage,
  listDeskLoansPage,
  listLossesPage,
  resolveLibraryReadScope,
  toLossRecord,
} from './library-custody-reads.helper';

jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(async () => 'school-1'),
}));

const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };

describe('library custody reads', () => {
  it('resolves one leaf school for the actor', async () => {
    await expect(
      resolveLibraryReadScope({} as never, 'tenant-1', 'actor-1'),
    ).resolves.toEqual(scope);
  });

  it('collapses loss versions and defaults a missing review to pending', () => {
    const record = toLossRecord([
      {
        loss_id: 'l1',
        copy_id: 'c1',
        version: 2,
        event: 'corrected',
        kind: 'damaged',
        decision: null,
      },
      {
        loss_id: 'l1',
        copy_id: 'c1',
        version: 1,
        event: 'recorded',
        kind: 'lost',
        decision: null,
      },
    ]);
    expect(record).toMatchObject({
      current_version: 2,
      current_kind: 'damaged',
      review_state: 'pending_review',
    });
    expect(
      toLossRecord([
        {
          loss_id: 'l1',
          copy_id: 'c1',
          version: 2,
          event: 'reviewed',
          kind: 'lost',
          decision: 'confirmed',
        },
      ]).review_state,
    ).toBe('confirmed');
  });

  it('404s a copy outside the leaf and pages its custody', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'copy-1' });
    const findMany = jest.fn().mockResolvedValue([{ id: 'cust-1' }]);
    const count = jest.fn().mockResolvedValue(1);
    const prisma = {
      library_copies: { findFirst },
      library_copy_custody: { findMany, count },
    };
    await expect(
      listCopyCustodyPage(prisma as never, scope, 'copy-1', {} as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    const page = await listCopyCustodyPage(prisma as never, scope, 'copy-1', {
      limit: 10,
    } as never);
    expect(page.data).toHaveLength(1);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          copy_id: 'copy-1',
          library_copies: { is: { organization_id: 'school-1' } },
        }),
      }),
    );
  });

  it('pages losses with an optional copy filter and joins versions', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          loss_id: 'l1',
          copy_id: 'c1',
          version: 1,
          event: 'recorded',
          kind: 'lost',
          decision: null,
        },
      ])
      .mockResolvedValueOnce([
        {
          loss_id: 'l1',
          copy_id: 'c1',
          version: 1,
          event: 'recorded',
          kind: 'lost',
          decision: null,
        },
        {
          loss_id: 'l1',
          copy_id: 'c1',
          version: 2,
          event: 'reviewed',
          kind: 'lost',
          decision: 'dismissed',
        },
      ]);
    const count = jest.fn().mockResolvedValue(0).mockResolvedValue(1);
    const prisma = { library_loss_facts: { findMany, count } };
    const empty = await listLossesPage(prisma as never, scope, {} as never);
    expect(empty.data).toEqual([]);
    const page = await listLossesPage(prisma as never, scope, {
      copy_id: 'c1',
      limit: 10,
    } as never);
    expect(page.data[0]).toMatchObject({
      review_state: 'dismissed',
      current_version: 2,
    });
    expect(findMany.mock.calls[1][0].where.copy_id).toBe('c1');
  });

  it('404s an unknown loss and returns its versions', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          loss_id: 'l1',
          copy_id: 'c1',
          version: 1,
          event: 'recorded',
          kind: 'lost',
          decision: null,
        },
      ]);
    const prisma = { library_loss_facts: { findMany } };
    await expect(
      getLossRecord(prisma as never, scope, 'l1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      getLossRecord(prisma as never, scope, 'l1'),
    ).resolves.toMatchObject({ loss_id: 'l1' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          loss_id: 'l1',
        },
      }),
    );
  });

  it('filters allocations and desk loans', async () => {
    const reservations = {
      findMany: jest.fn().mockResolvedValue([{ id: 'a1' }]),
      count: jest.fn().mockResolvedValue(1),
    };
    const borrowings = {
      findMany: jest.fn().mockResolvedValue([{ id: 'loan-1' }]),
      count: jest.fn().mockResolvedValue(1),
    };
    const prisma = {
      library_reservations: reservations,
      library_borrowings: borrowings,
    };
    await listAllocationsPage(prisma as never, scope, {
      status: 'active',
      copy_id: 'c1',
      licence_id: 'lic-1',
    } as never);
    expect(reservations.findMany.mock.calls[0][0].where).toMatchObject({
      status: 'active',
      copy_id: 'c1',
      licence_id: 'lic-1',
      organization_id: 'school-1',
    });
    await listDeskLoansPage(prisma as never, scope, {
      open: true,
      copy_id: 'c1',
    } as never);
    expect(borrowings.findMany.mock.calls[0][0].where).toMatchObject({
      copy_id: 'c1',
      returned_date: null,
    });
    await listDeskLoansPage(prisma as never, scope, { open: false } as never);
    expect(borrowings.findMany.mock.calls[1][0].where.returned_date).toEqual({
      not: null,
    });
    expect(borrowings.findMany.mock.calls[1][0].where.copy_id).toEqual({
      not: null,
    });
    await listDeskLoansPage(prisma as never, scope, {} as never);
    expect(
      borrowings.findMany.mock.calls[2][0].where.returned_date,
    ).toBeUndefined();
  });
});
