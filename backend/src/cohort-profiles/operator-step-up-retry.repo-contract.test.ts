/**
 * Feature 30 FR-061: an operator write refused for a missing second factor
 * writes nothing, so the same intent is retried under the same key after the
 * step-up and runs once. AppModule with every global guard and the real
 * IdempotencyInterceptor over the replayed migration chain. Replaced: the
 * credential intake, the search engine, the signed roster, the second-factor
 * answer and the two unbound naming sources.
 */
import { createHash, randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { configureApp } from '../app-setup';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { DUTY_RULE_AUTHORITY } from '../auth/duty-conflicts/duty-rule-authority.port';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import {
  providerSubject,
  startWholeChain,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from '../search/search.service';
import { COHORT_PROFILE_STEP_UP } from './cohort-profiles-capability.port';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  PROFILE_CELL_OPERATOR_AUTHORITY,
} from './cohort-profile-lifecycle.port';
import {
  budgetRecord,
  localeEvidence,
  signalInventory,
} from './testing/operator-write.spec-helper';

jest.setTimeout(300_000);

const env = {
  NODE_ENV: 'test',
  EVENT_FEED_CURSOR_SECRET: 'fixture-event-feed-cursor-secret-32-ch',
  FRONTEND_URL: 'https://portal.brightpath.example',
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'a'.repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-role',
  SUPABASE_JWT_SECRET: 'fixture-user-jwt-secret-32-characters',
};

const saved = { ...process.env };
let db: Awaited<ReturnType<typeof startWholeChain>>;
let app: INestApplication;
let operatorId = '';
let fresh = false;

const MEMBER_SCHOOL = randomUUID();
const secondFactor = () => Promise.resolve(fresh);
const standing = () => Promise.resolve(true);

// Platform role grants and duty rules use a tenantless browser elevation,
// not the tenant-scoped Bearer reauthentication proof.
const dutyPath = 'access/duty-rules/platform/drafts';
const crypto = new BffSessionCrypto('v1', [
  {
    id: 'v1',
    handleKey: Buffer.alloc(32, 1),
    encryptionKey: Buffer.alloc(32, 2),
  },
]);
const policy = new BffHttpPolicy(env.FRONTEND_URL, 3600, crypto);
const { handle } = crypto.createHandle();
const sessionId = randomUUID();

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
  operatorId = await operator();
  const binding = {
    userId: operatorId,
    tenantId: null,
    sessionId,
    generation: 1,
  };
  const intake = new BffRequestIntakeGuard(policy, {
    authenticate: jest.fn().mockResolvedValue({
      sub: operatorId,
      userId: operatorId,
      tenant_id: null,
      sessionId,
    }),
  });
  await db.prisma.tenants.create({
    data: {
      id: MEMBER_SCHOOL,
      name: 'Acacia School',
      slug: 'acacia',
      type: 'school',
      country_code: 'KE',
    },
  });
  const now = Date.now();
  const roster = rosterFixture({
    target: INSTALLED_TARGET,
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    rawEntries: [
      {
        person_id: operatorId,
        capabilities: [
          'profile.budget.record',
          'profile.locale.submit',
          'ops.signal_inventory.draft',
        ],
        effective_from: new Date(now - 60_000).toISOString(),
        expires_at: new Date(now + 3_600_000).toISOString(),
        revoked: false,
      },
    ],
  }).current();
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({ current: () => Promise.resolve(roster) })
    .overrideProvider(COHORT_PROFILE_STEP_UP)
    .useValue({ hasFreshElevation: secondFactor })
    .overrideProvider(PROFILE_CELL_OPERATOR_AUTHORITY)
    .useValue({ isPlatformOperator: standing, hasFreshStepUp: secondFactor })
    .overrideProvider(COHORT_PROFILE_LIFECYCLE_AUTHORITY)
    .useValue({ isNamedDrafter: standing, isNamedApprover: standing })
    .overrideProvider(DUTY_RULE_AUTHORITY)
    .useValue({ isPlatformOperator: standing, hasFreshStepUp: secondFactor })
    .overrideProvider(WEB_CEREMONIES_RUNTIME)
    .useValue({
      context: { policy, crypto, store: { load: async () => ({ binding }) } },
      purposeElevation: {
        isElevated: async (ctx: typeof binding, purpose: string) =>
          fresh &&
          purpose === 'PLATFORM_ROLE_GRANT' &&
          ctx.sessionId === sessionId,
      },
    })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        if (context.getClass().name === 'PlatformDutyRulesController')
          return intake.canActivate(context);
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: operatorId,
          id: operatorId,
          userId: operatorId,
          tenant_id: null,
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

const WRITES: [string, string, () => object, () => Promise<number>][] = [
  [
    'performance budget',
    'profile/budgets',
    () => ({
      ...budgetRecord,
      intent_id: randomUUID(),
      device: {
        model: 'entry-android',
        os: 'Android 11',
        ram_mb: 2048,
        storage_gb: 32,
        browser: 'Chrome',
      },
      network: { name: '3g', downlink_kbps: 750, rtt_ms: 300 },
      power_condition: 'battery',
      storage_condition: 'half full',
      percentile: 75,
      sample_size: 30,
      window_start: '2026-12-01T00:00:00Z',
      window_end: '2026-12-02T00:00:00Z',
    }),
    () => db.prisma.performance_budgets.count(),
  ],
  [
    'locale evidence draft',
    'profile/locales/sw/evidence-submissions',
    () => ({ ...localeEvidence, intent_id: randomUUID() }),
    () => db.prisma.platform_operator_drafts.count(),
  ],
  [
    'signal inventory draft',
    'ops/signal-inventory-drafts',
    () => ({ ...signalInventory, intent_id: randomUUID() }),
    () => db.prisma.platform_operator_drafts.count(),
  ],
  [
    'profile cell draft',
    'profile/cells/drafts',
    () => ({
      intent_id: randomUUID(),
      profile_key: 'first-school',
      reason: 'first set',
      cells: [
        {
          dimension: 'locale',
          subject: 'en',
          label: 'English',
          status: 'UNAVAILABLE',
        },
      ],
    }),
    () => db.prisma.profile_cell_drafts.count(),
  ],
  [
    'cohort membership draft',
    'control/cohort-memberships/drafts',
    () => ({
      intent_id: randomUUID(),
      tenant_id: MEMBER_SCHOOL,
      cohort_key: 'pilot',
      status: 'ACTIVE',
      reason: 'cohort review',
    }),
    () => db.prisma.cohort_membership_drafts.count(),
  ],
  [
    'platform duty-rule draft',
    dutyPath,
    () => ({
      intent_id: randomUUID(),
      base_version: 0,
      reason: 'separate preparing from approving',
      pairs: [
        {
          operation_a: 'institution_model.taxonomy_version.append',
          operation_b: 'tvet.certification_rule.version',
        },
      ],
    }),
    () => db.prisma.access_duty_platform_rule_drafts.count(),
  ],
];

describe('operator write retried after the second factor', () => {
  it.each(WRITES)(
    'FR-061 %s: refused, stepped up, retried under the same key, done once',
    async (_screen, path, body, rows) => {
      const before = await rows();
      const sent = body();
      const key = randomUUID();
      const send = () => {
        const call = request(app.getHttpServer())
          .post(`/api/v1/${path}`)
          .set('X-Idempotency-Key', key);
        if (path === dutyPath)
          call.set({
            Cookie: `${BFF_COOKIE}=${handle}`,
            Origin: env.FRONTEND_URL,
            'Sec-Fetch-Site': 'same-origin',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Dest': 'empty',
            'X-BP-CSRF': policy.csrfToken(handle),
          });
        return call.send(sent);
      };
      fresh = false;
      const refused = await send();
      expect([refused.status, await rows()]).toEqual([403, before]);
      fresh = true;
      const retried = await send();
      expect([retried.status, retried.body.success]).toEqual([201, true]);
      if (path === dutyPath) {
        fresh = false;
        await send().expect(403);
      }
      expect(await rows()).toBe(before + 1);
    },
  );
});
