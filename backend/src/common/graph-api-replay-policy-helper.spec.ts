import {
  admitReplayOperation,
  cleanupVerdict,
  clientRetryVerdict,
  CLIENT_REPLAY_POLICIES,
  defaultClientPolicy,
  externalEffectBoundary,
  mayReleaseResponse,
  namespacedReplayKey,
  oldRequestAfterCleanup,
  recoveryVerdict,
  REPLAY_SEMANTICS,
  retentionVerdict,
  timeoutAfterPossibleEffect,
  type ClientReplayBinding,
  type ReplayOperationDeclaration,
} from './graph-api-replay-policy-helper';

const full: ReplayOperationDeclaration = {
  catalogueOperationId: 'op.attendance.commit',
  intentId: 'i-1',
  idempotencyKey: 'k-1',
  digestVersion: 2,
  tenantId: 't-1',
  schoolId: 's-1',
  schoolScoped: true,
  baseVersions: { row: 3 },
  semantic: 'CREATE',
  clientPolicy: 'AFTER_REFRESH',
};
const H = 3_600_000;

describe('BPB-API-REPLAY policy input', () => {
  it('BP-BLUEPRINT-0391-AC-001 declares an idempotency record shape with catalogue id, intent id, digest version and retention floor', () => {
    expect(admitReplayOperation(full)).toEqual({ admitted: true });
    const r = admitReplayOperation({
      ...full,
      catalogueOperationId: '',
      intentId: undefined,
      digestVersion: 0,
      schoolId: null,
    });
    expect(r.admitted).toBe(false);
    if (!r.admitted) {
      expect(r.missing).toEqual(
        expect.arrayContaining([
          'catalogue_operation_id',
          'intent_id',
          'digest_version',
          'school_id',
        ]),
      );
    }
    expect(
      admitReplayOperation({ ...full, semantic: 'PROVIDER_EFFECT' }),
    ).toMatchObject({ admitted: false, missing: ['effect_id'] });
    expect(namespacedReplayKey('t-1', 'k')).not.toBe(
      namespacedReplayKey('t-2', 'k'),
    );
    expect(
      retentionVerdict({ maxReplayWindowMs: 24 * H }, 48 * H, new Date(0)),
    ).toMatchObject({ ok: true });
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-001 distinguishes kill-before-commit from kill-after-commit recovery states', () => {
    const before = {
      reserved: false,
      businessCommitted: false,
      completionPersisted: false,
    };
    expect(recoveryVerdict(before)).toEqual({
      state: 'NO_STATE',
      retry: 'EXECUTE',
    });
    const after = {
      reserved: true,
      businessCommitted: true,
      completionPersisted: true,
    };
    expect(recoveryVerdict(after)).toEqual({
      state: 'COMPLETED',
      retry: 'RETURN_STORED',
    });
    expect(
      recoveryVerdict({ ...after, completionPersisted: false }).retry,
    ).toBe('RECONCILE');
    expect(recoveryVerdict({ ...before, reserved: true })).toEqual({
      state: 'PENDING',
      retry: 'RECONCILE',
    });
    expect(mayReleaseResponse({ ...after, completionPersisted: false })).toBe(
      false,
    );
    expect(mayReleaseResponse(after)).toBe(true);
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-002 requires reserved headroom and audit before an external effect and an effect-time recheck', () => {
    const ok = {
      mode: 'INITIATE' as const,
      headroomReserved: true,
      auditFactDurable: true,
      actorActive: true,
      profileEnabled: true,
      reconcileAuthorized: false,
      intentReserved: true,
    };
    expect(externalEffectBoundary(ok)).toEqual({
      allow: true,
      action: 'INITIATE',
    });
    for (const bad of [
      { headroomReserved: false },
      { auditFactDurable: false },
      { actorActive: false },
      { profileEnabled: false },
    ]) {
      expect(externalEffectBoundary({ ...ok, ...bad })).toMatchObject({
        allow: false,
      });
    }
    const revoked = { ...ok, actorActive: false, mode: 'RECONCILE' as const };
    expect(
      externalEffectBoundary({ ...revoked, reconcileAuthorized: true }),
    ).toEqual({
      allow: true,
      action: 'RECONCILE',
    });
    expect(externalEffectBoundary(revoked)).toMatchObject({ allow: false });
    expect(
      externalEffectBoundary({
        ...revoked,
        reconcileAuthorized: true,
        intentReserved: false,
      }),
    ).toMatchObject({ allow: false });
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-003 rejects a retention policy not strictly longer than the configured replay window and invents no duration', () => {
    const cfg = { maxReplayWindowMs: 24 * H };
    expect(retentionVerdict({}, 48 * H, new Date(0))).toMatchObject({
      ok: false,
    });
    expect(retentionVerdict(cfg, 24 * H, new Date(0))).toMatchObject({
      ok: false,
    });
    expect(retentionVerdict(cfg, 12 * H, new Date(0))).toMatchObject({
      ok: false,
    });
    const kept = retentionVerdict(cfg, 25 * H, new Date(0));
    expect(kept.ok).toBe(true);
    const row = { state: 'COMPLETED' as const, retainUntil: new Date(25 * H) };
    expect(cleanupVerdict(cfg, row, new Date(25 * H))).toMatchObject({
      allowed: false,
    });
    expect(cleanupVerdict(cfg, row, new Date(25 * H + 1))).toEqual({
      allowed: true,
    });
    expect(cleanupVerdict({}, row, new Date(99 * H))).toMatchObject({
      allowed: false,
    });
    expect(
      cleanupVerdict(cfg, { ...row, state: 'INDETERMINATE' }, new Date(99 * H)),
    ).toMatchObject({ allowed: false });
    expect(oldRequestAfterCleanup(30 * H, cfg)).toBe('REFUSE_STALE');
    expect(oldRequestAfterCleanup(H, cfg)).toBe('EXECUTE');
    expect(oldRequestAfterCleanup(H, {})).toBe('REFUSE_STALE');
  });

  it('BP-BLUEPRINT-0392-AC-001 classifies each operation as create, replace, append, state transition, file transfer or provider effect', () => {
    expect([...REPLAY_SEMANTICS]).toEqual([
      'CREATE',
      'AGGREGATE_REPLACE',
      'APPEND',
      'STATE_TRANSITION',
      'FILE_TRANSFER',
      'PROVIDER_EFFECT',
    ]);
    expect(
      admitReplayOperation({ ...full, semantic: undefined }),
    ).toMatchObject({
      admitted: false,
      missing: ['replay_semantic'],
    });
    expect(defaultClientPolicy('PROVIDER_EFFECT')).toBe(
      'RECONCILE_BEFORE_RETRY',
    );
    expect(
      new Set(REPLAY_SEMANTICS.map(defaultClientPolicy)).size,
    ).toBeGreaterThan(1);
  });

  it('BP-BLUEPRINT-0393-AC-001 publishes a per-operation client replay policy NEVER, AFTER_REFRESH, AFTER_DELAY or RECONCILE_BEFORE_RETRY', () => {
    expect([...CLIENT_REPLAY_POLICIES]).toEqual([
      'NEVER',
      'AFTER_REFRESH',
      'AFTER_DELAY',
      'RECONCILE_BEFORE_RETRY',
    ]);
    const b: ClientReplayBinding = {
      principal: 'u',
      scope: 's',
      bodyDigest: 'd',
      operation: 'o',
      intentId: 'i',
      idempotencyKey: 'k',
      sessionGeneration: 1,
    };
    expect(clientRetryVerdict('AFTER_REFRESH', 'HTTP_401', b, b)).toEqual({
      action: 'REPLAY',
    });
    expect(
      clientRetryVerdict('AFTER_REFRESH', 'HTTP_401', b, {
        ...b,
        sessionGeneration: 2,
      }),
    ).toEqual({ action: 'QUERY_ORIGINAL_INTENT' });
    expect(clientRetryVerdict('NEVER', 'HTTP_401', b, b).action).toBe(
      'QUERY_ORIGINAL_INTENT',
    );
    expect(
      clientRetryVerdict('RECONCILE_BEFORE_RETRY', 'TIMEOUT', b, b).action,
    ).toBe('QUERY_ORIGINAL_INTENT');
    expect(clientRetryVerdict('AFTER_DELAY', 'TIMEOUT', b, b)).toEqual({
      action: 'REPLAY',
    });
    const t = timeoutAfterPossibleEffect('i', 'o');
    expect(t.status).toBe(409);
    expect(t.reconciliationIdentity).toEqual({ intentId: 'i', operation: 'o' });
  });
});
