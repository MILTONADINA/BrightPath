import { Prisma } from '@prisma/client';
import { findInvitationPage } from './invitations-list-page.helper';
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
 * repository's PostgreSQL-compatible runner; Prisma supplies hydration and count.
 */
g42ListContract('invitations', async () => {
  const row = (n: number) => ({
    id: g42Id(n),
    tenant_id: 't1',
    organization_id: 's1',
    status: 'pending',
    created_at: g42Micro(g42Time(n)),
    updated_at: new Date(0),
  });
  const table = g42Table([2, 4, 6, 8, 10, 12].map(row));
  const pg = new GrantListPostgresFixture();
  pg.exec(
    'CREATE TABLE public.user_invitations_v2 (id UUID, tenant_id TEXT, organization_id TEXT, status TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ);',
  );
  const insertRow = (n: number) => {
    const r = row(n);
    pg.prepare(
      'INSERT INTO public.user_invitations_v2 (id, tenant_id, organization_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?)',
    ).run(
      r.id,
      r.tenant_id,
      r.organization_id,
      r.status,
      r.created_at,
      '2026-01-01T00:00:00Z',
    );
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
    user_invitations_v2: table,
    $queryRaw: read,
  });
  const partition = { tenantId: 't1', schoolIds: ['s1'] };
  const binding = {
    endpoint: 'GET /invitations',
    keyKind: 'timestamp-id' as const,
    ...partition,
    filter: {
      where: { tenant_id: 't1', organization_id: 's1', status: 'pending' },
      order: 'created_at:desc,id:desc',
    },
  };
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
    page: async (cursor, change, limit = 2) => {
      const tenantId = change === 'tenant' ? 't2' : 't1';
      const school = change === 'school' ? 's2' : 's1';
      const out = await findInvitationPage(
        prisma,
        {
          tenant_id: tenantId,
          organization_id: school,
          status: change === 'filter' ? 'accepted' : 'pending',
        },
        { cursor, limit },
        { tenantId, schoolIds: [school] },
      );
      return { ids: out.data.map((r) => r.id), cursor: out.meta.nextCursor };
    },
  };
});
