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
  dispatchExternalDeliveryOnce: jest.fn(),
  isExternalDelivery: jest.fn(() => false),
}));
jest.mock('./job-failure-reporter', () => ({
  reportPermanentFailure: jest.fn(),
}));

import { admitTenantJob } from '../domain-persistence/tenant-archive-admission.helper';
import { loadDrainPolicy, reportStarvation } from './job-drain-fairness.helper';
import {
  dispatchExternalDeliveryOnce,
  isExternalDelivery,
} from './job-external-effect.helper';
import {
  claimLeasedJobs,
  fencedJobUpdate,
  JobLeaseLostError,
} from './job-lease.helper';
import { recheckGateOrBlock } from './job-gate.helper';
import { reportPermanentFailure } from './job-failure-reporter';
import { JobDrainService } from './job-drain.service';
import { enqueueChannelJobs } from '../notifications/notification-delivery-outbox.helper';

// INV-SEC-113: only a payload that parses for its kind and names the row's
// tenant reaches a processor, so each queue's fixture is a valid payload.
const TENANT = '22222222-2222-4222-8222-222222222222';
const ID = '66666666-6666-4666-8666-666666666666';
const KINDS: Record<string, { name: string; payload: object }> = {
  email: {
    name: 'send-email',
    payload: { to: 'a@b.test', subject: 's', tenantId: TENANT },
  },
  sms: {
    name: 'send-sms',
    payload: { to: '+254700000001', message: 'm', tenantId: TENANT },
  },
  report: {
    name: 'generate-report-card',
    payload: { studentId: ID, termId: ID, tenantId: TENANT },
  },
  import: {
    name: 'process-import',
    payload: {
      fileUrl: 'https://files.test/a.csv',
      entityType: 'students',
      tenantId: TENANT,
      userId: ID,
    },
  },
};
const job = (over: Record<string, unknown> = {}) => {
  const queue = typeof over.queue === 'string' ? over.queue : 'email';
  const kind = KINDS[queue] ?? { name: 'n', payload: { a: 1 } };
  return {
    id: 'j1',
    queue,
    name: kind.name,
    payload: kind.payload,
    attempts: 0,
    max_attempts: 3,
    tenant_id: TENANT,
    organization_id: null,
    ...over,
  };
};
const processor = () => ({ process: jest.fn(async () => 'ok') });

function build() {
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    job_queue: { count: jest.fn(async () => 4) },
  };
  const p = {
    email: processor(),
    sms: processor(),
    report: processor(),
    imp: processor(),
  };
  const authority = { admit: jest.fn(async () => 'execute') };
  const sentry = { captureException: jest.fn() };
  const svc = new JobDrainService(
    prisma as never,
    { reclaimOrphaned: jest.fn() } as never,
    p.email as never,
    p.sms as never,
    p.report as never,
    p.imp as never,
    sentry as never,
    authority as never,
  );
  return { svc, prisma, p, authority };
}

beforeEach(() => {
  jest.clearAllMocks();
  (fencedJobUpdate as jest.Mock).mockImplementation(
    async (db, _job, _data, extra) => {
      if (extra) await extra(db);
    },
  );
  (loadDrainPolicy as jest.Mock).mockResolvedValue(null);
  (recheckGateOrBlock as jest.Mock).mockResolvedValue({ open: true });
  (claimLeasedJobs as jest.Mock)
    .mockReset()
    .mockResolvedValueOnce([job()])
    .mockResolvedValue([]);
});

describe('JobDrainService.drain policy and outcomes', () => {
  it.each(['email', 'sms'] as const)(
    'H6 a hold after enqueue follows the %s principal even at an old address',
    async (queue) => {
      const { svc, prisma } = build();
      const save = jest.fn();
      await enqueueChannelJobs(
        { sendEmail: save, sendSMS: save } as never,
        {} as never,
        {
          id: 'notice',
          tenantId: TENANT,
          userId: ID,
          title: 'Fee',
          message: 'Private reminder',
          type: 'info',
          channels: [queue],
          read: false,
          createdAt: new Date(),
        },
        { email: 'old@example.test', phone: '+254****0001' },
      );
      const payload = save.mock.calls[0][0];
      expect(payload).toMatchObject({ recipientId: ID });
      jest
        .mocked(claimLeasedJobs)
        .mockReset()
        .mockResolvedValueOnce([
          job({
            queue,
            name: queue === 'email' ? 'send-template-email' : 'send-sms',
            payload,
          }) as never,
        ])
        .mockResolvedValue([]);
      jest.mocked(isExternalDelivery).mockReturnValueOnce(true);
      prisma.$queryRaw.mockImplementation(({ values }: { values: unknown[] }) =>
        Promise.resolve([{ guardian_hold: values[3] === ID }]),
      );
      expect(await svc.drain()).toMatchObject({ failed: 1, processed: 0 });
      expect(dispatchExternalDeliveryOnce).not.toHaveBeenCalled();
      expect(fencedJobUpdate).toHaveBeenCalledWith(
        prisma,
        expect.anything(),
        expect.objectContaining({
          status: 'failed',
          payload: {},
          last_error: 'GUARDIAN_ACCESS_PAUSED',
        }),
        expect.any(Function),
        true,
      );
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          action: 'notification.withheld',
          changes: { reason: 'GUARDIAN_ACCESS_PAUSED' },
        }),
      });
    },
  );
  it.each(['email', 'sms'])(
    'H6 permanently refuses a barred %s recipient before dispatch',
    async (queue) => {
      const { svc, prisma } = build();
      (claimLeasedJobs as jest.Mock)
        .mockReset()
        .mockResolvedValueOnce([job({ queue })])
        .mockResolvedValue([]);
      (isExternalDelivery as jest.Mock).mockReturnValue(true);
      prisma.$queryRaw.mockResolvedValue([{ guardian_hold: true }]);
      try {
        expect(await svc.drain()).toMatchObject({ failed: 1, processed: 0 });
        expect(dispatchExternalDeliveryOnce).not.toHaveBeenCalled();
        expect(fencedJobUpdate).toHaveBeenCalledWith(
          prisma,
          expect.anything(),
          expect.objectContaining({
            status: 'failed',
            last_error: 'GUARDIAN_ACCESS_PAUSED',
            payload: {},
          }),
          expect.any(Function),
          true,
        );
      } finally {
        (isExternalDelivery as jest.Mock).mockReturnValue(false);
      }
    },
  );
  it.each([null, { enabled: true, version: 1, max_work: 100_000 }])(
    'INV-AUTHZ-156 caps a perpetually nonempty drain at 1000 items with oversized caller work and stored policy %j',
    async (policy) => {
      jest.mocked(loadDrainPolicy).mockResolvedValue(policy);
      const claim = jest.mocked(claimLeasedJobs);
      claim.mockReset().mockImplementation((_prisma, options) =>
        Promise.resolve(
          Array.from({ length: options.limit }, (_, index) => ({
            ...job({ id: `bounded-${claim.mock.calls.length}-${index}` }),
            actor_user_id: null,
            effect_id: 'effect-1',
            schedule_run_id: null,
            lease_token: 'lease-1',
            lease_expires_at: new Date('2100-01-01'),
          })),
        ),
      );
      const { svc, p } = build();
      const result = await svc.drain(50, {
        budgetMs: 60_000,
        maxWork: 100_000,
      });
      expect(result.processed).toBe(1000);
      expect(p.email.process).toHaveBeenCalledTimes(1000);
      expect(claim).toHaveBeenCalledTimes(20);
      expect(
        claim.mock.calls.reduce(
          (total, [, options]) => total + options.limit,
          0,
        ),
      ).toBe(1000);
    },
  );

  it('a policy that disables the drain claims nothing and reports the remaining pending count', async () => {
    (loadDrainPolicy as jest.Mock).mockResolvedValue({
      enabled: false,
      version: 7,
    });
    const { svc, prisma } = build();
    expect(await svc.drain()).toEqual({
      processed: 0,
      failed: 0,
      remaining: 4,
      blocked: 0,
      disabled: true,
    });
    expect(claimLeasedJobs).not.toHaveBeenCalled();
    expect(prisma.job_queue.count).toHaveBeenCalledWith({
      where: { status: 'pending', run_after: { lte: expect.any(Date) } },
    });
  });

  it('counts a gate-blocked job as blocked and a refused intent authority as failed, never running the effect', async () => {
    (claimLeasedJobs as jest.Mock)
      .mockReset()
      .mockResolvedValueOnce([job({ id: 'a' }), job({ id: 'b' })])
      .mockResolvedValue([]);
    (recheckGateOrBlock as jest.Mock)
      .mockResolvedValueOnce({ open: false })
      .mockResolvedValueOnce({ open: true });
    const { svc, p, authority } = build();
    authority.admit.mockResolvedValue('refuse' as never);
    const out = await svc.drain(50, { budgetMs: 1000 });
    expect(out).toMatchObject({ processed: 0, failed: 1, blocked: 1 });
    expect(p.email.process).not.toHaveBeenCalled();
    expect(admitTenantJob).toHaveBeenCalledTimes(2);
  });

  it('reports starvation for an active policy and respects its work cap', async () => {
    const policy = {
      enabled: true,
      version: 1,
      max_work: 1,
      tenant_share_percent: 25,
    };
    (loadDrainPolicy as jest.Mock).mockResolvedValue(policy);
    (claimLeasedJobs as jest.Mock).mockReset().mockResolvedValue([job()]);
    const { svc } = build();
    const out = await svc.drain(50, { budgetMs: 60_000 });
    expect(out.processed).toBe(1);
    expect(claimLeasedJobs).toHaveBeenCalledTimes(1);
    expect(claimLeasedJobs).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ limit: 1, tenantSharePercent: 25 }),
    );
    expect(reportStarvation).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.anything(),
      policy,
    );
  });

  it('a lost lease is neither processed nor failed, including a loss while recording the failure', async () => {
    const { svc, p } = build();
    p.email.process.mockRejectedValueOnce(new JobLeaseLostError('lost'));
    expect(await svc.drain()).toMatchObject({ processed: 0, failed: 0 });
    (claimLeasedJobs as jest.Mock)
      .mockReset()
      .mockResolvedValueOnce([job()])
      .mockResolvedValue([]);
    p.email.process.mockRejectedValueOnce(new Error('boom'));
    (fencedJobUpdate as jest.Mock).mockRejectedValueOnce(
      new JobLeaseLostError('lost'),
    );
    expect(await svc.drain()).toMatchObject({ processed: 0, failed: 0 });
  });

  it('rethrows an unexpected failure while recording a job failure', async () => {
    const { svc, p } = build();
    p.email.process.mockRejectedValueOnce(new Error('boom'));
    (fencedJobUpdate as jest.Mock).mockRejectedValueOnce(new Error('db down'));
    await expect(svc.drain()).rejects.toThrow('db down');
  });

  it('dispatches each queue to its processor and refuses an unknown queue permanently', async () => {
    const { svc, p } = build();
    for (const [queue, proc] of [
      ['sms', p.sms],
      ['report', p.report],
      ['import', p.imp],
    ] as const) {
      (claimLeasedJobs as jest.Mock)
        .mockReset()
        .mockResolvedValueOnce([job({ queue })])
        .mockResolvedValue([]);
      expect(await svc.drain()).toMatchObject({ processed: 1 });
      expect(proc.process).toHaveBeenCalledWith({
        id: 'j1',
        name: KINDS[queue].name,
        data: KINDS[queue].payload,
      });
    }
    (claimLeasedJobs as jest.Mock)
      .mockReset()
      .mockResolvedValueOnce([job({ queue: 'nope' })])
      .mockResolvedValue([]);
    expect(await svc.drain()).toMatchObject({ processed: 0, failed: 1 });
    expect(reportPermanentFailure).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ id: 'j1', attempts: 1, payload: null }),
      'JOB.PAYLOAD.UNKNOWN_KIND',
    );
  });

  it('an external delivery with an uncertain outcome is reconciled by effect id, not retried', async () => {
    (isExternalDelivery as jest.Mock).mockReturnValue(true);
    (dispatchExternalDeliveryOnce as jest.Mock).mockImplementation(
      async (_p, _j, _run, onUncertain) => {
        onUncertain('dispatch');
        return 'failed';
      },
    );
    const { svc } = build();
    expect(await svc.drain()).toMatchObject({ failed: 1 });
    expect(reportPermanentFailure).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ id: 'j1' }),
      expect.stringContaining('uncertain dispatch outcome'),
    );
    (isExternalDelivery as jest.Mock).mockReturnValue(false);
  });
});
