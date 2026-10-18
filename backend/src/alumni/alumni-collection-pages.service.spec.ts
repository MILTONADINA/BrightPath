import { BadRequestException } from '@nestjs/common';
import { AlumniCollectionPagesService } from './alumni-collection-pages.service';

describe('AlumniCollectionPagesService', () => {
  const contributions = {
    findMany: jest.fn(),
    count: jest.fn(),
  };
  const events = { findMany: jest.fn(), count: jest.fn() };
  const prisma = {
    alumni_contributions: contributions,
    alumni_events: events,
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
  };
  const service = new AlumniCollectionPagesService(prisma as never);
  const scope = { tenantWide: false, organizationIds: ['school-a'] };

  beforeEach(() => jest.clearAllMocks());

  it('returns a bounded donation page with tenant + school scope and a cursor', async () => {
    contributions.findMany.mockResolvedValue([
      { id: 'd3', contribution_date: new Date('2026-03-03') },
      { id: 'd2', contribution_date: new Date('2026-03-02') },
      { id: 'd1', contribution_date: new Date('2026-03-01') },
    ]);
    contributions.count.mockResolvedValue(101);

    const page = await service.donations('tenant-a', scope, {
      limit: 2,
      year: 2026,
    });

    expect(page.data.map((row) => row.id)).toEqual(['d3', 'd2']);
    expect(page.meta).toMatchObject({ total: 101, limit: 2, hasMore: true });
    expect(page.meta.nextCursor).toEqual(expect.any(String));
    expect(contributions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-a',
          alumni: {
            is: {
              students: {
                is: { organization_id: { in: ['school-a'] } },
              },
            },
          },
          contribution_date: {
            gte: new Date('2026-01-01T00:00:00.000Z'),
            lt: new Date('2027-01-01T00:00:00.000Z'),
          },
        }),
        take: 3,
        orderBy: [{ contribution_date: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('rejects a malformed continuation rather than restarting at page one', async () => {
    await expect(
      service.events(
        'tenant-a',
        { tenantWide: true, organizationIds: [] },
        {
          limit: 100,
          after: 'not-a-cursor',
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(events.findMany).not.toHaveBeenCalled();
  });

  it('rejects a decoded continuation with an invalid date shape', async () => {
    const invalid = Buffer.from(
      JSON.stringify({ date: 'not-a-date', id: 'event-a' }),
    ).toString('base64url');

    await expect(
      service.events('tenant-a', scope, { after: invalid }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(events.findMany).not.toHaveBeenCalled();
  });

  it('applies a valid donation continuation and alumni filter', async () => {
    contributions.findMany
      .mockResolvedValueOnce([
        { id: 'd2', contribution_date: new Date('2026-03-02') },
        { id: 'd1', contribution_date: new Date('2026-03-01') },
      ])
      .mockResolvedValueOnce([]);
    contributions.count.mockResolvedValue(2);

    const first = await service.donations('tenant-a', scope, { limit: 1 });
    await service.donations('tenant-a', scope, {
      alumniId: '11111111-1111-4111-8111-111111111111',
      after: first.meta.nextCursor ?? undefined,
      limit: 1,
    });

    expect(contributions.findMany.mock.calls[1][0].where).toEqual({
      AND: [
        expect.objectContaining({
          tenant_id: 'tenant-a',
          alumni_id: '11111111-1111-4111-8111-111111111111',
        }),
        {
          OR: [
            { contribution_date: { lt: new Date('2026-03-02') } },
            {
              contribution_date: new Date('2026-03-02'),
              id: { lt: 'd2' },
            },
          ],
        },
      ],
    });
  });

  it('returns an upcoming event page and advances its ascending cursor', async () => {
    events.findMany
      .mockResolvedValueOnce([
        { id: 'e1', event_date: new Date('2026-09-01') },
        { id: 'e2', event_date: new Date('2026-09-02') },
      ])
      .mockResolvedValueOnce([]);
    events.count.mockResolvedValue(2);

    const first = await service.events('tenant-a', scope, {
      limit: 1,
      upcoming: true,
    });
    expect(first.meta).toMatchObject({ total: 2, limit: 1, hasMore: true });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(events.findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-a',
        event_date: { gte: expect.any(Date) },
      }),
    );
    expect(events.findMany.mock.calls[0][0].include).toEqual({
      _count: {
        select: {
          alumni_event_registrations: {
            where: {
              tenant_id: 'tenant-a',
              alumni: {
                is: {
                  tenant_id: 'tenant-a',
                  students: { is: { organization_id: { in: ['school-a'] } } },
                },
              },
            },
          },
        },
      },
    });

    await service.events('tenant-a', scope, {
      limit: 1,
      after: first.meta.nextCursor ?? undefined,
    });
    expect(events.findMany.mock.calls[1][0].where).toEqual({
      AND: [
        expect.objectContaining({ tenant_id: 'tenant-a' }),
        {
          OR: [
            { event_date: { gt: new Date('2026-09-01') } },
            { event_date: new Date('2026-09-01'), id: { gt: 'e1' } },
          ],
        },
      ],
    });
  });
});
