/**
 * features/feature-09 FR-027 over HTTP: the real session guard for a request
 * with no session, the real validation pipe, error filter, response projection
 * and release operation guard. Only authentication is stood in for the signed-in
 * cases, the way the strategy publishes a verified principal.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SupabaseStrategy } from '../../auth/supabase.strategy';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { ResponseInterceptor } from '../../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { COMM_EMERGENCY_ADMISSION } from '../emergency/comm-emergency-admission';
import { COMM_CAPABILITY_GRANTS } from '../outbox/comm-capability-grants';
import { CommSafetyCapabilitiesController } from './comm-safety-capabilities.controller';
import { CommSafetyCapabilitiesService } from './comm-safety-capabilities.service';
import {
  ACTOR,
  FOREIGN_SCHOOL,
  FakeAdmission,
  FakeGrants,
  OTHER_TENANT,
  SCHOOL,
  TENANT,
  UNKNOWN_SCHOOL,
  schoolTable,
} from './comm-safety-capabilities.spec-helper';

const ROUTE = '/api/v1/communication/capabilities';

const SESSIONS: Record<string, { sub: string; tenant_id?: string }> = {
  member: { sub: ACTOR, tenant_id: TENANT },
  'other-tenant': { sub: ACTOR, tenant_id: OTHER_TENANT },
  'no-tenant': { sub: ACTOR },
};

const ENV = [
  'NODE_ENV',
  'VERCEL',
  'VERCEL_ENV',
  'SUPABASE_URL',
  'SUPABASE_JWT_SECRET',
] as const;

/** The catalogue as it stands for every route except this one. */
const WITHOUT_THIS_READ = RELEASE_CATALOGUE_ENTRIES.filter(
  (entry) => entry.binding !== `GET ${ROUTE}`,
);

/**
 * `app` mounts both release guards in AppModule's order over the real
 * catalogue; `operation-guard` mounts the catalogue guard alone over a
 * catalogue that has no entry for this read.
 */
type ReleaseGuards = 'app' | 'operation-guard';

async function boot(
  session: 'stood-in' | 'real',
  releaseGuards: ReleaseGuards = 'app',
) {
  const grants = new FakeGrants();
  const admission = new FakeAdmission();
  const prisma = schoolTable();
  const builder = Test.createTestingModule({
    imports:
      session === 'real'
        ? [PassportModule.register({ defaultStrategy: 'jwt' })]
        : [],
    controllers: [CommSafetyCapabilitiesController],
    providers: [
      CommSafetyCapabilitiesService,
      {
        provide: ActingSchoolCapabilities,
        useValue: { requestSchoolId: () => Promise.resolve(SCHOOL) },
      },
      ...(session === 'real' ? [SupabaseStrategy] : []),
      { provide: PrismaService, useValue: prisma },
      { provide: COMM_CAPABILITY_GRANTS, useValue: grants },
      { provide: COMM_EMERGENCY_ADMISSION, useValue: admission },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      ...(releaseGuards === 'app'
        ? [{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }]
        : []),
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      ReleaseCatalogueGateService,
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue:
          releaseGuards === 'app'
            ? RELEASE_CATALOGUE_ENTRIES
            : WITHOUT_THIS_READ,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: { admittedOperationIds: () => Promise.resolve(new Set()) },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        },
      },
    ],
  });
  if (session === 'stood-in') {
    builder.overrideGuard(SupabaseGuard).useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context
          .switchToHttp()
          .getRequest<{ headers: Record<string, string>; user?: unknown }>();
        req.user = SESSIONS[req.headers['x-test-session']];
        return true;
      },
    });
  }
  const app: INestApplication = (
    await builder.compile()
  ).createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.setGlobalPrefix('api/v1');
  await app.init();
  const get = (query: Record<string, string>, as = 'member') =>
    request(app.getHttpServer())
      .get(ROUTE)
      .query(query)
      .set('x-test-session', as);
  return { app, grants, admission, prisma, get };
}

/** The per-request correlation identity, removed to compare two refusals. */
function comparable(body: { error: Record<string, unknown> }) {
  const { correlation_id, request_id, ...error } = body.error;
  expect(typeof correlation_id).toBe('string');
  expect(request_id).toBe(correlation_id);
  return { ...body, error, meta: undefined, timestamp: undefined };
}

describe('FR-027 GET /communication/capabilities', () => {
  const saved = new Map(ENV.map((key) => [key, process.env[key]]));
  let harness: Awaited<ReturnType<typeof boot>> | undefined;

  beforeAll(() => {
    process.env.SUPABASE_URL = 'http://127.0.0.1:1';
    process.env.SUPABASE_JWT_SECRET = 'test-only-signing-value-not-a-secret';
  });

  afterEach(async () => {
    process.env.NODE_ENV = saved.get('NODE_ENV');
    for (const key of ['VERCEL', 'VERCEL_ENV'] as const) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await harness?.app.close();
    harness = undefined;
  });

  afterAll(() => {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('FR-027 AC1 answers the granted caller with exactly the two lists, never cached', async () => {
    harness = await boot('stood-in');
    harness.grants.grant('communication.message.send', SCHOOL);
    harness.grants.grant('communication.outbox.read', SCHOOL);
    const res = await harness.get({ organization_id: SCHOOL });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      capabilities: [
        'communication.block',
        'communication.report',
        'communication.preference.set',
        'communication.outbox.read',
      ],
      undetermined: [],
    });
    // The global no-store for authenticated responses; the route loosens none.
    expect(res.headers['cache-control']).toBe(
      'no-store, no-cache, must-revalidate, proxy-revalidate',
    );
    for (const value of [TENANT, SCHOOL, ACTOR]) {
      expect(JSON.stringify(res.body.data)).not.toContain(value);
    }
  });

  it('FR-027 AC3 refuses a request with no session with 401 before any authority is asked', async () => {
    harness = await boot('real');
    const res = await request(harness.app.getHttpServer())
      .get(ROUTE)
      .query({ organization_id: SCHOOL });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH.SESSION.REQUIRED');
    expect(harness.grants.asked).toEqual([]);
    expect(harness.prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('FR-027 AC3 refuses a session that carries no tenant', async () => {
    harness = await boot('stood-in');
    const res = await harness.get({ organization_id: SCHOOL }, 'no-tenant');
    expect(res.status).toBe(403);
    expect(harness.grants.asked).toEqual([]);
    expect(harness.prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('FR-027 AC3 a session of another tenant is refused this tenant’s school and told none of its grants', async () => {
    harness = await boot('stood-in');
    harness.grants.grant('communication.message.send', SCHOOL);
    harness.grants.grant('communication.outbox.read', SCHOOL);
    const refused = await harness.get(
      { organization_id: SCHOOL },
      'other-tenant',
    );
    expect(refused.status).toBe(404);
    expect(refused.body.error.code).toBe('RESOURCE.NOT_FOUND');
    const own = await harness.get({}, 'other-tenant');
    expect(own.body.data.capabilities).toEqual([]);
  });

  it('FR-027 AC3 answers an unknown school and another tenant’s school identically', async () => {
    harness = await boot('stood-in');
    const foreign = await harness.get({ organization_id: FOREIGN_SCHOOL });
    const unknown = await harness.get({ organization_id: UNKNOWN_SCHOOL });
    expect(foreign.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(foreign.body.error.code).toBe('RESOURCE.NOT_FOUND');
    expect(comparable(foreign.body)).toEqual(comparable(unknown.body));
  });

  it.each([
    ['a tenant_id named by the caller', { tenant_id: OTHER_TENANT }],
    ['an actor named by the caller', { actor_id: ACTOR }],
    ['a school id that is not a UUID', { organization_id: 'all' }],
    ['an empty school id', { organization_id: '' }],
  ])('FR-027 AC3 rejects %s', async (_label, query) => {
    harness = await boot('stood-in');
    const res = await harness.get(query);
    expect(res.status).toBe(400);
    expect(harness.grants.asked).toEqual([]);
  });

  const RESTRICTED: Array<[string, Record<string, string>]> = [
    ['NODE_ENV production', { NODE_ENV: 'production' }],
    ['a Vercel deployment', { VERCEL: '1' }],
  ];

  it.each(RESTRICTED)(
    'FR-027 AC9 is refused by release admission under %s, before any authority is asked',
    async (_label, environment) => {
      harness = await boot('stood-in');
      Object.assign(process.env, environment);
      const res = await harness.get({ organization_id: SCHOOL });
      expect(res.status).toBe(503);
      // ReleaseAdmissionGuard answers its registered underscore form today.
      expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(harness.grants.asked).toEqual([]);
      expect(harness.prisma.organizations.findFirst).not.toHaveBeenCalled();
    },
  );

  it.each(RESTRICTED)(
    'FR-027 AC9 is refused by the catalogue guard under %s while the catalogue has no entry for it',
    async (_label, environment) => {
      harness = await boot('stood-in', 'operation-guard');
      Object.assign(process.env, environment);
      const res = await harness.get({ organization_id: SCHOOL });
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RELEASE.OPERATION.DISABLED');
      expect(harness.grants.asked).toEqual([]);
    },
  );

  it('FR-027 AC9 limits the read to 60 a minute', () => {
    const target: object = CommSafetyCapabilitiesController;
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', target)).toBe(60);
    expect(Reflect.getMetadata('THROTTLER:TTLlong', target)).toBe(60000);
  });
});
