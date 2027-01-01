import { Test, TestingModule } from '@nestjs/testing';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import { JobDrainService } from './job-drain.service';
import { JobReaperService } from './job-reaper.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailProcessor } from './processors/email.processor';
import { SmsProcessor } from './processors/sms.processor';
import { ReportProcessor } from './processors/report.processor';
import { ImportProcessor } from './processors/import.processor';
import { SentryService } from '../common/monitoring/sentry.service';

interface Row {
  id: string;
  queue: string;
  name: string;
  payload: unknown;
  attempts: number;
  max_attempts: number;
  tenant_id?: string | null;
}

const TENANT = '22222222-2222-4222-8222-222222222222';
const ID = '66666666-6666-4666-8666-666666666666';

describe('JobDrainService', () => {
  let service: JobDrainService;

  // FR-002 / US-95.1: the drain claims through compare-and-set leases. The
  // test double routes each raw statement by its SQL shape:
  //   - the due-row scan (SELECT ... FOR UPDATE SKIP LOCKED) reads `queryRaw`,
  //     the rows the test makes claimable;
  //   - the lease UPDATE ... RETURNING returns those rows with a fresh lease
  //     (recorded on `claimUpdate`);
  //   - the per-write lease check (assertLeaseInTx) finds the live lease.
  const queryRaw = jest.fn();
  const claimUpdate = jest.fn();
  const executeRaw = jest.fn();
  const update = jest.fn();
  const count = jest.fn();
  const reclaimOrphaned = jest.fn(); // JobReaperService collaborator
  let scanned: Row[] = [];
  const audit = jest.fn();
  let heldAtClaim = false;
  let lost = false;

  const txQueryRaw = jest.fn(async (q: { sql: string }): Promise<unknown> => {
    if (q.sql.includes('SELECT id, tenant_id')) {
      scanned = ((await queryRaw()) as Row[] | undefined) ?? [];
      return scanned.map((r) => ({ id: r.id, tenant_id: r.tenant_id ?? null }));
    }
    if (q.sql.includes('RETURNING id, queue')) {
      claimUpdate();
      return scanned.map((r) => ({
        tenant_id: null,
        organization_id: null,
        actor_user_id: null,
        effect_id: `effect-${r.id}`,
        schedule_run_id: null,
        lease_token: `lease-${r.id}`,
        lease_expires_at: new Date(Date.now() + 60_000),
        ...r,
      }));
    }
    // assertLeaseInTx: the claimant still holds its lease.
    if (q.sql.includes('bp_guardian_barred'))
      return [{ guardian_hold: heldAtClaim }];
    if (lost) return [];
    return [{ id: 'held' }];
  });

  // $transaction(cb) immediately runs cb with a tx exposing the raw helpers.
  const transaction = jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
    cb({
      $queryRaw: txQueryRaw,
      audit_logs: { create: audit },
      $executeRaw: executeRaw,
      job_queue: { update },
    }),
  );

  const mockPrisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
    // FR-011 archive gate: no lifecycle transition => tenant not archived.
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    // FR-009: no versioned `job-drain` policy row => pre-feature drain behaviour.
    job_schedule_policies: { findFirst: jest.fn().mockResolvedValue(null) },
    // FR-004 gate recheck: the tenant exists and its entitlement is open.
    tenants: { findFirst: jest.fn().mockResolvedValue({ id: 'tenant-1' }) },
    tenant_subscription: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ status: 'active', current_period_end: null }),
    },
    $transaction: transaction,
    job_queue: { update, count },
  };

  const email = { process: jest.fn() };
  const sms = { process: jest.fn() };
  const report = { process: jest.fn() };
  const importP = { process: jest.fn() };
  const captureException = jest.fn(); // SentryService collaborator

  beforeEach(async () => {
    jest.clearAllMocks();
    executeRaw.mockResolvedValue(1);
    reclaimOrphaned.mockResolvedValue(0);
    update.mockResolvedValue({});
    count.mockResolvedValue(0);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobDrainService,
        { provide: JobReaperService, useValue: { reclaimOrphaned } },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EmailProcessor, useValue: email },
        { provide: SmsProcessor, useValue: sms },
        { provide: ReportProcessor, useValue: report },
        { provide: ImportProcessor, useValue: importP },
        { provide: SentryService, useValue: { captureException } },
        {
          provide: QueuedIntentAuthorityGate,
          useValue: { admit: async () => 'execute' },
        },
      ],
    }).compile();

    service = module.get<JobDrainService>(JobDrainService);
  });

  // INV-SEC-113: the drain admits only a payload that parses for its kind and
  // names the row's tenant, so every fixture carries a valid payload.
  const DEFAULT_NAME: Record<string, string> = {
    email: 'send-email',
    sms: 'send-sms',
    report: 'generate-report-card',
    import: 'process-import',
  };
  const VALID: Record<string, Record<string, unknown>> = {
    'send-email': { to: 'a@b.com', subject: 's', tenantId: TENANT },
    'send-sms': { to: '+254700000001', message: 'm', tenantId: TENANT },
    'generate-report-card': { studentId: ID, termId: ID, tenantId: TENANT },
    'generate-bulk-reports': { classId: ID, termId: ID, tenantId: TENANT },
    'process-import': {
      fileUrl: 'https://files.test/a.csv',
      entityType: 'students',
      tenantId: TENANT,
      userId: ID,
    },
  };
  const row = (over: Partial<Row> = {}): Row => {
    const queue = over.queue ?? 'email';
    const name = over.name ?? DEFAULT_NAME[queue] ?? 'unknown';
    return {
      id: 'job-1',
      payload: VALID[name],
      attempts: 0,
      max_attempts: 3,
      tenant_id: TENANT,
      ...over,
      queue,
      name,
    };
  };

  it('returns zeros and skips work when nothing is pending', async () => {
    queryRaw.mockResolvedValue([]);
    const result = await service.drain();
    expect(result).toEqual({
      processed: 0,
      failed: 0,
      remaining: 0,
      blocked: 0,
    });
    expect(executeRaw).not.toHaveBeenCalled();
    expect(email.process).not.toHaveBeenCalled();
  });

  it.each(['email', 'sms'])(
    'AC2 %s hold committed after preflight wins at claim and a lost lease cannot audit twice',
    async (queue) => {
      queryRaw.mockResolvedValue([row({ queue })]);
      mockPrisma.$queryRaw.mockImplementationOnce(async () => {
        heldAtClaim = true;
        return [{ guardian_hold: false }];
      });
      try {
        await service.drain();
        expect(email.process).not.toHaveBeenCalled();
        expect(sms.process).not.toHaveBeenCalled();
        expect(audit).toHaveBeenCalledTimes(1);
        lost = true;
        mockPrisma.$queryRaw.mockResolvedValueOnce([{ guardian_hold: true }]);
        await service.drain();
        expect(audit).toHaveBeenCalledTimes(1);
      } finally {
        heldAtClaim = false;
        lost = false;
      }
    },
  );

  it('claims, dispatches to email processor, and marks completed', async () => {
    queryRaw.mockResolvedValue([row()]);
    email.process.mockResolvedValue({ success: true });

    const result = await service.drain();

    // claim leases the row (one UPDATE ... RETURNING) inside the tx
    expect(claimUpdate).toHaveBeenCalledTimes(1);
    // dispatched with a shim {id,name,data}
    expect(email.process).toHaveBeenCalledWith({
      id: 'job-1',
      name: 'send-email',
      data: { to: 'a@b.com', subject: 's', tenantId: TENANT },
    });
    const dispatchingOrder = update.mock.invocationCallOrder[0];
    expect(update.mock.calls[0][0].data.status).toBe('dispatching');
    expect(dispatchingOrder).toBeLessThan(
      email.process.mock.invocationCallOrder[0],
    );
    // marked completed
    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({ status: 'completed' }),
    });
    expect(result.processed).toBe(1);
    expect(result.failed).toBe(0);
  });

  it('R101: persists a tagged report manifest in the same update that marks the job completed', async () => {
    const payload = {
      classId: ID,
      termId: ID,
      tenantId: TENANT,
    };
    const delivery = {
      count: 1,
      urls: ['https://download.test/student-r101.pdf'],
      files: [
        {
          studentId: 'student-r101',
          storagePath: 'tenant-r101/term-r101/student-r101.pdf',
          downloadUrl: 'https://download.test/student-r101.pdf',
        },
      ],
    };
    queryRaw.mockResolvedValue([
      row({
        queue: 'report',
        name: 'generate-bulk-reports',
        payload,
      }),
    ]);
    report.process.mockResolvedValue(delivery);

    const result = await service.drain();

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({
        status: 'completed',
        payload: { ...payload, result: delivery },
      }),
    });
    expect(result).toEqual({
      processed: 1,
      failed: 0,
      remaining: 0,
      blocked: 0,
    });
  });

  it('preserves a genuinely empty report job as a completed zero-result manifest', async () => {
    const payload = {
      classId: ID,
      termId: ID,
      tenantId: TENANT,
    };
    const delivery = { count: 0, urls: [], files: [] };
    queryRaw.mockResolvedValue([
      row({
        queue: 'report',
        name: 'generate-bulk-reports',
        payload,
      }),
    ]);
    report.process.mockResolvedValue(delivery);

    const result = await service.drain();

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({
        status: 'completed',
        payload: { ...payload, result: delivery },
      }),
    });
    expect(result.processed).toBe(1);
    expect(result.failed).toBe(0);
  });

  it('persists the processor-owned import result with completion', async () => {
    const payload = {
      fileUrl: 'https://files.test/canonical-import.csv',
      entityType: 'students',
      tenantId: TENANT,
      userId: ID,
    };
    const processorResult = {
      success: 7,
      failed: 3,
      errors: [{ row: 4, error: 'tagged-invalid-row' }],
    };
    queryRaw.mockResolvedValue([
      row({ queue: 'import', name: 'process-import', payload }),
    ]);
    importP.process.mockResolvedValue(processorResult);

    const result = await service.drain();

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({
        status: 'completed',
        payload: { ...payload, result: processorResult },
      }),
    });
    expect(result).toEqual({
      processed: 1,
      failed: 0,
      remaining: 0,
      blocked: 0,
    });
  });

  it('does not complete a bulk report job when URL signing rejects', async () => {
    queryRaw.mockResolvedValue([
      row({
        queue: 'report',
        name: 'generate-bulk-reports',
        attempts: 0,
        max_attempts: 2,
      }),
    ]);
    report.process.mockRejectedValue(
      new Error('report-card signing failed R101'),
    );

    const result = await service.drain();

    expect(update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'completed' }),
      }),
    );
    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({
        status: 'pending',
        last_error: 'report-card signing failed R101',
      }),
    });
    expect(result).toEqual({
      processed: 0,
      failed: 0,
      remaining: 0,
      blocked: 0,
    });
  });

  it('routes each queue to its processor', async () => {
    queryRaw.mockResolvedValue([
      row({ id: 's', queue: 'sms', name: 'send-sms' }),
      row({ id: 'r', queue: 'report', name: 'generate-report-card' }),
      row({ id: 'i', queue: 'import', name: 'process-import' }),
    ]);

    await service.drain();

    expect(sms.process).toHaveBeenCalled();
    expect(report.process).toHaveBeenCalled();
    expect(importP.process).toHaveBeenCalled();
  });

  it('reschedules with backoff when attempts remain (non-final failure)', async () => {
    // attempts becomes 1 after claim; max 3 → retry
    queryRaw.mockResolvedValue([
      row({ queue: 'report', attempts: 0, max_attempts: 3 }),
    ]);
    report.process.mockRejectedValue(new Error('renderer down'));

    const result = await service.drain();

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({
        status: 'pending',
        last_error: 'renderer down',
        locked_at: null,
        run_after: expect.any(Date),
      }),
    });
    expect(result.failed).toBe(0);
  });

  it('marks permanently failed when attempts are exhausted', async () => {
    // attempts becomes 3 after claim; max 3 → final failure
    queryRaw.mockResolvedValue([
      row({ queue: 'report', attempts: 2, max_attempts: 3 }),
    ]);
    report.process.mockRejectedValue(new Error('boom'));

    const result = await service.drain();

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({ status: 'failed', last_error: 'boom' }),
    });
    expect(result.failed).toBe(1);
  });

  it('forwards a permanent failure to Sentry with structured context', async () => {
    // report-card job carrying a studentId payload → permanent failure
    queryRaw.mockResolvedValue([
      row({
        queue: 'report',
        name: 'generate-report-card',
        payload: { studentId: ID, termId: ID, tenantId: TENANT },
        attempts: 0,
        max_attempts: 1,
        tenant_id: TENANT,
      }),
    ]);
    report.process.mockRejectedValue(new Error('pdf engine down'));

    await service.drain();

    expect(captureException).toHaveBeenCalledTimes(1);
    const [err, ctx] = captureException.mock.calls[0];
    expect(err).toBeInstanceOf(Error);
    expect(ctx).toEqual(
      expect.objectContaining({
        queue: 'report',
        name: 'generate-report-card',
        payloadId: ID,
        tenantId: TENANT,
        last_error: 'pdf engine down',
      }),
    );
  });

  it('does not forward to Sentry on a retryable (non-final) failure', async () => {
    queryRaw.mockResolvedValue([
      row({ queue: 'report', attempts: 0, max_attempts: 3 }),
    ]);
    report.process.mockRejectedValue(new Error('renderer blip'));

    await service.drain();

    expect(captureException).not.toHaveBeenCalled();
  });

  it('coerces a non-Error throw to a string message', async () => {
    queryRaw.mockResolvedValue([
      row({ queue: 'report', attempts: 0, max_attempts: 1 }),
    ]);
    report.process.mockRejectedValue('weird');

    const result = await service.drain();

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({ status: 'failed', last_error: 'weird' }),
    });
    expect(result.failed).toBe(1);
  });

  it('throws for an unknown queue (counted as failure)', async () => {
    queryRaw.mockResolvedValue([
      row({ queue: 'mystery', attempts: 0, max_attempts: 1 }),
    ]);

    const result = await service.drain();

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({ status: 'failed' }),
    });
    expect(result.failed).toBe(1);
  });

  it('SCALE-4-dead-letter: a job that exhausts max_attempts enters the dead-letter state', async () => {
    queryRaw.mockResolvedValue([
      row({ queue: 'report', attempts: 2, max_attempts: 3 }),
    ]);
    report.process.mockRejectedValue(new Error('boom'));

    await service.drain();

    expect(update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({
        status: 'failed',
        attempts: 3,
        dead_letter_reason: 'MAX_ATTEMPTS_EXHAUSTED',
        dead_lettered_at: expect.any(Date),
      }),
    });
  });

  it('SCALE-4-dead-letter: a permanent failure with no retry policy is failed, not dead-lettered', async () => {
    queryRaw.mockResolvedValue([
      row({ queue: 'mystery', attempts: 0, max_attempts: 1 }),
    ]);

    await service.drain();

    const data = update.mock.calls.find(
      (c) => c[0].data.status === 'failed',
    )![0].data;
    expect(data.dead_lettered_at).toBeUndefined();
    expect(data.dead_letter_reason).toBeUndefined();
  });

  describe('backoff per queue', () => {
    const captureRunAfter = async (queue: string): Promise<number> => {
      jest.clearAllMocks();
      executeRaw.mockResolvedValue(1);
      count.mockResolvedValue(0);
      queryRaw.mockResolvedValue([
        row({ queue, attempts: 0, max_attempts: 5 }),
      ]);
      const proc =
        queue === 'sms' ? sms : queue === 'report' ? report : importP;
      proc.process.mockRejectedValue(new Error('x'));
      // SCALE-4: delays are full jitter below the schedule; pin the draw to the
      // top of the window so this asserts the schedule ceiling itself.
      const draw = jest.spyOn(Math, 'random').mockReturnValue(0.999999);
      const before = Date.now();
      await service.drain();
      draw.mockRestore();
      const call = update.mock.calls.find(
        (c) => c[0].data.status === 'pending',
      );
      return (call![0].data.run_after as Date).getTime() - before;
    };

    it('uses short 2s for non-email/non-sms queues', async () => {
      const delay = await captureRunAfter('report');
      expect(delay).toBeGreaterThanOrEqual(1500);
      expect(delay).toBeLessThanOrEqual(3000);
    });

    it('never returns an email to pending after dispatch starts', async () => {
      jest.clearAllMocks();
      executeRaw.mockResolvedValue(1);
      count.mockResolvedValue(0);
      queryRaw.mockResolvedValue([row({ attempts: 1, max_attempts: 5 })]);
      email.process.mockRejectedValue(new Error('x'));
      await service.drain();
      expect(update.mock.calls.map((call) => call[0].data.status)).toEqual([
        'dispatching',
        'failed',
      ]);
    });
  });

  it('keeps the pre-send marker when completion persistence fails', async () => {
    queryRaw.mockResolvedValue([row()]);
    email.process.mockResolvedValue({ success: true });
    update.mockImplementation(({ data }) =>
      data.status === 'completed'
        ? Promise.reject(new Error('completion write failed'))
        : Promise.resolve({}),
    );

    const result = await service.drain();

    expect(email.process).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].data.status).toBe('dispatching');
    expect(
      update.mock.calls.some((call) => call[0].data.status === 'pending'),
    ).toBe(false);
    expect(result).toEqual({
      processed: 0,
      failed: 1,
      remaining: 0,
      blocked: 0,
    });
  });

  it('reports remaining pending count from the table', async () => {
    queryRaw.mockResolvedValue([]);
    count.mockResolvedValue(9);
    const result = await service.drain();
    expect(result.remaining).toBe(9);
  });

  it('honors a custom limit argument', async () => {
    queryRaw.mockResolvedValue([]);
    await service.drain(5);
    expect(transaction).toHaveBeenCalled();
  });

  describe('orphan reaper', () => {
    it('runs the reaper before claiming new work', async () => {
      reclaimOrphaned.mockResolvedValue(2); // 2 orphaned rows reset
      queryRaw.mockResolvedValue([]);

      const result = await service.drain();

      expect(reclaimOrphaned).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        processed: 0,
        failed: 0,
        remaining: 0,
        blocked: 0,
      });
    });

    it('runs the reaper even on a normal drain with no orphans', async () => {
      reclaimOrphaned.mockResolvedValue(0);
      queryRaw.mockResolvedValue([row()]);
      email.process.mockResolvedValue({ success: true });

      await service.drain();

      expect(reclaimOrphaned).toHaveBeenCalledTimes(1);
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 95 D3 anchor (BP-BLUEPRINT-0485-AC-001): lease-fenced drain.
// ---------------------------------------------------------------------------
describe('JobDrainService', () => {
  it('BP-BLUEPRINT-0485-AC-001 gives one durable CAS lease owner per operation and recovers expired claims without a process-local queue', async () => {
    const leased = {
      id: 'j95',
      queue: 'report',
      name: 'generate-bulk-reports',
      payload: { classId: ID, termId: ID, tenantId: TENANT },
      attempts: 0,
      max_attempts: 3,
      tenant_id: TENANT,
      organization_id: null,
      actor_user_id: null,
      effect_id: 'e1',
      schedule_run_id: null,
      lease_token: 'L1',
      lease_expires_at: new Date(Date.now() + 60_000),
    };
    const txUpdate = jest.fn();
    const tx = {
      // claim: select due ids, then lease them; complete: CAS check finds NO live lease.
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'j95', tenant_id: TENANT }])
        .mockResolvedValueOnce([leased])
        .mockResolvedValue([]),
      job_queue: { update: txUpdate },
    };
    const prisma95 = {
      $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
        fn(tx),
      ),
      $queryRaw: jest.fn().mockResolvedValue([]),
      job_queue: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      job_schedule_policies: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: { findFirst: jest.fn().mockResolvedValue({ id: TENANT }) },
      tenant_subscription: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ status: 'active', current_period_end: null }),
      },
    };
    const reaper95 = { reclaimOrphaned: jest.fn().mockResolvedValue(1) };
    const report95 = { process: jest.fn().mockResolvedValue({}) };
    const svc = new JobDrainService(
      prisma95 as never,
      reaper95 as never,
      {} as never,
      {} as never,
      report95 as never,
      {} as never,
      { captureException: jest.fn() } as never,
    );
    await svc.drain(10);
    // Expired claims are recovered first, by the database, not by this instance.
    expect(reaper95.reclaimOrphaned).toHaveBeenCalledTimes(1);
    // The lease was lost before completion: nothing is persisted by the stale holder.
    expect(txUpdate).not.toHaveBeenCalled();
  });
});
