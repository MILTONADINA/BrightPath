/**
 * Feature 30 FR-094 (AS-R10-AC1): a rostered operator needs a live stored
 * platform operator grant on every read and write of these platform routes.
 * Real HTTP, real guards and PostgreSQL semantics; the signed roster is read
 * through its port.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { type INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import {
  startWholeChain,
  providerSubject,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { COHORT_PROFILE_STEP_UP } from './cohort-profiles-capability.port';
import { CohortProfilesModule } from './cohort-profiles.module';
import { claimsCheck } from './testing/operator-write.spec-helper';

jest.setTimeout(240_000);

const origin = 'https://portal.example';
const key = {
  id: 'test',
  handleKey: randomBytes(32),
  encryptionKey: randomBytes(32),
};
const crypto = new BffSessionCrypto('test', [key]);
const policy = new BffHttpPolicy(origin, 300, crypto);
const { handle } = crypto.createHandle();
const CAPABILITIES = [
  'profile.claims.read',
  'profile.claims.check',
  'release.cohort.read',
  'release.manifest.read',
];
const HOUR = 3_600_000;
type Held = 'live' | 'revoked' | 'ended' | 'future' | 'none';
const HELD: Held[] = ['live', 'revoked', 'ended', 'future', 'none'];

let app: INestApplication;
let db: Awaited<ReturnType<typeof startWholeChain>>;
const people = {} as Record<Held, string>;
let userId = '';
let support = false;

async function operator(held: Held): Promise<string> {
  const { prisma } = db;
  const { id, email } = await providerSubject(prisma);
  await prisma.$executeRaw`INSERT INTO public.profiles (id, status, email) VALUES (${id}::uuid, 'active', ${email}) ON CONFLICT (id) DO UPDATE SET status = 'active'`;
  if (held === 'none') return id;
  const now = Date.now();
  const digest = createHash('sha256').update(id).digest('hex');
  await prisma.access_grants.create({
    data: {
      principal_id: id,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      operations: ['platform.tenant.provision'],
      mfa_condition: 'REQUIRED',
      effective_from: new Date(held === 'future' ? now + HOUR : now - 2 * HOUR),
      effective_to: held === 'ended' ? new Date(now - HOUR) : null,
      status: held === 'revoked' ? 'REVOKED' : 'ACTIVE',
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: digest,
      grant_key: digest,
    },
  });
  return id;
}

@Module({})
class OperatorReadsRuntime {}

beforeAll(async () => {
  db = await startWholeChain();
  const { prisma } = db;
  for (const held of HELD) people[held] = await operator(held);
  const now = Date.now();
  const roster = rosterFixture({
    target: INSTALLED_TARGET,
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + HOUR),
    rawEntries: HELD.map((held) => ({
      person_id: people[held],
      capabilities: CAPABILITIES,
      effective_from: new Date(now - 60_000).toISOString(),
      expires_at: new Date(now + HOUR).toISOString(),
      revoked: false,
    })),
  }).current();
  const mod = await Test.createTestingModule({
    imports: [
      CohortProfilesModule,
      {
        module: OperatorReadsRuntime,
        global: true,
        providers: [{ provide: PrismaService, useValue: prisma }],
        exports: [PrismaService],
      },
    ],
  })
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({ current: () => Promise.resolve(roster) })
    // Always stepped up, so a write is refused by the grant rule alone.
    .overrideProvider(COHORT_PROFILE_STEP_UP)
    .useValue({ hasFreshElevation: () => Promise.resolve(true) })
    .compile();
  app = mod.createNestApplication();
  app.useGlobalGuards(
    new BffRequestIntakeGuard(policy, {
      authenticate: jest.fn().mockImplementation(async () => ({
        sub: userId,
        userId,
        tenant_id: null,
        ...(support ? { actorSub: randomUUID() } : {}),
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
  await db?.stop();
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

const READS = [
  `/profile/claims/tenants/${randomUUID()}`,
  '/control/cohorts?limit=25',
  '/control/manifests?limit=25',
  '/profile/operator-choices/schools?limit=25',
  '/profile/operator-choices/profiles',
];

async function statuses(): Promise<number[]> {
  const found: number[] = [];
  for (const path of READS) found.push((await call(path)).status);
  return found;
}

describe('FR-094 rostered operator and stored grant', () => {
  // Before any write: the roster is installed and nothing is recorded yet.
  it('AS-R11-AC1: reads answer on a freshly installed roster', async () => {
    userId = people.live;
    await call('/profile/operator-choices/schools?limit=25').expect(200);
    await call('/profile/operator-choices/profiles').expect(200);
  });

  // First: the admitted write records the roster order the reads compare with.
  it('AS-R10-AC1: a live grant and roster entry are admitted', async () => {
    userId = people.live;
    await call('/profile/claims/check', claimsCheck).expect(200);
    expect(await statuses()).toEqual([200, 200, 200, 200, 200]);
  });

  it.each(HELD.filter((held) => held !== 'live'))(
    'AS-R10-AC1: a %s grant is refused on every read and on a write',
    async (held) => {
      userId = people[held];
      expect(await statuses()).toEqual([403, 403, 403, 403, 403]);
      await call('/profile/claims/check', claimsCheck).expect(403);
    },
  );

  it('AS-R10-AC1: an impersonated session of a live operator is refused', async () => {
    userId = people.live;
    support = true;
    expect(await statuses()).toEqual([403, 403, 403, 403, 403]);
    support = false;
  });
});
