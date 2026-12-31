/**
 * Feature 30 FR-092 / AS-J005-AC1..AC3: the shipped module, the real loader, the
 * real mark store and the real route. Only SupabaseGuard is stubbed, to say who
 * is signed in. The boot policy and roster keys are made here and never stored.
 */
import {
  type ExecutionContext,
  INestApplication,
  Logger,
  Module,
  Provider,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { COHORT_PROFILE_CAPABILITY_GRANTS } from '../../cohort-profiles/cohort-profiles-capability.port';
import { ProfileBudgetsService } from '../../cohort-profiles/profile-budgets.service';
import { ProfileEvidenceController } from '../../cohort-profiles/profile-evidence.controller';
import { ProfileLocaleAdmissionService } from '../../cohort-profiles/profile-locale-admission.service';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { ReleaseControlReadService } from '../../cohort-profiles/release-control-read.service';
import { ReleaseManifestAdmissionService } from '../../cohort-profiles/release-manifest-admission.service';
import { ReleaseManifestTransitionService } from '../../cohort-profiles/release-manifest-transition.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_AUTHORITY_BOOT } from '../../release-authority/release-authority-gate.helper';
import { sha256Digest } from '../../release-authority/release-authority-canonical.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testObservation,
  testPolicy,
  testSigner,
} from '../../release-authority/testing/release-authority.fixtures';
import { SupabaseGuard } from '../supabase.guard';
import { OPERATOR_ROSTER_SCHEMA } from './authority-operator-roster.helper';
import { OPERATOR_ROSTER_SOURCE } from './authority-source.ports';
import { FileOperatorRosterSource } from './operator-roster-file.source';
import { RoleGrantCohortProfilesGrants } from './role-grant-module-adapters';
import { RoleGrantsModule } from './role-grants.module';
import { RoleGrantsService } from './role-grants.service';

const OPERATOR = '33333333-3333-4333-8333-333333333333';
const STRANGER = '55555555-5555-4555-8555-555555555555';
const MEMBER = '22222222-2222-4222-8222-222222222222';
const READ = 'release.manifest.read';
const WRITE = 'profile.budget.record';
const VARIABLE = 'BRIGHTPATH_OPERATOR_ROSTER_FILE';

const owner = testSigner('owner-1');
const policy = testPolicy([
  { signer: testSigner('artifact-1'), roles: ['ARTIFACT_SIGNER'] },
  { signer: testSigner('profile-1'), roles: ['PROFILE_SIGNER'] },
  { signer: owner, roles: ['OWNER_APPROVER'] },
]);
const policyBytes = JSON.stringify(policy);
const installed = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
  target: TEST_TARGET,
  artifact_manifest_digest: sha256Digest('artifact'),
};

const at = (ms: number) => new Date(Date.now() + ms).toISOString();
function roster(signer = owner, expiresIn = 3_600_000, person = OPERATOR) {
  return signEnvelope(
    {
      schema: OPERATOR_ROSTER_SCHEMA,
      target: TEST_TARGET,
      sequence: 1,
      issued_at: at(-120_000),
      expires_at: at(expiresIn),
      entries: [person, MEMBER].map((person_id) => ({
        person_id,
        capabilities: [READ, WRITE],
        effective_from: at(-60_000),
        expires_at: at(3_600_000),
        revoked: false,
      })),
    },
    [signer],
  );
}

const dir = mkdtempSync(join(tmpdir(), 'roster-'));
const file = join(dir, 'roster.json');

let session: Record<string, unknown>;
// The boot provider is this object, so a case can change the boot.
const source: Record<string, unknown> = { ...installed };
let app: INestApplication;
let marks: Array<{ sequence: bigint; digest: string }>;
const manifests = jest.fn(() => Promise.resolve({ items: [] }));
const recordBudget = jest.fn();

/**
 * As in the app: the boot source comes from an async factory in another module
 * that does not export it.
 */
@Module({
  providers: [
    {
      provide: RELEASE_AUTHORITY_BOOT,
      useFactory: () => Promise.resolve(source),
    },
  ],
})
class BootModule {}

function prisma() {
  const profiles = [
    { id: OPERATOR, tenant_id: null },
    { id: STRANGER, tenant_id: null },
    { id: MEMBER, tenant_id: '11111111-1111-4111-8111-111111111111' },
  ].map((p) => ({ ...p, status: 'active', archived_at: null }));
  const table = {
    findFirst: () => Promise.resolve(marks[marks.length - 1] ?? null),
    create: ({ data }: { data: (typeof marks)[number] }) =>
      Promise.resolve(marks.push(data)),
  };
  const tx = {
    platform_operator_roster_marks: table,
    $executeRaw: () => Promise.resolve(1),
  };
  return {
    profiles: {
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          profiles.find(
            (p) => p.id === where.id && p.tenant_id === where.tenant_id,
          ) ?? null,
        ),
    },
    platform_operator_roster_marks: table,
    $transaction: (cb: (t: typeof tx) => unknown) => Promise.resolve(cb(tx)),
  };
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const providers = (
    Reflect.getMetadata('providers', RoleGrantsModule) as Provider[]
  ).filter((p) => p !== RoleGrantsService);
  const module = await Test.createTestingModule({
    imports: [BootModule],
    controllers: [
      CohortProfileReleaseControlController,
      ProfileEvidenceController,
    ],
    providers: [
      ...providers,
      CohortProfilesAccessService,
      {
        provide: COHORT_PROFILE_CAPABILITY_GRANTS,
        useExisting: RoleGrantCohortProfilesGrants,
      },
      { provide: PrismaService, useValue: prisma() },
      { provide: ProfileBudgetsService, useValue: { recordBudget } },
      { provide: ProfileLocaleAdmissionService, useValue: {} },
      { provide: ReleaseControlReadService, useValue: { manifests } },
      { provide: ReleaseManifestAdmissionService, useValue: {} },
      { provide: ReleaseManifestTransitionService, useValue: {} },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: unknown }>().user = session;
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  await app.init();
});

afterAll(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
  delete process.env[VARIABLE];
  jest.restoreAllMocks();
});

beforeEach(() => {
  Object.assign(source, installed);
  marks = [];
  manifests.mockClear();
  session = { sub: OPERATOR };
  process.env[VARIABLE] = file;
  writeFileSync(file, roster());
});

const loader = () =>
  app.get<{ current(tx: unknown): Promise<unknown> }>(OPERATOR_ROSTER_SOURCE);
/**
 * The product write route. It records the roster order at the grant check and
 * then asks for a step-up, which no one here has, so it has no other effect.
 */
const record = async () => {
  const response = await request(app.getHttpServer())
    .post('/profile/budgets')
    .send({})
    .expect(403);
  expect(response.body).toMatchObject({ code: 'LIFECYCLE.STEP_UP.REQUIRED' });
  expect(recordBudget).not.toHaveBeenCalled();
};
const read = () => request(app.getHttpServer()).get('/control/manifests');

describe('AS-J005-AC1 the installed roster admits its operator', () => {
  it('admits the rostered operator after a write path recorded the mark', async () => {
    await read().expect(403);
    expect(marks).toHaveLength(0);
    await record();
    expect(marks).toHaveLength(1);
    await read().expect(200);
    expect(manifests).toHaveBeenCalledTimes(1);
  });

  it('reads the file again on every check', async () => {
    await record();
    await read().expect(200);
    rmSync(file);
    await read().expect(403);
  });
});

describe('AS-J005-AC2 no roster, so the route refuses', () => {
  it.each<[string, () => void]>([
    ['no path configured', () => delete process.env[VARIABLE]],
    ['a relative path', () => (process.env[VARIABLE] = 'roster.json')],
    ['a missing file', () => rmSync(file)],
    ['an unreadable path', () => (process.env[VARIABLE] = dir)],
    ['an expired roster', () => writeFileSync(file, roster(owner, -1))],
    [
      'a foreign signature',
      () => writeFileSync(file, roster(testSigner('owner-1'))),
    ],
    ['no installed boot', () => (source.policy_bytes = null)],
    ['an altered anchor', () => (source.anchor_digest = sha256Digest('x'))],
  ])('%s', async (_name, arrange) => {
    await record();
    await read().expect(200);
    arrange();
    await expect(loader().current({})).resolves.toBeNull();
    await read().expect(403);
    expect(manifests).toHaveBeenCalledTimes(1);
  });
});

it('AS-J005-AC2 a failing boot source answers no roster', async () => {
  const failing = new FileOperatorRosterSource({
    get: () => {
      throw new Error('unavailable');
    },
  } as never);
  await expect(failing.current()).resolves.toBeNull();
});

describe('AS-J005-AC3 who is refused under a good roster', () => {
  it.each<[string, Record<string, unknown>]>([
    ['an unrostered operator', { sub: STRANGER }],
    ['a rostered member of a school tenant', { sub: MEMBER }],
    ['a support session', { sub: OPERATOR, actorSub: STRANGER }],
  ])('%s', async (_name, user) => {
    await record();
    await read().expect(200);
    session = user;
    await read().expect(403);
    expect(manifests).toHaveBeenCalledTimes(1);
  });
});
