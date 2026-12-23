/** INV-SEC-257..259: real production-mode HTTP release gate + response fence.
 * Authentication/live DB and domain effects are fixture boundaries; the typed
 * catalogue, compiled registry, signed manifest verification and both admission
 * stages are real. This proves envelope admission, not each domain journey.
 */
import { Logger, UseGuards, type INestApplication } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TimetableVersionViewController } from '../timetable/timetable-version-view.controller';
import { AttendanceCorrectionController } from '../attendance/attendance-correction.controller';
import { AttendanceConfiguredSessionController } from '../attendance/attendance-configured-session.controller';
import { AttendanceConfiguredCommitController } from '../attendance/attendance-configured-commit.controller';
import { AttendanceCommitReadController } from '../attendance/attendance-commit-read.controller';
import { AttendancePolicyController } from '../attendance/attendance-policy.controller';
import { AuthController } from '../auth/auth.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import request = require('supertest');
import { AmbiguousCredentialGuard } from '../auth/bff-intake.gate';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { resolveExecutionBoundary } from './release-authority-execution-boundary.helper';
import {
  NATIVE_V1_OPERATION_IDS,
  nativeExecutionPermitted,
  nativeStepUpUnavailable,
} from './native-execution-policy.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  selectionAssignment,
  selectionBaseline,
  selectionProfileBody,
  selectionRow,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import {
  TEST_TARGET,
  TEST_CATALOGUE_DIGEST,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';
import {
  CENSUS,
  HTTP_BINDINGS,
  NativeFixtureAuth,
  NOW,
  OTHER,
  SCHOOL,
  SCOPE,
  TENANT,
  fixtureController,
  snapshot,
  state,
} from './native-bearer.spec-helper';

const owner = testSigner('owner-1');
const policy = testPolicy([
  {
    signer: owner,
    roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
  },
]);
const policyBytes = JSON.stringify(policy);
const policyDigest = sha256Digest(policyBytes);
const artifact = sha256Digest('native-fixture-artifact');
const baseline = selectionBaseline(artifact, policyDigest, owner);
const operations = HTTP_BINDINGS.map((binding) => `backend:${binding}`);
let excludedChannel: string | null = null;
let handlerCalls = 0;
const controllers = HTTP_BINDINGS.map((binding) =>
  fixtureController(binding, () => {
    handlerCalls++;
  }),
);
const registry = buildExecutionRegistry(
  RELEASE_CATALOGUE_ENTRIES,
  discoverReleaseControllers(controllers),
);
const boot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: policyDigest,
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set(operations) },
  target: TEST_TARGET,
  artifact_manifest_digest: artifact,
  execution: registry,
};
const store = {
  snapshot: async () => {
    const body = selectionProfileBody(artifact, {
      cohort: TEST_SELECTION_COHORT,
      scope: SCOPE,
      surface_channel: { surface: 'NATIVE', channel: 'mobile-production' },
      enabled_operations: operations,
      dependencies: {},
      credential_channels: Object.fromEntries(
        operations.map((id) => [
          id,
          id === excludedChannel ? ['BFF_SESSION'] : ['BEARER'],
        ]),
      ),
      stream_bounds: Object.fromEntries(
        operations.map((id) => [id, { max_bytes: 4096, chunk_bytes: 1024 }]),
      ),
    });
    return {
      target_key: baseline.target_key,
      generation: 1n,
      now: NOW,
      manifests: [baseline, selectionRow(body, 'STAGED', policyDigest, owner)],
    };
  },
  generation: async () => 1n,
  cohortAssignments: async () => [selectionAssignment(SCOPE)],
};

function send(app: INestApplication, binding: string) {
  const [method, template] = binding.split(' ');
  const path = template.replace(/:[^/]+/g, 'resource-1');
  const client = request(app.getHttpServer());
  switch (method) {
    case 'GET':
      return client.get(path);
    case 'POST':
      return client.post(path);
    case 'PATCH':
      return client.patch(path);
    case 'PUT':
      return client.put(path);
    case 'DELETE':
      return client.delete(path);
    case 'HEAD':
      return client.head(path);
    case 'OPTIONS':
      return client.options(path);
    default:
      throw new Error(`Unexpected method ${method}`);
  }
}

const modelled = CENSUS.filter((row) => row.verdict === 'PROFILE_REQUIRED');
const unmodelled = CENSUS.filter((row) => row.verdict !== 'PROFILE_REQUIRED');

describe('v1 native Bearer production HTTP envelope', () => {
  let app: INestApplication;
  let savedEnv: NodeJS.ProcessEnv;
  beforeAll(async () => {
    savedEnv = { ...process.env };
    process.env.NODE_ENV = 'production';
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const module = await Test.createTestingModule({
      controllers,
      providers: [
        ReleaseAuthorityGate,
        { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
        { provide: ReleaseAuthorityStore, useValue: store },
        { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
        { provide: APP_GUARD, useClass: AmbiguousCredentialGuard },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        { provide: APP_GUARD, useClass: NativeFixtureAuth },
        {
          provide: APP_INTERCEPTOR,
          useClass: ReleaseAuthorityFenceInterceptor,
        },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
  }, 60_000);
  afterAll(async () => {
    await app.close();
    process.env = savedEnv;
    jest.restoreAllMocks();
  });
  beforeEach(() => {
    jest.mocked(Logger.prototype.warn).mockClear();
    handlerCalls = 0;
    excludedChannel = null;
    Object.assign(state, {
      tenant: TENANT,
      leaf: SCHOOL,
      named: [SCHOOL],
      organizations: [SCHOOL],
      session: 'LIVE',
      mfaRequired: false,
      mfaProven: false,
    });
  });

  it('pins exactly the source-censused modelled native operation set', () => {
    expect([...NATIVE_V1_OPERATION_IDS].sort()).toEqual(
      modelled.map((row) => row.operation).sort(),
    );
    // 92 with the phone notification inbox's three calls (feature 09 NI-10);
    // they are not installed, so the native set below does not grow.
    expect(CENSUS).toHaveLength(92);
    // 7 = the four original native operations plus batch 81 wave 3's three
    // catalogued attendance reads (commit, roster, policies/current).
    expect(modelled).toHaveLength(7);
    for (const row of modelled) {
      expect(
        [...registry.definitions.values()].some(
          (definition) => definition.operation_id === row.operation,
        ),
      ).toBe(true);
    }
  });

  it.each(modelled)(
    'admits $binding with signed BEARER, scope and dependencies',
    async (row) => {
      const response = await send(app, row.binding).set(
        'Authorization',
        'Bearer test-token-1',
      );
      expect(jest.mocked(Logger.prototype.warn).mock.calls).toEqual([]);
      expect(response.status).toBe(row.binding.startsWith('POST ') ? 201 : 200);
      expect(response.body.marker).toBe('native-envelope-fixture');
      expect(handlerCalls).toBe(1);
    },
  );

  it.each(modelled)(
    'refuses $binding when enabled but signed channel excludes BEARER',
    async (row) => {
      excludedChannel = row.operation;
      const response = await send(app, row.binding).set(
        'Authorization',
        'Bearer test-token-1',
      );
      expect(response.status).toBe(503);
      expect(response.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(handlerCalls).toBe(0);
    },
  );

  it.each(modelled)(
    'resolves $binding on its actual compiled production controller',
    async (row) => {
      const actual = buildExecutionRegistry(
        RELEASE_CATALOGUE_ENTRIES,
        discoverReleaseControllers([
          TimetableVersionViewController,
          AttendanceCorrectionController,
          AttendanceConfiguredSessionController,
          AttendanceConfiguredCommitController,
          // Batch 81 wave 3: the commit read and the published-policy read
          // live on their own compiled controllers.
          AttendanceCommitReadController,
          AttendancePolicyController,
        ]),
      );
      const installed = [...actual.definitions].find(
        ([, definition]) => definition.operation_id === row.operation,
      );
      expect(installed).toBeDefined();
      if (!installed)
        throw new Error('real native controller has no installed definition');
      const [handler] = installed;
      const req = { user: {} };
      await new NativeFixtureAuth().canActivate(
        new ExecutionContextHost([req, {}]),
      );
      const resolved = await resolveExecutionBoundary(actual, handler, req);
      expect(resolved.identity.scope).toEqual(SCOPE);
      expect(resolved.identity.surface_channel).toEqual({
        surface: 'NATIVE',
        channel: 'mobile-production',
      });
      expect(resolved.channel).toBe('BEARER');
    },
  );

  for (const refusal of [
    'REVOKED',
    'CUTOFF',
    'CROSS_TENANT',
    'OTHER_SCHOOL',
    'ORGANIZATION_SCOPE',
  ]) {
    it.each(CENSUS)(
      `${refusal} refuses $binding before its handler`,
      async (row) => {
        if (refusal === 'REVOKED' || refusal === 'CUTOFF')
          state.session = refusal;
        if (refusal === 'CROSS_TENANT') state.tenant = OTHER;
        if (refusal === 'OTHER_SCHOOL') state.named = [OTHER];
        if (refusal === 'ORGANIZATION_SCOPE') state.organizations = [OTHER];
        const response = await send(app, row.binding).set(
          'Authorization',
          'Bearer test-token-1',
        );
        expect(response.status).toBe(503);
        expect(response.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
        expect(handlerCalls).toBe(0);
      },
    );
  }

  it.each(unmodelled)(
    'keeps $binding refused despite a signed BEARER grant (catalogue/adapter gap)',
    async (row) => {
      const response = await send(app, row.binding).set(
        'Authorization',
        'Bearer test-token-1',
      );
      expect(response.status).toBe(503);
      expect(handlerCalls).toBe(0);
    },
  );

  it.each(
    RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) => !CENSUS.some((row) => row.binding === entry.binding),
    ),
  )(
    'refuses non-native $binding even if its signed profile grants BEARER',
    async (entry) => {
      if (!HTTP_BINDINGS.includes(entry.binding)) {
        await expect(
          resolveExecutionBoundary(registry, () => undefined, { user: {} }),
        ).rejects.toThrow();
        return;
      }
      const response = await send(app, entry.binding).set(
        'Authorization',
        'Bearer test-token-1',
      );
      // INV-AUTHZ-156: unadmitted schedules use the disabled-operation
      // contract, before native identity resolution (INV-SEC-257).
      const scheduled = entry.operation_class === 'SCHEDULED_JOB';
      expect(response.status).toBe(scheduled ? 404 : 503);
      expect(response.body.code).toBe(
        scheduled
          ? 'RELEASE.OPERATION.DISABLED'
          : 'RELEASE_AUTHORITY_UNAVAILABLE',
      );
      expect(handlerCalls).toBe(0);
    },
  );

  it.each(modelled)(
    'refuses $binding without provider MFA proof; the token aal claim cannot replace it',
    async (row) => {
      state.mfaRequired = true;
      const denied = await send(app, row.binding).set(
        'Authorization',
        'Bearer test-token-1',
      );
      expect(denied.status).toBe(503);
      expect(handlerCalls).toBe(0);
      state.mfaProven = true;
      const admitted = await send(app, row.binding).set(
        'Authorization',
        'Bearer test-token-1',
      );
      expect(admitted.status).toBe(row.binding.startsWith('POST ') ? 201 : 200);
      expect(handlerCalls).toBe(1);
    },
  );

  it.each(modelled)(
    'refuses ambiguous Cookie + Bearer for $binding',
    async (row) => {
      const response = await send(app, row.binding)
        .set('Authorization', 'Bearer test-token-1')
        .set('Cookie', '__Host-bp_session=handle-1');
      expect(response.status).toBe(403);
      expect(response.body.message).toBe('Ambiguous credentials');
      expect(handlerCalls).toBe(0);
    },
  );

  it('does not allow request fields or token school claims to choose the signed scope', async () => {
    state.leaf = OTHER;
    const response = await send(app, modelled[0].binding)
      .set('Authorization', 'Bearer test-token-1')
      .set('x-tenant-id', TENANT)
      .set('x-organization-id', SCHOOL)
      .query({ tenant_id: TENANT, school_id: SCHOOL });
    expect(response.status).toBe(503);
    expect(handlerCalls).toBe(0);
  });
});

// INV-SEC-257: the roles read is catalogued for the portal shell but is not in
// the installed native set, so the compiled AuthController refuses BEARER.
describe('the compiled AuthController roles read over native Bearer', () => {
  const ROLES = 'backend:GET /api/v1/auth/roles';
  const query = jest.fn(() => Promise.resolve([]));
  const actual = buildExecutionRegistry(
    RELEASE_CATALOGUE_ENTRIES,
    discoverReleaseControllers([AuthController]),
  );
  let app: INestApplication;
  let savedEnv: NodeJS.ProcessEnv;
  beforeAll(async () => {
    savedEnv = { ...process.env };
    process.env.NODE_ENV = 'production';
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: PrismaService, useValue: asPrisma({ $queryRaw: query }) },
        { provide: SecurityService, useValue: {} },
        ReleaseAuthorityGate,
        {
          provide: RELEASE_AUTHORITY_BOOT,
          useValue: { ...boot, execution: actual },
        },
        { provide: ReleaseAuthorityStore, useValue: store },
        { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
        { provide: APP_GUARD, useClass: AmbiguousCredentialGuard },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        { provide: APP_GUARD, useClass: NativeFixtureAuth },
        {
          provide: APP_INTERCEPTOR,
          useClass: ReleaseAuthorityFenceInterceptor,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
  }, 60_000);
  afterAll(async () => {
    await app.close();
    process.env = savedEnv;
    jest.restoreAllMocks();
  });

  it('refuses a signed, scoped, MFA-proven BEARER request before the handler', async () => {
    Object.assign(state, {
      tenant: TENANT,
      leaf: SCHOOL,
      named: [SCHOOL],
      organizations: [SCHOOL],
      session: 'LIVE',
      mfaRequired: true,
      mfaProven: true,
    });
    excludedChannel = null;
    expect(operations).toContain(ROLES);
    expect(
      [...actual.definitions.values()].map(
        (definition) => definition.operation_id,
      ),
    ).toContain(ROLES);
    const response = await send(app, 'GET /api/v1/auth/roles').set(
      'Authorization',
      'Bearer test-token-1',
    );
    expect(query).not.toHaveBeenCalled();
    expect(response.status).toBe(503);
    expect(response.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
  });
});

describe('native step-up policy is not a weaker BFF substitute', () => {
  class RoleGrantsController {
    issue() {}
  }
  class Plain {
    execute() {}
  }
  class HandlerProof {
    @UseGuards(RecentReauthGuard) execute() {}
  }
  @UseGuards(RecentReauthGuard)
  class ControllerProof {
    execute() {}
  }
  beforeEach(() =>
    Object.assign(state, {
      session: 'LIVE',
      mfaRequired: false,
      mfaProven: false,
    }),
  );
  it('refuses BFF purpose-bound step-up even with provider aal2', () => {
    state.mfaProven = true;
    expect(
      nativeStepUpUnavailable(
        RoleGrantsController,
        RoleGrantsController.prototype.issue,
      ),
    ).toBe(true);
    expect(
      nativeExecutionPermitted(
        [...NATIVE_V1_OPERATION_IDS][0],
        snapshot(),
        RoleGrantsController,
        RoleGrantsController.prototype.issue,
      ),
    ).toBe(false);
  });
  it('refuses the legacy purpose-free native reauth path on handler or controller', () => {
    expect(
      nativeStepUpUnavailable(HandlerProof, HandlerProof.prototype.execute),
    ).toBe(true);
    expect(
      nativeStepUpUnavailable(
        ControllerProof,
        ControllerProof.prototype.execute,
      ),
    ).toBe(true);
    expect(nativeStepUpUnavailable(null, Plain.prototype.execute)).toBe(false);
  });
  it('requires the full authentication-boundary session snapshot', () => {
    const principal = snapshot();
    const { kind, ...core } = principal;
    void kind;
    expect(
      nativeExecutionPermitted(
        [...NATIVE_V1_OPERATION_IDS][0],
        core,
        Plain,
        Plain.prototype.execute,
      ),
    ).toBe(false);
  });
  it('fails closed on malformed step-up guard metadata', () => {
    class Malformed {
      execute() {
        return undefined;
      }
    }
    Reflect.defineMetadata(
      GUARDS_METADATA,
      'invalid',
      Malformed.prototype.execute,
    );
    expect(
      nativeStepUpUnavailable(Malformed, Malformed.prototype.execute),
    ).toBe(true);
  });
});
