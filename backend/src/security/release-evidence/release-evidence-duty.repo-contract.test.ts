/**
 * Feature 80 FR-023.a / FR-023.b: the whole way. AppModule with every global
 * guard over the replayed migration chain; a person who holds only the roster
 * duty and the stored operator grant records, corrects and reads evidence.
 * Replaced: the credential intake, the search engine and the signed roster.
 * The second factor is the stored elevation the product reads.
 */
import { createHash, randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { ThrottlerStorage } from '@nestjs/throttler';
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
import { PrismaService } from '../../prisma/prisma.service';
import { SearchService } from '../../search/search.service';
import * as write from './release-evidence-write.helper';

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

const RECORD = 'security.release_evidence.record';
const READ = 'security.release_evidence.read';
const ROUTE = '/api/v1/security/release-evidence';
const MANIFEST = 'a'.repeat(64);
const ARTIFACT = 'b'.repeat(64);

interface Person {
  id: string;
  session: string;
  factor: string;
}

const saved = { ...process.env };
let db: Awaited<ReturnType<typeof startWholeChain>>;
let app: INestApplication;
let caller: Record<string, unknown> = {};
const people = {} as Record<
  | 'recorder'
  | 'reader'
  | 'rosteredOnly'
  | 'grantedOnly'
  | 'schoolMember'
  | 'labelOnly',
  Person
>;

const sql = (text: string) => db.prisma.$executeRawUnsafe(text);

async function person(
  grant: boolean,
  tenant: string | null = null,
): Promise<Person> {
  const { prisma } = db;
  const { id, email } = await providerSubject(prisma);
  await prisma.$executeRaw`INSERT INTO public.profiles (id, status, email, tenant_id) VALUES (${id}::uuid, 'active', ${email}, ${tenant}::uuid) ON CONFLICT (id) DO UPDATE SET status = 'active', tenant_id = ${tenant}::uuid`;
  const made = { id, session: randomUUID(), factor: randomUUID() };
  await sql(
    `INSERT INTO auth.mfa_factors (id, user_id, factor_type, status) VALUES ('${made.factor}', '${id}', 'totp', 'verified')`,
  );
  await sql(
    `INSERT INTO public.bff_session_principals (user_id, epoch) VALUES ('${id}', 0) ON CONFLICT DO NOTHING`,
  );
  if (!grant) return made;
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
  return made;
}

/** A proof of this session, `minutes` old; earlier proofs are withdrawn. */
async function stepUp(p: Person, minutes = 0): Promise<void> {
  await sql(
    `UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp() WHERE subject_user_id = '${p.id}'`,
  );
  await sql(
    `INSERT INTO public.auth_mfa_elevations (subject_user_id, provider_session_id, factor_id, principal_epoch, elevated_at)
     VALUES ('${p.id}', '${p.session}', '${p.factor}', 0, clock_timestamp() - interval '${minutes} minutes')`,
  );
}

function as(p: Person, extra: Record<string, unknown> = {}) {
  caller = {
    sub: p.id,
    id: p.id,
    userId: p.id,
    tenant_id: null,
    sessionId: p.session,
    ...extra,
  };
}

function evidence(change: Record<string, unknown> = {}) {
  return {
    intent_id: randomUUID(),
    release_manifest_digest: MANIFEST,
    artifact_digest: ARTIFACT,
    surface: 'backend',
    tree_hash: 'c'.repeat(40),
    kind: 'SCAN',
    result: 'FAIL',
    population_count: 4,
    ...change,
  };
}

// The key is the intent id, as the portal sends it.
const post = (body: object) =>
  request(app.getHttpServer())
    .post(ROUTE)
    .set('Idempotency-Key', (body as { intent_id: string }).intent_id)
    .send(body);
const LATEST = '?surface=backend';
const get = (path = '') => request(app.getHttpServer()).get(`${ROUTE}${path}`);
const rows = () => db.prisma.release_evidence.count();
const code = (res: request.Response) =>
  (res.body as { error?: { code?: string } }).error?.code;

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, env);
  db = await startWholeChain();
  const school = randomUUID();
  await db.prisma.tenants.create({
    data: {
      id: school,
      name: 'Acacia School',
      slug: 'acacia',
      type: 'school',
      country_code: 'KE',
    },
  });
  people.recorder = await person(true);
  people.reader = await person(true);
  people.rosteredOnly = await person(false);
  people.grantedOnly = await person(true);
  people.schoolMember = await person(true, school);
  people.labelOnly = await person(false);
  for (const p of Object.values(people)) await stepUp(p);
  await db.prisma.release_profile_manifests.create({
    data: {
      manifest_id: 'release-1',
      generation: 1,
      artifact_manifest_id: ARTIFACT,
      catalogue_digest: 'd'.repeat(64),
      manifest_digest: MANIFEST,
      effective_from: new Date(Date.now() - 60_000),
      effective_to: new Date(Date.now() + 3_600_000),
    },
  });
  const now = Date.now();
  const entry = (id: string, capabilities: string[]) => ({
    person_id: id,
    capabilities,
    effective_from: new Date(now - 60_000).toISOString(),
    expires_at: new Date(now + 3_600_000).toISOString(),
    revoked: false,
  });
  const roster = rosterFixture({
    target: INSTALLED_TARGET,
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    rawEntries: [
      entry(people.recorder.id, [RECORD]),
      entry(people.reader.id, [READ]),
      entry(people.rosteredOnly.id, [RECORD, READ]),
      entry(people.schoolMember.id, [RECORD, READ]),
    ],
  }).current();
  const { AppModule } =
    jest.requireActual<typeof import('../../app.module')>('../../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({ current: () => Promise.resolve(roster) })
    // The rate limit is its own spec; every case here is one person's burst.
    .overrideProvider(ThrottlerStorage)
    .useValue({
      increment: () =>
        Promise.resolve({
          totalHits: 1,
          timeToExpire: 60,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
    })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = caller;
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

describe('release evidence by the rostered duty', () => {
  it('FR-023.a records, corrects and replays; FR-023.b lists the releases', async () => {
    const { recorder } = people;
    as(recorder);
    const releases = await get('/releases');
    expect(releases.status).toBe(200);
    expect(releases.body.data.items).toEqual([
      expect.objectContaining({
        release_manifest_digest: MANIFEST,
        artifact_digest: ARTIFACT,
      }),
    ]);

    const first = evidence();
    const made = await post(first);
    expect([made.status, made.body.data.recorded_by]).toEqual([
      201,
      recorder.id,
    ]);
    const count = await rows();

    // The stored answer to the same intent, without a response cache.
    const again = await post(first);
    expect([again.status, again.body.data.id]).toEqual([
      201,
      made.body.data.id,
    ]);
    // Same intent, other content, under the same request key.
    const other = await post({ ...first, result: 'PASS' });
    expect([other.status, code(other)]).toEqual([
      409,
      'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST',
    ]);
    expect(await rows()).toBe(count);

    const fixed = await post(
      evidence({ result: 'PASS', supersedes_id: made.body.data.id }),
    );
    expect([fixed.status, fixed.body.data.supersedes_id]).toEqual([
      201,
      made.body.data.id,
    ]);
  });

  it('FR-023.b the read duty pages the records and reads the latest', async () => {
    as(people.reader);
    const first = await get('/records?limit=1');
    expect(first.status).toBe(200);
    expect(first.body.data.items).toHaveLength(1);
    const next = await get(
      `/records?limit=1&cursor=${first.body.data.next_cursor as string}`,
    );
    expect(next.body.data.items[0].superseded_by_id).toBe(
      first.body.data.items[0].id,
    );
    // Past the duty: this deployment has no running artifact to answer for.
    expect(code(await get(LATEST))).toBe('SECURITY.EVIDENCE.MISSING');
    expect((await get('/records?limit=101')).status).toBe(400);
  });

  it('FR-023 one duty does not give the other', async () => {
    const count = await rows();
    as(people.reader);
    expect((await post(evidence())).status).toBe(403);
    expect((await get('/releases')).status).toBe(403);
    as(people.recorder);
    expect((await get(LATEST)).status).toBe(403);
    expect((await get('/records')).status).toBe(403);
    expect(await rows()).toBe(count);
  });

  const REFUSED: [string, () => void][] = [
    ['a rostered person with no grant', () => as(people.rosteredOnly)],
    ['a granted person the roster does not name', () => as(people.grantedOnly)],
    ['a school member with the grant', () => as(people.schoolMember)],
    [
      'a role label only',
      () => as(people.labelOnly, { roles: ['platform_operator', 'admin'] }),
    ],
    [
      'a support session',
      () => as(people.recorder, { actorSub: people.reader.id }),
    ],
  ];

  it.each(REFUSED)('FR-023 refuses %s on every route', async (_who, sign) => {
    const count = await rows();
    sign();
    const answers = await Promise.all([
      post(evidence()),
      get(LATEST),
      get('/records'),
      get('/releases'),
    ]);
    expect(answers.map((a) => a.status)).toEqual([403, 403, 403, 403]);
    expect(await rows()).toBe(count);
  });

  it('FR-023.a without a fresh second factor nothing is written and the intent stays free', async () => {
    const { recorder } = people;
    const body = evidence({ kind: 'SBOM' });
    const count = await rows();
    await stepUp(recorder, 6);
    as(recorder);
    const stale = await post(body);
    expect([stale.status, code(stale), await rows()]).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
      count,
    ]);
    // The same age still reads: a read takes the platform window.
    await stepUp(people.reader, 6);
    as(people.reader);
    expect((await get('/records')).status).toBe(200);
    await stepUp(people.reader, 16);
    expect(code(await get('/records'))).toBe('SECURITY.STEP_UP.REQUIRED');

    as(recorder, { sessionId: randomUUID() });
    expect(code(await post(body))).toBe('SECURITY.STEP_UP.REQUIRED');

    await stepUp(recorder);
    as(recorder);
    expect((await post(body)).status).toBe(201);
    expect(await rows()).toBe(count + 1);
  });

  it('FR-023.a a proof withdrawn during the lock wait refuses the write and a stored answer', async () => {
    const { recorder } = people;
    await stepUp(recorder);
    as(recorder);
    const stored = evidence({ kind: 'HEADERS' });
    expect((await post(stored)).status).toBe(201);
    const count = await rows();
    const lock = write.lockIntent;
    for (const body of [evidence({ kind: 'PROVENANCE' }), stored]) {
      await stepUp(recorder);
      const spy = jest
        .spyOn(write, 'lockIntent')
        .mockImplementationOnce(async (tx, intent) => {
          await lock(tx, intent);
          await tx.$executeRaw`UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp() WHERE subject_user_id = ${recorder.id}::uuid`;
        });
      const refused = await post(body);
      expect([refused.status, code(refused)]).toEqual([
        403,
        'SECURITY.STEP_UP.REQUIRED',
      ]);
      spy.mockRestore();
    }
    expect(await rows()).toBe(count);
  });
});
