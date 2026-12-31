/**
 * B1231: the unmapped calls of /admin/role-grants (two lists, one sign-out) and
 * the read of /principal/reports/projections, admits a caller through a STORED
 * grant and refuses everyone else. Real controllers, guards, validation, grant
 * readers and list SQL (PGlite); only the session (SupabaseGuard), the session
 * store and the report service are doubles. The holder has access_grants rows
 * and no user_roles row.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportProjectionController } from '../../reports/report-projection.controller';
import { ReportProjectionService } from '../../reports/report-projection.service';
import { PrincipalSessionRevokeController } from '../../security/principal-session-revoke.controller';
import { SameTenantUserGuard } from '../../security/same-tenant-user.guard';
import { SecurityWriteService } from '../../security/security-write.service';
import { SupabaseGuard } from '../supabase.guard';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';
import { GrantListPostgresFixture } from './role-grants-list.spec-helper';
import { RoleGrantsController } from './role-grants.controller';
import { RoleGrantsService } from './role-grants.service';

jest.setTimeout(120_000);

const revokeAllUserSessions = jest.fn();
jest.mock('../session-tracking.helper', () => ({
  ...jest.requireActual<object>('../session-tracking.helper'),
  revokeAllUserSessions: (...args: unknown[]): unknown =>
    revokeAllUserSessions(...args),
}));

const grants = grantStoreFake();
const view = jest.fn(() => Promise.resolve({}));

const PEOPLE = [
  { id: ADMIN, organization_id: SCHOOL_A, full_name: 'Admin One' },
  { id: STAFF, organization_id: SCHOOL_A, full_name: 'Staff One' },
  { id: STAFF_2, organization_id: SCHOOL_A2, full_name: 'Staff Two' },
].map((person) => ({
  ...person,
  tenant_id: TENANT_A,
  status: 'active',
  archived_at: null,
}));

type Row = Record<string, unknown>;
const profileOf = ({ where }: { where: Row }) =>
  Promise.resolve(
    PEOPLE.find((row) =>
      Object.entries(where).every(
        ([key, value]) => (row as Row)[key] === value,
      ),
    ) ?? null,
  );

/** The same grant rows the guards read, as tables for the list and picker SQL. */
function sqlSnapshot(): GrantListPostgresFixture {
  const db = new GrantListPostgresFixture();
  db.exec(`CREATE TABLE public.access_grants (id UUID, tenant_id UUID, organization_id UUID, principal_id UUID,
      role TEXT, scope_kind TEXT, status TEXT, effective_from TIMESTAMPTZ, effective_to TIMESTAMPTZ,
      granted_by UUID, created_at TIMESTAMPTZ, operations TEXT[]);
    CREATE TABLE public.access_grant_revocations (id UUID, tenant_id UUID, organization_id UUID, grant_id UUID, revoked_at TIMESTAMPTZ, reason TEXT);
    CREATE TABLE public.organizations (id UUID, tenant_id UUID, type TEXT, is_active BOOLEAN, archived_at TIMESTAMPTZ);
    CREATE TABLE public.profiles (id UUID, tenant_id UUID, full_name TEXT, status TEXT, archived_at TIMESTAMPTZ);
    INSERT INTO public.organizations VALUES ('${SCHOOL_A}','${TENANT_A}','school',true,NULL),
      ('${SCHOOL_A2}','${TENANT_A}','school',true,NULL), ('${SCHOOL_B}','${TENANT_B}','school',true,NULL);`);
  for (const p of PEOPLE)
    db.prepare('INSERT INTO public.profiles VALUES (?,?,?,?,NULL)').run(
      p.id,
      p.tenant_id,
      p.full_name,
      p.status,
    );
  for (const g of grants.access_grants.rows)
    db.prepare(
      'INSERT INTO public.access_grants VALUES (?,?,?,?,?,?,?,?,NULL,?,?,?)',
    ).run(
      g.id,
      g.tenant_id,
      g.organization_id,
      g.principal_id,
      g.role,
      g.scope_kind,
      g.status,
      (g.effective_from as Date).toISOString(),
      g.granted_by,
      (g.created_at as Date).toISOString(),
      [],
    );
  return db;
}

const DATE_COLUMNS = [
  'effective_from',
  'effective_to',
  'granted_at',
  'revoked_at',
];

const idempotencyRows = new Map<string, Row>();
const idempotencyKeys = {
  create: ({ data }: { data: Row }) => {
    const key = String(data.key);
    if (idempotencyRows.has(key))
      return Promise.reject(
        Object.assign(new Error('unique'), { code: 'P2002' }),
      );
    idempotencyRows.set(key, { ...data });
    return Promise.resolve(data);
  },
  findFirst: ({ where }: { where: { key: string } }) =>
    Promise.resolve(idempotencyRows.get(where.key) ?? null),
  update: ({ where, data }: { where: { key: string }; data: Row }) => {
    const row = idempotencyRows.get(where.key);
    if (!row) return Promise.reject(new Error('no key row'));
    return Promise.resolve(Object.assign(row, data));
  },
  updateMany: () => Promise.resolve({ count: 0 }),
  deleteMany: () => Promise.resolve({ count: 0 }),
};

function database() {
  return {
    idempotency_keys: idempotencyKeys,
    access_grants: grants.access_grants,
    access_grant_revocations: grants.access_grant_revocations,
    organizations: grants.organizations,
    profiles: {
      findUnique: jest.fn(profileOf),
      findFirst: jest.fn(profileOf),
    },
    $transaction: jest.fn((run: (tx: unknown) => unknown) => {
      const db = sqlSnapshot();
      return run({
        access_grants: grants.access_grants,
        $queryRaw: (query: Prisma.Sql) => {
          const rows = db.query(
            query.text,
            query.values.map((v: unknown) =>
              v instanceof Date ? v.toISOString() : v,
            ),
          );
          for (const row of rows)
            for (const key of DATE_COLUMNS)
              if (typeof row[key] === 'string')
                row[key] = new Date(row[key] as string);
          return Promise.resolve(rows);
        },
      });
    }),
  };
}

describe('B1231 School access screen calls admit a stored grant and no one else', () => {
  let app: INestApplication;
  let impersonated = false;

  beforeAll(async () => {
    const prisma = database();
    const moduleRef = await Test.createTestingModule({
      controllers: [
        RoleGrantsController,
        PrincipalSessionRevokeController,
        ReportProjectionController,
      ],
      providers: [
        RoleGrantsService,
        SameTenantUserGuard,
        { provide: PrismaService, useValue: prisma },
        {
          provide: SecurityWriteService,
          inject: [PrismaService],
          useFactory: (client: PrismaService) =>
            new SecurityWriteService(client),
        },
        IdempotencyInterceptor,
        { provide: ReportProjectionService, useValue: { view } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<{
            headers: { 'x-actor': string };
            user?: object;
          }>();
          req.user = {
            sub: req.headers['x-actor'],
            tenant_id: TENANT_A,
            sessionId: 'synthetic-session',
            ...(impersonated ? { impersonationSessionId: 'support-1' } : {}),
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalInterceptors(moduleRef.get(IdempotencyInterceptor));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    revokeAllUserSessions.mockResolvedValue({ count: 2 });
    grants.access_grants.rows.length = 0;
    idempotencyRows.clear();
    impersonated = false;
  });

  const http = () => request(app.getHttpServer());
  const holdsAdministrator = (over: Row = {}) =>
    seedGrant(grants, {
      principal_id: ADMIN,
      role: 'school_administrator',
      ...over,
    });
  const list = (actor = ADMIN) =>
    http().get('/access/role-grants').set('x-actor', actor);
  const people = (school = SCHOOL_A, actor = ADMIN) =>
    http()
      .get('/access/role-grants/candidates')
      .query({ schoolId: school })
      .set('x-actor', actor);
  const signOut = (target = STAFF, actor = ADMIN) =>
    http()
      .post(`/security/sessions/${target}/revoke-all`)
      .set('x-actor', actor);
  const report = (actor = ADMIN) =>
    http().get('/reports/assessment-mean-scores').set('x-actor', actor);

  it('admits the administrator holder to each call, scoped to the granted school', async () => {
    holdsAdministrator();
    seedGrant(grants, { principal_id: STAFF, role: 'teacher' });
    seedGrant(grants, {
      principal_id: STAFF_2,
      role: 'teacher',
      organization_id: SCHOOL_A2,
    });

    const listed = await list();
    expect(listed.status).toBe(200);
    expect(
      (listed.body as { data: Row[] }).data.map((g) => g.school_id),
    ).toEqual([SCHOOL_A, SCHOOL_A]);

    const picked = await people();
    expect(picked.status).toBe(200);
    expect((picked.body as { data: Row[] }).data).toContainEqual({
      id: STAFF,
      display_name: 'Staff One',
    });

    expect((await signOut()).status).toBe(200);
    expect(revokeAllUserSessions).toHaveBeenCalledWith(
      expect.anything(),
      STAFF,
      expect.objectContaining({ tenantId: TENANT_A }),
    );

    expect((await report()).status).toBe(200);
    expect(view).toHaveBeenCalledWith(
      expect.objectContaining({ organizationIds: [SCHOOL_A] }),
      'assessment-mean-scores',
      expect.anything(),
    );
  });

  it('ends the sessions once when the sign-out is sent twice with one key', async () => {
    holdsAdministrator();
    const send = () => signOut().set('Idempotency-Key', 'sign-out-intent-0001');
    const first = await send();
    const again = await send();
    expect([first.status, again.status]).toEqual([200, 200]);
    expect(again.body).toEqual(first.body);
    expect(revokeAllUserSessions).toHaveBeenCalledTimes(1);
  });

  const expectNothing = async () => {
    const listed = await list();
    expect(listed.status).toBe(200);
    expect((listed.body as { data: Row[] }).data).toEqual([]);
    const picked = await people();
    expect(picked.status).toBe(200);
    expect((picked.body as { data: Row[] }).data).toEqual([]);
    expect((await signOut()).status).toBe(403);
    expect((await report()).status).toBe(403);
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
    expect(view).not.toHaveBeenCalled();
  };

  it('gives a person without the grant no row, no name, no sign-out and no report', async () => {
    seedGrant(grants, { principal_id: STAFF, role: 'teacher' });
    await expectNothing();
  });

  it('gives a grant of another tenant school nothing here', async () => {
    holdsAdministrator({ tenant_id: TENANT_B, organization_id: SCHOOL_B });
    await expectNothing();
  });

  it('keeps a sibling school grant out of the first school', async () => {
    holdsAdministrator({ organization_id: SCHOOL_A2 });
    seedGrant(grants, { principal_id: STAFF, role: 'teacher' });
    const listed = await list();
    expect(
      (listed.body as { data: Row[] }).data.map((g) => g.school_id),
    ).toEqual([SCHOOL_A2]);
    expect((await people(SCHOOL_A)).body).toMatchObject({ data: [] });
    expect((await signOut(STAFF)).status).toBe(404);
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
    expect((await report()).status).toBe(200);
    expect(view).toHaveBeenCalledWith(
      expect.objectContaining({ organizationIds: [SCHOOL_A2] }),
      'assessment-mean-scores',
      expect.anything(),
    );
  });

  it('refuses a support session on every call', async () => {
    holdsAdministrator();
    impersonated = true;
    expect((await list()).status).toBe(403);
    expect((await people()).status).toBe(403);
    expect((await signOut()).status).toBe(403);
    expect((await report()).status).toBe(403);
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
    expect(view).not.toHaveBeenCalled();
  });
});
