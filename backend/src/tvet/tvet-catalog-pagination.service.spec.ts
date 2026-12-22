import { TvetCompetencyService } from './tvet-competency.service';
import { TvetIndustryService } from './tvet-industry.service';
import { TvetTradesService } from './tvet-trades.service';
import { BadRequestException } from '@nestjs/common';

describe('TVET catalog keyset pagination', () => {
  const prisma = {
    competency_units: { findMany: jest.fn() },
    staff: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    industry_partners: { findMany: jest.fn() },
    attachment_placements: { findMany: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([]),
    trade_departments: { findMany: jest.fn() },
  };
  const competency = new TvetCompetencyService(prisma as never);
  const industry = new TvetIndustryService(prisma as never);
  const trades = new TvetTradesService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.staff.findFirst.mockResolvedValue(null);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  it('makes competency unit row 101 reachable with a deterministic tuple cursor', async () => {
    prisma.competency_units.findMany.mockResolvedValueOnce([
      { id: 'unit-a-tag', level: 1, unit_code: 'A-tag' },
      { id: 'unit-b-tag', level: 1, unit_code: 'B-tag' },
      { id: 'unit-overflow-tag', level: 2, unit_code: 'C-tag' },
    ]);

    const first = await competency.findAllCompetencyUnits('tenant-tag', {
      limit: 2,
    });

    expect(first.data).not.toHaveLength(0);
    expect(first.data.map((row) => row.id)).toEqual([
      'unit-a-tag',
      'unit-b-tag',
    ]);
    expect(first.meta).toMatchObject({ limit: 2, hasMore: true });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.competency_units.findMany.mock.calls[0][0]).toMatchObject({
      orderBy: [{ level: 'asc' }, { unit_code: 'asc' }, { id: 'asc' }],
      take: 3,
    });

    prisma.competency_units.findMany.mockResolvedValueOnce([]);
    await competency.findAllCompetencyUnits('tenant-tag', {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(prisma.competency_units.findMany.mock.calls[1][0].where.AND).toEqual(
      [
        {
          OR: [
            { level: { gt: 1 } },
            { level: 1, unit_code: { gt: 'B-tag' } },
            { level: 1, unit_code: 'B-tag', id: { gt: 'unit-b-tag' } },
          ],
        },
      ],
    );
  });

  it('makes industry partner row 101 reachable with a deterministic tuple cursor', async () => {
    prisma.industry_partners.findMany.mockResolvedValueOnce([
      { id: 'partner-a-tag', company_name: 'Alpha-tag', rating: null },
      { id: 'partner-b-tag', company_name: 'Beta-tag', rating: null },
      { id: 'partner-overflow-tag', company_name: 'Gamma-tag', rating: null },
    ]);

    const first = await industry.getPartners('tenant-tag', { limit: 2 });

    expect(first.data).not.toHaveLength(0);
    expect(first.data.map((row) => row.id)).toEqual([
      'partner-a-tag',
      'partner-b-tag',
    ]);
    expect(first.meta).toMatchObject({ limit: 2, hasMore: true });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.industry_partners.findMany.mock.calls[0][0]).toMatchObject({
      orderBy: [{ company_name: 'asc' }, { id: 'asc' }],
      take: 3,
    });

    prisma.industry_partners.findMany.mockResolvedValueOnce([]);
    await industry.getPartners('tenant-tag', {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(
      prisma.industry_partners.findMany.mock.calls[1][0].where.AND,
    ).toEqual([
      {
        OR: [
          { company_name: { gt: 'Beta-tag' } },
          { company_name: 'Beta-tag', id: { gt: 'partner-b-tag' } },
        ],
      },
    ]);
  });

  it('makes placement row 101 reachable with a deterministic tuple cursor', async () => {
    prisma.attachment_placements.findMany.mockResolvedValueOnce([
      { id: 'placement-a-tag', start_date: new Date('2026-08-03') },
      { id: 'placement-b-tag', start_date: new Date('2026-08-02') },
      { id: 'placement-overflow-tag', start_date: new Date('2026-08-01') },
    ]);

    const first = await industry.getPlacements('tenant-tag', undefined, {
      limit: 2,
    });

    expect(first.data).not.toHaveLength(0);
    expect(first.data.map((row) => row.id)).toEqual([
      'placement-a-tag',
      'placement-b-tag',
    ]);
    expect(first.meta).toMatchObject({ limit: 2, hasMore: true });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(
      prisma.attachment_placements.findMany.mock.calls[0][0],
    ).toMatchObject({
      orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
      take: 3,
    });

    prisma.attachment_placements.findMany.mockResolvedValueOnce([]);
    await industry.getPlacements('tenant-tag', undefined, {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(
      prisma.attachment_placements.findMany.mock.calls[1][0].where.AND,
    ).toEqual([
      {
        OR: [
          { start_date: { lt: new Date('2026-08-02') } },
          {
            start_date: new Date('2026-08-02'),
            id: { lt: 'placement-b-tag' },
          },
        ],
      },
    ]);
  });

  it('makes active trade row 101 reachable with a deterministic tuple cursor', async () => {
    prisma.trade_departments.findMany.mockResolvedValueOnce([
      { id: 'trade-a-tag', name: 'Alpha-tag' },
      { id: 'trade-b-tag', name: 'Beta-tag' },
      { id: 'trade-overflow-tag', name: 'Gamma-tag' },
    ]);

    const first = await trades.getTrades('tenant-tag', { limit: 2 });

    expect(first.data).not.toHaveLength(0);
    expect(first.data.map((row) => row.id)).toEqual([
      'trade-a-tag',
      'trade-b-tag',
    ]);
    expect(first.meta).toMatchObject({ limit: 2, hasMore: true });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.trade_departments.findMany.mock.calls[0][0]).toMatchObject({
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 3,
    });

    prisma.trade_departments.findMany.mockResolvedValueOnce([]);
    await trades.getTrades('tenant-tag', {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(
      prisma.trade_departments.findMany.mock.calls[1][0].where.AND,
    ).toEqual([
      {
        OR: [
          { name: { gt: 'Beta-tag' } },
          { name: 'Beta-tag', id: { gt: 'trade-b-tag' } },
        ],
      },
    ]);
  });

  it('preserves exact complete pages and marks each endpoint terminal', async () => {
    prisma.competency_units.findMany.mockResolvedValueOnce([
      { id: 'unit-one-tag', level: 1, unit_code: 'A-tag' },
      { id: 'unit-two-tag', level: 1, unit_code: 'B-tag' },
    ]);
    prisma.industry_partners.findMany.mockResolvedValueOnce([
      { id: 'partner-one-tag', company_name: 'A-tag', rating: null },
      { id: 'partner-two-tag', company_name: 'B-tag', rating: null },
    ]);
    prisma.attachment_placements.findMany.mockResolvedValueOnce([
      { id: 'placement-one-tag', start_date: new Date('2026-08-02') },
      { id: 'placement-two-tag', start_date: new Date('2026-08-01') },
    ]);
    prisma.trade_departments.findMany.mockResolvedValueOnce([
      { id: 'trade-one-tag', name: 'A-tag' },
      { id: 'trade-two-tag', name: 'B-tag' },
    ]);

    const pages = await Promise.all([
      competency.findAllCompetencyUnits('tenant-tag', { limit: 2 }),
      industry.getPartners('tenant-tag', { limit: 2 }),
      industry.getPlacements('tenant-tag', undefined, { limit: 2 }),
      trades.getTrades('tenant-tag', { limit: 2 }),
    ]);

    expect(Array.from(pages).length).toBeGreaterThan(0);
    for (const page of pages) {
      expect(page.data).not.toHaveLength(0);
      expect(page.data).toHaveLength(2);
      expect(page.meta).toEqual({
        limit: 2,
        hasMore: false,
        nextCursor: null,
      });
    }
  });

  it('rejects a malformed or cross-catalog cursor instead of repeating page one', async () => {
    await expect(
      trades.getTrades('tenant-tag', { after: 'not-a-cursor' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.trade_departments.findMany).not.toHaveBeenCalled();
  });
});
