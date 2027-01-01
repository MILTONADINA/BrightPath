/** INV-AUTHZ-156: real practice boot installation, CLI registry and HTTP guards. */
import { Test } from '@nestjs/testing';
import { APP_GUARD, APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import type { INestApplication, INestApplicationContext } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import request = require('supertest');
import { CRON_JOBS } from '../cli/cron-jobs';
import { runCronCli } from '../cli/run-cron';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { JobQueueController } from '../queues/job-queue.controller';
import { PaymentCleanupCronController } from '../finance/payment-cleanup-cron.controller';
import { SubscriptionCronController } from '../subscriptions/subscription-cron.controller';
import { EventsCronController } from '../events/events-cron.controller';
import { CommOutboxDrainController } from '../communication/outbox/comm-outbox-drain.controller';
import { PrincipalExitFenceCronController } from '../auth/principal-exit-fence-cron.controller';
import { CohortExportCronController } from '../export/cohort-export-cron.controller';
import { EvidenceHoldExpiryController } from '../communication/evidence-hold-expiry.controller';
import { TertiaryNoticeDispatchCronController } from '../attendance/tertiary-notice-dispatch-cron.controller';
import { AuditIntegrityCronController } from '../audit/audit-integrity-cron.controller';
import { generatePractice } from './testing/practice-generated-root.fixtures';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';
import { createProductionBootProbe } from './production-boot-probe.helper';
import { installProductionBoot } from './production-boot-policy.loader';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ScheduledControlPlaneService } from './scheduled-control-plane.service';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { CONTROL_PLANE_PREREQUISITE_BINDINGS } from './boot-policy-v2.helper';
import { CONTROL_PLANE_V3_PREREQUISITE_BINDINGS } from './boot-policy-v3.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { assertScheduledAdmission } from './scheduled-control-plane-admission.helper';
import { scheduledRunProgress } from './scheduled-run-context.helper';
import {
  scheduledRunFact,
  scheduledRunIdentity,
} from './scheduled-run-receipt.helper';

jest.mock('../app.module', () => ({ AppModule: class MockAppModule {} }));
jest.mock('../common/monitoring/sentry.service', () => ({
  SentryService: jest.fn(),
}));
jest.setTimeout(120_000);

const controllers = [
  JobQueueController,
  PaymentCleanupCronController,
  SubscriptionCronController,
  EventsCronController,
  CommOutboxDrainController,
  PrincipalExitFenceCronController,
  CohortExportCronController,
  EvidenceHoldExpiryController,
  TertiaryNoticeDispatchCronController,
  AuditIntegrityCronController,
];
const saved = {
  NODE_ENV: process.env.NODE_ENV,
  CRON_SECRET: process.env.CRON_SECRET,
};
let db: ReleaseAuthorityDb;
let stateDb: ReleaseAuthorityDb;
let stateReader: PrismaClient;
let disable: ReleaseDisableStateService;
let installed: ReleaseAuthorityBootSource;
let installedV2: ReleaseAuthorityBootSource;
let installedFaults: ReleaseAuthorityBootSource;
let boot: ReleaseAuthorityBootSource;
let app: INestApplication;
let context: INestApplicationContext;
let fenceInterceptor: ReleaseAuthorityFenceInterceptor;
let workCalls = 0;

const counted = (value: object) => () => {
  workCalls++;
  return Promise.resolve(value);
};
const controllerPrisma = {
  export_jobs: { findMany: counted([]) },
  $queryRaw: (query: Prisma.Sql | TemplateStringsArray) => {
    workCalls++;
    const text = ('strings' in query ? query.strings : query).join('');
    return Promise.resolve(
      text.includes('WITH victims')
        ? [{ deleted_count: 0, oldest_expired_at: null }]
        : [],
    );
  },
};

beforeAll(async () => {
  const practice = generatePractice(
    'practice-scheduler-v3',
    'practice-local',
    'v3',
  );
  db = await startReleaseAuthorityDb();
  // Only the emergency-state projection is needed in this throwaway database.
  await db.prisma.$executeRaw`CREATE TABLE public.release_control_state (
    id integer PRIMARY KEY, emergency_disabled boolean NOT NULL DEFAULT false
  )`;
  await db.prisma
    .$executeRaw`INSERT INTO public.release_control_state (id) VALUES (1)`;
  // PGlite's wire server has one connection. Isolate the fault fixture from
  // the admission store, and own its pool so failed reads can be fully closed.
  stateDb = await startReleaseAuthorityDb();
  const connectionString = process.env.DATABASE_URL;
  expect(connectionString).toMatch(
    /^postgresql:\/\/postgres@127\.0\.0\.1:\d+\/postgres$/,
  );
  stateReader = new PrismaClient({
    adapter: new PrismaPg({ connectionString, max: 1 }, { schema: 'public' }),
  });
  await stateReader.$connect();
  await stateReader.$executeRaw`CREATE TABLE public.release_control_state (
    id integer PRIMARY KEY, emergency_disabled boolean NOT NULL DEFAULT false
  )`;
  await stateReader.$executeRaw`INSERT INTO public.release_control_state (id) VALUES (1)`;
  await expect(
    stateReader.release_control_state.findUnique({
      where: { id: 1 },
      select: { emergency_disabled: true },
    }),
  ).resolves.toEqual({ emergency_disabled: false });
  const stateModule = await Test.createTestingModule({
    providers: [
      ReleaseDisableStateService,
      { provide: PrismaService, useValue: stateReader },
    ],
  }).compile();
  disable = stateModule.get(ReleaseDisableStateService);
  await stateModule.close();
  const probe = await createProductionBootProbe(practice.env, db.prisma, {
    artifactRoot: practice.artifact_root,
  });
  const result = await installProductionBoot(
    practice.env,
    probe,
    new ReleaseAuthorityBootInstallationStore(db.prisma),
  );
  expect(result.findings).toEqual([]);
  installed = result.source;
  const oldPractice = generatePractice(
    'practice-scheduler-v2',
    'practice-local',
    true,
  );
  const oldProbe = await createProductionBootProbe(oldPractice.env, db.prisma, {
    artifactRoot: oldPractice.artifact_root,
  });
  const oldResult = await installProductionBoot(
    oldPractice.env,
    oldProbe,
    new ReleaseAuthorityBootInstallationStore(db.prisma),
  );
  expect(oldResult.findings).toEqual([]);
  installedV2 = oldResult.source;
  const faultPractice = generatePractice(
    'practice-scheduler-faults',
    'practice-local',
    'v3',
  );
  const faultProbe = await createProductionBootProbe(
    faultPractice.env,
    db.prisma,
    { artifactRoot: faultPractice.artifact_root },
  );
  const faultResult = await installProductionBoot(
    faultPractice.env,
    faultProbe,
    new ReleaseAuthorityBootInstallationStore(db.prisma),
  );
  expect(faultResult.findings).toEqual([]);
  installedFaults = faultResult.source;
  boot = { ...installed };
  process.env.NODE_ENV = 'production';
  process.env.CRON_SECRET = 'test-token-1';
  const gate = new ReleaseAuthorityGate(
    new ReleaseAuthorityStore(db.prisma),
    boot,
  );
  const scheduled = new ScheduledControlPlaneService(db.prisma, boot, disable);
  fenceInterceptor = new ReleaseAuthorityFenceInterceptor(gate, scheduled);
  const module = await Test.createTestingModule({
    controllers,
    providers: [
      { provide: PrismaService, useValue: controllerPrisma },
      { provide: ScheduledControlPlaneService, useValue: scheduled },
      {
        provide: APP_GUARD,
        useValue: new ReleaseAdmissionGuard(
          new Reflector(),
          undefined,
          undefined,
          gate,
        ),
      },
      {
        provide: APP_INTERCEPTOR,
        useValue: fenceInterceptor,
      },
    ],
  })
    .useMocker(() => ({
      drain: counted({
        processed: 1,
        failed: 0,
        remaining: 0,
        jobs: 1,
        rows: 1,
        reconciliation: 0,
      }),
      reconcilePending: counted({ reconciled: 1 }),
      repairPending: counted({ repaired: 1 }),
      purge: counted({ deleted: 0, backlog: false }),
      handleStalePendingPayments: counted({}),
      handleExpiration: counted({}),
      runDueExitFences: counted({ ran: 1, fences: [] }),
      dispatchDue: counted({ scopes: 1, claimed: 1, delivered: 0, denied: 1 }),
    }))
    .compile();
  context = module;
  app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
});

afterAll(async () => {
  if (app) await app.close();
  if (stateReader) await stateReader.$disconnect();
  if (stateDb) await stateDb.stop();
  if (db) await db.stop();
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

async function cli(name: string) {
  const lines: string[] = [];
  const code = await runCronCli([name], {
    // The CLI owns and closes its context. Here a separate context delegates
    // lookups to the HTTP module while keeping that module alive for replay.
    createContext: async () =>
      new Proxy(context, {
        get: (target, property, receiver) =>
          property === 'close'
            ? async () => undefined
            : Reflect.get(target, property, receiver),
      }),
    environment: { NODE_ENV: 'production' },
    out: (line) => lines.push(line),
    err: (line) => lines.push(line),
  });
  return { code, lines };
}

it('the v3 literal prerequisite table preserves all six human bindings and adds exactly the ten machine-only contracts', () => {
  const pairs = Object.entries(CONTROL_PLANE_V3_PREREQUISITE_BINDINGS);
  expect(
    Object.fromEntries(
      pairs.filter(
        ([operation]) => !operation.startsWith('control-plane:scheduler.'),
      ),
    ),
  ).toEqual(CONTROL_PLANE_PREREQUISITE_BINDINGS);
  expect(
    pairs
      .filter(([operation]) => operation.startsWith('control-plane:scheduler.'))
      .map(([operation]) => operation)
      .sort(),
  ).toEqual(
    CRON_JOBS.map((job) => `control-plane:${job.admission.operation}`).sort(),
  );
  for (const job of CRON_JOBS) {
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (candidate) =>
        candidate.catalogue_operation_id === job.admission.operation,
    );
    expect(entry).toMatchObject({
      binding: `GET ${job.vercelPath}`,
      operation_class: 'SCHEDULED_JOB',
      scope_kind: 'CONTROL_PLANE',
      authentication_class: 'MACHINE',
      effect_class: 'BOUNDED_GRAPH',
      effect_bound: job.admission.bound,
      idempotency: 'INTENT_ID',
      scheduled_control_plane: {
        purpose: null,
        extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
        period_seconds: job.admission.periodSeconds,
        item_idempotency: job.admission.idempotency,
      },
    });
  }
});

it.each(CRON_JOBS)(
  '$name refuses CLI and HTTP without installed authority',
  async (job) => {
    Object.assign(boot, uninstalledBootSource());
    const before = workCalls;
    const result = await cli(job.name);
    expect(result.code).toBe(1);
    expect(result.lines).toEqual([
      `cron job ${job.name} refused: this BrightPath release is not authorized to run jobs in a restricted runtime`,
    ]);
    const response = await request(app.getHttpServer())
      .get(job.vercelPath)
      .set('Authorization', 'Bearer test-token-1');
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(workCalls).toBe(before);
  },
);

it.each(CRON_JOBS)(
  '$name runs with a practice-signed v3 boot receipt; HTTP replay repeats no work',
  async (job) => {
    Object.assign(boot, installed);
    const before = workCalls;
    const result = await cli(job.name);
    expect(result.lines).not.toEqual(
      expect.arrayContaining([expect.stringContaining('failed:')]),
    );
    expect(result.code).toBe(0);
    expect(workCalls).toBeGreaterThan(before);
    const after = workCalls;
    const response = await request(app.getHttpServer())
      .get(job.vercelPath)
      .set('Authorization', 'Bearer test-token-1');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      ok: true,
      replayed: true,
      outcome: 'SUCCEEDED',
    });
    expect(workCalls).toBe(after);
    const facts = await db.prisma.control_plane_audit_facts.findMany({
      where: {
        resource_type: 'scheduled_control_plane_run',
        details: { path: ['operation'], equals: job.admission.operation },
      },
      orderBy: { created_at: 'asc' },
    });
    expect(facts.map((fact) => fact.outcome_code)).toEqual([
      'STARTED',
      'SUCCEEDED',
      'REPLAY',
    ]);
    expect(facts[0].details).toMatchObject({ item_bound: job.admission.bound });
    process.stdout.write(
      `SCHEDULER_PRACTICE ${job.admission.operation} scope=CONTROL_PLANE bound=${job.admission.bound} cli=0 http_replay=200 effect_repeated=false audit=STARTED,SUCCEEDED,REPLAY\n`,
    );
  },
);

it.each(CRON_JOBS)(
  '$name HTTP refusal independently detects removal of shared admission',
  async (job) => {
    Object.assign(boot, uninstalledBootSource());
    const before = workCalls;
    const response = await request(app.getHttpServer())
      .get(job.vercelPath)
      .set('Authorization', 'Bearer test-token-1');
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(workCalls).toBe(before);
  },
);

it.each(CRON_JOBS)(
  '$name remains refused under the installed practice-signed current v2 policy',
  async (job) => {
    Object.assign(boot, installedV2);
    const before = workCalls;
    expect((await cli(job.name)).code).toBe(1);
    const response = await request(app.getHttpServer())
      .get(job.vercelPath)
      .set('Authorization', 'Bearer test-token-1');
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(workCalls).toBe(before);
  },
);

it('a concurrent replay observes the durable STARTED receipt and never repeats in-flight work', async () => {
  const service = new ScheduledControlPlaneService(
    db.prisma,
    installedFaults,
    new ReleaseDisableStateService(db.prisma),
  );
  let release: () => void = () => undefined;
  let entered: () => void = () => undefined;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  let effects = 0;
  const job = CRON_JOBS[3].admission;
  const first = service.run(job, async () => {
    effects++;
    entered();
    await blocked;
    return { processed: 1, principal_id: 'private-1' };
  });
  try {
    await started;
    const concurrent = await service.run(job, async () => {
      effects++;
      return { processed: 1 };
    });
    expect(concurrent).toMatchObject({
      ok: false,
      replayed: true,
      outcome: 'INDETERMINATE',
    });
    expect(effects).toBe(1);
  } finally {
    release();
  }
  const completed = await first;
  const replay = await service.run(job, async () => {
    effects++;
    return { processed: 1 };
  });
  expect(completed).toMatchObject({
    ok: true,
    outcome: 'SUCCEEDED',
    counters: { processed: 1 },
  });
  expect(completed).not.toHaveProperty('principal_id');
  expect(replay).toMatchObject({ ...completed, replayed: true });
  expect(effects).toBe(1);
});

it('a failed run is durably refused on replay instead of repeating its uncertain effect', async () => {
  const service = new ScheduledControlPlaneService(
    db.prisma,
    installedFaults,
    new ReleaseDisableStateService(db.prisma),
  );
  const job = CRON_JOBS[1].admission;
  let effects = 0;
  await expect(
    service.run(job, async () => {
      effects++;
      throw new Error('practice interrupted effect');
    }),
  ).rejects.toThrow('practice interrupted effect');
  expect(
    await service.run(job, async () => {
      effects++;
    }),
  ).toMatchObject({ ok: false, replayed: true, outcome: 'FAILED' });
  Object.assign(boot, installedFaults);
  expect((await cli(job.name)).code).toBe(1);
  expect(effects).toBe(1);
});

it('a pending-schema result and its replay are not reported as cron success', async () => {
  const service = new ScheduledControlPlaneService(
    db.prisma,
    installedFaults,
    new ReleaseDisableStateService(db.prisma),
  );
  const job = CRON_JOBS[9].admission;
  const result = await service.run(job, async () => ({
    ok: true,
    skipped: 'schema_pending',
  }));
  expect(result).toMatchObject({ ok: false, outcome: 'SCHEMA_PENDING' });
  Object.assign(boot, installedFaults);
  const before = workCalls;
  expect((await cli(job.name)).code).toBe(1);
  expect(workCalls).toBe(before);
});

it('INV-AUTHZ-157 persists a target-bound dunning cursor and reports capped work and replay as INDETERMINATE', async () => {
  const job = CRON_JOBS[2].admission;
  const target = assertScheduledAdmission(installedFaults, job);
  const old = scheduledRunIdentity(target, job, new Date('2020-01-01'));
  await db.prisma.control_plane_audit_facts.create({
    data: {
      ...scheduledRunFact(job, old.id, 'INDETERMINATE', old.terminalId),
      details: {
        operation: job.operation,
        target_key: target,
        dunning_cursor: 'tenant-0999',
      },
      created_at: new Date('2020-01-01'),
    },
  });
  for (const [operation, otherTarget] of [
    [job.operation, 'other-target'],
    [CRON_JOBS[0].admission.operation, target],
  ]) {
    await db.prisma.control_plane_audit_facts.create({
      data: {
        action: 'scheduler.run',
        resource_type: 'scheduled_control_plane_run',
        outcome_code: 'INDETERMINATE',
        details: {
          operation,
          target_key: otherTarget,
          dunning_cursor: 'wrong-cursor',
        },
      },
    });
  }
  const service = new ScheduledControlPlaneService(
    db.prisma,
    installedFaults,
    new ReleaseDisableStateService(db.prisma),
  );
  const work = jest.fn(async () => {
    const progress = scheduledRunProgress(job.name);
    expect(progress).toEqual({ dunning_cursor: 'tenant-0999' });
    if (!progress) throw new Error('missing scheduled progress');
    progress.dunning_cursor = 'tenant-1999';
    progress.indeterminate = true;
    return { processed: 1000 };
  });
  const result = await service.run(job, work);
  expect(result).toMatchObject({
    ok: false,
    outcome: 'INDETERMINATE',
    counters: { processed: 1000 },
  });
  const terminal = await db.prisma.control_plane_audit_facts.findFirstOrThrow({
    where: { resource_id: result.receipt_id, outcome_code: 'INDETERMINATE' },
  });
  expect(terminal.details).toMatchObject({
    target_key: target,
    dunning_cursor: 'tenant-1999',
  });
  expect(result).not.toHaveProperty('dunning_cursor');
  expect(await service.run(job, work)).toMatchObject({
    ...result,
    replayed: true,
  });
  expect(work).toHaveBeenCalledTimes(1);
  process.stdout.write(
    'SCHEDULER_CURSOR persisted=true target_bound=true capped=INDETERMINATE replay_effects=0\n',
  );
});

it('missing scheduler receipt infrastructure refuses HTTP instead of falling through to the handler', async () => {
  Object.assign(boot, installed);
  const scheduled = context.get(ScheduledControlPlaneService);
  const before = workCalls;
  Reflect.set(fenceInterceptor, 'scheduled', undefined);
  try {
    const response = await request(app.getHttpServer())
      .get(CRON_JOBS[0].vercelPath)
      .set('Authorization', 'Bearer test-token-1');
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(workCalls).toBe(before);
  } finally {
    Reflect.set(fenceInterceptor, 'scheduled', scheduled);
  }
});

it.each(['disabled', 'unreadable', 'local'] as const)(
  'every scheduled transport refuses %s emergency state, even on replay',
  async (state) => {
    Object.assign(boot, installed);
    const service = new ScheduledControlPlaneService(db.prisma, boot, disable);
    if (state === 'disabled')
      await stateReader.$executeRaw`UPDATE public.release_control_state SET emergency_disabled = true WHERE id = 1`;
    if (state === 'unreadable')
      await stateReader.$executeRaw`ALTER TABLE public.release_control_state RENAME TO unavailable_disable_state`;
    if (state === 'local') disable.disableLocally();
    try {
      for (const job of CRON_JOBS) {
        const before = workCalls;
        const work = jest.fn(async () => ({ processed: 1 }));
        await expect(service.run(job.admission, work)).rejects.toMatchObject({
          code: 'RELEASE.AUTHORITY.UNAVAILABLE',
        });
        expect(work).not.toHaveBeenCalled();
        if (state !== 'local') {
          expect((await cli(job.name)).code).toBe(1);
          const response = await request(app.getHttpServer())
            .get(job.vercelPath)
            .set('Authorization', 'Bearer test-token-1');
          expect(response.status).toBe(503);
          expect(response.body.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
        }
        expect(workCalls).toBe(before);
        process.stdout.write(
          `SCHEDULER_EMERGENCY job=${job.name} state=${state} effects=0\n`,
        );
      }
    } finally {
      if (state === 'disabled')
        await stateReader.$executeRaw`UPDATE public.release_control_state SET emergency_disabled = false WHERE id = 1`;
      if (state === 'unreadable') {
        // Drain/close the failed reader before opening the restoration socket.
        await stateReader.$disconnect();
        await stateReader.$connect();
        await stateReader.$executeRaw`ALTER TABLE public.unavailable_disable_state RENAME TO release_control_state`;
      }
      disable.clearLocal();
      await expect(disable.isDisabledFresh()).resolves.toBe(false);
    }
  },
);

it.each(CRON_JOBS)(
  '$name keeps the scheduler credential check when admitted',
  async (job) => {
    Object.assign(boot, installed);
    const before = workCalls;
    expect(
      (await request(app.getHttpServer()).get(job.vercelPath)).status,
    ).toBe(401);
    expect(
      (
        await request(app.getHttpServer())
          .get(job.vercelPath)
          .set('Authorization', 'Bearer test-token-2')
      ).status,
    ).toBe(401);
    expect(workCalls).toBe(before);
  },
);

it('SEC-109 admits HTTP-first execution and durably replays it without repeating the handler', async () => {
  Object.assign(boot, installedFaults);
  const job = CRON_JOBS[0];
  const before = workCalls;
  const first = await request(app.getHttpServer())
    .get(job.vercelPath)
    .set('Authorization', 'Bearer test-token-1');
  expect(first.status).toBe(200);
  expect(first.body).toMatchObject({ ok: true, outcome: 'SUCCEEDED' });
  expect(first.body).not.toHaveProperty('replayed');
  expect(workCalls).toBeGreaterThan(before);
  const after = workCalls;
  const replay = await request(app.getHttpServer())
    .get(job.vercelPath)
    .set('Authorization', 'Bearer test-token-1');
  expect(replay.status).toBe(200);
  expect(replay.body).toMatchObject({
    ok: true,
    outcome: 'SUCCEEDED',
    replayed: true,
    receipt_id: first.body.receipt_id,
  });
  expect(workCalls).toBe(after);
});
