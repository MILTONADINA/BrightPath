import { ERROR_STATUS_MAP, ErrorCode } from './errors/error-codes';
import {
  ERROR_ENVELOPE_VERSION,
  ERROR_REGISTRY,
  registryEntryFor,
} from './errors/error-contract.registry';
import {
  redactDetails,
  redactSafeMessage,
} from './errors/error-contract.redaction';
import {
  actionsForUnknownProviderOutcome,
  classifyClientAnswer,
  FR004_STATE_CODES,
  identityRetained,
  intentTransitionAfterFailure,
  preAuthFailureMessageKey,
  presentedFacts,
  registryProblems,
  retryPlanAfterLostResponse,
  SIDE_STATE_SCREENS,
  sideStateFor,
  type ClientOutcome,
} from './graph-native-offline-journeys-policy-helper';

const MAX = 64 * 1024;

const envelope = (
  status: number,
  code: string,
  extra: Record<string, unknown> = {},
) =>
  classifyClientAnswer(
    {
      status,
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify({
        success: false,
        data: null,
        error: {
          code,
          message: 'safe',
          envelope_version: ERROR_ENVELOPE_VERSION,
          correlation_id: 'corr-12345678',
          ...extra,
        },
      }),
      byteLength: 200,
    },
    MAX,
  );

describe('feature 25 native offline journeys policy (D2)', () => {
  it('policy: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered', () => {
    // FR-001 / FR-002 / US-25.1: one complete registry, every class decodes.
    expect(registryProblems(ERROR_REGISTRY)).toEqual([]);
    for (const entry of ERROR_REGISTRY) {
      const decoded = envelope(entry.status, entry.code);
      expect(decoded.kind).toBe('registered');
      expect(decoded.client_transition).toBe(entry.client_transition);
      expect(decoded.correlation_id).toBe('corr-12345678');
    }
    // FR-005: unknown, malformed, oversized, proxy HTML, version, timeout, lost.
    expect(envelope(418, 'BRAND.NEW.CODE').kind).toBe('unknown_code');
    expect(
      envelope(409, ErrorCode.SYNC_CONFLICT, { envelope_version: 99 }).kind,
    ).toBe('unsupported_envelope_version');
    const html = classifyClientAnswer(
      {
        status: 200,
        contentType: 'text/html',
        body: '<html>Sign in to Wi-Fi</html>',
        byteLength: 30,
      },
      MAX,
    );
    expect(html.kind).toBe('non_json');
    expect(
      classifyClientAnswer(
        {
          status: 502,
          contentType: 'application/json',
          body: '{"err',
          byteLength: 5,
        },
        MAX,
      ).kind,
    ).toBe('malformed');
    expect(
      classifyClientAnswer(
        {
          status: 500,
          contentType: 'application/json',
          body: '{}',
          byteLength: MAX + 1,
        },
        MAX,
      ).kind,
    ).toBe('oversized');
    expect(classifyClientAnswer({ status: null }, MAX).kind).toBe('timeout');
    expect(
      classifyClientAnswer({ status: null, requestMayHaveArrived: true }, MAX)
        .kind,
    ).toBe('lost_response');
    // The typed details survive classification of an unknown code.
    expect(
      envelope(418, 'BRAND.NEW.CODE', { details: { retry_after: 5 } }).details,
    ).toEqual({ retry_after: 5 });
  });

  it('policy: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent', () => {
    // FR-006 / US-25.2
    const cases: Array<[ClientOutcome, string]> = [
      [envelope(409, ErrorCode.SYNC_CONFLICT), 'review_conflict'],
      [envelope(401, ErrorCode.AUTH_SESSION_EXPIRED), 'sign_in_again'],
      [classifyClientAnswer({ status: null }, MAX), 'retry_later'],
    ];
    for (const [failure, action] of cases) {
      const t = intentTransitionAfterFailure(failure, 1, 8);
      expect(t.delete_intent).toBe(false);
      expect(t.preserve_work).toBe(true);
      expect(t.next_action).toBe(action);
    }
    const exhausted = intentTransitionAfterFailure(
      classifyClientAnswer({ status: null }, MAX),
      8,
      8,
    );
    expect(exhausted.state).toBe('attention');
    expect(exhausted.report_success).toBe(false);
    expect(exhausted.delete_intent).toBe(false);
  });

  it('policy: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render', () => {
    // FR-007 / US-25.3: five distinct screens with five distinct actions.
    const states = [
      envelope(401, ErrorCode.AUTH_SESSION_EXPIRED),
      envelope(403, ErrorCode.AUTH_ACCESS_REVOKED),
      envelope(404, ErrorCode.RELEASE_OPERATION_DISABLED),
      envelope(426, ErrorCode.APP_VERSION_UNSUPPORTED),
      envelope(503, ErrorCode.PROVIDER_SERVICE_DEGRADED),
    ].map(sideStateFor);
    expect(new Set(states).size).toBe(5);
    expect(states).not.toContain(null);
    const actions = states.map((s) => SIDE_STATE_SCREENS[s!].primary_action);
    expect(new Set(actions).size).toBe(5);
    const shown = presentedFacts({
      interfaceOnline: true,
      backendAnswered: false,
      pushReceived: true,
      authenticatedReadConfirmed: false,
      providerAccepted: true,
      settlementConfirmed: false,
    });
    expect(shown).toEqual({
      backendReachable: false,
      read: false,
      settled: false,
    });
  });

  it('policy: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence', () => {
    // FR-008
    expect(preAuthFailureMessageKey(true)).toBe(
      preAuthFailureMessageKey(false),
    );
    const validation = envelope(400, 'VALIDATION.FAILED', {
      details: { fields: ['name'] },
    });
    const t = intentTransitionAfterFailure(validation, 1, 8);
    expect(t.preserve_work).toBe(true);
    expect(t.delete_intent).toBe(false);
    expect(validation.details).toEqual({ fields: ['name'] });
    const actions = actionsForUnknownProviderOutcome();
    expect(actions).toContain('check_result');
    expect(actions.join(' ')).not.toMatch(/charge|pay_again|retry_effect/);
  });

  it('policy: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier', () => {
    // FR-003
    const token = ['sk', 'live', 'A1b2C3d4E5f6G7h8'].join('_');
    const recordId = '5f0c7f0e-8a3b-4c1d-9e2f-0a1b2c3d4e5f';
    const message = `provider rejected ${token} for ${recordId}\n    at Foo (/app/x.ts:1:1)`;
    const safe = redactSafeMessage(message);
    expect(safe).not.toContain(token);
    expect(safe).not.toContain(recordId);
    expect(safe).not.toContain('/app/x.ts');
    const entry = registryEntryFor(ErrorCode.INTERNAL_ERROR);
    expect(redactDetails({ stack: 'x', token }, entry)).toBeNull();
    expect(entry?.disclosure).toBe('opaque');
  });

  it('policy: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict', () => {
    // FR-004: each product state keeps a distinct documented status and code.
    const codes = Object.values(FR004_STATE_CODES);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) {
      const entry = registryEntryFor(code);
      expect(entry).not.toBeNull();
      if ((Object.values(ErrorCode) as string[]).includes(code)) {
        expect(entry!.status).toBe(ERROR_STATUS_MAP[code as ErrorCode]);
      }
    }
    const pairs = codes.map((c) => `${registryEntryFor(c)!.status}:${c}`);
    expect(new Set(pairs).size).toBe(codes.length);
    expect(registryEntryFor(ErrorCode.RESOURCE_NOT_FOUND)!.disclosure).toBe(
      'non_disclosing',
    );
  });

  it('policy: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost', () => {
    // FR-009 / US-25.4
    const identity = {
      intent_id: 'intent-1',
      idempotency_key: 'key-1',
      effect_ids: ['effect-1'],
      reconciliation_id: 'recon-1',
    };
    const lost = classifyClientAnswer(
      { status: null, requestMayHaveArrived: true },
      MAX,
    );
    expect(intentTransitionAfterFailure(lost, 1, 8).next_action).toBe(
      'wait_for_reconciliation',
    );
    const plan = retryPlanAfterLostResponse(identity, true);
    expect(plan.new_request_key).toBe(false);
    expect(plan.mode).toBe('read_status');
    expect(identityRetained(identity, plan.identity)).toBe(true);
    expect(
      identityRetained(identity, { ...identity, idempotency_key: 'key-2' }),
    ).toBe(false);
    const indeterminate = envelope(
      409,
      ErrorCode.IDEMPOTENCY_OUTCOME_INDETERMINATE,
    );
    expect(indeterminate.client_transition).toBe('check_result');
  });
});
