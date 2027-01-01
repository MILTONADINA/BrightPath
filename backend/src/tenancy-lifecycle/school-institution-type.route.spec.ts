/**
 * features/feature-24, SV-8, SV-AC9 (PROVISIONAL, audit J049), over HTTP on the
 * whole migration chain: the real role guard, lifecycle authority, grant
 * adapter, source resolver, owner record, step-up adapters and elevation store.
 * Only the identity step and the browser session context are stand-ins. The
 * owner record is seeded, so this does not prove the route that writes it.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { configureApp } from '../app-setup';
import { SearchService } from '../search/search.service';
import * as elevation from '../auth/web-credentials/purpose-elevation.helper';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../common/api-replay/api-replay-window.config';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  SCHOOL_NOMINATION_SOURCE,
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import { SessionElevationTenantOwnerStepUp } from '../auth/role-grants/session-elevation-owner-step-up';
import { PrismaTenantOwnerRecords } from '../auth/role-grants/tenant-owner-records.store';
import { SupabaseGuard } from '../auth/supabase.guard';
import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';
import { INSTITUTION_TYPES } from '../organization/organization-institutions-taxonomy.constants';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { ELEVATION_METHOD } from '../auth/web-credentials/session-elevation.policy';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from '../locale-policy/locale-policy-pglite.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { SchoolInstitutionTypeController } from './school-institution-type.controller';
import { SchoolInstitutionTypeService } from './school-institution-type.service';
import { SessionElevationTenancyLifecycleStepUp } from './session-elevation-step-up.adapter';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';
import { TenancyLifecycleModule } from './tenancy-lifecycle.module';

jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (request: { user?: object }) => !!request.user,
}));

const PATH = '/organization/school-institution-types';
const NOT_GRANTED = 'LIFECYCLE.OPERATION.NOT_GRANTED';
const DAY = 86_400_000;

jest.setTimeout(240_000);

describe('the owner picks the institution type (SV-8, SV-AC9)', () => {
  let db: LifecycleDatabase;
  let app: INestApplication;
  const session: { user: Record<string, unknown> } = { user: {} };
  type Tenant = {
    tenantId: string;
    schoolId: string;
    owner: string;
    sessionId: string;
  };
  let home: Tenant;
  let ended: Tenant;
  let other: Tenant;
  let second: string;
  let admin: string;

  async function replica(sql: string, params: unknown[]) {
    await db.sql('SET session_replication_role = replica');
    try {
      await db.sql(sql, params);
    } finally {
      await db.sql('SET session_replication_role = DEFAULT');
    }
  }

  async function person(tenantId: string) {
    const id = randomUUID();
    await db.seedPeople([id]);
    await replica(
      `INSERT INTO public.profiles (id, tenant_id, email, status)
       VALUES ($1, $2, $3, 'active') ON CONFLICT (id) DO UPDATE SET tenant_id = $2, status = 'active'`,
      [id, tenantId, `${id}@example.invalid`],
    );
    return id;
  }

  async function school(tenantId: string | undefined, name: string) {
    const made = await db.seedSchool(tenantId);
    await replica(`UPDATE public.organizations SET name = $2 WHERE id = $1`, [
      made.organizationId,
      name,
    ]);
    await replica(
      `INSERT INTO public.schools (id, tenant_id, organization_id, name, is_active)
       VALUES ($1, $2, $3, $4, true)`,
      [randomUUID(), made.tenantId, made.organizationId, name],
    );
    return made;
  }

  async function tenant(endedRecord = false): Promise<Tenant> {
    const made = await school(undefined, 'First school');
    const owner = await person(made.tenantId);
    await replica(
      `INSERT INTO public.tenant_owner_records
         (tenant_id, owner_person_id, source, recorded_at, ended_at)
       VALUES ($1, $2, 'SELF_SIGNUP', $3, $4)`,
      [
        made.tenantId,
        owner,
        new Date(Date.now() - 2 * DAY),
        endedRecord ? new Date(Date.now() - DAY) : null,
      ],
    );
    return {
      tenantId: made.tenantId,
      schoolId: made.organizationId,
      owner,
      sessionId: `s-${randomUUID()}`,
    };
  }

  beforeAll(async () => {
    db = await startLifecycleDatabase();
    home = await tenant();
    second = (await school(home.tenantId, 'Second school')).organizationId;
    ended = await tenant(true);
    other = await tenant();
    admin = await person(home.tenantId);
    await replica(
      `INSERT INTO public.user_roles (id, user_id, tenant_id, role)
       VALUES ($1, $2, $3, 'admin')`,
      [randomUUID(), admin, home.tenantId],
    );

    const store = new SessionElevationStore(db.prisma as never);
    // The browser session of whoever is signed in; the elevation rows, their
    // window, purpose, session and factor checks are the real ones.
    const runtime = {
      context: {
        policy: { sessionHandle: () => 'handle' },
        store: {
          load: () =>
            Promise.resolve({
              binding: {
                userId: session.user.userId,
                tenantId: session.user.tenant_id,
                sessionId: session.user.sessionId,
                generation: 1,
              },
            }),
        },
        crypto: { digestHandle: () => 'digest' },
      },
      purposeElevation: new PurposeElevationVerifier({
        bindings: {
          active: () =>
            Promise.resolve([{ providerFactorId: 'f1', factorVersion: 1 }]),
        } as never,
        elevations: store,
        platformOperator: () => Promise.resolve(false),
      }),
    };
    // The provider user rows these sessions belong to are not seeded.
    await db.sql('SET session_replication_role = replica');
    for (const t of [home, ended, other]) {
      await store.grant(
        {
          tenantId: t.tenantId,
          userId: t.owner,
          sessionId: t.sessionId,
          sessionGeneration: 1,
        },
        'TENANT_LIFECYCLE',
        { id: 'f1', version: 1 },
        ELEVATION_METHOD,
      );
    }
    await store.grant(
      {
        tenantId: home.tenantId,
        userId: admin,
        sessionId: 's-admin',
        sessionGeneration: 1,
      },
      'TENANT_LIFECYCLE',
      { id: 'f1', version: 1 },
      ELEVATION_METHOD,
    );

    await db.sql('SET session_replication_role = DEFAULT');

    const module = await Test.createTestingModule({
      controllers: [SchoolInstitutionTypeController],
      providers: [
        SchoolInstitutionTypeService,
        TenancyLifecycleAuthority,
        RoleGrantTenancyLifecycleGrants,
        RoleGrantResolver,
        AuthoritySourceResolver,
        {
          provide: TENANCY_LIFECYCLE_GRANTS,
          useExisting: RoleGrantTenancyLifecycleGrants,
        },
        {
          provide: TENANCY_LIFECYCLE_STEP_UP,
          useClass: SessionElevationTenancyLifecycleStepUp,
        },
        {
          provide: TENANT_OWNER_RECORD_SOURCE,
          useClass: PrismaTenantOwnerRecords,
        },
        {
          provide: TENANT_OWNER_STEP_UP_SOURCE,
          useClass: SessionElevationTenantOwnerStepUp,
        },
        { provide: SCHOOL_NOMINATION_SOURCE, useValue: {} },
        { provide: OPERATOR_ROSTER_SOURCE, useValue: {} },
        { provide: OPERATOR_ROSTER_MARK, useValue: {} },
        { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
        {
          provide: PrismaService,
          // Keep the single PGlite socket usable after a duplicate reservation:
          // PostgreSQL decides uniqueness; only a skipped insert is answered as
          // Prisma's unique violation (as in academic-publication-policy.p1-58).
          useValue: db.prisma.$extends({
            query: {
              idempotency_keys: {
                async create({ args }) {
                  const [row] =
                    await db.prisma.idempotency_keys.createManyAndReturn({
                      data: args.data,
                      skipDuplicates: true,
                    });
                  if (!row)
                    throw Object.assign(new Error('Duplicate reservation'), {
                      code: 'P2002',
                    });
                  return row;
                },
              },
            },
          }),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context
            .switchToHttp()
            .getRequest<{ user: Record<string, unknown> }>().user = {
            ...session.user,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalInterceptors(
      new IdempotencyInterceptor(module.get(PrismaService)),
    );
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  beforeEach(() => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      [API_REPLAY_WINDOW_ENV]: String(DAY),
      [API_REPLAY_RETENTION_ENV]: String(2 * DAY),
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  const signIn = (
    tenantId: string,
    sub: string,
    sessionId: string,
    extra: Record<string, unknown> = {},
  ) => {
    session.user = {
      sub,
      userId: sub,
      tenant_id: tenantId,
      sessionId,
      ...extra,
    };
  };
  const asOwner = (t: Tenant) => signIn(t.tenantId, t.owner, t.sessionId);
  const server = () => request(app.getHttpServer() as never);

  const body = (over: Record<string, unknown> = {}) => ({
    intent_id: randomUUID(),
    institution_type: 'PRIMARY',
    reason: 'Registered as a primary school',
    ...over,
  });
  const pick = (
    schoolId: string,
    payload: ReturnType<typeof body>,
    key: string = payload.intent_id,
  ) =>
    server()
      .post(`${PATH}/${schoolId}`)
      .set('idempotency-key', key)
      .send(payload);

  const rows = async () =>
    (
      await db.sql(
        `SELECT organization_id, draft_no, institution_type
           FROM public.institution_taxonomy_drafts
          ORDER BY organization_id, draft_no`,
      )
    ).map((r) => `${r.organization_id}:${r.draft_no}:${r.institution_type}`);

  const versions = async () =>
    (
      await db.sql(
        `SELECT organization_id, version_no, institution_type
           FROM public.institution_taxonomy_versions ORDER BY organization_id`,
      )
    ).map((r) => `${r.organization_id}:${r.version_no}:${r.institution_type}`);

  it('is registered in the tenancy lifecycle module', () => {
    for (const handler of ['list', 'pick']) {
      expect(
        elevationPurposeFor(SchoolInstitutionTypeController.name, handler),
      ).toBe('TENANT_LIFECYCLE');
    }
    expect(
      Reflect.getMetadata('controllers', TenancyLifecycleModule),
    ).toContain(SchoolInstitutionTypeController);
  });

  it('refuses everyone but the live recorded owner and writes nothing', async () => {
    signIn(home.tenantId, admin, 's-admin');
    expect((await server().get(PATH).expect(403)).body.code).toBe(NOT_GRANTED);
    expect((await pick(home.schoolId, body()).expect(403)).body.code).toBe(
      NOT_GRANTED,
    );
    asOwner(ended);
    await server().get(PATH).expect(403);
    await pick(ended.schoolId, body()).expect(403);
    // The owner without the step-up of this session.
    signIn(home.tenantId, home.owner, 's-not-elevated');
    await server().get(PATH).expect(403);
    await pick(home.schoolId, body()).expect(403);
    signIn(home.tenantId, home.owner, home.sessionId, {
      impersonationSessionId: randomUUID(),
    });
    await server().get(PATH).expect(403);
    await pick(home.schoolId, body()).expect(403);
    asOwner(other);
    await pick(home.schoolId, body()).expect(404);
    expect(await rows()).toEqual([]);
  });

  it('refuses a missing reason and a type outside the taxonomy', async () => {
    asOwner(home);
    await pick(home.schoolId, body({ reason: '   ' })).expect(400);
    await pick(home.schoolId, body({ institution_type: 'school' })).expect(400);
    expect(await rows()).toEqual([]);
  });

  it('lists the schools and saves the owner’s pick once, as a draft', async () => {
    asOwner(home);
    const before = await server().get(PATH).query({ limit: 100 }).expect(200);
    expect(before.body.institution_types).toEqual(
      INSTITUTION_TYPES.map((code) => ({
        code,
        name: expect.stringMatching(/\S/),
      })),
    );
    expect(
      before.body.data
        .map((s: { name: string }) => s.name)
        .sort((a: string, b: string) => a.localeCompare(b)),
    ).toEqual(['First school', 'Second school']);
    expect(
      before.body.data.map(
        (s: { institution_type: string | null }) => s.institution_type,
      ),
    ).toEqual([null, null]);

    const chosen = body();
    const first = await pick(home.schoolId, chosen).expect(201);
    expect(first.body).toEqual({
      organization_id: home.schoolId,
      institution_type: 'PRIMARY',
      draft_no: 1,
    });
    const replay = await pick(home.schoolId, chosen).expect(201);
    expect(replay.body).toEqual(first.body);
    // The same intent with another reason is another request.
    await pick(home.schoolId, { ...chosen, reason: 'Something else' }).expect(
      409,
    );
    // Past the stored answers, under another key: the record itself knows the
    // intent, answers it once more and refuses it with other content.
    const direct = await pick(home.schoolId, chosen, randomUUID()).expect(201);
    expect(direct.body).toEqual(first.body);
    const reused = await pick(
      home.schoolId,
      { ...chosen, reason: 'Something else' },
      randomUUID(),
    ).expect(409);
    expect(reused.body.code).not.toBe('INSTITUTION.VERSION.CONFLICT');
    // One person's pick classifies nothing.
    expect(await versions()).toEqual([]);
    expect(await rows()).toEqual([`${home.schoolId}:1:PRIMARY`]);
    const waiting = await server().get(PATH).query({ limit: 100 }).expect(200);
    expect(
      waiting.body.data.find(
        (s: { organization_id: string }) => s.organization_id === home.schoolId,
      ),
    ).toMatchObject({
      institution_type: null,
      draft_institution_type: 'PRIMARY',
    });

    const audit = await db.sql(
      `SELECT user_id, changes FROM public.audit_logs
        WHERE tenant_id = $1 AND action = 'taxonomy.draft.saved'`,
      [home.tenantId],
    );
    expect(audit).toEqual([
      {
        user_id: home.owner,
        changes: expect.objectContaining({
          institution_type: 'PRIMARY',
          reason: 'Registered as a primary school',
        }),
      },
    ]);

    // Published (the row a second person's publication writes): classified.
    await replica(
      `INSERT INTO public.institution_taxonomy_versions
         (tenant_id, organization_id, version_no, institution_type, operation_id,
          intent_id, intent_digest, idempotency_key, created_by)
       VALUES ($1, $2, 1, 'PRIMARY', 'institution_model.taxonomy_version.append',
               $3, 'seeded', $4, $5)`,
      [home.tenantId, home.schoolId, randomUUID(), randomUUID(), admin],
    );
    const again = await pick(
      home.schoolId,
      body({ institution_type: 'SECONDARY' }),
    ).expect(409);
    expect(again.body.code).toBe('INSTITUTION.VERSION.CONFLICT');
    expect(await rows()).toEqual([`${home.schoolId}:1:PRIMARY`]);

    const after = await server().get(PATH).query({ limit: 1 }).expect(200);
    const next = await server()
      .get(PATH)
      .query({ limit: 1, after: after.body.meta.nextCursor })
      .expect(200);
    expect(
      [...after.body.data, ...next.body.data]
        .map(
          (s: { organization_id: string; institution_type: string | null }) =>
            `${s.organization_id}:${s.institution_type}`,
        )
        .sort((a: string, b: string) => a.localeCompare(b)),
    ).toEqual(
      [`${home.schoolId}:PRIMARY`, `${second}:null`].sort((a, b) =>
        a.localeCompare(b),
      ),
    );
    expect(next.body.meta.nextCursor).toBeNull();
    await server().get(PATH).query({ limit: 101 }).expect(400);
  });

  it('SV-AC12 refuses an expired factor, accepts the same key once and protects replay', async () => {
    asOwner(other);
    const store = new SessionElevationStore(app.get(PrismaService));
    const elevate = async (now: number) => {
      await db.sql('SET session_replication_role = replica');
      try {
        await store.grant(
          {
            tenantId: other.tenantId,
            userId: other.owner,
            sessionId: other.sessionId,
            sessionGeneration: 1,
          },
          'TENANT_LIFECYCLE',
          { id: 'f1', version: 1 },
          ELEVATION_METHOD,
          now,
        );
      } finally {
        await db.sql('SET session_replication_role = DEFAULT');
      }
    };
    const intent = body();
    const send = () => pick(other.schoolId, intent);
    const before = await rows();
    await elevate(Date.now() - DAY);
    expect((await send().expect(403)).body.code).toBe(NOT_GRANTED);
    expect(await rows()).toEqual(before);
    await elevate(Date.now());
    const first = await send().expect(201);
    expect((await send().expect(201)).body).toEqual(first.body);
    await elevate(Date.now() - DAY);
    await send().expect(403);
    expect(
      (await rows()).filter((row) => row.startsWith(other.schoolId)),
    ).toEqual([`${other.schoolId}:1:PRIMARY`]);
    expect(
      await db.sql(
        `SELECT user_id FROM public.audit_logs WHERE tenant_id = $1 AND action = 'taxonomy.draft.saved'`,
        [other.tenantId],
      ),
    ).toEqual([{ user_id: other.owner }]);
  });

  it('AppModule refuses a missing step-up and verifies the registered purpose before picking', async () => {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://localhost/fixture',
      EVENT_FEED_CURSOR_SECRET: 'e'.repeat(40),
      FRONTEND_URL: 'https://portal.example.invalid',
      ENCRYPTION_KEY: 'x'.repeat(40),
      SUPABASE_URL: 'https://identity.example.invalid',
      SUPABASE_ANON_KEY: 'a'.repeat(32),
      SUPABASE_SERVICE_ROLE_KEY: 'test-key-1',
      SUPABASE_JWT_SECRET: 's'.repeat(40),
    });
    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(app.get(PrismaService))
      .overrideProvider(SearchService)
      .useValue({})
      .overrideProvider(WEB_CEREMONIES_RUNTIME)
      .useValue(app.get(WEB_CEREMONIES_RUNTIME))
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            ...session.user,
            id: home.owner,
          };
          return true;
        },
      })
      .compile();
    const full = module.createNestApplication({ rawBody: true, logger: false });
    try {
      configureApp(full, { skipCors: true });
      await full.init();
      const verify = jest.spyOn(elevation, 'requirePurposeElevation');
      const intent = body();
      const send = () =>
        request(full.getHttpServer() as never)
          .post(`/api/v1${PATH}/${second}`)
          .set('idempotency-key', intent.intent_id)
          .send(intent);
      signIn(home.tenantId, home.owner, 'no-step-up');
      const denied = await send().expect(403);
      expect(denied.body).toMatchObject({ error: { code: NOT_GRANTED } });
      asOwner(home);
      const page = await request(full.getHttpServer() as never)
        .get(`/api/v1${PATH}`)
        .expect(200);
      expect(page.body.data.institution_types).toContainEqual({
        code: 'PRIMARY',
        name: 'Primary',
      });
      verify.mockClear();
      await send().expect(201);
      expect(verify).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        'TENANT_LIFECYCLE',
      );
      expect(await rows()).toContain(`${second}:1:PRIMARY`);
    } finally {
      await full.close();
    }
  });
});
