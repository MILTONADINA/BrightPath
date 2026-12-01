import {
  GrantListPostgresFixture,
  fixtureId as uuid,
} from './role-grants-list.spec-helper';

jest.setTimeout(60000);
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { listRoleGrants } from './role-grant-list-helper';
import { RoleGrantListQueryDto } from './dto/role-grant-list.dto';
import { RoleGrantsController } from './role-grants.controller';
import { RoleGrantsService } from './role-grants.service';
import { resetPurposeKeysForTest } from '../../common/purpose-keys.helper';
import { LIST_CURSOR_PATTERN } from '../../common/bound-list-cursor.helper';

const now = new Date('2026-11-19T12:00:00.000Z');
const old = new Date('2026-11-18T12:00:00.000Z');
const future = new Date('2026-11-20T12:00:00.000Z');
const actor = {
  tenantId: uuid('tenant-a'),
  principalId: uuid('admin'),
  impersonated: false,
};

// Cursors are MAC-protected under the LIST_CURSOR purpose key (test-only root, built at run time).
const savedRoot = process.env.ENCRYPTION_KEY;
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'synthetic-cursor-key-'.padEnd(32, 'x');
  resetPurposeKeysForTest();
});
afterAll(() => {
  if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = savedRoot;
  resetPurposeKeysForTest();
});

describe('role grant list scoped relational query', () => {
  let db: GrantListPostgresFixture;
  let prisma: any;
  let queries: any[];
  function grant(
    id: string,
    tenant = 'tenant-a',
    school = 'school-a',
    principal = 'person',
    role = 'teacher',
    from = old,
    to: Date | null = null,
  ) {
    db.prepare(
      'INSERT INTO public.access_grants VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    ).run(
      uuid(id),
      uuid(tenant),
      uuid(school),
      uuid(principal),
      role,
      'SCHOOL',
      'ACTIVE',
      from.toISOString(),
      to?.toISOString() ?? null,
      uuid('admin'),
      old.toISOString(),
      ['BP-GRADE-DRAFT-001'],
    );
  }
  function revoke(id: string, tenant = 'tenant-a', school = 'school-a') {
    db.prepare(
      'INSERT INTO public.access_grant_revocations VALUES (?,?,?,?,?,?)',
    ).run(
      `rev-${id}`,
      uuid(tenant),
      uuid(school),
      uuid(id),
      now.toISOString(),
      'Duty ended',
    );
  }
  beforeEach(() => {
    db = new GrantListPostgresFixture();
    db.exec(`CREATE TABLE public.access_grants (id UUID, tenant_id UUID, organization_id UUID, principal_id UUID,
        role TEXT, scope_kind TEXT, status TEXT, effective_from TIMESTAMPTZ, effective_to TIMESTAMPTZ, granted_by UUID, created_at TIMESTAMPTZ, operations TEXT[]);
      CREATE TABLE public.access_grant_revocations (id TEXT, tenant_id UUID, organization_id UUID, grant_id UUID, revoked_at TIMESTAMPTZ, reason TEXT);
      CREATE TABLE public.organizations (id UUID, tenant_id UUID, type TEXT, is_active BOOLEAN, archived_at TIMESTAMPTZ);
      CREATE TABLE public.profiles (id UUID, tenant_id UUID, full_name TEXT);
      INSERT INTO public.organizations VALUES ('${uuid('school-a')}','${uuid('tenant-a')}','school',true,NULL),
        ('${uuid('sibling')}','${uuid('tenant-a')}','school',true,NULL),('${uuid('foreign')}','${uuid('tenant-b')}','school',true,NULL);
      INSERT INTO public.profiles VALUES ('${uuid('person')}','${uuid('tenant-a')}','Person A'),('${uuid('admin')}','${uuid('tenant-a')}','Grantor A');`);
    queries = [];
    const tx = {
      // The closed platform authority resolver sees no platform grant in these school tests.
      access_grants: { findMany: jest.fn(async () => []) },
      $queryRaw: jest.fn(async (query: any) => {
        queries.push(query);
        const text = query.text;
        const values = query.values.map((value: unknown) =>
          value instanceof Date ? value.toISOString() : value,
        );
        return db.query(text, values).map((row: any) => {
          if ('total' in row) return row;
          return {
            ...row,
            granted_by: row.granted_by,
            operations: row.operations,
            effective_from: new Date(row.effective_from),
            effective_to: row.effective_to ? new Date(row.effective_to) : null,
            granted_at: new Date(row.granted_at),
            revoked_at: row.revoked_at ? new Date(row.revoked_at) : null,
          };
        });
      }),
    };
    prisma = { $transaction: jest.fn(async (callback) => callback(tx)) };
    grant(
      'admin-grant',
      'tenant-a',
      'school-a',
      'admin',
      'school_administrator',
    );
    grant('visible');
    grant('sibling-secret', 'tenant-a', 'sibling');
    grant('tenant-secret', 'tenant-b', 'foreign');
  });
  const list = (query: RoleGrantListQueryDto = {}) =>
    listRoleGrants(prisma, actor, query, now);

  it('excludes another tenant and a sibling school before counting and paging', async () => {
    const result = await list();
    expect(result.data.map((row) => row.id).sort()).toEqual(
      [uuid('admin-grant'), uuid('visible')].sort(),
    );
    expect(result.data).toHaveLength(2);
    expect(result.meta).toMatchObject({ hasMore: false, nextCursor: null });
    expect(result.data.find((row) => row.id === uuid('visible'))).toMatchObject(
      {
        principal_id: uuid('person'),
        principal_display_name: 'Person A',
        school_id: uuid('school-a'),
        granted_by: { id: uuid('admin'), display_name: 'Grantor A' },
        effective_from: old.toISOString(),
        effective_to: null,
        granted_at: old.toISOString(),
        revoked_at: null,
        state: 'ACTIVE',
      },
    );
  });
  it('includes the exact tenantless platform grantor provenance, without exposing unrelated profiles', async () => {
    db.prepare('INSERT INTO public.profiles VALUES (?,NULL,?)').run(
      uuid('platform'),
      'Platform Grantor',
    );
    db.prepare('INSERT INTO public.profiles VALUES (?,NULL,?)').run(
      uuid('unrelated'),
      'Unrelated Operator',
    );
    db.prepare(
      'UPDATE public.access_grants SET granted_by = ? WHERE id = ?',
    ).run(uuid('platform'), uuid('visible'));
    const result = await list({ principalId: uuid('person') });
    expect(result.data).toHaveLength(1);
    expect(result.data[0].granted_by).toEqual({
      id: uuid('platform'),
      display_name: 'Platform Grantor',
    });
    expect(JSON.stringify(result)).not.toContain('Unrelated Operator');
  });
  it('recognizes additional granted schools but not a role label or principal profile alone', async () => {
    grant(
      'second-admin',
      'tenant-a',
      'sibling',
      'admin',
      'school_administrator',
    );
    expect((await list()).data.map((row) => row.id)).toContain(
      uuid('sibling-secret'),
    );
    revoke('admin-grant');
    revoke('second-admin', 'tenant-a', 'sibling');
    expect((await list()).data).toEqual([]);
  });
  it('revoked, expired and scheduled authority never exposes a school', async () => {
    for (const clause of [
      "effective_to = '2026-11-18T00:00:00.000Z'",
      "effective_from = '2026-11-20T00:00:00.000Z'",
      "status = 'INACTIVE'",
    ]) {
      db.exec(
        `UPDATE public.access_grants SET effective_to = NULL, effective_from = '${old.toISOString()}', status = 'ACTIVE' WHERE id = '${uuid('admin-grant')}'`,
      );
      db.exec(
        `UPDATE public.access_grants SET ${clause} WHERE id = '${uuid('admin-grant')}'`,
      );
      expect((await list()).data).toEqual([]);
    }
  });
  it('filters principal and preserves revocation provenance with revoked/all filters', async () => {
    revoke('visible');
    expect((await list({ principalId: uuid('person') })).data).toEqual([]);
    const revoked = await list({
      principalId: uuid('person'),
      status: 'revoked',
    });
    expect(revoked.data).toHaveLength(1);
    expect(revoked.data[0]).toMatchObject({
      id: uuid('visible'),
      state: 'REVOKED',
      revoked_at: now.toISOString(),
      revocation_reason: 'Duty ended',
    });
    expect((await list({ status: 'all' })).data).toHaveLength(2);
  });
  it('active excludes expired and scheduled rows; all retains their inactive state', async () => {
    grant('expired', 'tenant-a', 'school-a', 'person', 'teacher', old, old);
    grant('scheduled', 'tenant-a', 'school-a', 'person', 'teacher', future);
    expect((await list()).data).toHaveLength(2);
    const all = await list({ status: 'all' });
    expect(
      all.data
        .filter((row) => row.state === 'INACTIVE')
        .map((row) => row.id)
        .sort(),
    ).toEqual([uuid('expired'), uuid('scheduled')].sort());
  });
  it('caps service pagination at 100, walks cursor pages and counts only scoped results', async () => {
    for (let i = 0; i < 105; i++) grant(`g-${String(i).padStart(3, '0')}`);
    const first = await list({ limit: 1000 });
    const second = await list({
      limit: 100,
      cursor: first.meta.nextCursor ?? undefined,
    });
    expect(first.data).toHaveLength(100);
    expect(first.meta).toEqual({
      pagination: 'LIVE_KEYSET',
      nextCursor: expect.stringMatching(LIST_CURSOR_PATTERN),
      limit: 100,
      hasMore: true,
    });
    expect(second.data).toHaveLength(7);
    expect(second.meta).toMatchObject({ hasMore: false, nextCursor: null });
    expect(
      new Set([...first.data, ...second.data].map((row) => row.id)).size,
    ).toBe(107);
    expect(
      queries.every((query) => query.values.includes(uuid('tenant-a'))),
    ).toBe(true);
  });
  it('refuses impersonation before database access', async () => {
    await expect(
      listRoleGrants(prisma, { ...actor, impersonated: true }, {}, now),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('delegates the read route through the verified tenant actor', async () => {
    const service = new RoleGrantsService(prisma);
    const controller = new RoleGrantsController(service);
    const result = await controller.list(
      { user: { tenant_id: uuid('tenant-a'), sub: uuid('admin') } } as never,
      { status: 'all' },
    );
    expect(result.data).toHaveLength(2);
  });
});

describe('role grant list query validation', () => {
  it.each([
    { limit: '101' },
    { limit: '0' },
    { page: '0' },
    { page: '100001' },
    { principalId: 'invalid' },
    { status: 'pending' },
    { limit: '1.5' },
  ])('rejects invalid query %j', (query) => {
    // The global pipe runs whitelist + forbidNonWhitelisted, so an offset `page` is an unknown field.
    expect(
      validateSync(plainToInstance(RoleGrantListQueryDto, query), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }).length,
    ).toBeGreaterThan(0);
  });
  it('transforms limit and defaults status to active', () => {
    const query = plainToInstance(RoleGrantListQueryDto, {
      limit: '100',
      principalId: '00000000-0000-4000-8000-000000000001',
    });
    expect(validateSync(query)).toEqual([]);
    expect(query).toMatchObject({ limit: 100, status: 'active' });
  });
});
