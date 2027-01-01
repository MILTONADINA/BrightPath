/**
 * Feature 33 FR-032 (J199): a redirect allowlist write refused for a stale
 * step-up writes nothing, so the same intent is retried under the same key
 * after the step-up and runs once. AppModule with every global guard and the
 * real IdempotencyInterceptor over the replayed migration chain. Replaced: the
 * session, the signed roster and the second-factor answer.
 */
import { createHash, randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { configureApp } from '../../app-setup';
import { OPERATOR_ROSTER_SOURCE } from '../../auth/role-grants/authority-source.ports';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import {
  providerSubject,
  startWholeChain,
} from '../../auth/role-grants/testing/tenant-owner.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PurposeElevationVerifier } from '../../auth/web-credentials/purpose-elevation.helper';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.runtime';
import { PrismaService } from '../../prisma/prisma.service';
import { SearchService } from '../../search/search.service';
import { RedirectAllowlistService } from './redirect-allowlist.service';

jest.mock('../../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: () => true,
}));
jest.mock('../../auth/web-ceremonies/ceremony-context.helper', () => ({
  ...jest.requireActual<object>(
    '../../auth/web-ceremonies/ceremony-context.helper',
  ),
  resolveCeremonyContext: (_deps: unknown, req: { user: { sub: string } }) =>
    Promise.resolve({
      tenantId: null,
      userId: req.user.sub,
      sessionId: 'session-1',
      generation: 1,
    }),
}));

jest.setTimeout(300_000);

const env = {
  NODE_ENV: 'test',
  EVENT_FEED_CURSOR_SECRET: 'fixture-event-feed-cursor-secret-32-ch',
  FRONTEND_URL: 'https://portal.brightpath.example',
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'a'.repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  SUPABASE_JWT_SECRET: 'x'.repeat(40),
};

const saved = { ...process.env };
let db: Awaited<ReturnType<typeof startWholeChain>>;
let app: INestApplication;
let drafter = '';
let approver = '';
let signedIn = '';
let fresh = false;
const sessions = new Map<string, string>();

/** A live provider elevation of one session, the row the writer reads again. */
async function stepUp(person: string): Promise<void> {
  const session = randomUUID();
  await db.prisma
    .$executeRaw`INSERT INTO public.bff_session_principals (user_id, epoch)
    VALUES (${person}::uuid, 0) ON CONFLICT DO NOTHING`;
  await db.prisma.$executeRaw`INSERT INTO public.auth_mfa_elevations
    (subject_user_id, provider_session_id, factor_id, principal_epoch)
    SELECT user_id, ${session}, ${randomUUID()}, epoch
      FROM public.bff_session_principals WHERE user_id = ${person}::uuid`;
  sessions.set(person, session);
}

async function operator(): Promise<string> {
  const { prisma } = db;
  const { id, email } = await providerSubject(prisma);
  await prisma.$executeRaw`INSERT INTO public.profiles (id, status, email) VALUES (${id}::uuid, 'active', ${email}) ON CONFLICT (id) DO UPDATE SET status = 'active'`;
  const digest = createHash('sha256').update(id).digest('hex');
  await prisma.access_grants.create({
    data: {
      principal_id: id,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      operations: ['platform.tenant.provision'],
      mfa_condition: 'REQUIRED',
      effective_from: new Date(Date.now() - 3_600_000),
      status: 'ACTIVE',
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: digest,
      grant_key: digest,
    },
  });
  return id;
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, env);
  db = await startWholeChain();
  drafter = await operator();
  approver = await operator();
  await stepUp(drafter);
  await stepUp(approver);
  const from = new Date(Date.now() - 60_000);
  const to = new Date(Date.now() + 3_600_000);
  const roster = rosterFixture({
    target: INSTALLED_TARGET,
    issuedAt: from,
    expiresAt: to,
    rawEntries: [drafter, approver].map((person_id) => ({
      person_id,
      capabilities: [
        'platform.redirect_allowlist.draft.create',
        'platform.redirect_allowlist.publish',
      ],
      effective_from: from.toISOString(),
      expires_at: to.toISOString(),
      revoked: false,
    })),
  }).current();
  const runtime = {
    context: {},
    purposeElevation: new PurposeElevationVerifier({
      bindings: {
        active: () =>
          Promise.resolve([
            { providerFactorId: 'factor-1', factorVersion: 1 },
          ] as never),
      },
      elevations: {
        decide: () => Promise.resolve({ elevated: fresh }),
      } as never,
      platformOperator: () => Promise.resolve(true),
    }),
  };
  const { AppModule } =
    jest.requireActual<typeof import('../../app.module')>('../../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({ current: () => Promise.resolve(roster) })
    .overrideProvider(WEB_CEREMONIES_RUNTIME)
    .useValue(runtime)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: signedIn,
          id: signedIn,
          userId: signedIn,
          tenant_id: null,
          sessionId: sessions.get(signedIn),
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
});

/** Refused while stale, then the same key and body run exactly once. */
async function refusedThenDoneOnce(
  path: string,
  body: object,
  rows: () => Promise<number>,
) {
  const before = await rows();
  const key = randomUUID();
  const send = () =>
    request(app.getHttpServer())
      .post(`/api/v1/platform/redirect-allowlist/${path}`)
      .set('Idempotency-Key', key)
      .send(body);
  fresh = false;
  const refused = await send();
  expect([refused.status, await rows()]).toEqual([403, before]);
  fresh = true;
  const retried = await send();
  expect([retried.status, retried.body.success]).toEqual([201, true]);
  expect(await rows()).toBe(before + 1);
  return retried.body.data as { id: string };
}

it('FR-032 draft and publish: refused, stepped up, retried under the same key, done once', async () => {
  signedIn = drafter;
  const draft = await refusedThenDoneOnce(
    'drafts',
    {
      intent_id: randomUUID(),
      reason: 'domain change',
      surface: 'portal',
      origins: ['https://a.example.org'],
    },
    () => db.prisma.redirect_allowlist_version_drafts.count(),
  );
  signedIn = approver;
  await refusedThenDoneOnce(
    `drafts/${draft.id}/publish`,
    { intent_id: randomUUID(), reason: 'approved', base_version: 0 },
    () => db.prisma.redirect_allowlist_version_publications.count(),
  );
});

it('FR-032 ending: one operator ends and the next read refuses', async () => {
  signedIn = drafter;
  fresh = true;
  const reader = app.get(RedirectAllowlistService, { strict: false });
  const admitted = () =>
    reader
      .assertRedirectAllowed('https://a.example.org/x', 'portal', new Date())
      .then(
        () => true,
        () => false,
      );
  expect(await admitted()).toBe(true);
  await refusedThenDoneOnce(
    'endings',
    {
      intent_id: randomUUID(),
      reason: 'domain retired',
      surface: 'portal',
      origin: 'https://a.example.org',
    },
    () => db.prisma.redirect_allowlist_origin_endings.count(),
  );
  expect(await admitted()).toBe(false);
});
