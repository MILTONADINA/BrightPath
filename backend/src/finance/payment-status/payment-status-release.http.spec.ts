import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { sha256Digest } from '../../release-authority/release-authority-canonical.helper';
import { buildExecutionRegistry } from '../../release-authority/release-authority-execution-registry.helper';
import type { ReleaseAuthorityBootSource } from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { deploymentTargetKey } from '../../release-authority/release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from '../../release-authority/testing/release-authority.fixtures';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { discoverReleaseControllers } from '../../release-catalogue/adr007-release-inventory.helper';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';

import { RolesGuard } from '../../auth/roles.guard';
import { EmploymentCurrentTransitionController } from '../../staff/employment-current-transition.controller';
import { EmploymentCurrentTransitionService } from '../../staff/employment-current-transition.service';
import { PaymentStatusController } from './payment-status.controller';
import { PaymentStatusService } from './payment-status.service';

/**
 * Ledger BM-242: the J076 and J082 reads are listed and in no release. A
 * release-restricted runtime refuses each over the real route, through both
 * global release guards and the real authority gate.
 */
const READS = [
  [
    'finance.payment_status.list',
    'BP-PAYMENT-STATUSLIST-001',
    'GET /api/v1/payments/initiations',
    '/api/v1/payments/initiations',
  ],
  [
    'finance.payment_status.read',
    'BP-PAYMENT-STATUSREAD-001',
    'GET /api/v1/payments/status/:reference',
    '/api/v1/payments/status/ref-1',
  ],
  [
    'employment.transition.current_read',
    'BP-EMPLOYMENT-CURRENTREAD-001',
    'GET /api/v1/staff/:id/employment-transitions/current',
    '/api/v1/staff/10000000-0000-4000-8000-000000000001/employment-transitions/current',
  ],
] as const;
const OPERATIONS = READS.map(([, , binding]) => `backend:${binding}`);
const CONTROLLERS = [
  PaymentStatusController,
  EmploymentCurrentTransitionController,
];

const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: testSigner('owner-status-reads'),
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);

function authorityGate(): ReleaseAuthorityGate {
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: policyBytes,
    anchor_digest: sha256Digest(policyBytes),
    observation: testObservation({
      catalogue_ids: new Set([
        ...testObservation().catalogue_ids,
        ...OPERATIONS,
      ]),
    }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set(OPERATIONS) },
    target: TEST_TARGET,
    artifact_manifest_digest: sha256Digest('status-reads-artifact'),
    execution: buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      discoverReleaseControllers(CONTROLLERS),
      deploymentTargetKey(TEST_TARGET),
    ),
  };
  const store: ReleaseAuthorityStore = Object.assign(
    Object.create(ReleaseAuthorityStore.prototype),
    {
      snapshot: async (target_key: string) => ({
        target_key,
        generation: 1n,
        manifests: [],
        now: new Date(),
      }),
      generation: async () => 1n,
      cohortAssignments: async () => [],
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
const read = jest.fn();
const authenticate = jest.fn((_context: ExecutionContext) => true);
let app: INestApplication;
const denials: string[] = [];

beforeAll(async () => {
  process.env.NODE_ENV = 'production';
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const moduleRef = await Test.createTestingModule({
    controllers: CONTROLLERS,
    providers: [
      { provide: PrismaService, useValue: {} },
      {
        provide: PaymentStatusService,
        useValue: { byReference: read, initiations: read },
      },
      {
        provide: EmploymentCurrentTransitionService,
        useValue: { current: read },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: authenticate })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  const reflector = new Reflector();
  app.useGlobalGuards(
    new ReleaseAdmissionGuard(reflector, undefined, undefined, authorityGate()),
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
  await app.init();
});

afterAll(async () => {
  await app.close();
  process.env.NODE_ENV = savedEnvironment;
  jest.restoreAllMocks();
});

it.each(READS)(
  '%s is listed once, on its own pending requirement',
  (operation, requirement, binding) => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((e) => e.binding === binding).map(
        (e) => [e.catalogue_operation_id, e.requirement_id],
      ),
    ).toEqual([[operation, requirement]]);
  },
);

it.each(READS)(
  'a release-restricted runtime refuses %s before any read',
  async (_operation, _requirement, _binding, path) => {
    denials.length = 0;
    const answer = await request(app.getHttpServer()).get(path);
    expect({ status: answer.status, code: answer.body.code }).toEqual({
      status: 503,
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    });
    expect(denials).toEqual(['NOT_ENABLED']);
    expect(authenticate).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  },
);
