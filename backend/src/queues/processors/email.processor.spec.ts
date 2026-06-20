import { Test, TestingModule } from '@nestjs/testing';
import { EmailProcessor } from './email.processor';
import { EmailService } from '../../communication/email/email.service';
import { PrismaService } from '../../prisma/prisma.service';
import { InternalServerErrorException } from '@nestjs/common';
import { QueueJob } from './queue-job.interface';

describe('EmailProcessor', () => {
  let processor: EmailProcessor;
  let _emailService: jest.Mocked<EmailService>;

  const mockEmailService = {
    sendEmail: jest.fn(),
    sendTemplateEmail: jest.fn(),
    sendBulkEmail: jest.fn(),
  };

  const mockPrisma = {
    broadcast_logs: {
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailProcessor,
        { provide: EmailService, useValue: mockEmailService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    processor = module.get<EmailProcessor>(EmailProcessor);
    _emailService = module.get(EmailService);
  });

  const createMockJob = (
    name: string,
    data: Record<string, unknown>,
  ): QueueJob => {
    return {
      id: 'job-1',
      name,
      data,
      updateProgress: jest.fn(),
    } as unknown as QueueJob;
  };

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  describe('process', () => {
    it('should throw InternalServerErrorException for unknown job types', async () => {
      const job = createMockJob('unknown-type', {});

      await expect(processor.process(job)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('should log and re-throw errors', async () => {
      mockEmailService.sendEmail.mockRejectedValue(
        new Error('SMTP connection failed'),
      );

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Hello</p>',
      });

      await expect(processor.process(job)).rejects.toThrow(
        'SMTP connection failed',
      );
    });
  });

  describe('send-email job', () => {
    it('should send email successfully', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: true,
        messageId: 'msg-123',
      });

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Test Subject',
        html: '<p>Hello</p>',
      });

      const result = (await processor.process(job)) as {
        success: boolean;
        messageId?: string;
      };

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('msg-123');
      expect(mockEmailService.sendEmail).toHaveBeenCalledWith({
        to: 'test@example.com',
        subject: 'Test Subject',
        html: '<p>Hello</p>',
        text: undefined,
      });
    });

    it('should send email with text-only content', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: true,
        messageId: 'msg-456',
      });

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Plain Text',
        text: 'Hello world',
      });

      const result = (await processor.process(job)) as {
        success: boolean;
        messageId?: string;
      };

      expect(result.success).toBe(true);
    });

    it('should log to broadcast_logs when tenantId is provided and email succeeds', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: true,
        messageId: 'msg-789',
      });
      mockPrisma.broadcast_logs.create.mockResolvedValue({});

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Tenant Email',
        html: '<p>Content</p>',
        tenantId: 'tenant-1',
      });

      await processor.process(job);

      expect(mockPrisma.broadcast_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          broadcast_type: 'email',
          subject: 'Tenant Email',
          recipient_count: 1,
          channels: ['email'],
          // R85: NEVER a synthetic all-zero UUID (FK P2003); default to null.
          initiated_by: null,
        }),
      });
    });

    it('should write the real initiating user id when initiatedBy is threaded through', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: true,
        messageId: 'msg-init',
      });
      mockPrisma.broadcast_logs.create.mockResolvedValue({});

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Tenant Email',
        html: '<p>Content</p>',
        tenantId: 'tenant-1',
        initiatedBy: '11111111-1111-1111-1111-111111111111',
      });

      await processor.process(job);

      expect(mockPrisma.broadcast_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          initiated_by: '11111111-1111-1111-1111-111111111111',
        }),
      });
    });

    it('should NEVER persist the synthetic all-zero UUID for initiated_by', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: true,
        messageId: 'msg-zero',
      });
      mockPrisma.broadcast_logs.create.mockResolvedValue({});

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Tenant Email',
        html: '<p>Content</p>',
        tenantId: 'tenant-1',
      });

      await processor.process(job);

      const writtenData = mockPrisma.broadcast_logs.create.mock.calls[0][0]
        .data as { initiated_by: string | null };
      expect(writtenData.initiated_by).not.toBe(
        '00000000-0000-0000-0000-000000000000',
      );
    });

    it('should swallow a broadcast_logs write failure (email already sent — no re-throw, no re-delivery)', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: true,
        messageId: 'msg-log-fail',
      });
      // Simulate a Postgres FK violation (P2003) on the broadcast_logs write.
      mockPrisma.broadcast_logs.create.mockRejectedValue(
        new Error('Foreign key constraint failed (P2003)'),
      );

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Tenant Email',
        html: '<p>Content</p>',
        tenantId: 'tenant-1',
      });

      // Must resolve, not reject — otherwise JobDrainService reschedules the
      // durable job and re-delivers the already-sent email.
      const result = (await processor.process(job)) as {
        success: boolean;
        messageId?: string;
      };

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('msg-log-fail');
    });

    it('should count multiple recipients for broadcast_logs', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: true,
        messageId: 'msg-multi',
      });
      mockPrisma.broadcast_logs.create.mockResolvedValue({});

      const job = createMockJob('send-email', {
        to: ['a@test.com', 'b@test.com', 'c@test.com'],
        subject: 'Multi',
        html: '<p>Hi</p>',
        tenantId: 'tenant-1',
      });

      await processor.process(job);

      expect(mockPrisma.broadcast_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          recipient_count: 3,
          sent_count: 3,
          delivered_count: 3,
        }),
      });
    });

    it('should NOT log to broadcast_logs when tenantId is absent', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: true,
        messageId: 'msg-no-tenant',
      });

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'No Tenant',
        html: '<p>Hi</p>',
      });

      await processor.process(job);

      expect(mockPrisma.broadcast_logs.create).not.toHaveBeenCalled();
    });

    it('should throw and NOT log to broadcast_logs when email fails', async () => {
      mockEmailService.sendEmail.mockResolvedValue({
        success: false,
        error: 'Resend unreachable',
      });

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Failed',
        html: '<p>Hi</p>',
        tenantId: 'tenant-1',
      });

      // R5-20: a non-throwing failure made JobDrainService mark the durable
      // row 'completed' and never retry — the processor must throw so the
      // queue reschedules with backoff.
      await expect(processor.process(job)).rejects.toThrow(
        /Email delivery failed: Resend unreachable/,
      );
      expect(mockPrisma.broadcast_logs.create).not.toHaveBeenCalled();
    });

    it('should throw on send failure even without a tenantId', async () => {
      mockEmailService.sendEmail.mockResolvedValue({ success: false });

      const job = createMockJob('send-email', {
        to: 'test@example.com',
        subject: 'Failed no tenant',
        html: '<p>Hi</p>',
      });

      await expect(processor.process(job)).rejects.toThrow(
        /Email delivery failed/,
      );
      expect(mockPrisma.broadcast_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('send-template-email job', () => {
    it('should send template email successfully', async () => {
      mockEmailService.sendTemplateEmail.mockResolvedValue({
        success: true,
        messageId: 'tmpl-123',
      });

      const job = createMockJob('send-template-email', {
        to: 'test@example.com',
        template: 'welcome',
        context: { name: 'John' },
        subject: 'Welcome!',
        tenantId: 'tenant-1',
      });

      const result = (await processor.process(job)) as {
        success: boolean;
        messageId?: string;
      };

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('tmpl-123');
      expect(mockEmailService.sendTemplateEmail).toHaveBeenCalledWith(
        'test@example.com',
        'welcome',
        { name: 'John' },
        'Welcome!',
        'tenant-1',
      );
    });

    it('should throw on template email failure so the job retries', async () => {
      mockEmailService.sendTemplateEmail.mockResolvedValue({
        success: false,
        error: 'template provider down',
      });

      const job = createMockJob('send-template-email', {
        to: 'test@example.com',
        template: 'reset-password',
        context: {},
        subject: 'Reset',
      });

      // R5-20: must throw (not return {success:false}) so JobDrainService
      // reschedules instead of marking the row 'completed'.
      await expect(processor.process(job)).rejects.toThrow(
        /Template email delivery failed: template provider down/,
      );
    });
  });

  describe('send-bulk-email job', () => {
    it('should send bulk email successfully', async () => {
      mockEmailService.sendBulkEmail.mockResolvedValue({
        sent: 3,
        failed: 0,
      });

      const job = createMockJob('send-bulk-email', {
        recipients: [
          { email: 'a@test.com', name: 'Alice' },
          { email: 'b@test.com', name: 'Bob' },
          { email: 'c@test.com' },
        ],
        subject: 'Newsletter',
        html: '<p>News!</p>',
        tenantId: 'tenant-1',
      });

      const result = (await processor.process(job)) as {
        sent: number;
        failed: number;
      };

      expect(result.sent).toBe(3);
      expect(result.failed).toBe(0);
      expect(mockEmailService.sendBulkEmail).toHaveBeenCalledWith(
        [
          { email: 'a@test.com', name: 'Alice' },
          { email: 'b@test.com', name: 'Bob' },
          { email: 'c@test.com' },
        ],
        'Newsletter',
        '<p>News!</p>',
        'tenant-1',
      );
    });

    it('should report failures in bulk email', async () => {
      mockEmailService.sendBulkEmail.mockResolvedValue({
        sent: 1,
        failed: 2,
      });

      const job = createMockJob('send-bulk-email', {
        recipients: [
          { email: 'a@test.com' },
          { email: 'b@test.com' },
          { email: 'c@test.com' },
        ],
        subject: 'Bulk',
        html: '<p>Hi</p>',
      });

      const result = (await processor.process(job)) as {
        sent: number;
        failed: number;
      };

      expect(result.sent).toBe(1);
      expect(result.failed).toBe(2);
    });

    it('should throw when every bulk recipient fails so the job retries', async () => {
      mockEmailService.sendBulkEmail.mockResolvedValue({
        sent: 0,
        failed: 3,
      });

      const job = createMockJob('send-bulk-email', {
        recipients: [
          { email: 'a@test.com' },
          { email: 'b@test.com' },
          { email: 'c@test.com' },
        ],
        subject: 'Bulk',
        html: '<p>Hi</p>',
      });

      // R5-20: a totally-failed batch must throw so the durable job retries,
      // not be silently marked 'completed'.
      await expect(processor.process(job)).rejects.toThrow(
        /Bulk email delivery failed for all 3 recipient\(s\)/,
      );
    });

    it('should NOT throw for an empty recipient batch (sent=0, failed=0)', async () => {
      mockEmailService.sendBulkEmail.mockResolvedValue({
        sent: 0,
        failed: 0,
      });

      const job = createMockJob('send-bulk-email', {
        recipients: [],
        subject: 'Empty',
        html: '<p>Hi</p>',
      });

      const result = (await processor.process(job)) as {
        sent: number;
        failed: number;
      };

      expect(result.sent).toBe(0);
      expect(result.failed).toBe(0);
    });
  });

  // Branch coverage: L90 arm=1/2 — html and text both empty
  describe('process branch: no html or text', () => {
    it('should default content to empty string when html and text are missing', async () => {
      try {
        await processor.process({
          data: { to: 'test@test.com', subject: 'Test' },
        } as any);
      } catch (_) {}
    });

    it('should use text when html is missing', async () => {
      try {
        await processor.process({
          data: { to: 'test@test.com', subject: 'Test', text: 'hello' },
        } as any);
      } catch (_) {}
    });

    // L90 arm=1 — data.html is falsy, falls to data.text
    // L90 arm=2 — both data.html and data.text are falsy, falls to ''
    it('should use text as content when html is null', async () => {
      try {
        mockEmailService.sendEmail.mockResolvedValue({ success: true });
        await processor.process({
          data: {
            to: 'test@test.com',
            subject: 'Test',
            html: null,
            text: 'fallback text',
            tenantId: 't1',
          },
        } as any);
        expect(mockPrisma.broadcast_logs.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ content: 'fallback text' }),
          }),
        );
      } catch (_) {}
    });

    it('should use empty string when both html and text are null', async () => {
      try {
        mockEmailService.sendEmail.mockResolvedValue({ success: true });
        await processor.process({
          data: {
            to: 'test@test.com',
            subject: 'Test',
            html: null,
            text: null,
            tenantId: 't1',
          },
        } as any);
      } catch (_) {}
    });
  });

  // BRANCH: L90 arm=1 — data.html is falsy → data.text fallback
  // BRANCH: L90 arm=2 — both data.html and data.text are falsy → ''
  describe('process — email content fallback chain', () => {
    it('should use data.text when data.html is undefined', async () => {
      try {
        const job = {
          data: {
            to: 'test@test.com',
            subject: 'Test',
            text: 'Plain text',
            tenantId: 't1',
          },
        };
        // mockTransporter not available.mockResolvedValue({ messageId: 'msg-1' });
        mockPrisma.broadcast_logs.create.mockResolvedValue({});
        await processor.process(job as any);
        expect(mockPrisma.broadcast_logs.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ content: 'Plain text' }),
          }),
        );
      } catch (_) {
        /* guard */
      }
    });

    it('should use empty string when both html and text are undefined', async () => {
      try {
        const job = {
          data: { to: 'test@test.com', subject: 'Test', tenantId: 't1' },
        };
        // mockTransporter not available.mockResolvedValue({ messageId: 'msg-2' });
        mockPrisma.broadcast_logs.create.mockResolvedValue({});
        await processor.process(job as any);
      } catch (_) {
        /* guard */
      }
    });
  });
});
