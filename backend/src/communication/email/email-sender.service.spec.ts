import { Test, TestingModule } from '@nestjs/testing';
import { EmailSenderService } from './email-sender.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('EmailSenderService', () => {
  let prisma: { broadcast_logs: { create: jest.Mock } };
  const ORIGINAL_KEY = process.env.RESEND_API_KEY;
  const ORIGINAL_FROM = process.env.MAIL_FROM;
  const ORIGINAL_FROM2 = process.env.EMAIL_FROM;

  const build = async (): Promise<EmailSenderService> => {
    prisma = { broadcast_logs: { create: jest.fn().mockResolvedValue({}) } };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailSenderService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    return module.get(EmailSenderService);
  };

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = ORIGINAL_KEY;
    if (ORIGINAL_FROM === undefined) delete process.env.MAIL_FROM;
    else process.env.MAIL_FROM = ORIGINAL_FROM;
    if (ORIGINAL_FROM2 === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = ORIGINAL_FROM2;
    jest.clearAllMocks();
  });

  describe('initialization', () => {
    it('initializes with simulated mode when RESEND_API_KEY is unset', async () => {
      delete process.env.RESEND_API_KEY;
      const svc = await build();
      expect(svc.resend).toBeNull();
    });

    it('uses MAIL_FROM env when present', async () => {
      delete process.env.RESEND_API_KEY;
      process.env.MAIL_FROM = 'School <admin@school.test>';
      const svc = await build();
      expect(svc.defaultFrom).toBe('School <admin@school.test>');
    });

    it('falls back to EMAIL_FROM when MAIL_FROM is unset', async () => {
      delete process.env.RESEND_API_KEY;
      delete process.env.MAIL_FROM;
      process.env.EMAIL_FROM = 'EmailFrom <admin@school.test>';
      const svc = await build();
      expect(svc.defaultFrom).toBe('EmailFrom <admin@school.test>');
    });

    it('falls back to a hardcoded default when neither env var is set', async () => {
      delete process.env.RESEND_API_KEY;
      delete process.env.MAIL_FROM;
      delete process.env.EMAIL_FROM;
      const svc = await build();
      expect(svc.defaultFrom).toMatch(/BrightPath/);
    });

    it('initializes Resend when RESEND_API_KEY is set', async () => {
      process.env.RESEND_API_KEY = 're_test_key';
      const svc = await build();
      expect(svc.resend).not.toBeNull();
    });
  });

  describe('sendEmail (simulated mode)', () => {
    let svc: EmailSenderService;

    beforeEach(async () => {
      delete process.env.RESEND_API_KEY;
      svc = await build();
    });

    it('returns a mock messageId when resend is unset (dev)', async () => {
      const result = await svc.sendEmail({
        to: 'parent@example.com',
        subject: 'Hi',
        html: '<p>Hi</p>',
      });
      expect(result.success).toBe(true);
      expect(result.messageId).toMatch(/^mock-/);
    });

    it('fails closed (no fabricated delivery) when key absent in production', async () => {
      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const result = await svc.sendEmail({
          to: 'parent@example.com',
          subject: 'Hi',
          html: '<p>Hi</p>',
        });
        expect(result.success).toBe(false);
        expect(result.error).toBe('EMAIL_NOT_CONFIGURED');
      } finally {
        process.env.NODE_ENV = prevEnv;
      }
    });

    it('handles array recipients in simulated mode', async () => {
      const result = await svc.sendEmail({
        to: ['a@example.com', 'b@example.com'],
        subject: 'Update',
        html: '<p>x</p>',
      });
      expect(result.success).toBe(true);
    });

    it('does not log recipient addresses or subjects in simulated mode', async () => {
      const log = jest.spyOn(svc.logger, 'log');
      await svc.sendEmail({
        to: ['private-parent@example.test', 'private-student@example.test'],
        subject: 'Confidential grade outcome',
        html: '<p>x</p>',
      });
      const output = JSON.stringify(log.mock.calls);
      expect(output).toContain('2 recipient(s)');
      expect(output).not.toContain('private-parent');
      expect(output).not.toContain('private-student');
      expect(output).not.toContain('Confidential grade outcome');
    });

    it('treats a single string `to` as a one-recipient list', async () => {
      const result = await svc.sendEmail({
        to: 'single@example.com',
        subject: 'broken',
        html: '<p>x</p>',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('sendEmail (Resend mode)', () => {
    let svc: EmailSenderService;
    let resendSendMock: jest.Mock;

    beforeEach(async () => {
      process.env.RESEND_API_KEY = 're_test_key';
      svc = await build();
      resendSendMock = jest.fn();
      (svc.resend as any) = {
        emails: { send: resendSendMock },
        batch: { send: jest.fn() },
      };
    });

    it('forwards required fields to Resend', async () => {
      resendSendMock.mockResolvedValue({ data: { id: 'msg-1' }, error: null });
      const result = await svc.sendEmail({
        to: 'parent@example.com',
        subject: 'Hi',
        html: '<p>Hi</p>',
      });
      expect(resendSendMock).toHaveBeenCalledWith(
        expect.objectContaining({
          from: expect.any(String),
          to: ['parent@example.com'],
          subject: 'Hi',
          html: '<p>Hi</p>',
        }),
        expect.objectContaining({
          idempotencyKey: expect.stringMatching(/^brightpath-email-/),
        }),
      );
      expect(result).toEqual({ success: true, messageId: 'msg-1' });
    });

    it('strips HTML for the text fallback when text is omitted', async () => {
      resendSendMock.mockResolvedValue({ data: { id: 'm1' }, error: null });
      await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        html: '<p>Hello <strong>world</strong></p>',
      });
      expect(resendSendMock).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'Hello world' }),
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      );
    });

    it('passes through provided text without stripping', async () => {
      resendSendMock.mockResolvedValue({ data: { id: 'm1' }, error: null });
      await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        text: 'plain text body',
      });
      expect(resendSendMock).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'plain text body' }),
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      );
    });

    it('uses provided `from` when set', async () => {
      resendSendMock.mockResolvedValue({ data: { id: 'm1' }, error: null });
      await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        html: '<p>x</p>',
        from: 'override@school.test',
      });
      expect(resendSendMock).toHaveBeenCalledWith(
        expect.objectContaining({ from: 'override@school.test' }),
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      );
    });

    it('does not expose provider error text when Resend returns an error', async () => {
      resendSendMock.mockResolvedValue({
        data: null,
        error: { message: 'rate-limited' },
      });
      const result = await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        html: '<p>x</p>',
      });
      expect(result).toEqual({
        success: false,
        error: 'EMAIL_DELIVERY_FAILED',
      });
    });

    describe('transient retry', () => {
      beforeEach(() => {
        jest.useFakeTimers();
      });
      afterEach(() => {
        jest.useRealTimers();
      });

      // Drive the send through its awaited backoff sleeps to completion.
      const runWithTimers = async (): Promise<any> => {
        const promise = svc.sendEmail({
          to: 'p@x.com',
          subject: 's',
          html: '<p>x</p>',
        });
        await jest.runAllTimersAsync();
        return promise;
      };

      // Feature 81 FR-001: retries are decided by the catalogued policy for
      // communication.email.send (NON_IDEMPOTENT_EXTERNAL).
      it('does NOT repeat a send the provider answered with rate_limit_exceeded', async () => {
        resendSendMock.mockResolvedValue({
          data: null,
          error: { name: 'rate_limit_exceeded', message: 'slow down' },
        });
        const result = await runWithTimers();
        expect(resendSendMock).toHaveBeenCalledTimes(1);
        expect(result).toEqual({
          success: false,
          error: 'EMAIL_DELIVERY_FAILED',
        });
      });

      it('does NOT repeat a send the provider answered with a 5xx', async () => {
        resendSendMock.mockResolvedValue({
          data: null,
          error: { name: 'internal_server_error', message: 'boom' },
        });
        const result = await runWithTimers();
        expect(resendSendMock).toHaveBeenCalledTimes(1);
        expect(result.success).toBe(false);
      });

      it('reports a thrown timeout as INDETERMINATE and never re-sends it', async () => {
        resendSendMock
          .mockRejectedValueOnce(new Error('Connection timeout'))
          .mockResolvedValueOnce({ data: { id: 'must-not-send' }, error: null });
        const result = await runWithTimers();
        expect(resendSendMock).toHaveBeenCalledTimes(1);
        expect(result).toEqual({
          success: false,
          error: 'EMAIL_DELIVERY_INDETERMINATE',
        });
      });

      it('retries a send that never reached the provider with the same key', async () => {
        resendSendMock
          .mockRejectedValueOnce(
            Object.assign(new Error('connect refused'), { code: 'ECONNREFUSED' }),
          )
          .mockResolvedValueOnce({ data: { id: 'ok-3' }, error: null });
        const result = await runWithTimers();
        expect(resendSendMock).toHaveBeenCalledTimes(2);
        const keys = resendSendMock.mock.calls.map(
          (call) => call[1].idempotencyKey,
        );
        expect(new Set(keys).size).toBe(1);
        expect(result).toEqual({ success: true, messageId: 'ok-3' });
      });

      it('gives up after the declared 3 attempts when the send never leaves', async () => {
        resendSendMock.mockRejectedValue(
          Object.assign(new Error('dns'), { code: 'ENOTFOUND' }),
        );
        const result = await runWithTimers();
        expect(resendSendMock).toHaveBeenCalledTimes(3);
        expect(result).toEqual({
          success: false,
          error: 'EMAIL_DELIVERY_FAILED',
        });
      });

      it('does NOT retry a permanent returned error (validation_error)', async () => {
        resendSendMock.mockResolvedValue({
          data: null,
          error: { name: 'validation_error', message: 'invalid recipient' },
        });
        const result = await runWithTimers();
        expect(resendSendMock).toHaveBeenCalledTimes(1);
        expect(result).toEqual({
          success: false,
          error: 'EMAIL_DELIVERY_FAILED',
        });
      });

      it('does NOT retry a permanent thrown error', async () => {
        resendSendMock.mockRejectedValue(new Error('invalid from address'));
        const result = await runWithTimers();
        expect(resendSendMock).toHaveBeenCalledTimes(1);
        expect(result).toEqual({
          success: false,
          error: 'EMAIL_DELIVERY_FAILED',
        });
      });
    });

    it.each([null, {}, { id: '' }, { id: '   ' }])(
      'fails closed when Resend response lacks a real data.id: %p',
      async (data) => {
        resendSendMock.mockResolvedValue({ data, error: null });
        const result = await svc.sendEmail({
          to: 'p@x.com',
          subject: 's',
          html: '<p>x</p>',
        });
        expect(result).toEqual({
          success: false,
          error: 'EMAIL_PROVIDER_MISSING_MESSAGE_ID',
        });
      },
    );

    it('returns success:false on a thrown error', async () => {
      resendSendMock.mockRejectedValue(new Error('network broken'));
      const result = await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        html: '<p>x</p>',
      });
      expect(result).toEqual({
        success: false,
        error: 'EMAIL_DELIVERY_FAILED',
      });
    });

    it('handles non-Error rejections gracefully', async () => {
      resendSendMock.mockRejectedValue('raw string');
      const result = await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        html: '<p>x</p>',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe('EMAIL_DELIVERY_FAILED');
    });

    it('uses a fresh provider idempotency key for a separate logical send', async () => {
      resendSendMock.mockResolvedValue({ data: { id: 'm1' }, error: null });
      await svc.sendEmail({ to: 'p@x.com', subject: 'one', html: '<p>x</p>' });
      await svc.sendEmail({ to: 'p@x.com', subject: 'two', html: '<p>x</p>' });
      const keys = resendSendMock.mock.calls.map(
        (call) => call[1].idempotencyKey,
      );
      expect(keys[0]).not.toBe(keys[1]);
    });

    it('forwards Buffer attachments unchanged', async () => {
      resendSendMock.mockResolvedValue({ data: { id: 'm1' }, error: null });
      const buf = Buffer.from('test');
      await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        attachments: [{ filename: 'x.pdf', content: buf }],
      });
      const call = resendSendMock.mock.calls[0][0];
      expect(call.attachments[0].content).toBeInstanceOf(Buffer);
    });

    it('converts string attachment content to a Buffer', async () => {
      resendSendMock.mockResolvedValue({ data: { id: 'm1' }, error: null });
      await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        attachments: [{ filename: 'x.txt', content: 'hello' as any }],
      });
      const call = resendSendMock.mock.calls[0][0];
      expect(call.attachments[0].content).toBeInstanceOf(Buffer);
      expect(call.attachments[0].content.toString()).toBe('hello');
    });

    it('passes through path-based attachments without content', async () => {
      resendSendMock.mockResolvedValue({ data: { id: 'm1' }, error: null });
      await svc.sendEmail({
        to: 'p@x.com',
        subject: 's',
        attachments: [
          {
            filename: 'x.pdf',
            path: '/tmp/x.pdf',
            contentType: 'application/pdf',
          },
        ],
      });
      const call = resendSendMock.mock.calls[0][0];
      expect(call.attachments[0].content).toBeUndefined();
      expect(call.attachments[0].path).toBe('/tmp/x.pdf');
      expect(call.attachments[0].contentType).toBe('application/pdf');
    });
  });

  describe('sendBulkEmail', () => {
    let svc: EmailSenderService;

    beforeEach(async () => {
      delete process.env.RESEND_API_KEY;
      svc = await build();
    });

    it('iterates per-recipient when Resend is not initialised', async () => {
      const sendSpy = jest.spyOn(svc, 'sendEmail').mockResolvedValue({
        success: true,
        messageId: 'm',
      });
      const result = await svc.sendBulkEmail(
        [
          { email: 'a@example.com' },
          { email: 'b@example.com' },
          { email: 'c@example.com' },
        ],
        'Subject',
        '<p>Body</p>',
      );
      expect(sendSpy).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ sent: 3, failed: 0 });
    });

    it('counts per-recipient failures in the simulated path', async () => {
      jest
        .spyOn(svc, 'sendEmail')
        .mockResolvedValueOnce({ success: true })
        .mockResolvedValueOnce({ success: false, error: 'down' })
        .mockResolvedValueOnce({ success: true });
      const result = await svc.sendBulkEmail(
        [{ email: 'a@x.com' }, { email: 'b@x.com' }, { email: 'c@x.com' }],
        'S',
        '<p>X</p>',
      );
      expect(result).toEqual({ sent: 2, failed: 1 });
    });

    it('writes a broadcast_log row when tenantId is provided', async () => {
      jest.spyOn(svc, 'sendEmail').mockResolvedValue({ success: true });
      await svc.sendBulkEmail(
        [{ email: 'a@x.com' }],
        'S',
        '<p>X</p>',
        'tenant-1',
      );
      expect(prisma.broadcast_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            broadcast_type: 'email',
            subject: 'S',
            recipient_count: 1,
            sent_count: 1,
            failed_count: 0,
          }),
        }),
      );
    });

    it('does not log when tenantId is omitted', async () => {
      jest.spyOn(svc, 'sendEmail').mockResolvedValue({ success: true });
      await svc.sendBulkEmail([{ email: 'a@x.com' }], 'S', '<p>X</p>');
      expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('sendBulkEmail (Resend batch path)', () => {
    let svc: EmailSenderService;
    let batchSend: jest.Mock;

    beforeEach(async () => {
      process.env.RESEND_API_KEY = 're_test_key';
      svc = await build();
      batchSend = jest.fn();
      (svc.resend as any) = {
        emails: { send: jest.fn() },
        batch: { send: batchSend },
      };
    });

    it('uses the batch endpoint when Resend is initialised', async () => {
      batchSend.mockResolvedValue({
        data: { data: [{ id: '1' }, { id: '2' }] },
        error: null,
      });
      const result = await svc.sendBulkEmail(
        [{ email: 'a@x.com' }, { email: 'b@x.com' }],
        'S',
        '<p>X</p>',
      );
      expect(batchSend).toHaveBeenCalled();
      expect(result.sent).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('marks all as failed on batch error', async () => {
      batchSend.mockResolvedValue({
        data: null,
        error: { message: 'batch down' },
      });
      const result = await svc.sendBulkEmail(
        [{ email: 'a@x.com' }, { email: 'b@x.com' }],
        'S',
        '<p>X</p>',
      );
      expect(result).toEqual({ sent: 0, failed: 2 });
    });

    it('marks all as failed on a thrown error in batch', async () => {
      batchSend.mockRejectedValue(new Error('network'));
      const result = await svc.sendBulkEmail(
        [{ email: 'a@x.com' }],
        'S',
        '<p>X</p>',
      );
      expect(result.failed).toBe(1);
    });

    it('handles non-Error rejection in batch', async () => {
      batchSend.mockRejectedValue('raw string');
      const result = await svc.sendBulkEmail(
        [{ email: 'a@x.com' }],
        'S',
        '<p>X</p>',
      );
      expect(result.failed).toBe(1);
    });

    it('falls back to recipients.length when data.data is missing', async () => {
      batchSend.mockResolvedValue({ data: { data: null }, error: null });
      const result = await svc.sendBulkEmail(
        [{ email: 'a@x.com' }, { email: 'b@x.com' }],
        'S',
        '<p>X</p>',
      );
      expect(result.sent).toBe(2);
    });

    it('skips the batch path entirely on empty recipients', async () => {
      const result = await svc.sendBulkEmail([], 'S', '<p>X</p>');
      expect(batchSend).not.toHaveBeenCalled();
      expect(result).toEqual({ sent: 0, failed: 0 });
    });
  });

  describe('logEmail', () => {
    let svc: EmailSenderService;

    beforeEach(async () => {
      delete process.env.RESEND_API_KEY;
      svc = await build();
    });

    it('writes a broadcast_logs row with the correct shape', async () => {
      await svc.logEmail('tenant-1', 'Welcome', 5, 4, 1);
      expect(prisma.broadcast_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          subject: 'Welcome',
          recipient_count: 5,
          sent_count: 4,
          failed_count: 1,
          channels: ['email'],
        }),
      });
    });

    it('persists initiated_by as null (never an all-zero UUID FK that throws)', async () => {
      await svc.logEmail('tenant-1', 'Welcome', 5, 4, 1);
      const data = prisma.broadcast_logs.create.mock.calls[0][0].data;
      expect(data.initiated_by).toBeNull();
      expect(data.initiated_by).not.toBe(
        '00000000-0000-0000-0000-000000000000',
      );
    });

    it('swallows DB errors so a logging failure cannot crash a send', async () => {
      prisma.broadcast_logs.create.mockRejectedValue(new Error('table locked'));
      await expect(svc.logEmail('t', 's', 1, 1, 0)).resolves.toBeUndefined();
    });
  });

  describe('stripHtml', () => {
    it('removes simple tags', async () => {
      const svc = await build();
      expect(svc.stripHtml('<p>Hello <b>world</b></p>')).toBe('Hello world');
    });

    it('handles nested and self-closing tags', async () => {
      const svc = await build();
      expect(svc.stripHtml('<div><br/>line</div>')).toBe('line');
    });

    it('trims surrounding whitespace', async () => {
      const svc = await build();
      expect(svc.stripHtml('  hi  ')).toBe('hi');
    });
  });
});
