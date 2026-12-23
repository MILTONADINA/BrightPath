/**
 * AC5: every lifecycle route is catalogued and admitted by nothing, so a
 * release runtime refuses it. Both global guards run with the real ADR-007
 * authority gate: no manifest and a manifest that does not list the route
 * refuse; only a signed manifest listing the route admits it.
 */
import 'reflect-metadata';
import {
  RequestMethod,
  type ExecutionContext,
  type Type,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  MODULE_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import type { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import type { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { manifestDigest } from '../release-authority/manifest-admission.helper';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import { catalogueOperationIdForRoute } from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import type { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import {
  deploymentTargetKey,
  type SelectableManifest,
} from '../release-authority/release-authority.types';
import {
  signEnvelope,
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testArtifactBody,
  testObservation,
  testPolicy,
  testProfileBody,
  testSigner,
  type TestSigner,
} from '../release-authority/testing/release-authority.fixtures';
import { LmsAccessGrantsModule } from './access-grants/lms-access-grants.module';
import { LmsEvidenceModule } from './evidence/lms-evidence.module';
import { LmsGovernanceModule } from './governance/lms-governance.module';
import { LmsGovernedRecordsModule } from './governed-records/lms-governed-records.module';

const routes = [
  LmsGovernanceModule,
  LmsAccessGrantsModule,
  LmsEvidenceModule,
  LmsGovernedRecordsModule,
]
  .flatMap(
    (module) =>
      Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, module) as Type[],
  )
  .flatMap((controller) =>
    Object.getOwnPropertyNames(controller.prototype)
      .map((name) => ({
        controller,
        name,
        handler: Object.getOwnPropertyDescriptor(controller.prototype, name)
          ?.value as () => unknown,
      }))
      .filter(
        (route) =>
          route.name !== 'constructor' &&
          Reflect.hasMetadata(PATH_METADATA, route.handler),
      )
      .map((route) => ({
        ...route,
        title: `${controller.name}.${route.name}`,
        path: `/${String(Reflect.getMetadata(PATH_METADATA, controller))}/${String(Reflect.getMetadata(PATH_METADATA, route.handler))}`,
      })),
  );

const catalogue = new ReleaseCatalogueGateService(RELEASE_CATALOGUE_ENTRIES, {
  admittedOperationIds: () => Promise.resolve(new Set<string>()),
} as ReleaseCatalogueAdmissionService);
const guard = new ReleaseOperationGuard(
  new Reflector(),
  {
    isDisabled: () => Promise.resolve(false),
    isDisabledFresh: () => Promise.resolve(false),
  } as ReleaseDisableStateService,
  catalogue,
);

const previous = process.env.NODE_ENV;
beforeAll(() => {
  process.env.NODE_ENV = 'production';
});
afterAll(() => {
  process.env.NODE_ENV = previous;
});

/** The id the gate derives from a compiled route; never from a request field. */
const executionIds = routes.map((route) => {
  const method =
    RequestMethod[
      Reflect.getMetadata(METHOD_METADATA, route.handler) as number
    ];
  return String(catalogueOperationIdForRoute(method, `/api/v1${route.path}`));
});

const owner = testSigner('lifecycle-release-owner');
const stranger = testSigner('lifecycle-release-stranger');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const artifactDigest = manifestDigest(testArtifactBody());
const catalogueIds = new Set([...TEST_CATALOGUE_IDS, ...executionIds]);
const NOW = new Date('2026-06-02T00:00:00.000Z');

/** A stored ENABLED profile row whose signed bytes list exactly `enabled`. */
function manifest(
  enabled: string[],
  signer: TestSigner = owner,
): SelectableManifest {
  const body = testProfileBody(artifactDigest, {
    enabled_operations: enabled,
    dependencies: {},
    credential_channels: Object.fromEntries(
      enabled.map((id) => [id, ['BFF_SESSION']]),
    ),
  });
  return {
    manifest_digest: manifestDigest(body),
    target_key: deploymentTargetKey(body.target),
    state: 'ENABLED',
    cohort: body.cohort,
    scope_kind: body.scope.kind,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: sha256Digest(policyBytes),
    artifact_manifest_digest: artifactDigest,
    manifest_bytes: signEnvelope(body, [signer]),
  };
}

/** The global guards in their order, over the real gate and these rows. */
function serveWith(
  rows: SelectableManifest[],
  { controller, handler, path }: (typeof routes)[number],
): Promise<boolean> {
  const method =
    RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number];
  const request = { method, route: { path: `/api/v1${path}` } };
  const context = {
    getType: () => 'http',
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
  const store = {
    snapshot: (target_key: string) =>
      Promise.resolve({
        target_key,
        generation: 1n,
        manifests: rows,
        now: NOW,
      }),
  } as Pick<ReleaseAuthorityStore, 'snapshot'> as ReleaseAuthorityStore;
  const gate = new ReleaseAuthorityGate(store, {
    policy_bytes: policyBytes,
    anchor_digest: sha256Digest(policyBytes),
    observation: testObservation({ catalogue_ids: catalogueIds }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: catalogueIds },
    target: TEST_TARGET,
    artifact_manifest_digest: artifactDigest,
  });
  const admission = new ReleaseAdmissionGuard(
    new Reflector(),
    undefined,
    undefined,
    gate,
  );
  return (async () =>
    (await admission.canActivate(context)) &&
    (await guard.canActivate(context)))();
}

const REFUSED = { response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } };

it('release sentinel census: covers all 36 lifecycle routes', () => {
  expect(routes).toHaveLength(36);
  expect(new Set(executionIds).size).toBe(36);
});

it.each(routes)('release sentinel $title is refused', async (route) => {
  const { controller, handler, path } = route;
  const context = {
    getType: () => 'http',
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => ({ route: { path: `/api/v1${path}` } }),
    }),
  } as ExecutionContext;
  // A null binding is refused too: prove this route resolves its own one.
  const method =
    RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number];
  expect(catalogue.bindingOf(context)).toBe(`${method} /api/v1${path}`);
  // Typed and not admitted: the catalogue's verdict is disabled ...
  await expect(catalogue.evaluate(context)).resolves.toMatchObject({
    verdict: { allow: false, code: 'RELEASE.OPERATION.DISABLED' },
  });
  // ... and the two global guards refuse it with no manifest at all, and
  // with a signed manifest that lists every lifecycle route except this one.
  const own = executionIds[routes.indexOf(route)];
  await expect(serveWith([], route)).rejects.toMatchObject(REFUSED);
  await expect(
    serveWith([manifest(executionIds.filter((id) => id !== own))], route),
  ).rejects.toMatchObject(REFUSED);
});

it.each(routes)(
  'release sentinel $title is admitted only by a signed manifest listing it',
  async (route) => {
    const own = executionIds[routes.indexOf(route)];
    await expect(serveWith([manifest([own])], route)).resolves.toBe(true);
    await expect(
      serveWith([manifest([own], stranger)], route),
    ).rejects.toMatchObject(REFUSED);
  },
);
