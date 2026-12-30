import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { AssessmentsService } from '../assessments/assessments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { PrismaService } from '../prisma/prisma.service';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import { buildExecutionRegistry } from '../release-authority/release-authority-execution-registry.helper';
import type { ReleaseAuthorityBootSource } from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { deploymentTargetKey } from '../release-authority/release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';
import { ReleaseCatalogueAdmissionService } from './release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from './release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * Feature 01 FR-004 (BM-241): the by-id assessment read is listed and in no
 * release. A release-restricted runtime refuses it over the real route, through
 * both global release guards and the real authority gate.
 */
const BINDING = 'GET /api/v1/assessments/:id';
const OPERATION = `backend:${BINDING}`;

const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: testSigner('owner-assessment-read'),
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);

function authorityGate(): ReleaseAuthorityGate {
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: policyBytes,
    anchor_digest: sha256Digest(policyBytes),
    observation: testObservation({
      catalogue_ids: new Set([...testObservation().catalogue_ids, OPERATION]),
    }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set([OPERATION]) },
    target: TEST_TARGET,
    artifact_manifest_digest: sha256Digest('assessment-read-artifact'),
    execution: buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      discoverReleaseControllers([AssessmentsReadController]),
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
const findOne = jest.fn();
const authenticate = jest.fn((_context: ExecutionContext) => true);
let app: INestApplication;
const denials: string[] = [];

beforeAll(async () => {
  process.env.NODE_ENV = 'production';
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const moduleRef = await Test.createTestingModule({
    controllers: [AssessmentsReadController],
    providers: [
      { provide: AssessmentsService, useValue: { findOne } },
      { provide: PrismaService, useValue: {} },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: authenticate })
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

it('a release-restricted runtime refuses the assessment read before any read', async () => {
  const answer = await request(app.getHttpServer()).get(
    '/api/v1/assessments/10000000-0000-4000-8000-000000000001',
  );
  expect({ status: answer.status, code: answer.body.code }).toEqual({
    status: 503,
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
  });
  expect(denials).toEqual(['NOT_ENABLED']);
  expect(authenticate).not.toHaveBeenCalled();
  expect(findOne).not.toHaveBeenCalled();
});
