import { randomUUID } from 'node:crypto';
import {
  Global,
  Logger,
  Module,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import {
  attachSnapshot,
  buildAuthorizationSnapshot,
} from '../auth-ceremonies/authorization-snapshot.helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { PrismaService } from '../prisma/prisma.service';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import { buildExecutionRegistry } from '../release-authority/release-authority-execution-registry.helper';
import { ReleaseAuthorityFenceInterceptor } from '../release-authority/release-authority-fence.interceptor';
import type { ReleaseAuthorityBootSource } from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
  type TaggedProfileScope,
} from '../release-authority/release-authority.types';
import {
  selectionAssignment,
  selectionProfileBody,
  selectionRow,
  TEST_SELECTION_COHORT,
} from '../release-authority/testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ApproverGrantsHttpModule } from './approver-grants-http.module';
import { ApproverNominationsController } from './approver-nominations.controller';
import {
  ADMIN,
  END,
  FAMILY,
  NOW,
  PERSON,
  SCHOOL as FIXTURE_SCHOOL,
  SIBLING,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/**
 * feature-30 FR-039: the three routes through both global release guards, the
 * real authority gate and its fence, with really signed profile manifests.
 * Everything a request needs besides release admission is in place, so a
 * refusal here is the release refusing.
 */
jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: () => true,
}));

const PATH = '/api/v1/access/schools/:organizationId/approvers';
const OPERATIONS = {
  list: `backend:GET ${PATH}`,
  name: `backend:POST ${PATH}`,
  withdraw: `backend:POST ${PATH}/:id/withdrawals`,
};
const ALL = Object.values(OPERATIONS);
/** Ids with hex letters, so that capitals differ. */
const BOSS = 'fedcbafe-dcba-4fed-8cba-fedcbafedcba';
const SCHOOL = 'abcdefab-cdef-4abc-8def-abcdefabcdef';

const owner = testSigner('owner-approver-routes');
const stranger = testSigner('not-in-the-boot-policy');
const policy = testPolicy([
  {
    signer: owner,
    roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
  },
]);
const policyBytes = JSON.stringify(policy);
const POLICY_DIGEST = sha256Digest(policyBytes);
const ARTIFACT = sha256Digest('approver-artifact');
const schoolScope = (school: string): TaggedProfileScope => ({
  kind: 'SCHOOL',
  tenant_id: TENANT,
  leaf_school_id: school,
});

/** A signed, staged cohort profile for one school listing `operations`. */
function manifest(
  operations: string[],
  school: string = SCHOOL,
  signer = owner,
): SelectableManifest {
  const base = selectionProfileBody(ARTIFACT, {
    scope: schoolScope(school),
    cohort: TEST_SELECTION_COHORT,
    dependencies: {},
  });
  const body: ProfileManifestBody = {
    ...base,
    enabled_operations: [...base.enabled_operations, ...operations],
    credential_channels: {
      ...base.credential_channels,
      ...Object.fromEntries(operations.map((id) => [id, ['BFF_SESSION']])),
    },
    // Without a declared response bound the fence refuses the answer.
    stream_bounds: {
      ...base.stream_bounds,
      ...Object.fromEntries(
        operations.map((id) => [id, { max_bytes: 262_144, chunk_bytes: 4096 }]),
      ),
    },
  };
  return selectionRow(body, 'STAGED', POLICY_DIGEST, signer);
}

let manifests: SelectableManifest[];
let elevated: boolean;
let askedPurposes: string[];
let denials: string[];
let w: ReturnType<typeof world>;
let app: INestApplication;
/** The school of the session, chosen by the server, never by the request. */
let sessionSchool: string;

/** The verifier of the real RecentReauthGuard: it records what it is asked. */
const ceremonies = {
  context: {
    policy: { sessionHandle: () => 'handle' },
    store: {
      load: async () => ({
        binding: {
          userId: BOSS,
          tenantId: TENANT,
          sessionId: 'session-1',
          generation: 1,
        },
      }),
    },
    crypto: { digestHandle: () => 'handle-digest' },
  },
  purposeElevation: {
    isElevated: async (_context: unknown, purpose: string) => {
      askedPurposes.push(purpose);
      return elevated;
    },
  },
};

@Global()
@Module({
  providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: ceremonies }],
  exports: [WEB_CEREMONIES_RUNTIME],
})
class CeremoniesModule {}

function authorityGate(): ReleaseAuthorityGate {
  const registry = buildExecutionRegistry(
    RELEASE_CATALOGUE_ENTRIES,
    discoverReleaseControllers([ApproverNominationsController]),
    deploymentTargetKey(TEST_TARGET),
  );
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: policyBytes,
    anchor_digest: POLICY_DIGEST,
    observation: testObservation({
      catalogue_ids: new Set([...testObservation().catalogue_ids, ...ALL]),
    }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set(ALL) },
    target: TEST_TARGET,
    artifact_manifest_digest: ARTIFACT,
    execution: registry,
  };
  const store: ReleaseAuthorityStore = Object.assign(
    Object.create(ReleaseAuthorityStore.prototype),
    {
      snapshot: async (target_key: string) => ({
        target_key,
        generation: 1n,
        manifests,
        // The release clock is inside the window the shared fixtures sign,
        // whatever day the suite runs.
        now: new Date(
          selectionRow(
            selectionProfileBody(ARTIFACT, {}),
            'STAGED',
            POLICY_DIGEST,
            owner,
          ).effective_from.getTime() + 86_400_000,
        ),
      }),
      generation: async () => 1n,
      cohortAssignments: async (
        _target: string,
        _tenant: string,
        school: string | null,
      ) => (school ? [selectionAssignment(schoolScope(school))] : []),
    },
  );
  const gate = new ReleaseAuthorityGate(store, boot);
  const deny = gate.deny.bind(gate);
  jest.spyOn(gate, 'deny').mockImplementation((reason: string): never => {
    denials.push(reason);
    return deny(reason);
  });
  return gate;
}

const savedEnvironment = process.env.NODE_ENV;
beforeAll(() => {
  process.env.NODE_ENV = 'production';
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  process.env.NODE_ENV = savedEnvironment;
  jest.restoreAllMocks();
});

beforeEach(async () => {
  manifests = [];
  elevated = true;
  askedPurposes = [];
  denials = [];
  sessionSchool = SCHOOL;
  w = world();
  // No session reauth proof exists: the step-up alone carries these writes.
  Object.assign(w.db, {
    session_reauth_proofs: { findFirst: async () => null },
  });
  for (const row of w.db.profiles.rows) if (row.id === ADMIN) row.id = BOSS;
  for (const row of w.db.user_roles.rows)
    if (row.user_id === ADMIN) row.user_id = BOSS;
  for (const row of w.db.access_grants.rows)
    if (row.principal_id === ADMIN) row.principal_id = BOSS;
  for (const row of w.db.organizations.rows)
    if (row.id === FIXTURE_SCHOOL) row.id = SCHOOL;
  for (const table of [w.db.user_roles, w.db.access_grants])
    for (const row of table.rows)
      if (row.organization_id === FIXTURE_SCHOOL) row.organization_id = SCHOOL;
  const moduleRef = await Test.createTestingModule({
    imports: [CeremoniesModule, ApproverGrantsHttpModule],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: async (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<object>();
        Reflect.set(req, 'user', {
          sub: BOSS,
          userId: BOSS,
          tenant_id: TENANT,
          sessionId: 'session-1',
        });
        // What the global authentication stage attaches for the gate.
        attachSnapshot(
          req,
          await buildAuthorizationSnapshot(
            {
              user: async () => ({ active: true, tenantId: TENANT }),
              tenant: async () => ({ active: true, subscriptionActive: true }),
              grants: async () => [],
              revoked: async () => false,
            },
            {
              subjectId: BOSS,
              assurance: 'aal2',
              leafSchoolId: sessionSchool,
            },
          ),
        );
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const gate = authorityGate();
  const reflector = new Reflector();
  app.useGlobalGuards(
    new ReleaseAdmissionGuard(reflector, undefined, undefined, gate),
    new ReleaseOperationGuard(
      reflector,
      Object.assign(Object.create(ReleaseDisableStateService.prototype), {
        isDisabledFresh: async () => false,
      }),
      new ReleaseCatalogueGateService(
        RELEASE_CATALOGUE_ENTRIES,
        Object.assign(
          Object.create(ReleaseCatalogueAdmissionService.prototype),
          { admittedOperationIds: async () => new Set<string>() },
        ),
      ),
    ),
  );
  app.useGlobalInterceptors(new ReleaseAuthorityFenceInterceptor(gate));
  await app.init();
});
afterEach(() => app.close());

const base = (school: string = SCHOOL) =>
  `/api/v1/access/schools/${school}/approvers`;
const list = (school?: string) =>
  request(app.getHttpServer()).get(base(school));
const name = (over: Record<string, unknown> = {}, school?: string) =>
  request(app.getHttpServer())
    .post(base(school))
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: FAMILY,
      person_id: PERSON,
      effective_from: NOW.toISOString(),
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
      ...over,
    });
const withdraw = (id: string, school?: string) =>
  request(app.getHttpServer())
    .post(`${base(school)}/${id}/withdrawals`)
    .set('Idempotency-Key', randomUUID())
    .send({ intent_id: randomUUID(), family: FAMILY, reason: 'Left' });
const nominations = () =>
  w.db.access_grants.rows.filter((row) => row.role === null);
const call = (route: keyof typeof OPERATIONS) =>
  route === 'list'
    ? list()
    : route === 'name'
      ? name()
      : withdraw(randomUUID());
const ROUTES = ['list', 'name', 'withdraw'] as const;

/** Refused by the release: its status and code, and nothing written. */
async function refused(route: keyof typeof OPERATIONS, reason: string) {
  const answer = await call(route);
  expect(answer.status).toBeGreaterThanOrEqual(400);
  expect(answer.body.code).toMatch(/^RELEASE/);
  expect(denials).toEqual([reason]);
  expect(nominations()).toHaveLength(0);
}

describe('the naming routes in a release-restricted runtime (FR-039)', () => {
  it.each(ROUTES)('%s is refused with no manifest at all', async (route) => {
    await refused(route, 'NOT_ENABLED');
  });

  it.each(ROUTES)(
    '%s is refused when a signed manifest lists only the other two',
    async (route) => {
      manifests = [manifest(ALL.filter((id) => id !== OPERATIONS[route]))];
      await refused(route, 'NOT_ENABLED');
    },
  );

  it.each(ROUTES)(
    '%s is refused when the manifest that lists it is not signed by the boot key',
    async (route) => {
      manifests = [manifest(ALL, SCHOOL, stranger)];
      await refused(route, 'NOT_ENABLED');
    },
  );

  it.each(ROUTES)(
    '%s is refused when the manifest is for another school',
    async (route) => {
      manifests = [manifest(ALL, SIBLING)];
      // Listed somewhere, so it passes the entry check; no profile then
      // matches the session's school.
      await refused(route, 'NO_MATCH');
    },
  );

  it('admits all three once a signed manifest for the school lists them', async () => {
    manifests = [manifest(ALL)];
    const made = await name().expect(201);
    const listed = await list().expect(200);
    expect(listed.body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      items: [{ id: made.body.id, state: 'ACTIVE' }],
    });
    await withdraw(made.body.id).expect(201);
    expect(w.db.access_grant_revocations.rows).toHaveLength(1);
    expect(denials).toEqual([]);
  });

  it('steps up both writes for the role-grant purpose, and not the list', async () => {
    manifests = [manifest(ALL)];
    const made = await name().expect(201);
    await withdraw(made.body.id).expect(201);
    await list().expect(200);
    expect(askedPurposes).toEqual(['ROLE_GRANT', 'ROLE_GRANT']);
    elevated = false;
    for (const answer of [await name(), await withdraw(made.body.id)]) {
      expect(answer.status).toBe(403);
      expect(answer.body.code).toBe('AUTH.ELEVATION.REQUIRED');
    }
    await list().expect(200);
  });
});

describe('tenant, school and self predicates behind the release (FR-039)', () => {
  /** The same person also administers the sibling school. */
  function alsoAdministersSibling() {
    w.seed({
      principal_id: BOSS,
      organization_id: SIBLING,
      role: 'school_administrator',
    });
  }

  it.each(ROUTES)(
    '%s acts only on the school of the session, not another the caller administers',
    async (route) => {
      alsoAdministersSibling();
      manifests = [manifest(ALL)];
      const answer = await (route === 'list'
        ? list(SIBLING)
        : route === 'name'
          ? name({}, SIBLING)
          : withdraw(randomUUID(), SIBLING));
      expect(answer.status).toBeGreaterThanOrEqual(400);
      expect(answer.body.code).toMatch(/^RELEASE/);
      expect(denials).toEqual(['EXECUTION_IDENTITY_UNRESOLVED']);
      expect(nominations()).toHaveLength(0);
    },
  );

  it.each(ROUTES)(
    '%s refuses a school where the caller is no administrator, though the release admits it',
    async (route) => {
      sessionSchool = SIBLING;
      manifests = [manifest(ALL, SIBLING)];
      const answer = await (route === 'list'
        ? list(SIBLING)
        : route === 'name'
          ? name({}, SIBLING)
          : withdraw(randomUUID(), SIBLING));
      expect(answer.body.code).toBe('APPROVER_ISSUER_REQUIRED');
      expect(denials).toEqual([]);
      expect(nominations()).toHaveLength(0);
    },
  );

  it('answers the session school sent in capitals as in lower case', async () => {
    manifests = [manifest(ALL)];
    const capitals = SCHOOL.toUpperCase();
    const made = await name({}, capitals).expect(201);
    const listed = await list(capitals).expect(200);
    expect(listed.body.items).toMatchObject([{ id: made.body.id }]);
    await withdraw(made.body.id, capitals).expect(201);
    expect(denials).toEqual([]);
  });

  it.each([BOSS, BOSS.toUpperCase()])(
    'nobody names themselves, sent as %s',
    async (person) => {
      manifests = [manifest(ALL)];
      const answer = await name({ person_id: person });
      expect(answer.body.code).toBe('APPROVER_SELF_NAMING');
      expect(nominations()).toHaveLength(0);
    },
  );
});
