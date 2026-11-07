import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { listScopedRiskAlertWindow } from './analytics-risk-alerts-page.helper';

const ANCHOR_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

const alert = (id: string, student_id: string) => ({
  id,
  student_id,
  alert_type: 'attendance',
  severity: 'high',
  description: null,
  is_acknowledged: false,
  is_resolved: false,
  created_at: new Date('2026-01-01T00:00:00Z'),
  acknowledged_at: null,
  resolved_at: null,
});

const schoolScope = (ids: string[]): AnalyticsAccessContext => ({
  tenantId: 't1',
  userId: 'u1',
  authorizedRoleRows: [],
  organizationScope: { tenantWide: false, organizationIds: ids },
});

const decodeCursorId = (cursor: string | null): string | undefined =>
  (
    JSON.parse(Buffer.from(cursor ?? '', 'base64url').toString('utf8')) as {
      id: string;
    }
  ).id;

describe('listScopedRiskAlertWindow', () => {
  let prisma: {
    risk_alerts: { findMany: jest.Mock; findFirst: jest.Mock };
    students: { findMany: jest.Mock };
  };
  const run = (
    context?: AnalyticsAccessContext,
    query?: { limit?: number; after?: string },
    filters: { status?: string; severity?: string } = {},
  ) =>
    listScopedRiskAlertWindow(
      prisma as unknown as PrismaService,
      't1',
      filters,
      context,
      query,
    );

  beforeEach(() => {
    prisma = {
      risk_alerts: { findMany: jest.fn(), findFirst: jest.fn() },
      students: { findMany: jest.fn().mockResolvedValue([]) },
    };
  });

  it('applies the students organization predicate to the page query for a school-scoped actor', async () => {
    prisma.risk_alerts.findMany.mockResolvedValue([]);
    await run(schoolScope(['school-a']));
    expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          students: { organization_id: { in: ['school-a'] } },
        }),
      }),
    );
  });

  it('returns no rows and no cursor when the scoped query finds nothing visible', async () => {
    prisma.risk_alerts.findMany.mockResolvedValue([]);
    const window = await run(schoolScope(['school-a']), { limit: 1 });
    expect(prisma.risk_alerts.findMany).toHaveBeenCalledTimes(1);
    expect(window.rows).toEqual([]);
    expect(window.meta).toEqual({ limit: 1, hasMore: false, nextCursor: null });
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('names a nextCursor that decodes only to an id from the returned rows', async () => {
    prisma.risk_alerts.findMany.mockResolvedValue([
      alert('a1', 's1'),
      alert('a2', 's2'),
    ]);
    prisma.students.findMany.mockResolvedValue([
      { id: 's1', first_name: 'Ada', last_name: 'Lovelace' },
    ]);
    const window = await run(schoolScope(['school-a']), { limit: 1 });
    expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2 }),
    );
    expect(window.rows.map((r) => r.id)).toEqual(['a1']);
    expect(window.meta.hasMore).toBe(true);
    expect(decodeCursorId(window.meta.nextCursor)).toBe('a1');
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { in: ['s1'] } }),
      }),
    );
  });

  it('rejects an out-of-scope anchor like a malformed one', async () => {
    prisma.risk_alerts.findFirst.mockResolvedValue(null);
    const after = encodeCreatedAtCursor({ id: ANCHOR_ID, created_at: null });
    await expect(run(schoolScope(['school-a']), { after })).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.risk_alerts.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          id: ANCHOR_ID,
          students: { organization_id: { in: ['school-a'] } },
        }),
      }),
    );
    expect(prisma.risk_alerts.findMany).not.toHaveBeenCalled();
  });

  it('resumes from an in-scope anchor that no longer matches the status filter', async () => {
    // An alert acknowledged while the caller pages the "new" list is still a
    // valid position: the anchor check is authority-only, the page is filtered.
    prisma.risk_alerts.findFirst.mockResolvedValue({ id: ANCHOR_ID });
    prisma.risk_alerts.findMany.mockResolvedValue([]);
    const after = encodeCreatedAtCursor({ id: ANCHOR_ID, created_at: null });
    await run(
      schoolScope(['school-a']),
      { after },
      { status: 'new', severity: 'high' },
    );
    const anchorWhere = prisma.risk_alerts.findFirst.mock.calls[0][0].where;
    expect(anchorWhere).toEqual({
      tenant_id: 't1',
      id: ANCHOR_ID,
      students: { organization_id: { in: ['school-a'] } },
    });
    expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          is_acknowledged: { not: true },
          severity: 'high',
          students: { organization_id: { in: ['school-a'] } },
        }),
      }),
    );
  });

  it('applies no students predicate for a tenant-wide actor', async () => {
    prisma.risk_alerts.findMany.mockResolvedValue([]);
    await run({
      tenantId: 't1',
      userId: 'u1',
      authorizedRoleRows: [],
      organizationScope: { tenantWide: true, organizationIds: [] },
    });
    const arg = prisma.risk_alerts.findMany.mock.calls[0][0];
    expect(arg.where).not.toHaveProperty('students');
  });
});
