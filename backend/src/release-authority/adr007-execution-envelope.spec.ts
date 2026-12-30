import { Logger } from '@nestjs/common';
import {
  selectionAssignment,
  selectionBaseline,
  selectionProfileBody as testProfileBody,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  RELEASE_AUTHORITY_ADMISSION,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { trustedSelectable } from './release-authority-trust.helper';
import {
  resolveExecutionBoundary,
  type ExecutionBoundaryDefinition,
  type ExecutionIdentity,
} from './release-authority-execution-boundary.helper';
import type { CohortAssignment } from './profile-selector.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
} from './release-authority.types';
import {
  TEST_TARGET,
  TEST_CATALOGUE_DIGEST,
  testObservation,
  testPolicy,
  testSigner,
  signEnvelope,
  manifestDigest,
} from './testing/release-authority.fixtures';

// Stand-in for successful authentication only; production derivation still uses
// the exact-request BFF WeakMap, not a caller's channel label.
const authenticatedBff = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => authenticatedBff.has(input),
}));

const ROOT = 'backend:GET /api/v1/widgets';
const CHILD = 'backend:POST /api/v1/widgets/:id';
const TARGET = deploymentTargetKey(TEST_TARGET);
const owner = testSigner('owner-online-1');
const policy = testPolicy([
  {
    signer: owner,
    roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
  },
]);
const bytes = JSON.stringify(policy);
const artifact = sha256Digest('running-artifact');
const trust = {
  policy,
  policy_digest: sha256Digest(bytes),
  artifact_manifest_digest: artifact,
};
const NOW = new Date('2026-06-02T00:00:00Z');
function handler() {
  return undefined;
}
function childHandler() {
  return undefined;
}
class Controller {}
function context(input: object, fn = handler) {
  return new ExecutionContextHost([input, {}], Controller, fn);
}
function row(
  overrides: Partial<ProfileManifestBody> = {},
  state: SelectableManifest['state'] = 'STAGED',
): SelectableManifest {
  const body = testProfileBody(artifact, {
    cohort: TEST_SELECTION_COHORT,
    enabled_operations: [ROOT, CHILD],
    dependencies: { [CHILD]: [ROOT] },
    credential_channels: { [ROOT]: ['BEARER'], [CHILD]: ['BEARER'] },
    ...overrides,
  });
  return {
    manifest_digest: manifestDigest(body),
    target_key: TARGET,
    state,
    cohort: body.cohort,
    scope_kind: body.scope.kind,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: trust.policy_digest,
    artifact_manifest_digest: artifact,
    manifest_bytes: signEnvelope(body, [owner]),
  };
}

function setup() {
  const state = {
    manifests: [row()],
    generation: 1n,
    now: NOW,
    assignments: [
      selectionAssignment({ kind: 'TENANT', tenant_id: 'tenant-1' }),
    ] as CohortAssignment[],
    identity: {
      scope: { kind: 'TENANT', tenant_id: 'tenant-1' },
      surface_channel: { surface: 'PORTAL', channel: 'web-production' },
      authentication: 'USER',
      checks: 'PERMITTED',
      intent_id: 'intent-1',
      effect_id: 'effect-1',
    } as ExecutionIdentity,
  };
  const store = Object.assign(
    Object.create(ReleaseAuthorityStore.prototype) as ReleaseAuthorityStore,
    {
      snapshot: jest.fn(async () => ({
        target_key: TARGET,
        generation: state.generation,
        now: state.now,
        manifests: state.manifests.some((m) => m.scope_kind === 'PUBLICATION')
          ? state.manifests
          : [
              selectionBaseline(artifact, trust.policy_digest, owner),
              ...state.manifests,
            ],
      })),
      generation: jest.fn(async () => state.generation),
      cohortAssignments: jest.fn(async () => state.assignments),
    },
  );
  const resolve = jest.fn(async () => state.identity);
  const definition: ExecutionBoundaryDefinition = {
    operation_id: ROOT,
    kind: 'HTTP',
    scope_kind: 'TENANT',
    authentication: 'USER',
    dependencies: [],
    resolve,
  };
  const definitions = new Map<Function, ExecutionBoundaryDefinition>([
    [handler, definition],
  ]);
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: bytes,
    anchor_digest: trust.policy_digest,
    observation: testObservation(),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set([ROOT, CHILD]) },
    target: TEST_TARGET,
    artifact_manifest_digest: artifact,
    execution: { definitions },
  };
  const gate = new ReleaseAuthorityGate(store, boot);
  const input = {
    method: 'GET',
    route: { path: '/api/v1/widgets' },
    user: { tenant_id: 'forged-tenant', school_id: 'forged-school' },
  };
  const http = async () => {
    await gate.admitRestricted(context(input));
    await gate.completeAdmission(context(input));
    return Reflect.get(input, RELEASE_AUTHORITY_ADMISSION);
  };
  return {
    state,
    store,
    resolve,
    definition,
    definitions,
    boot,
    gate,
    input,
    http,
  };
}
const denied = (result: Promise<unknown>) =>
  expect(result).rejects.toMatchObject({
    response: expect.objectContaining({
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    }),
  });

describe('ADR-007 exact execution envelope', () => {
  it('ingress refuses an operation absent from every trusted enabled profile', async () => {
    const s = setup();
    s.state.manifests = [row({ enabled_operations: [CHILD] })];
    await denied(s.gate.admitRestricted(context(s.input)));
    expect(s.resolve).not.toHaveBeenCalled();
    expect(Reflect.get(s.input, RELEASE_AUTHORITY_ADMISSION)).toBeUndefined();
  });
  const originalEnvironment = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterAll(() => {
    process.env.NODE_ENV = originalEnvironment;
  });
  it('admits only after resolving current scope, ignoring user claims and forged selectors', async () => {
    const s = setup();
    Object.assign(s.input, {
      headers: { 'x-profile': 'forged' },
      query: { tenant_id: 'tenant-2' },
      body: { catalogue_operation_id: CHILD },
    });
    expect(await s.http()).toMatchObject({
      operation_id: ROOT,
      manifest_digest: s.state.manifests[0].manifest_digest,
    });
    expect(s.store.cohortAssignments).toHaveBeenCalledWith(
      TARGET,
      'tenant-1',
      null,
    );
  });
  it('missing installed adapter denies before handler execution', async () => {
    const s = setup();
    s.boot.execution = undefined;
    await denied(s.http());
  });
  it('an unknown function cannot select a known operation', async () => {
    const s = setup();
    await denied(
      s.gate.admitExecution(childHandler, { catalogue_operation_id: ROOT }),
    );
  });
  it('post-auth completion never trusts an already populated admission', async () => {
    const s = setup();
    Object.assign(s.input, {
      [RELEASE_AUTHORITY_ADMISSION]: {
        operation_id: ROOT,
        manifest_digest: 'forged',
      },
    });
    s.definitions.clear();
    await denied(s.gate.completeAdmission(context(s.input)));
  });
  it('completion without ingress admission denies', async () => {
    const s = setup();
    await denied(s.gate.completeAdmission(context(s.input)));
  });
  it('handler-to-route binding mismatch denies', async () => {
    const s = setup();
    s.definition.operation_id = CHILD;
    await denied(s.http());
  });
  it('tenant switching recomputes durable scope rather than carrying the former profile', async () => {
    const s = setup();
    await s.http();
    s.state.identity.scope = { kind: 'TENANT', tenant_id: 'tenant-2' };
    await denied(s.http());
    expect(s.resolve).toHaveBeenCalledTimes(2);
  });
  it('school switching and resource movement recompute the exact leaf', async () => {
    const s = setup();
    s.definition.scope_kind = 'SCHOOL';
    s.state.identity.scope = {
      kind: 'SCHOOL',
      tenant_id: 'tenant-1',
      leaf_school_id: 'school-1',
    };
    s.state.manifests = [row({ scope: s.state.identity.scope })];
    await s.http();
    s.state.identity.scope = {
      kind: 'SCHOOL',
      tenant_id: 'tenant-1',
      leaf_school_id: 'school-2',
    };
    await denied(s.http());
    expect(s.store.cohortAssignments).toHaveBeenLastCalledWith(
      TARGET,
      'tenant-1',
      'school-2',
    );
  });
  it('publication host/channel mismatch denies', async () => {
    const s = setup();
    s.state.identity.surface_channel.channel = 'another-channel';
    await denied(s.http());
  });
  it('unrelated scopes do not create a false overlap before authentication', async () => {
    const s = setup();
    s.state.manifests.push(
      row({
        profile_manifest_id: 'other',
        scope: { kind: 'TENANT', tenant_id: 'tenant-2' },
      }),
    );
    // Admitted under the exact-context manifest; the tenant-2 row neither
    // denies (false overlap) nor is selected.
    const [exact, unrelated] = s.state.manifests;
    expect(unrelated.manifest_digest).not.toBe(exact.manifest_digest);
    expect(await s.http()).toMatchObject({
      operation_id: ROOT,
      manifest_digest: exact.manifest_digest,
    });
  });
  it('overlap in the exact context denies', async () => {
    const s = setup();
    s.state.manifests.push(row({ profile_manifest_id: 'duplicate' }));
    await denied(s.http());
  });
  it('stale cohort revision cannot select the staged profile', async () => {
    const s = setup();
    s.state.manifests = [
      row({ cohort: { cohort_id: 'pilot', revision: 2 } }, 'STAGED'),
    ];
    s.state.assignments = [
      {
        tenant_id: 'tenant-1',
        school_id: null,
        cohort_id: 'pilot',
        revision: 1,
        generation: 1,
        effective_from: new Date('2026-01-01'),
        effective_to: new Date('2027-01-01'),
      },
    ];
    await denied(s.http());
    s.state.assignments[0].revision = 2;
    await s.http();
  });
  it('BFF-only profile denies Bearer and caller supplied BFF labels', async () => {
    const s = setup();
    s.state.manifests = [
      row({ credential_channels: { [ROOT]: ['BFF_SESSION'] } }),
    ];
    Object.assign(s.input, {
      credential_channel: 'BFF_SESSION',
      headers: { 'x-credential-channel': 'BFF_SESSION' },
    });
    await denied(s.http());
    authenticatedBff.add(s.input);
    await s.http();
  });
  it('missing authenticated user denies a user operation', async () => {
    const s = setup();
    Reflect.deleteProperty(s.input, 'user');
    await denied(resolveExecutionBoundary(s.boot.execution, handler, s.input));
    await denied(s.http());
  });
  it('failed or unavailable durable resolver denies', async () => {
    const s = setup();
    s.resolve.mockRejectedValueOnce(new Error('unavailable'));
    await denied(s.http());
  });
  it('missing current authorization checks denies', async () => {
    const s = setup();
    Reflect.deleteProperty(s.state.identity, 'checks');
    await denied(s.http());
  });
  it('authentication class mismatch denies', async () => {
    const s = setup();
    s.state.identity.authentication = 'MACHINE';
    await denied(s.http());
  });
  it('scope kind mismatch denies', async () => {
    const s = setup();
    s.definition.scope_kind = 'SCHOOL';
    await denied(s.http());
  });
  it('empty scope identifier denies', async () => {
    const s = setup();
    s.state.identity.scope = { kind: 'TENANT', tenant_id: '' };
    await denied(resolveExecutionBoundary(s.boot.execution, handler, s.input));
  });
  it('a fence advance while resolving cohorts denies a torn decision', async () => {
    const s = setup();
    s.store.cohortAssignments.mockImplementationOnce(async () => {
      s.state.generation++;
      return [];
    });
    await denied(s.http());
  });
  it('unavailable fence read denies', async () => {
    const s = setup();
    s.store.generation.mockRejectedValueOnce(new Error('unavailable'));
    await expect(s.http()).rejects.toThrow();
  });
  it('RA-P2-mask an unresolvable job execution records EXECUTION_IDENTITY_UNRESOLVED once', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    try {
      const s = setup();
      const unregistered = function unregisteredJob(): void {};
      await denied(s.gate.admitExecution(unregistered, s.input));
      expect(warn.mock.calls.map(([line]) => String(line))).toEqual([
        'release_authority_denied_total{reason=EXECUTION_IDENTITY_UNRESOLVED}',
      ]);
    } finally {
      warn.mockRestore();
    }
  });
  it('job invocation requires its own enabled operation', async () => {
    const s = setup();
    s.definition.kind = 'JOB';
    s.state.manifests = [row({ enabled_operations: [CHILD] })];
    await denied(s.gate.admitExecution(handler, s.input));
  });
  it('a child effect cannot inherit its enabled parent', async () => {
    const s = setup();
    s.definitions.set(childHandler, {
      ...s.definition,
      kind: 'CHILD_EFFECT',
      operation_id: CHILD,
      dependencies: [ROOT],
    });
    s.state.manifests = [row({ enabled_operations: [ROOT] })];
    await denied(s.gate.admitExecution(childHandler, s.input));
  });
  it('trusted catalogue dependency cannot be omitted by a signed profile', async () => {
    const s = setup();
    s.definition.kind = 'JOB';
    s.definition.operation_id = CHILD;
    s.definition.dependencies = [ROOT];
    s.state.manifests = [
      row({ enabled_operations: [CHILD], dependencies: {} }),
    ];
    await denied(s.gate.admitExecution(handler, s.input));
  });
  it('job intent and effect identities are mandatory', async () => {
    const s = setup();
    s.definition.kind = 'JOB';
    Reflect.deleteProperty(s.state.identity, 'effect_id');
    await denied(s.gate.admitExecution(handler, s.input));
  });
  it('workers rederive resource scope at every invocation', async () => {
    const s = setup();
    s.definition.kind = 'JOB';
    s.definition.authentication = 'MACHINE';
    s.state.identity.authentication = 'MACHINE';
    await s.gate.admitExecution(handler, s.input);
    s.state.identity.scope = { kind: 'TENANT', tenant_id: 'tenant-2' };
    await denied(s.gate.admitExecution(handler, s.input));
  });
  it.each(['CALLBACK', 'BYTE'] as const)(
    '%s stays denied without an evidenced adapter',
    async (kind) => {
      const s = setup();
      s.definition.kind = kind;
      await denied(
        s.gate.admitExecution(handler, {
          merchant: 'forged',
          effect_id: 'effect-1',
          tenant_id: 'tenant-1',
        }),
      );
      expect(s.resolve).not.toHaveBeenCalled();
    },
  );
  it('provider class cannot bypass callback containment through a job', async () => {
    const s = setup();
    s.definition.kind = 'JOB';
    s.definition.authentication = 'PROVIDER';
    await denied(s.gate.admitExecution(handler, s.input));
  });
  it('HTTP definition cannot be used as a worker adapter', async () => {
    const s = setup();
    await denied(s.gate.admitExecution(handler, s.input));
  });
  it.each(['JOB', 'CHILD_EFFECT'] as const)(
    '%s refuses forged user channel without an authenticated worker principal',
    async (kind) => {
      const s = setup();
      s.definition.kind = kind;
      await denied(s.gate.admitExecution(handler, s.input));
      expect(s.resolve).not.toHaveBeenCalled();
    },
  );
  it('HTTP definition remains unavailable as a worker binding', async () => {
    const s = setup();
    await denied(s.gate.admitExecution(handler, s.input));
  });
  it('worker definition cannot be used as HTTP admission', async () => {
    const s = setup();
    s.definition.kind = 'JOB';
    await denied(s.http());
  });
  it('boot verification remains required for a valid worker resolver', async () => {
    const s = setup();
    s.definition.kind = 'JOB';
    s.boot.policy_bytes = null;
    await denied(s.gate.admitExecution(handler, s.input));
  });
  it('signed cohort and sequence cannot be replaced by mutable row columns', () => {
    const m = row();
    expect(
      trustedSelectable(
        [{ ...m, cohort: { cohort_id: 'forged', revision: 1 } }],
        trust,
      ),
    ).toEqual([]);
    expect(trustedSelectable([{ ...m, sequence: 2 }], trust)).toEqual([]);
    expect(trustedSelectable([{ ...m, target_key: 'other' }], trust)).toEqual(
      [],
    );
  });
  it('mutable row expiry cannot extend signed authority', async () => {
    const s = setup();
    s.state.now = new Date('2027-02-01');
    s.state.manifests[0].effective_to = new Date('2099-01-01');
    await denied(s.http());
  });
  it('mutable row start cannot advance signed authority', async () => {
    const s = setup();
    s.state.now = new Date('2025-12-01');
    s.state.manifests[0].effective_from = new Date('2020-01-01');
    await denied(s.http());
  });
  it('null identity denies rather than using request scope', async () => {
    const s = setup();
    s.definition.resolve = async () => null;
    await denied(s.http());
  });
  it('public publication uses only an installed publication resolver', async () => {
    const s = setup();
    s.definition.authentication = 'PUBLIC';
    s.definition.scope_kind = 'PUBLICATION';
    s.state.identity.authentication = 'PUBLIC';
    // ADR-007 section 6 (T1): the PUBLICATION value is the target key.
    s.state.identity.scope = {
      kind: 'PUBLICATION',
      publication_id: TARGET,
    };
    s.state.manifests = [
      row({ scope: s.state.identity.scope, cohort: null }, 'ENABLED'),
    ];
    Reflect.deleteProperty(s.input, 'user');
    await s.http();
    expect(s.store.cohortAssignments).not.toHaveBeenCalled();
  });
  it('registry absence never accepts a forged definition on the input', async () => {
    const s = setup();
    await denied(
      resolveExecutionBoundary(undefined, handler, { ...s.definition }),
    );
  });
  it('unknown adapter kind and authentication class deny', async () => {
    const s = setup();
    Reflect.set(s.definition, 'kind', 'UNKNOWN');
    await denied(resolveExecutionBoundary(s.boot.execution, handler, s.input));
    s.definition.kind = 'HTTP';
    Reflect.set(s.definition, 'authentication', 'UNKNOWN');
    await denied(resolveExecutionBoundary(s.boot.execution, handler, s.input));
  });
  it('missing and duplicate catalogue dependency declarations deny', async () => {
    const s = setup();
    Reflect.deleteProperty(s.definition, 'dependencies');
    await denied(resolveExecutionBoundary(s.boot.execution, handler, s.input));
    s.definition.dependencies = [ROOT, ROOT];
    await denied(resolveExecutionBoundary(s.boot.execution, handler, s.input));
  });
  it('empty publication and school identifiers deny at the resolver', async () => {
    const s = setup();
    s.definition.scope_kind = 'PUBLICATION';
    s.state.identity.scope = { kind: 'PUBLICATION', publication_id: '' };
    await denied(resolveExecutionBoundary(s.boot.execution, handler, s.input));
    s.definition.scope_kind = 'SCHOOL';
    s.state.identity.scope = {
      kind: 'SCHOOL',
      tenant_id: 'tenant-1',
      leaf_school_id: '',
    };
    await denied(resolveExecutionBoundary(s.boot.execution, handler, s.input));
  });
  it('raw response handler remains denied even with signed byte bounds', async () => {
    const s = setup();
    s.state.manifests = [
      row({
        stream_bounds: { [ROOT]: { max_bytes: 4096, chunk_bytes: 1024 } },
      }),
    ];
    Reflect.defineMetadata(
      '__routeArguments__',
      { '1:0': {} },
      Controller,
      handler.name,
    );
    try {
      await denied(s.http());
    } finally {
      Reflect.deleteMetadata('__routeArguments__', Controller, handler.name);
    }
  });
  it('development/test unadmitted requests and marked probes retain their bypass', async () => {
    const s = setup();
    process.env.NODE_ENV = 'test';
    await expect(
      s.gate.completeAdmission(context(s.input)),
    ).resolves.not.toThrow();
    process.env.NODE_ENV = 'production';
    Reflect.defineMetadata(RELEASE_AUTHORITY_PROBE_KEY, true, handler);
    try {
      await expect(
        s.gate.completeAdmission(context(s.input)),
      ).resolves.not.toThrow();
    } finally {
      Reflect.deleteMetadata(RELEASE_AUTHORITY_PROBE_KEY, handler);
    }
    // Contrast: the same unadmitted completion in production without the
    // probe marker is denied, so the two passes above are the bypass.
    await denied(s.gate.completeAdmission(context(s.input)));
  });
});
