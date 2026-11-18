/**
 * Feature 25 rows US-25.1, FR-001, FR-003, FR-005 - TypeScript half of the
 * BP-ERROR-CONTRACT-AC-001 compatibility suite. The fixtures mirror
 * apps/flutter/test/core/api/error_envelope_contract_test.dart case for case,
 * so both clients decode the same envelopes to the same outcome kinds.
 */
import { describe, expect, it } from 'vitest';
import {
  ERROR_CLIENT_TRANSITIONS,
  ERROR_RECONCILIATION,
  ERROR_RETRYABILITY,
  MAX_ERROR_BODY_BYTES,
  decodeErrorResponse,
  decodeHttpFailure,
  isIndeterminateOutcome,
  safeFieldPaths,
  type ErrorOutcome,
} from './error-envelope';

function envelope(
  code: string,
  transition: string,
  opts: {
    version?: unknown;
    details?: Record<string, unknown>;
    retryable?: boolean;
    retryability?: string;
    reconciliation?: string;
  } = {},
): Record<string, unknown> {
  return {
    success: false,
    data: null,
    error: {
      code,
      message: 'safe',
      message_key: 'error.x',
      correlation_id: 'corr-12345678',
      envelope_version: 'version' in opts ? opts.version : 1,
      retryable: opts.retryable ?? false,
      retryability: opts.retryability ?? 'never',
      reconciliation: opts.reconciliation ?? 'none',
      client_transition: transition,
      details: opts.details ?? {},
    },
    meta: { timestamp: '2026-11-12T00:00:00.000Z', path: '/api/v1/x', method: 'POST' },
  };
}

const decode = (status: number, body: unknown, contentType = 'application/json'): ErrorOutcome =>
  decodeErrorResponse({ status, contentType, body });

/** Registry rows (backend error-contract.registry.ts): status, transition, retryability, reconciliation. */
const REGISTERED: Record<string, [number, string, string, string]> = {
  'VALIDATION.FAILED': [400, 'show_field_errors', 'after_user_action', 'none'],
  'AUTH.SESSION.EXPIRED': [401, 'sign_in_again', 'after_user_action', 'replay_same_intent'],
  'AUTH.ACCESS.REVOKED': [403, 'access_removed', 'never', 'read_status_by_intent'],
  'RESOURCE.NOT_FOUND': [404, 'unavailable', 'never', 'none'],
  'SYNC.CONFLICT': [409, 'review_conflict', 'after_user_action', 'resolve_conflict'],
  'SYNC.QUEUE_FULL': [429, 'retry_later', 'after_retry_after', 'replay_same_intent'],
  'APP.VERSION.UNSUPPORTED': [426, 'update_app', 'after_user_action', 'replay_same_intent'],
  'RELEASE.OPERATION.DISABLED': [404, 'not_available_for_school', 'never', 'none'],
  'RELEASE.AUTHORITY.UNAVAILABLE': [503, 'retry_later', 'with_backoff', 'replay_same_intent'],
  'PROVIDER.SERVICE.DEGRADED': [503, 'provider_wait_and_check_status', 'reconcile_first', 'read_status_by_intent'],
  'IDEMPOTENCY.OUTCOME.INDETERMINATE': [409, 'check_result', 'reconcile_first', 'read_status_by_intent'],
  'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST': [409, 'check_result', 'never', 'read_status_by_intent'],
  'INTERNAL.ERROR': [500, 'retry_later', 'with_backoff', 'read_status_by_intent'],
};

describe('US-25.1 FR-001 FR-003 FR-005 error envelope contract (TypeScript)', () => {
  it('journey: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered', () => {
    for (const [code, [status, transition, retryability, reconciliation]] of Object.entries(REGISTERED)) {
      const outcome = decode(
        status,
        envelope(code, transition, { details: { retry_after: 3 }, retryability, reconciliation }),
      );
      expect(outcome.kind, code).toBe('registered');
      expect(outcome.code).toBe(code);
      expect(outcome.status).toBe(status);
      expect(outcome.transition).toBe(transition);
      expect(outcome.retryability).toBe(retryability);
      expect(outcome.reconciliation).toBe(reconciliation);
      expect(outcome.correlationId).toBe('corr-12345678');
      expect(outcome.messageKey).toBe('error.x');
      expect(outcome.details.retry_after).toBe(3);
      expect(outcome.authorizesIntentDeletion).toBe(false);
    }

    expect(decode(418, envelope('BRAND.NEW', 'brand_new')).kind).toBe('unknownCode');
    expect(decode(409, envelope('SYNC.CONFLICT', 'review_conflict', { version: 9 })).kind).toBe(
      'unsupportedEnvelopeVersion',
    );
    expect(decode(200, '<html>Sign in to Wi-Fi</html>', 'text/html').kind).toBe('nonJson');
    expect(decode(502, '{"err').kind).toBe('malformed');
    expect(decode(502, { unexpected: true }).kind).toBe('malformed');
    expect(decode(500, 'x'.repeat(MAX_ERROR_BODY_BYTES + 1), 'text/plain').kind).toBe('oversized');

    expect(decodeHttpFailure({ code: 'ERR_NETWORK', config: { method: 'post' } }).kind).toBe('timeout');
    const lost = decodeHttpFailure({ code: 'ECONNABORTED', config: { method: 'post' } });
    expect(lost.kind).toBe('lostResponse');
    expect(lost.transition).toBe('check_result');

    // The unknown code keeps its typed details for recovery.
    expect(decode(418, envelope('BRAND.NEW', 'brand_new', { details: { a: 1 } })).details).toEqual({ a: 1 });
  });

  it('FR-001: mirrors the registry vocabularies exactly and keeps no code table', () => {
    expect([...ERROR_RETRYABILITY]).toEqual([
      'never', 'after_user_action', 'after_retry_after', 'with_backoff', 'reconcile_first',
    ]);
    expect([...ERROR_RECONCILIATION]).toEqual([
      'none', 'replay_same_intent', 'read_status_by_intent', 'resolve_conflict',
    ]);
    expect([...ERROR_CLIENT_TRANSITIONS]).toEqual([
      'show_field_errors', 'sign_in_again', 'access_removed', 'not_available_for_school', 'update_app',
      'provider_wait_and_check_status', 'review_conflict', 'retry_later', 'check_result', 'unavailable',
    ]);
    // The binding is read from the envelope: the same code with a different
    // server-stamped transition decodes to that transition.
    expect(decode(409, envelope('SYNC.CONFLICT', 'check_result')).transition).toBe('check_result');
  });

  it('FR-003: keeps the correlation id and typed details, never the server message', () => {
    const outcome = decode(409, envelope('SYNC.CONFLICT', 'review_conflict', {
      details: { server_id: 's-1', fields: ['status'] },
    }));
    expect(outcome.details).toEqual({ server_id: 's-1', fields: ['status'] });
    expect(safeFieldPaths(outcome)).toEqual(['status']);
    expect(Object.values(outcome)).not.toContain('safe');
    expect(outcome.safeSummary).toBe('error:registered:SYNC.CONFLICT ref:corr-12345678');
    expect(Object.isFrozen(outcome)).toBe(true);
  });

  it('FR-003: a correlation id outside the server shape is dropped, not rendered', () => {
    const body = envelope('INTERNAL.ERROR', 'retry_later');
    (body.error as Record<string, unknown>).correlation_id = '<script>alert(1)</script>';
    expect(decode(500, body).correlationId).toBeNull();
  });

  it('FR-005: unknown, unsupported and intermediary answers are typed unavailable outcomes', () => {
    const cases: ErrorOutcome[] = [
      decode(418, envelope('BRAND.NEW', 'brand_new', { retryable: true, retryability: 'with_backoff' })),
      decode(409, envelope('SYNC.CONFLICT', 'review_conflict', { version: 2, retryable: true })),
      decode(200, '<html>captive portal</html>', 'text/html; charset=utf-8'),
      decode(502, '<html>Bad gateway</html>', 'text/html'),
      decode(504, '', 'text/html'),
      decode(204, undefined, ''),
      decode(502, '', 'application/json'),
      decode(502, null),
      decode(502, [1, 2]),
      decode(502, { error: 'string not object' }),
      decode(503, { success: false, error: [] }),
    ];
    for (const o of cases) {
      expect(o.transition).toBe('unavailable');
      expect(o.kind).not.toBe('registered');
      expect(o.retryable).toBe(false);
      expect(o.retryability).toBeNull();
      expect(o.reconciliation).toBeNull();
      expect(o.authorizesIntentDeletion).toBe(false);
    }
    expect(cases[4].kind).toBe('nonJson');
    expect(cases[5].kind).toBe('nonJson');
    expect(cases[6].kind).toBe('malformed');
    // A vendor JSON media type is still JSON.
    expect(decode(409, envelope('SYNC.CONFLICT', 'review_conflict'), 'application/problem+json').kind)
      .toBe('registered');
    // A missing envelope_version is the rollout-step-1 shape and still decodes.
    expect(decode(409, envelope('SYNC.CONFLICT', 'review_conflict', { version: undefined })).kind)
      .toBe('registered');
    // An unknown version keeps its safe typed details for recovery.
    expect(decode(409, envelope('SYNC.CONFLICT', 'review_conflict', { version: 9, details: { b: 2 } })).details)
      .toEqual({ b: 2 });
  });

  it('FR-005: transport failures never authorize a new request key for an effect', () => {
    const safeRead = decodeHttpFailure({ code: 'ECONNABORTED', config: { method: 'get' } });
    expect(safeRead.kind).toBe('timeout');
    expect(safeRead.transition).toBe('retry_later');

    const lost = decodeHttpFailure({ code: 'ETIMEDOUT', config: { method: 'PATCH' } });
    expect(lost.kind).toBe('lostResponse');
    expect(lost.reconciliation).toBe('read_status_by_intent');
    expect(isIndeterminateOutcome(lost)).toBe(true);

    expect(decodeHttpFailure({ code: 'ERR_CANCELED' }).kind).toBe('malformed');

    const withResponse = decodeHttpFailure({
      response: {
        status: 409,
        headers: { get: (name: string) => (name === 'content-type' ? 'application/json' : null) },
        data: envelope('IDEMPOTENCY.OUTCOME.INDETERMINATE', 'check_result', { retryability: 'reconcile_first' }),
      },
    });
    expect(withResponse.kind).toBe('registered');
    expect(isIndeterminateOutcome(withResponse)).toBe(true);

    const plainHeaders = decodeHttpFailure({
      response: { status: 502, headers: { 'content-type': 'text/html' }, data: '<html></html>' },
    });
    expect(plainHeaders.kind).toBe('nonJson');
  });
});
