/**
 * The real ADR-007 authority gate over a signed school manifest, for HTTP
 * specs of listed routes. The keys, boot policy, manifest and store are TEST
 * doubles: nothing here admits, enables or activates anything.
 */
import {
  type CallHandler,
  type ExecutionContext,
  type INestApplication,
  type ModuleMetadata,
  type NestInterceptor,
  type Type,
  ValidationPipe,
} from '@nestjs/common';
import type { Server } from 'node:http';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import {
  buildExecutionRegistry,
  executionOperationId,
} from '../release-authority/release-authority-execution-registry.helper';
import { ReleaseAuthorityFenceInterceptor } from '../release-authority/release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import {
  deploymentTargetKey,
  type SelectableManifest,
} from '../release-authority/release-authority.types';
import {
  selectionAssignment,
  selectionRow,
  TEST_SELECTION_COHORT,
} from '../release-authority/testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testProfileBody,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

/** The header a spec's mocked BFF intake reads; without it the channel is BEARER. */
export const BFF_TEST_HEADERS = { 'x-test-channel': 'bff' };

/** What the authentication boundary leaves on a school user's request. */
export function attachSchoolSnapshot(
  request: object,
  subjectId: string,
  tenantId: string,
  leafSchoolId: string,
) {
  attachSnapshot(request, {
    subjectId,
    tenantId,
    leafSchoolId,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: '2026-06-02T00:00:00.000Z',
  });
}

/** Runs after the fence's stage two, so it records only admitted handlers. */
export class AdmittedHandlers implements NestInterceptor {
  readonly reached: string[] = [];
  intercept(context: ExecutionContext, next: CallHandler) {
    this.reached.push(
      `${context.getClass().name}.${context.getHandler().name}`,
    );
    return next.handle();
  }
}

export function signedReleaseGate(
  controllers: Type<object>[],
  tenantId: string,
  leafSchoolId: string,
) {
  const discovered = discoverReleaseControllers(controllers);
  const bindings = discovered.flatMap((controller) =>
    controller.handlers.flatMap((handler) =>
      handlerBindings(controller.metatype, handler),
    ),
  );
  const entries = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
    bindings.includes(entry.binding),
  );
  const executionIds = new Map(
    entries.map((entry) => [
      entry.catalogue_operation_id,
      executionOperationId(entry.binding),
    ]),
  );
  const owner = testSigner('test-owner-release-gate');
  const policyBytes = JSON.stringify(
    testPolicy([
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
    ]),
  );
  const policyDigest = sha256Digest(policyBytes);
  const artifact = sha256Digest('release-gate-test-artifact');
  const targetKey = deploymentTargetKey(TEST_TARGET);
  const scope = {
    kind: 'SCHOOL' as const,
    tenant_id: tenantId,
    leaf_school_id: leafSchoolId,
  };
  const catalogueIds = new Set([
    ...TEST_CATALOGUE_IDS,
    ...executionIds.values(),
  ]);
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: policyBytes,
    anchor_digest: policyDigest,
    observation: testObservation({ catalogue_ids: catalogueIds }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: catalogueIds },
    target: TEST_TARGET,
    artifact_manifest_digest: artifact,
    execution: buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      discovered,
      targetKey,
    ),
  };
  /** One signed school profile: every mounted route except `omitted`. */
  function profile(omitted: readonly string[]): SelectableManifest {
    const listed = entries.filter((entry) => !omitted.includes(entry.binding));
    const ids = listed.map((entry) => executionOperationId(entry.binding));
    return selectionRow(
      testProfileBody(artifact, {
        cohort: TEST_SELECTION_COHORT,
        scope,
        surface_channel: { surface: 'PORTAL', channel: 'web-production' },
        enabled_operations: ids,
        dependencies: Object.fromEntries(
          listed.map((entry) => [
            executionOperationId(entry.binding),
            entry.dependencies.flatMap((id) => executionIds.get(id) ?? []),
          ]),
        ),
        credential_channels: Object.fromEntries(
          ids.map((id) => [id, ['BFF_SESSION']]),
        ),
        stream_bounds: Object.fromEntries(
          ids.map((id) => [id, { max_bytes: 65536, chunk_bytes: 1024 }]),
        ),
      }),
      'STAGED',
      policyDigest,
      owner,
    );
  }
  let manifests = [profile([])];
  const store = {
    snapshot: (target_key: string) =>
      Promise.resolve({
        target_key,
        generation: 0n,
        manifests,
        now: new Date('2026-06-02T00:00:00.000Z'),
      }),
    generation: () => Promise.resolve(0n),
    cohortAssignments: () => Promise.resolve([selectionAssignment(scope)]),
  };
  return {
    /** The literal bindings the mounted controllers serve. */
    bindings,
    omit(...omitted: string[]) {
      manifests = [profile(omitted)];
    },
    providers: [
      { provide: ReleaseAuthorityStore, useValue: store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      ReleaseAuthorityFenceInterceptor,
    ],
  };
}
export type SignedReleaseGate = ReturnType<typeof signedReleaseGate>;

/**
 * Every route of `controllers` behind the application's two release guards and
 * the authority gate, in a release runtime: once under a profile that lists all
 * of them, then once per route under a profile that omits just that route.
 */
export async function gatedRouteAnswers(options: {
  imports: ModuleMetadata['imports'];
  controllers: Type<object>[];
  prisma: object;
  tenantId: string;
  schoolId: string;
  subjectId: string;
  /** The principal the authentication boundary would put on each request. */
  principal: () => object;
  /** A concrete path for one route template. */
  path: (template: string) => string;
}) {
  const { tenantId, schoolId, subjectId } = options;
  const gate = signedReleaseGate(options.controllers, tenantId, schoolId);
  const handlers = new AdmittedHandlers();
  const module = await Test.createTestingModule({
    imports: options.imports,
    controllers: options.controllers,
    providers: [
      // AppModule order: admission, then operation.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabledFresh: () => Promise.resolve(false) },
      },
      ReleaseCatalogueGateService,
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
      ...gate.providers,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(options.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication<INestApplication<Server>>({
    logger: false,
  });
  app.setGlobalPrefix('api/v1');
  app.use((req: object, _res: unknown, next: () => void) => {
    Object.assign(req, options.principal());
    attachSchoolSnapshot(req, subjectId, tenantId, schoolId);
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(
    module.get(ReleaseAuthorityFenceInterceptor),
    handlers,
  );
  await app.init();
  const deny = jest.spyOn(module.get(ReleaseAuthorityGate), 'deny');
  const previous = process.env.NODE_ENV;
  async function answer(binding: string) {
    const [method, template] = binding.split(' ');
    deny.mockClear();
    handlers.reached.length = 0;
    const call = request(app.getHttpServer());
    const path = options.path(template);
    const response = await (
      method === 'POST' ? call.post(path) : call.get(path)
    )
      .set(BFF_TEST_HEADERS)
      .send();
    const body: unknown = response.body;
    return {
      binding,
      status: response.status,
      code:
        typeof body === 'object' && body !== null && 'code' in body
          ? body.code
          : undefined,
      refused: deny.mock.calls.map(([reason]) => reason),
      reached: handlers.reached.length,
    };
  }
  try {
    process.env.NODE_ENV = 'production';
    const listed = [];
    for (const binding of gate.bindings) listed.push(await answer(binding));
    const omitted = [];
    for (const binding of gate.bindings) {
      gate.omit(binding);
      omitted.push(await answer(binding));
    }
    return { bindings: gate.bindings, listed, omitted };
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
    deny.mockRestore();
    await app.close();
  }
}

/** What `gatedRouteAnswers` must return for omitted routes. */
export const refusedByOmission = (bindings: readonly string[]) =>
  bindings.map((binding) => ({
    binding,
    status: 503,
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    refused: ['NOT_ENABLED'],
    reached: 0,
  }));
