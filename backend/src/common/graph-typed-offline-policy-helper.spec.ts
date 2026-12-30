import {
  LEGACY_GENERIC_SYNC_HANDLERS,
  OFFLINE_ENVELOPE_PARTS,
  OfflineEnvelope,
  TypedOperationAllow,
  TypedOperationRecord,
  boundIdempotencyKey,
  isReconciliationHandler,
  isReachable,
  legacyGenericSyncOperationId,
  legacyGenericSyncVerdict,
  offlineAvailability,
  replayOutcome,
  validateOfflineEnvelope,
  validateTypedOperationRecord,
} from './graph-typed-offline-policy-helper';

function envelope(): OfflineEnvelope {
  return {
    journey_id: 'attendance.mark',
    preload_authority: { catalogue_operation_id: 'att.roster.preload' },
    partition: {
      principal_id: 'p1',
      tenant_id: 't1',
      school_id: 's1',
      schema_profile_version: 'v1',
    },
    versions: { dataset_version: 'd1', operation_versions: ['att.mark@1'] },
    limits: { max_items: 500, max_bytes: 1_000_000 },
    stale_state: { max_age_seconds: 3600, on_stale: 'LOCK' },
    custody: { storage: 'ENCRYPTED_DRIFT', key_custody: 'platform-keystore' },
    logout_recovery: { on_logout: 'PURGE', on_revocation: 'PURGE' },
    device_loss_rpo_statement:
      'Marks not uploaded before device loss are lost.',
    offline_operations: ['att.mark.record'],
  };
}

describe('FR-001 offline envelope admission', () => {
  it('FR-001 a complete envelope is admitted', () => {
    expect(validateOfflineEnvelope(envelope())).toEqual({ admitted: true });
  });

  it.each(OFFLINE_ENVELOPE_PARTS)(
    'FR-001 an envelope missing %s is rejected with the part named',
    (part) => {
      const env = { ...envelope(), [part]: undefined };
      const verdict = validateOfflineEnvelope(env);
      expect(verdict.admitted).toBe(false);
      expect(verdict).toMatchObject({ missing: [part] });
    },
  );

  it('FR-001 non-positive limits and a blank partition are invalid', () => {
    const env = {
      ...envelope(),
      limits: { max_items: 0, max_bytes: -1 },
      partition: { ...envelope().partition!, school_id: '' },
    };
    expect(validateOfflineEnvelope(env)).toMatchObject({
      admitted: false,
      invalid: ['partition.school_id', 'limits'],
    });
  });
});

describe('FR-002 named offline portion and reachability', () => {
  const now = new Date('2026-11-10T10:00:00Z');
  const fresh = {
    now,
    preloaded_at: new Date('2026-11-10T09:30:00Z'),
    revoked: false,
  };

  it('FR-002 interface up without an authenticated probe is not reachable', () => {
    expect(
      isReachable('INTERFACE_UP', {
        authenticated_status: null,
        elapsed_ms: 0,
        timeout_ms: 5000,
      }),
    ).toBe(false);
    expect(
      isReachable('INTERFACE_UP', {
        authenticated_status: 401,
        elapsed_ms: 10,
        timeout_ms: 5000,
      }),
    ).toBe(false);
    expect(
      isReachable('INTERFACE_UP', {
        authenticated_status: 200,
        elapsed_ms: 6000,
        timeout_ms: 5000,
      }),
    ).toBe(false);
    expect(
      isReachable('INTERFACE_DOWN', {
        authenticated_status: 204,
        elapsed_ms: 50,
        timeout_ms: 5000,
      }),
    ).toBe(true);
  });

  it('FR-002 only the named portion works after disconnect and is labelled local pending', () => {
    expect(offlineAvailability(envelope(), 'att.mark.record', fresh)).toEqual({
      available: true,
      label: 'LOCAL_PENDING',
    });
    expect(offlineAvailability(envelope(), 'grades.publish', fresh)).toEqual({
      available: false,
      state: 'EXPLICIT_OFFLINE',
    });
  });

  it('FR-002 the first profile declares no envelope so nothing works offline', () => {
    expect(offlineAvailability(null, 'att.mark.record', fresh)).toEqual({
      available: false,
      state: 'EXPLICIT_OFFLINE',
    });
  });

  it('FR-002 revocation or a stale preload locks the portion', () => {
    expect(
      offlineAvailability(envelope(), 'att.mark.record', {
        ...fresh,
        revoked: true,
      }),
    ).toEqual({ available: false, state: 'LOCKED' });
    const stale = { ...fresh, preloaded_at: new Date('2026-11-10T07:00:00Z') };
    expect(offlineAvailability(envelope(), 'att.mark.record', stale)).toEqual({
      available: false,
      state: 'LOCKED',
    });
  });

  it('FR-002 an envelope without a device-loss RPO statement is not admitted', () => {
    const env = { ...envelope(), device_loss_rpo_statement: '' };
    expect(validateOfflineEnvelope(env)).toMatchObject({
      admitted: false,
      invalid: ['device_loss_rpo_statement'],
    });
  });
});

describe('FR-003 typed operation records only', () => {
  const intent = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';
  const allow = new Map<string, TypedOperationAllow>([
    [
      'att.mark.record',
      {
        catalogue_operation_id: 'att.mark.record',
        payload_keys: ['student_id', 'status'],
      },
    ],
  ]);
  const record = (): TypedOperationRecord => ({
    intent_id: intent,
    catalogue_operation_id: 'att.mark.record',
    idempotency_key: boundIdempotencyKey('att.mark.record', intent),
    authored_version: 'a1',
    base_version: null,
    dependency_versions: {},
    payload: { student_id: 'stu-1', status: 'present' },
    state: 'pending',
    recovery: 'RETRY_SAME_INTENT',
  });

  it('FR-003 a generated allowlisted record is accepted', () => {
    expect(validateTypedOperationRecord(record(), allow)).toEqual([]);
  });

  it('FR-003 a generic table payload is refused', () => {
    const generic = {
      ...record(),
      table: 'attendance',
      payload: { entityId: 'x' },
    } as unknown as TypedOperationRecord;
    expect(validateTypedOperationRecord(generic, allow)).toContain(
      'GENERIC_TABLE_PAYLOAD',
    );
  });

  it('FR-003 unlisted operation, unbound key, extra payload and credentials are refused', () => {
    expect(
      validateTypedOperationRecord(
        { ...record(), catalogue_operation_id: 'att.other' },
        allow,
      ),
    ).toEqual(
      expect.arrayContaining(['NOT_ALLOWLISTED', 'IDEMPOTENCY_NOT_BOUND']),
    );
    expect(
      validateTypedOperationRecord(
        { ...record(), payload: { student_id: 'x', status: 'p', note: 'n' } },
        allow,
      ),
    ).toContain('PAYLOAD_NOT_MINIMAL');
    expect(
      validateTypedOperationRecord(
        { ...record(), payload: { student_id: 'x', access_token: 't' } },
        allow,
      ),
    ).toContain('CREDENTIAL_IN_PAYLOAD');
    expect(
      validateTypedOperationRecord({ ...record(), intent_id: 'nope' }, allow),
    ).toContain('MISSING_INTENT_ID');
  });

  it('FR-003 the same intent with different content conflicts, never recovers', () => {
    expect(replayOutcome(null, 'd1')).toBe('FIRST');
    expect(replayOutcome({ request_digest: 'd1' }, 'd1')).toBe(
      'REPLAY_RECORDED_OUTCOME',
    );
    expect(replayOutcome({ request_digest: 'd1' }, 'd2')).toBe('CONFLICT');
  });
});

describe('FR-010 legacy generic sync routes are denied unless the profile enables them', () => {
  it('FR-010 every legacy handler maps to a legacy operation id', () => {
    expect(Object.entries(LEGACY_GENERIC_SYNC_HANDLERS).length).toBeGreaterThan(
      0,
    );
    for (const [controller, handlers] of Object.entries(
      LEGACY_GENERIC_SYNC_HANDLERS,
    )) {
      for (const handler of handlers)
        expect(legacyGenericSyncOperationId(controller, handler)).toMatch(
          /^legacy\.sync\./,
        );
    }
  });

  it('FR-010 a neighbouring handler on the same controller is not legacy', () => {
    expect(
      legacyGenericSyncOperationId('SyncRecordController', 'handleSyncPush'),
    ).toBeNull();
    expect(
      legacyGenericSyncOperationId('SyncConflictReadController', 'read'),
    ).toBeNull();
  });

  it('FR-010 the conflict read is the reconciliation path, not a legacy write', () => {
    expect(isReconciliationHandler('SyncConflictReadController', 'read')).toBe(
      true,
    );
    expect(
      isReconciliationHandler('SyncController', 'refuseTableEnvelope'),
    ).toBe(false);
  });

  it('FR-010 legacy routes are denied by default and allowed only by explicit enablement', () => {
    const id = legacyGenericSyncOperationId(
      'SyncController',
      'refuseTableEnvelope',
    );
    expect(legacyGenericSyncVerdict(id, new Set())).toBe('DENY');
    expect(legacyGenericSyncVerdict(id, new Set([id!]))).toBe('ALLOW_COMPAT');
    expect(legacyGenericSyncVerdict(null, new Set())).toBe('NOT_LEGACY');
  });
});

describe('US-39.1 every offline promise names its journey, custody and loss boundary', () => {
  it('US-39.1 an envelope omitting logout recovery is rejected', () => {
    const env = { ...envelope(), logout_recovery: undefined };
    expect(validateOfflineEnvelope(env)).toMatchObject({
      admitted: false,
      missing: ['logout_recovery'],
    });
  });

  it('US-39.1 a complete envelope passes and the named portion works after disconnect', () => {
    const env = envelope();
    expect(validateOfflineEnvelope(env).admitted).toBe(true);
    const facts = {
      now: new Date('2026-11-10T10:00:00Z'),
      preloaded_at: new Date('2026-11-10T09:59:00Z'),
      revoked: false,
    };
    expect(
      offlineAvailability(env, env.offline_operations![0], facts).available,
    ).toBe(true);
  });
});
