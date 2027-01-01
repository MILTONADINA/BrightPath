/**
 * J136 (feature 36 FR-018c AC2), once through the whole application: AppModule
 * with every global guard over the replayed migration chain. The school's
 * administrator comes from provisioning, invitation and acceptance; the school's cancellation has
 * taken effect and its subscription has lapsed; the data export still answers
 * over HTTP and another route does not. Replaced: the credential intake
 * (SupabaseGuard) and the search engine.
 */
import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { CacheService } from '../cache/cache.service';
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
let caller = { sub: '', tenant_id: '', sessionId: '' };
/** The accepted administrator of a cancelled school, and of one that never cancelled. */
let cancelled = { sub: '', tenant_id: '', sessionId: '' };
let trading = { sub: '', tenant_id: '', sessionId: '' };

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, PROVISIONING_ENV, env);
  db = await startWholeChain();
  prisma = db.prisma;
  const world = await provisioningWorld(prisma);
  const school = async () => {
    const tenant = await provision(
      world,
      `owner-${randomUUID()}@fixture.example`,
    );
    const email = `admin-${randomUUID()}@fixture.example`;
    const token = await platformInvite(world, tenant, email);
    const sub = await accept(world, token, email);
    // The export route still reads the role label (dev's RolesGuard).
    await prisma.user_roles.create({
      data: {
        user_id: sub,
        tenant_id: tenant.tenantId,
        organization_id: tenant.organizationId,
        role: 'admin',
      },
    });
    // This sign-in completed its second factor (an administrator needs it).
    const sessionId = randomUUID();
    await prisma.$executeRaw`INSERT INTO public.bff_session_principals (user_id, epoch)
      VALUES (${sub}::uuid, 0) ON CONFLICT DO NOTHING`;
    await prisma.$executeRaw`INSERT INTO public.auth_mfa_elevations
        (subject_user_id, provider_session_id, factor_id, principal_epoch)
      VALUES (${sub}::uuid, ${sessionId}, ${randomUUID()}, 0)`;
    return { sub, tenant_id: tenant.tenantId, sessionId };
  };
  cancelled = await school();
  trading = await school();
  const past = new Date(Date.now() - 86_400_000);
  const lapsed = { status: 'expired', current_period_end: past };
  for (const who of [cancelled, trading])
    await prisma.tenant_subscription.upsert({
      where: { tenant_id: who.tenant_id },
      create: { tenant_id: who.tenant_id, ...lapsed },
      update: lapsed,
    });
  const subscription = await prisma.tenant_subscription.findUniqueOrThrow({
    where: { tenant_id: cancelled.tenant_id },
  });
  const policy = await prisma.tenant_cancellation_policies.create({
    data: {
      tenant_id: cancelled.tenant_id,
      version: 1,
      notice_period_days: 0,
      appeal_period_days: 0,
      reactivation_window_days: 30,
      retained_paths: ['export'],
      source_ref: 'fixture-policy',
      state: 'approved',
      approved_by: world.operator,
      approved_at: past,
      valid_from: past,
    },
  });
  await prisma.tenant_cancellations.create({
    data: {
      tenant_id: cancelled.tenant_id,
      subscription_id: subscription.id,
      policy_id: policy.id,
      policy_version: 1,
      state: 'scheduled',
      requested_at: past,
      notice_ends_at: past,
      appeal_ends_at: past,
      effective_at: past,
      reactivation_eligible_until: new Date(Date.now() + 86_400_000),
      retained_paths: ['export'],
      billing_stop_state: 'pending',
      billing_stop_effect_id: randomUUID(),
      billing_stop_attempts: 0,
      reason: 'fixture cancellation',
      requested_by: cancelled.sub,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      version: 1,
    },
  });
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  // The credential intake: the verified principal, attached before every guard
  // as the session intake attaches it.
  app.use((req: { user?: object }, _res: unknown, next: () => void) => {
    req.user = { ...caller, id: caller.sub, userId: caller.sub };
    next();
  });
  configureApp(app, { skipCors: true });
  await app.init();
});

afterAll(async () => {
  process.env = saved;
  await app?.close();
  await db?.stop();
  jest.restoreAllMocks();
});

const exportOf = (who: typeof caller, userId = who.sub) => {
  caller = who;
  return request(app.getHttpServer())
    .post('/api/v1/gdpr/data-export')
    .send({ userId, format: 'json' });
};

describe('J136 one export after a cancellation, whole chain', () => {
  it('answers the export of the cancelled school', async () => {
    const answer = await exportOf(cancelled);
    expect([answer.status, answer.body.error?.code]).toEqual([201, undefined]);
    expect(
      await prisma.audit_logs.count({
        where: {
          tenant_id: cancelled.tenant_id,
          action: 'LIFECYCLE_RETAINED_PATH_USED',
        },
      }),
    ).toBeGreaterThan(0);
  });

  it('asks payment on another route of the lapsed, cancelled school', async () => {
    caller = cancelled;
    const answer = await request(app.getHttpServer()).get(
      `/api/v1/gdpr/consents/${cancelled.sub}`,
    );
    expect(answer.status).toBe(402);
  });

  it('refuses that route as cancelled once the payment question is past', async () => {
    await prisma.tenant_subscription.update({
      where: { tenant_id: cancelled.tenant_id },
      data: { status: 'active' },
    });
    // A refusal is cached for a minute; the row changed under the guard.
    await app.get(CacheService).del(`sub:status:${cancelled.tenant_id}`);
    caller = cancelled;
    const answer = await request(app.getHttpServer()).get(
      `/api/v1/gdpr/consents/${cancelled.sub}`,
    );
    expect([answer.status, answer.body.error?.code]).toEqual([
      403,
      'TENANT.SERVICE.CANCELLED',
    ]);
  });

  it('asks payment of a lapsed school that never cancelled', async () => {
    const answer = await exportOf(trading);
    expect(answer.status).toBe(402);
  });

  it('opens no other school to the cancelled one', async () => {
    const answer = await exportOf(cancelled, trading.sub);
    expect(answer.status).toBeGreaterThanOrEqual(403);
    expect(answer.status).toBeLessThan(500);
  });
});
