/**
 * P2 production mode, gap 2 (docs/evidence/p2-gap2-admin-leaf-school-20261128.md):
 * a school administrator invited and accepted through the real paths serves
 * a list A read in production mode on practice material.
 *
 * Real: the practice release root (deploy/selfhost/practice/
 * gen-practice-release-root.mjs, throwaway keys inside the generator process,
 * written to a mkdtemp dir outside the git tree), the production boot loader
 * and receipt installation (ReleaseAuthorityModule), the execution registry,
 * the gate, the fence interceptor, the build allowlist, the request
 * authorization snapshot and its leaf rule, the platform-administrator
 * invitation and acceptance helpers with the OWNER-GRANT-001 grant template,
 * admitAcademicOperation and GradePublishedReadService.
 * Replaced: PrismaService (one in-memory database, p2-gap2-admin-world
 * .spec-helper.ts); ReleaseAuthorityStore (the STAGED cohort row and cohort
 * assignment the generator's stand-in SQL inserts on the Docker stack, built
 * here from the same generated profile files; the owner admission and
 * activation acts stay simulated, OPEN-8); SupabaseGuard (authentication
 * stand-in: it names the signed-in subject and lets the REAL snapshot
 * builder derive tenant, leaf and liveness; it reads nothing from the
 * request); the BFF cookie-intake marker (as in release-auth-p2-serve).
 * MfaPolicyGuard is not mounted (assurance is not under test here).
 * Evidence only; never satisfies RELEASE-AUTH-AC-012.
 */
import { mkdtempSync } from '../../test/temp-root';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { BffResponseFenceInterceptor } from './release-response-scope.interceptor';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AcademicPublicationReadsController } from '../academic-publication/academic-publication-reads.controller';
import { GradePublishedReadService } from '../academic-publication/grade-published-read.service';
import { GradeReviewQueueService } from '../academic-publication/grade-review-queue.service';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { CacheService } from '../cache/cache.service';
import {
  CRON_AUTHENTICATION_HEALTH,
  HealthController,
} from '../common/health.controller';
import { cronAuthenticationHealth } from '../common/cron-authentication-health.helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseCatalogueModule } from '../release-catalogue/release-catalogue.module';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { manifestDigest } from './manifest-admission.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { syntheticPracticeSelection } from './testing/practice-selection.fixtures';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from './practice-release-stack.helper';
import type { CohortAssignment } from './profile-selector.helper';
import { ReleaseAdmissionSetModule } from './release-admission-set.provider';
import { ReleaseAuthorityModule } from './release-authority.module';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import type {
  ProfileManifestBody,
  SelectableManifest,
} from './release-authority.types';
import {
  ADMIN_S1,
  ADMIN_S2,
  ADMIN_TB,
  ASSESS_A,
  ASSESS_A2,
  ASSESS_B,
  gap2World,
  LEARNER_A,
} from './p2-gap2-admin-world.spec-helper';

/** Ceremony settings of this test world: plain test values, not the product's lifetimes (FR-025: those come from validated configuration only). */
const INVITATION_ENV: Record<string, string> = {
  ENCRYPTION_KEY: 'test-only-key',
  BFF_INVITATION_EXPIRY_SECONDS: '3600',
  BFF_SETUP_LINK_SECONDS: '3600',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: String(3600),
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: String(15 * 60),
};

const mockValidated = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidated.has(input),
}));

const BACKEND = resolve(__dirname, '..', '..');
const GENERATOR = resolve(
  BACKEND,
  '..',
  'deploy',
  'selfhost',
  'practice',
  'gen-practice-release-root.mjs',
);
const OMIT = 'publication.grade.history.read';
const out = join(mkdtempSync(join(tmpdir(), 'bp-gap2-root-')), 'root');
const read = (name: string) => readFileSync(join(out, name), 'utf8');
const PUBLISHED = '/api/v1/academic-publication/grades/published';
const DAY = 86_400_000;
/** The build allowlist of this test artifact: the probes, the served op and the omitted op. */
const ALLOWLIST = [
  'meta.health.liveness',
  'meta.health.readiness',
  'publication.grade.published.read',
  OMIT,
];
const UNSET_ENV = [
  'VERCEL',
  'VERCEL_ENV',
  'RELEASE_BOOT_POLICY_FILE',
  'RELEASE_BOOT_POLICY_SHA256',
  'RELEASE_PROFILE_MANIFEST_FILE',
  'RELEASE_ENVIRONMENT_ID',
  PRACTICE_STACK_MARKER,
];

let practice: Record<string, string> = {};
let fixtureRows: SelectableManifest[] | null = null;
const world = gap2World();
const db = world.db;
const session: { subject: string | null } = { subject: null };

/** Authentication stand-in: names the subject; the REAL builder derives the rest. */
class SignedInSubject implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{ user?: unknown }>();
    const subject = session.subject;
    if (!subject) throw new UnauthorizedException();
    const sessionId = world.providerSessionId(subject);
    const snapshot = await requestAuthorizationSnapshot(db as never, req, {
      subjectId: subject,
      sessionId,
    });
    req.user = {
      sub: subject,
      sessionId,
      tenant_id: snapshot?.principalTenantId ?? null,
    };
    mockValidated.add(req);
    return true;
  }
}

function stagedRow(variant: string): SelectableManifest {
  const bytes = read(`profile-${variant}.json`);
  const body = (JSON.parse(bytes) as { body: ProfileManifestBody }).body;
  return {
    manifest_digest: manifestDigest(body),
    target_key: practice.PRACTICE_TARGET_KEY,
    state: fixtureRows ? 'STAGED' : 'DISABLED',
    // ProfileManifestBody.cohort is nullable; a null cohort stays null (a
    // spread of null would be `{}`, a row naming no cohort_id or revision).
    cohort: body.cohort ? { ...body.cohort } : null,
    // The stand-in row's own window is open, as standin-<variant>.sql writes it.
    effective_from: new Date(Date.now() - DAY),
    effective_to: new Date(Date.now() + 30 * DAY),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest:
      fixtureRows?.[0].policy_digest ?? practice.PRACTICE_BOOT_POLICY_DIGEST,
    artifact_manifest_digest: body.artifact_manifest_digest,
    manifest_bytes: bytes,
  };
}

const releaseStore = {
  manifests: [] as SelectableManifest[],
  members: [] as CohortAssignment[],
  snapshot: (target_key: string) =>
    Promise.resolve({
      target_key,
      generation: 1n,
      manifests: releaseStore.manifests,
      now: new Date(),
    }),
  generation: () => Promise.resolve(1n),
  cohortAssignments: () => Promise.resolve(releaseStore.members),
};

function bootEnv(overrides: Record<string, string | undefined> = {}) {
  const env: Record<string, string | undefined> = {
    ...INVITATION_ENV,
    NODE_ENV: 'production',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: practice.PRACTICE_INSTANCE_ID,
    BRIGHTPATH_RELEASE_ENVIRONMENT: practice.PRACTICE_RELEASE_ENVIRONMENT,
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(out, 'boot-policy.json'),
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST:
      practice.PRACTICE_BOOT_POLICY_DIGEST,
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: join(out, 'boot-receipt.json'),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST:
      practice.PRACTICE_BOOT_RECEIPT_DIGEST,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: practice.PRACTICE_BOOT_ROOT_KEY_ID,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY:
      practice.PRACTICE_BOOT_ROOT_PUBLIC_KEY,
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: join(
      out,
      'build-provenance.txt',
    ),
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: join(
      out,
      'artifact-manifest.json',
    ),
    RELEASE_BUILD_ALLOWLIST_JSON: JSON.stringify(ALLOWLIST),
    [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE,
    ...overrides,
  };
  return env;
}

async function bootApp(
  overrides: Record<string, string | undefined> = {},
  fixture = false,
): Promise<INestApplication> {
  for (const key of UNSET_ENV) delete process.env[key];
  for (const [key, value] of Object.entries(bootEnv(overrides))) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  const ref = await Test.createTestingModule({
    imports: [
      ReleaseAuthorityModule,
      ReleaseCatalogueModule,
      ReleaseAdmissionSetModule,
    ],
    controllers: [AcademicPublicationReadsController, HealthController],
    providers: [
      // INV-SEC-236: mirror AppModule's outermost fence registration.
      {
        provide: APP_INTERCEPTOR,
        useClass: BffResponseFenceInterceptor,
      },
      {
        provide: CRON_AUTHENTICATION_HEALTH,
        useValue: cronAuthenticationHealth,
      },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      ReleaseDisableStateService,
      GradePublishedReadService,
      { provide: GradeReviewQueueService, useValue: { list: jest.fn() } },
      { provide: CacheService, useValue: { isAvailable: () => true } },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(db)
    .overrideProvider(ReleaseAuthorityStore)
    .useValue(releaseStore)
    .overrideGuard(SupabaseGuard)
    .useValue(new SignedInSubject())
    .compile();
  if (fixture) {
    const source = ref.get<ReleaseAuthorityBootSource>(RELEASE_AUTHORITY_BOOT);
    const body = (
      JSON.parse(read('profile-good.json')) as { body: ProfileManifestBody }
    ).body;
    fixtureRows = syntheticPracticeSelection(source, body).rows;
  }
  const nest = ref.createNestApplication({ logger: false });
  nest.setGlobalPrefix('api/v1');
  await nest.init();
  return nest;
}

function grantOf(principal: string) {
  const grant = db.access_grants.rows.find((g) => g.principal_id === principal);
  if (!grant) throw new Error('fixture: no grant');
  return grant;
}

function profileOf(principal: string) {
  const profile = db.profiles.rows.find((p) => p.id === principal);
  if (!profile) throw new Error('fixture: no profile');
  return profile;
}

let savedEnv: NodeJS.ProcessEnv;

beforeAll(async () => {
  savedEnv = { ...process.env };
  Object.assign(process.env, INVITATION_ENV);
  const run = spawnSync(
    process.execPath,
    [
      '-r',
      'ts-node/register/transpile-only',
      GENERATOR,
      '--backend',
      join(BACKEND, 'src'),
      '--out',
      out,
      '--instance',
      'practice-host-1',
      '--environment',
      'practice-local',
      '--tenant',
      TENANT_A,
      '--school',
      SCHOOL_A,
      '--omit',
      OMIT,
    ],
    {
      cwd: BACKEND,
      encoding: 'utf8',
      env: { ...process.env, TS_NODE_PROJECT: join(BACKEND, 'tsconfig.json') },
    },
  );
  expect(run.stderr).toBe('');
  expect(run.status).toBe(0);
  practice = Object.fromEntries(
    read('practice.env')
      .trim()
      .split('\n')
      .map((line) => {
        const at = line.indexOf('=');
        return [line.slice(0, at), line.slice(at + 2, -1)];
      }),
  );
  await world.onboardAll();
}, 180_000);

afterAll(() => {
  process.env = savedEnv;
});

function resetRelease(variant = 'good') {
  releaseStore.manifests =
    variant === 'good' && fixtureRows ? [...fixtureRows] : [stagedRow(variant)];
  const cohort = releaseStore.manifests.find((m) => m.cohort)?.cohort;
  if (!cohort) throw new Error('fixture: profile without cohort');
  releaseStore.members = [
    {
      tenant_id: TENANT_A,
      school_id: SCHOOL_A,
      cohort_id: cohort.cohort_id,
      revision: cohort.revision,
      generation: 1,
      effective_from: new Date(Date.now() - DAY),
      effective_to: new Date(Date.now() + 30 * DAY),
    },
  ];
}

const published = (app: INestApplication, assessment: string) =>
  request(app.getHttpServer())
    .get(PUBLISHED)
    .query({ assessment_id: assessment });

function expectRefused(res: request.Response) {
  expect(res.status).toBe(503);
  expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
}

// Independent verification (p2-gap2-admin-leaf-school-verification-20261128.md):
// every refusal is told apart by the gate's recorded reason (which check
// refused), so a leaf-less refusal cannot pass for a cohort refusal or vice
// versa; a refusal outside the gate pins that the gate recorded none.
function reasonsOf(run: () => Promise<unknown>): Promise<string[]> {
  const deny = jest.spyOn(ReleaseAuthorityGate.prototype, 'deny');
  return run().then(
    () => {
      const reasons = deny.mock.calls.map(([reason]) => reason);
      deny.mockRestore();
      return reasons;
    },
    (error: unknown) => {
      deny.mockRestore();
      throw error;
    },
  );
}

/** The request is refused 503 by the gate, for exactly `reason`. */
async function expectRefusedFor(
  reason: string,
  send: () => PromiseLike<request.Response>,
): Promise<void> {
  const reasons = await reasonsOf(async () => expectRefused(await send()));
  expect(reasons).toEqual([reason]);
}

describe('P2 gap 2: invited administrators through the real paths (fixture facts)', () => {
  it('each administrator holds exactly one live SCHOOL grant written by acceptance, no user_roles row and no profile school', () => {
    for (const [id, tenant, school] of [
      [ADMIN_S1, TENANT_A, SCHOOL_A],
      [ADMIN_S2, TENANT_A, SCHOOL_A2],
      [ADMIN_TB, TENANT_B, SCHOOL_B],
    ]) {
      const grants = db.access_grants.rows.filter((g) => g.principal_id === id);
      expect(grants).toHaveLength(1);
      expect(grants[0]).toMatchObject({
        tenant_id: tenant,
        organization_id: school,
        scope_kind: 'SCHOOL',
        role: 'school_administrator',
        status: 'ACTIVE',
      });
      expect(profileOf(id)).toMatchObject({
        tenant_id: tenant,
        organization_id: null,
      });
    }
    expect(db.user_roles.rows).toEqual([]);
    expect(db.identity_invitations.rows.map((r) => r.state)).toEqual([
      'consumed',
      'consumed',
      'consumed',
    ]);
  });
});

describe('P2 gap 2: signed TEST baseline/cohort fixtures, not generated practice state', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await bootApp({}, true);
  }, 120_000);

  afterAll(async () => {
    fixtureRows = null;
    await app?.close();
  });

  beforeEach(() => {
    resetRelease();
    session.subject = ADMIN_S1;
  });

  it('serves: the administrator invited to the cohort school reads one published row of its own school', async () => {
    const res = await published(app, ASSESS_A);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({
      assessment_id: ASSESS_A,
      learner_id: LEARNER_A,
      value: '17.5',
    });
  });

  it('a sibling school of the same tenant: its assessment is refused 404 (school predicate), nothing disclosed', async () => {
    let res: request.Response | undefined;
    // The gate admits (no recorded refusal): the handler's school predicate refuses.
    expect(
      await reasonsOf(async () => {
        res = await published(app, ASSESS_A2);
      }),
    ).toEqual([]);
    if (!res) throw new Error('no response');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('GRADE.ASSESSMENT.NOT_FOUND');
    expect(JSON.stringify(res.body)).not.toContain('17.5');
  });

  it('the sibling school administrator (same tenant, its own leaf) is refused: no cohort profile for its school', async () => {
    session.subject = ADMIN_S2;
    // It resolves its own leaf; profile selection finds no manifest for it.
    await expectRefusedFor('NO_MATCH', () => published(app, ASSESS_A2));
    await expectRefusedFor('NO_MATCH', () => published(app, ASSESS_A));
  });

  it('another tenant: its administrator is refused for its own and for the cohort school assessment', async () => {
    session.subject = ADMIN_TB;
    await expectRefusedFor('NO_MATCH', () => published(app, ASSESS_B));
    await expectRefusedFor('NO_MATCH', () => published(app, ASSESS_A));
  });

  it('a client-supplied tenant, school or principal is ignored', async () => {
    const forged = (assessment: string) =>
      published(app, assessment)
        .query({ tenant_id: TENANT_B, organization_id: SCHOOL_A2 })
        .set('x-tenant-id', TENANT_B)
        .set('x-school-id', SCHOOL_A2)
        .set('x-organization-id', SCHOOL_A2)
        .set('x-user-id', ADMIN_S2);
    const own = await forged(ASSESS_A);
    expect(own.status).toBe(200);
    expect(own.body.items).toEqual([
      expect.objectContaining({
        assessment_id: ASSESS_A,
        learner_id: LEARNER_A,
      }),
    ]);
    expect((await forged(ASSESS_A2)).status).toBe(404);
    session.subject = ADMIN_S2;
    // The forged headers name the cohort school; the server-derived leaf
    // (ADMIN_S2's own school) still has no manifest.
    await expectRefusedFor('NO_MATCH', () =>
      published(app, ASSESS_A)
        .set('x-tenant-id', TENANT_A)
        .set('x-school-id', SCHOOL_A)
        .set('x-user-id', ADMIN_S1),
    );
  });

  it('an operation outside the signed profile (compiled, omitted) is refused', async () => {
    await expectRefusedFor('NOT_ENABLED', () =>
      request(app.getHttpServer())
        .get(`/api/v1/academic-publication/grades/history/${LEARNER_A}`)
        .query({ assessment_id: ASSESS_A }),
    );
  });

  it('a revoked grant and an expired grant resolve no leaf: refused', async () => {
    const grant = grantOf(ADMIN_S1);
    db.access_grant_revocations.rows.push({
      id: 'gap2-revocation',
      tenant_id: TENANT_A,
      grant_id: grant.id,
      created_at: new Date(),
    });
    await expectRefusedFor('EXECUTION_IDENTITY_UNRESOLVED', () =>
      published(app, ASSESS_A),
    );
    db.access_grant_revocations.rows.pop();
    const effectiveTo = grant.effective_to;
    grant.effective_to = new Date(Date.now() - 1000);
    await expectRefusedFor('EXECUTION_IDENTITY_UNRESOLVED', () =>
      published(app, ASSESS_A),
    );
    grant.effective_to = effectiveTo;
    expect((await published(app, ASSESS_A)).status).toBe(200);
  });

  it('the veto stays: a profile school that disagrees with the granted leaf refuses', async () => {
    const profile = profileOf(ADMIN_S1);
    profile.organization_id = SCHOOL_A2;
    try {
      await expectRefusedFor('EXECUTION_IDENTITY_UNRESOLVED', () =>
        published(app, ASSESS_A),
      );
    } finally {
      profile.organization_id = null;
    }
  });

  it('verification: a revoked grant is refused at the execution identity (no leaf), not later', async () => {
    const grant = grantOf(ADMIN_S1);
    db.access_grant_revocations.rows.push({
      id: 'gap2-verify-revocation',
      tenant_id: TENANT_A,
      grant_id: grant.id,
      created_at: new Date(),
    });
    try {
      const reasons = await reasonsOf(async () =>
        expectRefused(await published(app, ASSESS_A)),
      );
      expect(reasons).toEqual(['EXECUTION_IDENTITY_UNRESOLVED']);
    } finally {
      db.access_grant_revocations.rows.pop();
    }
    expect((await published(app, ASSESS_A)).status).toBe(200);
  });

  it('verification: the sibling and other-tenant administrators DO resolve a leaf and are refused by the cohort, not the identity', async () => {
    for (const subject of [ADMIN_S2, ADMIN_TB]) {
      session.subject = subject;
      const reasons = await reasonsOf(async () =>
        expectRefused(await published(app, ASSESS_A)),
      );
      // Profile selection finds no manifest for that (tenant, leaf) scope.
      expect(reasons).toEqual(['NO_MATCH']);
    }
  });

  it('verification: live grants at two schools resolve no leaf and refuse', async () => {
    const second = {
      ...grantOf(ADMIN_S1),
      id: 'gap2-verify-second-grant',
      organization_id: SCHOOL_A2,
      intent_id: 'gap2-verify-second-intent',
    };
    db.access_grants.rows.push(second);
    try {
      const reasons = await reasonsOf(async () =>
        expectRefused(await published(app, ASSESS_A)),
      );
      expect(reasons).toEqual(['EXECUTION_IDENTITY_UNRESOLVED']);
    } finally {
      db.access_grants.rows.splice(db.access_grants.rows.indexOf(second), 1);
    }
    expect((await published(app, ASSESS_A)).status).toBe(200);
  });

  it('verification: a platform-revoked principal keeps no admission although its grant is live', async () => {
    const user = db.public_users.rows.find((u) => u.id === ADMIN_S1);
    if (!user) throw new Error('fixture: acceptance wrote no public user');
    user.status = 'revoked';
    try {
      const reasons = await reasonsOf(async () =>
        expectRefused(await published(app, ASSESS_A)),
      );
      expect(reasons).toEqual(['EXECUTION_IDENTITY_UNRESOLVED']);
    } finally {
      user.status = 'active';
    }
    expect((await published(app, ASSESS_A)).status).toBe(200);
  });

  it.each(['unsigned', 'tampered', 'expired', 'wrong-key'])(
    'a %s profile serves nothing',
    async (variant) => {
      resetRelease(variant);
      // trustedSelectable drops the profile, so no trusted profile enables
      // the operation at admission (the gate's NOT_ENABLED, before any leaf).
      await expectRefusedFor('NOT_ENABLED', () => published(app, ASSESS_A));
    },
  );

  it('no session is refused before any data', async () => {
    session.subject = null;
    let res: request.Response | undefined;
    // Authentication refuses before the gate: the gate records no refusal.
    expect(
      await reasonsOf(async () => {
        res = await published(app, ASSESS_A);
      }),
    ).toEqual([]);
    expect(res?.status).toBe(401);
  });
});

describe('P2 gap 2: generated practice target without an owner receipt', () => {
  it('refuses the invited administrator with the registered 503; the cohort stays DISABLED', async () => {
    fixtureRows = null;
    resetRelease();
    session.subject = ADMIN_S1;
    const app = await bootApp();
    try {
      expect(releaseStore.manifests[0].state).toBe('DISABLED');
      expect(read('standin-good.sql')).not.toMatch(/SET state = 'STAGED'/);
      expectRefused(await published(app, ASSESS_A));
    } finally {
      await app.close();
    }
  });
});

describe('P2 gap 2: the same administrator on a stack that is not a marked practice stack', () => {
  beforeEach(() => {
    resetRelease();
    session.subject = ADMIN_S1;
  });

  it('an unmarked stack installs nothing and refuses; the probe stays up', async () => {
    const app = await bootApp({ [PRACTICE_STACK_MARKER]: undefined });
    try {
      // Nothing was installed: the gate refuses at the boot policy.
      await expectRefusedFor('BOOT_POLICY_NOT_INSTALLED', () =>
        published(app, ASSESS_A),
      );
      expect(
        (await request(app.getHttpServer()).get('/api/v1/health')).status,
      ).toBe(200);
    } finally {
      await app.close();
    }
  }, 120_000);

  it('a staging release variable offered to the restricted runtime refuses to start', async () => {
    await expect(
      bootApp({ RELEASE_ENVIRONMENT_ID: 'staging-local' }),
    ).rejects.toThrow(
      'Staging release authority refused in restricted runtime',
    );
  }, 120_000);
});
