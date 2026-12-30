import {
  type OfflineEnvelope,
  boundIdempotencyKey,
  validateOfflineEnvelope,
  validateTypedOperationRecord,
} from './graph-typed-offline-policy-helper';

describe('typed offline record version', () => {
  it('refuses a record that omits its versions', () => {
    const intent = '11111111-1111-4111-8111-111111111111';
    const refusals = validateTypedOperationRecord(
      {
        intent_id: intent,
        catalogue_operation_id: 'grades.upsert',
        idempotency_key: boundIdempotencyKey('grades.upsert', intent),
        authored_version: '',
        base_version: undefined as unknown as null,
        dependency_versions: undefined as unknown as Record<string, string>,
        payload: {},
        state: 'pending',
        recovery: 'RETRY_SAME_INTENT',
      },
      new Map([
        [
          'grades.upsert',
          { catalogue_operation_id: 'grades.upsert', payload_keys: [] },
        ],
      ]),
    );
    expect(refusals).toContain('MISSING_VERSION');
  });
});

describe('typed offline envelope invalid parts', () => {
  const valid: OfflineEnvelope = {
    journey_id: 'j-1',
    preload_authority: { catalogue_operation_id: 'grades.upsert' },
    partition: {
      principal_id: 'p-1',
      tenant_id: 't-1',
      school_id: 's-1',
      schema_profile_version: 'v1',
    },
    versions: { dataset_version: 'd1', operation_versions: ['o1'] },
    limits: { max_items: 10, max_bytes: 1000 },
    stale_state: { max_age_seconds: 60, on_stale: 'LOCK' },
    custody: { storage: 'ENCRYPTED_DRIFT', key_custody: 'platform' },
    logout_recovery: { on_logout: 'PURGE', on_revocation: 'PURGE' },
    device_loss_rpo_statement: 'rpo stated',
    offline_operations: ['grades.upsert'],
  };

  it('admits a complete envelope', () => {
    expect(validateOfflineEnvelope(valid)).toEqual({ admitted: true });
  });

  it('names every blank or empty part as invalid', () => {
    const verdict = validateOfflineEnvelope({
      ...valid,
      preload_authority: { catalogue_operation_id: ' ' },
      versions: { dataset_version: '', operation_versions: [] },
      stale_state: { max_age_seconds: 0, on_stale: 'LOCK' },
      custody: { storage: 'ENCRYPTED_DRIFT', key_custody: '' },
      offline_operations: [],
    });
    expect(verdict).toEqual({
      admitted: false,
      missing: [],
      invalid: [
        'preload_authority.catalogue_operation_id',
        'versions',
        'stale_state.max_age_seconds',
        'custody.key_custody',
        'offline_operations',
      ],
    });
  });
});

describe('typed offline record state', () => {
  it('refuses a record in an unknown state', () => {
    const intent = '11111111-1111-4111-8111-111111111111';
    const refusals = validateTypedOperationRecord(
      {
        intent_id: intent,
        catalogue_operation_id: 'grades.upsert',
        idempotency_key: boundIdempotencyKey('grades.upsert', intent),
        authored_version: 'v1',
        base_version: null,
        dependency_versions: {},
        payload: {},
        state: 'bogus' as unknown as 'pending',
        recovery: 'RETRY_SAME_INTENT',
      },
      new Map([
        [
          'grades.upsert',
          { catalogue_operation_id: 'grades.upsert', payload_keys: [] },
        ],
      ]),
    );
    expect(refusals).toEqual(['UNKNOWN_STATE']);
  });
});
