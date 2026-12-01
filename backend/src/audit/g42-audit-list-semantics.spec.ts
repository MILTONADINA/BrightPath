import { Prisma } from '@prisma/client';
import {
  AuditSearchService,
  buildAuditSearchWhere,
} from './audit-search.service';
import { auditSearchBinding } from './audit-search-keyset.helper';
import {
  g42ForeignCursor,
  g42Id,
  g42ListContract,
  g42Micro,
  g42Prisma,
  g42Table,
  g42Time,
} from '../common/g42-list-semantics.spec-helper';
import { GrantListPostgresFixture } from '../auth/role-grants/role-grants-list.spec-helper';

/**
 * Order is `created_at DESC, id DESC` (dev order). The keyset SQL runs in the
 * repository's PostgreSQL-compatible runner, so the microsecond seek is real
 * `timestamptz` comparison; Prisma supplies only hydration and the count.
 */
g42ListContract('audit search', async () => {
  const row = (n: number) => ({
    id: g42Id(n),
    tenant_id: 't1',
    school_id: 's1',
    action: 'UPDATE',
    created_at: g42Micro(g42Time(n)),
  });
  const table = g42Table([2, 4, 6, 8, 10, 12].map(row));
  const pg = new GrantListPostgresFixture();
  pg.exec(
    'CREATE TABLE public.audit_logs (id UUID, tenant_id TEXT, school_id TEXT, action TEXT, created_at TIMESTAMPTZ);',
  );
  const insertRow = (n: number) => {
    const r = row(n);
    pg.prepare(
      'INSERT INTO public.audit_logs (id, tenant_id, school_id, action, created_at) VALUES (?,?,?,?,?)',
    ).run(r.id, r.tenant_id, r.school_id, r.action, r.created_at);
  };
  [2, 4, 6, 8, 10, 12].forEach(insertRow);
  const read = jest.fn((sql: Prisma.Sql) => {
    expect(sql.text).toContain('ORDER BY t.created_at DESC, t.id DESC');
    expect(sql.text).not.toContain('OFFSET');
    return Promise.resolve(
      pg
        .query(
          sql.text,
          sql.values.map((v) => (v instanceof Date ? v.toISOString() : v)),
        )
        .map((r) => ({ id: String(r.id), sort: String(r.sort) })),
    );
  });
  const prisma = await g42Prisma({
    audit_logs: table,
    schools: {
      findMany: jest.fn(
        async (args: { where: { organization_id: { in: string[] } } }) =>
          args.where.organization_id.in.map((id) => ({ id })),
      ),
    },
    $queryRaw: read,
  });
  const service = new AuditSearchService(prisma);
  const scope = { tenantId: 't1', operator: false, schoolIds: ['s1'] };
  const binding = auditSearchBinding(scope, buildAuditSearchWhere(scope, {}));
  return {
    order: 'desc',
    binding,
    foreignCursor: () =>
      g42ForeignCursor(binding, g42Id(4), g42Micro(g42Time(4))),
    read,
    insert: (n) => {
      table.rows.push(row(n));
      insertRow(n);
    },
    page: async (after, change, limit = 2) => {
      const out = await service.search(
        {
          tenantId: change === 'tenant' ? 't2' : 't1',
          operator: false,
          organizationIds: [change === 'school' ? 's2' : 's1'],
        },
        { limit, after, ...(change === 'filter' ? { action: 'DELETE' } : {}) },
      );
      return { ids: out.data.map((r) => r.id), cursor: out.meta.nextCursor };
    },
  };
});
