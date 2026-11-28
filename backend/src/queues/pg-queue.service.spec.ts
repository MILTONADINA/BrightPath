import { Test, TestingModule } from '@nestjs/testing';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import { PgQueueService } from './pg-queue.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PgQueueService', () => {
  let service: PgQueueService;

  const TENANT = '22222222-2222-2222-2222-222222222222';
  const create = jest.fn();
  const groupBy = jest.fn();

  const mockPrisma = { job_queue: { create, groupBy } };

  beforeEach(async () => {
    jest.clearAllMocks();
    create.mockResolvedValue({ id: 'pg-1' });
    groupBy.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PgQueueService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: QueuedIntentAuthorityGate,
          useValue: { stampPayload: async (p: unknown) => p },
        },
      ],
    }).compile();

    service = module.get<PgQueueService>(PgQueueService);
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('sendEmail enqueues a template-email job carrying template+context (attempts 3)', async () => {
    // R41-05: the payload is { to, subject, template, context, tenantId } so it
    // MUST route to the 'send-template-email' handler (which renders the
    // template). The legacy 'send-email' name dropped template/context and sent
    // a blank email.
    const r = await service.sendEmail({
      to: ['a@b.com', 'c@d.com'],
      subject: 'S',
      template: 'notification',
      context: { title: 'Hi', message: 'Body' },
      tenantId: TENANT,
    });
    expect(r).toEqual({ id: 'pg-1' });
    const enqueued = create.mock.calls[0][0].data;
    expect(enqueued).toMatchObject({
      queue: 'email',
      name: 'send-template-email',
      max_attempts: 3,
      tenant_id: TENANT,
    });
    // The template + context survive the enqueue so the handler can render.
    expect(enqueued.payload).toMatchObject({
      template: 'notification',
      context: { title: 'Hi', message: 'Body' },
      subject: 'S',
      to: ['a@b.com', 'c@d.com'],
    });
  });

  it('generateReportCard enqueues to report with attempts 2', async () => {
    await service.generateReportCard({
      studentId: 's',
      termId: 't',
      tenantId: TENANT,
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      queue: 'report',
      name: 'generate-report-card',
      max_attempts: 2,
    });
  });

  it('generateBulkReportCards enqueues to report with attempts 2', async () => {
    await service.generateBulkReportCards({
      classId: 'c',
      termId: 't',
      tenantId: TENANT,
      userId: 'u',
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      queue: 'report',
      name: 'generate-bulk-reports',
      max_attempts: 2,
    });
  });

  it('sendSMS (single) enqueues to sms with attempts 3', async () => {
    await service.sendSMS({ to: '+254700', message: 'hi', tenantId: TENANT });
    expect(create.mock.calls[0][0].data).toMatchObject({
      queue: 'sms',
      name: 'send-sms',
      max_attempts: 3,
    });
  });

  it('sendBulkSMS enqueues to sms with attempts 2', async () => {
    await service.sendBulkSMS({
      recipients: [{ phone: '+254', message: 'hi' }],
      tenantId: TENANT,
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      queue: 'sms',
      name: 'send-bulk-sms',
      max_attempts: 2,
    });
  });

  it('processImport enqueues to import with attempts 1', async () => {
    await service.processImport({
      fileUrl: 'http://x.csv',
      entityType: 'staff',
      tenantId: TENANT,
      userId: 'u',
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      queue: 'import',
      name: 'process-import',
      max_attempts: 1,
    });
  });

  describe('getQueueStatus', () => {
    it('maps all four status buckets', async () => {
      groupBy.mockResolvedValue([
        { status: 'pending', _count: { _all: 4 } },
        { status: 'processing', _count: { _all: 2 } },
        { status: 'completed', _count: { _all: 7 } },
        { status: 'failed', _count: { _all: 1 } },
      ]);
      await expect(service.getQueueStatus('REPORT')).resolves.toEqual({
        waiting: 4,
        active: 2,
        completed: 7,
        failed: 1,
      });
    });

    it('returns zeros when no rows', async () => {
      groupBy.mockResolvedValue([]);
      await expect(service.getQueueStatus('IMPORT')).resolves.toEqual({
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
      });
    });
  });

  describe('getAllQueueStatuses', () => {
    it('returns every catalogued queue with zero counts when empty', async () => {
      groupBy.mockResolvedValue([]);
      const all = await service.getAllQueueStatuses();
      expect(all.map((s) => s.queue).sort()).toEqual([
        'EMAIL',
        'IMPORT',
        'PROVIDER_SESSION_REVOKE',
        'REPORT',
        'SMS',
      ]);
    });

    it('issues exactly ONE grouped query for all queues (no N+1)', async () => {
      groupBy.mockResolvedValue([]);
      await service.getAllQueueStatuses();
      // One grouped call, not one per queue.
      expect(groupBy).toHaveBeenCalledTimes(1);
      expect(groupBy).toHaveBeenCalledWith({
        by: ['queue', 'status'],
        _count: { _all: true },
      });
    });

    it('projects per-queue counts from the single grouped result', async () => {
      // Rows for two distinct queues + statuses; the rest default to 0.
      groupBy.mockResolvedValue([
        { queue: 'report', status: 'pending', _count: { _all: 4 } },
        { queue: 'report', status: 'failed', _count: { _all: 1 } },
        { queue: 'sms', status: 'processing', _count: { _all: 2 } },
        { queue: 'sms', status: 'completed', _count: { _all: 9 } },
      ]);
      const all = await service.getAllQueueStatuses();
      const by = Object.fromEntries(all.map((s) => [s.queue, s]));

      expect(by.REPORT).toEqual({
        queue: 'REPORT',
        waiting: 4, // pending -> waiting
        active: 0,
        completed: 0,
        failed: 1,
      });
      expect(by.SMS).toEqual({
        queue: 'SMS',
        waiting: 0,
        active: 2, // processing -> active
        completed: 9,
        failed: 0,
      });
      // A queue with no matching rows is all zeros.
      expect(by.EMAIL).toEqual({
        queue: 'EMAIL',
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
      });
    });
  });
});
