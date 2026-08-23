import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SmsProcessor } from './sms.processor';
import { SmsService } from '../../communication/sms/sms.service';
import { QueueJob } from './queue-job.interface';

/**
 * INV-SEC-005 — a parent/guardian phone number must never be copied into a log.
 *
 * The BULK_SMS_PARTIAL_FAILURE record serialised every failed recipient's raw
 * MSISDN into a structured error log (shipped straight to the aggregator),
 * while the same module's catch handler thirty lines away masked to the last
 * four digits. These tests pin the whole log line, not just the phone field —
 * provider errors echo the destination number back too.
 */
describe('SmsProcessor bulk partial failure (INV-SEC-005)', () => {
  let processor: SmsProcessor;
  let smsService: jest.Mocked<SmsService>;
  let errorLog: jest.SpyInstance;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmsProcessor,
        { provide: SmsService, useValue: { sendSms: jest.fn() } },
      ],
    }).compile();
    processor = module.get(SmsProcessor);
    smsService = module.get(SmsService);
    errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => errorLog.mockRestore());

  const job = (): QueueJob =>
    ({
      id: 'job-1',
      name: 'send-bulk-sms',
      data: {
        recipients: [
          { phone: '+254700000001', message: 'Hi Alice' },
          { phone: '+254712345678', message: 'Hi Bob' },
        ],
        tenantId: 'tenant-1',
      },
    }) as unknown as QueueJob;

  it('never writes a raw MSISDN into the partial-failure record', async () => {
    smsService.sendSms
      .mockResolvedValueOnce([{ phone: '+254700000001', success: true }])
      // The provider echoes the destination number back in its error text.
      .mockRejectedValueOnce(new Error('Invalid recipient 254712345678'));

    const result = (await processor.process(job())) as {
      sent: number;
      failed: number;
    };
    expect(result).toEqual({ sent: 1, failed: 1 });

    const record = errorLog.mock.calls
      .map((call) => String(call[0]))
      .find((line) => line.includes('BULK_SMS_PARTIAL_FAILURE'));
    expect(record).toBeDefined();

    // Neither the recipient field nor the provider message may carry the number.
    expect(record).not.toContain('254712345678');
    expect(record).not.toContain('712345678');

    const parsed = JSON.parse(record as string) as {
      failedRecipients: Array<{ index: number; phone: string; error: string }>;
    };
    expect(parsed.failedRecipients).toHaveLength(1);
    // Last four digits only — enough to reconcile, not to contact or transact.
    expect(parsed.failedRecipients[0].phone).toBe('+********5678');
    // The recipient stays addressable: the index into the durable job payload.
    expect(parsed.failedRecipients[0].index).toBe(1);
  });

  it('logs nothing about recipients when the whole batch succeeds', async () => {
    smsService.sendSms
      .mockResolvedValueOnce([{ phone: '+254700000001', success: true }])
      .mockResolvedValueOnce([{ phone: '+254712345678', success: true }]);

    await processor.process(job());

    const record = errorLog.mock.calls
      .map((call) => String(call[0]))
      .find((line) => line.includes('BULK_SMS_PARTIAL_FAILURE'));
    expect(record).toBeUndefined();
  });
});
