/**
 * Feature 30 FR-073, once through the whole application: AppModule with every
 * global guard over the replayed migration chain. The staff member comes from
 * the product's provisioning, invitation and acceptance and holds grants only.
 * Replaced: the credential intake (SupabaseGuard) and the search engine.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../app-setup';
import { PrismaService } from '../../../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../../../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../../../search/search.service';
import { SupabaseGuard } from '../../supabase.guard';
import {
  accept,
  platformInvite,
  provision,
  PROVISIONING_ENV,
  provisioningWorld,
} from './provisioned-owner.spec-helper';
import { startWholeChain } from './tenant-owner.spec-helper';

jest.setTimeout(300_000);

const ORIGIN = 'https://portal.brightpath.example';
const READ = 'lms.assignment.lateness.read';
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
let caller = { sub: '', tenant_id: '' };
let holder = '';
let bare = '';
let tenantId = '';
let assignmentId = '';

/** A person who accepted a staff invitation: a role grant and no label. */
async function staffMember(
  world: Awaited<ReturnType<typeof provisioningWorld>>,
  tenant: { tenantId: string; organizationId: string },
): Promise<string> {
  const email = `staff-${randomUUID()}@fixture.example`;
  const token = await platformInvite(world, tenant, email);
  return accept(world, token, email);
}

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
  const organizationId = tenant.organizationId;
  holder = await staffMember(world, tenant);
  bare = await staffMember(world, tenant);
  const year = await prisma.academic_years.create({
    data: {
      tenant_id: tenantId,
      name: '2026',
      start_date: new Date('2026-01-01'),
      end_date: new Date('2026-12-31'),
      status: 'active',
    },
  });
  const level = await prisma.grade_levels.create({
    data: {
      tenant_id: tenantId,
      name: 'Form 1',
      code: 'F1',
      level: 1,
      education_level: 'secondary',
    },
  });
  const klass = await prisma.classes.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      academic_year_id: year.id,
      grade_level_id: level.id,
      name: '1A',
    },
  });
  const subject = await prisma.subjects.create({
    data: { tenant_id: tenantId, name: 'Mathematics', code: 'MAT' },
  });
  const assignment = await prisma.lms_assignments.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      title: 'Fractions',
      description: 'Practice',
      created_by: holder,
      anchor_kind: 'class_subject',
      class_id: klass.id,
      subject_id: subject.id,
    },
  });
  assignmentId = assignment.id;
  await prisma.lms_capability_profile.create({
    data: {
      operation_id: 'BPB-LMS-ASSIGNMENT-MODEL',
      tenant_id: tenantId,
      organization_id: organizationId,
      capability: 'assessment',
      outcome_id: 'outcome-1',
      release_profile_version: 'fixture',
      enabled: true,
    },
  });
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: holder,
      operations: [READ],
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 60_000),
      granted_by: world.operator,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID().replaceAll('-', '').repeat(2),
    },
  });
  const { AppModule } = jest.requireActual<
    typeof import('../../../app.module')
  >('../../../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...caller,
          id: caller.sub,
          userId: caller.sub,
        };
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
  jest.restoreAllMocks();
});

const lateness = (sub: string) => {
  caller = { sub, tenant_id: tenantId };
  return request(app.getHttpServer()).get(
    `/api/v1/lms/assignments/${assignmentId}/lateness`,
  );
};

describe('FR-073 AS-R9-AC1 through the whole application', () => {
  it('holds grants only', async () => {
    await expect(
      prisma.user_roles.count({ where: { user_id: { in: [holder, bare] } } }),
    ).resolves.toBe(0);
  });

  it('admits the named holder past every global guard', async () => {
    const response = await lateness(holder);
    expect([response.status, response.body.success]).toEqual([200, true]);
  });

  it('refuses a staff member without the named grant at the capability check', async () => {
    const response = await lateness(bare);
    expect([response.status, response.body.error?.code]).toEqual([
      403,
      'LMS_CAPABILITY_DENIED',
    ]);
  });
});
