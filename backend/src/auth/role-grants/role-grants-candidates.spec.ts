import {
  type INestApplication,
  type ExecutionContext,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { RoleGrantsController } from './role-grants.controller';
import { RoleGrantsService } from './role-grants.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../supabase.guard';
import type { RoleGrantRow } from './role-grant.resolver';
import {
  GrantListPostgresFixture,
  fixtureId,
} from './role-grants-list.spec-helper';

// DTO validation requires RFC UUID version/variant bits, not just UUID-shaped hex.
function id(name: string): string {
  const raw = fixtureId(name);
  return `${raw.slice(0, 14)}4${raw.slice(15, 19)}8${raw.slice(20)}`;
}

jest.setTimeout(60000);
const tenant = id('tenant-a');
const school = id('school-a');
const actor = id('admin');
const endpoint = '/access/role-grants/candidates';

describe('GET role grant candidates scoped relational endpoint', () => {
  let app: INestApplication;
  let db: GrantListPostgresFixture;
  let impersonated = false;
  const platformGrants = jest.fn(
    async (_query: {
      where: Record<string, unknown>;
    }): Promise<RoleGrantRow[]> => [],
  );
  const queryRaw = jest.fn(async (sql: Prisma.Sql) =>
    db.query(
      sql.text,
      sql.values.map((value: unknown) =>
        value instanceof Date ? value.toISOString() : value,
      ),
    ),
  );
  const transaction = jest.fn(async (fn) =>
    fn({
      access_grants: { findMany: platformGrants },
      $queryRaw: queryRaw,
      platform_grant_revocations: { findMany: async () => [] },
      profiles: {
        findMany: async () => [
          { id: actor, status: 'active', archived_at: null },
        ],
      },
    }),
  );

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [RoleGrantsController],
      providers: [
        RoleGrantsService,
        { provide: PrismaService, useValue: { $transaction: transaction } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = {
            sub: actor,
            tenant_id: tenant,
            ...(impersonated ? { actorSub: id('operator') } : {}),
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    impersonated = false;
    platformGrants.mockResolvedValue([]);
    db = new GrantListPostgresFixture();
    db.exec(`CREATE TABLE public.profiles (id UUID, tenant_id UUID, full_name TEXT, status TEXT, archived_at TIMESTAMPTZ);
      CREATE TABLE public.organizations (id UUID, tenant_id UUID, type TEXT, is_active BOOLEAN, archived_at TIMESTAMPTZ);
      CREATE TABLE public.access_grants (id UUID, tenant_id UUID, organization_id UUID, principal_id UUID,
        role TEXT, scope_kind TEXT, status TEXT, effective_from TIMESTAMPTZ, effective_to TIMESTAMPTZ);
      CREATE TABLE public.access_grant_revocations (tenant_id UUID, organization_id UUID, grant_id UUID);
      INSERT INTO public.organizations VALUES ('${school}','${tenant}','school',true,NULL),
        ('${id('sibling')}','${tenant}','school',true,NULL), ('${id('foreign')}','${id('tenant-b')}','school',true,NULL);
      INSERT INTO public.access_grants VALUES ('${id('authority')}','${tenant}','${school}','${actor}',
        'school_administrator','SCHOOL','ACTIVE','2020-01-01',NULL);`);
    for (const [name, scope, status, archived] of [
      ['Alice', tenant, 'active', null],
      ['Bob', tenant, 'active', null],
      ['Foreign secret', id('tenant-b'), 'active', null],
      ['Identity secret', null, 'active', null],
      ['Disabled', tenant, 'disabled', null],
      ['Archived', tenant, 'active', '2020-01-01'],
    ])
      db.prepare('INSERT INTO public.profiles VALUES (?,?,?,?,?)').run(
        id(String(name)),
        scope,
        name,
        status,
        archived,
      );
  });
  const get = (query: Record<string, string | number> = {}) =>
    request(app.getHttpServer())
      .get(endpoint)
      .query({ schoolId: school, ...query });

  it('tenant predicate excludes foreign and tenantless active principals before count and page', async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [
        { id: id('Alice'), display_name: 'Alice' },
        { id: id('Bob'), display_name: 'Bob' },
      ],
      meta: { total: 2, page: 1, limit: 25, hasMore: false },
    });
  });
  it('school-authority predicate refuses a sibling school of the same tenant', async () => {
    const response = await get({ schoolId: id('sibling') });
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });
  it('never uses a foreign-school grant even if that school is requested', async () => {
    db.prepare(
      'UPDATE public.access_grants SET tenant_id = ?, organization_id = ?',
    ).run(id('tenant-b'), id('foreign'));
    const response = await get({ schoolId: id('foreign') });
    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });
  it.each([
    "status = 'INACTIVE'",
    "effective_from = '2099-01-01'",
    "effective_to = '2020-01-01'",
    "principal_id = '11111111-1111-4111-8111-111111111111'",
    "role = 'teacher'",
  ])('does not authorize non-live or other authority: %s', async (change) => {
    db.exec(`UPDATE public.access_grants SET ${change}`);
    const response = await get();
    expect(response.body.data).toEqual([]);
  });
  it('revocation ends authority on the next lookup', async () => {
    db.prepare(
      'INSERT INTO public.access_grant_revocations VALUES (?,?,?)',
    ).run(tenant, school, id('authority'));
    expect((await get()).body.data).toEqual([]);
  });
  it('a live platform operator may list only the verified tenant at a live school', async () => {
    platformGrants.mockResolvedValue([
      {
        id: id('platform'),
        principal_id: actor,
        tenant_id: null,
        organization_id: null,
        role: 'platform_operator',
        granted_by: id('operator'),
        effective_from: new Date('2020-01-01'),
        effective_to: null,
      },
    ]);
    db.exec('DELETE FROM public.access_grants');
    const response = await get({ schoolId: id('sibling') });
    expect(response.status).toBe(200);
    expect(
      response.body.data.map(
        (row: { display_name: string }) => row.display_name,
      ),
    ).toEqual(['Alice', 'Bob']);
    expect(platformGrants.mock.calls[0][0].where).toMatchObject({
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      principal_id: actor,
    });
  });
  it('rejects impersonation before database access', async () => {
    impersonated = true;
    expect((await get()).status).toBe(403);
    expect(transaction).not.toHaveBeenCalled();
  });
  it('filters literal search and pages deterministically with scoped totals', async () => {
    const first = await get({ limit: 1 });
    expect(first.body).toMatchObject({
      data: [{ display_name: 'Alice' }],
      meta: { total: 2, hasMore: true },
    });
    expect((await get({ limit: 1, page: 2 })).body).toMatchObject({
      data: [{ display_name: 'Bob' }],
      meta: { hasMore: false },
    });
    expect((await get({ q: 'ALi' })).body.data).toEqual([
      { id: id('Alice'), display_name: 'Alice' },
    ]);
    expect((await get({ q: "%' OR TRUE --" })).body.data).toEqual([]);
  });
  it.each([
    { limit: 101 },
    { limit: 0 },
    { limit: '1.5' },
    { page: 0 },
    { page: 100001 },
    { schoolId: 'invalid' },
    { q: 'x'.repeat(101) },
  ])('rejects invalid query %j before reads', async (query) => {
    expect((await get(query)).status).toBe(400);
    expect(transaction).not.toHaveBeenCalled();
  });
  it('requires a UUID schoolId', async () => {
    expect((await request(app.getHttpServer()).get(endpoint)).status).toBe(400);
    expect(transaction).not.toHaveBeenCalled();
  });
});
