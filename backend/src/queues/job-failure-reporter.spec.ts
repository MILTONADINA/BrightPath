import { Logger } from '@nestjs/common';
import { payloadId, reportPermanentFailure } from './job-failure-reporter';
import type { SentryService } from '../common/monitoring/sentry.service';

describe('payloadId', () => {
  it('prefers a plain id', () => {
    expect(payloadId({ id: 'abc', studentId: 'x' })).toBe('abc');
  });

  it('falls back through known identifier keys', () => {
    expect(payloadId({ studentId: 'stu-1' })).toBe('stu-1');
    expect(payloadId({ classId: 'cls-2' })).toBe('cls-2');
    expect(payloadId({ reportCardId: 'rc-3' })).toBe('rc-3');
    expect(payloadId({ receiptId: 'rcpt-4' })).toBe('rcpt-4');
    expect(payloadId({ entityType: 'staff_import' })).toBe('staff_import');
  });

  it('returns "unknown" for non-object / empty / non-string-id payloads', () => {
    expect(payloadId(null)).toBe('unknown');
    expect(payloadId('a string')).toBe('unknown');
    expect(payloadId({})).toBe('unknown');
    expect(payloadId({ id: 42 })).toBe('unknown');
    expect(payloadId({ id: '' })).toBe('unknown');
  });
});

describe('reportPermanentFailure', () => {
  const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  const captureException = jest.fn();
  const sentry = { captureException } as unknown as SentryService;
  const logger = new Logger('test');

  beforeEach(() => jest.clearAllMocks());

  it('emits a structured ERROR log and forwards to Sentry', () => {
    reportPermanentFailure(
      logger,
      sentry,
      {
        id: 'job-7',
        queue: 'sms',
        name: 'send-sms',
        payload: { studentId: 'stu-9' },
        attempts: 5,
        tenant_id: 'tenant-1',
      },
      'gateway timeout',
    );

    // structured ERROR log carries queue/name/payloadId/last_error
    expect(error).toHaveBeenCalledTimes(1);
    const [message, contextJson] = error.mock.calls[0];
    expect(message).toContain('queue=sms');
    expect(message).toContain('payloadId=stu-9');
    expect(message).toContain('last_error=gateway timeout');
    expect(JSON.parse(contextJson as string)).toEqual(
      expect.objectContaining({
        queue: 'sms',
        name: 'send-sms',
        jobId: 'job-7',
        payloadId: 'stu-9',
        tenantId: 'tenant-1',
        attempts: 5,
        last_error: 'gateway timeout',
      }),
    );

    // forwarded to Sentry with the same context
    expect(captureException).toHaveBeenCalledTimes(1);
    const [err, ctx] = captureException.mock.calls[0];
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain('sms/send-sms');
    expect(ctx).toEqual(
      expect.objectContaining({ payloadId: 'stu-9', tenantId: 'tenant-1' }),
    );
  });

  it('defaults tenantId to null when the job has no tenant', () => {
    reportPermanentFailure(
      logger,
      sentry,
      {
        id: 'job-8',
        queue: 'import',
        name: 'process-import',
        payload: {},
        attempts: 3,
      },
      'bad file',
    );

    const [, ctx] = captureException.mock.calls[0];
    expect(ctx).toEqual(
      expect.objectContaining({ tenantId: null, payloadId: 'unknown' }),
    );
  });
});
