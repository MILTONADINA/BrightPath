import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { ERROR_REGISTRY } from '../errors/error-contract.registry';
import { errorContractFields } from './error-envelope.helper';
import { HttpExceptionFilter } from './http-exception.filter';

function run(exception: unknown, requestId?: string) {
  const json = jest.fn();
  const setHeader = jest.fn();
  const response = { status: jest.fn(() => ({ json })), setHeader };
  const request = {
    path: '/api/v1/sync/attendance_records',
    url: '/api/v1/sync/attendance_records',
    method: 'POST',
    headers: {},
    requestId,
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
  new HttpExceptionFilter().catch(exception, host);
  return {
    status: (response.status.mock.calls[0] as unknown[])[0],
    body: json.mock.calls[0][0] as {
      error: Record<string, unknown>;
    },
    setHeader,
  };
}

describe('feature 25 error envelope (HttpExceptionFilter + registry)', () => {
  it('FR-003 BP-BLUEPRINT-0388: an internal exception with a provider token and private id leaks neither', () => {
    const token = ['sk', 'live', 'Zz9Yy8Xx7Ww6Vv5'].join('_');
    const privateId = '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b';
    const { status, body, setHeader } = run(
      new Error(`provider failed with ${token} on record ${privateId}`),
      'req-abcdef12',
    );
    const serialized = JSON.stringify(body);
    expect(status).toBe(500);
    expect(serialized).not.toContain(token);
    expect(serialized).not.toContain(privateId);
    expect(serialized).not.toMatch(/\bat\s.+\.ts:\d+/);
    expect(body.error.correlation_id).toBe('req-abcdef12');
    expect(body.error.envelope_version).toBe(1);
    expect(body.error.message_key).toBe('error.internal.retry_later');
    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', 'req-abcdef12');
  });

  it('FR-003: a 4xx message is redacted and unallowlisted details are dropped', () => {
    const privateId = '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b';
    const { status, body } = run(
      new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        `Student ${privateId} not found`,
        { student_id: privateId },
      ),
    );
    expect(status).toBe(404);
    expect(JSON.stringify(body)).not.toContain(privateId);
    expect(body.error.details).toBeUndefined();
    expect(body.error.client_transition).toBe('unavailable');
    expect(typeof body.error.correlation_id).toBe('string');
  });

  it('FR-004 FR-008: validation keeps safe field paths and its registered transition', () => {
    const { status, body } = run(
      new BadRequestException({
        message: 'Validation failed',
        errors: [
          { field: 'date', constraints: { isDate: 'date must be a date' } },
        ],
      }),
    );
    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION.FAILED');
    expect(body.error.client_transition).toBe('show_field_errors');
    expect(body.error.details).toEqual({ fields: ['date'] });
  });

  it('FR-002: every registry entry yields a registered binding; unknown codes fail closed', () => {
    for (const entry of ERROR_REGISTRY) {
      const fields = errorContractFields(entry.code, entry.status, 'corr-1234');
      expect(fields.registered).toBe(true);
      expect(fields.client_transition).toBe(entry.client_transition);
    }
    const unknown = errorContractFields('NOT.REGISTERED', 418, 'corr-1234');
    expect(unknown.registered).toBe(false);
    expect(unknown.client_transition).toBe('unavailable');
    expect(unknown.retryable).toBe(false);
  });

  it('FR-006: the conflict evidence a client needs survives redaction', () => {
    const { body } = run(
      new DomainException(ErrorCode.SYNC_CONFLICT, 'Record was modified', {
        server_id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b',
        server_updated_at: '2026-11-10T00:00:00.000Z',
        server_record: { status: 'present' },
        secret_internal: 'x',
      }),
    );
    expect(body.error.details).toEqual({
      server_id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b',
      server_updated_at: '2026-11-10T00:00:00.000Z',
      server_record: { status: 'present' },
    });
    expect(body.error.client_transition).toBe('review_conflict');
  });
});
