/**
 * ADR-007 section 7 as amended by TRUST-R4 (T4): sign-in, refresh and logout
 * are matched under the fixed label `{ surface: PORTAL, channel:
 * web-production }` "set by its operation id and never read from the
 * request", inside the `PUBLICATION` scope whose value is the deployment-target
 * key (section 6); the existing catalogue ids are kept (build-list choice 6).
 * Signed TEST manifests only: every key is generated in memory per run.
 */
import { Controller, Get, Post } from '@nestjs/common';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { selectProfile } from './profile-selector.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  assertExecutionEnabled,
  executionProfiles,
  resolveExecutionBoundary,
} from './release-authority-execution-boundary.helper';
import {
  PRE_PRINCIPAL_OPERATION_IDS,
  PRE_PRINCIPAL_SURFACE_CHANNEL,
  buildExecutionRegistry,
  installExecutionRegistry,
} from './release-authority-execution-registry.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
} from './release-authority.types';
import {
  TEST_TARGET,
  manifestDigest,
  signEnvelope,
  testPolicy,
  testProfileBody,
  testSigner,
} from './testing/release-authority.fixtures';

const T = deploymentTargetKey(TEST_TARGET);
const LOGIN = 'backend:POST /api/v1/auth/web-session/login';
const REFRESH = 'backend:POST /api/v1/auth/web-session/refresh';
const LOGOUT = 'backend:POST /api/v1/auth/web-session/logout';
const signer = testSigner('label-profile-1');
const policy = testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]);
const trust = {
  policy,
  policy_digest: sha256Digest('policy'),
  artifact_manifest_digest: sha256Digest('artifact'),
};
const NOW = new Date('2026-06-02T00:00:00Z');

@Controller('auth/web-session')
class WebSessionController {
  @Post('login')
  login() {
    return {};
  }

  @Post('refresh')
  refresh() {
    return {};
  }

  @Post('logout')
  logout() {
    return {};
  }

  @Get('status')
  status() {
    return {};
  }
}
const CONTROLLERS = discoverReleaseControllers([WebSessionController]);
const ENTRIES = RELEASE_CATALOGUE_ENTRIES.filter(
  (e) =>
    e.binding.startsWith('POST /api/v1/auth/web-session/') ||
    e.binding === 'GET /api/v1/auth/web-session/status',
);
const HANDLERS = [
  [WebSessionController.prototype.login, LOGIN, []],
  [WebSessionController.prototype.refresh, REFRESH, [LOGIN]],
  [WebSessionController.prototype.logout, LOGOUT, [LOGIN]],
] as const;

/** A request carrying every caller-controlled value an attacker could set. */
const hostileRequest = () => ({
  method: 'POST',
  headers: {
    'x-tenant-id': 'tenant-attacker',
    'x-organization-id': 'school-attacker',
    'x-surface': 'PWA',
    'x-channel': 'web-staging',
  },
  query: { tenant_id: 'tenant-attacker', publication_id: 'other-target' },
  body: {
    email: 'someone@example.test',
    scope: { kind: 'TENANT', tenant_id: 'tenant-attacker' },
    surface_channel: { surface: 'PWA', channel: 'web-staging' },
  },
  user: { sub: 'user-1', tenantId: 'tenant-attacker' },
});

const denied = (result: Promise<unknown>) =>
  expect(result).rejects.toMatchObject({
    response: expect.objectContaining({
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    }),
  });

function selectable(
  over: Partial<ProfileManifestBody>,
  state: SelectableManifest['state'] = 'ENABLED',
): SelectableManifest {
  const body = testProfileBody(trust.artifact_manifest_digest, {
    enabled_operations: [LOGIN, REFRESH, LOGOUT],
    dependencies: { [REFRESH]: [LOGIN], [LOGOUT]: [LOGIN] },
    scope: { kind: 'PUBLICATION', publication_id: T },
    surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    credential_channels: {
      [LOGIN]: ['BFF_SESSION'],
      [REFRESH]: ['BFF_SESSION'],
      [LOGOUT]: ['BFF_SESSION'],
    },
    ...over,
  });
  return {
    manifest_digest: manifestDigest(body),
    target_key: T,
    state,
    cohort: body.cohort,
    scope_kind: body.scope.kind,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: trust.policy_digest,
    artifact_manifest_digest: trust.artifact_manifest_digest,
    manifest_bytes: signEnvelope(body, [signer]),
  };
}

describe('T4 the boot ids and dormant A5 setup are matched under the fixed label only', () => {
  it('names exactly the three boot catalogue ids plus dormant A5 setup', () => {
    expect([...PRE_PRINCIPAL_OPERATION_IDS].sort()).toEqual([
      'auth.bff.setup_complete',
      'auth.bff.web_session_login',
      'auth.bff.web_session_logout',
      'auth.bff.web_session_refresh',
    ]);
    for (const id of PRE_PRINCIPAL_OPERATION_IDS)
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.catalogue_operation_id === id,
        ),
      ).toHaveLength(1);
    expect(PRE_PRINCIPAL_SURFACE_CHANNEL).toEqual({
      surface: 'PORTAL',
      channel: 'web-production',
    });
  });

  it.each(HANDLERS)(
    'resolves %p under PUBLICATION(target key) and the fixed label, whatever the request says',
    async (handler, operationId, dependencies) => {
      const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS, T);
      const resolved = await resolveExecutionBoundary(
        registry,
        handler,
        hostileRequest(),
      );
      expect(resolved.definition).toMatchObject({
        operation_id: operationId,
        kind: 'HTTP',
        scope_kind: 'PUBLICATION',
        dependencies,
      });
      expect(resolved.identity.scope).toEqual({
        kind: 'PUBLICATION',
        publication_id: T,
      });
      expect(resolved.identity.surface_channel).toEqual({
        surface: 'PORTAL',
        channel: 'web-production',
      });
    },
  );

  it('declares none of the three without a deployment-target key, and never the status read', async () => {
    const without = buildExecutionRegistry(ENTRIES, CONTROLLERS);
    for (const [handler] of HANDLERS)
      await denied(
        resolveExecutionBoundary(without, handler, hostileRequest()),
      );
    const withKey = buildExecutionRegistry(ENTRIES, CONTROLLERS, T);
    await denied(
      resolveExecutionBoundary(
        withKey,
        WebSessionController.prototype.status,
        hostileRequest(),
      ),
    );
  });

  it('a PRE_PRINCIPAL scope kind or AUTHENTICATION_BFF class never adds a member', async () => {
    const impostor: CatalogueEntry = {
      ...ENTRIES.find(
        (e) => e.catalogue_operation_id === 'auth.bff.web_session_login',
      )!,
      catalogue_operation_id: 'auth.bff.web_session_impostor',
      binding: 'GET /api/v1/auth/web-session/status',
      semantic_digest: 'sem.v1:auth.bff.web_session_impostor',
    };
    const registry = buildExecutionRegistry(
      [
        ...ENTRIES.filter(
          (e) => e.binding !== 'GET /api/v1/auth/web-session/status',
        ),
        impostor,
      ],
      CONTROLLERS,
      T,
    );
    await denied(
      resolveExecutionBoundary(
        registry,
        WebSessionController.prototype.status,
        hostileRequest(),
      ),
    );
  });

  it('the installed boot source supplies the key from its own deployment target', async () => {
    const source = {
      policy_bytes: '{}',
      anchor_digest: null,
      observation: null,
      catalogue: null,
      target: TEST_TARGET,
      artifact_manifest_digest: null,
    } as ReleaseAuthorityBootSource;
    installExecutionRegistry(source, ENTRIES, () => CONTROLLERS);
    const resolved = await resolveExecutionBoundary(
      source.execution,
      WebSessionController.prototype.login,
      hostileRequest(),
    );
    expect(resolved.identity.scope).toEqual({
      kind: 'PUBLICATION',
      publication_id: T,
    });
  });

  it('is served by the ENABLED PUBLICATION baseline under the fixed label, and refused under any other label or scope', async () => {
    const registry = buildExecutionRegistry(ENTRIES, CONTROLLERS, T);
    const execution = await resolveExecutionBoundary(
      registry,
      WebSessionController.prototype.refresh,
      hostileRequest(),
    );
    const baseline = selectable({});
    const others = [
      selectable({
        profile_manifest_id: 'pwa',
        surface_channel: { surface: 'PWA', channel: 'web-production' },
      }),
      selectable({
        profile_manifest_id: 'staging-label',
        surface_channel: { surface: 'PORTAL', channel: 'web-staging' },
      }),
      selectable({
        profile_manifest_id: 'other-target-key',
        scope: { kind: 'PUBLICATION', publication_id: 'other-target' },
      }),
      selectable({
        profile_manifest_id: 'tenant',
        scope: { kind: 'TENANT', tenant_id: 'tenant-attacker' },
      }),
      selectable(
        {
          profile_manifest_id: 'pilot',
          cohort: { cohort_id: 'pilot', revision: 1 },
        },
        'STAGED',
      ),
    ];
    const candidates = executionProfiles(
      [baseline, ...others],
      trust,
      execution,
    );
    // The staged cohort shares the label and scope but is never selected
    // without a resolved cohort assignment: only the baseline serves.
    expect(candidates.map((m) => m.manifest_digest).sort()).toEqual(
      [baseline.manifest_digest, others[4].manifest_digest].sort(),
    );
    const selection = selectProfile(
      {
        target_key: T,
        cohort: { kind: 'RESOLVED', assignment: null },
        now: NOW,
      },
      candidates,
    );
    expect(selection).toMatchObject({
      selected: true,
      tier: 'ENABLED_BASELINE',
      manifest: { manifest_digest: baseline.manifest_digest },
    });
    expect(() =>
      assertExecutionEnabled(baseline, trust, execution),
    ).not.toThrow();
    for (const other of others.slice(0, 4))
      expect(executionProfiles([other], trust, execution)).toEqual([]);
  });
});
