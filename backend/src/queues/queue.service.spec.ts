import { Test, TestingModule } from '@nestjs/testing';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import { QueueService } from './queue.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * QueueService is now a thin subclass of the Postgres-backed PgQueueService.
 * These tests exercise it through the public DI token consumers actually use.
 */
describe('QueueService (Postgres-backed)', () => {
  let service: QueueService;

  const TENANT = '11111111-1111-1111-1111-111111111111';

  const create = jest.fn();
  const groupBy = jest.fn();

  const mockPrisma = {
    job_queue: { create, groupBy },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    create.mockResolvedValue({ id: 'job-123' });
    groupBy.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueueService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: QueuedIntentAuthorityGate,
          useValue: { stampPayload: async (p: unknown) => p },
        },
      ],
    }).compile();

    service = module.get<QueueService>(QueueService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendEmail', () => {
    it('inserts a pending send-template-email job with max_attempts 3 and returns its id', async () => {
      const result = await service.sendEmail({
        to: 'test@e.com',
        subject: 'Hi',
        template: 'welcome',
        context: { name: 'Ada' },
        tenantId: TENANT,
      });

      // R41-05: routes to the template handler (renders template) carrying
      // template+context, not the raw-html 'send-email' handler.
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            queue: 'email',
            name: 'send-template-email',
            max_attempts: 3,
            tenant_id: TENANT,
            payload: expect.objectContaining({
              template: 'welcome',
              context: { name: 'Ada' },
              subject: 'Hi',
            }),
          }),
          select: { id: true },
        }),
      );
      expect(result).toEqual({ id: 'job-123' });
    });
  });

  describe('generateReportCard', () => {
    it('inserts a report job with max_attempts 2', async () => {
      await service.generateReportCard({
        studentId: 's1',
        termId: 't1',
        tenantId: TENANT,
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            queue: 'report',
            name: 'generate-report-card',
            max_attempts: 2,
          }),
        }),
      );
    });
  });

  describe('generateBulkReportCards', () => {
    it('inserts a bulk report job with max_attempts 2', async () => {
      await service.generateBulkReportCards({
        classId: 'c1',
        termId: 't1',
        tenantId: TENANT,
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            queue: 'report',
            name: 'generate-bulk-reports',
            max_attempts: 2,
          }),
        }),
      );
    });

    it('accepts optional userId', async () => {
      const result = await service.generateBulkReportCards({
        classId: 'c1',
        termId: 't1',
        tenantId: TENANT,
        userId: 'u1',
      });
      expect(result).toEqual({ id: 'job-123' });
    });
  });

  describe('sendSMS', () => {
    it('inserts an sms job with max_attempts 3 (single recipient)', async () => {
      await service.sendSMS({
        to: '+254700000000',
        message: 'Hello',
        tenantId: TENANT,
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            queue: 'sms',
            name: 'send-sms',
            max_attempts: 3,
          }),
        }),
      );
    });

    it('handles an array of recipients (count branch)', async () => {
      await service.sendSMS({
        to: ['+254700000000', '+254711111111'],
        message: 'Hello',
        tenantId: TENANT,
      });
      expect(create).toHaveBeenCalled();
    });
  });

  describe('sendBulkSMS', () => {
    it('inserts a bulk sms job with max_attempts 2', async () => {
      await service.sendBulkSMS({
        recipients: [{ phone: '+254', message: 'Hi' }],
        tenantId: TENANT,
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            queue: 'sms',
            name: 'send-bulk-sms',
            max_attempts: 2,
          }),
        }),
      );
    });
  });

  describe('processImport', () => {
    it('inserts an import job with max_attempts 1 (no retry)', async () => {
      await service.processImport({
        fileUrl: 'http://f.csv',
        entityType: 'students',
        tenantId: TENANT,
        userId: 'u1',
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            queue: 'import',
            name: 'process-import',
            max_attempts: 1,
          }),
        }),
      );
    });
  });

  describe('tenant_id coercion', () => {
    it('stores null when tenantId is empty', async () => {
      await service.sendEmail({
        to: 'a@b.com',
        subject: 'S',
        template: 't',
        context: {},
        tenantId: '',
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: null }),
        }),
      );
    });

    it('stores null when tenantId is not a uuid', async () => {
      await service.sendEmail({
        to: 'a@b.com',
        subject: 'S',
        template: 't',
        context: {},
        tenantId: 'not-a-uuid',
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: null }),
        }),
      );
    });
  });

  describe('getQueueStatus', () => {
    it('maps grouped status counts to the queue snapshot', async () => {
      groupBy.mockResolvedValue([
        { status: 'pending', _count: { _all: 2 } },
        { status: 'processing', _count: { _all: 1 } },
        { status: 'completed', _count: { _all: 5 } },
        { status: 'failed', _count: { _all: 3 } },
      ]);

      const status = await service.getQueueStatus('EMAIL');
      expect(groupBy).toHaveBeenCalledWith(
        expect.objectContaining({ where: { queue: 'email' } }),
      );
      expect(status).toEqual({
        waiting: 2,
        active: 1,
        completed: 5,
        failed: 3,
      });
    });

    it('defaults missing statuses to zero', async () => {
      groupBy.mockResolvedValue([]);
      const status = await service.getQueueStatus('SMS');
      expect(status).toEqual({
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
      });
    });
  });

  describe('getAllQueueStatuses', () => {
    it('returns a snapshot for every catalogued queue', async () => {
      groupBy.mockResolvedValue([]);
      const statuses = await service.getAllQueueStatuses();
      expect(statuses).toHaveLength(5);
      expect(statuses.map((s) => s.queue)).toEqual(
        expect.arrayContaining([
          'EMAIL',
          'REPORT',
          'SMS',
          'IMPORT',
          'PROVIDER_SESSION_REVOKE',
        ]),
      );
    });
  });
});
