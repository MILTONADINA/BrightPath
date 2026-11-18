import {
  boundIdempotencyKey,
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
      new Map([['grades.upsert', { catalogue_operation_id: 'grades.upsert', payload_keys: [] }]]),
    );
    expect(refusals).toContain('MISSING_VERSION');
  });
});
