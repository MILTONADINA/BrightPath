/**
 * Feature 30 FR-095 to FR-097 and BP-GRADE-PUBLICATION-LIST-AC-001, once through
 * the whole application: AppModule with every global guard over the replayed
 * migration chain. The school administrator comes from the product's
 * provisioning, platform invitation and acceptance and holds grants only, never
 * a user_roles row. Replaced: the credential intake (SupabaseGuard, which only
 * supplies the session and, for the hiring route, its second factor) and the
 * search engine.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { configureApp } from '../app-setup';
import {
  accept,
  platformInvite,
  provision,
  PROVISIONING_ENV,
  provisioningWorld,
} from '../auth/role-grants/testing/provisioned-owner.spec-helper';
import { startWholeChain } from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';

jest.setTimeout(300_000);

const ORIGIN = 'https://portal.brightpath.example';
const env = {
  NODE_ENV: 'test',
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'test',
  BFF_SESSION_KEYS: 'test',
  BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
  BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
  BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 13).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_SETUP_LINK_SECONDS: '3600',
  EVENT_FEED_CURSOR_SECRET: 'fixture-event-feed-cursor-secret-32-ch',
  FRONTEND_URL: ORIGIN,
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'a'.repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-role',
  SUPABASE_JWT_SECRET: 'fixture-user-jwt-secret-32-characters',
};

const saved = { ...process.env };
let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let tenantId = '';
let school = '';
let admin = '';
let colleague = '';

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, PROVISIONING_ENV, env);
  db = await startWholeChain();
  prisma = db.prisma;
  const world = await provisioningWorld(prisma);
  const tenant = await provision(
    world,
    `owner-${randomUUID()}@fixture.example`,
  );
  tenantId = tenant.tenantId;
  school = tenant.organizationId;
  const invited = async () => {
    const email = `staff-${randomUUID()}@fixture.example`;
    const token = await platformInvite(world, tenant, email);
    return accept(world, token, email);
  };
  admin = await invited();
  colleague = await invited();

  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        const req = context
          .switchToHttp()
          .getRequest<{ user: object; path: string }>();
        req.user = {
          sub: admin,
          id: admin,
          userId: admin,
          tenant_id: tenantId,
        };
        // Only the hiring guard reads the second factor from this snapshot.
        if (req.path.endsWith('/staff-records'))
          attachSnapshot(req, { assurance: 'aal2' } as Parameters<
            typeof attachSnapshot
          >[1]);
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = saved;
});

const post = (path: string, body: object, key: string = randomUUID()) =>
  request(app.getHttpServer())
    .post(`/api/v1${path}`)
    .set('Origin', ORIGIN)
    .set('Idempotency-Key', key)
    .send(body);

/** The created record, with or without the response envelope. */
const answered = (body: { id?: string; data?: { id?: string } }) =>
  body.data ?? body;

describe('a grant-only school administrator sets up what a publication needs', () => {
  it('holds grants and no role label', async () => {
    await expect(
      prisma.user_roles.count({
        where: { user_id: { in: [admin, colleague] } },
      }),
    ).resolves.toBe(0);
    await expect(
      prisma.access_grants.count({
        where: { principal_id: admin, role: 'school_administrator' },
      }),
    ).resolves.toBe(1);
  });

  it('creates the year, grade level, class section and staff record', async () => {
    const yearIntent = randomUUID();
    const year = await post(
      '/academic/calendar-years',
      {
        intent_id: yearIntent,
        name: '2026',
        start_date: '2026-01-01',
        end_date: '2026-12-31',
      },
      yearIntent,
    );
    expect([year.status, year.body]).toEqual([201, expect.anything()]);

    const level = await request(app.getHttpServer())
      .put('/api/v1/organization/institution-level')
      .set('Origin', ORIGIN)
      .send({ organization_id: school, institution_level: 'secondary' });
    expect([level.status, level.body]).toEqual([200, expect.anything()]);

    const grade = await post('/classes/grade-levels', {
      organization_id: school,
      name: 'Form 1',
      code: 'F1',
      level: 1,
      education_level: 'secondary',
    });
    expect([grade.status, grade.body]).toEqual([201, expect.anything()]);

    const klass = await post('/classes', {
      organization_id: school,
      academic_year_id: answered(year.body).id,
      grade_level_id: answered(grade.body).id,
      name: '1A',
    });
    expect([klass.status, klass.body]).toEqual([201, expect.anything()]);
    await expect(
      prisma.class_sections.count({ where: { tenant_id: tenantId } }),
    ).resolves.toBe(1);

    const staff = await post(`/schools/${school}/staff-records`, {
      userId: colleague,
    });
    expect([staff.status, staff.body]).toEqual([201, expect.anything()]);
    await expect(
      prisma.staff.count({
        where: {
          tenant_id: tenantId,
          organization_id: school,
          user_id: colleague,
        },
      }),
    ).resolves.toBe(1);
  });

  // QUESTION in the piece's report: the versioned subject operation is held by
  // PENDING applicability cells of BP-ACADEMIC-SUBJECT-001, for every caller.
  it('is refused a subject: the operation is not yet activatable', async () => {
    const intent = randomUUID();
    const subject = await post(
      '/academic/subject-versions',
      {
        intent_id: intent,
        organization_id: school,
        code: 'MAT',
        name: 'Mathematics',
        curriculum_version: '2026',
        schema_variant_id: randomUUID(),
        effective_from: '2026-01-01',
      },
      intent,
    );
    expect([subject.status, subject.body.error?.code]).toEqual([
      404,
      'RELEASE.OPERATION.DISABLED',
    ]);
  });

  it('opens the list of approved grades awaiting publication', async () => {
    const list = await request(app.getHttpServer()).get(
      '/api/v1/academic-publication/grades/awaiting-publication',
    );
    expect([list.status, list.body]).toEqual([200, expect.anything()]);
  });
});
