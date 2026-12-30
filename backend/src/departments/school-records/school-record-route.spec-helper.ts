/**
 * TEST support: the route-level checks every governed record controller
 * shares: DTO refusal under the application's ValidationPipe settings and both
 * global release guards, with the real release-authority gate, over the real
 * compiled catalogue.
 */
import 'reflect-metadata';
import { type Type, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { sha256Digest } from '../../release-authority/release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_ADMISSION,
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  catalogueOperationIdForRoute,
  type ReleaseAuthorityBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import type { GateRequest } from '../../release-authority/release-authority-http-completion.helper';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { deploymentTargetKey } from '../../release-authority/release-authority.types';
import { selectionRow } from '../../release-authority/testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testProfileBody,
  testSigner,
} from '../../release-authority/testing/release-authority.fixtures';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { PrismaService } from '../../prisma/prisma.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

export const validate = (
  metatype: Type<object>,
  value: object,
  type: 'body' | 'query' = 'body',
): Promise<object> => pipe.transform(value, { type, metatype });

/** Which signed profile manifest the release authority store holds. */
export type ReleaseManifest = 'NONE' | 'UNLISTED' | 'UNTRUSTED' | 'LISTED';

/**
 * Only a manifest signed by a trusted key that lists a route opens it. Every
 * other manifest, and none at all, leaves the route refused.
 */
export function releaseManifestScenarios(
  controller: Type<object>,
  handlers: readonly string[],
) {
  const refused = {
    request: { response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } },
  };
  it.each(handlers)(
    '%s is refused when the signed manifest does not list the route',
    async (handler) => {
      await expect(
        releaseAnswer(controller, handler, 'UNLISTED'),
      ).resolves.toMatchObject(refused);
    },
  );
  it.each(handlers)(
    '%s is refused when the listing manifest is signed by an untrusted key',
    async (handler) => {
      await expect(
        releaseAnswer(controller, handler, 'UNTRUSTED'),
      ).resolves.toMatchObject(refused);
    },
  );
  it.each(handlers)(
    '%s is admitted only by a signed manifest that lists it',
    async (handler) => {
      const answer = await releaseAnswer(controller, handler, 'LISTED');
      expect(answer).toMatchObject({
        catalogue: 'RELEASE.OPERATION.DISABLED',
        request: 'SERVED',
      });
      expect(answer.admitted).toMatch(/^backend:(GET|POST) \/api\/v1\//);
    },
  );
}

const SIGNER = testSigner('owner-online-1');
/** Holds the same key id as the trusted signer, but not its key. */
const IMPOSTOR = testSigner('owner-online-1');
const POLICY = testPolicy([
  {
    signer: SIGNER,
    roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
  },
]);
const POLICY_BYTES = JSON.stringify(POLICY);
const POLICY_DIGEST = sha256Digest(POLICY_BYTES);
const ARTIFACT = sha256Digest('running-artifact');
const NOW = new Date('2026-06-02T00:00:00.000Z');

/** The signed manifests the store holds for one route under test. */
function storedManifests(
  manifest: ReleaseManifest,
  operationId: string,
  binding: string,
) {
  if (manifest === 'NONE') return [];
  const entry = RELEASE_CATALOGUE_ENTRIES.find((e) => e.binding === binding);
  if (!entry) throw new Error(`no catalogue entry for ${binding}`);
  const listing = testProfileBody(ARTIFACT, {
    enabled_operations: [operationId],
    dependencies: {},
    credential_channels: { [operationId]: ['BFF_SESSION'] },
    evidence_bindings: [
      {
        catalogue_operation_id: operationId,
        requirement_id: entry.requirement_id,
        acceptance_id: entry.acceptance_ids[0],
        evidence_digest: sha256Digest('evidence'),
      },
    ],
  });
  // `UNLISTED` keeps the fixture's own operations, never this route.
  const body = manifest === 'UNLISTED' ? testProfileBody(ARTIFACT) : listing;
  const signer = manifest === 'UNTRUSTED' ? IMPOSTOR : SIGNER;
  return [selectionRow(body, 'ENABLED', POLICY_DIGEST, signer)];
}

/**
 * What the release controls answer for one handler, in two parts.
 * `catalogue`: the catalogue's own verdict through the real admission service,
 * `ADMITTED` or the refusal code. `request`: what a release runtime answers,
 * through the admission guard and the operation guard in the application's
 * order; the operation guard defers a catalogued entry (INV-AUTHZ-028), so the
 * admission guard's release-authority gate decides on the signed manifest.
 * `admitted`: the operation id that gate recorded on the request, if any. Only
 * the ingress decision is exercised: no authentication runs.
 */
export async function releaseAnswer(
  controller: Type<object>,
  handler: string,
  manifest: ReleaseManifest = 'NONE',
): Promise<{ catalogue: string; request: unknown; admitted?: string }> {
  const prototype: unknown = controller.prototype;
  if (typeof prototype !== 'object' || !prototype)
    throw new Error(`no prototype for ${handler}`);
  const method: unknown = Reflect.get(prototype, handler);
  if (typeof method !== 'function') throw new Error(`no handler ${handler}`);

  const httpRequest: GateRequest = {};
  const context = new ExecutionContextHost(
    [httpRequest, {}],
    controller,
    method,
  );
  const catalogueGate = await Test.createTestingModule({
    providers: [
      ReleaseCatalogueGateService,
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: new ReleaseCatalogueAdmissionService(new PrismaService(), ''),
      },
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
    ],
  }).compile();
  const gate = catalogueGate.get(ReleaseCatalogueGateService);
  const { binding, verdict } = await gate.evaluate(context);
  if (binding === null) throw new Error(`no route binding for ${handler}`);
  const [verb, path] = binding.split(' ');
  Object.assign(httpRequest, { method: verb, route: { path } });
  const operationId = catalogueOperationIdForRoute(verb, path);
  if (operationId === null) throw new Error(`no operation id for ${binding}`);

  const store: Pick<
    ReleaseAuthorityStore,
    'snapshot' | 'generation' | 'cohortAssignments'
  > = {
    snapshot: () =>
      Promise.resolve({
        target_key: deploymentTargetKey(TEST_TARGET),
        generation: 1n,
        now: NOW,
        manifests: storedManifests(manifest, operationId, binding),
      }),
    generation: () => Promise.resolve(1n),
    cohortAssignments: () => Promise.resolve([]),
  };
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: POLICY_BYTES,
    anchor_digest: POLICY_DIGEST,
    observation: testObservation(),
    catalogue: {
      digest: TEST_CATALOGUE_DIGEST,
      ids: new Set([operationId]),
    },
    target: TEST_TARGET,
    artifact_manifest_digest: ARTIFACT,
  };
  const guards = await Test.createTestingModule({
    providers: [
      ReleaseAdmissionGuard,
      ReleaseOperationGuard,
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      { provide: ReleaseAuthorityStore, useValue: store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      { provide: ReleaseCatalogueGateService, useValue: gate },
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabledFresh: () => Promise.resolve(false) },
      },
      Reflector,
    ],
  }).compile();
  const admission = guards.get(ReleaseAdmissionGuard);
  const operation = guards.get(ReleaseOperationGuard);
  const catalogue = verdict.allow ? 'ADMITTED' : verdict.code;
  const serve = async () =>
    (await admission.canActivate(context)) &&
    (await operation.canActivate(context));
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const request = await serve().then(
      () => 'SERVED',
      (error: unknown) => error,
    );
    return {
      catalogue,
      request,
      admitted: httpRequest[RELEASE_AUTHORITY_ADMISSION]?.operation_id,
    };
  } finally {
    process.env.NODE_ENV = previous;
  }
}
