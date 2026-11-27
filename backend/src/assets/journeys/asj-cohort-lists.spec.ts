import { NotFoundException } from '@nestjs/common';
import { AssetJourneyReportsService } from './asj-reports.service';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';
import {
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';

const scoped = { tenant_id: TENANT, organization_id: SCHOOL };

describe('asset journey cohort list reads (maintenance, missing, advisories)', () => {
  beforeEach(() =>
    (resolveJourneyScope as jest.Mock).mockReset().mockResolvedValue(SCOPE),
  );

  it('maintenance cohort lists only ACTIVE out-of-service rows in scope and pages by id', async () => {
    const prisma = makeFakePrisma();
    prisma.maintenance_out_of_service.findMany.mockResolvedValue([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ]);
    const svc = new AssetJourneyReportsService(
      prisma as unknown as PrismaService,
    );
    const out = await svc.maintenance('actor', {
      organizationId: SCHOOL,
      limit: 2,
      cursor: 'x',
    } as never);
    expect(resolveJourneyScope).toHaveBeenCalledWith(
      prisma,
      'actor',
      'asset.report.view',
      SCHOOL,
    );
    expect(prisma.maintenance_out_of_service.findMany).toHaveBeenCalledWith({
      where: { ...scoped, state: 'ACTIVE', id: { gt: 'x' } },
      orderBy: { id: 'asc' },
      take: 3,
    });
    expect(out).toEqual({
      data: [{ id: 'a' }, { id: 'b' }],
      meta: { limit: 2, hasMore: true, nextCursor: 'b' },
    });
  });

  it('maintenance cohort without a cursor reports the last page', async () => {
    const prisma = makeFakePrisma();
    prisma.maintenance_out_of_service.findMany.mockResolvedValue([{ id: 'a' }]);
    const out = await new AssetJourneyReportsService(
      prisma as unknown as PrismaService,
    ).maintenance('actor', {
      organizationId: SCHOOL,
    } as never);
    expect(
      prisma.maintenance_out_of_service.findMany.mock.calls[0][0].where,
    ).toEqual({ ...scoped, state: 'ACTIVE' });
    expect(out.meta).toEqual({
      limit: expect.any(Number),
      hasMore: false,
      nextCursor: null,
    });
  });

  it('missing cohort lists applied LOST transitions only', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_assignment_transitions.findMany.mockResolvedValue([
      { id: 't1' },
      { id: 't2' },
    ]);
    const svc = new AssetJourneyReportsService(
      prisma as unknown as PrismaService,
    );
    const out = await svc.missing('actor', {
      organizationId: SCHOOL,
      limit: 1,
      cursor: 't0',
    } as never);
    const arg = prisma.asset_assignment_transitions.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      ...scoped,
      kind: 'LOST',
      outcome: 'APPLIED',
      id: { gt: 't0' },
    });
    expect(arg.take).toBe(2);
    expect(out).toEqual({
      data: [{ id: 't1' }],
      meta: { limit: 1, hasMore: true, nextCursor: 't1' },
    });

    prisma.asset_assignment_transitions.findMany.mockResolvedValue([]);
    const last = await svc.missing('actor', {
      organizationId: SCHOOL,
    } as never);
    expect(
      prisma.asset_assignment_transitions.findMany.mock.calls[1][0].where,
    ).not.toHaveProperty('id');
    expect(last.meta.hasMore).toBe(false);
    expect(last.meta.nextCursor).toBeNull();
  });

  it('a foreign school is refused before any cohort read', async () => {
    (resolveJourneyScope as jest.Mock).mockRejectedValue(
      new NotFoundException(),
    );
    const prisma = makeFakePrisma();
    const svc = new AssetJourneyReportsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      svc.missing('actor', { organizationId: 'other' } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      svc.maintenance('actor', { organizationId: 'other' } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.asset_assignment_transitions.findMany).not.toHaveBeenCalled();
    expect(prisma.maintenance_out_of_service.findMany).not.toHaveBeenCalled();
  });

  it('advisory list is newest-first within scope and pages backwards by id', async () => {
    const prisma = makeFakePrisma();
    prisma.stock_advisories.findMany.mockResolvedValue([
      { id: '9' },
      { id: '8' },
      { id: '7' },
    ]);
    const svc = new AssetJourneyAdvisoriesService(
      prisma as unknown as PrismaService,
    );
    const out = await svc.list('actor', SCHOOL, 2, 'z');
    expect(resolveJourneyScope).toHaveBeenCalledWith(
      prisma,
      'actor',
      'asset.advisory.view',
      SCHOOL,
    );
    expect(prisma.stock_advisories.findMany).toHaveBeenCalledWith({
      where: { ...scoped, id: { lt: 'z' } },
      orderBy: { id: 'desc' },
      take: 3,
    });
    expect(out).toEqual({
      data: [{ id: '9' }, { id: '8' }],
      meta: { limit: 2, hasMore: true, nextCursor: '8' },
    });

    prisma.stock_advisories.findMany.mockResolvedValue([]);
    const empty = await svc.list('actor', SCHOOL);
    expect(prisma.stock_advisories.findMany.mock.calls[1][0].where).toEqual(
      scoped,
    );
    expect(empty.meta).toEqual({
      limit: expect.any(Number),
      hasMore: false,
      nextCursor: null,
    });
  });
});
