import {
  classifyRetry,
  deadlineState,
  reconcileEffect,
  validateIncidentGrant,
  type AttemptOutcome,
  type EffectTimeline,
  type OperationRetryDeclaration,
  type RetryInput,
} from './graph-security-operations-incidents-policy-helper';

const decl = (
  o: Partial<OperationRetryDeclaration> = {},
): OperationRetryDeclaration => ({
  operationId: 'comms.sms.send',
  effectClass: 'IDEMPOTENT_INTERNAL',
  maxAttempts: 3,
  timeoutMs: 5000,
  circuit: { failureThreshold: 5, openMs: 30000 },
  disabled: false,
  ...o,
});
const retry = (o: Partial<RetryInput> = {}) =>
  classifyRetry({
    declaration: decl(),
    attempt: 1,
    lastOutcome: 'TRANSIENT_ERROR',
    circuitOpen: false,
    ...o,
  });

describe('classifyRetry (INV-CONC-014: a non-idempotent external effect is never repeated on doubt)', () => {
  it('an undeclared operation is never retried', () => {
    expect(retry({ declaration: null })).toEqual({
      decision: 'UNDECLARED',
      reason: 'no_declared_policy',
    });
    expect(retry({ declaration: undefined })).toEqual({
      decision: 'UNDECLARED',
      reason: 'no_declared_policy',
    });
  });
  it('a disabled operation answers disabled before looking at the outcome', () => {
    expect(
      retry({
        declaration: decl({ disabled: true }),
        lastOutcome: 'PROVIDER_ACCEPTED',
      }),
    ).toEqual({
      decision: 'DISABLED',
      reason: 'operation_disabled',
    });
  });
  it('an accepted effect is complete and never retried, whatever the class', () => {
    for (const effectClass of [
      'READ',
      'IDEMPOTENT_INTERNAL',
      'NON_IDEMPOTENT_EXTERNAL',
    ] as const) {
      expect(
        retry({
          declaration: decl({ effectClass }),
          lastOutcome: 'PROVIDER_ACCEPTED',
        }),
      ).toEqual({
        decision: 'DO_NOT_RETRY',
        reason: 'completed',
      });
    }
  });
  describe('NON_IDEMPOTENT_EXTERNAL', () => {
    const external = decl({ effectClass: 'NON_IDEMPOTENT_EXTERNAL' });
    it('a timeout may have acted, so it becomes indeterminate instead of a repeat', () => {
      expect(retry({ declaration: external, lastOutcome: 'TIMEOUT' })).toEqual({
        decision: 'MARK_INDETERMINATE',
        reason: 'possibly_completed_effect',
      });
    });
    it('a transient provider error also stops: the provider may have acted', () => {
      expect(
        retry({ declaration: external, lastOutcome: 'TRANSIENT_ERROR' }),
      ).toEqual({
        decision: 'DO_NOT_RETRY',
        reason: 'possibly_completed_effect',
      });
    });
    it('only a request that provably never left may be retried, and then the circuit and attempts still apply', () => {
      expect(
        retry({ declaration: external, lastOutcome: 'REJECTED_BEFORE_SEND' }),
      ).toEqual({ decision: 'RETRY', reason: 'retryable' });
      expect(
        retry({
          declaration: external,
          lastOutcome: 'REJECTED_BEFORE_SEND',
          circuitOpen: true,
        }),
      ).toEqual({
        decision: 'DO_NOT_RETRY',
        reason: 'circuit_open',
      });
      expect(
        retry({
          declaration: external,
          lastOutcome: 'REJECTED_BEFORE_SEND',
          attempt: 3,
        }),
      ).toEqual({
        decision: 'DO_NOT_RETRY',
        reason: 'attempts_exhausted',
      });
    });
  });
  describe('safe-to-repeat classes', () => {
    it.each(['READ', 'IDEMPOTENT_INTERNAL'] as const)(
      '%s retries transient errors and timeouts up to the declared attempts',
      (effectClass) => {
        for (const lastOutcome of [
          'TRANSIENT_ERROR',
          'TIMEOUT',
          'REJECTED_BEFORE_SEND',
        ] as AttemptOutcome[]) {
          expect(
            retry({
              declaration: decl({ effectClass }),
              lastOutcome,
              attempt: 2,
            }),
          ).toEqual({ decision: 'RETRY', reason: 'retryable' });
        }
        expect(
          retry({ declaration: decl({ effectClass }), attempt: 3 }),
        ).toEqual({ decision: 'DO_NOT_RETRY', reason: 'attempts_exhausted' });
        expect(
          retry({ declaration: decl({ effectClass }), attempt: 99 }).decision,
        ).toBe('DO_NOT_RETRY');
      },
    );
    it('an open circuit stops the retry before the attempt count is consulted', () => {
      expect(retry({ circuitOpen: true, attempt: 99 })).toEqual({
        decision: 'DO_NOT_RETRY',
        reason: 'circuit_open',
      });
    });
  });
});

describe('reconcileEffect (only against the ORIGINAL idempotency identity; never re-sends)', () => {
  const timeline = (o: Partial<EffectTimeline> = {}): EffectTimeline => ({
    operationId: 'comms.sms.send',
    idempotencyKey: 'key-1',
    localState: 'INDETERMINATE',
    providerRecords: [],
    ...o,
  });
  const rec = (
    idempotencyKey: string,
    status: 'SUCCEEDED' | 'FAILED',
    providerReference = `ref-${idempotencyKey}-${status}`,
  ) => ({
    idempotencyKey,
    providerReference,
    status,
  });

  it('a settled local state needs nothing and keeps its own meaning', () => {
    expect(
      reconcileEffect(timeline({ localState: 'COMMITTED' })),
    ).toMatchObject({
      state: 'COMMITTED',
      action: 'NONE',
      providerOutcome: 'EFFECTED',
      providerReference: null,
      reissue: false,
    });
    expect(
      reconcileEffect(timeline({ localState: 'RECONCILED' })),
    ).toMatchObject({
      state: 'RECONCILED',
      action: 'NONE',
      providerOutcome: 'UNKNOWN',
    });
  });
  it('an unreachable provider leaves the effect indeterminate and waits', () => {
    expect(reconcileEffect(timeline({ providerRecords: null }))).toMatchObject({
      state: 'INDETERMINATE',
      action: 'AWAIT_PROVIDER',
      providerOutcome: 'UNKNOWN',
    });
  });
  it('one succeeded record under our key reconciles to effected with its reference', () => {
    expect(
      reconcileEffect(
        timeline({ providerRecords: [rec('key-1', 'SUCCEEDED', 'ref-9')] }),
      ),
    ).toMatchObject({
      state: 'RECONCILED',
      action: 'MATCHED',
      providerOutcome: 'EFFECTED',
      providerReference: 'ref-9',
    });
  });
  it('records under any other key are ignored', () => {
    const r = reconcileEffect(
      timeline({
        providerRecords: [
          rec('other-key', 'SUCCEEDED'),
          rec('other-key', 'SUCCEEDED'),
        ],
      }),
    );
    expect(r).toMatchObject({
      state: 'INDETERMINATE',
      action: 'MANUAL_REPAIR',
      providerOutcome: 'UNKNOWN',
      providerReference: null,
    });
  });
  it('two succeeded records for one key is a manual repair (a double effect), with no reference chosen', () => {
    const r = reconcileEffect(
      timeline({
        providerRecords: [
          rec('key-1', 'SUCCEEDED', 'a'),
          rec('key-1', 'SUCCEEDED', 'b'),
        ],
      }),
    );
    expect(r).toMatchObject({
      state: 'INDETERMINATE',
      action: 'MANUAL_REPAIR',
      providerOutcome: 'EFFECTED',
      providerReference: null,
    });
  });
  it('only failed records under our key reconcile to not effected', () => {
    expect(
      reconcileEffect(
        timeline({
          providerRecords: [
            rec('key-1', 'FAILED', 'f1'),
            rec('key-1', 'FAILED', 'f2'),
          ],
        }),
      ),
    ).toMatchObject({
      state: 'RECONCILED',
      action: 'MATCHED',
      providerOutcome: 'NOT_EFFECTED',
      providerReference: 'f1',
    });
  });
  it('a success wins over failures for the same key', () => {
    expect(
      reconcileEffect(
        timeline({
          providerRecords: [
            rec('key-1', 'FAILED'),
            rec('key-1', 'SUCCEEDED', 'ok'),
          ],
        }),
      ),
    ).toMatchObject({
      providerOutcome: 'EFFECTED',
      providerReference: 'ok',
    });
  });
  it('no provider record at all is not proof of non-effect: a human decides, nothing is re-sent', () => {
    expect(reconcileEffect(timeline({ providerRecords: [] }))).toMatchObject({
      state: 'INDETERMINATE',
      action: 'MANUAL_REPAIR',
      providerOutcome: 'UNKNOWN',
      reissue: false,
    });
  });
  it('always carries the original identity', () => {
    expect(
      reconcileEffect(
        timeline({
          operationId: 'x.y',
          idempotencyKey: 'k9',
          providerRecords: null,
        }),
      ),
    ).toMatchObject({
      operationId: 'x.y',
      idempotencyKey: 'k9',
    });
  });
});

describe('deadlineState', () => {
  const at = (iso: string) => ({ deadlineAt: new Date(iso) }) as never;
  const NOW = new Date('2026-06-01T12:00:00Z');
  it('undecided without a deadline', () => {
    expect(deadlineState({ deadlineAt: null } as never, 60, NOW)).toBe(
      'UNDECIDED',
    );
  });
  it('missed at or after the deadline instant', () => {
    expect(deadlineState(at('2026-06-01T12:00:00Z'), 60, NOW)).toBe('MISSED');
    expect(deadlineState(at('2026-06-01T11:00:00Z'), 60, NOW)).toBe('MISSED');
  });
  it('approaching inside the window (inclusive), open outside it or with no window', () => {
    expect(deadlineState(at('2026-06-01T13:00:00Z'), 60, NOW)).toBe(
      'APPROACHING',
    );
    expect(deadlineState(at('2026-06-01T13:00:01Z'), 60, NOW)).toBe('OPEN');
    expect(deadlineState(at('2026-06-01T12:00:01Z'), null, NOW)).toBe('OPEN');
  });
});

describe('validateIncidentGrant (time-bounded, never self-issued, content needs a scope)', () => {
  const NOW = new Date('2026-06-01T12:00:00Z');
  const g = (o: Record<string, unknown> = {}) =>
    ({
      granteeId: 'u2',
      grantedBy: 'u1',
      expiresAt: new Date('2026-06-02T00:00:00Z'),
      purposes: ['VIEW_INCIDENT'],
      contentScope: null,
      ...o,
    }) as Parameters<typeof validateIncidentGrant>[0];
  it('accepts a bounded, independent grant', () => {
    expect(validateIncidentGrant(g(), NOW)).toEqual({
      valid: true,
      reason: null,
    });
  });
  it('refuses no expiry, an expired grant (including exactly now) and self-issue, in that order', () => {
    expect(
      validateIncidentGrant(g({ expiresAt: null, granteeId: 'u1' }), NOW),
    ).toEqual({ valid: false, reason: 'no_expiry' });
    expect(
      validateIncidentGrant(g({ expiresAt: NOW, granteeId: 'u1' }), NOW),
    ).toEqual({ valid: false, reason: 'expired' });
    expect(validateIncidentGrant(g({ granteeId: 'u1' }), NOW)).toEqual({
      valid: false,
      reason: 'self_grant',
    });
  });
  it('reading school content needs an explicit content scope', () => {
    expect(
      validateIncidentGrant(g({ purposes: ['READ_SCHOOL_CONTENT'] }), NOW),
    ).toEqual({ valid: false, reason: 'content_scope_missing' });
    expect(
      validateIncidentGrant(
        g({
          purposes: ['READ_SCHOOL_CONTENT'],
          contentScope: { schoolId: 's1' },
        }),
        NOW,
      ).valid,
    ).toBe(true);
  });
});
