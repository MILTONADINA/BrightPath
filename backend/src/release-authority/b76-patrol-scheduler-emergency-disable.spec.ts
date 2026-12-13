/** INV-AUTHZ-028 / INV-AUTHZ-156: CLI must not bypass the HTTP emergency brake. */
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { PrismaService } from '../prisma/prisma.service';
import { JobQueueController } from '../queues/job-queue.controller';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { runCronCli } from '../cli/run-cron';
import {
  CONTROL_PLANE_PREREQUISITE_ROUTES,
  CONTROL_PLANE_V2_ROUTES,
} from './boot-policy-v2.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
} from './boot-policy-v3.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';
import { ScheduledControlPlaneService } from './scheduled-control-plane.service';
import { assertScheduledAdmission } from './scheduled-control-plane-admission.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

jest.mock('../app.module', () => ({ AppModule: class MockAppModule {} }));
jest.mock('../common/monitoring/sentry.service', () => ({
  SentryService: jest.fn(),
}));

// Same anchored-policy fixture convention as boot-policy-v2.helper.spec.ts;
// no installation database, provider, application dotenv or owner key is used.
function bootSource(): ReleaseAuthorityBootSource {
  const ids = new Set([
    ...testObservation().catalogue_ids,
    ...[...CONTROL_PLANE_V2_ROUTES, ...CONTROL_PLANE_PREREQUISITE_ROUTES].map(
      ([method, path]) => `backend:${method} ${path}`,
    ),
    ...SCHEDULED_CONTROL_PLANE_JOBS.map((job) => `backend:GET ${job.path}`),
  ]);
  const policy = testPolicy(
    [
      {
        signer: testSigner('test-key-1'),
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
    ],
    {
      schema: BOOT_POLICY_V3_SCHEMA,
      control_plane_operations: [...CONTROL_PLANE_V3_OPERATIONS],
      runtime: {
        profile_contract_digest: sha256Digest('test-profile-contract'),
        bootstrap_baseline_digest: sha256Digest('test-baseline'),
        bootstrap_contract_digest: sha256Digest('test-bootstrap-contract'),
      },
    },
  );
  const bytes = JSON.stringify(policy);
  return {
    policy_bytes: bytes,
    anchor_digest: sha256Digest(bytes),
    observation: testObservation({ catalogue_ids: ids }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids },
    target: TEST_TARGET,
    artifact_manifest_digest: sha256Digest('test-artifact'),
  };
}

const saved = { ...process.env };
beforeEach(() => {
  process.env.NODE_ENV = 'production';
  process.env.CRON_SECRET = 'test-token-1';
});
afterEach(() => {
  process.env = { ...saved };
});

it.each(['enabled', 'disabled', 'unreadable'] as const)(
  'B76 patrol: CLI and HTTP agree when the emergency state is %s',
  async (state) => {
    const boot = bootSource();
    expect(() =>
      assertScheduledAdmission(boot, SCHEDULED_CONTROL_PLANE_JOBS[0]),
    ).not.toThrow();
    const stateRead = jest.fn(async () => {
      if (state === 'unreadable')
        throw new Error('test state read unavailable');
      return { emergency_disabled: state === 'disabled' };
    });
    const work = jest.fn(async () => ({ processed: 1 }));
    const tx = {
      $queryRaw: jest.fn(async () => [
        { now: new Date('2026-12-12T12:00:00Z') },
      ]),
      $executeRaw: jest.fn(async () => 0),
      release_control_state: { findUnique: stateRead },
      control_plane_audit_facts: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(async () => ({ id: 'fact-1' })),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        ScheduledControlPlaneService,
        ReleaseOperationGuard,
        ReleaseDisableStateService,
        Reflector,
        { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
        { provide: JobQueueController, useValue: { drain: work } },
        {
          provide: ReleaseCatalogueGateService,
          useValue: { isCompiledTypedOperation: () => true },
        },
        {
          provide: PrismaService,
          useValue: {
            ...tx,
            $transaction: async <T>(run: (client: typeof tx) => Promise<T>) =>
              run(tx),
          },
        },
      ],
    }).compile();
    const context = new ExecutionContextHost(
      [{ method: 'GET' }, {}],
      JobQueueController,
      JobQueueController.prototype.drain,
    );
    const http = module.get(ReleaseOperationGuard).canActivate(context);
    if (state === 'enabled') await expect(http).resolves.toBe(true);
    else
      await expect(http).rejects.toMatchObject({
        code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      });
    const readsBeforeCli = stateRead.mock.calls.length;
    const output: string[] = [];
    const code = await runCronCli(['drain'], {
      createContext: async () => module,
      environment: { NODE_ENV: 'production' },
      out: (line) => output.push(line),
      err: (line) => output.push(line),
    });
    console.log(
      `B76_SCHEDULER_PROBE state=${state} cli_exit=${code} work_calls=${work.mock.calls.length} cli_state_reads=${stateRead.mock.calls.length - readsBeforeCli}`,
    );
    expect(code).toBe(state === 'enabled' ? 0 : 1);
    expect(work).toHaveBeenCalledTimes(state === 'enabled' ? 1 : 0);
    if (state !== 'enabled')
      expect(stateRead.mock.calls.length).toBeGreaterThan(readsBeforeCli);
  },
);

it.each(['disabled', 'unreadable'] as const)(
  'rechecks %s emergency state after the durable claim and before effects',
  async (state) => {
    let claimed = false;
    const work = jest.fn(async () => ({ processed: 1 }));
    const stateRead = jest.fn(async () => {
      if (claimed && state === 'unreadable')
        throw new Error('state unavailable');
      return { emergency_disabled: claimed };
    });
    const create = jest.fn(async () => {
      claimed = true;
      return { id: 'fact-1' };
    });
    const tx = {
      $queryRaw: async () => [{ now: new Date('2026-12-12T12:00:00Z') }],
      $executeRaw: async () => 0,
      release_control_state: { findUnique: stateRead },
      control_plane_audit_facts: { findUnique: async () => null, create },
    };
    const module = await Test.createTestingModule({
      providers: [
        ScheduledControlPlaneService,
        ReleaseDisableStateService,
        { provide: RELEASE_AUTHORITY_BOOT, useValue: bootSource() },
        {
          provide: PrismaService,
          useValue: {
            ...tx,
            $transaction: async <T>(run: (client: typeof tx) => Promise<T>) =>
              run(tx),
          },
        },
      ],
    }).compile();
    try {
      await expect(
        module
          .get(ScheduledControlPlaneService)
          .run(SCHEDULED_CONTROL_PLANE_JOBS[0], work),
      ).rejects.toMatchObject({ code: 'RELEASE.AUTHORITY.UNAVAILABLE' });
      expect(stateRead).toHaveBeenCalledTimes(2);
      expect(work).not.toHaveBeenCalled();
      expect(create).toHaveBeenCalledTimes(2);
      expect(create.mock.calls[1]).toEqual([
        expect.objectContaining({
          data: expect.objectContaining({ outcome_code: 'FAILED' }),
        }),
      ]);
    } finally {
      await module.close();
    }
  },
);
