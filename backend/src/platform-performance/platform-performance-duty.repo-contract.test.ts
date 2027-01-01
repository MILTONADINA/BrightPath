/**
 * AC-J056-3 and AC-J056-5 (feature 55): the platform performance duty on both
 * reads. The real guards, the signed roster file and PostgreSQL semantics; the
 * operator grant is written by the product's bootstrap command and the roster
 * order by a product write route. Nothing that decides authority is replaced.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { type INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AnalyticsPlatformMetricsController } from '../analytics/analytics-platform-metrics.controller';
import { StatsMetricsService } from '../analytics/stats-metrics.service';
import { StatsService } from '../analytics/stats.service';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { OperatorRosterInstallation } from '../auth/role-grants/operator-roster-installation.service';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import {
  providerSubject,
  signUp,
  startWholeChain,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { CohortProfilesModule } from '../cohort-profiles/cohort-profiles.module';
import { COHORT_PROFILE_STEP_UP } from '../cohort-profiles/cohort-profiles-capability.port';
import { installEvidenceRoster } from '../cohort-profiles/testing/operator-evidence-roster.spec-helper';
import { claimsCheck } from '../cohort-profiles/testing/operator-write.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_AUTHORITY_BOOT } from '../release-authority/release-authority-gate.helper';
import { RosterOperatorScreenAdmission } from '../ux-journeys/operator-screen-admission';
import {
  openedRouteOperations,
  platformScopeOperations,
} from '../ux-journeys/platform-operator-operations.helper';
import { PlatformPerformanceModule } from './platform-performance.module';

jest.setTimeout(300_000);

const DUTY = 'ops.platform_performance.read';
const SCREEN = 'platform.performance.read';
const READS = ['/platform/performance', '/analytics/performance/metrics'];

const origin = 'https://portal.example';
const key = {
  id: 'test',
  handleKey: randomBytes(32),
  encryptionKey: randomBytes(32),
};
const policy = new BffHttpPolicy(
  origin,
  300,
  new BffSessionCrypto('test', [key]),
);
const { handle } = new BffSessionCrypto('test', [key]).createHandle();

let app: INestApplication;
let db: Awaited<ReturnType<typeof startWholeChain>>;
let roster: Awaited<ReturnType<typeof installEvidenceRoster>>;
const saved = { ...process.env };
const people = {
  /** Rostered for the duty (and for the write that records the mark). */
  holder: '',
  /** A live grant, on the roster for another duty only. */
  otherDuty: '',
  /** A live grant, not on the roster. */
  unlisted: '',
  /** On the roster for the duty, with no grant. */
  noGrant: '',
  /** Holds the platform_admin role label and nothing else. */
  labelOnly: '',
};
let userId = '';
let tenantId: string | null = null;
let support = false;

@Module({})
class Runtime {}

async function operator(): Promise<string> {
  const { id, email } = await providerSubject(db.prisma);
  await db.prisma
    .$executeRaw`INSERT INTO public.profiles (id, status, email) VALUES (${id}::uuid, 'active', ${email}) ON CONFLICT (id) DO UPDATE SET status = 'active', tenant_id = NULL`;
  return id;
}

/** A further operator's grant, as the bootstrap wrote the first. */
async function copyOperatorGrant(from: string, to: string): Promise<void> {
  const [first] = await db.prisma.access_grants.findMany({
    where: { principal_id: from },
    take: 1,
  });
  const digest = randomBytes(32).toString('hex');
  await db.prisma.access_grants.create({
    data: {
      ...first,
      id: randomUUID(),
      principal_id: to,
      intent_id: randomUUID(),
      request_digest: digest,
      grant_key: digest,
    },
  });
}

beforeAll(async () => {
  db = await startWholeChain();
  const { prisma } = db;
  for (const name of Object.keys(people) as (keyof typeof people)[])
    people[name] = await operator();
  const bootstrapped = await bootstrapFirstPlatformOperator(prisma, {
    principalId: people.holder,
    reason: 'First platform operator',
  });
  if (!bootstrapped.ok) throw new Error(bootstrapped.reason);
  await prisma
    .$executeRaw`INSERT INTO public.user_roles (user_id, tenant_id, role) VALUES (${people.labelOnly}::uuid, NULL, 'platform_admin')`;
  await copyOperatorGrant(people.holder, people.otherDuty);
  await copyOperatorGrant(people.holder, people.unlisted);
  roster = await installEvidenceRoster(
    [people.holder, people.noGrant],
    [DUTY, 'profile.claims.check'],
  );

  const mod = await Test.createTestingModule({
    imports: [
      CohortProfilesModule,
      PlatformPerformanceModule,
      {
        module: Runtime,
        global: true,
        providers: [
          { provide: PrismaService, useValue: prisma },
          { provide: RELEASE_AUTHORITY_BOOT, useValue: roster.boot },
        ],
        exports: [PrismaService, RELEASE_AUTHORITY_BOOT],
      },
      {
        module: class Metrics {},
        imports: [RoleGrantsModule],
        controllers: [AnalyticsPlatformMetricsController],
        providers: [
          {
            provide: StatsService,
            useFactory: () => new StatsMetricsService(prisma),
          },
        ],
      },
    ],
  })
    // The one client of the replayed database, for the imported PrismaModule too.
    .overrideProvider(PrismaService)
    .useValue(prisma)
    // Always stepped up: the write below records the roster order.
    .overrideProvider(COHORT_PROFILE_STEP_UP)
    .useValue({ hasFreshElevation: () => Promise.resolve(true) })
    // A roster installed under a running process: the start did not record its
    // order (feature 30 FR-099).
    .overrideProvider(OperatorRosterInstallation)
    .useValue({})
    .compile();
  app = mod.createNestApplication();
  app.useGlobalGuards(
    new BffRequestIntakeGuard(policy, {
      authenticate: jest.fn().mockImplementation(async () => ({
        sub: userId,
        userId,
        tenant_id: tenantId,
        ...(support ? { actorSub: randomUUID() } : {}),
      })),
    }),
  );
  app.useGlobalPipes(new BrightPathValidationPipe());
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

const as = (person: string, tenant: string | null = null) => {
  userId = person;
  tenantId = tenant;
  support = false;
};

async function statuses(): Promise<number[]> {
  const found: number[] = [];
  for (const path of READS) found.push((await call(path)).status);
  return found;
}

/** What GET /me/capabilities answers this operator: the menu's source. */
async function menu(principalId: string): Promise<string[]> {
  const published = new Set(
    (await openedRouteOperations(async () => true)).map((r) => r.operationId),
  );
  const screens = new RosterOperatorScreenAdmission(
    db.prisma,
    app.get(OPERATOR_ROSTER_SOURCE, { strict: false }),
    app.get(OPERATOR_ROSTER_MARK, { strict: false }),
  );
  return [
    ...(await platformScopeOperations(
      db.prisma,
      { principalId, published },
      screens,
    )),
  ];
}

describe('J056 platform performance duty', () => {
  it('refuses a roster whose order nothing has recorded yet (FR-056)', async () => {
    as(people.holder);
    expect(await statuses()).toEqual([403, 403]);
    expect(await menu(people.holder)).not.toContain(SCREEN);
  });

  it('admits the rostered operator with a live grant, menu entry and reads', async () => {
    as(people.holder);
    await call('/profile/claims/check', claimsCheck).expect(200);
    expect(await menu(people.holder)).toContain(SCREEN);
    expect(await statuses()).toEqual([200, 200]);
  });

  it.each(['otherDuty', 'unlisted', 'noGrant', 'labelOnly'] as const)(
    'refuses the %s person on both reads and offers no entry',
    async (name) => {
      as(people[name]);
      expect(await statuses()).toEqual([403, 403]);
      expect(await menu(people[name])).not.toContain(SCREEN);
    },
  );

  it('refuses a support session of the holder', async () => {
    as(people.holder);
    support = true;
    expect(await statuses()).toEqual([403, 403]);
  });

  it('refuses a school account', async () => {
    const school = await signUp(db.prisma);
    as(school.founder, school.tenantId);
    expect(await statuses()).toEqual([403, 403]);
  });
});
