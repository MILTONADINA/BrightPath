import { randomUUID } from 'node:crypto';
import { type INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import {
  startWholeChain,
  providerSubject,
  signUp,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { RELEASE_AUTHORITY_BOOT } from '../release-authority/release-authority-gate.helper';
import { installEvidenceRoster } from './testing/operator-evidence-roster.spec-helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { PrismaService } from '../prisma/prisma.service';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { RosterOperatorScreenAdmission } from '../ux-journeys/operator-screen-admission';
import {
  platformScopeOperations,
  openedRouteOperations,
} from '../ux-journeys/platform-operator-operations.helper';
import { CohortProfilesModule } from './cohort-profiles.module';
import {
  budgetRecord,
  claimsCheck,
  localeEvidence,
  signalInventory,
} from './testing/operator-write.spec-helper';

jest.setTimeout(240_000);
const origin = 'https://portal.example';
const crypto = new BffSessionCrypto('test', [
  {
    id: 'test',
    handleKey: Buffer.alloc(32, 1),
    encryptionKey: Buffer.alloc(32, 2),
  },
]);
const policy = new BffHttpPolicy(origin, 300, crypto);
const { handle } = crypto.createHandle();
const capabilities = [
  'profile.claims.read',
  'profile.claims.check',
  'profile.budget.record',
  'profile.locale.submit',
  'profile.locale.admit',
  'ops.signal_inventory.draft',
  'ops.signal_inventory.approve',
];
const operations = [
  'profile.claims.tenant_read',
  'profile.claims.check',
  'profile.budget.record',
  'profile.locale.evidence_submit',
  'profile.locale.admit',
  'ops.signal_inventory.draft',
  'ops.signal_inventory.approve',
];
const budget = {
  ...budgetRecord,
  device: {
    model: 'test',
    os: 'test',
    ram_mb: 2048,
    storage_gb: 32,
    browser: 'test',
  },
  network: { name: 'test', downlink_kbps: 500, rtt_ms: 50 },
  power_condition: 'battery',
  storage_condition: 'full',
  percentile: 95,
  sample_size: 50,
  window_start: '2026-01-01T00:00:00Z',
  window_end: '2026-01-02T00:00:00Z',
};
const checks = {
  rtl: 'PASS',
  script_glyph: 'PASS',
  long_name: 'PASS',
  text_scale: 'PASS',
  keyboard: 'PASS',
  switch_access: 'PASS',
  screen_reader: 'PASS',
};
const evidence = {
  ...localeEvidence,
  review_kind: 'professional',
  review_ref: 'review',
  a11y_ref: 'report',
  wcag_level: 'WCAG_2_2_AA',
  journeys: ['login', 'recovery'].map((journey) => ({
    journey,
    checks,
    evidence_ref: journey,
  })),
};
const writes: [string, object, number][] = [
  ['/profile/claims/check', claimsCheck, 200],
  ['/profile/budgets', budget, 201],
  [
    '/profile/locales/sw/evidence-submissions',
    { ...evidence, intent_id: 'submit' },
    201,
  ],
  [
    '/ops/signal-inventory-drafts',
    { ...signalInventory, intent_id: 'draft' },
    201,
  ],
  ['/profile/locales/sw/admission', evidence, 201],
  ['/ops/signal-inventories', signalInventory, 201],
];
let app: INestApplication;
let roster: Awaited<ReturnType<typeof installEvidenceRoster>>;
@Module({})
class EvidenceTestRuntime {}
let db: Awaited<ReturnType<typeof startWholeChain>>;
let author: string,
  reviewer: string,
  outsider: string,
  school: Awaited<ReturnType<typeof signUp>>;
let userId: string;
let tenantId: string | null = null;
let support = false;
let sessionId = randomUUID();
const saved = { ...process.env };

async function operator(granted: boolean) {
  const { prisma } = db;
  const { id, email } = await providerSubject(prisma);
  await prisma.$executeRaw`INSERT INTO public.profiles (id, status, email) VALUES (${id}::uuid, 'active', ${email}) ON CONFLICT (id) DO UPDATE SET status = 'active'`;
  if (granted)
    await prisma.access_grants.create({
      data: {
        principal_id: id,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        operations: ['platform.tenant.provision'],
        mfa_condition: 'REQUIRED',
        effective_from: new Date(Date.now() - 60000),
        status: 'ACTIVE',
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: id.replaceAll('-', '').padEnd(64, '0'),
      },
    });
  await prisma.mfa_factor_bindings.create({
    data: {
      user_id: id,
      provider_factor_id: `factor-${id}`,
      status: 'ACTIVE',
      factor_version: 1,
      enrolment_session_id: randomUUID(),
      enrolment_generation: 0,
      enrolment_handle_digest: 'd',
      pending_expires_at: new Date(Date.now() + 60000),
      activated_at: new Date(),
    },
  });
  return id;
}

beforeAll(async () => {
  db = await startWholeChain();
  const { prisma } = db;
  author = await operator(true);
  reviewer = await operator(true);
  outsider = await operator(false);
  school = await signUp(prisma);
  roster = await installEvidenceRoster(
    [author, reviewer],
    [...capabilities, 'release.cohort.read', 'release.manifest.read'],
  );
  const runtime = {
    context: {
      policy,
      crypto,
      store: {
        load: async () => ({
          binding: { userId, tenantId, sessionId, generation: 1 },
        }),
      },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: new MfaBindingStore(prisma),
      elevations: new SessionElevationStore(prisma),
      platformOperator: (id, now) =>
        holdsLivePlatformOperator(prisma, id, new Date(now)),
    }),
  };
  const mod = await Test.createTestingModule({
    imports: [
      CohortProfilesModule,
      {
        module: EvidenceTestRuntime,
        global: true,
        providers: [
          { provide: PrismaService, useValue: prisma },
          { provide: RELEASE_AUTHORITY_BOOT, useValue: roster.boot },
          { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
        ],
        exports: [
          PrismaService,
          RELEASE_AUTHORITY_BOOT,
          WEB_CEREMONIES_RUNTIME,
        ],
      },
    ],
  }).compile();
  app = mod.createNestApplication();
  app.useGlobalGuards(
    new BffRequestIntakeGuard(policy, {
      authenticate: jest.fn().mockImplementation(async () => ({
        sub: userId,
        userId,
        tenant_id: tenantId,
        ...(support ? { actorSub: outsider } : {}),
      })),
    }),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await roster?.remove();
  await db?.stop();
  process.env = saved;
});

function call(path: string, body?: object) {
  const http = request(app.getHttpServer());
  return (body ? http.post(path).send(body) : http.get(path)).set({
    Cookie: `${BFF_COOKIE}=${handle}`,
    Origin: origin,
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Dest': 'empty',
    'X-BP-CSRF': policy.csrfToken(handle),
  });
}
async function elevate() {
  await new SessionElevationStore(db.prisma).grant(
    { tenantId: null, userId, sessionId, sessionGeneration: 1 },
    'PLATFORM_TENANT_LIFECYCLE',
    { id: `factor-${userId}`, version: 1 },
    'PASSWORD_TOTP',
  );
}

it('AC1 AC2 AC3 real HTTP, signed roster, live grant, elevation and stored drafter', async () => {
  const read = '/profile/claims/tenants/' + randomUUID();
  for (const [index, [path, body, status]] of writes.entries()) {
    const approval = index >= 4;
    const actor = approval ? reviewer : author;
    for (const id of [outsider, school.founder, actor]) {
      userId = id;
      tenantId = id === school.founder ? school.tenantId : null;
      support = id === actor;
      await call(path, body).expect(403);
      await call(read).expect(403);
    }
    support = false;
    sessionId = randomUUID();
    if (approval) {
      userId = author;
      await elevate();
      await call(path, body).expect(403);
      userId = reviewer;
      sessionId = randomUUID();
    }
    const denied = await call(path, body).expect(403);
    expect(denied.body).toMatchObject({ code: 'LIFECYCLE.STEP_UP.REQUIRED' });
    await elevate();
    await call(path, body).expect(status);
  }
  const result = await call(read).expect(200);
  expect(result.body).toMatchObject({
    profile: null,
    cells: expect.any(Array),
  });
  for (const url of [
    '/control/cohorts?limit=25',
    '/control/manifests?limit=25',
  ]) {
    await call(url).expect(200);
    support = true;
    await call(url).expect(403);
    support = false;
  }
});

it('AC1 projects only opened evidence routes for stored grants', async () => {
  const published = new Set(
    (await openedRouteOperations(async () => true)).map(
      (row) => row.operationId,
    ),
  );
  // After the writes above, so the roster order is recorded (FR-056).
  const screens = new RosterOperatorScreenAdmission(
    db.prisma,
    app.get(OPERATOR_ROSTER_SOURCE, { strict: false }),
    app.get(OPERATOR_ROSTER_MARK, { strict: false }),
  );
  const held = (principalId: string) =>
    platformScopeOperations(db.prisma, { principalId, published }, screens);
  expect([...(await held(author))]).toEqual(expect.arrayContaining(operations));
  expect((await held(outsider)).size).toBe(0);
  expect(await openedRouteOperations(async () => false)).toEqual([]);
});
