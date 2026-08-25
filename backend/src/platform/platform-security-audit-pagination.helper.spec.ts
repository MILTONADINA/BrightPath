import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  encodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { listSecurityAuditPage } from './platform-security-audit-pagination.helper';

type AuditRow = {
  id: string;
  action: string;
  created_at: Date | null;
};

function uuid(index: number) {
  return `00000000-0000-0000-0000-${index.toString(16).padStart(12, '0')}`;
}

function rawAuditHarness(rows: AuditRow[]) {
  const queryRaw = jest.fn(async (query: Prisma.Sql | TemplateStringsArray) => {
    if (Array.isArray(query)) return [{ total: BigInt(rows.length) }];

    const statement = query as Prisma.Sql;
    const take = statement.values.at(-1) as number;
    const cursorId = statement.values.find(
      (value): value is string => typeof value === 'string',
    );
    const cursorIndex = cursorId
      ? rows.findIndex((row) => row.id === cursorId)
      : 0;
    if (cursorIndex < 0) return [];

    const inclusive = statement.sql.includes('<=');
    return rows.slice(
      cursorIndex + (cursorId && !inclusive ? 1 : 0),
      cursorIndex + (cursorId && !inclusive ? 1 : 0) + take,
    );
  });
  return {
    prisma: {
      $queryRaw: queryRaw,
      audit_log_entries: {
        findMany: jest.fn(),
        count: jest.fn(),
      },
    } as any,
    queryRaw,
  };
}

describe('platform security-audit raw keyset pagination', () => {
  const logger = { error: jest.fn() } as unknown as Logger;

  beforeEach(() => jest.clearAllMocks());

  it('returns all 101 tagged events and includes the v3 boundary exactly once', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      id: uuid(101 - index),
      action: `tagged-audit-${index + 1}`,
      created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, 0, 101 - index)),
    }));
    const { prisma } = rawAuditHarness(rows);
    const collected: AuditRow[] = [];
    let after: string | undefined;

    do {
      const page = await listSecurityAuditPage(prisma, logger, 100, after);
      collected.push(...(page.data as AuditRow[]));
      after = page.meta.hasMore ? page.meta.nextCursor! : undefined;
    } while (after);

    expect(collected).toHaveLength(101);
    expect(collected.map((row) => row.action)).toEqual(
      rows.map((row) => row.action),
    );
    expect(
      collected.filter((row) => row.action === 'tagged-audit-101'),
    ).toHaveLength(1);
    expect(new Set(collected.map((row) => row.id)).size).toBe(101);
  });

  it('keeps a legacy last-returned cursor exclusive', async () => {
    const rows = ['returned-boundary', 'first-unreturned'].map(
      (action, index) => ({
        id: uuid(2 - index),
        action,
        created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, 0, 2 - index)),
      }),
    );
    const { prisma, queryRaw } = rawAuditHarness(rows);
    const legacy = encodeCreatedAtCursor(rows[0]);

    const page = await listSecurityAuditPage(prisma, logger, 100, legacy);

    expect(page.data).toHaveLength(1);
    expect((page.data as AuditRow[]).map((row) => row.action)).toEqual([
      'first-unreturned',
    ]);
    expect((queryRaw.mock.calls[0][0] as Prisma.Sql).sql).not.toContain('<=');
  });

  it('uses the inclusive boundary for both nullable and non-null v3 tuples', async () => {
    const rows = [
      { id: uuid(2), action: 'returned', created_at: null },
      { id: uuid(1), action: 'nullable-boundary', created_at: null },
    ];
    const cursor = toCursorPage(rows, 1, rows.length).meta.nextCursor!;
    const { prisma, queryRaw } = rawAuditHarness(rows);

    const page = await listSecurityAuditPage(prisma, logger, 1, cursor);

    expect(page.data).toHaveLength(1);
    expect((page.data as AuditRow[]).map((row) => row.action)).toEqual([
      'nullable-boundary',
    ]);
    const sql = (queryRaw.mock.calls[0][0] as Prisma.Sql).sql;
    expect(sql).toContain('sae.id <= cursor_row.id');
    expect(sql).toContain('<= (cursor_row.created_at, cursor_row.id)');
  });

  it('queries the canonical security-event ledger and preserves its classifications', async () => {
    const { prisma, queryRaw } = rawAuditHarness([]);

    await listSecurityAuditPage(prisma, logger, 25);

    const sql = (queryRaw.mock.calls[0][0] as Prisma.Sql).sql;
    expect(sql).toContain('FROM security_audit_events AS sae');
    expect(sql).toContain('sae.event_type');
    expect(sql).toContain('sae.severity');
    expect(sql).not.toContain('FROM audit_logs');
  });
});
