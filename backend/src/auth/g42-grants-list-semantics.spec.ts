import { Prisma } from '@prisma/client';
import {
  g42ForeignCursor,
  g42Id,
  g42ListContract,
  g42Micro,
  g42Prisma,
  g42Table,
  g42Time,
} from '../common/g42-list-semantics.spec-helper';
import { createPrismaGrantStore } from './principal-grant.store';
import { listPrincipalGrantPage } from './principal-grant-list-page.helper';
import { listRoleGrants } from './role-grants/role-grant-list-helper';
import { GrantListPostgresFixture } from './role-grants/role-grants-list.spec-helper';

jest.setTimeout(120000);
const tenant = g42Id(1001),
  school = g42Id(1002),
  actorId = g42Id(1003),
  person = g42Id(1004);
const actor = {
  tenantId: tenant,
  principalId: actorId,
  impersonated: false,
  mfaVerified: true,
};
g42ListContract('access grants', async () => {
  const row = (n: number) => ({
    id: g42Id(n),
    tenant_id: tenant,
    organization_id: school,
    principal_id: person,
    scope_kind: 'SCHOOL',
  });
  const table = g42Table([2, 4, 6, 8, 10, 12].map(row));
  const prisma = await g42Prisma({ access_grants: table });
  const store = createPrismaGrantStore(prisma);
  return {
    binding: {
      endpoint: 'GET /access/grants',
      keyKind: 'id',
      tenantId: tenant,
      schoolIds: [school],
      filter: { principalId: person, actorId, order: 'id:asc' },
    },
    read: table.findMany,
    insert: (n) => {
      table.rows.push(row(n));
    },
    page: async (cursor, change, limit = 2) => {
      const out = await listPrincipalGrantPage(
        store,
        { ...actor, tenantId: change === 'tenant' ? g42Id(2001) : tenant },
        {
          organization_id: change === 'school' ? g42Id(2002) : school,
          principal_id: change === 'filter' ? g42Id(2004) : person,
          cursor,
          limit,
        },
      );
      return { ids: out.items.map((r) => r.id), cursor: out.next_cursor };
    },
  };
});
function date(value: unknown): Date {
  if (typeof value !== 'string')
    throw new Error('Expected PostgreSQL timestamp');
  return new Date(value);
}
g42ListContract('role grants (actual PostgreSQL predicate)', async () => {
  const db = new GrantListPostgresFixture();
  db.exec(`CREATE TABLE public.access_grants (id UUID, tenant_id UUID, organization_id UUID, principal_id UUID, role TEXT, scope_kind TEXT, status TEXT, effective_from TIMESTAMPTZ, effective_to TIMESTAMPTZ, granted_by UUID, created_at TIMESTAMPTZ, operations TEXT[]);
    CREATE TABLE public.access_grant_revocations (id TEXT, tenant_id UUID, organization_id UUID, grant_id UUID, revoked_at TIMESTAMPTZ, reason TEXT);
    CREATE TABLE public.organizations (id UUID, tenant_id UUID, type TEXT, is_active BOOLEAN, archived_at TIMESTAMPTZ);
    CREATE TABLE public.profiles (id UUID, tenant_id UUID, full_name TEXT);
    INSERT INTO public.organizations VALUES ('${school}','${tenant}','school',true,NULL);`);
  const insert = (n: number, principal = person, role = 'teacher') =>
    db
      .prepare(
        'INSERT INTO public.access_grants VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      )
      .run(
        g42Id(n),
        tenant,
        school,
        principal,
        role,
        'SCHOOL',
        'ACTIVE',
        '2026-01-01T00:00:00Z',
        null,
        actorId,
        g42Micro(g42Time(n)),
        [],
      );
  insert(9999, actorId, 'school_administrator');
  [2, 4, 6, 8, 10, 12].forEach((n) => insert(n));
  const read = jest.fn((query: Prisma.Sql) => {
    expect(query.text).toContain('ORDER BY g.created_at DESC, g.id DESC LIMIT');
    expect(query.text).not.toContain('OFFSET');
    const size = query.values.at(-1);
    expect(size).toBeLessThanOrEqual(101);
    return Promise.resolve(
      db
        .query(
          query.text,
          query.values.map((v) => (v instanceof Date ? v.toISOString() : v)),
        )
        .map((r) => ({
          ...r,
          effective_from: date(r.effective_from),
          effective_to: r.effective_to ? date(r.effective_to) : null,
          granted_at: date(r.granted_at),
          revoked_at: r.revoked_at ? date(r.revoked_at) : null,
        })),
    );
  });
  const tx = {
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: read,
  };
  const prisma = await g42Prisma({
    $transaction: (fn: (value: object) => Promise<unknown>) => fn(tx),
  });
  return {
    order: 'desc',
    binding: {
      endpoint: 'GET /access/role-grants',
      keyKind: 'timestamp-id',
      tenantId: tenant,
      schoolIds: [school],
      filter: {
        principalId: person,
        status: 'active',
        actorId,
        order: 'created_at:desc,id:desc',
      },
    },
    foreignCursor: () =>
      g42ForeignCursor(
        {
          endpoint: 'GET /access/role-grants',
          keyKind: 'timestamp-id',
          tenantId: tenant,
          schoolIds: [school],
          filter: {
            principalId: person,
            status: 'active',
            actorId,
            order: 'created_at:desc,id:desc',
          },
        },
        g42Id(4),
        g42Micro(g42Time(4)),
      ),
    read,
    insert: (n) => insert(n),
    page: async (cursor, change, limit = 2) => {
      const out = await listRoleGrants(
        prisma,
        { ...actor, tenantId: change === 'tenant' ? g42Id(2001) : tenant },
        {
          principalId: person,
          schoolId: change === 'school' ? g42Id(2002) : school,
          status: change === 'filter' ? 'revoked' : 'active',
          cursor,
          limit,
        },
        new Date('2026-11-30T00:00:00Z'),
      );
      return { ids: out.data.map((r) => r.id), cursor: out.meta.nextCursor };
    },
  };
});
