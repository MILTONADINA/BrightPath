/**
 * INV-SEC-113: the drain refuses a job whose payload does not parse for its
 * catalogued kind, or whose tenant/school scope differs from the leased row's,
 * before the external-effect marker and before any processor. The refusal is
 * a permanent failure with a fixed reason code (no retry) and no payload
 * contents reach a log line or Sentry. A valid payload reaches its processor
 * unchanged, with its tenant taken from the row.
 */
jest.mock('./job-lease.helper', () => {
  class JobLeaseLostError extends Error {}
  return {
    claimLeasedJobs: jest.fn(),
    fencedJobUpdate: jest.fn(),
    JobLeaseLostError,
    RELEASED_LEASE: { released: true },
  };
});
jest.mock('./job-gate.helper', () => ({ recheckGateOrBlock: jest.fn() }));
jest.mock('./job-drain-fairness.helper', () => ({
  loadDrainPolicy: jest.fn(),
  reportStarvation: jest.fn(),
}));
jest.mock('../domain-persistence/tenant-archive-admission.helper', () => ({
  admitTenantJob: jest.fn(),
}));
jest.mock('./job-completion', () => ({ persistJobCompletion: jest.fn() }));
jest.mock('./job-external-effect.helper', () => ({
  ...jest.requireActual<object>('./job-external-effect.helper'),
  dispatchExternalDeliveryOnce: jest.fn(),
}));

import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import { JobDrainService } from './job-drain.service';
import { JobReaperService } from './job-reaper.service';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import { EmailProcessor } from './processors/email.processor';
import { SmsProcessor } from './processors/sms.processor';
import { ReportProcessor } from './processors/report.processor';
import { ImportProcessor } from './processors/import.processor';
import {
  claimLeasedJobs,
  fencedJobUpdate,
  type LeasedJob,
} from './job-lease.helper';
import { recheckGateOrBlock } from './job-gate.helper';
import { loadDrainPolicy } from './job-drain-fairness.helper';
import { dispatchExternalDeliveryOnce } from './job-external-effect.helper';

const T = '22222222-2222-4222-8222-222222222222';
const T2 = '33333333-3333-4333-8333-333333333333';
const U = '44444444-4444-4444-8444-444444444444';
const U2 = '55555555-5555-4555-8555-555555555555';
const SECRET = 'SENTINEL-PAYLOAD-CONTENT';
const authority = {
  principalId: U,
  scope: { kind: 'tenant', tenantId: T },
  generationStamp: 'gen-1',
};

interface Fixture {
  queue: string;
  name: string;
  payload: Record<string, unknown>;
  /** A required id: set to a number (wrong type) and deleted (missing). */
  idField: string;
  tenant: string | null;
}

const FIXTURES: Fixture[] = [
  {
    queue: 'email',
    name: 'send-email',
    payload: { to: 'a@b.test', subject: 's', html: '<p>h</p>', tenantId: T },
    idField: 'tenantId',
    tenant: T,
  },
  {
    queue: 'email',
    name: 'send-template-email',
    payload: {
      to: ['a@b.test'],
      template: 'notification',
      context: { title: 't', nested: { n: 1 } },
      subject: 's',
      tenantId: T,
    },
    idField: 'tenantId',
    tenant: T,
  },
  {
    queue: 'email',
    name: 'send-bulk-email',
    payload: {
      recipients: [{ email: 'a@b.test', name: 'A' }, { email: 'c@d.test' }],
      subject: 's',
      html: 'h',
      tenantId: T,
    },
    idField: 'tenantId',
    tenant: T,
  },
  {
    queue: 'sms',
    name: 'send-sms',
    payload: {
      to: '+254700000001',
      message: 'm',
      tenantId: T,
      governance: {
        reservationKey: 'notification:1',
        channel: 'sms',
        audience: 'send',
        actorId: U,
        actorKind: 'route',
        permissionVerified: false,
        throttleClaimed: false,
      },
      _authority: authority,
    },
    idField: 'tenantId',
    tenant: T,
  },
  {
    queue: 'sms',
    name: 'send-bulk-sms',
    payload: {
      recipients: [{ phone: '+254700000002', message: 'm' }],
      tenantId: T,
    },
    idField: 'tenantId',
    tenant: T,
  },
  {
    queue: 'report',
    name: 'generate-report-card',
    payload: { studentId: U, termId: U2, tenantId: T },
    idField: 'studentId',
    tenant: T,
  },
  {
    queue: 'report',
    name: 'generate-bulk-reports',
    payload: {
      classId: U2,
      termId: U2,
      tenantId: T,
      userId: U,
      _authority: authority,
    },
    idField: 'classId',
    tenant: T,
  },
  {
    queue: 'import',
    name: 'process-import',
    payload: {
      fileUrl: 'https://files.example.test/a.csv',
      entityType: 'students',
      tenantId: T,
      userId: U,
      _authority: authority,
    },
    idField: 'userId',
    tenant: T,
  },
  {
    queue: 'provider-session-revoke',
    name: 'provider-session-revoke',
    payload: {
      authUserId: U,
      cutoffMs: 1_800_000_000_000,
      keepSessionId: null,
    },
    idField: 'authUserId',
    tenant: null,
  },
];

const leased = (f: Fixture, over: Partial<LeasedJob> = {}): LeasedJob => ({
  id: 'job-1',
  queue: f.queue,
  name: f.name,
  payload: f.payload,
  attempts: 0,
  max_attempts: 3,
  tenant_id: f.tenant,
  organization_id: null,
  actor_user_id: null,
  effect_id: 'effect-1',
  schedule_run_id: null,
  lease_token: 'lease-1',
  lease_expires_at: new Date(Date.now() + 60_000),
  ...over,
});

const proc = () => ({ process: jest.fn(async () => 'ok') });
const p = { email: proc(), sms: proc(), report: proc(), import: proc() };
const captureException = jest.fn();
const executeRaw = jest.fn(async () => 1);

async function build(): Promise<JobDrainService> {
  const module = await Test.createTestingModule({
    providers: [
      JobDrainService,
      { provide: JobReaperService, useValue: { reclaimOrphaned: jest.fn() } },
      {
        provide: PrismaService,
        useValue: {
          $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
          job_queue: { count: jest.fn(async () => 0) },
          $executeRaw: executeRaw,
        },
      },
      { provide: EmailProcessor, useValue: p.email },
      { provide: SmsProcessor, useValue: p.sms },
      { provide: ReportProcessor, useValue: p.report },
      { provide: ImportProcessor, useValue: p.import },
      { provide: SentryService, useValue: { captureException } },
      {
        provide: QueuedIntentAuthorityGate,
        useValue: { admit: async () => 'execute' },
      },
    ],
  }).compile();
  return module.get(JobDrainService);
}

function claimOnce(job: LeasedJob): void {
  jest
    .mocked(claimLeasedJobs)
    .mockReset()
    .mockResolvedValueOnce([job])
    .mockResolvedValue([]);
}

const logged: string[] = [];
beforeEach(() => {
  jest.clearAllMocks();
  logged.length = 0;
  jest.mocked(loadDrainPolicy).mockResolvedValue(null);
  jest.mocked(recheckGateOrBlock).mockResolvedValue({ open: true });
  jest.mocked(fencedJobUpdate).mockResolvedValue(undefined);
  jest
    .mocked(dispatchExternalDeliveryOnce)
    .mockImplementation(async (_prisma, _job, run) => {
      await run();
      return 'done';
    });
  for (const level of ['log', 'warn', 'error', 'debug'] as const) {
    jest.spyOn(Logger.prototype, level).mockImplementation((...args) => {
      logged.push(JSON.stringify(args));
    });
  }
});
afterEach(() => jest.restoreAllMocks());

function expectRefused(reason: string): void {
  expect(fencedJobUpdate).toHaveBeenCalledTimes(1);
  expect(fencedJobUpdate).toHaveBeenCalledWith(
    expect.anything(),
    expect.anything(),
    {
      status: 'failed',
      attempts: 1,
      last_error: reason,
      released: true,
    },
  );
  for (const proc of Object.values(p))
    expect(proc.process).not.toHaveBeenCalled();
  expect(dispatchExternalDeliveryOnce).not.toHaveBeenCalled();
  expect(executeRaw).not.toHaveBeenCalled();
  const sentry = JSON.stringify(captureException.mock.calls);
  expect(logged.join('\n') + sentry).not.toContain(SECRET);
}

const malformed = FIXTURES.flatMap((f) => {
  const missing = { ...f.payload };
  delete missing[f.idField];
  return [
    [
      `${f.queue}/${f.name}`,
      'an unknown field',
      f,
      { ...f.payload, extra: SECRET },
    ],
    [
      `${f.queue}/${f.name}`,
      'a wrong-typed id',
      f,
      { ...f.payload, [f.idField]: 42 },
    ],
    [`${f.queue}/${f.name}`, 'a missing id', f, missing],
    [`${f.queue}/${f.name}`, 'a non-object payload', f, [SECRET]],
  ] as const;
});

describe('INV-SEC-113 drain payload admission', () => {
  it.each(malformed)(
    '%s with %s is refused and recorded failed',
    async (_k, _c, f, payload) => {
      claimOnce(leased(f, { payload }));
      const out = await (await build()).drain();
      expect(out).toMatchObject({ processed: 0, failed: 1 });
      expectRefused('JOB.PAYLOAD.INVALID');
    },
  );

  it.each(FIXTURES.filter((f) => f.tenant))(
    '%#: a %s payload whose tenantId differs from the row is refused',
    async (f) => {
      claimOnce(leased(f, { tenant_id: T2 }));
      expect(await (await build()).drain()).toMatchObject({ failed: 1 });
      expectRefused('JOB.PAYLOAD.SCOPE_MISMATCH');
    },
  );

  it('a tenant-scoped kind on a row with no tenant is refused', async () => {
    claimOnce(leased(FIXTURES[0], { tenant_id: null }));
    await (await build()).drain();
    expectRefused('JOB.PAYLOAD.SCOPE_MISMATCH');
  });

  it('an authority envelope scoped to another tenant or school is refused', async () => {
    const f = FIXTURES[6];
    claimOnce(
      leased(f, {
        payload: {
          ...f.payload,
          _authority: { ...authority, scope: { kind: 'tenant', tenantId: T2 } },
        },
      }),
    );
    await (await build()).drain();
    expectRefused('JOB.PAYLOAD.SCOPE_MISMATCH');
    jest.clearAllMocks();
    const leaf = { kind: 'leaf', tenantId: T, organizationId: U2 };
    claimOnce(
      leased(f, {
        organization_id: U,
        payload: { ...f.payload, _authority: { ...authority, scope: leaf } },
      }),
    );
    await (await build()).drain();
    expectRefused('JOB.PAYLOAD.SCOPE_MISMATCH');
  });

  it('a system kind on a tenant row is refused', async () => {
    claimOnce(leased(FIXTURES[8], { tenant_id: T }));
    await (await build()).drain();
    expectRefused('JOB.PAYLOAD.SCOPE_MISMATCH');
  });

  it('an uncatalogued kind is refused', async () => {
    claimOnce(leased(FIXTURES[0], { name: 'send-everything' }));
    await (await build()).drain();
    expectRefused('JOB.PAYLOAD.UNKNOWN_KIND');
  });

  it.each(FIXTURES.filter((f) => f.queue !== 'provider-session-revoke'))(
    '%#: a valid %s payload is processed unchanged',
    async (f) => {
      claimOnce(leased(f));
      expect(await (await build()).drain()).toMatchObject({
        processed: 1,
        failed: 0,
      });
      const target = Object.entries(p).find(([q]) => q === f.queue)?.[1];
      expect(target?.process).toHaveBeenCalledTimes(1);
      expect(target?.process.mock.calls[0]).toStrictEqual([
        { id: 'job-1', name: f.name, data: f.payload },
      ]);
      expect(fencedJobUpdate).not.toHaveBeenCalled();
    },
  );

  it('a valid owed provider revoke runs the bounded delete', async () => {
    claimOnce(leased(FIXTURES[8]));
    expect(await (await build()).drain()).toMatchObject({ processed: 1 });
    expect(executeRaw).toHaveBeenCalledTimes(1);
  });
});
