import { readTenantAuditLogsPage } from './audit-logs-read.helper';
import { PrismaService } from '../prisma/prisma.service';

describe('readTenantAuditLogsPage', () => {
  const findMany = jest.fn();
  const prisma = {
    audit_logs: { findMany },
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('trims the sentinel row and reports a following page', async () => {
    findMany.mockResolvedValue([
      { id: 'one' },
      { id: 'two' },
      { id: 'sentinel' },
    ]);

    const result = await readTenantAuditLogsPage(prisma, 'tenant-1', {
      limit: 2,
      page: 3,
    });

    expect(result).toEqual({
      data: [{ id: 'one' }, { id: 'two' }],
      meta: { page: 3, limit: 2, hasMore: true },
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 4, take: 3 }),
    );
  });

  it('keeps an ISO timestamp upper bound exact', async () => {
    findMany.mockResolvedValue([]);

    await readTenantAuditLogsPage(
      prisma,
      'tenant-1',
      {
        dateTo: '2026-07-31T12:30:00.000Z',
      },
      { tenantWide: true, organizationIds: [] },
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          // Feature 78 FR-010: tenant audit reads return authoritative facts only.
          fact_class: 'AUTHORITATIVE',
          created_at: {
            lte: new Date('2026-07-31T12:30:00.000Z'),
          },
        },
      }),
    );
  });

  it('defaults invalid direct-call pagination defensively', async () => {
    findMany.mockResolvedValue([]);

    const result = await readTenantAuditLogsPage(prisma, 'tenant-1', {
      limit: 0,
      page: 0,
    });

    expect(result.meta).toEqual({ page: 1, limit: 100, hasMore: false });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 101 }),
    );
  });
});
