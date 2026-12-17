/**
 * RELEASE-AUTH-AC-006 stage two, ADR-007 §§6-7 (INV-AUTHZ-043): the installed
 * execution-boundary registry resolves an admitted operation only when the
 * invoked handler is declared by the typed release catalogue and the request's
 * live authenticated scope/channel resolve. Undeclared handlers, unknown
 * channels, non-business classes and a missing registry keep refusing.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Controller, Get, Post } from '@nestjs/common';
import {
  selectionAssignment,
  selectionBaseline,
  selectionProfileBody as testProfileBody,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import { APP_ROLES } from '../auth/app-roles';
import {
  attachAuthorizationSnapshot,
  buildRequestAuthorizationSnapshot,
  type RequestAuthorizationSnapshot,
} from '../auth/authorization-snapshot.helper';
import {
  attachSnapshot,
  type AuthorizationSnapshot,
} from '../auth-ceremonies/authorization-snapshot.helper';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import { PlatformAdministratorInvitationsController } from '../identity/platform-administrator-invitations.controller';
import { IdentityInvitationsController } from '../identity/identity-invitations.controller';
import { RecoveryCeremonyController } from '../auth/web-ceremonies/recovery-ceremony.controller';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import {
  decideCatalogueGate,
  buildGateIndex,
} from '../release-catalogue/release-catalogue-gate.helper';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import type { ExecutionBoundaryRegistry } from './release-authority-execution-boundary.helper';
import { resolveExecutionBoundary } from './release-authority-execution-boundary.helper';
import {
  buildExecutionRegistry,
  installExecutionRegistry,
} from './release-authority-execution-registry.helper';
import {
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { trustedSelectable } from './release-authority-trust.helper';
import {
  deploymentTargetKey,
  type SelectableManifest,
} from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  manifestDigest,
  signEnvelope,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidatedBff.has(input),
}));
const mockValidatedBff = new WeakSet<object>();

const TENANT = '10000000-0000-4000-8000-00000000000a';
const SCHOOL = '10000000-0000-4000-8000-00000000000b';
const OTHER_SCHOOL = '10000000-0000-4000-8000-00000000000c';
const ROOT = 'backend:GET /api/v1/widgets';
const CHILD = 'backend:POST /api/v1/widgets/:id';
const TARGET_KEY = deploymentTargetKey(TEST_TARGET);
const owner = testSigner('owner-online-1');
const policy = testPolicy([
  {
    signer: owner,
    roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
  },
]);
const policyBytes = JSON.stringify(policy);
const ARTIFACT = sha256Digest('running-artifact');

@Controller('widgets')
class WidgetsController {
  @Get()
  list() {
    return { rows: [] };
  }

  @Post(':id')
  make() {
    return { ok: true };
  }

  @Get('undeclared')
  undeclared() {
    return { ok: true };
  }
}

const CONTROLLERS = discoverReleaseControllers([WidgetsController]);

/** A catalogue entry shaped exactly like the typed source, at this binding. */
function catalogueEntry(
  binding: string,
  override: Partial<CatalogueEntry> = {},
): CatalogueEntry {
  const base = RELEASE_CATALOGUE_ENTRIES.find(
    (entry) => entry.operation_class === 'BUSINESS_HTTP',
  );
  if (!base) throw new Error('no BUSINESS_HTTP entry in the typed catalogue');
  return {
    ...base,
    catalogue_operation_id: 'finance.test.widget.write',
    binding,
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    dependencies: [],
    ...override,
  };
}

const ENTRIES: readonly CatalogueEntry[] = [
  catalogueEntry('GET /api/v1/widgets', {
    catalogue_operation_id: 'finance.test.widget.list',
  }),
  catalogueEntry('POST /api/v1/widgets/:id', {
    catalogue_operation_id: 'finance.test.widget.write',
    dependencies: ['finance.test.widget.list'],
  }),
];

/**
 * Exactly the request shape RolesGuard leaves behind: a live snapshot from the
 * authenticated subject plus the principal that authenticated it.
 */
interface PrincipalFixture {
  /** Omit the authentication-boundary snapshot entirely. */
  absent?: boolean;
  leafSchoolId?: string | null;
  tenantId?: string | null;
  revoked?: boolean;
  userActive?: boolean;
  /** School ids the request names (RolesGuard target), default [SCHOOL]. */
  named?: readonly string[];
  /** Role rows granting authority, default ADMIN in SCHOOL. */
  grantedSchools?: readonly string[];
}

function attestedRequest(
  request: Record<string, unknown> = {},
  validatedBff = true,
  principal: PrincipalFixture = {},
): Record<string, unknown> & { user: object } {
  const req = Object.assign(
    {
      method: 'GET',
      route: { path: '/api/v1/widgets' },
      headers: {},
      user: { sub: 'user-1' },
    },
    request,
  );
  const snapshot: RequestAuthorizationSnapshot =
    buildRequestAuthorizationSnapshot({
      principalId: 'user-1',
      sessionId: 'session-1',
      tenantId: TENANT,
      authorizedRoleRows: (principal.grantedSchools ?? [SCHOOL]).map(
        (organization_id) => ({ role: APP_ROLES.ADMIN, organization_id }),
      ),
      requiredRoles: [APP_ROLES.ADMIN],
      tenantClaim: undefined,
      declaredCrossTenantTarget: false,
      namedOrganizationIds: [...(principal.named ?? [SCHOOL])],
      now: new Date('2026-06-02T00:00:00Z'),
    });
  attachAuthorizationSnapshot(req, snapshot);
  if (!principal.absent) {
    const leaf: AuthorizationSnapshot = {
      subjectId: 'user-1',
      tenantId: principal.tenantId === undefined ? TENANT : principal.tenantId,
      leafSchoolId:
        principal.leafSchoolId === undefined ? SCHOOL : principal.leafSchoolId,
      userActive: principal.userActive ?? true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: 'aal2',
      revoked: principal.revoked ?? false,
      capabilities: new Set<string>(),
      takenAt: '2026-06-02T00:00:00.000Z',
    };
    attachSnapshot(req, leaf);
  }
  if (validatedBff) mockValidatedBff.add(req);
  return req;
}

const denied = (result: Promise<unknown>) =>
  expect(result).rejects.toMatchObject({
    response: expect.objectContaining({
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    }),
  });

describe('RELEASE-AUTH-AC-006 stage-two execution registry', () => {
  it('resolves TENANT business HTTP from the live tenant without requiring a school or trusting caller scope', async () => {
    const registry = buildExecutionRegistry(
      [catalogueEntry('GET /api/v1/widgets', { scope_kind: 'TENANT' })],
      CONTROLLERS,
    );
    const request = attestedRequest(
      {
        query: { tenant_id: 'foreign', school_id: OTHER_SCHOOL },
        body: { tenant_id: 'foreign' },
      },
      true,
      { leafSchoolId: null, named: [] },
    );
    const resolved = await resolveExecutionBoundary(
      registry,
      WidgetsController.prototype.list,
      request,
    );
    expect(resolved.definition.scope_kind).toBe('TENANT');
    expect(resolved.identity.scope).toEqual({
      kind: 'TENANT',
      tenant_id: TENANT,
    });
    expect(resolved.channel).toBe('BFF_SESSION');
    for (const principal of [
      { tenantId: null },
      { revoked: true },
      { userActive: false },
    ]) {
      await denied(
        resolveExecutionBoundary(
          registry,
          WidgetsController.prototype.list,
          attestedRequest({}, true, principal),
        ),
      );
    }
  });
  it('INV-AUTHZ-170: first-school adapters are exact, publication-bound, and remain disabled without a signed admitted manifest', async () => {
    const controllers = discoverReleaseControllers([
      PlatformAdministratorInvitationsController,
      IdentityInvitationsController,
      RecoveryCeremonyController,
    ]);
    const platform = PlatformAdministratorInvitationsController.prototype.issue;
    const setup = RecoveryCeremonyController.prototype.completeSetup;
    const absent = buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      controllers,
    );
    expect(absent.definitions.has(platform)).toBe(false);
    expect(absent.definitions.has(setup)).toBe(false);
    const registry = buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      controllers,
      TARGET_KEY,
    );
    const definition = registry.definitions.get(platform);
    expect(definition).toBeDefined();
    expect(
      await definition?.resolve(
        attestedRequest({}, true, { tenantId: null, leafSchoolId: null }),
      ),
    ).toMatchObject({
      scope: { kind: 'PUBLICATION', publication_id: TARGET_KEY },
      authentication: 'USER',
    });
    expect(await definition?.resolve({})).toBeNull();
    for (const principal of [
      { absent: true },
      { userActive: false },
      { revoked: true },
    ]) {
      expect(
        await definition?.resolve(attestedRequest({}, true, principal)),
      ).toBeNull();
    }
    expect(await definition?.resolve(attestedRequest({}, false))).toBeNull();
    expect(
      await registry.definitions.get(setup)?.resolve({
        tenant_id: 'foreign',
        body: { school_id: 'foreign' },
      }),
    ).toMatchObject({
      scope: { kind: 'PUBLICATION', publication_id: TARGET_KEY },
      authentication: 'PUBLIC',
    });
    expect(
      registry.definitions.has(IdentityInvitationsController.prototype.accept),
    ).toBe(false);
    for (const binding of [
      'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
      'POST /api/v1/auth/web-session/setup/complete',
    ]) {
      expect(
        decideCatalogueGate({
          binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
    const entry = RELEASE_CATALOGUE_ENTRIES.find((row) =>
      row.binding.endsWith('/administrator-invitations'),
    );
    if (!entry) throw new Error('missing platform invitation entry');
    const forged = buildExecutionRegistry(
      [{ ...entry, catalogue_operation_id: 'identity.other.invitation_issue' }],
      controllers,
      TARGET_KEY,
    );
    expect(forged.definitions.has(platform)).toBe(false);
  });

  it('INV-SEC-265 school-user elevation keeps TENANT_SCHOOL resolution, never PUBLICATION', async () => {
    const registry = buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      discoverReleaseControllers([ElevationCeremonyController]),
      TARGET_KEY,
    );
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (row) => row.catalogue_operation_id === 'auth.bff.web_session_elevate',
    );
    // INV-SEC-265 / Amendment 7, Closed policy version: SCHOOL profile,
    // never PUBLICATION; operator prerequisites use the closed policy table.
    expect(entry?.scope_kind).toBe('TENANT_SCHOOL');
    expect(entry?.operation_class).toBe('AUTHENTICATION_BFF');
    const definition = registry.definitions.get(
      ElevationCeremonyController.prototype.elevate,
    );
    expect(definition?.scope_kind).toBe('SCHOOL');
    expect(await definition?.resolve(attestedRequest())).toMatchObject({
      scope: { kind: 'SCHOOL', tenant_id: TENANT, leaf_school_id: SCHOOL },
    });
    expect(
      await definition?.resolve(
        attestedRequest({}, true, { tenantId: null, leafSchoolId: null }),
      ),
    ).toBeNull();
  });

  it('declares only handlers the typed catalogue binds and translates their dependencies', () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    expect(
      registry.definitions.get(WidgetsController.prototype.list),
    ).toMatchObject({
      operation_id: ROOT,
      kind: 'HTTP',
      scope_kind: 'SCHOOL',
      authentication: 'USER',
      dependencies: [],
    });
    expect(
      registry.definitions.get(WidgetsController.prototype.make),
    ).toMatchObject({
      operation_id: CHILD,
      dependencies: [ROOT],
    });
    // No catalogue entry names this compiled binding.
    expect(
      registry.definitions.has(WidgetsController.prototype.undeclared),
    ).toBe(false);
  });

  it('keeps non-business classes and unrepresentable scopes undeclared', () => {
    const registry = buildExecutionRegistry(
      [
        catalogueEntry('GET /api/v1/widgets', {
          operation_class: 'PROVIDER_CALLBACK',
        }),
        catalogueEntry('POST /api/v1/widgets/:id', {
          scope_kind: 'CONTROL_PLANE',
        }),
      ],
      CONTROLLERS,
    );
    expect(registry.definitions.size).toBe(0);
  });

  it('resolves an attested request only through its live snapshot, never request fields', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    const request = attestedRequest({
      tenant_id: 'forged-tenant',
      query: { tenant_id: 'forged-tenant', school_id: 'forged-school' },
      body: { catalogue_operation_id: CHILD },
    });
    const resolved = await resolveExecutionBoundary(
      registry,
      WidgetsController.prototype.list,
      request,
    );
    expect(resolved.definition.operation_id).toBe(ROOT);
    expect(resolved.identity.scope).toEqual({
      kind: 'SCHOOL',
      tenant_id: TENANT,
      leaf_school_id: SCHOOL,
    });
    expect(resolved.channel).toBe('BFF_SESSION');
  });

  it('resolves SCHOOL scope from the principal leaf when the request names no school', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    const resolved = await resolveExecutionBoundary(
      registry,
      WidgetsController.prototype.list,
      attestedRequest({}, true, { named: [] }),
    );
    expect(resolved.identity.scope).toEqual({
      kind: 'SCHOOL',
      tenant_id: TENANT,
      leaf_school_id: SCHOOL,
    });
  });

  it('serves the same leaf whether or not RolesGuard ran', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    const request = attestedRequest({}, true, { named: [] });
    Reflect.deleteProperty(request, 'authorizationSnapshot');
    const resolved = await resolveExecutionBoundary(
      registry,
      WidgetsController.prototype.list,
      request,
    );
    expect(resolved.identity.scope).toEqual({
      kind: 'SCHOOL',
      tenant_id: TENANT,
      leaf_school_id: SCHOOL,
    });
  });

  it('refuses a request that names a school other than the leaf, even one a live grant admits', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    for (const named of [[OTHER_SCHOOL], [SCHOOL, OTHER_SCHOOL]]) {
      await denied(
        resolveExecutionBoundary(
          registry,
          WidgetsController.prototype.list,
          attestedRequest(
            { headers: { 'x-organization-id': OTHER_SCHOOL } },
            true,
            { named, grantedSchools: [SCHOOL, OTHER_SCHOOL] },
          ),
        ),
      );
    }
  });

  it('refuses without a single live leaf: absent, null, revoked or inactive principal', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    const cases: PrincipalFixture[] = [
      { absent: true },
      { leafSchoolId: null },
      { tenantId: null },
      { revoked: true },
      { userActive: false },
      { tenantId: '10000000-0000-4000-8000-00000000000f' },
    ];
    for (const principal of cases) {
      await denied(
        resolveExecutionBoundary(
          registry,
          WidgetsController.prototype.list,
          attestedRequest({}, true, principal),
        ),
      );
    }
  });

  it('refuses when the route guard resolved a school scope that does not cover the leaf', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    await denied(
      resolveExecutionBoundary(
        registry,
        WidgetsController.prototype.list,
        attestedRequest(
          {
            organizationScope: {
              tenantWide: false,
              organizationIds: [OTHER_SCHOOL],
            },
          },
          true,
          { named: [] },
        ),
      ),
    );
  });

  it('refuses an undeclared handler', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    await denied(
      resolveExecutionBoundary(
        registry,
        WidgetsController.prototype.undeclared,
        attestedRequest(),
      ),
    );
  });

  it('refuses a request without an installed channel or live authorization', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    await denied(
      resolveExecutionBoundary(
        registry,
        WidgetsController.prototype.list,
        attestedRequest({ user: undefined }, false),
      ),
    );
    // Live authority is the authentication-boundary snapshot; without it the
    // request is refused even though a channel and RolesGuard target exist.
    const tenantless = attestedRequest({}, true, { absent: true });
    expect(deriveCredentialChannel(tenantless)).toBe('BFF_SESSION');
    await denied(
      resolveExecutionBoundary(
        registry,
        WidgetsController.prototype.list,
        tenantless,
      ),
    );
  });

  it('refuses when no registry is installed', async () => {
    await denied(
      resolveExecutionBoundary(
        undefined,
        WidgetsController.prototype.list,
        attestedRequest(),
      ),
    );
    await denied(
      resolveExecutionBoundary(
        { definitions: new Map() },
        WidgetsController.prototype.list,
        attestedRequest(),
      ),
    );
  });

  describe('installed authority and the gate', () => {
    function gateWorld() {
      const body = testProfileBody(ARTIFACT, {
        cohort: TEST_SELECTION_COHORT,
        enabled_operations: [ROOT],
        dependencies: {},
        scope: { kind: 'SCHOOL', tenant_id: TENANT, leaf_school_id: SCHOOL },
        credential_channels: { [ROOT]: ['BFF_SESSION'] },
      });
      const row: SelectableManifest = {
        manifest_digest: manifestDigest(body),
        target_key: TARGET_KEY,
        state: 'STAGED',
        cohort: body.cohort,
        effective_from: new Date(body.effective_from),
        effective_to: new Date(body.effective_to),
        enabled_operations: body.enabled_operations,
        sequence: body.sequence,
        policy_digest: sha256Digest(policyBytes),
        artifact_manifest_digest: ARTIFACT,
        manifest_bytes: signEnvelope(body, [owner]),
      };
      const store = Object.assign(
        Object.create(ReleaseAuthorityStore.prototype) as ReleaseAuthorityStore,
        {
          snapshot: async (target_key: string) => ({
            target_key,
            generation: 1n,
            manifests: [
              selectionBaseline(ARTIFACT, sha256Digest(policyBytes), owner),
              row,
            ],
            now: new Date('2026-06-02T00:00:00Z'),
          }),
          generation: async () => 1n,
          cohortAssignments: async () => [selectionAssignment(body.scope)],
        },
      );
      expect(
        trustedSelectable([row], {
          policy,
          policy_digest: sha256Digest(policyBytes),
          artifact_manifest_digest: ARTIFACT,
        }),
      ).toHaveLength(1);
      const boot: ReleaseAuthorityBootSource = {
        policy_bytes: policyBytes,
        anchor_digest: sha256Digest(policyBytes),
        observation: testObservation(),
        catalogue: {
          digest: TEST_CATALOGUE_DIGEST,
          ids: new Set([ROOT, CHILD]),
        },
        target: TEST_TARGET,
        artifact_manifest_digest: ARTIFACT,
        execution: buildExecutionRegistry(ENTRIES, CONTROLLERS),
      };
      return { gate: new ReleaseAuthorityGate(store, boot), boot };
    }

    const context = (request: object, handler: Function) =>
      new ExecutionContextHost([request, {}], WidgetsController, handler);

    it('an admitted operation whose handler is declared resolves', async () => {
      const original = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const { gate } = gateWorld();
        const request = attestedRequest();
        await gate.admitRestricted(
          context(request, WidgetsController.prototype.list),
        );
        await gate.completeAdmission(
          context(request, WidgetsController.prototype.list),
        );
        expect(Reflect.get(request, 'releaseAuthorityAdmission')).toMatchObject(
          {
            operation_id: ROOT,
            manifest_digest: expect.any(String),
          },
        );
      } finally {
        process.env.NODE_ENV = original;
      }
    });

    it('an admitted operation whose handler is not declared refuses', async () => {
      const original = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const { gate } = gateWorld();
        const request = attestedRequest();
        await gate.admitRestricted(
          context(request, WidgetsController.prototype.list),
        );
        await denied(
          gate.completeAdmission(
            context(request, WidgetsController.prototype.undeclared),
          ),
        );
      } finally {
        process.env.NODE_ENV = original;
      }
    });

    it('an admitted operation with no installed registry refuses', async () => {
      const original = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const { gate, boot } = gateWorld();
        boot.execution = undefined;
        const request = attestedRequest();
        await gate.admitRestricted(
          context(request, WidgetsController.prototype.list),
        );
        await denied(
          gate.completeAdmission(
            context(request, WidgetsController.prototype.list),
          ),
        );
      } finally {
        process.env.NODE_ENV = original;
      }
    });

    it('installs the registry lazily only on a verified boot source', () => {
      const uninstalled = uninstalledBootSource({});
      installExecutionRegistry(uninstalled, ENTRIES, () => CONTROLLERS);
      expect(uninstalled.execution).toBeUndefined();

      const installed: ReleaseAuthorityBootSource = {
        ...uninstalledBootSource({}),
        policy_bytes: policyBytes,
      };
      installExecutionRegistry(installed, ENTRIES, () => CONTROLLERS);
      const registry = installed.execution as
        ExecutionBoundaryRegistry | undefined;
      expect(registry?.definitions.size).toBe(2);
      expect(installed.execution).toBe(registry);
    });

    it('an empty registry makes the admitted case refuse', async () => {
      const original = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const { gate, boot } = gateWorld();
        boot.execution = { definitions: new Map() };
        const request = attestedRequest();
        await gate.admitRestricted(
          context(request, WidgetsController.prototype.list),
        );
        await denied(
          gate.completeAdmission(
            context(request, WidgetsController.prototype.list),
          ),
        );
      } finally {
        process.env.NODE_ENV = original;
      }
    });
  });
});
